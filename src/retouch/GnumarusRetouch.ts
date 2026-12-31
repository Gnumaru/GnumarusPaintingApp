/**
 * Pure per-dab retouch math (shading, blur/sharpen, recolor, jumble).
 * No DOM or WebGL: the engine samples buffers and writes results back,
 * so every helper is deterministic and unit-tested. Colors are 0..255
 * `{ r, g, b, a }` records like the rest of the paint pipeline.
 */
import { rgb01ToHsl } from "../color/GnumarusColorModels";
import type { GnumarusChannelLock, GnumarusRgba } from "../canvas/GnumarusPixelBuffer";
import {
  readOkhslFast,
  readOkhslHueFast,
  rememberOkhslOutput,
  shadeOkhsl,
  writeOkhslFastPacked,
} from "./GnumarusShadeOkhsl";

export type GnumarusShadeMode = "lighten" | "darken" | "hue";
export type GnumarusShadeHuePath = "shortest" | "longest";
export type GnumarusBlurMode = "blur" | "sharpen";

/** OKHSL hue of pure sRGB yellow (the lighter target warm white drifts to). */
export const SHADE_OKHSL_LIGHTEN_HUE = 109.8;
/** OKHSL hue of pure sRGB blue (the darker target cool black drifts to). */
export const SHADE_OKHSL_DARKEN_HUE = 264.1;

/** OKHSL saturation at or below which a pixel is treated as achromatic. */
const SHADE_OKHSL_ACHROMATIC_SATURATION = 1e-4;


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
 * buffer using its OKHSL hue. The mask is reset first so it is either
 * entirely unknown (not allocated) or entirely known (this function
 * completed). Transparent and achromatic pixels share one direction so
 * large empty/gray areas fill cheaply without color conversion.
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
  const paintHue = readOkhslHueFast(paint.r, paint.g, paint.b);
  const targetHue =
    mode === "lighten"
      ? SHADE_OKHSL_LIGHTEN_HUE
      : mode === "darken"
        ? SHADE_OKHSL_DARKEN_HUE
        : paintHue >= 0
          ? paintHue
          : 0;
  const achromaticDirection = chooseShadeHueDirection(0, targetHue, huePath);
  const ccwBit = achromaticDirection === SHADE_HUE_CCW;
  let prevKey = -1;
  let prevCcW = ccwBit;
  for (let index = 0; index < total; index += 1) {
    const base = index * 4;
    const alpha = buffer[base + 3] ?? 0;
    const r = buffer[base] ?? 0;
    const g = buffer[base + 1] ?? 0;
    const b = buffer[base + 2] ?? 0;
    let ccw = ccwBit;
    if (alpha !== 0 && !(r === g && g === b)) {
      const key = (r << 16) | (g << 8) | b;
      if (key === prevKey) {
        ccw = prevCcW;
      } else {
        const hue = readOkhslHueFast(r, g, b);
        if (hue >= 0) {
          ccw = chooseShadeHueDirection(hue, targetHue, huePath) === SHADE_HUE_CCW;
        }
        prevKey = key;
        prevCcW = ccw;
      }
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
 * circle; `chroma` (OKHSL saturation proxy) scales that tolerance.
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

/** Allocation-free directed hue step used by the shading hot path. */
function stepShadeHueDirected(
  fromHue: number,
  targetHue: number,
  amount: number,
  direction: 1 | 2,
  chroma: number,
): number {
  const from = fromHue < 0 ? normalizeHue(fromHue) : fromHue >= 360 ? normalizeHue(fromHue) : fromHue;
  const target = targetHue < 0 ? normalizeHue(targetHue) : targetHue >= 360 ? normalizeHue(targetHue) : targetHue;
  const rawSpan = target > from ? target - from : from - target;
  const distance = rawSpan > 180 ? 360 - rawSpan : rawSpan;
  if (distance > 0) {
    const c = Number.isFinite(chroma) ? (chroma > 0 ? chroma : 0) : 1;
    const tolerance = c > 1e-9 ? (0.5 / (c > 0.005 ? c : 0.005) < 180 ? 0.5 / (c > 0.005 ? c : 0.005) : 180) : 0;
    if (tolerance > 0 && distance <= tolerance) {
      return target;
    }
  }
  let span = direction === SHADE_HUE_CW ? target - from : from - target;
  if (span < 0) {
    span += 360;
  }
  if (!(span > 0)) {
    return target;
  }
  const step = span * amount;
  if (amount >= 1 || span - step <= 1e-9) {
    return target;
  }
  let hue = direction === SHADE_HUE_CW ? from + step : from - step;
  if (hue >= 360) {
    hue -= 360;
  } else if (hue < 0) {
    hue += 360;
  }
  return hue;
}

/** Direct-mapped memoization of the complete shade result. */
const SHADE_RESULT_SIZE = 4096;
const SHADE_RESULT_MASK = SHADE_RESULT_SIZE - 1;
const SHADE_RESULT_KEYS = new Int32Array(SHADE_RESULT_SIZE);
SHADE_RESULT_KEYS.fill(-1);
const SHADE_RESULT_STRENGTH = new Float64Array(SHADE_RESULT_SIZE);
const SHADE_RESULT_VALUES = new Int32Array(SHADE_RESULT_SIZE);
let shadeResultCacheMode: GnumarusShadeMode | "" = "";
let shadeResultCacheHue = Number.NaN;
let shadeResultCacheSat = Number.NaN;

/** Parse a blur mode, defaulting to blur. */
export function parseBlurMode(value: unknown): GnumarusBlurMode {
  return value === "sharpen" ? "sharpen" : "blur";
}

function clampByte(value: number): number {
  return Math.min(255, Math.max(0, Math.round(value)));
}

/**
 * Lighten toward a warm highlight or darken toward a cool shadow using
 * OKHSL, or rotate hue toward the paint color. In OKHSL the target hues
 * are yellow (109.8°) for lighten and blue (264.1°) for darken, and
 * lightness is perceptual. Lighten/darken move lightness additively by
 * `amount` (clamped 0..1): pure yellow sits at OKHSL lightness ≈96.3%,
 * so one normal lighten step lands directly on white instead of creeping
 * through near-white yellows. Saturation interpolates toward full and
 * hue travels along the chosen path (achromatic lighten/darken bases
 * jump straight to the target hue so grays read warm/cool immediately).
 * Hue mode preserves the pixel's OKHSL lightness and interpolates hue
 * and saturation toward the paint OKHSL color by strength.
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
  if (!(strength > 0)) {
    return { color: { ...pixel }, direction: storedDirection };
  }
  readOkhslFast(pixel.r, pixel.g, pixel.b);
  const fromH = shadeOkhsl[0]!;
  const fromS = shadeOkhsl[1]!;
  const fromL = shadeOkhsl[2]!;
  let packed: number;
  let direction: GnumarusShadeHueDirection;
  if (mode === "lighten" || mode === "darken") {
    const targetHue = mode === "lighten" ? SHADE_OKHSL_LIGHTEN_HUE : SHADE_OKHSL_DARKEN_HUE;
    const lightness =
      mode === "lighten"
        ? Math.min(1, fromL + strength)
        : Math.max(0, fromL - strength);
    let hue: number;
    if (fromS <= SHADE_OKHSL_ACHROMATIC_SATURATION) {
      // Achromatic bases have no hue: jump straight to the target so gray
      // highlights read warm yellow and gray shadows read cool blue.
      hue = targetHue;
      direction =
        storedDirection !== SHADE_HUE_UNSET
          ? storedDirection
          : chooseShadeHueDirection(fromH, targetHue, huePath);
    } else {
      const step = stepShadeHue(fromH, targetHue, strength, huePath, storedDirection, fromS);
      hue = step.hue;
      direction = step.direction;
    }
    packed = writeOkhslFastPacked(hue, fromS + (1 - fromS) * strength, lightness);
  } else {
    const target = shadePaintOkhsl(paint);
    const step = stepShadeHue(fromH, target.hue, strength, huePath, storedDirection, fromS);
    packed = writeOkhslFastPacked(
      step.hue,
      fromS + (target.saturation - fromS) * strength,
      fromL,
    );
    direction = step.direction;
  }
  return {
    color: {
      r: (packed >> 16) & 255,
      g: (packed >> 8) & 255,
      b: packed & 255,
      a: pixel.a,
    },
    direction,
  };
}

/** Precomputed paint OKHSL reused while shading hue toward a paint color. */
export interface GnumarusShadePaintOkhsl {
  hue: number;
  saturation: number;
}

/** Convert a paint color once for repeated hue-mode shading. */
export function shadePaintOkhsl(paint: GnumarusRgba): GnumarusShadePaintOkhsl {
  readOkhslFast(paint.r, paint.g, paint.b);
  return { hue: shadeOkhsl[0]!, saturation: shadeOkhsl[1]! };
}

/**
 * Shade one RGB triple with a precomputed direction and return packed
 * 0xRRGGBB bytes. This is the zero-allocation hot path used by the engine.
 */
export function shadeRgbWithDirection(
  r: number,
  g: number,
  b: number,
  paint: GnumarusRgba,
  mode: GnumarusShadeMode,
  amount: number,
  direction: 1 | 2,
  paintOkhsl?: GnumarusShadePaintOkhsl,
): number {
  const strength = Number.isFinite(amount) ? Math.min(1, Math.max(0, amount)) : 0;
  if (!(strength > 0)) {
    return (r << 16) | (g << 8) | b;
  }
  let targetHue: number;
  let targetSat = 0;
  if (mode === "lighten") {
    targetHue = SHADE_OKHSL_LIGHTEN_HUE;
  } else if (mode === "darken") {
    targetHue = SHADE_OKHSL_DARKEN_HUE;
  } else {
    const target = paintOkhsl ?? shadePaintOkhsl(paint);
    targetHue = target.hue;
    targetSat = target.saturation;
  }
  if (
    shadeResultCacheMode !== mode ||
    shadeResultCacheHue !== targetHue ||
    shadeResultCacheSat !== targetSat
  ) {
    SHADE_RESULT_KEYS.fill(-1);
    shadeResultCacheMode = mode;
    shadeResultCacheHue = targetHue;
    shadeResultCacheSat = targetSat;
  }
  const rgbKey = (r << 16) | (g << 8) | b;
  const key = rgbKey | (direction === SHADE_HUE_CCW ? 0x1000000 : 0);
  const mix = key ^ Math.imul((strength * 16777216) | 0, 2246822519);
  const slot = (Math.imul(mix ^ (mix >>> 13), 2654435761) >>> 20) & SHADE_RESULT_MASK;
  if (SHADE_RESULT_KEYS[slot] === key && SHADE_RESULT_STRENGTH[slot] === strength) {
    return SHADE_RESULT_VALUES[slot]!;
  }
  readOkhslFast(r, g, b);
  const fromH = shadeOkhsl[0]!;
  const fromS = shadeOkhsl[1]!;
  const fromL = shadeOkhsl[2]!;
  let outHue: number;
  let outSat: number;
  let outLight: number;
  if (mode === "lighten" || mode === "darken") {
    outLight =
      mode === "lighten"
        ? Math.min(1, fromL + strength)
        : Math.max(0, fromL - strength);
    outHue =
      fromS <= SHADE_OKHSL_ACHROMATIC_SATURATION
        ? targetHue
        : stepShadeHueDirected(fromH, targetHue, strength, direction, fromS);
    outSat = fromS + (1 - fromS) * strength;
  } else {
    outHue = stepShadeHueDirected(fromH, targetHue, strength, direction, fromS);
    outSat = fromS + (targetSat - fromS) * strength;
    outLight = fromL;
  }
  const packed = writeOkhslFastPacked(outHue, outSat, outLight);
  const outR = (packed >> 16) & 255;
  const outG = (packed >> 8) & 255;
  const outB = packed & 255;
  if (outLight >= 1 - 1e-9) {
    if (outR === 255 && outG === 255 && outB === 255) {
      rememberOkhslOutput(255, 255, 255, 0, 0, 1);
    }
  } else if (outLight <= 1e-9) {
    if (outR === 0 && outG === 0 && outB === 0) {
      rememberOkhslOutput(0, 0, 0, 0, 0, 0);
    }
  } else if (!(outR === outG && outG === outB)) {
    rememberOkhslOutput(outR, outG, outB, outHue, outSat, outLight);
  }
  SHADE_RESULT_KEYS[slot] = key;
  SHADE_RESULT_STRENGTH[slot] = strength;
  SHADE_RESULT_VALUES[slot] = packed;
  return packed;
}

/**
 * Shade one pixel using a direction already defined by the precomputed
 * mask. This wraps the scalar hot path with the object API used by tests.
 */
export function shadePixelColorWithDirection(
  pixel: GnumarusRgba,
  paint: GnumarusRgba,
  mode: GnumarusShadeMode,
  amount: number,
  direction: 1 | 2,
  paintOkhsl?: GnumarusShadePaintOkhsl,
): GnumarusRgba {
  const strength = Number.isFinite(amount) ? Math.min(1, Math.max(0, amount)) : 0;
  if (!(strength > 0)) {
    return { ...pixel };
  }
  const packed = shadeRgbWithDirection(
    pixel.r,
    pixel.g,
    pixel.b,
    paint,
    mode,
    strength,
    direction,
    paintOkhsl,
  );
  return {
    r: (packed >> 16) & 255,
    g: (packed >> 8) & 255,
    b: packed & 255,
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

/** Byte / 255 lookup matching `r / 255` bit-for-bit without per-pixel division. */
const RECOLOR_BYTE_TO_01 = new Float64Array(256);
for (let i = 0; i < 256; i += 1) {
  RECOLOR_BYTE_TO_01[i] = i / 255;
}

export type GnumarusRecolorModel = "hsl" | "okhsl";

/** Parse a recolor color model, defaulting to traditional HSL. */
export function parseRecolorModel(value: unknown): GnumarusRecolorModel {
  return value === "okhsl" ? "okhsl" : "hsl";
}

/** Precomputed recolor paint/tolerance state (once per paint/tolerance/model change). */
export interface GnumarusRecolorParams {
  paintR: number;
  paintG: number;
  paintB: number;
  tolerance: number;
  minR: number;
  maxR: number;
  minG: number;
  maxG: number;
  minB: number;
  maxB: number;
  model: GnumarusRecolorModel;
  /** Target hue (HSL degrees or OKHSL degrees) and saturation. */
  hue: number;
  saturation: number;
  /** HSL sector/x-unit precomputed from the paint hue. */
  hslSector: number;
  hslXUnit: number;
}

/** Compile the paint color, byte tolerance (0..255) and color model once. */
export function createRecolorParams(
  paint: GnumarusRgba,
  tolerance: number,
  model: GnumarusRecolorModel = "hsl",
): GnumarusRecolorParams {
  const tol = Number.isFinite(tolerance) ? Math.min(255, Math.max(0, Math.round(tolerance))) : 0;
  let hue = 0;
  let saturation = 0;
  let hslSector = 0;
  let hslXUnit = 0;
  if (model === "hsl") {
    const hsl = rgb01ToHsl(paint.r / 255, paint.g / 255, paint.b / 255);
    hue = hsl.h;
    saturation = hsl.s;
    hslSector = Math.floor(hue / 60) % 6;
    hslXUnit = 1 - Math.abs(((hue / 60) % 2) - 1);
  } else {
    readOkhslFast(paint.r, paint.g, paint.b);
    hue = shadeOkhsl[0]!;
    saturation = shadeOkhsl[1]!;
  }
  return {
    paintR: paint.r,
    paintG: paint.g,
    paintB: paint.b,
    tolerance: tol,
    minR: paint.r - tol,
    maxR: paint.r + tol,
    minG: paint.g - tol,
    maxG: paint.g + tol,
    minB: paint.b - tol,
    maxB: paint.b + tol,
    model,
    hue,
    saturation,
    hslSector,
    hslXUnit,
  };
}

/**
 * Recolor one RGB byte triple toward the paint color when every channel is
 * within the byte tolerance (0..255). Keeps the pixel's HSL or OKHSL
 * lightness (depending on the model), then lerps RGB toward the target by
 * `factor` (soft brush edges). Returns packed 0xRRGGBB, or -1 when the pixel
 * is outside tolerance or the factor is not positive.
 */
export function recolorPixelPacked(
  r: number,
  g: number,
  b: number,
  params: GnumarusRecolorParams,
  factor: number,
): number {
  if (
    r < params.minR ||
    r > params.maxR ||
    g < params.minG ||
    g > params.maxG ||
    b < params.minB ||
    b > params.maxB
  ) {
    return -1;
  }
  const f = Number.isFinite(factor) ? Math.min(1, Math.max(0, factor)) : 0;
  if (!(f > 0)) {
    return -1;
  }
  let targetR: number;
  let targetG: number;
  let targetB: number;
  if (params.model === "hsl") {
    const rn = RECOLOR_BYTE_TO_01[r] ?? 0;
    const gn = RECOLOR_BYTE_TO_01[g] ?? 0;
    const bn = RECOLOR_BYTE_TO_01[b] ?? 0;
    const l = (Math.max(rn, gn, bn) + Math.min(rn, gn, bn)) / 2;
    const c = (1 - Math.abs(2 * l - 1)) * params.saturation;
    const x = c * params.hslXUnit;
    const m = l - c / 2;
    let cr = 0;
    let cg = 0;
    let cb = 0;
    switch (params.hslSector) {
      case 0:
        cr = c;
        cg = x;
        break;
      case 1:
        cr = x;
        cg = c;
        break;
      case 2:
        cg = c;
        cb = x;
        break;
      case 3:
        cg = x;
        cb = c;
        break;
      case 4:
        cr = x;
        cb = c;
        break;
      default:
        cr = c;
        cb = x;
        break;
    }
    targetR = clampByte((cr + m) * 255);
    targetG = clampByte((cg + m) * 255);
    targetB = clampByte((cb + m) * 255);
  } else {
    readOkhslFast(r, g, b);
    const lightness = shadeOkhsl[2]!;
    const target = writeOkhslFastPacked(params.hue, params.saturation, lightness);
    targetR = (target >> 16) & 255;
    targetG = (target >> 8) & 255;
    targetB = target & 255;
  }
  if (f >= 1) {
    return (targetR << 16) | (targetG << 8) | targetB;
  }
  const outR = clampByte(r + (targetR - r) * f);
  const outG = clampByte(g + (targetG - g) * f);
  const outB = clampByte(b + (targetB - b) * f);
  return (outR << 16) | (outG << 8) | outB;
}

/**
 * Recolor one pixel toward the paint color/saturation, keeping its HSL or
 * OKHSL lightness. Returns null when the pixel is farther than `tolerance`
 * (0..255 byte difference on any channel) from the paint color.
 */
export function recolorTowardPaint(
  pixel: GnumarusRgba,
  paint: GnumarusRgba,
  tolerance: number,
  model: GnumarusRecolorModel = "hsl",
): GnumarusRgba | null {
  const params = createRecolorParams(paint, tolerance, model);
  const packed = recolorPixelPacked(pixel.r, pixel.g, pixel.b, params, 1);
  if (packed < 0) {
    return null;
  }
  return {
    r: (packed >> 16) & 255,
    g: (packed >> 8) & 255,
    b: packed & 255,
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
