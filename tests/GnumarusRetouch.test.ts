import { describe, expect, it } from "vitest";
import {
  blendBlurPixel,
  blendRecolorPixel,
  blurAverageColor,
  jumbleOffset,
  parseBlurMode,
  parseShadeMode,
  recolorTowardPaint,
  shadePixelColor,
  sharpenAround,
  swapJumblePixels,
} from "../src/retouch/GnumarusRetouch";

describe("GnumarusRetouch", () => {
  it("parses modes with safe defaults", () => {
    expect(parseShadeMode("darken")).toBe("darken");
    expect(parseShadeMode("hue")).toBe("hue");
    expect(parseShadeMode("nope")).toBe("lighten");
    expect(parseBlurMode("sharpen")).toBe("sharpen");
    expect(parseBlurMode(undefined)).toBe("blur");
  });

  it("lightens toward white and darkens toward black", () => {
    const gray = { r: 100, g: 100, b: 100, a: 200 };
    const paint = { r: 0, g: 0, b: 0, a: 255 };
    expect(shadePixelColor(gray, paint, "lighten", 1)).toEqual({ r: 255, g: 255, b: 255, a: 200 });
    expect(shadePixelColor(gray, paint, "darken", 1)).toEqual({ r: 0, g: 0, b: 0, a: 200 });
    expect(shadePixelColor(gray, paint, "lighten", 0)).toEqual(gray);
    const half = shadePixelColor(gray, paint, "lighten", 0.5);
    expect(half.r).toBeGreaterThan(gray.r);
    expect(half.r).toBeLessThan(255);
  });

  it("warms highlights toward yellow and cools shadows toward blue", () => {
    const gray = { r: 128, g: 128, b: 128, a: 255 };
    const paint = { r: 0, g: 0, b: 0, a: 255 };
    expect(shadePixelColor(gray, paint, "lighten", 0.2)).toEqual({ r: 174, g: 174, b: 133, a: 255 });
    expect(shadePixelColor(gray, paint, "darken", 0.2)).toEqual({ r: 82, g: 82, b: 123, a: 255 });
  });

  it("rotates hue toward the paint color", () => {
    const blue = { r: 0, g: 0, b: 255, a: 255 };
    const red = { r: 255, g: 0, b: 0, a: 255 };
    const moved = shadePixelColor(blue, red, "hue", 1);
    expect(moved.r).toBeGreaterThan(moved.b);
    expect(shadePixelColor(blue, red, "hue", 0)).toEqual(blue);
  });

  it("feathers hue saturation by strength", () => {
    const gray = { r: 128, g: 128, b: 128, a: 255 };
    const red = { r: 255, g: 0, b: 0, a: 255 };
    const partial = shadePixelColor(gray, red, "hue", 0.25);
    // Saturation interpolates: partial is pale, full is vivid.
    const full = shadePixelColor(gray, red, "hue", 1);
    const satOf = (c: { r: number; g: number; b: number }): number => Math.max(c.r, c.g, c.b) - Math.min(c.r, c.g, c.b);
    expect(satOf(partial)).toBeGreaterThan(0);
    expect(satOf(partial)).toBeLessThan(satOf(full));
  });

  it("averages neighborhoods and sharpens away from the average", () => {
    const buffer = new Uint8ClampedArray([
      0, 0, 0, 255, 100, 100, 100, 255, 0, 0, 0, 255,
      100, 100, 100, 255, 200, 200, 200, 255, 100, 100, 100, 255,
      0, 0, 0, 255, 100, 100, 100, 255, 0, 0, 0, 255,
    ]);
    const avg = blurAverageColor(buffer, 3, 3, 1, 1, 1);
    expect(avg).not.toBeNull();
    expect(avg?.r ?? 0).toBeGreaterThan(0);
    expect(avg?.r ?? 0).toBeLessThan(200);
    expect(blurAverageColor(buffer, 3, 3, 9, 9, 1)).toBeNull();
    const sharpened = sharpenAround(
      { r: 200, g: 200, b: 200, a: 255 },
      { r: 100, g: 100, b: 100, a: 255 },
      1,
    );
    expect(sharpened.r).toBe(255);
    expect(sharpenAround({ r: 200, g: 200, b: 200, a: 255 }, { r: 100, g: 100, b: 100, a: 255 }, 0).r).toBe(200);
  });

  it("blends blur/sharpen by factor", () => {
    const original = { r: 200, g: 200, b: 200, a: 255 };
    const averaged = { r: 100, g: 100, b: 100, a: 255 };
    expect(blendBlurPixel(original, averaged, "blur", 0)).toEqual(original);
    expect(blendBlurPixel(original, averaged, "blur", 1)).toEqual(averaged);
    const half = blendBlurPixel(original, averaged, "blur", 0.5);
    expect(half).toEqual({ r: 150, g: 150, b: 150, a: 255 });
    // Sharpen factor 1 matches the full unsharp result, 0 leaves it alone.
    expect(blendBlurPixel(original, averaged, "sharpen", 0)).toEqual(original);
    expect(blendBlurPixel(original, averaged, "sharpen", 1)).toEqual(
      sharpenAround(original, averaged, 0.5),
    );
    const halfSharp = blendBlurPixel(original, averaged, "sharpen", 0.5);
    expect(halfSharp.r).toBeGreaterThan(original.r);
    expect(halfSharp.r).toBeLessThan(sharpenAround(original, averaged, 0.5).r);
  });

  it("blends recolor by factor, keeping alpha", () => {
    const original = { r: 20, g: 20, b: 230, a: 255 };
    const target = { r: 200, g: 30, b: 40, a: 255 };
    expect(blendRecolorPixel(original, target, 0)).toEqual(original);
    expect(blendRecolorPixel(original, target, 1)).toEqual(target);
    const half = blendRecolorPixel(original, target, 0.5);
    expect(half).toEqual({ r: 110, g: 25, b: 135, a: 255 });
  });

  it("recolors only within tolerance, keeping luminosity", () => {
    const nearBlue = { r: 20, g: 20, b: 230, a: 255 };
    const red = { r: 255, g: 0, b: 0, a: 255 };
    const far = { r: 0, g: 255, b: 0, a: 255 };
    const repainted = recolorTowardPaint(nearBlue, red, 1);
    expect(repainted).not.toBeNull();
    expect(repainted?.r ?? 0).toBeGreaterThan(repainted?.b ?? 0);
    expect(recolorTowardPaint(far, red, 0.2)).toBeNull();
  });

  it("jumbles inside the disc deterministically", () => {
    expect(jumbleOffset(5, 0, 1)).toEqual({ dx: 5, dy: 0 });
    const offset = jumbleOffset(5, 0.25, 1);
    expect(Math.hypot(offset.dx, offset.dy)).toBeLessThanOrEqual(5 + 1);
    expect(jumbleOffset(0, 0.5, 0.5).dx + 0).toBe(0);
    expect(jumbleOffset(0, 0.5, 0.5).dy).toBe(0);
  });

  it("swaps jumble pixels honoring locks and bounds", () => {
    const buffer = new Uint8ClampedArray([10, 20, 30, 255, 40, 50, 60, 255]);
    expect(swapJumblePixels(buffer, 2, 1, 0, 0, 1, 0, undefined)).toBe(true);
    expect(Array.from(buffer)).toEqual([40, 50, 60, 255, 10, 20, 30, 255]);
    // Self swap is a no-op success; out-of-range is a no-op failure.
    expect(swapJumblePixels(buffer, 2, 1, 0, 0, 0, 0, undefined)).toBe(true);
    expect(swapJumblePixels(buffer, 2, 1, 0, 0, 9, 9, undefined)).toBe(false);
    // Locked channels keep their values on both sides.
    const locked = new Uint8ClampedArray([1, 2, 3, 255, 4, 5, 6, 255]);
    expect(swapJumblePixels(locked, 2, 1, 0, 0, 1, 0, { r: true, g: false, b: false, a: false })).toBe(true);
    expect(Array.from(locked)).toEqual([1, 5, 6, 255, 4, 2, 3, 255]);
  });
});
