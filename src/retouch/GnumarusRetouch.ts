/**
 * Pure per-dab retouch math (shading, blur/sharpen, recolor, jumble).
 * No DOM or WebGL: the engine samples buffers and writes results back,
 * so every helper is deterministic and unit-tested. Colors are 0..255
 * `{ r, g, b, a }` records like the rest of the paint pipeline.
 */
import { hslToRgb01, rgb01ToHsl } from "../color/GnumarusColorModels";
import type { GnumarusChannelLock, GnumarusRgba } from "../canvas/GnumarusPixelBuffer";

export type GnumarusShadeMode = "lighten" | "darken" | "hue";
export type GnumarusBlurMode = "blur" | "sharpen";

/** Parse a shading mode, defaulting to lighten. */
export function parseShadeMode(value: unknown): GnumarusShadeMode {
  return value === "darken" ? "darken" : value === "hue" ? "hue" : "lighten";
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
export function shadePixelColor(
  pixel: GnumarusRgba,
  paint: GnumarusRgba,
  mode: GnumarusShadeMode,
  amount: number,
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
    // Achromatic bases have no hue: jump straight to the target so gray
    // highlights read warm yellow and gray shadows read cool blue from the
    // first dab instead of drifting through pink/green intermediates.
    // Chromatic bases interpolate along the shortest arc for smooth morphs.
    let hue2: number;
    if (hsl.s < 1e-3) {
      hue2 = targetHue;
    } else {
      let delta = targetHue - hsl.h;
      if (delta > 180) {
        delta -= 360;
      } else if (delta < -180) {
        delta += 360;
      }
      hue2 = hsl.h + delta * strength;
    }
    const moved = hslToRgb01(
      hue2,
      hsl.s + (1 - hsl.s) * strength,
      hsl.l,
    );
    return {
      r: clampByte(moved.r * 255),
      g: clampByte(moved.g * 255),
      b: clampByte(moved.b * 255),
      a: pixel.a,
    };
  }
  const from = rgb01ToHsl(pixel.r / 255, pixel.g / 255, pixel.b / 255);
  const target = rgb01ToHsl(paint.r / 255, paint.g / 255, paint.b / 255);
  let delta = target.h - from.h;
  if (delta > 180) {
    delta -= 360;
  } else if (delta < -180) {
    delta += 360;
  }
  const moved = hslToRgb01(
    from.h + delta * strength,
    from.s + (target.s - from.s) * strength,
    from.l,
  );
  return {
    r: clampByte(moved.r * 255),
    g: clampByte(moved.g * 255),
    b: clampByte(moved.b * 255),
    a: pixel.a,
  };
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
