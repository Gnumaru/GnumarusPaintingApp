import { wrapLayerPixel, type GnumarusWrapMode } from "./GnumarusViewportMath";

export interface GnumarusRgba {
  r: number;
  g: number;
  b: number;
  a: number;
}

export interface GnumarusChannelLock {
  r: boolean;
  g: boolean;
  b: boolean;
  a: boolean;
}

/** How painted colors combine with existing pixels. */
export type GnumarusBlendMode = "normal" | "copy" | "eraser";

/**
 * Per-pixel write gate for pixel-art brushes (spray, dither, palette
 * shading). `allow` decides whether the pixel is written at all;
 * `colorFor` may substitute the paint color (palette stepping). It is only
 * consulted when explicitly passed, so every existing caller is unaffected.
 */
export interface GnumarusPixelWriteGate {
  allow(x: number, y: number): boolean;
  colorFor(x: number, y: number, base: GnumarusRgba): GnumarusRgba;
}

/** Per-layer compositing blend mode (paint blend modes are separate). */
export type GnumarusLayerBlendMode =
  | "normal"
  | "multiply"
  | "screen"
  | "darken"
  | "lighten"
  | "add"
  | "difference"
  | "exclusion"
  | "subtract"
  | "divide"
  | "color-dodge"
  | "color-burn"
  | "linear-burn"
  | "overlay"
  | "soft-light"
  | "hard-light"
  | "vivid-light"
  | "linear-light"
  | "pin-light"
  | "hard-mix"
  | "darker-color"
  | "lighter-color"
  | "hue"
  | "saturation"
  | "color"
  | "luminosity"
  | "dissolve";

/** Parse a layer blend mode, defaulting to normal for missing or invalid input. */
export function parseLayerBlendMode(value: unknown): GnumarusLayerBlendMode {
  return value === "multiply" ||
    value === "screen" ||
    value === "darken" ||
    value === "lighten" ||
    value === "add" ||
    value === "difference" ||
    value === "exclusion" ||
    value === "subtract" ||
    value === "divide" ||
    value === "color-dodge" ||
    value === "color-burn" ||
    value === "linear-burn" ||
    value === "overlay" ||
    value === "soft-light" ||
    value === "hard-light" ||
    value === "vivid-light" ||
    value === "linear-light" ||
    value === "pin-light" ||
    value === "hard-mix" ||
    value === "darker-color" ||
    value === "lighter-color" ||
    value === "hue" ||
    value === "saturation" ||
    value === "color" ||
    value === "luminosity" ||
    value === "dissolve"
    ? value
    : "normal";
}

/** Rec.601 luma (the app's shared luminance convention) of an sRGB byte triple. */
function pixelLuminance601(r: number, g: number, b: number): number {
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

type RgbFloat = [number, number, number];

/** Spec luminance (0..1 floats) used by the hue-family blends. */
function specLuminance([r, g, b]: RgbFloat): number {
  return 0.3 * r + 0.59 * g + 0.11 * b;
}

/** Pull an out-of-gamut 0..1 triple toward its own gray until it fits. */
function clipBlendColor([r, g, b]: RgbFloat): RgbFloat {
  const lum = specLuminance([r, g, b]);
  const low = Math.min(r, g, b);
  let out: RgbFloat = [r, g, b];
  if (low < 0) {
    const span = lum - low;
    out =
      span > 0
        ? [lum + ((out[0] - lum) * lum) / span, lum + ((out[1] - lum) * lum) / span, lum + ((out[2] - lum) * lum) / span]
        : [0, 0, 0];
  }
  const capped = Math.max(out[0], out[1], out[2]);
  if (capped > 1) {
    const span = capped - lum;
    out =
      span > 0
        ? [
            lum + ((out[0] - lum) * (1 - lum)) / span,
            lum + ((out[1] - lum) * (1 - lum)) / span,
            lum + ((out[2] - lum) * (1 - lum)) / span,
          ]
        : [1, 1, 1];
  }
  return out;
}

/** Shift a color to a target luminance, clipping back into gamut. */
function setBlendLuminance(color: RgbFloat, target: number): RgbFloat {
  const shift = target - specLuminance(color);
  return clipBlendColor([color[0] + shift, color[1] + shift, color[2] + shift]);
}

/** Rescale a color to a target saturation, keeping its hue and channel order. */
function setBlendSaturation([r, g, b]: RgbFloat, target: number): RgbFloat {
  const entries: Array<{ value: number; channel: 0 | 1 | 2 }> = [
    { value: r, channel: 0 },
    { value: g, channel: 1 },
    { value: b, channel: 2 },
  ];
  const ranked = [...entries].sort((a, z) => z.value - a.value || a.channel - z.channel);
  const top = ranked[0] as { value: number; channel: 0 | 1 | 2 };
  const mid = ranked[1] as { value: number; channel: 0 | 1 | 2 };
  const low = ranked[2] as { value: number; channel: 0 | 1 | 2 };
  if (!(top.value > low.value)) {
    return [0, 0, 0];
  }
  const out: RgbFloat = [0, 0, 0];
  out[top.channel] = target;
  out[low.channel] = 0;
  out[mid.channel] = ((mid.value - low.value) * target) / (top.value - low.value);
  return out;
}

/** Saturation (max minus min channel) of a 0..1 triple. */
function blendSaturation([r, g, b]: RgbFloat): number {
  return Math.max(r, g, b) - Math.min(r, g, b);
}

/** toBytes helper: clamp a 0..1 float into a byte. */
function blendFloatToByte(value: number): number {
  return Math.min(255, Math.max(0, Math.round(value * 255)));
}

/**
 * Deterministic per-pixel threshold in [0, 1) for dissolve: integer hash
 * of the composited coordinates, stable across runs and machines.
 */
export function dissolvePixelThreshold(x: number, y: number): number {
  let hash = (Math.imul(Math.floor(x), 374761393) + Math.imul(Math.floor(y), 668265263)) | 0;
  hash = Math.imul(hash ^ (hash >>> 13), 1274126177);
  hash ^= hash >>> 16;
  return (hash >>> 0) / 4294967296;
}

/**
 * Whole-pixel (non-separable) layer blend: returns the blended triple, or
 * null for channel-separable modes (handled by `blendLayerChannel`).
 * Ties keep the backdrop, matching the comparative blend modes.
 */
export function blendWholePixel(
  mode: GnumarusLayerBlendMode,
  sr: number,
  sg: number,
  sb: number,
  dr: number,
  dg: number,
  db: number,
): [number, number, number] | null {
  if (mode === "darker-color" || mode === "lighter-color") {
    const srcLum = pixelLuminance601(sr, sg, sb);
    const dstLum = pixelLuminance601(dr, dg, db);
    const takeSrc = mode === "darker-color" ? srcLum < dstLum : srcLum > dstLum;
    return takeSrc ? [sr, sg, sb] : [dr, dg, db];
  }
  if (mode === "hue" || mode === "saturation" || mode === "color" || mode === "luminosity") {
    const source: RgbFloat = [sr / 255, sg / 255, sb / 255];
    const backdrop: RgbFloat = [dr / 255, dg / 255, db / 255];
    let mixed: RgbFloat;
    if (mode === "hue") {
      mixed = setBlendLuminance(setBlendSaturation(source, blendSaturation(backdrop)), specLuminance(backdrop));
    } else if (mode === "saturation") {
      mixed = setBlendLuminance(setBlendSaturation(backdrop, blendSaturation(source)), specLuminance(backdrop));
    } else if (mode === "color") {
      mixed = setBlendLuminance(source, specLuminance(backdrop));
    } else {
      mixed = setBlendLuminance(backdrop, specLuminance(source));
    }
    return [blendFloatToByte(mixed[0]), blendFloatToByte(mixed[1]), blendFloatToByte(mixed[2])];
  }
  return null;
}

/** Color dodge channel: backdrop divided by inverted source, clamped. */
function colorDodgeChannel(src: number, dst: number): number {
  return src === 255 ? 255 : Math.min(255, Math.round((dst * 255) / (255 - src)));
}

/** Color burn channel: inverted source divides the inverted backdrop. */
function colorBurnChannel(src: number, dst: number): number {
  return src === 0 ? 0 : 255 - Math.min(255, Math.round(((255 - dst) * 255) / src));
}

/** Vivid light: color burn/dodge of the backdrop with the doubled source. */
function vividLightChannel(src: number, dst: number): number {
  if (src * 2 < 255) {
    const doubled = Math.min(255, src * 2);
    return doubled === 0 ? 0 : 255 - Math.min(255, Math.round(((255 - dst) * 255) / doubled));
  }
  const dodgeSrc = src * 2 - 255;
  return dodgeSrc === 255 ? 255 : Math.min(255, Math.round((dst * 255) / (255 - dodgeSrc)));
}

/** Blend one channel pair (0..255 bytes) for a layer blend mode. */
export function blendLayerChannel(mode: GnumarusLayerBlendMode, src: number, dst: number): number {
  switch (mode) {
    case "multiply":
      return Math.round((src * dst) / 255);
    case "screen":
      return Math.round(255 - ((255 - src) * (255 - dst)) / 255);
    case "darken":
      return Math.min(src, dst);
    case "lighten":
      return Math.max(src, dst);
    case "add":
      return Math.min(255, src + dst);
    case "difference":
      return Math.abs(src - dst);
    case "exclusion":
      return Math.round(src + dst - (2 * src * dst) / 255);
    case "subtract":
      return Math.max(0, dst - src);
    case "divide":
      // Lower / upper: a zero backdrop channel stays black; a zero source
      // channel over a non-zero backdrop clamps the infinite ratio to white.
      return dst === 0 ? 0 : src === 0 ? 255 : Math.min(255, Math.round((dst * 255) / src));
    case "color-dodge":
      return colorDodgeChannel(src, dst);
    case "color-burn":
      return colorBurnChannel(src, dst);
    case "linear-burn":
      return Math.max(0, src + dst - 255);
    case "overlay":
      // Multiply on dark backdrops, screen on light ones (split at 1/2).
      return dst * 2 < 255
        ? Math.round((2 * src * dst) / 255)
        : 255 - Math.round((2 * (255 - src) * (255 - dst)) / 255);
    case "hard-light":
      // Overlay with source and backdrop swapped.
      return src * 2 < 255
        ? Math.round((2 * src * dst) / 255)
        : 255 - Math.round((2 * (255 - src) * (255 - dst)) / 255);
    case "soft-light": {
      // Pegtop soft light: gentle S-curve around the backdrop.
      const s = src / 255;
      const d = dst / 255;
      let mixed: number;
      if (s <= 0.5) {
        mixed = d - (1 - 2 * s) * d * (1 - d);
      } else {
        const lift = d <= 0.25 ? ((16 * d - 12) * d + 4) * d : Math.sqrt(d);
        mixed = d + (2 * s - 1) * (lift - d);
      }
      return Math.min(255, Math.max(0, Math.round(mixed * 255)));
    }
    case "vivid-light":
      return vividLightChannel(src, dst);
    case "linear-light":
      // Linear burn/dodge of the backdrop with the doubled source, which
      // collapses to one clamp: backdrop + doubled source - full.
      return Math.min(255, Math.max(0, dst + 2 * src - 255));
    case "pin-light":
      // Darken/lighten of the backdrop with the doubled source.
      return src * 2 < 255 ? Math.min(dst, src * 2) : Math.max(dst, src * 2 - 255);
    case "hard-mix":
      // Krita's Hard Mix chooses Color Dodge where the backdrop channel is
      // above 50% (byte > 127) and Color Burn where it is at or below 50%.
      return dst > 127 ? colorDodgeChannel(src, dst) : colorBurnChannel(src, dst);
    case "darker-color":
    case "lighter-color":
    case "hue":
    case "saturation":
    case "color":
    case "luminosity":
      // Non-separable: whole pixels only, via blendWholePixel.
      throw new Error(`Non-separable blend mode ${mode} needs whole pixels`);
    case "dissolve":
      // Stochastic dithering needs coordinates: handled with the pixel
      // position by compositeBlendPixelOver, never per channel.
      throw new Error(`Non-separable blend mode ${mode} needs whole pixels`);
    case "normal":
    default:
      return src;
  }
}

/** Parse a blend mode, defaulting to normal for missing or invalid input. */
export function parseBlendMode(value: unknown): GnumarusBlendMode {
  if (value === "copy") {
    return "copy";
  }
  if (value === "eraser") {
    return "eraser";
  }
  return "normal";
}

export const GNUMARUS_UNLOCKED_CHANNELS: GnumarusChannelLock = {
  r: false,
  g: false,
  b: false,
  a: false,
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Parse a channel lock, defaulting to all unlocked for missing or invalid input. */
export function parseChannelLock(value: unknown): GnumarusChannelLock {
  if (!isRecord(value)) {
    return { ...GNUMARUS_UNLOCKED_CHANNELS };
  }
  return {
    r: value["r"] === true,
    g: value["g"] === true,
    b: value["b"] === true,
    a: value["a"] === true,
  };
}

export function areAllChannelsUnlocked(locked: GnumarusChannelLock): boolean {
  return locked.r !== true && locked.g !== true && locked.b !== true && locked.a !== true;
}

/**
 * Straight-alpha source-over composite of a flat color onto `buffer[i..i+3]`
 * with the given coverage used as opacity. Honors channel locks. Returns
 * false when nothing could be written (transparent source).
 */
function compositeNormal(
  buffer: Uint8ClampedArray,
  i: number,
  color: GnumarusRgba,
  coverage: number,
  locked: GnumarusChannelLock | undefined,
): boolean {
  const srcA = (color.a / 255) * coverage;
  if (!(srcA > 0)) {
    return false;
  }
  const dstA = buffer[i + 3] / 255;
  const outA = srcA + dstA * (1 - srcA);
  if (!(outA > 0)) {
    return false;
  }
  const inv = dstA * (1 - srcA);
  const outR = Math.round((color.r * srcA + buffer[i] * inv) / outA);
  const outG = Math.round((color.g * srcA + buffer[i + 1] * inv) / outA);
  const outB = Math.round((color.b * srcA + buffer[i + 2] * inv) / outA);
  const outAlpha = Math.round(outA * 255);
  if (locked === undefined || areAllChannelsUnlocked(locked)) {
    buffer[i] = outR;
    buffer[i + 1] = outG;
    buffer[i + 2] = outB;
    buffer[i + 3] = outAlpha;
    return true;
  }
  if (locked.r !== true) {
    buffer[i] = outR;
  }
  if (locked.g !== true) {
    buffer[i + 1] = outG;
  }
  if (locked.b !== true) {
    buffer[i + 2] = outB;
  }
  if (locked.a !== true) {
    buffer[i + 3] = outAlpha;
  }
  return true;
}

export function createPixelBuffer(width: number, height: number): Uint8ClampedArray {
  return new Uint8ClampedArray(width * height * 4);
}

/** Byte-exact equality for two pixel buffers (lengths must match too). */
export function buffersEqual(a: Uint8ClampedArray, b: Uint8ClampedArray): boolean {
  if (a.length !== b.length) {
    return false;
  }
  for (let index = 0; index < a.length; index += 1) {
    if (a[index] !== b[index]) {
      return false;
    }
  }
  return true;
}

/**
 * Split the alpha channel out as an opaque grayscale RGBA buffer
 * (black is fully transparent, white is fully opaque).
 */
export function extractAlphaPlane(buffer: Uint8ClampedArray, width: number, height: number): Uint8ClampedArray {
  if (buffer.length !== width * height * 4) {
    throw new Error(`Cannot extract alpha: expected ${width * height * 4} bytes, got ${buffer.length}.`);
  }
  const plane = new Uint8ClampedArray(buffer.length);
  for (let index = 0; index < width * height; index += 1) {
    const alpha = buffer[index * 4 + 3] ?? 0;
    plane[index * 4] = alpha;
    plane[index * 4 + 1] = alpha;
    plane[index * 4 + 2] = alpha;
    plane[index * 4 + 3] = 255;
  }
  return plane;
}

/**
 * Replace a color buffer's alpha with a grayscale plane's red channel.
 * Both buffers must hold exactly width x height RGBA bytes.
 */
export function applyAlphaPlane(
  color: Uint8ClampedArray,
  alpha: Uint8ClampedArray,
  width: number,
  height: number,
): Uint8ClampedArray {
  if (color.length !== width * height * 4 || alpha.length !== width * height * 4) {
    throw new Error(`Cannot apply alpha: expected ${width * height * 4} bytes per plane.`);
  }
  const out = new Uint8ClampedArray(color);
  for (let index = 0; index < width * height; index += 1) {
    out[index * 4 + 3] = alpha[index * 4] ?? 0;
  }
  return out;
}

export const GNUMARUS_MIN_LAYER_DIM = 1;
export const GNUMARUS_MAX_LAYER_DIM = 4096;

/** Textures may exceed layer dims (offset/rotated content); cap their size. */
export const GNUMARUS_MAX_TEXTURE_DIM = 4096;

export function clampLayerDim(value: number): number {
  if (!Number.isFinite(value)) {
    return GNUMARUS_MIN_LAYER_DIM;
  }
  return Math.min(GNUMARUS_MAX_LAYER_DIM, Math.max(GNUMARUS_MIN_LAYER_DIM, Math.floor(value)));
}

/**
 * Resize a pixel buffer preserving the top-left content.
 * Larger dimensions expand right and down with transparent pixels.
 * Smaller dimensions crop excess right and below.
 */
export function resizePixelBuffer(
  buffer: Uint8ClampedArray,
  oldWidth: number,
  oldHeight: number,
  newWidth: number,
  newHeight: number,
): Uint8ClampedArray {
  const next = new Uint8ClampedArray(newWidth * newHeight * 4);
  const copyWidth = Math.min(oldWidth, newWidth);
  const copyHeight = Math.min(oldHeight, newHeight);
  for (let y = 0; y < copyHeight; y += 1) {
    const src = (y * oldWidth) * 4;
    const dst = (y * newWidth) * 4;
    next.set(buffer.subarray(src, src + copyWidth * 4), dst);
  }
  return next;
}

/**
 * Nearest-neighbor downscale by a 0 < scale <= 1 factor (dims floored at
 * 1px): each output texel copies the source texel at its scaled origin.
 * Used for reduced-resolution caches where blockiness is acceptable.
 */
export function downscalePixelBufferNearest(
  buffer: Uint8ClampedArray,
  width: number,
  height: number,
  scale: number,
): { buffer: Uint8ClampedArray; width: number; height: number } {
  const gain = Number.isFinite(scale) && scale > 0 ? Math.min(1, scale) : 1;
  const scaledWidth = Math.max(1, Math.floor(width * gain));
  const scaledHeight = Math.max(1, Math.floor(height * gain));
  if (scaledWidth >= width && scaledHeight >= height) {
    return { buffer, width, height };
  }
  const next = new Uint8ClampedArray(scaledWidth * scaledHeight * 4);
  for (let y = 0; y < scaledHeight; y += 1) {
    const sourceY = Math.min(height - 1, Math.floor((y * height) / scaledHeight));
    for (let x = 0; x < scaledWidth; x += 1) {
      const sourceX = Math.min(width - 1, Math.floor((x * width) / scaledWidth));
      const from = (sourceY * width + sourceX) * 4;
      const to = (y * scaledWidth + x) * 4;
      next[to] = buffer[from] ?? 0;
      next[to + 1] = buffer[from + 1] ?? 0;
      next[to + 2] = buffer[from + 2] ?? 0;
      next[to + 3] = buffer[from + 3] ?? 0;
    }
  }
  return { buffer: next, width: scaledWidth, height: scaledHeight };
}

export interface GnumarusAlphaBoundingBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * Find the smallest axis-aligned box containing every pixel whose alpha is
 * strictly greater than `threshold`. Returns null when no pixel passes
 * (fully transparent under the threshold). The box edges are tight: each
 * border row and column holds at least one passing pixel.
 */
export function findAlphaBoundingBox(
  buffer: Uint8ClampedArray,
  width: number,
  height: number,
  threshold: number,
): GnumarusAlphaBoundingBox | null {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width < 1 || height < 1) {
    return null;
  }
  if (buffer.length < width * height * 4) {
    return null;
  }
  const limit = Math.min(254, Math.max(0, Math.floor(threshold)));
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < height; y += 1) {
    const row = y * width * 4;
    for (let x = 0; x < width; x += 1) {
      if (buffer[row + x * 4 + 3] > limit) {
        if (x < minX) {
          minX = x;
        }
        if (x > maxX) {
          maxX = x;
        }
        if (y < minY) {
          minY = y;
        }
        if (y > maxY) {
          maxY = y;
        }
      }
    }
  }
  if (maxX < 0) {
    return null;
  }
  return { left: minX, top: minY, width: maxX - minX + 1, height: maxY - minY + 1 };
}

/**
 * Copy a sub-rectangle out of an RGBA buffer (clamped to the buffer).
 * Returns null for empty or fully out-of-bounds boxes.
 */
export function cropBufferBox(
  buffer: Uint8ClampedArray,
  width: number,
  height: number,
  left: number,
  top: number,
  boxWidth: number,
  boxHeight: number,
): { buffer: Uint8ClampedArray; width: number; height: number } | null {
  if (buffer.length !== width * height * 4) {
    return null;
  }
  const x0 = Math.max(0, Math.floor(left));
  const y0 = Math.max(0, Math.floor(top));
  const x1 = Math.min(width, x0 + Math.max(0, Math.floor(boxWidth)));
  const y1 = Math.min(height, y0 + Math.max(0, Math.floor(boxHeight)));
  const outWidth = x1 - x0;
  const outHeight = y1 - y0;
  if (outWidth < 1 || outHeight < 1) {
    return null;
  }
  const out = new Uint8ClampedArray(outWidth * outHeight * 4);
  for (let y = 0; y < outHeight; y += 1) {
    const src = ((y0 + y) * width + x0) * 4;
    out.set(buffer.subarray(src, src + outWidth * 4), y * outWidth * 4);
  }
  return { buffer: out, width: outWidth, height: outHeight };
}

export function clearPixelBuffer(buffer: Uint8ClampedArray, locked: GnumarusChannelLock | undefined = undefined): void {
  if (locked === undefined || areAllChannelsUnlocked(locked)) {
    buffer.fill(0);
    return;
  }
  for (let i = 0; i < buffer.length; i += 4) {
    if (locked.r !== true) {
      buffer[i] = 0;
    }
    if (locked.g !== true) {
      buffer[i + 1] = 0;
    }
    if (locked.b !== true) {
      buffer[i + 2] = 0;
    }
    if (locked.a !== true) {
      buffer[i + 3] = 0;
    }
  }
}

export function setPixel(
  buffer: Uint8ClampedArray,
  width: number,
  height: number,
  x: number,
  y: number,
  color: GnumarusRgba,
  locked: GnumarusChannelLock | undefined = undefined,
  blend: GnumarusBlendMode = "normal",
  wrap: GnumarusWrapMode = "off",
  gate: GnumarusPixelWriteGate | undefined = undefined,
): boolean {
  if (gate !== undefined && !gate.allow(x, y)) {
    return false;
  }
  if (gate !== undefined) {
    color = gate.colorFor(x, y, color);
  }
  let px = x;
  let py = y;
  if (wrap !== "off") {
    const wrapped = wrapLayerPixel(x, y, width, height, wrap);
    if (wrapped === null) {
      return false;
    }
    px = wrapped.x;
    py = wrapped.y;
  } else if (x < 0 || y < 0 || x >= width || y >= height) {
    return false;
  }
  const i = (py * width + px) * 4;
  if (blend === "eraser") {
    // Eraser ignores RGB and subtracts the paint alpha from the pixel alpha.
    if (locked?.a !== true) {
      buffer[i + 3] = Math.max(0, Math.round(buffer[i + 3] - color.a));
    }
    return true;
  }
  if (blend === "copy") {
    if (locked === undefined || areAllChannelsUnlocked(locked)) {
      buffer[i] = color.r;
      buffer[i + 1] = color.g;
      buffer[i + 2] = color.b;
      buffer[i + 3] = color.a;
      return true;
    }
    if (locked.r !== true) {
      buffer[i] = color.r;
    }
    if (locked.g !== true) {
      buffer[i + 1] = color.g;
    }
    if (locked.b !== true) {
      buffer[i + 2] = color.b;
    }
    if (locked.a !== true) {
      buffer[i + 3] = color.a;
    }
    return true;
  }
  // Normal painting: straight-alpha source-over composite.
  compositeNormal(buffer, i, color, 1, locked);
  return true;
}

export function getPixel(
  buffer: Uint8ClampedArray,
  width: number,
  height: number,
  x: number,
  y: number,
): GnumarusRgba | null {
  if (x < 0 || y < 0 || x >= width || y >= height) {
    return null;
  }
  const i = (y * width + x) * 4;
  return { r: buffer[i], g: buffer[i + 1], b: buffer[i + 2], a: buffer[i + 3] };
}

/** Bresenham line with solid pixels, no anti-aliasing (pixel-art brush). */
export function drawPixelLine(
  buffer: Uint8ClampedArray,
  width: number,
  height: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  color: GnumarusRgba,
  locked: GnumarusChannelLock | undefined = undefined,
  blend: GnumarusBlendMode = "normal",
  wrap: GnumarusWrapMode = "off",
  gate: GnumarusPixelWriteGate | undefined = undefined,
): void {
  let x = x0;
  let y = y0;
  const dx = Math.abs(x1 - x0);
  const dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;
  for (;;) {
    setPixel(buffer, width, height, x, y, color, locked, blend, wrap, gate);
    if (x === x1 && y === y1) {
      break;
    }
    const e2 = 2 * err;
    if (e2 > -dy) {
      err -= dy;
      x += sx;
    }
    if (e2 < dx) {
      err += dx;
      y += sy;
    }
  }
}

/**
 * Summed-area table of a byte mask: sat[y * (width + 1) + x] holds the sum
 * of walls[0..y-1][0..x-1], so any clamped box sum is one O(1) lookup.
 */
function summedAreaTable(src: Uint8Array, width: number, height: number): Uint32Array {
  const sat = new Uint32Array((width + 1) * (height + 1));
  for (let y = 0; y < height; y += 1) {
    let rowSum = 0;
    for (let x = 0; x < width; x += 1) {
      rowSum += src[y * width + x] as number;
      sat[(y + 1) * (width + 1) + (x + 1)] = (sat[y * (width + 1) + (x + 1)] as number) + rowSum;
    }
  }
  return sat;
}

/** Inclusive, edge-clamped box sum from a summed-area table. */
function boxSum(sat: Uint32Array, width: number, height: number, x0: number, y0: number, x1: number, y1: number): number {
  const ax = Math.min(Math.max(x0, 0), width - 1);
  const ay = Math.min(Math.max(y0, 0), height - 1);
  const bx = Math.min(Math.max(x1, 0), width - 1);
  const by = Math.min(Math.max(y1, 0), height - 1);
  if (bx < ax || by < ay) {
    return 0;
  }
  const stride = width + 1;
  return (
    (sat[(by + 1) * stride + (bx + 1)] as number) -
    (sat[ay * stride + (bx + 1)] as number) -
    (sat[(by + 1) * stride + ax] as number) +
    (sat[ay * stride + ax] as number)
  );
}

/**
 * Square morphological closing (dilate then erode) with a Chebyshev radius:
 * bridges straight wall gaps up to twice the radius while leaving longer
 * walls untouched. Dilation marks every pixel within the radius of a wall;
 * erosion keeps the pixels whose full window survived dilation.
 * Note: a square element cannot bridge thin *diagonal* gaps (erosion
 * always reopens the single-pixel diagonal bridge), so diagonal breaks
 * are handled separately by `bridgeDiagonalGaps` below.
 */
function closeStraightGaps(walls: Uint8Array, width: number, height: number, radius: number): Uint8Array {
  const sat = summedAreaTable(walls, width, height);
  const dilated = new Uint8Array(width * height);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      dilated[y * width + x] = boxSum(sat, width, height, x - radius, y - radius, x + radius, y + radius) > 0 ? 1 : 0;
    }
  }
  const satDilated = summedAreaTable(dilated, width, height);
  const closed = new Uint8Array(width * height);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      // Out-of-bounds counts as free space: a clamped window would shrink
      // near the border and wrongly preserve dilated walls there (spurious
      // bands along the canvas edges). Border walls themselves are restored
      // by the union with the input in `closeWallGaps`.
      if (x - radius < 0 || y - radius < 0 || x + radius >= width || y + radius >= height) {
        closed[y * width + x] = 0;
        continue;
      }
      const full = (2 * radius + 1) * (2 * radius + 1);
      closed[y * width + x] =
        boxSum(satDilated, width, height, x - radius, y - radius, x + radius, y + radius) === full ? 1 : 0;
    }
  }
  return closed;
}

/**
 * Bridge diagonal wall breaks: a free pixel with walls on both opposite
 * strict diagonals (NW+SE or NE+SW rays within the radius) *and* a fully
 * free orthogonal cross of the same radius becomes a wall. Strict rays
 * (not quadrants) keep perpendicular structures apart, and the cross
 * keeps inside corners untouched; wide open areas never qualify. Single
 * pass over the original mask (never cascades).
 */
function bridgeDiagonalGaps(walls: Uint8Array, width: number, height: number, radius: number): Uint8Array {
  const out = walls.slice();
  const isWall = (x: number, y: number): boolean =>
    x >= 0 && y >= 0 && x < width && y < height && walls[y * width + x] === 1;
  // A diagonal ray has a wall when any of its first `radius` cells is one.
  const rayHasWall = (x: number, y: number, dx: number, dy: number): boolean => {
    for (let step = 1; step <= radius; step += 1) {
      if (isWall(x + dx * step, y + dy * step)) {
        return true;
      }
    }
    return false;
  };
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (walls[y * width + x] === 1) {
        continue;
      }
      // Inside corners sit next to walls orthogonally: the whole cross
      // (not just the neighbors) must be free, so wide radii cannot see
      // past a corner into perpendicular walls.
      let clear = true;
      for (let delta = 1; delta <= radius; delta += 1) {
        if (isWall(x - delta, y) || isWall(x + delta, y) || isWall(x, y - delta) || isWall(x, y + delta)) {
          clear = false;
          break;
        }
      }
      if (!clear) {
        continue;
      }
      const nw = rayHasWall(x, y, -1, -1);
      const se = rayHasWall(x, y, 1, 1);
      const ne = rayHasWall(x, y, 1, -1);
      const sw = rayHasWall(x, y, -1, 1);
      if ((nw && se) || (ne && sw)) {
        out[y * width + x] = 1;
      }
    }
  }
  return out;
}

/**
 * Binary wall closing for gap-tolerant flood fill: square closing (straight
 * gaps up to twice the radius; out-of-bounds counts as free space so no
 * spurious bands form along the canvas edges) union single-pixel diagonal
 * bridges. Extensive: no input wall is ever removed (border walls are
 * re-added by the union). Returns a new mask; the input is unchanged.
 * A radius of 0 (or a size mismatch) returns an identical copy.
 */
export function closeWallGaps(
  walls: Uint8Array,
  width: number,
  height: number,
  radius: number,
): Uint8Array {
  if (radius <= 0 || width < 1 || height < 1 || walls.length !== width * height) {
    return walls.slice();
  }
  const straight = closeStraightGaps(walls, width, height, radius);
  const diagonal = bridgeDiagonalGaps(walls, width, height, radius);
  for (let index = 0; index < straight.length; index += 1) {
    if (diagonal[index] === 1 || walls[index] === 1) {
      straight[index] = 1;
    }
  }
  return straight;
}

/**
 * 4-way flood fill of the contiguous region holding the exact start pixel
 * RGBA value. Writes `color` with the same channel-lock masking as `setPixel`.
 * Returns the number of region pixels visited (0 when out of bounds or, in
 * copy mode, when the region already holds `color`). In other modes the
 * same-color early exit is skipped because the fill can still change pixels
 * (normal translucent blends, eraser subtraction). Uses a `Uint8Array`
 * visited mask plus an explicit stack so large fills never recurse and RAM
 * stays proportional to the image (one byte per pixel plus frontier).
 * `gapRadius` bridges boundary gaps up to twice its value (a morphological
 * closing of the wall mask): the fill will not leak through them. Zero
 * skips the closing pass entirely, keeping the exact legacy behavior.
 */
export function floodFill(
  buffer: Uint8ClampedArray,
  width: number,
  height: number,
  startX: number,
  startY: number,
  color: GnumarusRgba,
  locked: GnumarusChannelLock | undefined = undefined,
  blend: GnumarusBlendMode = "normal",
  gate: GnumarusPixelWriteGate | undefined = undefined,
  gapRadius = 0,
): number {
  if (!Number.isInteger(startX) || !Number.isInteger(startY)) {
    return 0;
  }
  if (startX < 0 || startY < 0 || startX >= width || startY >= height) {
    return 0;
  }
  if (width < 1 || height < 1) {
    return 0;
  }
  const startIndex = (startY * width + startX) * 4;
  const targetR = buffer[startIndex];
  const targetG = buffer[startIndex + 1];
  const targetB = buffer[startIndex + 2];
  const targetA = buffer[startIndex + 3];
  if (
    blend === "copy" &&
    targetR === color.r &&
    targetG === color.g &&
    targetB === color.b &&
    targetA === color.a
  ) {
    return 0;
  }
  // Gap closing builds a second wall mask with small boundary gaps
  // bridged; closing is extensive, so free(closed) is a subset of the
  // plain region and every traversed pixel below is paintable.
  let closed: Uint8Array | null = null;
  if (gapRadius > 0) {
    const walls = new Uint8Array(width * height);
    for (let index = 0; index < width * height; index += 1) {
      const at = index * 4;
      walls[index] =
        buffer[at] !== targetR || buffer[at + 1] !== targetG || buffer[at + 2] !== targetB || buffer[at + 3] !== targetA
          ? 1
          : 0;
    }
    closed = closeWallGaps(walls, width, height, gapRadius);
  }
  const visited = new Uint8Array(width * height);
  const stack: number[] = [startY * width + startX];
  visited[startY * width + startX] = 1;
  let filled = 0;
  while (stack.length > 0) {
    const index = stack.pop();
    if (index === undefined) {
      break;
    }
    const x = index % width;
    const y = Math.floor(index / width);
    const i = index * 4;
    const isWall =
      closed !== null
        ? closed[index] === 1
        : buffer[i] !== targetR || buffer[i + 1] !== targetG || buffer[i + 2] !== targetB || buffer[i + 3] !== targetA;
    if (isWall) {
      continue;
    }
    // The gate clips writes (e.g. to the floating selection) while the
    // region walk still crosses disallowed pixels, so contiguous areas
    // beyond the selection edge fill exactly like an unclipped fill
    // intersected with the selection.
    if (gate === undefined || gate.allow(x, y)) {
      setPixel(buffer, width, height, x, y, color, locked, blend);
      filled += 1;
    }
    if (x > 0) {
      const neighbor = index - 1;
      if (visited[neighbor] !== 1) {
        visited[neighbor] = 1;
        stack.push(neighbor);
      }
    }
    if (x + 1 < width) {
      const neighbor = index + 1;
      if (visited[neighbor] !== 1) {
        visited[neighbor] = 1;
        stack.push(neighbor);
      }
    }
    if (y > 0) {
      const neighbor = index - width;
      if (visited[neighbor] !== 1) {
        visited[neighbor] = 1;
        stack.push(neighbor);
      }
    }
    if (y + 1 < height) {
      const neighbor = index + width;
      if (visited[neighbor] !== 1) {
        visited[neighbor] = 1;
        stack.push(neighbor);
      }
    }
  }
  return filled;
}

export type GnumarusBrushShape = "square" | "circle" | "line";

export const GNUMARUS_MIN_BRUSH_SIZE = 1;
export const GNUMARUS_MAX_BRUSH_SIZE = 64;
export const GNUMARUS_MIN_BRUSH_SIZE_FLOAT = 0.1;

/** Clamp a brush size to the supported integer range 1..max (default 64). */
export function clampBrushSize(value: number, max: number = GNUMARUS_MAX_BRUSH_SIZE): number {
  if (!Number.isFinite(value)) {
    return GNUMARUS_MIN_BRUSH_SIZE;
  }
  return Math.min(max, Math.max(GNUMARUS_MIN_BRUSH_SIZE, Math.floor(value)));
}

/** Clamp a brush/line width to the supported float range 0.1..max (default 64, no rounding). */
export function clampBrushSizeFloat(value: number, max: number = GNUMARUS_MAX_BRUSH_SIZE): number {
  if (!Number.isFinite(value)) {
    return GNUMARUS_MIN_BRUSH_SIZE;
  }
  return Math.min(max, Math.max(GNUMARUS_MIN_BRUSH_SIZE_FLOAT, value));
}

/** Largest boundary gap (pixels) the bucket fill bridges instead of leaking through. */
export const GNUMARUS_MAX_FILL_GAP = 16;

/** Clamp a fill gap size to the supported integer range 0..16. */
export function clampFillGap(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.min(GNUMARUS_MAX_FILL_GAP, Math.max(0, Math.floor(value)));
}

/** Round a float width to the nearest integer for non-anti-aliased painting (min 1, max defaults to 64). */
export function roundBrushSizeForAliased(value: number, max: number = GNUMARUS_MAX_BRUSH_SIZE): number {
  if (!Number.isFinite(value)) {
    return GNUMARUS_MIN_BRUSH_SIZE;
  }
  return Math.min(max, Math.max(GNUMARUS_MIN_BRUSH_SIZE, Math.round(value)));
}

/** Parse a brush shape, defaulting to square for missing or invalid input. */
export function parseBrushShape(value: unknown): GnumarusBrushShape {
  return value === "circle" ? "circle" : value === "line" ? "line" : "square";
}

/** Clamp a brush rotation angle to -180..180 degrees (0 when not finite). */
export function clampBrushAngle(value: unknown): number {
  const num = typeof value === "number" && Number.isFinite(value) ? value : 0;
  return Math.min(180, Math.max(-180, num));
}

export type GnumarusPressureResponse = "none" | "size" | "opacity" | "size+opacity";

/** Parse a pressure response, defaulting to none for missing or invalid input. */
export function parsePressureResponse(value: unknown): GnumarusPressureResponse {
  return value === "size" || value === "opacity" || value === "size+opacity" ? value : "none";
}

/**
 * Normalize a pointer pressure reading to 0..1. Mouse buttons report a
 * fixed 0.5, which carries no information, so mice always read full
 * pressure. A zero (or garbage) reading on contact means the platform
 * reports no force — notably iOS touch, which always reads 0 — while real
 * sensors read above zero while touching, so zero reads full like a mouse.
 */
export function normalizePointerPressure(pointerType: string, pressure: number): number {
  if (pointerType === "mouse") {
    return 1;
  }
  if (!Number.isFinite(pressure) || pressure <= 0) {
    return 1;
  }
  return Math.min(1, pressure);
}

/** Stroke size multiplier for a pressure mode (max pressure paints full size). */
export function pressureSizeMultiplier(response: GnumarusPressureResponse, pressure: number): number {
  return response === "size" || response === "size+opacity" ? pressure : 1;
}

/**
 * Pen-pressure size inside a min/max range. `gain` is the 0..1 curve output
 * (1 = full pressure); size-active modes interpolate min→max, other modes
 * always paint the max. Out-of-range gains and swapped bounds are clamped.
 */
export function pressureSizeInRange(
  response: GnumarusPressureResponse,
  gain: number,
  min: number,
  max: number,
): number {
  const lo = Math.min(min, max);
  const hi = Math.max(min, max);
  if (!(response === "size" || response === "size+opacity")) {
    return hi;
  }
  const clamped = Number.isFinite(gain) ? Math.min(1, Math.max(0, gain)) : 1;
  return lo + (hi - lo) * clamped;
}

/** Stroke alpha multiplier for a pressure mode (max pressure paints full alpha). */
export function pressureAlphaMultiplier(response: GnumarusPressureResponse, pressure: number): number {
  return response === "opacity" || response === "size+opacity" ? pressure : 1;
}

export type GnumarusBrushSource = "tip" | "selection";

/** Parse a brush source, defaulting to the geometric tip. */
export function parseBrushSource(value: unknown): GnumarusBrushSource {
  return value === "selection" ? "selection" : "tip";
}

export type GnumarusSelectionBrushMode = "stamp" | "origin" | "destination";

/** Parse a selection-brush mode, defaulting to per-dab stamping. */
export function parseSelectionBrushMode(value: unknown): GnumarusSelectionBrushMode {
  if (value === "origin") {
    return "origin";
  }
  if (value === "destination") {
    return "destination";
  }
  return "stamp";
}

/** Captured selection content usable as a brush (straight RGBA + coverage). */
export interface GnumarusSelectionBrush {
  buffer: Uint8ClampedArray;
  mask: Uint8Array;
  width: number;
  height: number;
}

function validSelectionBrush(brush: GnumarusSelectionBrush): boolean {
  return (
    Number.isInteger(brush.width) &&
    Number.isInteger(brush.height) &&
    brush.width >= 1 &&
    brush.height >= 1 &&
    brush.buffer.length === brush.width * brush.height * 4 &&
    brush.mask.length === brush.width * brush.height
  );
}

/**
 * Integer dab offsets (relative to the rounded dab center) of a brush tip.
 * Angles are degrees clockwise (screen space, y down): 0 keeps the unrotated
 * footprint. Line walks one Bresenham segment of length `tip` through the
 * center; circle uses the same disk test as the plain stamp; square tests
 * the inverse-rotated box.
 */
export function rotatedStampOffsets(tip: number, shape: GnumarusBrushShape, angleDeg: number): Array<[number, number]> {
  const angle = (clampBrushAngle(angleDeg) * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const out: Array<[number, number]> = [];
  const push = (dx: number, dy: number): void => {
    // Normalize -0 so offsets compare cleanly (+0 everywhere).
    out.push([dx === 0 ? 0 : dx, dy === 0 ? 0 : dy]);
  };
  if (shape === "line") {
    const half = (tip - 1) / 2;
    const ex = Math.round(half * cos);
    const ey = Math.round(half * sin);
    let x = -ex;
    let y = -ey;
    const dx = Math.abs(ex * 2);
    const dy = Math.abs(ey * 2);
    const sx = ex >= 0 ? 1 : -1;
    const sy = ey >= 0 ? 1 : -1;
    let err = dx - dy;
    for (;;) {
      push(x, y);
      if (x === ex && y === ey) {
        break;
      }
      const e2 = 2 * err;
      if (e2 > -dy) {
        err -= dy;
        x += sx;
      }
      if (e2 < dx) {
        err += dx;
        y += sy;
      }
    }
    return out;
  }
  if (shape === "circle") {
    // Same disk test as the plain stamp path: iterate the tip box and test
    // 0-based coords against the fractional center (bit-identical at angle 0).
    const center = (tip - 1) / 2;
    const threshold = Math.max(0, (tip * tip) / 4 - 0.5);
    const anchor = Math.floor((tip - 1) / 2);
    for (let dy = 0; dy < tip; dy += 1) {
      for (let dx = 0; dx < tip; dx += 1) {
        const distSquared = (dx - center) * (dx - center) + (dy - center) * (dy - center);
        if (distSquared <= threshold + 1e-9) {
          push(dx - anchor, dy - anchor);
        }
      }
    }
    return out;
  }
  const halfBox = (tip - 1) / 2;
  const reach = Math.ceil(halfBox * (Math.abs(cos) + Math.abs(sin)));
  for (let oy = -reach; oy <= reach; oy += 1) {
    for (let ox = -reach; ox <= reach; ox += 1) {
      const rx = ox * cos + oy * sin;
      const ry = -ox * sin + oy * cos;
      if (Math.max(Math.abs(rx), Math.abs(ry)) <= halfBox + 1e-9) {
        push(ox, oy);
      }
    }
  }
  return out;
}

/**
 * Stamp a solid brush tip centered near (centerX, centerY).
 * Square paints the full size x size box; circle paints the disk mask
 * (squared distance from the box center within (size/2)^2 - 0.5, floored at 0,
 * so 1px is one pixel, 2px is 2x2, 3px is a plus, 4px cuts corners, and so on).
 * The box top-left is (center - floor((size-1)/2)). Out-of-bounds pixels are skipped.
 */
export function drawBrushStamp(
  buffer: Uint8ClampedArray,
  width: number,
  height: number,
  centerX: number,
  centerY: number,
  size: number,
  shape: GnumarusBrushShape,
  color: GnumarusRgba,
  locked: GnumarusChannelLock | undefined = undefined,
  blend: GnumarusBlendMode = "normal",
  wrap: GnumarusWrapMode = "off",
  maxSize: number = GNUMARUS_MAX_BRUSH_SIZE,
  gate: GnumarusPixelWriteGate | undefined = undefined,
  angleDeg = 0,
): void {
  const tip = clampBrushSize(size, maxSize);
  const anchor = Math.floor((tip - 1) / 2);
  const left = Math.round(centerX) - anchor;
  const top = Math.round(centerY) - anchor;
  const angle = clampBrushAngle(angleDeg);
  if (shape === "line" || (shape !== "circle" && angle !== 0)) {
    // Rotated or line tip: one generic per-pixel pass (locks, blend,
    // wrap and gate all honored by setPixel). Circle ignores the angle.
    const cx = Math.round(centerX);
    const cy = Math.round(centerY);
    for (const [dx, dy] of rotatedStampOffsets(tip, shape, angle)) {
      setPixel(buffer, width, height, cx + dx, cy + dy, color, locked, blend, wrap, gate);
    }
    return;
  }
  if (gate !== undefined && wrap === "off") {
    // Pixel-art brushes (spray/dither/shade) need per-pixel decisions, so
    // they take the instructive setPixel path instead of the fast blits.
    if (shape === "square") {
      for (let dy = 0; dy < tip; dy += 1) {
        for (let dx = 0; dx < tip; dx += 1) {
          setPixel(buffer, width, height, left + dx, top + dy, color, locked, blend, wrap, gate);
        }
      }
      return;
    }
    const centerG = (tip - 1) / 2;
    const thresholdG = Math.max(0, (tip * tip) / 4 - 0.5);
    for (let dy = 0; dy < tip; dy += 1) {
      for (let dx = 0; dx < tip; dx += 1) {
        const distSquared = (dx - centerG) * (dx - centerG) + (dy - centerG) * (dy - centerG);
        if (distSquared <= thresholdG + 1e-9) {
          setPixel(buffer, width, height, left + dx, top + dy, color, locked, blend, wrap, gate);
        }
      }
    }
    return;
  }
  if (wrap !== "off") {
    if (shape === "square") {
      for (let dy = 0; dy < tip; dy += 1) {
        for (let dx = 0; dx < tip; dx += 1) {
          setPixel(buffer, width, height, left + dx, top + dy, color, locked, blend, wrap, gate);
        }
      }
      return;
    }
    const centerW = (tip - 1) / 2;
    const thresholdW = Math.max(0, (tip * tip) / 4 - 0.5);
    for (let dy = 0; dy < tip; dy += 1) {
      for (let dx = 0; dx < tip; dx += 1) {
        const distSquared = (dx - centerW) * (dx - centerW) + (dy - centerW) * (dy - centerW);
        if (distSquared <= thresholdW + 1e-9) {
          setPixel(buffer, width, height, left + dx, top + dy, color, locked, blend, wrap, gate);
        }
      }
    }
    return;
  }
  const r = color.r | 0;
  const g = color.g | 0;
  const b = color.b | 0;
  const a = color.a | 0;
  const unlocked = locked === undefined || areAllChannelsUnlocked(locked);
  const lockR = !unlocked && locked !== undefined && locked.r === true;
  const lockG = !unlocked && locked !== undefined && locked.g === true;
  const lockB = !unlocked && locked !== undefined && locked.b === true;
  const lockA = !unlocked && locked !== undefined && locked.a === true;
  if (blend === "eraser") {
    if (lockA) {
      return;
    }
    if (shape === "square") {
      const x0 = Math.max(0, left);
      const x1 = Math.min(width - 1, left + tip - 1);
      const y0 = Math.max(0, top);
      const y1 = Math.min(height - 1, top + tip - 1);
      for (let y = y0; y <= y1; y += 1) {
        const row = y * width * 4;
        for (let x = x0; x <= x1; x += 1) {
          const i = row + x * 4;
          buffer[i + 3] = Math.max(0, Math.round((buffer[i + 3] ?? 0) - a));
        }
      }
      return;
    }
    const centerE = (tip - 1) / 2;
    const thresholdE = Math.max(0, (tip * tip) / 4 - 0.5);
    const x0e = Math.max(0, left);
    const x1e = Math.min(width - 1, left + tip - 1);
    const y0e = Math.max(0, top);
    const y1e = Math.min(height - 1, top + tip - 1);
    for (let y = y0e; y <= y1e; y += 1) {
      const dy = y - top - centerE;
      const row = y * width * 4;
      for (let x = x0e; x <= x1e; x += 1) {
        const dx = x - left - centerE;
        if (dx * dx + dy * dy > thresholdE + 1e-9) {
          continue;
        }
        const i = row + x * 4;
        buffer[i + 3] = Math.max(0, Math.round((buffer[i + 3] ?? 0) - a));
      }
    }
    return;
  }
  if (blend === "copy") {
    if (shape === "square") {
      const x0 = Math.max(0, left);
      const x1 = Math.min(width - 1, left + tip - 1);
      const y0 = Math.max(0, top);
      const y1 = Math.min(height - 1, top + tip - 1);
      for (let y = y0; y <= y1; y += 1) {
        const row = y * width * 4;
        for (let x = x0; x <= x1; x += 1) {
          const i = row + x * 4;
          if (unlocked) {
            buffer[i] = r;
            buffer[i + 1] = g;
            buffer[i + 2] = b;
            buffer[i + 3] = a;
          } else {
            if (!lockR) {
              buffer[i] = r;
            }
            if (!lockG) {
              buffer[i + 1] = g;
            }
            if (!lockB) {
              buffer[i + 2] = b;
            }
            if (!lockA) {
              buffer[i + 3] = a;
            }
          }
        }
      }
      return;
    }
    const centerC = (tip - 1) / 2;
    const thresholdC = Math.max(0, (tip * tip) / 4 - 0.5);
    const x0c = Math.max(0, left);
    const x1c = Math.min(width - 1, left + tip - 1);
    const y0c = Math.max(0, top);
    const y1c = Math.min(height - 1, top + tip - 1);
    for (let y = y0c; y <= y1c; y += 1) {
      const dy = y - top - centerC;
      const row = y * width * 4;
      for (let x = x0c; x <= x1c; x += 1) {
        const dx = x - left - centerC;
        if (dx * dx + dy * dy > thresholdC + 1e-9) {
          continue;
        }
        const i = row + x * 4;
        if (unlocked) {
          buffer[i] = r;
          buffer[i + 1] = g;
          buffer[i + 2] = b;
          buffer[i + 3] = a;
        } else {
          if (!lockR) {
            buffer[i] = r;
          }
          if (!lockG) {
            buffer[i + 1] = g;
          }
          if (!lockB) {
            buffer[i + 2] = b;
          }
          if (!lockA) {
            buffer[i + 3] = a;
          }
        }
      }
    }
    return;
  }
  const srcA = a / 255;
  if (!(srcA > 0)) {
    return;
  }
  const invSrcA = 1 - srcA;
  if (shape === "square") {
    const x0 = Math.max(0, left);
    const x1 = Math.min(width - 1, left + tip - 1);
    const y0 = Math.max(0, top);
    const y1 = Math.min(height - 1, top + tip - 1);
    if (unlocked) {
      for (let y = y0; y <= y1; y += 1) {
        const row = y * width * 4;
        for (let x = x0; x <= x1; x += 1) {
          const i = row + x * 4;
          const dstA = (buffer[i + 3] ?? 0) / 255;
          const outA = srcA + dstA * invSrcA;
          if (!(outA > 0)) {
            continue;
          }
          const inv = dstA * invSrcA;
          buffer[i] = Math.round((r * srcA + (buffer[i] ?? 0) * inv) / outA);
          buffer[i + 1] = Math.round((g * srcA + (buffer[i + 1] ?? 0) * inv) / outA);
          buffer[i + 2] = Math.round((b * srcA + (buffer[i + 2] ?? 0) * inv) / outA);
          buffer[i + 3] = Math.round(outA * 255);
        }
      }
      return;
    }
    for (let y = y0; y <= y1; y += 1) {
      const row = y * width * 4;
      for (let x = x0; x <= x1; x += 1) {
        const i = row + x * 4;
        const dstA = (buffer[i + 3] ?? 0) / 255;
        const outA = srcA + dstA * invSrcA;
        if (!(outA > 0)) {
          continue;
        }
        const inv = dstA * invSrcA;
        if (!lockR) {
          buffer[i] = Math.round((r * srcA + (buffer[i] ?? 0) * inv) / outA);
        }
        if (!lockG) {
          buffer[i + 1] = Math.round((g * srcA + (buffer[i + 1] ?? 0) * inv) / outA);
        }
        if (!lockB) {
          buffer[i + 2] = Math.round((b * srcA + (buffer[i + 2] ?? 0) * inv) / outA);
        }
        if (!lockA) {
          buffer[i + 3] = Math.round(outA * 255);
        }
      }
    }
    return;
  }
  const center = (tip - 1) / 2;
  const threshold = Math.max(0, (tip * tip) / 4 - 0.5);
  const x0 = Math.max(0, left);
  const x1 = Math.min(width - 1, left + tip - 1);
  const y0 = Math.max(0, top);
  const y1 = Math.min(height - 1, top + tip - 1);
  if (unlocked) {
    for (let y = y0; y <= y1; y += 1) {
      const dy = y - top - center;
      const row = y * width * 4;
      for (let x = x0; x <= x1; x += 1) {
        const dx = x - left - center;
        if (dx * dx + dy * dy > threshold + 1e-9) {
          continue;
        }
        const i = row + x * 4;
        const dstA = (buffer[i + 3] ?? 0) / 255;
        const outA = srcA + dstA * invSrcA;
        if (!(outA > 0)) {
          continue;
        }
        const inv = dstA * invSrcA;
        buffer[i] = Math.round((r * srcA + (buffer[i] ?? 0) * inv) / outA);
        buffer[i + 1] = Math.round((g * srcA + (buffer[i + 1] ?? 0) * inv) / outA);
        buffer[i + 2] = Math.round((b * srcA + (buffer[i + 2] ?? 0) * inv) / outA);
        buffer[i + 3] = Math.round(outA * 255);
      }
    }
    return;
  }
  for (let y = y0; y <= y1; y += 1) {
    const dy = y - top - center;
    const row = y * width * 4;
    for (let x = x0; x <= x1; x += 1) {
      const dx = x - left - center;
      if (dx * dx + dy * dy > threshold + 1e-9) {
        continue;
      }
      const i = row + x * 4;
      const dstA = (buffer[i + 3] ?? 0) / 255;
      const outA = srcA + dstA * invSrcA;
      if (!(outA > 0)) {
        continue;
      }
      const inv = dstA * invSrcA;
      if (!lockR) {
        buffer[i] = Math.round((r * srcA + (buffer[i] ?? 0) * inv) / outA);
      }
      if (!lockG) {
        buffer[i + 1] = Math.round((g * srcA + (buffer[i + 1] ?? 0) * inv) / outA);
      }
      if (!lockB) {
        buffer[i + 2] = Math.round((b * srcA + (buffer[i + 2] ?? 0) * inv) / outA);
      }
      if (!lockA) {
        buffer[i + 3] = Math.round(outA * 255);
      }
    }
  }
}

/**
 * Stamp a captured selection as a brush dab centered near (centerX, centerY).
 * The whole capture is stamped (anchored by its own center); per-texel alpha
 * is the image alpha times the capture mask times `flow`, composited with
 * the standard channel-lock/blend/wrap/gate handling of setPixel.
 */
export function drawImageStamp(
  buffer: Uint8ClampedArray,
  width: number,
  height: number,
  centerX: number,
  centerY: number,
  brush: GnumarusSelectionBrush,
  flow: number,
  locked: GnumarusChannelLock | undefined = undefined,
  blend: GnumarusBlendMode = "normal",
  wrap: GnumarusWrapMode = "off",
  gate: GnumarusPixelWriteGate | undefined = undefined,
): void {
  if (!validSelectionBrush(brush)) {
    return;
  }
  const gain = Math.min(1, Math.max(0, flow));
  if (!(gain > 0)) {
    return;
  }
  const left = Math.round(centerX) - Math.floor((brush.width - 1) / 2);
  const top = Math.round(centerY) - Math.floor((brush.height - 1) / 2);
  for (let iy = 0; iy < brush.height; iy += 1) {
    for (let ix = 0; ix < brush.width; ix += 1) {
      const at = (iy * brush.width + ix) * 4;
      const masked = ((brush.buffer[at + 3] ?? 0) / 255) * ((brush.mask[iy * brush.width + ix] ?? 0) / 255) * gain;
      if (!(masked > 0)) {
        continue;
      }
      setPixel(
        buffer,
        width,
        height,
        left + ix,
        top + iy,
        { r: brush.buffer[at] ?? 0, g: brush.buffer[at + 1] ?? 0, b: brush.buffer[at + 2] ?? 0, a: Math.round(masked * 255) },
        locked,
        blend,
        wrap,
        gate,
      );
    }
  }
}

/**
 * Paint through the geometric tip footprint (shape/size/angle mask) sampling
 * the captured selection as a wrapping pattern. The pattern stays put while
 * the dab moves: canvas pixel (x, y) reads capture texel
 * ((x - anchorX) mod w, (y - anchorY) mod h), so anchoring at the copy point
 * replays the selection in place and anchoring at the stroke start pins the
 * pattern to where the stroke began. Image alpha times `flow` modulates
 * coverage; channel locks, blend modes, wrap and gate behave as usual.
 */
export function drawImagePatternStamp(
  buffer: Uint8ClampedArray,
  width: number,
  height: number,
  centerX: number,
  centerY: number,
  tip: number,
  shape: GnumarusBrushShape,
  angleDeg: number,
  brush: GnumarusSelectionBrush,
  anchorX: number,
  anchorY: number,
  flow: number,
  locked: GnumarusChannelLock | undefined = undefined,
  blend: GnumarusBlendMode = "normal",
  wrap: GnumarusWrapMode = "off",
  gate: GnumarusPixelWriteGate | undefined = undefined,
  maxSize: number = GNUMARUS_MAX_BRUSH_SIZE,
): void {
  if (!validSelectionBrush(brush)) {
    return;
  }
  const gain = Math.min(1, Math.max(0, flow));
  if (!(gain > 0)) {
    return;
  }
  const size = clampBrushSize(tip, maxSize);
  const cx = Math.round(centerX);
  const cy = Math.round(centerY);
  const ax = Math.round(anchorX);
  const ay = Math.round(anchorY);
  for (const [dx, dy] of rotatedStampOffsets(size, shape, angleDeg)) {
    const x = cx + dx;
    const y = cy + dy;
    const sx = ((((x - ax) % brush.width) + brush.width) % brush.width) | 0;
    const sy = ((((y - ay) % brush.height) + brush.height) % brush.height) | 0;
    const at = (sy * brush.width + sx) * 4;
    const alpha = ((brush.buffer[at + 3] ?? 0) / 255) * gain;
    if (!(alpha > 0)) {
      continue;
    }
    setPixel(
      buffer,
      width,
      height,
      x,
      y,
      { r: brush.buffer[at] ?? 0, g: brush.buffer[at + 1] ?? 0, b: brush.buffer[at + 2] ?? 0, a: Math.round(alpha * 255) },
      locked,
      blend,
      wrap,
      gate,
    );
  }
}

/**
 * Tip footprint along a stroke direction, in pixels. A line tip is only 1px
 * wide across its direction, so spacing dabs by `tip * 0.15` stamps every
 * 1.5px (at size 10) while covering 1px -> visible gaps whenever the stroke
 * runs across the tip. Spacing by the projected footprint keeps every
 * orientation continuous; circle keeps the old diameter and square keeps it
 * along axes (extending on diagonals, which only adds overlap).
 */
function tipFootprintAlongSegment(
  tip: number,
  shape: GnumarusBrushShape,
  angleDeg: number,
  dx: number,
  dy: number,
): number {
  const length = Math.sqrt(dx * dx + dy * dy);
  if (!(length > 0)) {
    return 1;
  }
  if (shape === "circle") {
    return tip;
  }
  const angle = (clampBrushAngle(angleDeg) * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const along = Math.abs((dx * cos + dy * sin) / length);
  if (shape === "line") {
    return along * (tip - 1) + 1;
  }
  const across = Math.abs((-dx * sin + dy * cos) / length);
  return (tip - 1) * (along + across) + 1;
}

/**
 * Brush stroke along a Bresenham path, stamping the tip at every path pixel.
 * Preserves the 1px brush path exactly when size is 1 (either shape).
 *
 * Distance-based dab spacing (proportional to the tip footprint): large tips
 * are stamped every `footprint * 0.15` px along the path instead of at every
 * pixel, so a 512px tip over 200px needs ~3 stamps instead of ~200
 * overlapping ones. Small tips (step < 1) keep the legacy per-pixel behavior
 * bit-for-bit. The footprint is the tip extent projected onto the stroke
 * direction: a line tip stroked across its direction still stamps every
 * pixel even at large sizes.
 */
export function drawBrushLine(
  buffer: Uint8ClampedArray,
  width: number,
  height: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  size: number,
  shape: GnumarusBrushShape,
  color: GnumarusRgba,
  locked: GnumarusChannelLock | undefined = undefined,
  blend: GnumarusBlendMode = "normal",
  wrap: GnumarusWrapMode = "off",
  maxSize: number = GNUMARUS_MAX_BRUSH_SIZE,
  gate: GnumarusPixelWriteGate | undefined = undefined,
  angleDeg = 0,
): void {
  const tip = clampBrushSize(size, maxSize);
  if (tip <= 1) {
    drawPixelLine(buffer, width, height, x0, y0, x1, y1, color, locked, blend, wrap, gate);
    return;
  }
  const step = tipFootprintAlongSegment(tip, shape, angleDeg, x1 - x0, y1 - y0) * 0.15;
  const stepSquared = step * step;
  const useSpacing = stepSquared > 1;
  let x = x0;
  let y = y0;
  const dx = Math.abs(x1 - x0);
  const dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;
  if (!useSpacing) {
    for (;;) {
      drawBrushStamp(buffer, width, height, x, y, tip, shape, color, locked, blend, wrap, maxSize, gate, angleDeg);
      if (x === x1 && y === y1) {
        break;
      }
      const e2 = 2 * err;
      if (e2 > -dy) {
        err -= dy;
        x += sx;
      }
      if (e2 < dx) {
        err += dx;
        y += sy;
      }
    }
    return;
  }
  let lastX = x0;
  let lastY = y0;
  drawBrushStamp(buffer, width, height, x0, y0, tip, shape, color, locked, blend, wrap, maxSize, gate, angleDeg);
  for (;;) {
    if (x === x1 && y === y1) {
      break;
    }
    const e2 = 2 * err;
    if (e2 > -dy) {
      err -= dy;
      x += sx;
    }
    if (e2 < dx) {
      err += dx;
      y += sy;
    }
    if (x === x1 && y === y1) {
      break;
    }
    const ddx = x - lastX;
    const ddy = y - lastY;
    if (ddx * ddx + ddy * ddy >= stepSquared) {
      drawBrushStamp(buffer, width, height, x, y, tip, shape, color, locked, blend, wrap, maxSize, gate, angleDeg);
      lastX = x;
      lastY = y;
    }
  }
  const edx = x1 - lastX;
  const edy = y1 - lastY;
  if (edx !== 0 || edy !== 0) {
    drawBrushStamp(buffer, width, height, x1, y1, tip, shape, color, locked, blend, wrap, maxSize, gate, angleDeg);
  }
}

/** Blend one pixel toward `color` by `coverage` (0..1), honoring channel locks. */
export function blendPixelCoverage(
  buffer: Uint8ClampedArray,
  width: number,
  height: number,
  x: number,
  y: number,
  color: GnumarusRgba,
  coverage: number,
  locked: GnumarusChannelLock | undefined = undefined,
  blend: GnumarusBlendMode = "normal",
  wrap: GnumarusWrapMode = "off",
  gate: GnumarusPixelWriteGate | undefined = undefined,
): void {
  if (!(coverage > 0)) {
    return;
  }
  if (gate !== undefined && !gate.allow(x, y)) {
    return;
  }
  if (gate !== undefined) {
    color = gate.colorFor(x, y, color);
  }
  let px = x;
  let py = y;
  if (wrap !== "off") {
    const wrapped = wrapLayerPixel(x, y, width, height, wrap);
    if (wrapped === null) {
      return;
    }
    px = wrapped.x;
    py = wrapped.y;
  } else if (x < 0 || y < 0 || x >= width || y >= height) {
    return;
  }
  const clamped = Math.min(1, Math.max(0, coverage));
  if (blend === "eraser") {
    if (locked?.a !== true) {
      const i = (py * width + px) * 4;
      buffer[i + 3] = Math.max(0, Math.round(buffer[i + 3] - color.a * clamped));
    }
    return;
  }
  if (blend === "copy") {
    if (clamped >= 1) {
      setPixel(buffer, width, height, px, py, color, locked, blend);
      return;
    }
    const i = (py * width + px) * 4;
    const inv = 1 - clamped;
    if (locked === undefined || areAllChannelsUnlocked(locked)) {
      buffer[i] = Math.round(buffer[i] * inv + color.r * clamped);
      buffer[i + 1] = Math.round(buffer[i + 1] * inv + color.g * clamped);
      buffer[i + 2] = Math.round(buffer[i + 2] * inv + color.b * clamped);
      buffer[i + 3] = Math.round(buffer[i + 3] * inv + color.a * clamped);
      return;
    }
    if (locked.r !== true) {
      buffer[i] = Math.round(buffer[i] * inv + color.r * clamped);
    }
    if (locked.g !== true) {
      buffer[i + 1] = Math.round(buffer[i + 1] * inv + color.g * clamped);
    }
    if (locked.b !== true) {
      buffer[i + 2] = Math.round(buffer[i + 2] * inv + color.b * clamped);
    }
    if (locked.a !== true) {
      buffer[i + 3] = Math.round(buffer[i + 3] * inv + color.a * clamped);
    }
    return;
  }
  // Normal painting: straight-alpha source-over with the coverage as opacity.
  compositeNormal(buffer, (py * width + px) * 4, color, clamped, locked);
}

/**
 * Straight segment with thickness, end shape and optional anti-aliasing.
 * Without anti-aliasing this stamps the brush tip along the Bresenham path
 * (1px falls back to the exact brush line). With anti-aliasing, coverage is
 * computed per pixel from the distance to the segment: round (`circle`) uses
 * Euclidean distance with semicircular caps, flat (`square`) uses a butt-cap
 * rectangle with a 1px feather on edges and ends. Partial pixels are blended
 * toward the fill color honoring channel locks.
 */
export function drawLineSegment(
  buffer: Uint8ClampedArray,
  width: number,
  height: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  lineWidth: number,
  shape: GnumarusBrushShape,
  antialiased: boolean,
  color: GnumarusRgba,
  locked: GnumarusChannelLock | undefined = undefined,
  blend: GnumarusBlendMode = "normal",
  wrap: GnumarusWrapMode = "off",
  maxSize: number = GNUMARUS_MAX_BRUSH_SIZE,
  gate: GnumarusPixelWriteGate | undefined = undefined,
  angleDeg = 0,
): void {
  const thick = antialiased ? clampBrushSizeFloat(lineWidth, maxSize) : roundBrushSizeForAliased(lineWidth, maxSize);
  const angle = clampBrushAngle(angleDeg);
  // The line tip has no swept-capsule form (always stamp rotated dabs,
  // hence always aliased), and neither does a rotated square.
  if (!antialiased || shape === "line" || (shape === "square" && angle !== 0)) {
    if (thick <= 1) {
      drawPixelLine(buffer, width, height, x0, y0, x1, y1, color, locked, blend, wrap, gate);
    } else {
      drawBrushLine(buffer, width, height, x0, y0, x1, y1, thick, shape, color, locked, blend, wrap, maxSize, gate, angle);
    }
    return;
  }
  const half = thick / 2;
  const dx = x1 - x0;
  const dy = y1 - y0;
  const length = Math.sqrt(dx * dx + dy * dy);
  if (!(length > 1e-9)) {
    const reach = half + 0.5;
    const minX = Math.floor(x0 - reach);
    const maxX = Math.ceil(x0 + reach);
    const minY = Math.floor(y0 - reach);
    const maxY = Math.ceil(y0 + reach);
    for (let y = minY; y <= maxY; y += 1) {
      for (let x = minX; x <= maxX; x += 1) {
        blendPixelCoverage(buffer, width, height, x, y, color, aaDotCoverageAt(x, y, x0, y0, half, shape), locked, blend, wrap, gate);
      }
    }
    return;
  }
  const pad = half + 1;
  const minX = wrap === "off" ? Math.max(0, Math.floor(Math.min(x0, x1) - pad)) : Math.floor(Math.min(x0, x1) - pad);
  const maxX = wrap === "off" ? Math.min(width - 1, Math.ceil(Math.max(x0, x1) + pad)) : Math.ceil(Math.max(x0, x1) + pad);
  const minY = wrap === "off" ? Math.max(0, Math.floor(Math.min(y0, y1) - pad)) : Math.floor(Math.min(y0, y1) - pad);
  const maxY = wrap === "off" ? Math.min(height - 1, Math.ceil(Math.max(y0, y1) + pad)) : Math.ceil(Math.max(y0, y1) + pad);
  for (let y = minY; y <= maxY; y += 1) {
    for (let x = minX; x <= maxX; x += 1) {
      blendPixelCoverage(
        buffer,
        width,
        height,
        x,
        y,
        color,
        aaSegmentCoverageAt(x, y, x0, y0, x1, y1, half, shape),
        locked,
        blend,
        wrap,
        gate,
      );
    }
  }
}

export interface GnumarusBezierPoint {
  x: number;
  y: number;
}

/**
 * Rasterize a cubic Bezier curve by flattening it to a polyline and drawing
 * each chord with `drawLineSegment` (same width/shape/anti-aliasing rules, so
 * 1.5 renders between 1 and 2 when smoothed and rounds to 2 when not).
 * The control polygon length sets the segment count (16..200); a degenerate
 * curve draws a single dot. Control points may be fractional or off-canvas.
 */
export function drawCubicBezier(
  buffer: Uint8ClampedArray,
  width: number,
  height: number,
  p0: GnumarusBezierPoint,
  p1: GnumarusBezierPoint,
  p2: GnumarusBezierPoint,
  p3: GnumarusBezierPoint,
  lineWidth: number,
  shape: GnumarusBrushShape,
  antialiased: boolean,
  color: GnumarusRgba,
  locked: GnumarusChannelLock | undefined = undefined,
  blend: GnumarusBlendMode = "normal",
  wrap: GnumarusWrapMode = "off",
  maxSize: number = GNUMARUS_MAX_BRUSH_SIZE,
  gate: GnumarusPixelWriteGate | undefined = undefined,
): void {
  const chord = (a: GnumarusBezierPoint, b: GnumarusBezierPoint): number =>
    Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y));
  const polygon = chord(p0, p1) + chord(p1, p2) + chord(p2, p3);
  if (!(polygon > 1e-9)) {
    drawLineSegment(buffer, width, height, p0.x, p0.y, p0.x, p0.y, lineWidth, shape, antialiased, color, locked, blend, wrap, maxSize, gate);
    return;
  }
  const segments = Math.min(200, Math.max(16, Math.ceil(polygon * 2)));
  let prevX = p0.x;
  let prevY = p0.y;
  for (let i = 1; i <= segments; i += 1) {
    const t = i / segments;
    const it = 1 - t;
    const x =
      it * it * it * p0.x + 3 * it * it * t * p1.x + 3 * it * t * t * p2.x + t * t * t * p3.x;
    const y =
      it * it * it * p0.y + 3 * it * it * t * p1.y + 3 * it * t * t * p2.y + t * t * t * p3.y;
    // The aliased path rasterizes on integer pixels; round each joint so the
    // Bresenham/stamp walkers always terminate. The smoothed path keeps floats.
    const sx0 = antialiased ? prevX : Math.round(prevX);
    const sy0 = antialiased ? prevY : Math.round(prevY);
    const sx1 = antialiased ? x : Math.round(x);
    const sy1 = antialiased ? y : Math.round(y);
    drawLineSegment(buffer, width, height, sx0, sy0, sx1, sy1, lineWidth, shape, antialiased, color, locked, blend, wrap, maxSize, gate);
    prevX = x;
    prevY = y;
  }
}

/** Anti-aliased coverage of a dot centered at (cx, cy) with the given half-width. */
export function aaDotCoverageAt(
  x: number,
  y: number,
  cx: number,
  cy: number,
  half: number,
  shape: GnumarusBrushShape,
): number {
  if (shape === "square") {
    const fx = Math.min(1, Math.max(0, half + 0.5 - Math.abs(x - cx)));
    const fy = Math.min(1, Math.max(0, half + 0.5 - Math.abs(y - cy)));
    return Math.min(fx, fy);
  }
  const dist = Math.sqrt((x - cx) * (x - cx) + (y - cy) * (y - cy));
  return half + 0.5 - dist;
}

/** Anti-aliased coverage of a thick segment (round caps for circles, butt caps for squares). */
export function aaSegmentCoverageAt(
  x: number,
  y: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  half: number,
  shape: GnumarusBrushShape,
): number {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const length = Math.sqrt(dx * dx + dy * dy);
  if (!(length > 1e-9)) {
    return aaDotCoverageAt(x, y, x0, y0, half, shape);
  }
  const ux = dx / length;
  const uy = dy / length;
  const relX = x - x0;
  const relY = y - y0;
  const along = relX * ux + relY * uy;
  const perp = Math.abs(relX * uy - relY * ux);
  if (shape === "circle") {
    const clamped = Math.min(length, Math.max(0, along));
    const cx = x0 + ux * clamped;
    const cy = y0 + uy * clamped;
    const dist = Math.sqrt((x - cx) * (x - cx) + (y - cy) * (y - cy));
    return half + 0.5 - dist;
  }
  const perpCoverage = half + 0.5 - perp;
  if (perpCoverage <= 0) {
    return perpCoverage;
  }
  let endFade = 1;
  if (along < 0) {
    endFade = 1 + along;
  } else if (along > length) {
    endFade = 1 - (along - length);
  }
  if (endFade <= 0) {
    return endFade;
  }
  return perpCoverage < endFade ? perpCoverage : endFade;
}

/**
 * Rasterize one brush stamp into a byte coverage mask with max (union)
 * semantics: covered pixels become 255 (hard tip) and overlapping stamps
 * never accumulate. Out-of-bounds pixels are skipped.
 */
function stampDotCoverage(
  mask: Uint8Array,
  width: number,
  height: number,
  centerX: number,
  centerY: number,
  tip: number,
  shape: GnumarusBrushShape,
  wrap: GnumarusWrapMode = "off",
  allow: ((x: number, y: number) => boolean) | undefined = undefined,
  angleDeg = 0,
): void {
  const anchor = Math.floor((tip - 1) / 2);
  const left = Math.round(centerX) - anchor;
  const top = Math.round(centerY) - anchor;
  const angle = clampBrushAngle(angleDeg);
  if (shape === "line" || (shape !== "circle" && angle !== 0)) {
    // Line tip (always) or rotated square: hard stamp through the mask plot
    // closure (wrap, gate and max-union semantics preserved).
    const plot = (x: number, y: number): void => {
      if (allow !== undefined && !allow(x, y)) {
        return;
      }
      if (wrap !== "off") {
        const wrapped = wrapLayerPixel(x, y, width, height, wrap);
        if (wrapped === null) {
          return;
        }
        const at = wrapped.y * width + wrapped.x;
        if (255 > (mask[at] ?? 0)) {
          mask[at] = 255;
        }
        return;
      }
      if (x < 0 || y < 0 || x >= width || y >= height) {
        return;
      }
      const at = y * width + x;
      if (255 > (mask[at] ?? 0)) {
        mask[at] = 255;
      }
    };
    const cx = Math.round(centerX);
    const cy = Math.round(centerY);
    for (const [dx, dy] of rotatedStampOffsets(tip, shape, angle)) {
      plot(cx + dx, cy + dy);
    }
    return;
  }
  if (wrap !== "off") {
    const stamp = (x: number, y: number): void => {
      if (allow !== undefined && !allow(x, y)) {
        return;
      }
      const wrapped = wrapLayerPixel(x, y, width, height, wrap);
      if (wrapped === null) {
        return;
      }
      mask[wrapped.y * width + wrapped.x] = 255;
    };
    if (shape === "square") {
      for (let dy = 0; dy < tip; dy += 1) {
        for (let dx = 0; dx < tip; dx += 1) {
          stamp(left + dx, top + dy);
        }
      }
      return;
    }
    const centerW = (tip - 1) / 2;
    const thresholdW = Math.max(0, (tip * tip) / 4 - 0.5);
    for (let dy = 0; dy < tip; dy += 1) {
      for (let dx = 0; dx < tip; dx += 1) {
        const distSquared = (dx - centerW) * (dx - centerW) + (dy - centerW) * (dy - centerW);
        if (distSquared <= thresholdW + 1e-9) {
          stamp(left + dx, top + dy);
        }
      }
    }
    return;
  }
  if (shape === "square") {
    const x0 = Math.max(0, left);
    const x1 = Math.min(width - 1, left + tip - 1);
    const y0 = Math.max(0, top);
    const y1 = Math.min(height - 1, top + tip - 1);
    if (x1 < x0 || y1 < y0) {
      return;
    }
    if (allow !== undefined) {
      for (let y = y0; y <= y1; y += 1) {
        for (let x = x0; x <= x1; x += 1) {
          if (allow(x, y)) {
            mask[y * width + x] = 255;
          }
        }
      }
      return;
    }
    for (let y = y0; y <= y1; y += 1) {
      mask.fill(255, y * width + x0, y * width + x1 + 1);
    }
    return;
  }
  const center = (tip - 1) / 2;
  const threshold = Math.max(0, (tip * tip) / 4 - 0.5);
  for (let dy = 0; dy < tip; dy += 1) {
    const y = top + dy;
    if (y < 0 || y >= height) {
      continue;
    }
    const dyC = dy - center;
    const remaining = threshold - dyC * dyC;
    if (remaining < -1e-9) {
      continue;
    }
    const extent = Math.floor(Math.sqrt(Math.max(0, remaining + 1e-9)));
    const x0 = Math.max(0, left + Math.ceil(center - extent));
    const x1 = Math.min(width - 1, left + Math.floor(center + extent));
    if (x1 < x0) {
      continue;
    }
    if (allow !== undefined) {
      for (let x = x0; x <= x1; x += 1) {
        if (allow(x, y)) {
          mask[y * width + x] = 255;
        }
      }
      continue;
    }
    mask.fill(255, y * width + x0, y * width + x1 + 1);
  }
}

/**
 * Rasterize a stroke segment into a byte coverage mask with max (union)
 * semantics: drawing the same segment twice yields the same mask, so a
 * stroke scrubbed back and forth over itself stays uniform instead of
 * accumulating. The mask holds 0..255 per pixel.
 */
export function stampSegmentCoverage(
  mask: Uint8Array,
  width: number,
  height: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  size: number,
  shape: GnumarusBrushShape,
  antialiased: boolean,
  wrap: GnumarusWrapMode = "off",
  maxSize: number = GNUMARUS_MAX_BRUSH_SIZE,
  gate: GnumarusPixelWriteGate | undefined = undefined,
  angleDeg = 0,
): void {
  if (mask.length !== width * height) {
    return;
  }
  const plot = (x: number, y: number, value: number): void => {
    if (gate !== undefined && !gate.allow(x, y)) {
      return;
    }
    if (wrap !== "off") {
      const wrapped = wrapLayerPixel(x, y, width, height, wrap);
      if (wrapped === null) {
        return;
      }
      const at = wrapped.y * width + wrapped.x;
      if (value > (mask[at] ?? 0)) {
        mask[at] = value;
      }
      return;
    }
    if (x < 0 || y < 0 || x >= width || y >= height) {
      return;
    }
    const at = y * width + x;
    if (value > (mask[at] ?? 0)) {
      mask[at] = value;
    }
  };
  const angle = clampBrushAngle(angleDeg);
  // The line tip has no swept-capsule form (always stamp rotated dabs,
  // hence always aliased), and neither does a rotated square.
  if (!antialiased || shape === "line" || (shape === "square" && angle !== 0)) {
    const thick = roundBrushSizeForAliased(size, maxSize);
    // Integer rasterization (Bresenham walkers require integers to terminate).
    let x = Math.round(x0);
    let y = Math.round(y0);
    const endX = Math.round(x1);
    const endY = Math.round(y1);
    if (thick <= 1) {
      const dx = Math.abs(endX - x);
      const dy = Math.abs(endY - y);
      const sx = x < endX ? 1 : -1;
      const sy = y < endY ? 1 : -1;
      let err = dx - dy;
      for (;;) {
        plot(x, y, 255);
        if (x === endX && y === endY) {
          break;
        }
        const e2 = 2 * err;
        if (e2 > -dy) {
          err -= dy;
          x += sx;
        }
        if (e2 < dx) {
          err += dx;
          y += sy;
        }
      }
      return;
    }
    // Distance-based dab spacing for large tips (same idea as drawBrushLine):
    // stamp every footprint*0.15 px so a 512px tip needs a handful of stamps.
    const step = tipFootprintAlongSegment(thick, shape, angleDeg, endX - x, endY - y) * 0.15;
    const stepSquared = step * step;
    if (!(stepSquared > 1)) {
      const dx = Math.abs(endX - x);
      const dy = Math.abs(endY - y);
      const sx = x < endX ? 1 : -1;
      const sy = y < endY ? 1 : -1;
      let err = dx - dy;
      for (;;) {
        stampDotCoverage(mask, width, height, x, y, thick, shape, wrap, gate === undefined ? undefined : (x, y) => gate.allow(x, y), angleDeg);
        if (x === endX && y === endY) {
          break;
        }
        const e2 = 2 * err;
        if (e2 > -dy) {
          err -= dy;
          x += sx;
        }
        if (e2 < dx) {
          err += dx;
          y += sy;
        }
      }
      return;
    }
    stampDotCoverage(mask, width, height, x, y, thick, shape, wrap, gate === undefined ? undefined : (x, y) => gate.allow(x, y), angleDeg);
    let lastX = x;
    let lastY = y;
    const dx = Math.abs(endX - x);
    const dy = Math.abs(endY - y);
    const sx = x < endX ? 1 : -1;
    const sy = y < endY ? 1 : -1;
    let err = dx - dy;
    for (;;) {
      if (x === endX && y === endY) {
        break;
      }
      const e2 = 2 * err;
      if (e2 > -dy) {
        err -= dy;
        x += sx;
      }
      if (e2 < dx) {
        err += dx;
        y += sy;
      }
      if (x === endX && y === endY) {
        break;
      }
      const ddx = x - lastX;
      const ddy = y - lastY;
      if (ddx * ddx + ddy * ddy >= stepSquared) {
        stampDotCoverage(mask, width, height, x, y, thick, shape, wrap, gate === undefined ? undefined : (x, y) => gate.allow(x, y), angleDeg);
        lastX = x;
        lastY = y;
      }
    }
    if (lastX !== endX || lastY !== endY) {
      stampDotCoverage(mask, width, height, endX, endY, thick, shape, wrap, gate === undefined ? undefined : (x, y) => gate.allow(x, y), angleDeg);
    }
    return;
  }
  const thick = clampBrushSizeFloat(size, maxSize);
  const half = thick / 2;
  const pad = half + 1;
  const minX = wrap === "off" ? Math.max(0, Math.floor(Math.min(x0, x1) - pad)) : Math.floor(Math.min(x0, x1) - pad);
  const maxX = wrap === "off" ? Math.min(width - 1, Math.ceil(Math.max(x0, x1) + pad)) : Math.ceil(Math.max(x0, x1) + pad);
  const minY = wrap === "off" ? Math.max(0, Math.floor(Math.min(y0, y1) - pad)) : Math.floor(Math.min(y0, y1) - pad);
  const maxY = wrap === "off" ? Math.min(height - 1, Math.ceil(Math.max(y0, y1) + pad)) : Math.ceil(Math.max(y0, y1) + pad);
  for (let y = minY; y <= maxY; y += 1) {
    for (let x = minX; x <= maxX; x += 1) {
      const coverage = aaSegmentCoverageAt(x, y, x0, y0, x1, y1, half, shape);
      if (coverage > 0) {
        plot(x, y, Math.min(255, Math.round(coverage * 255)));
      }
    }
  }
}

/**
 * Rasterize a cubic Bezier curve into a byte coverage mask with max (union)
 * semantics (same flattening as `drawCubicBezier`).
 */
export function drawCubicBezierCoverage(
  mask: Uint8Array,
  width: number,
  height: number,
  p0: GnumarusBezierPoint,
  p1: GnumarusBezierPoint,
  p2: GnumarusBezierPoint,
  p3: GnumarusBezierPoint,
  lineWidth: number,
  shape: GnumarusBrushShape,
  antialiased: boolean,
  wrap: GnumarusWrapMode = "off",
  gate: GnumarusPixelWriteGate | undefined = undefined,
): void {
  const chord = (a: GnumarusBezierPoint, b: GnumarusBezierPoint): number =>
    Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y));
  const polygon = chord(p0, p1) + chord(p1, p2) + chord(p2, p3);
  if (!(polygon > 1e-9)) {
    stampSegmentCoverage(mask, width, height, p0.x, p0.y, p0.x, p0.y, lineWidth, shape, antialiased, wrap, GNUMARUS_MAX_BRUSH_SIZE, gate);
    return;
  }
  const segments = Math.min(200, Math.max(16, Math.ceil(polygon * 2)));
  let prevX = p0.x;
  let prevY = p0.y;
  for (let i = 1; i <= segments; i += 1) {
    const t = i / segments;
    const it = 1 - t;
    const x =
      it * it * it * p0.x + 3 * it * it * t * p1.x + 3 * it * t * t * p2.x + t * t * t * p3.x;
    const y =
      it * it * it * p0.y + 3 * it * it * t * p1.y + 3 * it * t * t * p2.y + t * t * t * p3.y;
    stampSegmentCoverage(mask, width, height, prevX, prevY, x, y, lineWidth, shape, antialiased, wrap, GNUMARUS_MAX_BRUSH_SIZE, gate);
    prevX = x;
    prevY = y;
  }
}

/**
 * Apply a byte coverage mask to a pixel buffer in one uniform pass using the
 * given blend mode (mask 255 = full application). Used for non-accumulating
 * strokes: the shape is built up with max-union coverage, then applied once.
 *
 * The optional `rect` limits the scan to a dirty bounding box
 * (`{ left, top, width, height }` in pixels); pixels outside keep their
 * current values. Callers track the union of dab bboxes so a 512px dab on a
 * 1920x1080 layer scans ~0.3M px instead of ~2M (fixed-size dab buffer
 * plus a destination-dab rect).
 */
export function applyCoverageMask(
  buffer: Uint8ClampedArray,
  mask: Uint8Array,
  width: number,
  height: number,
  color: GnumarusRgba,
  blend: GnumarusBlendMode,
  locked: GnumarusChannelLock | undefined = undefined,
  rect?: { left: number; top: number; width: number; height: number },
): void {
  if (mask.length !== width * height || buffer.length !== width * height * 4) {
    return;
  }
  if (rect !== undefined) {
    const rx0 = Math.max(0, Math.floor(rect.left));
    const ry0 = Math.max(0, Math.floor(rect.top));
    const rx1 = Math.min(width - 1, Math.ceil(rect.left + rect.width - 1));
    const ry1 = Math.min(height - 1, Math.ceil(rect.top + rect.height - 1));
    if (rx1 < rx0 || ry1 < ry0) {
      return;
    }
    for (let y = ry0; y <= ry1; y += 1) {
      const row = y * width;
      for (let x = rx0; x <= rx1; x += 1) {
        const m = mask[row + x];
        if (m === undefined || m <= 0) {
          continue;
        }
        blendPixelCoverage(buffer, width, height, x, y, color, m / 255, locked, blend);
      }
    }
    return;
  }
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const m = mask[y * width + x];
      if (m === undefined || m <= 0) {
        continue;
      }
      blendPixelCoverage(buffer, width, height, x, y, color, m / 255, locked, blend);
    }
  }
}

export type GnumarusShadeDirection = "forward" | "backward";

/**
 * Palette-shading lookup: source RGB key to the next palette entry in the
 * given direction (forward steps toward the end, backward toward the start).
 * Needs at least two entries (a single color has nowhere to step).
 */
export function buildShadeRemap(
  palette: GnumarusRgba[],
  direction: GnumarusShadeDirection = "forward",
): Map<number, GnumarusRgba> {
  const stepped = new Map<number, GnumarusRgba>();
  const step = direction === "backward" ? -1 : 1;
  for (let index = 0; index < palette.length; index += 1) {
    const from = palette[index];
    const to = palette[index + step];
    if (from === undefined || to === undefined) {
      continue;
    }
    stepped.set(((from.r | 0) << 16) | (((from.g | 0) << 8) | ((from.b | 0) | 0)), {
      r: to.r | 0,
      g: to.g | 0,
      b: to.b | 0,
      a: 255,
    });
  }
  return stepped;
}

/**
 * Palette shading remap (shade-ink behavior): every masked pixel is read
 * from the stroke-start `base`
 * snapshot, exact-matched (RGB) against `palette`, and repainted with the
 * next entry. Misses (including transparent pixels) and the last entry
 * leave the pixel untouched. Partial coverage blends toward the stepped
 * color. Eraser blend falls back to normal shading.
 */
export function applyShadeMask(
  buffer: Uint8ClampedArray,
  base: Uint8ClampedArray,
  mask: Uint8Array,
  width: number,
  height: number,
  palette: GnumarusRgba[],
  locked: GnumarusChannelLock | undefined = undefined,
  blend: GnumarusBlendMode = "normal",
  rect?: { left: number; top: number; width: number; height: number },
  direction: GnumarusShadeDirection = "forward",
): void {
  if (mask.length !== width * height || buffer.length !== width * height * 4 || base.length !== buffer.length) {
    return;
  }
  if (palette.length < 2) {
    return;
  }
  const stepped = buildShadeRemap(palette, direction);
  const effective: GnumarusBlendMode = blend === "eraser" ? "normal" : blend;
  const shadeAt = (x: number, y: number): void => {
    const m = mask[y * width + x];
    if (m === undefined || m <= 0) {
      return;
    }
    const at = (y * width + x) * 4;
    const sa = base[at + 3] ?? 0;
    if (!(sa > 0)) {
      return;
    }
    const target = stepped.get(
      (((base[at] ?? 0) | 0) << 16) | (((base[at + 1] ?? 0) | 0) << 8) | ((base[at + 2] ?? 0) | 0),
    );
    if (target === undefined) {
      return;
    }
    const shade: GnumarusRgba = { r: target.r, g: target.g, b: target.b, a: sa };
    const mValue = m as number;
    if (mValue >= 255) {
      // Full coverage replaces the RGB (source alpha kept), honoring locks.
      if (locked === undefined || areAllChannelsUnlocked(locked)) {
        buffer[at] = shade.r;
        buffer[at + 1] = shade.g;
        buffer[at + 2] = shade.b;
        buffer[at + 3] = sa;
        return;
      }
      if (locked.r !== true) {
        buffer[at] = shade.r;
      }
      if (locked.g !== true) {
        buffer[at + 1] = shade.g;
      }
      if (locked.b !== true) {
        buffer[at + 2] = shade.b;
      }
      if (locked.a !== true) {
        buffer[at + 3] = sa;
      }
      return;
    }
    blendPixelCoverage(
      buffer,
      width,
      height,
      x,
      y,
      shade,
      mValue / 255,
      locked,
      effective,
    );
  };
  if (rect !== undefined) {
    const rx0 = Math.max(0, Math.floor(rect.left));
    const ry0 = Math.max(0, Math.floor(rect.top));
    const rx1 = Math.min(width - 1, Math.ceil(rect.left + rect.width - 1));
    const ry1 = Math.min(height - 1, Math.ceil(rect.top + rect.height - 1));
    if (rx1 < rx0 || ry1 < ry0) {
      return;
    }
    for (let y = ry0; y <= ry1; y += 1) {
      for (let x = rx0; x <= rx1; x += 1) {
        shadeAt(x, y);
      }
    }
    return;
  }
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      shadeAt(x, y);
    }
  }
}

/** Dirty bounding box of one dab (inclusive min, exclusive max), clamped later. */
export interface GnumarusDabDirtyRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** Union `add` into `acc` (null starts the box). Returns the merged box. */
export function unionDabRect(
  acc: GnumarusDabDirtyRect | null,
  centerX: number,
  centerY: number,
  radius: number,
): GnumarusDabDirtyRect {
  const reach = Math.ceil(radius) + 1;
  const box: GnumarusDabDirtyRect = {
    left: Math.floor(centerX - reach),
    top: Math.floor(centerY - reach),
    right: Math.ceil(centerX + reach) + 1,
    bottom: Math.ceil(centerY + reach) + 1,
  };
  if (acc === null) {
    return box;
  }
  return {
    left: Math.min(acc.left, box.left),
    top: Math.min(acc.top, box.top),
    right: Math.max(acc.right, box.right),
    bottom: Math.max(acc.bottom, box.bottom),
  };
}

/** Per-pixel layer blend composite: blended color source-over the backdrop.
 *
 * `position` is the composited output coordinate, driving dissolve's
 * deterministic dither (stable in canvas space when layers move).
 */
export function compositeBlendPixelOver(
  dst: Uint8ClampedArray,
  dstIndex: number,
  src: Uint8ClampedArray,
  srcIndex: number,
  opacity: number,
  blend: GnumarusLayerBlendMode,
  dstLocked: GnumarusChannelLock | undefined = undefined,
  position: { x: number; y: number } = { x: 0, y: 0 },
): void {
  const srcA = (src[srcIndex + 3] / 255) * opacity;
  if (srcA <= 0) {
    return;
  }
  const dstA = dst[dstIndex + 3] / 255;
  const outA = srcA + dstA * (1 - srcA);
  const inv = dstA * (1 - srcA);
  if (blend === "normal") {
    compositePixelOver(dst, dstIndex, src, srcIndex, opacity, dstLocked);
    return;
  }
  if (blend === "dissolve") {
    // Keep or drop the whole pixel against the effective alpha, then paint
    // it as plain source-over (no blended intermediate color).
    if (dissolvePixelThreshold(position.x, position.y) > srcA) {
      return;
    }
    compositePixelOver(dst, dstIndex, src, srcIndex, opacity, dstLocked);
    return;
  }
  const whole = blendWholePixel(
    blend,
    src[srcIndex] as number,
    src[srcIndex + 1] as number,
    src[srcIndex + 2] as number,
    dst[dstIndex] as number,
    dst[dstIndex + 1] as number,
    dst[dstIndex + 2] as number,
  );
  const blendR = whole === null ? blendLayerChannel(blend, src[srcIndex] as number, dst[dstIndex] as number) : whole[0];
  const blendG =
    whole === null ? blendLayerChannel(blend, src[srcIndex + 1] as number, dst[dstIndex + 1] as number) : whole[1];
  const blendB =
    whole === null ? blendLayerChannel(blend, src[srcIndex + 2] as number, dst[dstIndex + 2] as number) : whole[2];
  const blendWeight = srcA * dstA;
  const sourceWeight = srcA * (1 - dstA);
  const outR = Math.round(
    (blendR * blendWeight + (src[srcIndex] as number) * sourceWeight + (dst[dstIndex] as number) * inv) / outA,
  );
  const outG = Math.round(
    (blendG * blendWeight +
      (src[srcIndex + 1] as number) * sourceWeight +
      (dst[dstIndex + 1] as number) * inv) /
      outA,
  );
  const outB = Math.round(
    (blendB * blendWeight +
      (src[srcIndex + 2] as number) * sourceWeight +
      (dst[dstIndex + 2] as number) * inv) /
      outA,
  );
  const outAlpha = Math.round(outA * 255);
  if (dstLocked === undefined || areAllChannelsUnlocked(dstLocked)) {
    dst[dstIndex] = outR;
    dst[dstIndex + 1] = outG;
    dst[dstIndex + 2] = outB;
    dst[dstIndex + 3] = outAlpha;
    return;
  }
  if (dstLocked.r !== true) {
    dst[dstIndex] = outR;
  }
  if (dstLocked.g !== true) {
    dst[dstIndex + 1] = outG;
  }
  if (dstLocked.b !== true) {
    dst[dstIndex + 2] = outB;
  }
  if (dstLocked.a !== true) {
    dst[dstIndex + 3] = outAlpha;
  }
}

/** Per-pixel straight-alpha source-over: src[srcIndex..] over dst[dstIndex..]. */
export function compositePixelOver(
  dst: Uint8ClampedArray,
  dstIndex: number,
  src: Uint8ClampedArray,
  srcIndex: number,
  opacity: number,
  dstLocked: GnumarusChannelLock | undefined = undefined,
): void {
  const srcA = (src[srcIndex + 3] / 255) * opacity;
  if (srcA <= 0) {
    return;
  }
  const dstA = dst[dstIndex + 3] / 255;
  const outA = srcA + dstA * (1 - srcA);
  const inv = dstA * (1 - srcA);
  if (dstLocked === undefined || areAllChannelsUnlocked(dstLocked)) {
    dst[dstIndex] = Math.round((src[srcIndex] * srcA + dst[dstIndex] * inv) / outA);
    dst[dstIndex + 1] = Math.round((src[srcIndex + 1] * srcA + dst[dstIndex + 1] * inv) / outA);
    dst[dstIndex + 2] = Math.round((src[srcIndex + 2] * srcA + dst[dstIndex + 2] * inv) / outA);
    dst[dstIndex + 3] = Math.round(outA * 255);
    return;
  }
  const outR = Math.round((src[srcIndex] * srcA + dst[dstIndex] * inv) / outA);
  const outG = Math.round((src[srcIndex + 1] * srcA + dst[dstIndex + 1] * inv) / outA);
  const outB = Math.round((src[srcIndex + 2] * srcA + dst[dstIndex + 2] * inv) / outA);
  const outAlpha = Math.round(outA * 255);
  if (dstLocked.r !== true) {
    dst[dstIndex] = outR;
  }
  if (dstLocked.g !== true) {
    dst[dstIndex + 1] = outG;
  }
  if (dstLocked.b !== true) {
    dst[dstIndex + 2] = outB;
  }
  if (dstLocked.a !== true) {
    dst[dstIndex + 3] = outAlpha;
  }
}

/** Source-over composite of `src` onto `dst` in place, both same-size straight-alpha buffers. */
export function compositeOver(
  dst: Uint8ClampedArray,
  src: Uint8ClampedArray,
  width: number,
  height: number,
  opacity: number,
  dstLocked: GnumarusChannelLock | undefined = undefined,
): void {
  const count = width * height;
  for (let i = 0; i < count; i += 1) {
    compositePixelOver(dst, i * 4, src, i * 4, opacity, dstLocked);
  }
}

export function parseHexColor(hex: string): GnumarusRgba | null {
  const normalized = hex.trim().toLowerCase();
  const shortMatch = /^#([0-9a-f]{3})$/.exec(normalized);
  if (shortMatch !== null) {
    const digits = shortMatch[1];
    return {
      r: Number.parseInt(digits[0] + digits[0], 16),
      g: Number.parseInt(digits[1] + digits[1], 16),
      b: Number.parseInt(digits[2] + digits[2], 16),
      a: 255,
    };
  }
  const longMatch = /^#([0-9a-f]{6})([0-9a-f]{2})?$/.exec(normalized);
  if (longMatch !== null) {
    const digits = longMatch[1];
    const alphaPair = longMatch[2];
    if (digits === undefined) {
      return null;
    }
    return {
      r: Number.parseInt(digits.slice(0, 2), 16),
      g: Number.parseInt(digits.slice(2, 4), 16),
      b: Number.parseInt(digits.slice(4, 6), 16),
      a: alphaPair === undefined ? 255 : Number.parseInt(alphaPair, 16),
    };
  }
  return null;
}
