import { describe, expect, it } from "vitest";
import {
  linearSrgbToOkhsl,
  linearToSrgbByte,
  okhslToLinearSrgb,
  srgbByteToLinear,
} from "../src/color/GnumarusColorModels";
import {
  readOkhslFast,
  readOkhslHueFast,
  shadeOkhsl,
  warmShadeOkhslTables,
  writeOkhslFastPacked,
} from "../src/retouch/GnumarusShadeOkhsl";
import {
  blendBlurPixel,
  blendRecolorPixel,
  blurAverageColor,
  createRecolorParams,
  chooseShadeHueDirection,
  createShadeHueDirectionMask,
  fillShadeHueDirectionMask,
  jumbleOffset,
  parseBlurMode,
  parseRecolorModel,
  parseShadeHuePath,
  parseShadeMode,
  readShadeHueDirection,
  recolorPixelPacked,
  recolorTowardPaint,
  shadePaintOkhsl,
  shadePixelColor,
  shadeRgbWithDirection,
  shadePixelColorDirected,
  shadePixelColorWithDirection,
  sharpenAround,
  SHADE_HUE_CCW,
  SHADE_HUE_CW,
  SHADE_HUE_UNSET,
  SHADE_OKHSL_DARKEN_HUE,
  SHADE_OKHSL_LIGHTEN_HUE,
  stepShadeHue,
  swapJumblePixels,
  writeShadeHueDirection,
  type GnumarusShadeMode,
} from "../src/retouch/GnumarusRetouch";

describe("GnumarusRetouch", () => {
  it("parses modes with safe defaults", () => {
    expect(parseShadeMode("darken")).toBe("darken");
    expect(parseShadeMode("hue")).toBe("hue");
    expect(parseShadeMode("nope")).toBe("lighten");
    expect(parseBlurMode("sharpen")).toBe("sharpen");
    expect(parseBlurMode(undefined)).toBe("blur");
    expect(parseRecolorModel("okhsl")).toBe("okhsl");
    expect(parseRecolorModel("nope")).toBe("hsl");
    expect(parseRecolorModel(undefined)).toBe("hsl");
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
    expect(shadePixelColor(gray, paint, "lighten", 0.2)).toEqual({ r: 182, g: 183, b: 160, a: 255 });
    expect(shadePixelColor(gray, paint, "darken", 0.2)).toEqual({ r: 69, g: 78, b: 97, a: 255 });
  });

  it("shades in OKHSL with additive lightness and yellow/blue target hues", () => {
    const paint = { r: 0, g: 0, b: 0, a: 255 };
    const yellow = { r: 255, g: 255, b: 0, a: 255 };
    const blue = { r: 0, g: 0, b: 255, a: 255 };
    const red = { r: 255, g: 0, b: 0, a: 255 };
    // Pure yellow has OKHSL lightness ~96.3%, so the default 20% lighten
    // step clamps lightness to 100% and lands directly on white.
    expect(shadePixelColor(yellow, paint, "lighten", 0.2)).toEqual({ r: 255, g: 255, b: 255, a: 255 });
    // A small step stays below 100% and still yields a pale yellow.
    const paleYellow = shadePixelColor(yellow, paint, "lighten", 0.01);
    expect(paleYellow.g).toBe(255);
    expect(paleYellow.r).toBeGreaterThan(240);
    expect(paleYellow.b).toBeGreaterThan(120);
    expect(paleYellow.b).toBeLessThan(200);
    // Pure blue has OKHSL lightness ~36.7%; darkening 20% lowers it to
    // ~16.7% instead of clipping to black.
    expect(shadePixelColor(blue, paint, "darken", 0.2)).toEqual({ r: 0, g: 0, b: 127, a: 255 });
    // Red lighten 20% travels 20% of the way from OKHSL red hue 29.2 to
    // yellow 109.8 and raises OKHSL lightness by 0.2.
    const redLight = shadePixelColor(red, paint, "lighten", 0.2);
    expect(redLight).toEqual({ r: 255, g: 164, b: 122, a: 255 });
    const redOk = linearSrgbToOkhsl(
      srgbByteToLinear(redLight.r),
      srgbByteToLinear(redLight.g),
      srgbByteToLinear(redLight.b),
    );
    expect(redOk.h).toBeGreaterThan(44);
    expect(redOk.h).toBeLessThan(47);
    expect(redOk.l).toBeGreaterThan(0.76);
    expect(redOk.l).toBeLessThan(0.78);
    // Gray jumps straight to the OKHSL yellow target hue (not HSL 60) and
    // adds 0.2 to its OKHSL lightness.
    const gray = { r: 128, g: 128, b: 128, a: 255 };
    const grayLight = shadePixelColor(gray, paint, "lighten", 0.2);
    const grayOk = linearSrgbToOkhsl(
      srgbByteToLinear(grayLight.r),
      srgbByteToLinear(grayLight.g),
      srgbByteToLinear(grayLight.b),
    );
    expect(grayOk.h).toBeGreaterThan(108);
    expect(grayOk.h).toBeLessThan(112);
    expect(grayOk.l).toBeGreaterThan(0.72);
    expect(grayOk.l).toBeLessThan(0.75);
    expect(SHADE_OKHSL_LIGHTEN_HUE).toBe(109.8);
    expect(SHADE_OKHSL_DARKEN_HUE).toBe(264.1);
    // OKHSL blue (264.05°) is closer to yellow going counterclockwise, so
    // shortest lighten picks CCW while longest picks CW (HSL's exact 180°
    // tie used to pick CW for shortest).
    expect(shadePixelColorDirected(blue, paint, "lighten", 0.05, "shortest").direction).toBe(
      SHADE_HUE_CCW,
    );
    expect(shadePixelColorDirected(blue, paint, "lighten", 0.05, "longest").direction).toBe(
      SHADE_HUE_CW,
    );
  });

  it("rotates hue toward the paint color", () => {
    const blue = { r: 0, g: 0, b: 255, a: 255 };
    const red = { r: 255, g: 0, b: 0, a: 255 };
    const moved = shadePixelColor(blue, red, "hue", 1);
    expect(moved).toEqual({ r: 164, g: 0, b: 0, a: 255 });
    expect(moved.r).toBeGreaterThan(moved.b);
    const movedOk = linearSrgbToOkhsl(
      srgbByteToLinear(moved.r),
      srgbByteToLinear(moved.g),
      srgbByteToLinear(moved.b),
    );
    expect(movedOk.h).toBeGreaterThan(28);
    expect(movedOk.h).toBeLessThan(31);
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

  it("parses shading hue paths with a shortest default", () => {
    expect(parseShadeHuePath("longest")).toBe("longest");
    expect(parseShadeHuePath("shortest")).toBe("shortest");
    expect(parseShadeHuePath("nope")).toBe("shortest");
    expect(parseShadeHuePath(undefined)).toBe("shortest");
  });

  it("packs one-bit shade hue directions eight pixels per byte", () => {
    const mask = createShadeHueDirectionMask(10);
    expect(mask.length).toBe(2);
    // Empty mask bits read as CW (the buffer is never partially defined).
    expect(readShadeHueDirection(mask, 0)).toBe(SHADE_HUE_CW);
    writeShadeHueDirection(mask, 0, SHADE_HUE_CCW);
    writeShadeHueDirection(mask, 3, SHADE_HUE_CW);
    writeShadeHueDirection(mask, 9, SHADE_HUE_CCW);
    expect(mask[0]).toBe(0b00000001);
    expect(mask[1]).toBe(0b00000010);
    expect(readShadeHueDirection(mask, 0)).toBe(SHADE_HUE_CCW);
    expect(readShadeHueDirection(mask, 1)).toBe(SHADE_HUE_CW);
    expect(readShadeHueDirection(mask, 3)).toBe(SHADE_HUE_CW);
    expect(readShadeHueDirection(mask, 9)).toBe(SHADE_HUE_CCW);
    writeShadeHueDirection(mask, 0, SHADE_HUE_CW);
    expect(readShadeHueDirection(mask, 0)).toBe(SHADE_HUE_CW);
    expect(readShadeHueDirection(mask, 9)).toBe(SHADE_HUE_CCW);
    expect(readShadeHueDirection(mask, -1)).toBe(SHADE_HUE_CW);
    expect(readShadeHueDirection(mask, 100)).toBe(SHADE_HUE_CW);
    expect(readShadeHueDirection(null, 0)).toBe(SHADE_HUE_CW);
    writeShadeHueDirection(mask, 100, SHADE_HUE_CCW);
    expect(readShadeHueDirection(mask, 100)).toBe(SHADE_HUE_CW);
    expect(createShadeHueDirectionMask(Number.NaN).length).toBe(0);
  });

  it("fills an entire direction buffer once so every pixel is defined", () => {
    const width = 4;
    const height = 1;
    const buffer = new Uint8ClampedArray([
      255, 0, 0, 255,   0, 255, 0, 255,   0, 0, 255, 255,   0, 0, 0, 0,
    ]);
    const paint = { r: 255, g: 255, b: 0, a: 255 };
    const shortest = createShadeHueDirectionMask(width * height);
    fillShadeHueDirectionMask(shortest, buffer, width, height, paint, "hue", "shortest");
    // OKHSL hues: red 29.2°, green 142.5°, blue 264.1°, target yellow 109.8°.
    // Shortest: red CW (+80.5°), green CCW (-32.7°), blue CCW (-154.3°),
    // transparent falls back to the achromatic hue 0° CW (+109.8°).
    expect(readShadeHueDirection(shortest, 0)).toBe(SHADE_HUE_CW);
    expect(readShadeHueDirection(shortest, 1)).toBe(SHADE_HUE_CCW);
    expect(readShadeHueDirection(shortest, 2)).toBe(SHADE_HUE_CCW);
    expect(readShadeHueDirection(shortest, 3)).toBe(SHADE_HUE_CW);

    const longest = createShadeHueDirectionMask(width * height);
    fillShadeHueDirectionMask(longest, buffer, width, height, paint, "hue", "longest");
    expect(readShadeHueDirection(longest, 0)).toBe(SHADE_HUE_CCW);
    expect(readShadeHueDirection(longest, 1)).toBe(SHADE_HUE_CW);
    expect(readShadeHueDirection(longest, 2)).toBe(SHADE_HUE_CW);
    expect(readShadeHueDirection(longest, 3)).toBe(SHADE_HUE_CCW);

    // Refilling resets every byte: clear bits shift with the new path/mode.
    fillShadeHueDirectionMask(longest, buffer, width, height, paint, "hue", "shortest");
    expect(readShadeHueDirection(longest, 0)).toBe(SHADE_HUE_CW);
    expect(readShadeHueDirection(longest, 1)).toBe(SHADE_HUE_CCW);
    expect(readShadeHueDirection(longest, 2)).toBe(SHADE_HUE_CCW);
    expect(readShadeHueDirection(longest, 3)).toBe(SHADE_HUE_CW);

    // Lighten/darken target OKHSL yellow 109.8° / blue 264.1° for every pixel.
    const darken = createShadeHueDirectionMask(width * height);
    fillShadeHueDirectionMask(darken, buffer, width, height, paint, "darken", "shortest");
    // red 29.2° -> 264.1° shortest CCW; green 142.5° -> 264.1° CW;
    // blue 264.1° equal hue takes CW; achromatic 0° -> 264.1° CCW.
    expect(readShadeHueDirection(darken, 0)).toBe(SHADE_HUE_CCW);
    expect(readShadeHueDirection(darken, 1)).toBe(SHADE_HUE_CW);
    expect(readShadeHueDirection(darken, 2)).toBe(SHADE_HUE_CW);
    expect(readShadeHueDirection(darken, 3)).toBe(SHADE_HUE_CCW);
  });

  it("shades with a precomputed direction and a cached paint OKHSL", () => {
    const red = { r: 255, g: 0, b: 0, a: 255 };
    const yellow = { r: 255, g: 255, b: 0, a: 255 };
    const paintOkhsl = shadePaintOkhsl(yellow);
    expect(paintOkhsl.hue).toBeCloseTo(109.77, 2);
    expect(paintOkhsl.saturation).toBeCloseTo(1, 4);
    const long = shadePixelColorWithDirection(red, yellow, "hue", 0.5, SHADE_HUE_CCW, paintOkhsl);
    expect(long.b).toBeGreaterThan(long.r);
    const short = shadePixelColorWithDirection(red, yellow, "hue", 0.5, SHADE_HUE_CW, paintOkhsl);
    expect(short.b).toBeLessThan(short.r);
    // Equivalent to the directed path with the same stored direction.
    expect(long).toEqual(
      shadePixelColorDirected(red, yellow, "hue", 0.5, "longest", SHADE_HUE_CCW).color,
    );
    // Gray first-step hue works with a zero-chroma stored direction instead
    // of snapping across the wheel due to the near-target tolerance. In
    // OKHSL the longest arc from hue 0° to yellow 109.8° goes CCW.
    const gray = { r: 128, g: 128, b: 128, a: 255 };
    const grayDir = chooseShadeHueDirection(0, SHADE_OKHSL_LIGHTEN_HUE, "longest");
    expect(grayDir).toBe(SHADE_HUE_CCW);
    const grayShaded = shadePixelColorWithDirection(gray, yellow, "hue", 0.2, grayDir, paintOkhsl);
    expect(grayShaded).toEqual({ r: 136, g: 122, b: 147, a: 255 });
    expect(grayShaded.b).toBeGreaterThan(grayShaded.g);
    expect(grayShaded.a).toBe(255);
  });

  it("chooses shortest/longest directions with a clockwise antipode tie", () => {
    expect(chooseShadeHueDirection(350, 10, "shortest")).toBe(SHADE_HUE_CW);
    expect(chooseShadeHueDirection(350, 10, "longest")).toBe(SHADE_HUE_CCW);
    expect(chooseShadeHueDirection(10, 350, "shortest")).toBe(SHADE_HUE_CCW);
    expect(chooseShadeHueDirection(10, 350, "longest")).toBe(SHADE_HUE_CW);
    expect(chooseShadeHueDirection(0, 180, "shortest")).toBe(SHADE_HUE_CW);
    expect(chooseShadeHueDirection(0, 180, "longest")).toBe(SHADE_HUE_CCW);
    expect(chooseShadeHueDirection(-10, 10, "shortest")).toBe(SHADE_HUE_CW);
  });

  it("steps hue along shortest/longest arcs and clamps at the target", () => {
    const short = stepShadeHue(350, 10, 0.5, "shortest");
    expect(short.direction).toBe(SHADE_HUE_CW);
    expect(short.hue).toBeCloseTo(0, 6);
    expect(short.delta).toBeCloseTo(10, 6);
    const long = stepShadeHue(350, 10, 0.5, "longest");
    expect(long.direction).toBe(SHADE_HUE_CCW);
    expect(long.hue).toBeCloseTo(180, 6);
    expect(long.delta).toBeCloseTo(-170, 6);
    const full = stepShadeHue(59, 60, 1, "shortest");
    expect(full.hue).toBe(60);
    expect(full.delta).toBeCloseTo(1, 6);
    const atTarget = stepShadeHue(60, 60, 0.5, "shortest");
    expect(atTarget.hue).toBe(60);
    expect(atTarget.delta).toBe(0);
    const zero = stepShadeHue(10, 50, 0, "longest");
    expect(zero.hue).toBe(10);
    expect(zero.delta).toBe(0);
  });

  it("keeps the stored direction across the antipode instead of flipping", () => {
    const first = stepShadeHue(0, 60, 0.3, "longest");
    expect(first.direction).toBe(SHADE_HUE_CCW);
    expect(first.hue).toBeCloseTo(270, 6);
    const second = stepShadeHue(first.hue, 60, 0.3, "longest", first.direction);
    expect(second.direction).toBe(SHADE_HUE_CCW);
    expect(second.hue).toBeCloseTo(207, 6);
    // Past the antipode a fresh longest choice would flip clockwise.
    expect(chooseShadeHueDirection(second.hue, 60, "longest")).toBe(SHADE_HUE_CW);
    const third = stepShadeHue(second.hue, 60, 0.3, "longest", second.direction);
    expect(third.direction).toBe(SHADE_HUE_CCW);
    expect(third.hue).toBeCloseTo(162.9, 6);
    // The stored orientation wins even if the path option is switched.
    const kept = stepShadeHue(second.hue, 60, 0.3, "shortest", SHADE_HUE_CCW);
    expect(kept.direction).toBe(SHADE_HUE_CCW);
    expect(kept.hue).toBeCloseTo(162.9, 6);
  });

  it("snaps quantized overshoot near the target instead of circling", () => {
    const snapped = stepShadeHue(60.2, 60, 0.5, "longest", SHADE_HUE_CW, 1);
    expect(snapped.hue).toBe(60);
    expect(snapped.delta).toBe(0);
  });

  it("directed shading rotates hue by chosen path and reports direction", () => {
    const red = { r: 255, g: 0, b: 0, a: 255 };
    const yellow = { r: 255, g: 255, b: 0, a: 255 };
    const short = shadePixelColorDirected(red, yellow, "hue", 0.5, "shortest");
    expect(short.direction).toBe(SHADE_HUE_CW);
    expect(short.color.a).toBe(255);
    expect(short.color.r).toBeGreaterThan(short.color.b);
    const long = shadePixelColorDirected(red, yellow, "hue", 0.5, "longest");
    expect(long.direction).toBe(SHADE_HUE_CCW);
    expect(long.color.b).toBeGreaterThan(long.color.r);
    const resumed = shadePixelColorDirected(long.color, yellow, "hue", 0.5, "shortest", long.direction);
    expect(resumed.direction).toBe(SHADE_HUE_CCW);
    expect(resumed.color.b).toBeGreaterThan(resumed.color.r);
    const zero = shadePixelColorDirected(red, yellow, "hue", 0, "longest");
    expect(zero.color).toEqual(red);
    expect(zero.direction).toBe(SHADE_HUE_UNSET);
  });

  it("fast OKHSL table/cache path matches canonical OKHSL conversions", () => {
    warmShadeOkhslTables();
    const samples: Array<[number, number, number]> = [
      [0, 0, 0],
      [255, 255, 255],
      [255, 0, 0],
      [0, 255, 0],
      [0, 0, 255],
      [255, 255, 0],
      [0, 255, 255],
      [128, 64, 32],
      [182, 120, 97],
      [0, 34, 187],
      [17, 200, 149],
      [1, 2, 3],
      [254, 253, 251],
    ];
    for (const [r, g, b] of samples) {
      const canonical = linearSrgbToOkhsl(
        srgbByteToLinear(r),
        srgbByteToLinear(g),
        srgbByteToLinear(b),
      );
      readOkhslFast(r, g, b);
      expect(shadeOkhsl[0]).toBeCloseTo(canonical.h, 2);
      expect(shadeOkhsl[1]).toBeCloseTo(canonical.s, 3);
      expect(shadeOkhsl[2]).toBeCloseTo(canonical.l, 4);
      // Second read is the memoized path and must be identical.
      const h = shadeOkhsl[0]!;
      const sat = shadeOkhsl[1]!;
      const light = shadeOkhsl[2]!;
      readOkhslFast(r, g, b);
      expect(shadeOkhsl[0]).toBe(h);
      expect(shadeOkhsl[1]).toBe(sat);
      expect(shadeOkhsl[2]).toBe(light);

      const hueFast = readOkhslHueFast(r, g, b);
      if (r === g && g === b) {
        expect(hueFast).toBe(-1);
      } else {
        expect(hueFast).toBeCloseTo(canonical.h, 2);
      }

      const expected = okhslToLinearSrgb(canonical.h, canonical.s, canonical.l);
      const packed = writeOkhslFastPacked(canonical.h, canonical.s, canonical.l);
      const fastR = (packed >> 16) & 255;
      const fastG = (packed >> 8) & 255;
      const fastB = packed & 255;
      expect(Math.abs(fastR - linearToSrgbByte(expected.r))).toBeLessThanOrEqual(1);
      expect(Math.abs(fastG - linearToSrgbByte(expected.g))).toBeLessThanOrEqual(1);
      expect(Math.abs(fastB - linearToSrgbByte(expected.b))).toBeLessThanOrEqual(1);
    }
    expect(writeOkhslFastPacked(109.8, 1, 1)).toBe(0xffffff);
    expect(writeOkhslFastPacked(264.1, 1, 0)).toBe(0);
  });

  it("result cache returns the same colors across mode, paint, strength and direction changes", () => {
    const pixel = { r: 182, g: 120, b: 97, a: 255 };
    const red = { r: 255, g: 0, b: 0, a: 255 };
    const blue = { r: 0, g: 0, b: 255, a: 255 };
    const redOk = shadePaintOkhsl(red);
    const blueOk = shadePaintOkhsl(blue);
    const cases: Array<[string, typeof red, GnumarusShadeMode, number, 1 | 2, typeof redOk | undefined, string]> = [
      ["lighten cw", red, "lighten", 0.2, SHADE_HUE_CW, undefined, "shortest"],
      ["lighten ccw", red, "lighten", 0.2, SHADE_HUE_CCW, undefined, "shortest"],
      ["darken cw", red, "darken", 0.35, SHADE_HUE_CW, undefined, "shortest"],
      ["hue red", red, "hue", 0.3, SHADE_HUE_CW, redOk, "shortest"],
      ["hue blue", blue, "hue", 0.3, SHADE_HUE_CCW, blueOk, "shortest"],
      ["hue blue again", blue, "hue", 0.6, SHADE_HUE_CCW, blueOk, "shortest"],
      ["lighten again", red, "lighten", 0.05, SHADE_HUE_CCW, undefined, "shortest"],
    ];
    for (const [label, paint, mode, amount, direction, paintOk, path] of cases) {
      const packed = shadeRgbWithDirection(
        pixel.r,
        pixel.g,
        pixel.b,
        paint,
        mode,
        amount,
        direction,
        paintOk,
      );
      const expected = shadePixelColorDirected(
        pixel,
        paint,
        mode,
        amount,
        path as "shortest",
        direction,
      ).color;
      expect(
        { r: (packed >> 16) & 255, g: (packed >> 8) & 255, b: packed & 255 },
        label,
      ).toEqual({ r: expected.r, g: expected.g, b: expected.b });
      // Immediate repeat must hit the result cache and agree.
      expect(
        shadeRgbWithDirection(pixel.r, pixel.g, pixel.b, paint, mode, amount, direction, paintOk),
        label,
      ).toBe(packed);
    }
    // Zero amount returns the untouched RGB.
    expect(shadeRgbWithDirection(pixel.r, pixel.g, pixel.b, red, "lighten", 0, SHADE_HUE_CW)).toBe(
      (pixel.r << 16) | (pixel.g << 8) | pixel.b,
    );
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

  it("recolors only within byte tolerance, keeping luminosity", () => {
    const nearBlue = { r: 20, g: 20, b: 230, a: 255 };
    const red = { r: 255, g: 0, b: 0, a: 255 };
    const far = { r: 0, g: 255, b: 0, a: 255 };
    const repainted = recolorTowardPaint(nearBlue, red, 255);
    expect(repainted).not.toBeNull();
    expect(repainted?.r ?? 0).toBeGreaterThan(repainted?.b ?? 0);
    expect(recolorTowardPaint(far, red, 51)).toBeNull();
    // Tolerance is an exact per-channel byte limit: a 20-byte red difference
    // rejects at 19 and accepts at 20.
    const paint = { r: 100, g: 150, b: 200, a: 255 };
    const pixel = { r: 120, g: 150, b: 200, a: 255 };
    expect(recolorTowardPaint(pixel, paint, 19, "hsl")).toBeNull();
    expect(recolorTowardPaint(pixel, paint, 20, "hsl")).not.toBeNull();
  });

  it("supports HSL and OKHSL recolor models with scalar packed output", () => {
    const darkBlue = { r: 0, g: 0, b: 128, a: 255 };
    const red = { r: 255, g: 0, b: 0, a: 255 };
    // HSL keeps HSL lightness => dark red; OKHSL keeps OKHSL lightness.
    expect(recolorTowardPaint(darkBlue, red, 255, "hsl")).toEqual({ r: 128, g: 0, b: 0, a: 255 });
    expect(recolorTowardPaint(darkBlue, red, 255, "okhsl")).toEqual({ r: 80, g: 0, b: 0, a: 255 });
    // Packed scalar path matches the object wrapper and blends by factor.
    const params = createRecolorParams(red, 255, "hsl");
    expect(recolorPixelPacked(0, 0, 128, params, 1)).toBe(0x800000);
    expect(recolorPixelPacked(0, 0, 128, params, 0.5)).toBe(
      (64 << 16) | 0 | 64,
    );
    expect(recolorPixelPacked(0, 255, 0, createRecolorParams(red, 20, "hsl"), 1)).toBe(-1);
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
