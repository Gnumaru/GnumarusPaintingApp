import { describe, expect, it } from "vitest";
import { parseHexColor } from "../src/canvas/GnumarusPixelBuffer";
import {
  ardToRgb01,
  blackSwitchModelValues,
  cielchToLinearSrgb,
  clampRgb01,
  colorHarmonyColors,
  GNUMARUS_COLOR_HARMONY_IDS,
  isColorHarmonyId,
  cielabToLinearSrgb,
  cmykToRgb01,
  defaultHslPalette,
  formatAxisValue,
  grayscaleCielab,
  grayscaleLinear709,
  grayscaleLuma601,
  grayscalePixel,
  getColorModelDef,
  hslRectangleHueLight,
  hslToRgb01,
  hslToRgbBytes,
  hsvToRgb01,
  hsvDiscHueSat,
  hsvRectangleHueSat,
  hsvSquareSv,
  hsvToRgbBytes,
  hsvHueToRybWheelAngle,
  hwbToRgb01,
  hsvWheelHue,
  imagePixelsToPaletteEntries,
  isColorModelId,
  linearSrgbToCielab,
  linearSrgbToCielch,
  linearSrgbToOklab,
  linearSrgbToOklch,
  linearSrgbToOkhsl,
  linearSrgbToOkhsv,
  modelAlphaFromValues,
  modelAxesToRgb01,
  modelAxesToRgbBytes,
  modelAxisGradientCss,
  normalizeModelValues,
  okhslToLinearSrgb,
  okhsvToLinearSrgb,
  oklabToLinearSrgb,
  oklchToLinearSrgb,
  parseAxisInput,
  parseHexToRgbaBytes,
  reducePaletteMedianCut,
  rgb01ToArd,
  rgb01ToCmyk,
  rgb01ToHsl,
  rgb01ToHsv,
  rgb01ToHwb,
  rgb01ToModelAxes,
  rgb01ToRgbaBytes,
  rgbBytesToHsl,
  rgbBytesToHsv,
  rgbBytesToModelAxes,
  rgbBytesToRgb01,
  rgbToYpbpr,
  rgbaBytesToHex,
  rybDiscHueSat,
  rybWheelToHsvHue,
  ypbprToRgb,
  sortPaletteEntries,
  srgbByteToLinear,
  svToTrianglePoint,
  svTriangleInCircle,
  trianglePointToSv,
} from "../src/color/GnumarusColorModels";

function expectBytesClose(actual: { r: number; g: number; b: number }, expected: { r: number; g: number; b: number }, tolerance = 2): void {
  expect(Math.abs(actual.r - expected.r)).toBeLessThanOrEqual(tolerance);
  expect(Math.abs(actual.g - expected.g)).toBeLessThanOrEqual(tolerance);
  expect(Math.abs(actual.b - expected.b)).toBeLessThanOrEqual(tolerance);
}

describe("GnumarusColorModels hex", () => {
  it("parses 8-digit hex with alpha", () => {
    expect(parseHexColor("#ff000080")).toEqual({ r: 255, g: 0, b: 0, a: 128 });
    expect(parseHexColor("#00FF00FF")).toEqual({ r: 0, g: 255, b: 0, a: 255 });
    expect(parseHexColor("#ff0000")).toEqual({ r: 255, g: 0, b: 0, a: 255 });
    expect(parseHexColor("#gggggg")).toBeNull();
  });

  it("round-trips rgba hex", () => {
    expect(parseHexToRgbaBytes("#ff0000")).toEqual({ r: 255, g: 0, b: 0, a: 255 });
    expect(parseHexToRgbaBytes("#f00")).toEqual({ r: 255, g: 0, b: 0, a: 255 });
    expect(parseHexToRgbaBytes("#ff000080")).toEqual({ r: 255, g: 0, b: 0, a: 128 });
    expect(parseHexToRgbaBytes("red")).toBeNull();
    expect(rgbaBytesToHex({ r: 255, g: 0, b: 0, a: 255 })).toBe("#ff0000");
    expect(rgbaBytesToHex({ r: 255, g: 0, b: 0, a: 128 })).toBe("#ff000080");
  });
});

describe("GnumarusColorModels axes", () => {
  it("exposes all thirteen models with axes", () => {
    expect(isColorModelId("rgb")).toBe(true);
    expect(isColorModelId("ard")).toBe(true);
    expect(isColorModelId("lab")).toBe(true);
    expect(isColorModelId("lch")).toBe(true);
    expect(isColorModelId("oklab")).toBe(true);
    expect(isColorModelId("oklch")).toBe(true);
    expect(isColorModelId("ypbpr")).toBe(true);
    expect(isColorModelId("hwb")).toBe(true);
    expect(isColorModelId("xyz")).toBe(false);
    expect(getColorModelDef("hsv").axes.map((axis) => axis.key)).toEqual(["h", "s", "v", "a"]);
    expect(getColorModelDef("rgb").axes).toHaveLength(4);
    expect(getColorModelDef("lab").axes.map((axis) => axis.key)).toEqual(["l", "a", "b", "alpha"]);
    expect(getColorModelDef("lab").axes[0]).toMatchObject({ label: "L*", min: 0, max: 100 });
    expect(getColorModelDef("lab").axes[1]).toMatchObject({ label: "a*", min: -128, max: 128 });
    expect(getColorModelDef("lab").axes[2]).toMatchObject({ label: "b*", min: -128, max: 128 });
    expect(getColorModelDef("lch").axes.map((axis) => axis.key)).toEqual(["l", "c", "h", "alpha"]);
    expect(getColorModelDef("lch").axes[0]).toMatchObject({ label: "L*", min: 0, max: 100 });
    expect(getColorModelDef("lch").axes[1]).toMatchObject({ label: "C*", min: 0, max: 181 });
    expect(getColorModelDef("lch").axes[2]).toMatchObject({ label: "H°", min: 0, max: 360, unit: "degrees" });
    expect(getColorModelDef("oklab").axes.map((axis) => axis.key)).toEqual(["l", "a", "b", "alpha"]);
    expect(getColorModelDef("oklab").axes[0]).toMatchObject({ label: "L", min: 0, max: 1, decimals: 3 });
    expect(getColorModelDef("oklab").axes[1]).toMatchObject({ label: "a", min: -0.4, max: 0.4, decimals: 3 });
    expect(getColorModelDef("oklab").axes[2]).toMatchObject({ label: "b", min: -0.4, max: 0.4, decimals: 3 });
    expect(getColorModelDef("oklch").axes.map((axis) => axis.key)).toEqual(["l", "c", "h", "alpha"]);
    expect(getColorModelDef("oklch").axes[0]).toMatchObject({ label: "L", min: 0, max: 1, decimals: 3 });
    expect(getColorModelDef("oklch").axes[1]).toMatchObject({ label: "C", min: 0, max: 0.566, decimals: 3 });
    expect(getColorModelDef("oklch").axes[2]).toMatchObject({ label: "H°", min: 0, max: 360, unit: "degrees" });
    expect(getColorModelDef("ypbpr").axes.map((axis) => axis.key)).toEqual(["y", "pb", "pr", "alpha"]);
    expect(getColorModelDef("ypbpr").axes[0]).toMatchObject({ label: "Y", min: 0, max: 1, decimals: 3 });
    expect(getColorModelDef("ypbpr").axes[1]).toMatchObject({ label: "Pb", min: -0.5, max: 0.5, decimals: 3 });
    expect(getColorModelDef("ypbpr").axes[2]).toMatchObject({ label: "Pr", min: -0.5, max: 0.5, decimals: 3 });
    expect(getColorModelDef("hwb").axes.map((axis) => axis.key)).toEqual(["h", "w", "b", "a"]);
    expect(getColorModelDef("hwb").axes[0]).toMatchObject({ label: "Hue", min: 0, max: 360, unit: "degrees" });
    expect(getColorModelDef("hwb").axes[1]).toMatchObject({ label: "Whiteness", min: 0, max: 100, decimals: 1, unit: "percent" });
    expect(getColorModelDef("hwb").axes[2]).toMatchObject({ label: "Blackness", min: 0, max: 100, decimals: 1, unit: "percent" });
    expect(getColorModelDef("hwb").axes[3]).toMatchObject({ label: "Alpha", min: 0, max: 255, unit: "byte" });
    for (const def of [getColorModelDef("cmyk"), getColorModelDef("hsv"), getColorModelDef("hsl"), getColorModelDef("okhsl"), getColorModelDef("okhsv"), getColorModelDef("ard"), getColorModelDef("lab"), getColorModelDef("lch"), getColorModelDef("oklab"), getColorModelDef("oklch"), getColorModelDef("ypbpr"), getColorModelDef("hwb")]) {
      expect(def.axes.length).toBeGreaterThanOrEqual(3);
    }
  });

  it("parses axis inputs with clamping", () => {
    const percent = getColorModelDef("hsv").axes[1]!;
    expect(parseAxisInput("62.54", percent)).toBeCloseTo(62.5, 5);
    expect(parseAxisInput("150", percent)).toBe(100);
    expect(parseAxisInput("abc", percent)).toBeNull();
    const hue = getColorModelDef("hsv").axes[0]!;
    expect(parseAxisInput("370", hue)).toBeCloseTo(10, 5);
    const byte = getColorModelDef("rgb").axes[0]!;
    expect(parseAxisInput("300", byte)).toBe(255);
    expect(parseAxisInput("12.7", byte)).toBe(13);
    const labA = getColorModelDef("lab").axes[1]!;
    expect(parseAxisInput("-12.34", labA)).toBeCloseTo(-12.3, 5);
    expect(parseAxisInput("-999", labA)).toBe(-128);
    expect(formatAxisValue(-0.00001, labA)).toBe("0.0");
    const lchC = getColorModelDef("lch").axes[1]!;
    expect(parseAxisInput("104.55", lchC)).toBeCloseTo(104.6, 5);
    expect(parseAxisInput("999", lchC)).toBe(181);
    const lchH = getColorModelDef("lch").axes[2]!;
    expect(parseAxisInput("370", lchH)).toBeCloseTo(10, 5);
    expect(parseAxisInput("-10", lchH)).toBeCloseTo(350, 5);
    const oklabA = getColorModelDef("oklab").axes[1]!;
    expect(parseAxisInput("0.12345", oklabA)).toBeCloseTo(0.123, 5);
    expect(parseAxisInput("0.999", oklabA)).toBe(0.4);
    expect(formatAxisValue(-0.00001, oklabA)).toBe("0.000");
    const oklchC = getColorModelDef("oklch").axes[1]!;
    expect(parseAxisInput("0.12345", oklchC)).toBeCloseTo(0.123, 5);
    expect(parseAxisInput("9", oklchC)).toBe(0.566);
    const oklchH = getColorModelDef("oklch").axes[2]!;
    expect(parseAxisInput("370", oklchH)).toBeCloseTo(10, 5);
    expect(parseAxisInput("-10", oklchH)).toBeCloseTo(350, 5);
    const ypbprPb = getColorModelDef("ypbpr").axes[1]!;
    expect(parseAxisInput("-0.12345", ypbprPb)).toBeCloseTo(-0.123, 5);
    expect(parseAxisInput("9", ypbprPb)).toBe(0.5);
    expect(formatAxisValue(-0.00001, ypbprPb)).toBe("0.000");
    const hwbW = getColorModelDef("hwb").axes[1]!;
    expect(parseAxisInput("62.54", hwbW)).toBeCloseTo(62.5, 5);
    expect(parseAxisInput("150", hwbW)).toBe(100);
    const hwbH = getColorModelDef("hwb").axes[0]!;
    expect(parseAxisInput("370", hwbH)).toBeCloseTo(10, 5);
  });
});

describe("GnumarusColorModels rgb/cmyk/hsv/hsl", () => {
  it("converts primaries in hsv and hsl", () => {
    expect(rgb01ToHsv(1, 0, 0)).toMatchObject({ h: 0, s: 1, v: 1 });
    expect(rgb01ToHsl(1, 0, 0)).toMatchObject({ h: 0, s: 1, l: 0.5 });
    expect(hsvToRgb01(120, 1, 1)).toMatchObject({ r: 0, g: 1, b: 0 });
    expect(hslToRgb01(240, 1, 0.5)).toMatchObject({ r: 0, g: 0, b: 1 });
  });

  it("converts cmyk anchors", () => {
    expect(rgb01ToCmyk(1, 0, 0)).toMatchObject({ c: 0, m: 1, y: 1, k: 0 });
    expect(rgb01ToCmyk(0, 0, 0)).toMatchObject({ k: 1 });
    expect(cmykToRgb01(0, 1, 1, 0)).toMatchObject({ r: 1, g: 0, b: 0 });
  });

  it("round-trips rgb through hsv/hsl/cmyk", () => {
    const samples: Array<[number, number, number]> = [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
      [1, 1, 0],
      [0.25, 0.5, 0.75],
      [0.2, 0.2, 0.2],
    ];
    for (const [r, g, b] of samples) {
      const hsv = rgb01ToHsv(r, g, b);
      expectBytesClose(hsvToRgb01(hsv.h, hsv.s, hsv.v), { r, g, b }, 0.01);
      const hsl = rgb01ToHsl(r, g, b);
      expectBytesClose(hslToRgb01(hsl.h, hsl.s, hsl.l), { r, g, b }, 0.01);
      const cmyk = rgb01ToCmyk(r, g, b);
      expectBytesClose(cmykToRgb01(cmyk.c, cmyk.m, cmyk.y, cmyk.k), { r, g, b }, 0.01);
    }
  });
});

describe("GnumarusColorModels hsl bytes/rectangle", () => {
  it("converts HSL bytes and round-trips anchors", () => {
    expect(hslToRgbBytes(0, 1, 0.5)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
    expect(hslToRgbBytes(120, 1, 0.5)).toEqual({ r: 0, g: 255, b: 0, a: 255 });
    expect(hslToRgbBytes(240, 1, 0.5)).toEqual({ r: 0, g: 0, b: 255, a: 255 });
    expect(hslToRgbBytes(0, 0, 1)).toEqual({ r: 255, g: 255, b: 255, a: 255 });
    expect(hslToRgbBytes(0, 0, 0)).toEqual({ r: 0, g: 0, b: 0, a: 255 });
    expect(rgbBytesToHsl({ r: 255, g: 0, b: 0, a: 128 })).toMatchObject({ h: 0, s: 1, l: 0.5 });
    const gray = rgbBytesToHsl({ r: 128, g: 128, b: 128, a: 255 });
    expect(gray.s).toBe(0);
    expect(gray.l).toBeCloseTo(0.502, 3);
  });

  it("maps HSL rectangle coordinates to hue and lightness", () => {
    expect(hslRectangleHueLight(0, 0)).toEqual({ h: 0, l: 1 });
    expect(hslRectangleHueLight(0.5, 0.5)).toEqual({ h: 180, l: 0.5 });
    expect(hslRectangleHueLight(1, 0)).toEqual({ h: 359.9, l: 1 });
    expect(hslRectangleHueLight(0, 1)).toEqual({ h: 0, l: 0 });
    expect(hslRectangleHueLight(1, 1)).toEqual({ h: 359.9, l: 0 });
    expect(hslRectangleHueLight(-1, -1)).toEqual({ h: 0, l: 1 });
    expect(hslRectangleHueLight(2, 2)).toEqual({ h: 359.9, l: 0 });
    expect(hslRectangleHueLight(0.25, 0.25)).toEqual({ h: 90, l: 0.75 });
    expect(hslRectangleHueLight(Number.NaN, 0.5)).toEqual({ h: 0, l: 1 });
    expect(hslRectangleHueLight(0.5, Number.POSITIVE_INFINITY)).toEqual({ h: 0, l: 1 });
  });
});

describe("GnumarusColorModels okhsl/okhsv", () => {
  it("maps black and white correctly", () => {
    expect(linearSrgbToOkhsl(0, 0, 0)).toMatchObject({ h: 0, s: 0, l: 0 });
    const whiteHsl = linearSrgbToOkhsl(1, 1, 1);
    expect(whiteHsl.s).toBe(0);
    expect(whiteHsl.l).toBeCloseTo(1, 5);
    expect(linearSrgbToOkhsv(0, 0, 0)).toMatchObject({ h: 0, s: 0, v: 0 });
    const whiteHsv = linearSrgbToOkhsv(1, 1, 1);
    expect(whiteHsv.s).toBe(0);
    expect(whiteHsv.v).toBeCloseTo(1, 5);
    expect(okhslToLinearSrgb(0, 0, 0)).toMatchObject({ r: 0, g: 0, b: 0 });
    expect(okhslToLinearSrgb(0, 0, 1)).toMatchObject({ r: 1, g: 1, b: 1 });
    expect(okhsvToLinearSrgb(0, 0, 0)).toMatchObject({ r: 0, g: 0, b: 0 });
    expect(okhsvToLinearSrgb(0, 0, 1)).toMatchObject({ r: 1, g: 1, b: 1 });
  });

  it("matches the red anchor in oklab-derived hue", () => {
    const red = linearSrgbToOkhsl(1, 0, 0);
    expect(red.h).toBeGreaterThan(20);
    expect(red.h).toBeLessThan(40);
    expect(red.s).toBeGreaterThan(0.5);
    const back = okhslToLinearSrgb(red.h, red.s, red.l);
    expect(back.r).toBeCloseTo(1, 2);
    expect(back.g).toBeCloseTo(0, 2);
    expect(back.b).toBeCloseTo(0, 2);
  });

  it("round-trips srgb bytes through okhsl and okhsv", () => {
    const bytes: Array<[number, number, number]> = [
      [255, 0, 0],
      [0, 255, 0],
      [0, 0, 255],
      [255, 255, 0],
      [0, 255, 255],
      [255, 0, 255],
      [128, 64, 32],
      [18, 52, 86],
      [200, 200, 200],
    ];
    for (const [r, g, b] of bytes) {
      const lin = { r: srgbByteToLinear(r), g: srgbByteToLinear(g), b: srgbByteToLinear(b) };
      const hsl = linearSrgbToOkhsl(lin.r, lin.g, lin.b);
      const backHsl = okhslToLinearSrgb(hsl.h, hsl.s, hsl.l);
      expect(backHsl.r).toBeCloseTo(lin.r, 2);
      expect(backHsl.g).toBeCloseTo(lin.g, 2);
      expect(backHsl.b).toBeCloseTo(lin.b, 2);
      const hsv = linearSrgbToOkhsv(lin.r, lin.g, lin.b);
      const backHsv = okhsvToLinearSrgb(hsv.h, hsv.s, hsv.v);
      expect(backHsv.r).toBeCloseTo(lin.r, 2);
      expect(backHsv.g).toBeCloseTo(lin.g, 2);
      expect(backHsv.b).toBeCloseTo(lin.b, 2);
      const axes = rgbBytesToModelAxes({ r, g, b, a: 255 }, "okhsl");
      const round = modelAxesToRgbBytes("okhsl", axes);
      expectBytesClose(round, { r, g, b }, 1);
      const axesV = rgbBytesToModelAxes({ r, g, b, a: 255 }, "okhsv");
      const roundV = modelAxesToRgbBytes("okhsv", axesV);
      expectBytesClose(roundV, { r, g, b }, 1);
    }
  });
});

describe("GnumarusColorModels lab", () => {
  it("maps black and white to CIELab anchors", () => {
    expect(linearSrgbToCielab(0, 0, 0)).toEqual({ l: 0, a: 0, b: 0 });
    const white = linearSrgbToCielab(1, 1, 1);
    expect(white.l).toBeCloseTo(100, 5);
    expect(white.a).toBeCloseTo(0, 3);
    expect(white.b).toBeCloseTo(0, 3);
    expect(cielabToLinearSrgb(0, 0, 0)).toMatchObject({ r: 0, g: 0, b: 0 });
    const back = cielabToLinearSrgb(100, 0, 0);
    expect(back.r).toBeCloseTo(1, 4);
    expect(back.g).toBeCloseTo(1, 4);
    expect(back.b).toBeCloseTo(1, 4);
  });

  it("matches sRGB primaries under D65", () => {
    const red = linearSrgbToCielab(1, 0, 0);
    expect(red.l).toBeCloseTo(53.24, 1);
    expect(red.a).toBeCloseTo(80.09, 1);
    expect(red.b).toBeCloseTo(67.2, 1);
    const green = linearSrgbToCielab(0, 1, 0);
    expect(green.l).toBeCloseTo(87.73, 1);
    expect(green.a).toBeCloseTo(-86.18, 1);
    expect(green.b).toBeCloseTo(83.18, 1);
    const blue = linearSrgbToCielab(0, 0, 1);
    expect(blue.l).toBeCloseTo(32.3, 1);
    expect(blue.a).toBeCloseTo(79.19, 1);
    expect(blue.b).toBeCloseTo(-107.86, 1);
  });

  it("round-trips srgb bytes through lab axes", () => {
    const bytes: Array<[number, number, number]> = [
      [255, 0, 0],
      [0, 255, 0],
      [0, 0, 255],
      [255, 255, 0],
      [0, 255, 255],
      [255, 0, 255],
      [255, 255, 255],
      [0, 0, 0],
      [128, 128, 128],
      [128, 64, 32],
      [18, 52, 86],
    ];
    for (const [r, g, b] of bytes) {
      const lin = { r: srgbByteToLinear(r), g: srgbByteToLinear(g), b: srgbByteToLinear(b) };
      const lab = linearSrgbToCielab(lin.r, lin.g, lin.b);
      const back = cielabToLinearSrgb(lab.l, lab.a, lab.b);
      expect(back.r).toBeCloseTo(lin.r, 3);
      expect(back.g).toBeCloseTo(lin.g, 3);
      expect(back.b).toBeCloseTo(lin.b, 3);
      const axes = rgbBytesToModelAxes({ r, g, b, a: 255 }, "lab");
      expect(axes).toHaveLength(4);
      const round = modelAxesToRgbBytes("lab", axes);
      expectBytesClose(round, { r, g, b }, 1);
    }
  });

  it("builds lab gradients", () => {
    const css = modelAxisGradientCss("lab", 0, [50, 0, 0, 255]);
    expect(css.startsWith("linear-gradient(to right, ")).toBe(true);
    expect(css).toContain("rgb(");
    const alpha = modelAxisGradientCss("lab", 3, [53.24, 80.09, 67.2, 255]);
    expect(alpha).toContain("rgba(255, 0, 0, 0) 0%");
    expect(alpha).toContain("rgba(255, 0, 0, 1) 100%");
  });
});

describe("GnumarusColorModels oklab", () => {
  it("maps black and white to Oklab anchors", () => {
    expect(linearSrgbToOklab(0, 0, 0)).toEqual({ l: 0, a: 0, b: 0 });
    const white = linearSrgbToOklab(1, 1, 1);
    expect(white.l).toBeCloseTo(1, 4);
    expect(white.a).toBeCloseTo(0, 3);
    expect(white.b).toBeCloseTo(0, 3);
    expect(oklabToLinearSrgb({ l: 0, a: 0, b: 0 })).toMatchObject({ r: 0, g: 0, b: 0 });
    const back = oklabToLinearSrgb({ l: 1, a: 0, b: 0 });
    expect(back.r).toBeCloseTo(1, 4);
    expect(back.g).toBeCloseTo(1, 4);
    expect(back.b).toBeCloseTo(1, 4);
  });

  it("matches sRGB primaries in Oklab", () => {
    const red = linearSrgbToOklab(1, 0, 0);
    expect(red.l).toBeCloseTo(0.627955, 4);
    expect(red.a).toBeCloseTo(0.224863, 4);
    expect(red.b).toBeCloseTo(0.125846, 4);
    const green = linearSrgbToOklab(0, 1, 0);
    expect(green.l).toBeCloseTo(0.86644, 4);
    expect(green.a).toBeCloseTo(-0.233888, 4);
    expect(green.b).toBeCloseTo(0.179498, 4);
    const blue = linearSrgbToOklab(0, 0, 1);
    expect(blue.l).toBeCloseTo(0.452014, 4);
    expect(blue.a).toBeCloseTo(-0.032457, 4);
    expect(blue.b).toBeCloseTo(-0.311528, 4);
    expect(rgbBytesToModelAxes({ r: 255, g: 0, b: 0, a: 255 }, "oklab")).toEqual([
      expect.closeTo(0.627955, 4),
      expect.closeTo(0.224863, 4),
      expect.closeTo(0.125846, 4),
      255,
    ]);
  });

  it("round-trips srgb bytes through oklab axes", () => {
    const bytes: Array<[number, number, number]> = [
      [255, 0, 0],
      [0, 255, 0],
      [0, 0, 255],
      [255, 255, 0],
      [0, 255, 255],
      [255, 0, 255],
      [255, 255, 255],
      [0, 0, 0],
      [128, 128, 128],
      [128, 64, 32],
      [18, 52, 86],
    ];
    for (const [r, g, b] of bytes) {
      const lin = { r: srgbByteToLinear(r), g: srgbByteToLinear(g), b: srgbByteToLinear(b) };
      const oklab = linearSrgbToOklab(lin.r, lin.g, lin.b);
      const back = oklabToLinearSrgb(oklab);
      expect(back.r).toBeCloseTo(lin.r, 3);
      expect(back.g).toBeCloseTo(lin.g, 3);
      expect(back.b).toBeCloseTo(lin.b, 3);
      const axes = rgbBytesToModelAxes({ r, g, b, a: 255 }, "oklab");
      expect(axes).toHaveLength(4);
      const round = modelAxesToRgbBytes("oklab", axes);
      expectBytesClose(round, { r, g, b }, 1);
    }
  });

  it("clamps oklab display axes and handles out-of-gamut input", () => {
    expect(rgbBytesToModelAxes({ r: 255, g: 0, b: 0, a: 128 }, "oklab")[3]).toBe(128);
    const clamped = modelAxesToRgbBytes("oklab", [1, 999, 999, 255]);
    expect(clamped).toEqual(modelAxesToRgbBytes("oklab", [1, 0.4, 0.4, 255]));
    expect(clamped.r).toBeGreaterThanOrEqual(0);
    expect(clamped.r).toBeLessThanOrEqual(255);
    expect(clamped.g).toBeGreaterThanOrEqual(0);
    expect(clamped.g).toBeLessThanOrEqual(255);
    expect(clamped.b).toBeGreaterThanOrEqual(0);
    expect(clamped.b).toBeLessThanOrEqual(255);
  });

  it("builds oklab gradients", () => {
    const css = modelAxisGradientCss("oklab", 0, [0.6, 0.1, 0.05, 255]);
    expect(css.startsWith("linear-gradient(to right, ")).toBe(true);
    expect(css).toContain("rgb(");
    const alpha = modelAxisGradientCss("oklab", 3, [0.628, 0.225, 0.126, 255]);
    expect(alpha).toContain("rgba(255, 0, 0, 0) 0%");
    expect(alpha).toContain("rgba(255, 0, 0, 1) 100%");
  });
});

describe("GnumarusColorModels hwb", () => {
  it("maps black, white, grays and primaries like CSS hwb()", () => {
    expect(rgb01ToHwb(0, 0, 0)).toEqual({ h: 0, w: 0, b: 1 });
    expect(rgb01ToHwb(1, 1, 1)).toEqual({ h: 0, w: 1, b: 0 });
    expect(rgb01ToHwb(0.5, 0.5, 0.5)).toEqual({ h: 0, w: 0.5, b: 0.5 });
    expect(rgb01ToHwb(1, 0, 0)).toEqual({ h: 0, w: 0, b: 0 });
    expect(rgb01ToHwb(0, 1, 0)).toEqual({ h: 120, w: 0, b: 0 });
    expect(rgb01ToHwb(0, 0, 1)).toEqual({ h: 240, w: 0, b: 0 });
    expect(rgb01ToHwb(1, 1, 0)).toEqual({ h: 60, w: 0, b: 0 });
    expect(rgb01ToHwb(0, 1, 1)).toEqual({ h: 180, w: 0, b: 0 });
    expect(rgb01ToHwb(1, 0, 1)).toEqual({ h: 300, w: 0, b: 0 });
    const custom = rgb01ToHwb(200 / 255, 100 / 255, 50 / 255);
    expect(custom.h).toBeCloseTo(20, 6);
    expect(custom.w).toBeCloseTo(50 / 255, 6);
    expect(custom.b).toBeCloseTo(1 - 200 / 255, 6);
    expect(rgbBytesToModelAxes({ r: 255, g: 0, b: 0, a: 255 }, "hwb")).toEqual([0, 0, 0, 255]);
    expect(rgbBytesToModelAxes({ r: 200, g: 100, b: 50, a: 255 }, "hwb")).toEqual([
      expect.closeTo(20, 4),
      expect.closeTo((50 / 255) * 100, 3),
      expect.closeTo((1 - 200 / 255) * 100, 3),
      255,
    ]);
  });

  it("converts back and normalizes whiteness + blackness over 100% to gray", () => {
    expect(hwbToRgb01(0, 0, 0)).toEqual({ r: 1, g: 0, b: 0 });
    const midGreen = hwbToRgb01(120, 0.25, 0.25);
    expect(midGreen.r).toBeCloseTo(0.25, 9);
    expect(midGreen.g).toBeCloseTo(0.75, 9);
    expect(midGreen.b).toBeCloseTo(0.25, 9);
    const half = hwbToRgb01(0, 0.5, 0.5);
    expect(half.r).toBeCloseTo(0.5, 9);
    expect(half.g).toBeCloseTo(0.5, 9);
    expect(half.b).toBeCloseTo(0.5, 9);
    const over = hwbToRgb01(120, 0.8, 0.4);
    expect(over.r).toBeCloseTo(2 / 3, 9);
    expect(over.g).toBeCloseTo(2 / 3, 9);
    expect(over.b).toBeCloseTo(2 / 3, 9);
    expect(modelAxesToRgbBytes("hwb", [0, 100, 100, 255])).toEqual({ r: 128, g: 128, b: 128 });
    expect(modelAxesToRgbBytes("hwb", [120, 80, 40, 255])).toEqual({ r: 170, g: 170, b: 170 });
  });

  it("round-trips srgb bytes through hwb axes", () => {
    const bytes: Array<[number, number, number]> = [
      [255, 0, 0],
      [0, 255, 0],
      [0, 0, 255],
      [255, 255, 0],
      [0, 255, 255],
      [255, 0, 255],
      [255, 255, 255],
      [0, 0, 0],
      [128, 128, 128],
      [128, 64, 32],
      [18, 52, 86],
    ];
    for (const [r, g, b] of bytes) {
      const hwb = rgb01ToHwb(r / 255, g / 255, b / 255);
      const back = hwbToRgb01(hwb.h, hwb.w, hwb.b);
      expect(back.r * 255).toBeCloseTo(r, 6);
      expect(back.g * 255).toBeCloseTo(g, 6);
      expect(back.b * 255).toBeCloseTo(b, 6);
      const axes = rgbBytesToModelAxes({ r, g, b, a: 255 }, "hwb");
      expect(axes).toHaveLength(4);
      const round = modelAxesToRgbBytes("hwb", axes);
      expectBytesClose(round, { r, g, b }, 1);
    }
  });

  it("clamps hwb display axes and handles out-of-range input", () => {
    expect(rgbBytesToModelAxes({ r: 255, g: 0, b: 0, a: 128 }, "hwb")[3]).toBe(128);
    const clamped = modelAxesToRgbBytes("hwb", [400, 150, -5, 255]);
    expect(clamped).toEqual(modelAxesToRgbBytes("hwb", [40, 100, 0, 255]));
    expect(clamped.r).toBeGreaterThanOrEqual(0);
    expect(clamped.r).toBeLessThanOrEqual(255);
    expect(clamped.g).toBeGreaterThanOrEqual(0);
    expect(clamped.g).toBeLessThanOrEqual(255);
    expect(clamped.b).toBeGreaterThanOrEqual(0);
    expect(clamped.b).toBeLessThanOrEqual(255);
  });

  it("builds hwb gradients and maps the black-switch preset to red", () => {
    const hue = modelAxisGradientCss("hwb", 0, [0, 0, 0, 255]);
    expect(hue.startsWith("linear-gradient(to right, ")).toBe(true);
    expect(hue).toContain("rgb(");
    const whiteness = modelAxisGradientCss("hwb", 1, [0, 0, 0, 255]);
    expect(whiteness.startsWith("linear-gradient(to right, ")).toBe(true);
    const alpha = modelAxisGradientCss("hwb", 3, [0, 0, 0, 255]);
    expect(alpha).toContain("rgba(255, 0, 0, 0) 0%");
    expect(alpha).toContain("rgba(255, 0, 0, 1) 100%");
    expect(modelAxesToRgbBytes("hwb", blackSwitchModelValues("hwb", { r: 0, g: 0, b: 0, a: 255 }, 0) ?? [])).toEqual({ r: 255, g: 0, b: 0 });
  });
});

describe("GnumarusColorModels ypbpr", () => {
  it("maps grays, black and white to BT.601 luma anchors", () => {
    expect(rgbToYpbpr(0, 0, 0)).toEqual({ y: 0, pb: 0, pr: 0 });
    const white = rgbToYpbpr(1, 1, 1);
    expect(white.y).toBeCloseTo(1, 6);
    expect(white.pb).toBeCloseTo(0, 6);
    expect(white.pr).toBeCloseTo(0, 6);
    const gray = rgbToYpbpr(0.5, 0.5, 0.5);
    expect(gray.y).toBeCloseTo(0.5, 6);
    expect(gray.pb).toBeCloseTo(0, 6);
    expect(gray.pr).toBeCloseTo(0, 6);
    const back = ypbprToRgb(1, 0, 0);
    expect(back.r).toBeCloseTo(1, 6);
    expect(back.g).toBeCloseTo(1, 6);
    expect(back.b).toBeCloseTo(1, 6);
  });

  it("matches sRGB primaries in BT.601 YPbPr", () => {
    const red = rgbToYpbpr(1, 0, 0);
    expect(red.y).toBeCloseTo(0.299, 4);
    expect(red.pb).toBeCloseTo(-0.168736, 4);
    expect(red.pr).toBeCloseTo(0.5, 4);
    const green = rgbToYpbpr(0, 1, 0);
    expect(green.y).toBeCloseTo(0.587, 4);
    expect(green.pb).toBeCloseTo(-0.331264, 4);
    expect(green.pr).toBeCloseTo(-0.418688, 4);
    const blue = rgbToYpbpr(0, 0, 1);
    expect(blue.y).toBeCloseTo(0.114, 4);
    expect(blue.pb).toBeCloseTo(0.5, 4);
    expect(blue.pr).toBeCloseTo(-0.081312, 4);
    expect(rgbBytesToModelAxes({ r: 255, g: 0, b: 0, a: 255 }, "ypbpr")).toEqual([
      expect.closeTo(0.299, 4),
      expect.closeTo(-0.168736, 4),
      expect.closeTo(0.5, 4),
      255,
    ]);
  });

  it("round-trips srgb bytes through ypbpr axes", () => {
    const bytes: Array<[number, number, number]> = [
      [255, 0, 0],
      [0, 255, 0],
      [0, 0, 255],
      [255, 255, 0],
      [0, 255, 255],
      [255, 0, 255],
      [255, 255, 255],
      [0, 0, 0],
      [128, 128, 128],
      [128, 64, 32],
      [18, 52, 86],
    ];
    for (const [r, g, b] of bytes) {
      const ypbpr = rgbToYpbpr(r / 255, g / 255, b / 255);
      const back = ypbprToRgb(ypbpr.y, ypbpr.pb, ypbpr.pr);
      expect(back.r).toBeCloseTo(r / 255, 6);
      expect(back.g).toBeCloseTo(g / 255, 6);
      expect(back.b).toBeCloseTo(b / 255, 6);
      const axes = rgbBytesToModelAxes({ r, g, b, a: 255 }, "ypbpr");
      expect(axes).toHaveLength(4);
      const round = modelAxesToRgbBytes("ypbpr", axes);
      expectBytesClose(round, { r, g, b }, 1);
    }
  });

  it("clamps ypbpr display axes and handles out-of-gamut input", () => {
    expect(rgbBytesToModelAxes({ r: 255, g: 0, b: 0, a: 128 }, "ypbpr")[3]).toBe(128);
    const clamped = modelAxesToRgbBytes("ypbpr", [2, 2, -2, 255]);
    expect(clamped).toEqual(modelAxesToRgbBytes("ypbpr", [1, 0.5, -0.5, 255]));
    expect(clamped.r).toBeGreaterThanOrEqual(0);
    expect(clamped.r).toBeLessThanOrEqual(255);
    expect(clamped.g).toBeGreaterThanOrEqual(0);
    expect(clamped.g).toBeLessThanOrEqual(255);
    expect(clamped.b).toBeGreaterThanOrEqual(0);
    expect(clamped.b).toBeLessThanOrEqual(255);
  });

  it("builds ypbpr gradients", () => {
    const css = modelAxisGradientCss("ypbpr", 0, [0.5, 0.1, 0.1, 255]);
    expect(css.startsWith("linear-gradient(to right, ")).toBe(true);
    expect(css).toContain("rgb(");
    const alpha = modelAxisGradientCss("ypbpr", 3, [0.299, -0.169, 0.5, 255]);
    expect(alpha).toContain("rgba(255, 0, 0, 0) 0%");
    expect(alpha).toContain("rgba(255, 0, 0, 1) 100%");
  });
});

describe("GnumarusColorModels oklch", () => {
  it("maps black and white to Oklch anchors with zero hue at zero chroma", () => {
    expect(linearSrgbToOklch(0, 0, 0)).toEqual({ l: 0, c: 0, h: 0 });
    const white = linearSrgbToOklch(1, 1, 1);
    expect(white.l).toBeCloseTo(1, 4);
    expect(white.c).toBeCloseTo(0, 3);
    expect(white.h).toBe(0);
    const gray = linearSrgbToOklch(0.5, 0.5, 0.5);
    expect(gray.c).toBeCloseTo(0, 3);
    expect(gray.h).toBe(0);
    expect(oklchToLinearSrgb(0, 0, 0)).toMatchObject({ r: 0, g: 0, b: 0 });
    const back = oklchToLinearSrgb(1, 0, 0);
    expect(back.r).toBeCloseTo(1, 4);
    expect(back.g).toBeCloseTo(1, 4);
    expect(back.b).toBeCloseTo(1, 4);
  });

  it("is the exact polar form of the Oklab model", () => {
    const samples: Array<[number, number, number]> = [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
      [1, 1, 0],
      [0.25, 0.5, 0.75],
      [0.4, 0.8, 0.2],
    ];
    for (const [r, g, b] of samples) {
      const oklab = linearSrgbToOklab(r, g, b);
      const oklch = linearSrgbToOklch(r, g, b);
      expect(oklch.l).toBe(oklab.l);
      expect(oklch.c).toBe(Math.sqrt(oklab.a * oklab.a + oklab.b * oklab.b));
      let expectedHue = (Math.atan2(oklab.b, oklab.a) * 180) / Math.PI;
      if (expectedHue < 0) {
        expectedHue += 360;
      }
      expect(oklch.h).toBeCloseTo(expectedHue, 9);
      const viaOklch = oklchToLinearSrgb(oklch.l, oklch.c, oklch.h);
      const viaOklab = oklabToLinearSrgb({ l: oklch.l, a: oklch.c * Math.cos((oklch.h * Math.PI) / 180), b: oklch.c * Math.sin((oklch.h * Math.PI) / 180) });
      expect(viaOklch.r).toBeCloseTo(viaOklab.r, 12);
      expect(viaOklch.g).toBeCloseTo(viaOklab.g, 12);
      expect(viaOklch.b).toBeCloseTo(viaOklab.b, 12);
    }
  });

  it("matches sRGB primaries as the polar of Oklab", () => {
    const red = linearSrgbToOklch(1, 0, 0);
    expect(red.l).toBeCloseTo(0.627955, 4);
    expect(red.c).toBeCloseTo(0.257683, 4);
    expect(red.h).toBeCloseTo(29.2338, 3);
    const green = linearSrgbToOklch(0, 1, 0);
    expect(green.l).toBeCloseTo(0.86644, 4);
    expect(green.c).toBeCloseTo(0.294827, 4);
    expect(green.h).toBeCloseTo(142.4955, 3);
    const blue = linearSrgbToOklch(0, 0, 1);
    expect(blue.l).toBeCloseTo(0.452014, 4);
    expect(blue.c).toBeCloseTo(0.313214, 4);
    expect(blue.h).toBeCloseTo(264.052, 3);
    expect(rgbBytesToModelAxes({ r: 255, g: 0, b: 0, a: 255 }, "oklch")).toEqual([
      expect.closeTo(0.627955, 4),
      expect.closeTo(0.257683, 4),
      expect.closeTo(29.2338, 3),
      255,
    ]);
  });

  it("round-trips srgb bytes through oklch axes", () => {
    const bytes: Array<[number, number, number]> = [
      [255, 0, 0],
      [0, 255, 0],
      [0, 0, 255],
      [255, 255, 0],
      [0, 255, 255],
      [255, 0, 255],
      [255, 255, 255],
      [0, 0, 0],
      [128, 128, 128],
      [128, 64, 32],
      [18, 52, 86],
    ];
    for (const [r, g, b] of bytes) {
      const lin = { r: srgbByteToLinear(r), g: srgbByteToLinear(g), b: srgbByteToLinear(b) };
      const oklch = linearSrgbToOklch(lin.r, lin.g, lin.b);
      const back = oklchToLinearSrgb(oklch.l, oklch.c, oklch.h);
      expect(back.r).toBeCloseTo(lin.r, 3);
      expect(back.g).toBeCloseTo(lin.g, 3);
      expect(back.b).toBeCloseTo(lin.b, 3);
      const axes = rgbBytesToModelAxes({ r, g, b, a: 255 }, "oklch");
      expect(axes).toHaveLength(4);
      const round = modelAxesToRgbBytes("oklch", axes);
      expectBytesClose(round, { r, g, b }, 1);
    }
  });

  it("clamps oklch display axes and handles out-of-gamut input", () => {
    expect(rgbBytesToModelAxes({ r: 255, g: 0, b: 0, a: 128 }, "oklch")[3]).toBe(128);
    const clamped = modelAxesToRgbBytes("oklch", [1, 999, 400, 255]);
    expect(clamped).toEqual(modelAxesToRgbBytes("oklch", [1, 0.566, 40, 255]));
    expect(clamped.r).toBeGreaterThanOrEqual(0);
    expect(clamped.r).toBeLessThanOrEqual(255);
    expect(clamped.g).toBeGreaterThanOrEqual(0);
    expect(clamped.g).toBeLessThanOrEqual(255);
    expect(clamped.b).toBeGreaterThanOrEqual(0);
    expect(clamped.b).toBeLessThanOrEqual(255);
  });

  it("builds oklch gradients", () => {
    const css = modelAxisGradientCss("oklch", 0, [0.6, 0.1, 29.2, 255]);
    expect(css.startsWith("linear-gradient(to right, ")).toBe(true);
    expect(css).toContain("rgb(");
    const hue = modelAxisGradientCss("oklch", 2, [0.628, 0.258, 29.2, 255]);
    expect(hue.startsWith("linear-gradient(to right, ")).toBe(true);
    const alpha = modelAxisGradientCss("oklch", 3, [0.628, 0.258, 29.2, 255]);
    expect(alpha).toContain("rgba(255, 0, 0, 0) 0%");
    expect(alpha).toContain("rgba(255, 0, 0, 1) 100%");
  });
});

describe("GnumarusColorModels lch", () => {
  it("maps black and white to D65 lch anchors with zero hue at zero chroma", () => {
    expect(linearSrgbToCielch(0, 0, 0)).toEqual({ l: 0, c: 0, h: 0 });
    const white = linearSrgbToCielch(1, 1, 1);
    expect(white.l).toBeCloseTo(100, 5);
    expect(white.c).toBeCloseTo(0, 3);
    expect(white.h).toBe(0);
    const gray = linearSrgbToCielch(0.5, 0.5, 0.5);
    expect(gray.c).toBeCloseTo(0, 3);
    expect(gray.h).toBe(0);
    expect(cielchToLinearSrgb(0, 0, 0)).toMatchObject({ r: 0, g: 0, b: 0 });
    const back = cielchToLinearSrgb(100, 0, 0);
    expect(back.r).toBeCloseTo(1, 4);
    expect(back.g).toBeCloseTo(1, 4);
    expect(back.b).toBeCloseTo(1, 4);
  });

  it("is the exact polar form of the D65 lab model", () => {
    const samples: Array<[number, number, number]> = [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
      [1, 1, 0],
      [0.25, 0.5, 0.75],
      [0.4, 0.8, 0.2],
    ];
    for (const [r, g, b] of samples) {
      const lab = linearSrgbToCielab(r, g, b);
      const lch = linearSrgbToCielch(r, g, b);
      expect(lch.l).toBe(lab.l);
      expect(lch.c).toBe(Math.sqrt(lab.a * lab.a + lab.b * lab.b));
      let expectedHue = (Math.atan2(lab.b, lab.a) * 180) / Math.PI;
      if (expectedHue < 0) {
        expectedHue += 360;
      }
      expect(lch.h).toBeCloseTo(expectedHue, 9);
      const viaLch = cielchToLinearSrgb(lch.l, lch.c, lch.h);
      const viaLab = cielabToLinearSrgb(lch.l, lch.c * Math.cos((lch.h * Math.PI) / 180), lch.c * Math.sin((lch.h * Math.PI) / 180));
      expect(viaLch.r).toBeCloseTo(viaLab.r, 12);
      expect(viaLch.g).toBeCloseTo(viaLab.g, 12);
      expect(viaLch.b).toBeCloseTo(viaLab.b, 12);
    }
  });

  it("matches sRGB primaries as the polar of D65 lab", () => {
    const red = linearSrgbToCielch(1, 0, 0);
    expect(red.l).toBeCloseTo(53.24, 1);
    expect(red.c).toBeCloseTo(104.55, 1);
    expect(red.h).toBeCloseTo(40, 1);
    const green = linearSrgbToCielch(0, 1, 0);
    expect(green.l).toBeCloseTo(87.73, 1);
    expect(green.c).toBeCloseTo(119.78, 1);
    expect(green.h).toBeCloseTo(136.02, 1);
    const blue = linearSrgbToCielch(0, 0, 1);
    expect(blue.l).toBeCloseTo(32.3, 1);
    expect(blue.c).toBeCloseTo(133.81, 1);
    expect(blue.h).toBeCloseTo(306.28, 1);
    expect(rgbBytesToModelAxes({ r: 255, g: 0, b: 0, a: 255 }, "lch")).toEqual([
      expect.closeTo(53.24, 1),
      expect.closeTo(104.55, 1),
      expect.closeTo(40, 1),
      255,
    ]);
  });

  it("round-trips srgb bytes through lch axes", () => {
    const bytes: Array<[number, number, number]> = [
      [255, 0, 0],
      [0, 255, 0],
      [0, 0, 255],
      [255, 255, 0],
      [0, 255, 255],
      [255, 0, 255],
      [255, 255, 255],
      [0, 0, 0],
      [128, 128, 128],
      [128, 64, 32],
      [18, 52, 86],
    ];
    for (const [r, g, b] of bytes) {
      const lin = { r: srgbByteToLinear(r), g: srgbByteToLinear(g), b: srgbByteToLinear(b) };
      const lch = linearSrgbToCielch(lin.r, lin.g, lin.b);
      const back = cielchToLinearSrgb(lch.l, lch.c, lch.h);
      expect(back.r).toBeCloseTo(lin.r, 3);
      expect(back.g).toBeCloseTo(lin.g, 3);
      expect(back.b).toBeCloseTo(lin.b, 3);
      const axes = rgbBytesToModelAxes({ r, g, b, a: 255 }, "lch");
      expect(axes).toHaveLength(4);
      const round = modelAxesToRgbBytes("lch", axes);
      expectBytesClose(round, { r, g, b }, 1);
    }
  });

  it("clamps lch display axes and handles out-of-gamut input", () => {
    expect(rgbBytesToModelAxes({ r: 255, g: 0, b: 0, a: 128 }, "lch")[3]).toBe(128);
    const clamped = modelAxesToRgbBytes("lch", [100, 999, 40, 255]);
    expect(clamped).toEqual(modelAxesToRgbBytes("lch", [100, 181, 40, 255]));
    expect(clamped.r).toBeGreaterThanOrEqual(0);
    expect(clamped.r).toBeLessThanOrEqual(255);
    expect(clamped.g).toBeGreaterThanOrEqual(0);
    expect(clamped.g).toBeLessThanOrEqual(255);
    expect(clamped.b).toBeGreaterThanOrEqual(0);
    expect(clamped.b).toBeLessThanOrEqual(255);
  });

  it("builds lch gradients", () => {
    const css = modelAxisGradientCss("lch", 0, [50, 40, 40, 255]);
    expect(css.startsWith("linear-gradient(to right, ")).toBe(true);
    expect(css).toContain("rgb(");
    const hue = modelAxisGradientCss("lch", 2, [53.24, 104.55, 40, 255]);
    expect(hue.startsWith("linear-gradient(to right, ")).toBe(true);
    const alpha = modelAxisGradientCss("lch", 3, [53.2, 104.6, 40, 255]);
    expect(alpha).toContain("rgba(");
    expect(alpha).toContain(", 0) 0%");
    expect(alpha).toContain(", 1) 100%");
  });
});

describe("GnumarusColorModels ard", () => {
  it("maps grays to zero ratio with diagonal lightness", () => {
    expect(rgb01ToArd(0, 0, 0)).toMatchObject({ a: 0, r: 0, d: 0 });
    const mid = rgb01ToArd(0.5, 0.5, 0.5);
    expect(mid.r).toBeCloseTo(0, 5);
    expect(mid.d).toBeCloseTo(0.5, 5);
    const white = rgb01ToArd(1, 1, 1);
    expect(white.r).toBeCloseTo(0, 5);
    expect(white.d).toBeCloseTo(1, 5);
  });

  it("puts primaries on the gamut edge", () => {
    for (const [r, g, b] of [[1, 0, 0], [0, 1, 0], [0, 0, 1], [1, 1, 0], [1, 0, 1], [0, 1, 1]] as Array<[number, number, number]>) {
      const ard = rgb01ToArd(r, g, b);
      expect(ard.r).toBeCloseTo(1, 2);
    }
  });

  it("round-trips rgb through ard", () => {
    const samples: Array<[number, number, number]> = [
      [1, 0, 0],
      [0.25, 0.5, 0.75],
      [0.9, 0.1, 0.4],
      [0.5, 0.5, 0.5],
      [0, 0, 0],
      [1, 1, 1],
    ];
    for (const [r, g, b] of samples) {
      const ard = rgb01ToArd(r, g, b);
      const back = ardToRgb01(ard.a, ard.r, ard.d);
      expect(back.r).toBeCloseTo(r, 2);
      expect(back.g).toBeCloseTo(g, 2);
      expect(back.b).toBeCloseTo(b, 2);
    }
  });
});

describe("GnumarusColorModels gradients", () => {
  it("builds hue gradients that start and end at red", () => {
    const css = modelAxisGradientCss("hsl", 0, [0, 100, 50, 255]);
    expect(css.startsWith("linear-gradient(to right, ")).toBe(true);
    expect(css).toContain("rgb(255, 0, 0) 0%");
    expect(css).toContain("100%");
    const stops = css.split("rgb(").length - 1;
    expect(stops).toBeGreaterThanOrEqual(5);
  });

  it("builds alpha gradients with fading opacity", () => {
    const css = modelAxisGradientCss("hsv", 3, [0, 100, 100, 255]);
    expect(css.startsWith("linear-gradient(to right, ")).toBe(true);
    expect(css).toContain("rgba(255, 0, 0, 0) 0%");
    expect(css).toContain("rgba(255, 0, 0, 1) 100%");
  });

  it("normalizes model values to axis precision", () => {
    expect(normalizeModelValues("hsv", [370, 62.54, 50, 300])).toEqual([10, 62.5, 50, 255]);
    expect(normalizeModelValues("rgb", [300, -5, 12.7, 255])).toEqual([255, 0, 13, 255]);
    expect(normalizeModelValues("ard", [370, 300, 400.04, -5])).toEqual([10, 255, 360, 0]);
  });
});

describe("GnumarusColorModels alpha axes", () => {
  it("exposes an alpha axis on every model", () => {
    for (const def of [
      getColorModelDef("rgb"),
      getColorModelDef("cmyk"),
      getColorModelDef("hsv"),
      getColorModelDef("hsl"),
      getColorModelDef("okhsl"),
      getColorModelDef("okhsv"),
      getColorModelDef("ard"),
      getColorModelDef("lab"),
      getColorModelDef("lch"),
      getColorModelDef("oklab"),
      getColorModelDef("oklch"),
      getColorModelDef("ypbpr"),
      getColorModelDef("hwb"),
    ]) {
      expect(def.axes[def.axes.length - 1]).toMatchObject({ label: "Alpha", min: 0, max: 255 });
    }
  });

  it("round-trips alpha through every model", () => {
    const models = ["hsl", "okhsl", "hsv", "okhsv", "ard", "hwb", "ypbpr", "lab", "oklab", "lch", "oklch", "rgb", "cmyk"] as const;
    for (const model of models) {
      const axes = rgbBytesToModelAxes({ r: 10, g: 20, b: 30, a: 128 }, model);
      expect(modelAlphaFromValues(model, axes, 255)).toBe(128);
      expect(modelAlphaFromValues(model, [], 255)).toBe(255);
    }
  });

  it("uses the new ard display ranges", () => {
    expect(rgbBytesToModelAxes({ r: 255, g: 0, b: 0, a: 255 }, "ard")).toEqual([expect.any(Number), 255, 120, 255]);
    expect(rgbBytesToModelAxes({ r: 0, g: 0, b: 0, a: 255 }, "ard")).toEqual([0, 0, 0, 255]);
    expect(rgbBytesToModelAxes({ r: 255, g: 255, b: 255, a: 255 }, "ard")).toEqual([0, 0, 360, 255]);
    const round = modelAxesToRgbBytes("ard", [30, 255, 120, 255]);
    expect(round).toMatchObject({ r: 255, g: 0, b: 0 });
  });
});

describe("GnumarusColorModels hsv triangle and wheel", () => {
  it("converts hsv bytes at the triangle corners", () => {
    expect(hsvToRgbBytes(0, 1, 1)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
    expect(hsvToRgbBytes(120, 1, 1)).toEqual({ r: 0, g: 255, b: 0, a: 255 });
    expect(hsvToRgbBytes(0, 0, 1)).toEqual({ r: 255, g: 255, b: 255, a: 255 });
    expect(hsvToRgbBytes(200, 0.5, 0)).toEqual({ r: 0, g: 0, b: 0, a: 255 });
    expect(hsvToRgbBytes(90, 0.75, 0.75)).toEqual({ r: 120, g: 191, b: 48, a: 255 });
  });

  it("reads hsv fractions back from bytes", () => {
    expect(rgbBytesToHsv({ r: 255, g: 0, b: 0, a: 255 })).toMatchObject({ h: 0, s: 1, v: 1 });
    expect(rgbBytesToHsv({ r: 255, g: 255, b: 255, a: 255 })).toMatchObject({ s: 0, v: 1 });
    expect(rgbBytesToHsv({ r: 0, g: 0, b: 0, a: 255 })).toMatchObject({ s: 0, v: 0 });
  });

  it("inscribes an equilateral triangle touching the circle", () => {
    const tri = svTriangleInCircle(68, 68, 68);
    // All three vertices sit exactly on the circle.
    for (const corner of [tri.white, tri.hue, tri.black]) {
      expect(Math.hypot(corner.x - 68, corner.y - 68)).toBeCloseTo(68, 9);
    }
    // Equilateral: all three sides match.
    const side = (a: { x: number; y: number }, b: { x: number; y: number }): number =>
      Math.hypot(a.x - b.x, a.y - b.y);
    expect(side(tri.white, tri.hue)).toBeCloseTo(side(tri.hue, tri.black), 9);
    expect(side(tri.hue, tri.black)).toBeCloseTo(side(tri.black, tri.white), 9);
    // Flat top edge, apex straight down.
    expect(tri.white.y).toBeCloseTo(tri.hue.y, 9);
    expect(tri.black.x).toBeCloseTo(68, 9);
  });

  it("round-trips saturation/value through the triangle", () => {
    const tri = svTriangleInCircle(68, 68, 68);
    for (const [s, v] of [
      [0, 1],
      [1, 1],
      [0, 0],
      [0.5, 0.5],
      [1, 0],
      [0.25, 0.75],
    ] as Array<[number, number]>) {
      const point = svToTrianglePoint(s, v, tri);
      const back = trianglePointToSv(point.x, point.y, tri);
      expect(back.s).toBeCloseTo(v === 0 ? 0 : s, 9);
      expect(back.v).toBeCloseTo(v, 9);
    }
    // Vertices map exactly.
    expect(trianglePointToSv(tri.white.x, tri.white.y, tri)).toEqual({ s: 0, v: 1 });
    expect(trianglePointToSv(tri.hue.x, tri.hue.y, tri)).toEqual({ s: 1, v: 1 });
    expect(trianglePointToSv(tri.black.x, tri.black.y, tri)).toEqual({ s: 0, v: 0 });
  });

  it("clamps points outside the triangle to its edges", () => {
    const tri = svTriangleInCircle(68, 68, 68);
    // Far above the top edge clamps to the white-hue edge (v = 1).
    expect(trianglePointToSv(68, -100, tri).v).toBe(1);
    // Far below the apex clamps to black.
    expect(trianglePointToSv(68, 1000, tri)).toEqual({ s: 0, v: 0 });
    // Far left of white clamps to the white corner.
    expect(trianglePointToSv(-100, tri.white.y, tri)).toEqual({ s: 0, v: 1 });
    // Far right of the hue corner clamps to it.
    expect(trianglePointToSv(1000, tri.hue.y, tri)).toEqual({ s: 1, v: 1 });
    // The old screenshot case: left of the triangle at mid height snaps
    // to the white-black edge instead of leaking out with s = 0.
    const left = trianglePointToSv(-50, 80, tri);
    expect(left.s).toBeGreaterThanOrEqual(0);
    expect(left.s).toBeLessThan(0.25);
  });

  it("maps ring offsets to hue with zero at the top, clockwise", () => {
    expect(hsvWheelHue(0, -1)).toBeCloseTo(0, 5);
    expect(hsvWheelHue(1, 0)).toBeCloseTo(90, 5);
    expect(hsvWheelHue(0, 1)).toBeCloseTo(180, 5);
    expect(hsvWheelHue(-1, 0)).toBeCloseTo(270, 5);
    expect(hsvWheelHue(0, 0)).toBe(0);
    expect(hsvWheelHue(Number.NaN, 0)).toBe(0);
  });

  it("maps disc offsets to hue and radius-clamped saturation", () => {
    expect(hsvDiscHueSat(0, -0.5)).toEqual({ h: 0, s: 0.5 });
    expect(hsvDiscHueSat(0.25, 0)).toEqual({ h: 90, s: 0.25 });
    const bottomLeft = hsvDiscHueSat(-1, 1);
    expect(bottomLeft.h).toBeCloseTo(225, 5);
    expect(bottomLeft.s).toBeCloseTo(1, 5);
    expect(hsvDiscHueSat(0, 0)).toEqual({ h: 0, s: 0 });
    const clampedSaturation = hsvDiscHueSat(3, -4, 2);
    expect(clampedSaturation.h).toBeCloseTo(36.86989764584402, 9);
    expect(clampedSaturation.s).toBe(1);
    expect(hsvDiscHueSat(1, 0, 0)).toEqual({ h: 0, s: 0 });
    expect(hsvDiscHueSat(Number.NaN, 1)).toEqual({ h: 0, s: 0 });
  });

  it("maps square corners to white, pure hue and black with clamping", () => {
    expect(hsvSquareSv(0, 0)).toEqual({ s: 0, v: 1 });
    expect(hsvSquareSv(1, 0)).toEqual({ s: 1, v: 1 });
    expect(hsvSquareSv(0, 1)).toEqual({ s: 0, v: 0 });
    expect(hsvSquareSv(1, 1)).toEqual({ s: 1, v: 0 });
    expect(hsvSquareSv(0.25, 0.75)).toEqual({ s: 0.25, v: 0.25 });
    expect(hsvSquareSv(-2, -3)).toEqual({ s: 0, v: 1 });
    expect(hsvSquareSv(2, 3)).toEqual({ s: 1, v: 0 });
    expect(hsvSquareSv(Number.NaN, 0.5)).toEqual({ s: 0, v: 1 });
    expect(hsvSquareSv(0.5, Number.POSITIVE_INFINITY)).toEqual({ s: 0, v: 1 });
  });

  it("maps HSV rectangle coordinates to hue and top-down saturation", () => {
    expect(hsvRectangleHueSat(0, 0)).toEqual({ h: 0, s: 1 });
    expect(hsvRectangleHueSat(0.5, 0)).toEqual({ h: 180, s: 1 });
    expect(hsvRectangleHueSat(1, 0)).toEqual({ h: 359.9, s: 1 });
    expect(hsvRectangleHueSat(0, 1)).toEqual({ h: 0, s: 0 });
    expect(hsvRectangleHueSat(1, 1)).toEqual({ h: 359.9, s: 0 });
    expect(hsvRectangleHueSat(0.25, 0.75)).toEqual({ h: 90, s: 0.25 });
    expect(hsvRectangleHueSat(-2, -3)).toEqual({ h: 0, s: 1 });
    expect(hsvRectangleHueSat(2, 3)).toEqual({ h: 359.9, s: 0 });
    expect(hsvRectangleHueSat(Number.NaN, 0.5)).toEqual({ h: 0, s: 1 });
    expect(hsvRectangleHueSat(0.5, Number.POSITIVE_INFINITY)).toEqual({ h: 0, s: 1 });
  });

  it("maps RYB wheel angles to standard HSV hues and back", () => {
    expect(rybWheelToHsvHue(0)).toBe(0);
    expect(rybWheelToHsvHue(30)).toBeCloseTo(15, 9);
    expect(rybWheelToHsvHue(60)).toBe(30);
    expect(rybWheelToHsvHue(120)).toBe(60);
    expect(rybWheelToHsvHue(150)).toBeCloseTo(90, 9);
    expect(rybWheelToHsvHue(180)).toBe(120);
    expect(rybWheelToHsvHue(240)).toBe(240);
    expect(rybWheelToHsvHue(270)).toBeCloseTo(270, 9);
    expect(rybWheelToHsvHue(300)).toBe(300);
    expect(rybWheelToHsvHue(330)).toBeCloseTo(330, 9);
    expect(rybWheelToHsvHue(359.9)).toBeCloseTo(359.9, 6);
    expect(rybWheelToHsvHue(-60)).toBe(300);
    expect(rybWheelToHsvHue(420)).toBe(30);
    expect(rybWheelToHsvHue(Number.NaN)).toBe(0);
    expect(rybWheelToHsvHue(Number.POSITIVE_INFINITY)).toBe(0);

    expect(hsvHueToRybWheelAngle(0)).toBe(0);
    expect(hsvHueToRybWheelAngle(15)).toBeCloseTo(30, 9);
    expect(hsvHueToRybWheelAngle(30)).toBe(60);
    expect(hsvHueToRybWheelAngle(60)).toBe(120);
    expect(hsvHueToRybWheelAngle(90)).toBeCloseTo(150, 9);
    expect(hsvHueToRybWheelAngle(120)).toBe(180);
    expect(hsvHueToRybWheelAngle(240)).toBe(240);
    expect(hsvHueToRybWheelAngle(270)).toBe(270);
    expect(hsvHueToRybWheelAngle(300)).toBe(300);
    expect(hsvHueToRybWheelAngle(315)).toBeCloseTo(315, 9);
    expect(hsvHueToRybWheelAngle(359.9)).toBeCloseTo(359.9, 6);
    expect(hsvHueToRybWheelAngle(-30)).toBeCloseTo(330, 9);
    expect(hsvHueToRybWheelAngle(420)).toBe(120);
    expect(hsvHueToRybWheelAngle(Number.NaN)).toBe(0);

    for (const wheel of [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330, 359.9]) {
      expect(hsvHueToRybWheelAngle(rybWheelToHsvHue(wheel))).toBeCloseTo(wheel, 9);
    }
    for (const hue of [0, 15, 30, 60, 90, 120, 180, 240, 255, 270, 300, 330, 359.9]) {
      expect(rybWheelToHsvHue(hsvHueToRybWheelAngle(hue))).toBeCloseTo(hue, 9);
    }
  });

  it("maps RYB disc offsets to wheel hues and radius-clamped saturation", () => {
    expect(rybDiscHueSat(0, -1)).toEqual({ h: 0, s: 1 });
    const right = rybDiscHueSat(1, 0);
    expect(right.h).toBeCloseTo(45, 9);
    expect(right.s).toBe(1);
    expect(rybDiscHueSat(0, 1)).toEqual({ h: 120, s: 1 });
    const left = rybDiscHueSat(-1, 0);
    expect(left.h).toBeCloseTo(270, 9);
    expect(left.s).toBe(1);
    const lowerRight = rybDiscHueSat(1, 1);
    expect(lowerRight.h).toBeCloseTo(75, 9);
    expect(lowerRight.s).toBe(1);
    const lowerLeft = rybDiscHueSat(-1, 1);
    expect(lowerLeft.h).toBeCloseTo(210, 9);
    expect(lowerLeft.s).toBe(1);
    expect(rybDiscHueSat(0.25, 0)).toEqual({ h: 45, s: 0.25 });
    const clampedSaturation = rybDiscHueSat(3, -4, 2);
    expect(clampedSaturation.h).toBeCloseTo(18.43494882292201, 9);
    expect(clampedSaturation.s).toBe(1);
    expect(rybDiscHueSat(0, 0)).toEqual({ h: 0, s: 0 });
    expect(rybDiscHueSat(1, 0, 0)).toEqual({ h: 0, s: 0 });
    expect(rybDiscHueSat(Number.NaN, 1)).toEqual({ h: 0, s: 0 });
  });
});

describe("grayscale conversions", () => {
  it("computes BT.601 direct luma", () => {
    expect(grayscaleLuma601(255, 0, 0)).toBe(76);
    expect(grayscaleLuma601(0, 255, 0)).toBe(150);
    expect(grayscaleLuma601(0, 0, 255)).toBe(29);
    expect(grayscaleLuma601(255, 255, 255)).toBe(255);
    expect(grayscaleLuma601(0, 0, 0)).toBe(0);
  });

  it("computes BT.709 relative luminance with re-gamma", () => {
    expect(grayscaleLinear709(255, 0, 0)).toBe(127);
    expect(grayscaleLinear709(0, 255, 0)).toBe(220);
    expect(grayscaleLinear709(0, 0, 255)).toBe(76);
    expect(grayscaleLinear709(255, 255, 255)).toBe(255);
    expect(grayscaleLinear709(0, 0, 0)).toBe(0);
  });

  it("computes CIELAB L* lightness", () => {
    expect(grayscaleCielab(255, 0, 0)).toBe(136);
    expect(grayscaleCielab(0, 255, 0)).toBe(224);
    expect(grayscaleCielab(0, 0, 255)).toBe(82);
    expect(grayscaleCielab(255, 255, 255)).toBe(255);
    expect(grayscaleCielab(0, 0, 0)).toBe(0);
  });

  it("routes pixels through the selected mode", () => {
    expect(grayscalePixel(255, 0, 0, "luma")).toBe(76);
    expect(grayscalePixel(255, 0, 0, "linear")).toBe(127);
    expect(grayscalePixel(255, 0, 0, "cielab")).toBe(136);
  });
});

describe("image palette", () => {
  it("builds the default 120-color reference palette", () => {
    const palette = defaultHslPalette().map((entry) => entry.hex);
    expect(palette).toHaveLength(120);
    expect(new Set(palette).size).toBe(120);
    // Row-major sheet order: grayscale ramp first, then hue ramps.
    expect(palette[0]).toBe("#ffffff");
    expect(palette[11]).toBe("#000000");
    expect(palette).toContain("#fe4016");
    const entries = defaultHslPalette();
    expect(entries[0]).toMatchObject({ hex: "#ffffff", r: 255, g: 255, b: 255, count: 1 });
    expect(entries[119]).toMatchObject({ hex: "#e0eed5", r: 224, g: 238, b: 213, count: 1 });
  });

  it("collects unique colors dropping alpha", () => {
    const pixels = new Uint8ClampedArray([
      255, 0, 0, 255, 0, 255, 0, 128, 255, 0, 0, 0, 0, 0, 255, 255,
    ]);
    const entries = imagePixelsToPaletteEntries(pixels);
    expect(entries.map((entry) => entry.hex)).toEqual(["#ff0000", "#00ff00", "#0000ff"]);
  });

  it("keeps small palettes and caps large ones at 256", () => {
    const small = imagePixelsToPaletteEntries(new Uint8ClampedArray([1, 2, 3, 255]));
    expect(reducePaletteMedianCut(small)).toEqual(small);
    const many: Array<{ hex: string; r: number; g: number; b: number; count: number }> = [];
    for (let i = 0; i < 300; i += 1) {
      many.push({ hex: "#000000", r: i % 256, g: (i * 7) % 256, b: (i * 13) % 256, count: 1 });
    }
    const reduced = reducePaletteMedianCut(many);
    expect(reduced).toHaveLength(256);
    // Deterministic: same input, same output.
    expect(reducePaletteMedianCut(many)).toEqual(reduced);
  });

  it("sorts by hue, saturation, brightness and lightness both ways", () => {
    const entries = imagePixelsToPaletteEntries(
      new Uint8ClampedArray([255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255, 255, 255, 255, 255]),
    );
    expect(sortPaletteEntries(entries, "brightness", false).map((e) => e.hex)).toEqual([
      "#ff0000",
      "#00ff00",
      "#0000ff",
      "#ffffff",
    ]);
    // Red/green/blue tie on channel sum; ties keep the input order.
    expect(sortPaletteEntries(entries, "brightness", true).map((e) => e.hex)).toEqual([
      "#ffffff",
      "#ff0000",
      "#00ff00",
      "#0000ff",
    ]);
    // Pure red/green/blue share saturation and lightness; hue orders them.
    expect(sortPaletteEntries(entries.slice(0, 3), "hue", false).map((e) => e.hex)).toEqual([
      "#ff0000",
      "#00ff00",
      "#0000ff",
    ]);
    expect(sortPaletteEntries(entries.slice(0, 3), "lightness", true)[0]?.hex).toBe("#00ff00");
  });

  it("sorts saturation by OKHSL while hue stays HSL", () => {
    // HSL saturation: #858685 (0.0041) < #6f7070 (0.0045); OKHSL saturation
    // orders them the other way: #6f7070 (0.0066) < #858685 (0.0099).
    const entries = imagePixelsToPaletteEntries(
      new Uint8ClampedArray([133, 134, 133, 255, 111, 112, 112, 255]),
    );
    expect(entries.map((entry) => entry.hex)).toEqual(["#858685", "#6f7070"]);
    expect(sortPaletteEntries(entries, "saturation", false).map((e) => e.hex)).toEqual([
      "#6f7070",
      "#858685",
    ]);
    expect(sortPaletteEntries(entries, "saturation", true).map((e) => e.hex)).toEqual([
      "#858685",
      "#6f7070",
    ]);
    // Hue still uses HSL (pure red 0, green 120, blue 240).
    const primaries = imagePixelsToPaletteEntries(
      new Uint8ClampedArray([255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255]),
    );
    expect(sortPaletteEntries(primaries, "hue", false).map((e) => e.hex)).toEqual([
      "#ff0000",
      "#00ff00",
      "#0000ff",
    ]);
  });
});

describe("GnumarusColorModels black switch", () => {
  const black = { r: 0, g: 0, b: 0, a: 255 };
  const translucentBlack = { r: 0, g: 0, b: 0, a: 128 };

  it("lists models in the picker order", async () => {
    const { GNUMARUS_COLOR_MODELS } = await import("../src/color/GnumarusColorModels");
    expect(GNUMARUS_COLOR_MODELS.map((entry) => entry.id)).toEqual([
      "hsl",
      "okhsl",
      "hsv",
      "okhsv",
      "ard",
      "hwb",
      "ypbpr",
      "lab",
      "oklab",
      "lch",
      "oklch",
      "rgb",
      "cmyk",
    ]);
  });

  it("returns the prescribed vivid values for black", () => {
    expect(blackSwitchModelValues("hsl", black, 0)).toEqual([0, 100, 50, 255]);
    expect(blackSwitchModelValues("okhsl", black, 0)).toEqual([29.2, 100, 56.8, 255]);
    expect(blackSwitchModelValues("hsv", black, 0)).toEqual([0, 100, 100, 255]);
    expect(blackSwitchModelValues("okhsv", black, 0)).toEqual([29.2, 100, 100, 255]);
    expect(blackSwitchModelValues("ard", black, 0)).toEqual([30, 255, 120, 255]);
    expect(blackSwitchModelValues("lab", black, 0)).toEqual([53.2, 80.1, 67.2, 255]);
    expect(blackSwitchModelValues("lch", black, 0)).toEqual([53.2, 104.6, 40, 255]);
    expect(blackSwitchModelValues("oklab", black, 0)).toEqual([0.628, 0.225, 0.126, 255]);
    expect(blackSwitchModelValues("oklch", black, 0)).toEqual([0.628, 0.258, 29.2, 255]);
    expect(blackSwitchModelValues("ypbpr", black, 0)).toEqual([0.299, -0.169, 0.5, 255]);
    expect(blackSwitchModelValues("hwb", black, 0)).toEqual([0, 0, 0, 255]);
  });

  it("preserves the tracked hue and the alpha channel", () => {
    expect(blackSwitchModelValues("hsv", translucentBlack, 120)).toEqual([120, 100, 100, 128]);
    expect(blackSwitchModelValues("hsl", translucentBlack, 200)).toEqual([200, 100, 50, 128]);
    expect(blackSwitchModelValues("ard", translucentBlack, 0)).toEqual([30, 255, 120, 128]);
    expect(blackSwitchModelValues("lch", translucentBlack, 123)).toEqual([53.2, 104.6, 40, 128]);
    expect(blackSwitchModelValues("oklab", translucentBlack, 0)).toEqual([0.628, 0.225, 0.126, 128]);
    expect(blackSwitchModelValues("oklch", translucentBlack, 0)).toEqual([0.628, 0.258, 29.2, 128]);
    expect(blackSwitchModelValues("ypbpr", translucentBlack, 0)).toEqual([0.299, -0.169, 0.5, 128]);
    expect(blackSwitchModelValues("hwb", translucentBlack, 0)).toEqual([0, 0, 0, 128]);
  });

  it("returns null for rgb/cmyk and non-black colors", () => {
    expect(blackSwitchModelValues("rgb", black, 0)).toBeNull();
    expect(blackSwitchModelValues("cmyk", black, 0)).toBeNull();
    const red = { r: 255, g: 0, b: 0, a: 255 };
    expect(blackSwitchModelValues("hsl", red, 0)).toBeNull();
    expect(blackSwitchModelValues("hsv", red, 0)).toBeNull();
    expect(blackSwitchModelValues("okhsl", red, 0)).toBeNull();
    expect(blackSwitchModelValues("okhsv", red, 0)).toBeNull();
    expect(blackSwitchModelValues("ard", red, 0)).toBeNull();
    expect(blackSwitchModelValues("lab", red, 0)).toBeNull();
    expect(blackSwitchModelValues("lch", red, 0)).toBeNull();
    expect(blackSwitchModelValues("oklab", red, 0)).toBeNull();
    expect(blackSwitchModelValues("oklch", red, 0)).toBeNull();
    expect(blackSwitchModelValues("ypbpr", red, 0)).toBeNull();
    expect(blackSwitchModelValues("hwb", red, 0)).toBeNull();
  });

  it("treats sub-one channel values as black", () => {
    expect(blackSwitchModelValues("hsl", { r: 0.5, g: 0, b: 0.9, a: 255 }, 0)).toEqual([0, 100, 50, 255]);
    expect(blackSwitchModelValues("hsl", { r: 1, g: 0, b: 0, a: 255 }, 0)).toBeNull();
  });

  it("converts back to non-black vivid colors", async () => {
    const { modelAxesToRgbBytes } = await import("../src/color/GnumarusColorModels");
    const black = { r: 0, g: 0, b: 0, a: 255 };
    for (const model of ["hsl", "okhsl", "hsv", "okhsv", "ard", "hwb", "ypbpr", "lab", "oklab", "lch", "oklch"] as const) {
      const values = blackSwitchModelValues(model, black, 0);
      expect(values).not.toBeNull();
      const rgb = modelAxesToRgbBytes(model, values ?? []);
      expect(rgb.r + rgb.g + rgb.b).toBeGreaterThan(0);
    }
  });
});

describe("GnumarusColorModels floating-point rgb", () => {
  it("round-trips bytes through unquantized 0..1 channels", () => {
    const bytes = { r: 128, g: 64, b: 255, a: 128 };
    const color = rgbBytesToRgb01(bytes);
    expect(color).toEqual({ r: 128 / 255, g: 64 / 255, b: 1 });
    expect(rgb01ToRgbaBytes(color, 128)).toEqual(bytes);
    expect(rgb01ToRgbaBytes({ r: 0.5, g: 0.25, b: 1 }, 128)).toEqual({ r: 128, g: 64, b: 255, a: 128 });
    expect(clampRgb01({ r: -0.5, g: 2, b: Number.NaN })).toEqual({ r: 0, g: 1, b: 0 });
  });

  it("converts model axes to unquantized channels and back", () => {
    const rgb = modelAxesToRgb01("hsv", [210, 37.5, 42.3, 128]);
    expect(rgb.r).toBeCloseTo(0.264375, 12);
    expect(rgb.g).toBeCloseTo(0.3436875, 12);
    expect(rgb.b).toBeCloseTo(0.423, 12);
    expect(rgb01ToRgbaBytes(rgb, 128)).toEqual({ r: 67, g: 88, b: 108, a: 128 });
    expect(modelAxesToRgbBytes("hsv", [210, 37.5, 42.3, 128])).toEqual({ r: 67, g: 88, b: 108 });
    const axes = rgb01ToModelAxes(rgb, 128, "hsv");
    expect(axes[0]).toBeCloseTo(210, 9);
    expect(axes[1]).toBeCloseTo(37.5, 9);
    expect(axes[2]).toBeCloseTo(42.3, 9);
    expect(axes[3]).toBe(128);
    expect(rgb01ToModelAxes(rgb, 128, "rgb")).toEqual([67, 88, 108, 128]);
    expect(rgb01ToModelAxes({ r: 1, g: 0, b: 0 }, 128, "hsl")).toEqual([0, 100, 50, 128]);
  });

  it("keeps hue and saturation stable across values without byte quantization", () => {
    const rgb = modelAxesToRgb01("hsv", [210, 37.5, 0.1, 255]);
    const hsv = rgb01ToHsv(rgb.r, rgb.g, rgb.b);
    expect(hsv.h).toBeCloseTo(210, 5);
    expect(hsv.s).toBeCloseTo(0.375, 5);
    expect(hsv.v).toBeCloseTo(0.001, 8);
    for (const value of [100, 50, 10, 1, 0.1]) {
      const rgbValue = modelAxesToRgb01("hsv", [210, 37.5, value, 255]);
      const back = rgb01ToHsv(rgbValue.r, rgbValue.g, rgbValue.b);
      expect(back.h).toBeCloseTo(210, 6);
      expect(back.s).toBeCloseTo(0.375, 6);
    }
  });
});

describe("color harmonies", () => {
  const red = { r: 255, g: 0, b: 0, a: 255 };
  const hexes = (colors: Array<{ r: number; g: number; b: number; a: number }>): string[] =>
    colors.map((color) => rgbaBytesToHex(color));

  it("exposes the harmony ids in dropdown order and validates them", () => {
    expect(GNUMARUS_COLOR_HARMONY_IDS).toEqual([
      "off",
      "complementary",
      "analogous",
      "triadic",
      "splitComplementary",
      "tetradic",
      "square",
      "monochromatic",
    ]);
    expect(isColorHarmonyId("off")).toBe(true);
    expect(isColorHarmonyId("triadic")).toBe(true);
    expect(isColorHarmonyId("nope")).toBe(false);
    expect(isColorHarmonyId(null)).toBe(false);
  });

  it("returns no colors when harmony is off", () => {
    expect(colorHarmonyColors(red, "off")).toEqual([]);
  });

  it("computes each hue harmony with the anchor first", () => {
    expect(hexes(colorHarmonyColors(red, "complementary"))).toEqual(["#ff0000", "#00ffff"]);
    expect(hexes(colorHarmonyColors(red, "analogous"))).toEqual(["#ff0000", "#ff8000", "#ff0080"]);
    expect(hexes(colorHarmonyColors(red, "triadic"))).toEqual(["#ff0000", "#00ff00", "#0000ff"]);
    expect(hexes(colorHarmonyColors(red, "splitComplementary"))).toEqual(["#ff0000", "#00ff80", "#0080ff"]);
    expect(hexes(colorHarmonyColors(red, "tetradic"))).toEqual(["#ff0000", "#ffff00", "#00ffff", "#0000ff"]);
    expect(hexes(colorHarmonyColors(red, "square"))).toEqual(["#ff0000", "#80ff00", "#00ffff", "#8000ff"]);
  });

  it("produces four distinct monochromatic tones anchored on the current lightness", () => {
    const redTones = hexes(colorHarmonyColors(red, "monochromatic"));
    expect(redTones).toEqual(["#ff0000", "#ff8080", "#800000", "#ff4040"]);
    expect(new Set(redTones).size).toBe(4);

    const whiteTones = hexes(colorHarmonyColors({ r: 255, g: 255, b: 255, a: 255 }, "monochromatic"));
    expect(whiteTones).toHaveLength(4);
    expect(whiteTones[0]).toBe("#ffffff");
    expect(new Set(whiteTones).size).toBe(4);

    const blackTones = hexes(colorHarmonyColors({ r: 0, g: 0, b: 0, a: 255 }, "monochromatic"));
    expect(blackTones).toHaveLength(4);
    expect(blackTones[0]).toBe("#000000");
    expect(new Set(blackTones).size).toBe(4);
  });

  it("preserves alpha on every derived color and clamps out-of-range bytes", () => {
    expect(hexes(colorHarmonyColors({ r: 255, g: 0, b: 0, a: 128 }, "complementary"))).toEqual([
      "#ff000080",
      "#00ffff80",
    ]);
    expect(hexes(colorHarmonyColors({ r: 255, g: 0, b: 0, a: 128 }, "monochromatic"))).toEqual([
      "#ff000080",
      "#ff808080",
      "#80000080",
      "#ff404080",
    ]);
    expect(hexes(colorHarmonyColors({ r: 300, g: -20, b: 0, a: 300 }, "complementary"))).toEqual([
      "#ff0000",
      "#00ffff",
    ]);
  });
});
