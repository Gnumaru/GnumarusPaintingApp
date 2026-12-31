/**
 * Pure per-dab retouch math (shading, blur/sharpen, recolor, jumble).
 * No DOM or WebGL: the engine samples buffers and writes results back,
 * so every helper is deterministic and unit-tested. Colors are 0..255
 * `{ r, g, b, a }` records like the rest of the paint pipeline.
 */
import { hslToRgb01, rgb01ToHsl } from "../color/GnumarusColorModels";
import type { GnumarusChannelLock, GnumarusRgba } from "../canvas/GnumarusPixelBuffer";

export type GnumarusShadeMode = "lighten" | "darken" | "hue";
export type GnumarusShadeHuePath = "shortest" | "longest";
export type GnumarusBlurMode = "blur" | "sharpen";

/** Per-pixel hue travel direction code (0 is only the stateless unset default). */
export type GnumarusShadeHueDirection = 0 | 1 | 2;
export const SHADE_HUE_UNSET: 0 = 0;
/** Increasing hue degrees around the color wheel. */
export const SHADE_HUE_CW: 1 = 1;
/** Decreasing hue degrees around the color wheel. */
export const SHADE_HUE_CCW: 2 = 2;

/** Parse a shading hue path, defaulting to shortest. */
export function parseShadeHuePath(value: unknown): GnumarusShadeHuePath {
  return value === "longest" ? "longest" : "shortest";
}

/** Parse a shading mode, defaulting to lighten. */
export function parseShadeMode(value: unknown): GnumarusShadeMode {
  return value === "darken" ? "darken" : value === "hue" ? "hue" : "lighten";
}

/** Direction stored for every pixel in a precomputed shade mask. */
export type GnumarusShadeHueMaskDirection = 1 | 2;

/** Allocate a packed 1-bit per-pixel shade direction mask (bit 1 = CCW). */
export function createShadeHueDirectionMask(pixelCount: number): Uint8Array {
  const count = Number.isFinite(pixelCount) ? Math.max(0, Math.floor(pixelCount)) : 0;
  return new Uint8Array((count + 7) >>> 3);
}

/**
 * Read one pixel's stored hue direction from a precomputed mask. Every
 * valid pixel is defined; invalid indexes fall back to CW.
 */
export function readShadeHueDirection(
  mask: Uint8Array | null | undefined,
  pixelIndex: number,
): GnumarusShadeHueMaskDirection {
  if (mask === null || mask === undefined || !Number.isInteger(pixelIndex) || pixelIndex < 0) {
    return SHADE_HUE_CW;
  }
  const byte = mask[pixelIndex >>> 3];
  if (byte === undefined) {
    return SHADE_HUE_CW;
  }
  return (byte & (1 << (pixelIndex & 7))) !== 0 ? SHADE_HUE_CCW : SHADE_HUE_CW;
}

/** Store one pixel's hue direction in a packed 1-bit mask. */
export function writeShadeHueDirection(
  mask: Uint8Array,
  pixelIndex: number,
  direction: GnumarusShadeHueMaskDirection,
): void {
  if (!Number.isInteger(pixelIndex) || pixelIndex < 0) {
    return;
  }
  const byteIndex = pixelIndex >>> 3;
  if (byteIndex >= mask.length) {
    return;
  }
  const bit = 1 << (pixelIndex & 7);
  const current = mask[byteIndex] ?? 0;
  mask[byteIndex] = direction === SHADE_HUE_CCW ? (current | bit) : (current & ~bit);
}

function normalizeHue(hue: number): number {
  if (!Number.isFinite(hue)) {
    return 0;
  }
  const wrapped = hue % 360;
  return wrapped < 0 ? wrapped + 360 : wrapped;
}

/**
 * Choose a circular travel direction once for a pixel. The exact 180°
 * tie takes increasing hue (CW) for shortest and decreasing hue (CCW)
 * for longest; an already-equal hue clamps at the target either way.
 */
export function chooseShadeHueDirection(
  fromHue: number,
  targetHue: number,
  path: GnumarusShadeHuePath,
): 1 | 2 {
  const from = normalizeHue(fromHue);
  const target = normalizeHue(targetHue);
  const ccwDistance = normalizeHue(from - target);
  const shortestCw = ccwDistance === 0 || ccwDistance >= 180;
  const cw = path === "longest" ? !shortestCw : shortestCw;
  return cw ? SHADE_HUE_CW : SHADE_HUE_CCW;
}

/**
 * Precompute a defined hue travel direction for every pixel of a target
 * buffer. The mask is reset first so it is either entirely unknown (not
 * allocated) or entirely known (this function completed). Achromatic
 * pixels share one direction so large transparent areas fill cheaply.
 */
export function fillShadeHueDirectionMask(
  mask: Uint8Array,
  buffer: Uint8ClampedArray,
  width: number,
  height: number,
  paint: GnumarusRgba,
  mode: GnumarusShadeMode,
  huePath: GnumarusShadeHuePath,
): void {
  if (mask.length === 0) {
    return;
  }
  mask.fill(0);
  const w = Number.isFinite(width) ? Math.max(0, Math.floor(width)) : 0;
  const h = Number.isFinite(height) ? Math.max(0, Math.floor(height)) : 0;
  const total = Math.min(w * h, mask.length * 8);
  if (total <= 0) {
    return;
  }
  const targetHue =
    mode === "lighten"
      ? 60
      : mode === "darken"
        ? 240
        : rgb01ToHsl(paint.r / 255, paint.g / 255, paint.b / 255).h;
  const achromaticDirection = chooseShadeHueDirection(0, targetHue, huePath);
  const ccwBit = achromaticDirection === SHADE_HUE_CCW;
  for (let index = 0; index < total; index += 1) {
    const base = index * 4;
    const r = buffer[base] ?? 0;
    const g = buffer[base + 1] ?? 0;
    const b = buffer[base + 2] ?? 0;
    let ccw = ccwBit;
    if (!(r === g && g === b)) {
      const hue = rgb01ToHsl(r / 255, g / 255, b / 255).h;
      ccw = chooseShadeHueDirection(hue, targetHue, huePath) === SHADE_HUE_CCW;
    }
    if (ccw) {
      const byteIndex = index >>> 3;
      mask[byteIndex] = (mask[byteIndex] ?? 0) | (1 << (index & 7));
    }
  }
}

export interface GnumarusShadeHueStep {
  hue: number;
  direction: 1 | 2;
  delta: number;
}

/**
 * Advance a hue along a fixed direction's remaining arc by `strength`,
 * clamping at the target. Stored directions snap quantized near-target
 * hues to the exact target so 8-bit RGB round-off cannot jump a full
 * circle; `chroma` (HSL max-min) scales that tolerance.
 */
export function stepShadeHue(
  fromHue: number,
  targetHue: number,
  strength: number,
  path: GnumarusShadeHuePath,
  storedDirection: GnumarusShadeHueDirection = SHADE_HUE_UNSET,
  chroma = 1,
): GnumarusShadeHueStep {
  const from = normalizeHue(fromHue);
  const target = normalizeHue(targetHue);
  const amount = Number.isFinite(strength) ? Math.min(1, Math.max(0, strength)) : 0;
  const direction: 1 | 2 =
    storedDirection === SHADE_HUE_CW || storedDirection === SHADE_HUE_CCW
      ? storedDirection
      : chooseShadeHueDirection(from, target, path);
  if (!(amount > 0)) {
    return { hue: from, direction, delta: 0 };
  }
  const rawSpan = Math.abs(target - from);
  const distance = Math.min(rawSpan, 360 - rawSpan);
  if (storedDirection !== SHADE_HUE_UNSET && distance > 0) {
    const c = Number.isFinite(chroma) ? Math.max(0, chroma) : 1;
    // Exact gray has no hue to protect from 8-bit quantization drift.
    const tolerance = c > 1e-9 ? Math.min(180, 0.5 / Math.max(c, 0.005)) : 0;
    if (tolerance > 0 && distance <= tolerance) {
      return { hue: target, direction, delta: 0 };
    }
  }
  const span =
    direction === SHADE_HUE_CW ? normalizeHue(target - from) : normalizeHue(from - target);
  if (!(span > 0)) {
    return { hue: target, direction, delta: 0 };
  }
  const step = span * amount;
  const clamped = amount >= 1 || span - step <= 1e-9;
  const hue = clamped
    ? target
    : normalizeHue(direction === SHADE_HUE_CW ? from + step : from - step);
  const delta = clamped
    ? direction === SHADE_HUE_CW
      ? span
      : -span
    : direction === SHADE_HUE_CW
      ? step
      : -step;
  return { hue, direction, delta };
}

/** Parse a blur mode, defaulting to blur. */
export function parseBlurMode(value: unknown): GnumarusBlurMode {
  return value === "sharpen" ? "sharpen" : "blur";
}

function clampByte(value: number): number {
  return Math.min(255, Math.max(0, Math.round(value)));
}

/**
 * Lighten toward a warm highlight (brightness toward white plus hue drift
 * toward yellow 60), darken toward a cool shadow (brightness toward black
 * plus hue drift toward blue 240), or rotate the hue toward the paint
 * color. `amount` is 0..1 (0 leaves the pixel alone). Alpha is kept.
 * Warm/cool drift keeps the brightened/darkened lightness, interpolates
 * saturation toward full, and moves hue along the shortest arc (gray jumps
 * straight to the target so it reads warm/cool immediately).
 * Hue mode interpolates hue *and* saturation by strength (keeping base
 * lightness), so soft brush edges feather smoothly instead of jumping to
 * full saturation.
 */
export interface GnumarusDirectedShade {
  color: GnumarusRgba;
  /** Direction chosen/stored for the pixel's hue travel (0 when untouched). */
  direction: GnumarusShadeHueDirection;
}

/**
 * Shade one pixel with an explicit hue path (`shortest`/`longest`) and
 * optional per-pixel stored direction. Once a direction is stored the
 * pixel keeps advancing that way across strokes instead of re-picking
 * the shortest arc after crossing the hue antipode.
 */
export function shadePixelColorDirected(
  pixel: GnumarusRgba,
  paint: GnumarusRgba,
  mode: GnumarusShadeMode,
  amount: number,
  huePath: GnumarusShadeHuePath = "shortest",
  storedDirection: GnumarusShadeHueDirection = SHADE_HUE_UNSET,
): GnumarusDirectedShade {
  const strength = Number.isFinite(amount) ? Math.min(1, Math.max(0, amount)) : 0;
  if (mode === "lighten" || mode === "darken") {
    const bright =
      mode === "lighten"
        ? {
            r: pixel.r + (255 - pixel.r) * strength,
            g: pixel.g + (255 - pixel.g) * strength,
            b: pixel.b + (255 - pixel.b) * strength,
          }
        : {
            r: pixel.r * (1 - strength),
            g: pixel.g * (1 - strength),
            b: pixel.b * (1 - strength),
          };
    if (!(strength > 0)) {
      return {
        color: { r: clampByte(bright.r), g: clampByte(bright.g), b: clampByte(bright.b), a: pixel.a },
        direction: storedDirection,
      };
    }
    const hsl = rgb01ToHsl(bright.r / 255, bright.g / 255, bright.b / 255);
    const targetHue = mode === "lighten" ? 60 : 240;
    // Achromatic bases have no hue: jump straight to the target so gray
    // highlights read warm yellow and gray shadows read cool blue from the
    // first dab instead of drifting through pink/green intermediates.
    // Chromatic bases interpolate along the chosen arc for smooth morphs.
    let hue2: number;
    let direction: GnumarusShadeHueDirection;
    if (hsl.s < 1e-3) {
      hue2 = targetHue;
      direction =
        storedDirection !== SHADE_HUE_UNSET
          ? storedDirection
          : chooseShadeHueDirection(hsl.h, targetHue, huePath);
    } else {
      const chroma = (1 - Math.abs(2 * hsl.l - 1)) * hsl.s;
      const step = stepShadeHue(hsl.h, targetHue, strength, huePath, storedDirection, chroma);
      hue2 = step.hue;
      direction = step.direction;
    }
    const moved = hslToRgb01(
      hue2,
      hsl.s + (1 - hsl.s) * strength,
      hsl.l,
    );
    return {
      color: {
        r: clampByte(moved.r * 255),
        g: clampByte(moved.g * 255),
        b: clampByte(moved.b * 255),
        a: pixel.a,
      },
      direction,
    };
  }
  if (!(strength > 0)) {
    return { color: { ...pixel }, direction: storedDirection };
  }
  const from = rgb01ToHsl(pixel.r / 255, pixel.g / 255, pixel.b / 255);
  const target = rgb01ToHsl(paint.r / 255, paint.g / 255, paint.b / 255);
  const chroma = (1 - Math.abs(2 * from.l - 1)) * from.s;
  const step = stepShadeHue(from.h, target.h, strength, huePath, storedDirection, chroma);
  const moved = hslToRgb01(
    step.hue,
    from.s + (target.s - from.s) * strength,
    from.l,
  );
  return {
    color: {
      r: clampByte(moved.r * 255),
      g: clampByte(moved.g * 255),
      b: clampByte(moved.b * 255),
      a: pixel.a,
    },
    direction: step.direction,
  };
}


/** Precomputed paint HSL reused while shading hue toward a paint color. */
export interface GnumarusShadePaintHsl {
  hue: number;
  saturation: number;
}

/** Convert a paint color once for repeated hue-mode shading. */
export function shadePaintHsl(paint: GnumarusRgba): GnumarusShadePaintHsl {
  const hsl = rgb01ToHsl(paint.r / 255, paint.g / 255, paint.b / 255);
  return { hue: hsl.h, saturation: hsl.s };
}

/**
 * Shade one pixel using a direction already defined by the precomputed
 * mask. This is the hot path: no direction choice, state check or mask
 * write is needed, and the paint HSL can be reused across the stroke.
 */
export function shadePixelColorWithDirection(
  pixel: GnumarusRgba,
  paint: GnumarusRgba,
  mode: GnumarusShadeMode,
  amount: number,
  direction: 1 | 2,
  paintHsl?: GnumarusShadePaintHsl,
): GnumarusRgba {
  const strength = Number.isFinite(amount) ? Math.min(1, Math.max(0, amount)) : 0;
  if (mode === "lighten" || mode === "darken") {
    const bright =
      mode === "lighten"
        ? {
            r: pixel.r + (255 - pixel.r) * strength,
            g: pixel.g + (255 - pixel.g) * strength,
            b: pixel.b + (255 - pixel.b) * strength,
          }
        : {
            r: pixel.r * (1 - strength),
            g: pixel.g * (1 - strength),
            b: pixel.b * (1 - strength),
          };
    if (!(strength > 0)) {
      return { r: clampByte(bright.r), g: clampByte(bright.g), b: clampByte(bright.b), a: pixel.a };
    }
    const hsl = rgb01ToHsl(bright.r / 255, bright.g / 255, bright.b / 255);
    const targetHue = mode === "lighten" ? 60 : 240;
    let hue2: number;
    if (hsl.s < 1e-3) {
      hue2 = targetHue;
    } else {
      const chroma = (1 - Math.abs(2 * hsl.l - 1)) * hsl.s;
      hue2 = stepShadeHue(hsl.h, targetHue, strength, "shortest", direction, chroma).hue;
    }
    const moved = hslToRgb01(hue2, hsl.s + (1 - hsl.s) * strength, hsl.l);
    return {
      r: clampByte(moved.r * 255),
      g: clampByte(moved.g * 255),
      b: clampByte(moved.b * 255),
      a: pixel.a,
    };
  }
  if (!(strength > 0)) {
    return { ...pixel };
  }
  const from = rgb01ToHsl(pixel.r / 255, pixel.g / 255, pixel.b / 255);
  const target = paintHsl ?? shadePaintHsl(paint);
  const chroma = (1 - Math.abs(2 * from.l - 1)) * from.s;
  const hue = stepShadeHue(from.h, target.hue, strength, "shortest", direction, chroma).hue;
  const moved = hslToRgb01(hue, from.s + (target.saturation - from.s) * strength, from.l);
  return {
    r: clampByte(moved.r * 255),
    g: clampByte(moved.g * 255),
    b: clampByte(moved.b * 255),
    a: pixel.a,
  };
}
/**
 * Backward-compatible stateless shading helper (shortest arc). Engine
 * paths use shadePixelColorDirected with the per-pixel direction mask.
 */
export function shadePixelColor(
  pixel: GnumarusRgba,
  paint: GnumarusRgba,
  mode: GnumarusShadeMode,
  amount: number,
): GnumarusRgba {
  return shadePixelColorDirected(pixel, paint, mode, amount).color;
}

/** Box-average of the neighborhood (radius 0 reads the pixel itself). */
export function blurAverageColor(
  buffer: Uint8ClampedArray,
  width: number,
  height: number,
  x: number,
  y: number,
  radius: number,
): GnumarusRgba | null {
  const r = Math.max(0, Math.floor(radius));
  if (x < 0 || y < 0 || x >= width || y >= height) {
    return null;
  }
  let count = 0;
  let rSum = 0;
  let gSum = 0;
  let bSum = 0;
  let aSum = 0;
  for (let oy = -r; oy <= r; oy += 1) {
    for (let ox = -r; ox <= r; ox += 1) {
      const sx = x + ox;
      const sy = y + oy;
      if (sx < 0 || sy < 0 || sx >= width || sy >= height) {
        continue;
      }
      const i = (sy * width + sx) * 4;
      rSum += buffer[i] as number;
      gSum += buffer[i + 1] as number;
      bSum += buffer[i + 2] as number;
      aSum += buffer[i + 3] as number;
      count += 1;
    }
  }
  if (count === 0) {
    return null;
  }
  return {
    r: Math.round(rSum / count),
    g: Math.round(gSum / count),
    b: Math.round(bSum / count),
    a: Math.round(aSum / count),
  };
}

/** Unsharp response: push away from the local average by `strength`. */
export function sharpenAround(original: GnumarusRgba, blurred: GnumarusRgba, strength: number): GnumarusRgba {
  const k = Number.isFinite(strength) ? Math.min(1, Math.max(0, strength)) : 0;
  return {
    r: clampByte(original.r + (original.r - blurred.r) * k),
    g: clampByte(original.g + (original.g - blurred.g) * k),
    b: clampByte(original.b + (original.b - blurred.b) * k),
    a: original.a,
  };
}

/**
 * Blend one pixel toward its blurred/sharpened target by `factor` (0..1).
 * Blur lerps straight toward the 3x3 average (alpha included); sharpen
 * lerps toward the full unsharp result (`sharpenAround` k=0.5), which is
 * identical to `sharpenAround` with `k = 0.5 * factor`. Keeps the brush
 * feathered: soft edges apply partial blur instead of stamping hard discs.
 */
export function blendBlurPixel(
  original: GnumarusRgba,
  averaged: GnumarusRgba,
  mode: GnumarusBlurMode,
  factor: number,
): GnumarusRgba {
  const t = Number.isFinite(factor) ? Math.min(1, Math.max(0, factor)) : 0;
  if (!(t > 0)) {
    return { r: original.r | 0, g: original.g | 0, b: original.b | 0, a: original.a | 0 };
  }
  const full =
    mode === "sharpen" ? sharpenAround(original, averaged, 0.5) : { ...averaged, a: averaged.a | 0 };
  const mix = (from: number, to: number): number => clampByte(from + (to - from) * t);
  return {
    r: mix(original.r, full.r),
    g: mix(original.g, full.g),
    b: mix(original.b, full.b),
    a: mix(original.a, full.a),
  };
}

function channelDistance(a: number, b: number): number {
  return Math.abs(a - b) / 255;
}

/**
 * Recolor toward the paint hue/saturation, keeping the pixel luminosity.
 * Returns null when the pixel is farther than `tolerance` (0..1) on any
 * channel, so only similar colors are repainted.
 */
export function recolorTowardPaint(
  pixel: GnumarusRgba,
  paint: GnumarusRgba,
  tolerance: number,
): GnumarusRgba | null {
  const limit = Number.isFinite(tolerance) ? Math.min(1, Math.max(0, tolerance)) : 0;
  if (
    channelDistance(pixel.r, paint.r) > limit ||
    channelDistance(pixel.g, paint.g) > limit ||
    channelDistance(pixel.b, paint.b) > limit
  ) {
    return null;
  }
  const from = rgb01ToHsl(pixel.r / 255, pixel.g / 255, pixel.b / 255);
  const target = rgb01ToHsl(paint.r / 255, paint.g / 255, paint.b / 255);
  const moved = hslToRgb01(target.h, target.s, from.l);
  return {
    r: clampByte(moved.r * 255),
    g: clampByte(moved.g * 255),
    b: clampByte(moved.b * 255),
    a: pixel.a,
  };
}

/**
 * Blend one pixel toward its recolored target by `factor` (0..1), keeping
 * alpha. Lets soft brush edges feather instead of stamping hard discs.
 */
export function blendRecolorPixel(
  original: GnumarusRgba,
  target: GnumarusRgba,
  factor: number,
): GnumarusRgba {
  const t = Number.isFinite(factor) ? Math.min(1, Math.max(0, factor)) : 0;
  if (!(t > 0)) {
    return { r: original.r | 0, g: original.g | 0, b: original.b | 0, a: original.a | 0 };
  }
  const mix = (from: number, to: number): number => clampByte(from + (to - from) * t);
  return {
    r: mix(original.r, target.r),
    g: mix(original.g, target.g),
    b: mix(original.b, target.b),
    a: original.a | 0,
  };
}

/** Random in-disc offset for the jumble dab (unit randoms keep it testable). */
export function jumbleOffset(radius: number, first: number, second: number): { dx: number; dy: number } {
  const r = Math.max(0, radius);
  const angle = first * Math.PI * 2;
  const distance = Math.sqrt(second) * r;
  return { dx: Math.round(Math.cos(angle) * distance), dy: Math.round(Math.sin(angle) * distance) };
}

/**
 * Swap two in-bounds pixels honoring channel locks. Out-of-range
 * coordinates are a no-op returning false (the engine clips those).
 */
export function swapJumblePixels(
  buffer: Uint8ClampedArray,
  width: number,
  height: number,
  x: number,
  y: number,
  sx: number,
  sy: number,
  locked: GnumarusChannelLock | undefined,
): boolean {
  if (!Number.isInteger(x) || !Number.isInteger(y) || !Number.isInteger(sx) || !Number.isInteger(sy)) {
    return false;
  }
  if (x < 0 || y < 0 || x >= width || y >= height || sx < 0 || sy < 0 || sx >= width || sy >= height) {
    return false;
  }
  if (x === sx && y === sy) {
    return true;
  }
  const here = (y * width + x) * 4;
  const there = (sy * width + sx) * 4;
  const channels = [0, 1, 2, 3] as const;
  for (const offset of channels) {
    if (offset === 0 && locked?.r === true) {
      continue;
    }
    if (offset === 1 && locked?.g === true) {
      continue;
    }
    if (offset === 2 && locked?.b === true) {
      continue;
    }
    if (offset === 3 && locked?.a === true) {
      continue;
    }
    const stash = buffer[here + offset] as number;
    buffer[here + offset] = buffer[there + offset] as number;
    buffer[there + offset] = stash;
  }
  return true;
}
