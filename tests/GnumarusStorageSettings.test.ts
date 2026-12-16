import { describe, expect, it } from "vitest";
import {
  clampAvifSpeed,
  clampBrushQuality,
  clampJxlEffort,
  clampStoragePngLevel,
  clampStorageQuality,
  clampWebpEffortLevel,
  clampWebpMethod,
  clampWebpNearLossless,
  DEFAULT_STORAGE_SETTINGS,
  GNUMARUS_MAX_AVIF_SPEED,
  GNUMARUS_MAX_JXL_EFFORT,
  GNUMARUS_MAX_WEBP_METHOD,
  GNUMARUS_MAX_WEBP_EFFORT_LEVEL,
  GNUMARUS_MAX_WEBP_NEAR_LOSSLESS,
  GNUMARUS_MAX_STORAGE_PNG_LEVEL,
  GNUMARUS_MAX_STORAGE_QUALITY,
  GNUMARUS_MIN_AVIF_SPEED,
  GNUMARUS_MIN_JXL_EFFORT,
  GNUMARUS_MIN_WEBP_METHOD,
  GNUMARUS_MIN_WEBP_EFFORT_LEVEL,
  GNUMARUS_MIN_WEBP_NEAR_LOSSLESS,
  GNUMARUS_MIN_STORAGE_PNG_LEVEL,
  GNUMARUS_MIN_STORAGE_QUALITY,
  parseStorageFormat,
  parseProjectFileFormat,
  parseSvgStorage,
  parseModelLighting,
  parseTextStorage,
  parseStorageSettings,
  serializeStorageSettings,
  GnumarusStorageSettingsError,
} from "../src/settings/GnumarusStorageSettings";

describe("GnumarusStorageSettings", () => {
  it("defaults to WebP lossless with shared lossy quality 95, PNG level 9, JXL encoding effort 1, AVIF encoding speed 10, WebP method 4, effort level 6, near lossless 100, brush JXL quality 95, zipped project file and inline text storage", () => {
    expect(DEFAULT_STORAGE_SETTINGS).toEqual({
      format: "webp",
      lossless: true,
      quality: 95,
      pngLevel: 9,
      jxlEffort: 1,
      avifSpeed: 10,
      webpMethod: 4,
      webpEffortLevel: 6,
      webpNearLossless: 100,
      brushQuality: 95,
      projectFile: "gpa",
      textStorage: "embedded",
      svgStorage: "compressed",
      modelLighting: "unlit",
    });
    expect(GNUMARUS_MIN_STORAGE_QUALITY).toBe(0);
    expect(GNUMARUS_MAX_STORAGE_QUALITY).toBe(100);
    expect(GNUMARUS_MIN_STORAGE_PNG_LEVEL).toBe(0);
    expect(GNUMARUS_MAX_STORAGE_PNG_LEVEL).toBe(9);
    expect(GNUMARUS_MIN_JXL_EFFORT).toBe(1);
    expect(GNUMARUS_MAX_JXL_EFFORT).toBe(10);
    expect(GNUMARUS_MIN_AVIF_SPEED).toBe(0);
    expect(GNUMARUS_MAX_AVIF_SPEED).toBe(10);
    expect(GNUMARUS_MIN_WEBP_METHOD).toBe(0);
    expect(GNUMARUS_MAX_WEBP_METHOD).toBe(6);
    expect(GNUMARUS_MIN_WEBP_EFFORT_LEVEL).toBe(0);
    expect(GNUMARUS_MAX_WEBP_EFFORT_LEVEL).toBe(9);
    expect(GNUMARUS_MIN_WEBP_NEAR_LOSSLESS).toBe(0);
    expect(GNUMARUS_MAX_WEBP_NEAR_LOSSLESS).toBe(100);
  });

  it("clamps the lossy quality to an integer 0..100", () => {
    expect(clampStorageQuality(50)).toBe(50);
    expect(clampStorageQuality(0)).toBe(0);
    expect(clampStorageQuality(100)).toBe(100);
    expect(clampStorageQuality(33.6)).toBe(33);
    expect(clampStorageQuality(-4)).toBe(0);
    expect(clampStorageQuality(101)).toBe(100);
    expect(clampStorageQuality(Number.NaN)).toBe(95);
    expect(clampStorageQuality(Number.POSITIVE_INFINITY)).toBe(95);
  });

  it("round-trips settings", () => {
    expect(serializeStorageSettings(parseStorageSettings(serializeStorageSettings(DEFAULT_STORAGE_SETTINGS)))).toBe(
      serializeStorageSettings(DEFAULT_STORAGE_SETTINGS),
    );
    expect(parseStorageSettings(JSON.stringify({ lossless: false, quality: 75 }))).toEqual({
      format: "webp",
      lossless: false,
      quality: 75,
      pngLevel: 9,
      jxlEffort: 1,
      avifSpeed: 10,
      webpMethod: 4,
      webpEffortLevel: 6,
      webpNearLossless: 100,
      brushQuality: 95,
      projectFile: "gpa",
      textStorage: "embedded",
      svgStorage: "compressed",
      modelLighting: "unlit",
    });
    expect(
      parseStorageSettings(JSON.stringify({ lossless: false, quality: 75, projectFile: "json" })),
    ).toEqual({
      format: "webp",
      lossless: false,
      quality: 75,
      pngLevel: 9,
      jxlEffort: 1,
      avifSpeed: 10,
      webpMethod: 4,
      webpEffortLevel: 6,
      webpNearLossless: 100,
      brushQuality: 95,
      projectFile: "json",
      textStorage: "embedded",
      svgStorage: "compressed",
      modelLighting: "unlit",
    });
    expect(
      parseStorageSettings(JSON.stringify({ lossless: false, quality: 75, projectFile: "rar" })),
    ).toEqual({
      format: "webp",
      lossless: false,
      quality: 75,
      pngLevel: 9,
      jxlEffort: 1,
      avifSpeed: 10,
      webpMethod: 4,
      webpEffortLevel: 6,
      webpNearLossless: 100,
      brushQuality: 95,
      projectFile: "gpa",
      textStorage: "embedded",
      svgStorage: "compressed",
      modelLighting: "unlit",
    });
    expect(
      parseStorageSettings(JSON.stringify({ format: "png", lossless: true, quality: 50, pngLevel: 3, jpgQuality: 80 })),
    ).toEqual({ format: "png", lossless: true, quality: 80, pngLevel: 3, jxlEffort: 1, avifSpeed: 10, webpMethod: 4, webpEffortLevel: 6, webpNearLossless: 100, brushQuality: 95, projectFile: "gpa", textStorage: "embedded", svgStorage: "compressed", modelLighting: "unlit" });
    expect(
      parseStorageSettings(JSON.stringify({ lossless: true, quality: 50, textStorage: "html" })),
    ).toEqual({ format: "webp", lossless: true, quality: 95, pngLevel: 9, jxlEffort: 1, avifSpeed: 10, webpMethod: 4, webpEffortLevel: 6, webpNearLossless: 100, brushQuality: 95, projectFile: "gpa", textStorage: "html", svgStorage: "compressed", modelLighting: "unlit" });
    expect(
      parseStorageSettings(JSON.stringify({ lossless: true, quality: 50, textStorage: "htmlZip" })),
    ).toEqual({ format: "webp", lossless: true, quality: 95, pngLevel: 9, jxlEffort: 1, avifSpeed: 10, webpMethod: 4, webpEffortLevel: 6, webpNearLossless: 100, brushQuality: 95, projectFile: "gpa", textStorage: "htmlZip", svgStorage: "compressed", modelLighting: "unlit" });
    expect(
      parseStorageSettings(JSON.stringify({ lossless: true, quality: 50, svgStorage: "raw" })),
    ).toEqual({ format: "webp", lossless: true, quality: 95, pngLevel: 9, jxlEffort: 1, avifSpeed: 10, webpMethod: 4, webpEffortLevel: 6, webpNearLossless: 100, brushQuality: 95, projectFile: "gpa", textStorage: "embedded", svgStorage: "raw", modelLighting: "unlit" });
    expect(
      parseStorageSettings(JSON.stringify({ lossless: true, quality: 50, svgStorage: "embedded" })),
    ).toEqual({ format: "webp", lossless: true, quality: 95, pngLevel: 9, jxlEffort: 1, avifSpeed: 10, webpMethod: 4, webpEffortLevel: 6, webpNearLossless: 100, brushQuality: 95, projectFile: "gpa", textStorage: "embedded", svgStorage: "embedded", modelLighting: "unlit" });
    expect(
      parseStorageSettings(JSON.stringify({ lossless: true, quality: 50, textStorage: "bogus" })),
    ).toEqual({ format: "webp", lossless: true, quality: 95, pngLevel: 9, jxlEffort: 1, avifSpeed: 10, webpMethod: 4, webpEffortLevel: 6, webpNearLossless: 100, brushQuality: 95, projectFile: "gpa", textStorage: "embedded", svgStorage: "compressed", modelLighting: "unlit" });
    expect(
      parseStorageSettings(JSON.stringify({ lossless: true, quality: 50, modelLighting: "lit" })),
    ).toEqual({ format: "webp", lossless: true, quality: 95, pngLevel: 9, jxlEffort: 1, avifSpeed: 10, webpMethod: 4, webpEffortLevel: 6, webpNearLossless: 100, brushQuality: 95, projectFile: "gpa", textStorage: "embedded", svgStorage: "compressed", modelLighting: "lit" });
    expect(
      parseStorageSettings(JSON.stringify({ lossless: true, quality: 50, modelLighting: "bogus" })),
    ).toEqual({ format: "webp", lossless: true, quality: 95, pngLevel: 9, jxlEffort: 1, avifSpeed: 10, webpMethod: 4, webpEffortLevel: 6, webpNearLossless: 100, brushQuality: 95, projectFile: "gpa", textStorage: "embedded", svgStorage: "compressed", modelLighting: "unlit" });
  });

  it("parses formats with a WebP fallback and clamps levels", () => {
    expect(parseStorageFormat("jpg")).toBe("jpg");
    expect(parseStorageFormat("png")).toBe("png");
    expect(parseStorageFormat("jxl")).toBe("jxl");
    expect(parseStorageFormat("webp")).toBe("webp");
    expect(parseStorageFormat("avif")).toBe("avif");
    expect(parseStorageFormat("heic")).toBe("webp");
    expect(parseStorageFormat(undefined)).toBe("webp");
    expect(parseProjectFileFormat("gpa")).toBe("gpa");
    expect(parseProjectFileFormat("json")).toBe("json");
    expect(parseProjectFileFormat("zip")).toBe("gpa");
    expect(parseProjectFileFormat(undefined)).toBe("gpa");
    expect(parseTextStorage("embedded")).toBe("embedded");
    expect(parseTextStorage("project")).toBe("embedded");
    expect(parseTextStorage("html")).toBe("html");
    expect(parseTextStorage("htmlZip")).toBe("htmlZip");
    expect(parseTextStorage("zip")).toBe("embedded");
    expect(parseTextStorage(undefined)).toBe("embedded");
    expect(parseSvgStorage("raw")).toBe("raw");
    expect(parseSvgStorage("compressed")).toBe("compressed");
    expect(parseSvgStorage("embedded")).toBe("embedded");
    expect(parseSvgStorage("zip")).toBe("compressed");
    expect(parseSvgStorage(undefined)).toBe("compressed");
    expect(parseModelLighting("unlit")).toBe("unlit");
    expect(parseModelLighting("lit")).toBe("lit");
    expect(parseModelLighting("shaded")).toBe("unlit");
    expect(parseModelLighting(undefined)).toBe("unlit");
    expect(clampStoragePngLevel(4)).toBe(4);
    expect(clampStoragePngLevel(4.9)).toBe(4);
    expect(clampStoragePngLevel(-1)).toBe(0);
    expect(clampStoragePngLevel(10)).toBe(9);
    expect(clampStoragePngLevel(Number.NaN)).toBe(9);
    expect(clampJxlEffort(1)).toBe(1);
    expect(clampJxlEffort(7)).toBe(7);
    expect(clampJxlEffort(10)).toBe(10);
    expect(clampJxlEffort(7.9)).toBe(7);
    expect(clampJxlEffort(0)).toBe(1);
    expect(clampJxlEffort(-4)).toBe(1);
    expect(clampJxlEffort(11)).toBe(10);
    expect(clampJxlEffort(Number.NaN)).toBe(1);
    expect(clampJxlEffort(Number.POSITIVE_INFINITY)).toBe(1);
    expect(clampAvifSpeed(0)).toBe(0);
    expect(clampAvifSpeed(5)).toBe(5);
    expect(clampAvifSpeed(10)).toBe(10);
    expect(clampAvifSpeed(5.9)).toBe(5);
    expect(clampAvifSpeed(-1)).toBe(0);
    expect(clampAvifSpeed(11)).toBe(10);
    expect(clampAvifSpeed(Number.NaN)).toBe(10);
    expect(clampAvifSpeed(Number.POSITIVE_INFINITY)).toBe(10);
    expect(clampWebpMethod(0)).toBe(0);
    expect(clampWebpMethod(4)).toBe(4);
    expect(clampWebpMethod(6)).toBe(6);
    expect(clampWebpMethod(6.9)).toBe(6);
    expect(clampWebpMethod(-1)).toBe(0);
    expect(clampWebpMethod(7)).toBe(6);
    expect(clampWebpMethod(Number.NaN)).toBe(4);
    expect(clampWebpEffortLevel(0)).toBe(0);
    expect(clampWebpEffortLevel(6)).toBe(6);
    expect(clampWebpEffortLevel(9)).toBe(9);
    expect(clampWebpEffortLevel(9.9)).toBe(9);
    expect(clampWebpEffortLevel(-1)).toBe(0);
    expect(clampWebpEffortLevel(10)).toBe(9);
    expect(clampWebpEffortLevel(Number.NaN)).toBe(6);
    expect(clampWebpNearLossless(0)).toBe(0);
    expect(clampWebpNearLossless(50)).toBe(50);
    expect(clampWebpNearLossless(100)).toBe(100);
    expect(clampWebpNearLossless(100.9)).toBe(100);
    expect(clampWebpNearLossless(-1)).toBe(0);
    expect(clampWebpNearLossless(101)).toBe(100);
    expect(clampWebpNearLossless(Number.NaN)).toBe(100);
  });

  it("clamps parsed quality values", () => {
    expect(parseStorageSettings(JSON.stringify({ lossless: true, quality: 250 }))).toEqual({
      format: "webp",
      lossless: true,
      quality: 100,
      pngLevel: 9,
      jxlEffort: 1,
      avifSpeed: 10,
      webpMethod: 4,
      webpEffortLevel: 6,
      webpNearLossless: 100,
      brushQuality: 95,
      projectFile: "gpa",
      textStorage: "embedded",
      svgStorage: "compressed",
      modelLighting: "unlit",
    });
    expect(parseStorageSettings(JSON.stringify({ lossless: false, quality: -1 }))).toEqual({
      format: "webp",
      lossless: false,
      quality: 0,
      pngLevel: 9,
      jxlEffort: 1,
      avifSpeed: 10,
      webpMethod: 4,
      webpEffortLevel: 6,
      webpNearLossless: 100,
      brushQuality: 95,
      projectFile: "gpa",
      textStorage: "embedded",
      svgStorage: "compressed",
      modelLighting: "unlit",
    });
    expect(parseStorageSettings(JSON.stringify({ lossless: true, quality: 50, brushQuality: 250 }))).toEqual({
      format: "webp",
      lossless: true,
      quality: 95,
      pngLevel: 9,
      jxlEffort: 1,
      avifSpeed: 10,
      webpMethod: 4,
      webpEffortLevel: 6,
      webpNearLossless: 100,
      brushQuality: 100,
      projectFile: "gpa",
      textStorage: "embedded",
      svgStorage: "compressed",
      modelLighting: "unlit",
    });
  });

  it("clamps the brush tip JXL quality to an integer 0..100", () => {
    expect(clampBrushQuality(90)).toBe(90);
    expect(clampBrushQuality(0)).toBe(0);
    expect(clampBrushQuality(101)).toBe(100);
    expect(clampBrushQuality(-1)).toBe(0);
    expect(clampBrushQuality(42.7)).toBe(42);
    expect(clampBrushQuality(Number.NaN)).toBe(95);
  });

  it("parses and serializes the JXL encoding effort 1..10 with default 1", () => {
    expect(parseStorageSettings(JSON.stringify({ lossless: true, quality: 50 })).jxlEffort).toBe(1);
    expect(parseStorageSettings(JSON.stringify({ lossless: true, quality: 50, jxlEffort: 6 })).jxlEffort).toBe(6);
    expect(parseStorageSettings(JSON.stringify({ lossless: true, quality: 50, jxlEffort: 99 })).jxlEffort).toBe(10);
    expect(parseStorageSettings(JSON.stringify({ lossless: true, quality: 50, jxlEffort: -3 })).jxlEffort).toBe(1);
    expect(parseStorageSettings(JSON.stringify({ lossless: true, quality: 50, jxlEffort: "high" })).jxlEffort).toBe(1);
    expect(serializeStorageSettings({ ...DEFAULT_STORAGE_SETTINGS, jxlEffort: 10 })).toContain('"jxlEffort": 10');
    expect(serializeStorageSettings({ ...DEFAULT_STORAGE_SETTINGS, jxlEffort: 123 })).toContain('"jxlEffort": 10');
  });

  it("parses and serializes the AVIF encoding speed 0..10 with default 10", () => {
    expect(parseStorageSettings(JSON.stringify({ lossless: true, quality: 50 })).avifSpeed).toBe(10);
    expect(parseStorageSettings(JSON.stringify({ lossless: true, quality: 50, avifSpeed: 0 })).avifSpeed).toBe(0);
    expect(parseStorageSettings(JSON.stringify({ lossless: true, quality: 50, avifSpeed: 4 })).avifSpeed).toBe(4);
    expect(parseStorageSettings(JSON.stringify({ lossless: true, quality: 50, avifSpeed: 99 })).avifSpeed).toBe(10);
    expect(parseStorageSettings(JSON.stringify({ lossless: true, quality: 50, avifSpeed: -5 })).avifSpeed).toBe(0);
    expect(parseStorageSettings(JSON.stringify({ lossless: true, quality: 50, avifSpeed: "fast" })).avifSpeed).toBe(10);
    expect(serializeStorageSettings({ ...DEFAULT_STORAGE_SETTINGS, avifSpeed: 3 })).toContain('"avifSpeed": 3');
    expect(serializeStorageSettings({ ...DEFAULT_STORAGE_SETTINGS, avifSpeed: 123 })).toContain('"avifSpeed": 10');
  });

  it("parses and serializes the WebP method, effort level and near lossless", () => {
    const defaults = parseStorageSettings(JSON.stringify({ lossless: true, quality: 50 }));
    expect(defaults.webpMethod).toBe(4);
    expect(defaults.webpEffortLevel).toBe(6);
    expect(defaults.webpNearLossless).toBe(100);
    const custom = parseStorageSettings(
      JSON.stringify({ lossless: true, quality: 50, webpMethod: 6, webpEffortLevel: 9, webpNearLossless: 50 }),
    );
    expect([custom.webpMethod, custom.webpEffortLevel, custom.webpNearLossless]).toEqual([6, 9, 50]);
    const clamped = parseStorageSettings(
      JSON.stringify({ lossless: true, quality: 50, webpMethod: 99, webpEffortLevel: -3, webpNearLossless: 250 }),
    );
    expect([clamped.webpMethod, clamped.webpEffortLevel, clamped.webpNearLossless]).toEqual([6, 0, 100]);
    const bogus = parseStorageSettings(
      JSON.stringify({ lossless: true, quality: 50, webpMethod: "fast", webpEffortLevel: "max", webpNearLossless: "off" }),
    );
    expect([bogus.webpMethod, bogus.webpEffortLevel, bogus.webpNearLossless]).toEqual([4, 6, 100]);
    const serialized = serializeStorageSettings({
      ...DEFAULT_STORAGE_SETTINGS,
      webpMethod: 1,
      webpEffortLevel: 9,
      webpNearLossless: 25,
    });
    expect(serialized).toContain('"webpMethod": 1');
    expect(serialized).toContain('"webpEffortLevel": 9');
    expect(serialized).toContain('"webpNearLossless": 25');
  });

  it("migrates the legacy split quality settings into the unified lossy quality", () => {
    // Untouched legacy stores (shared 50 + JPEG 95) land on the new default.
    expect(
      parseStorageSettings(JSON.stringify({ lossless: true, quality: 50, jpgQuality: 95 })).quality,
    ).toBe(95);
    // A customized shared quality wins over a customized JPEG quality.
    expect(
      parseStorageSettings(JSON.stringify({ lossless: false, quality: 10, jpgQuality: 80 })).quality,
    ).toBe(10);
    // A customized JPEG-only quality is preserved.
    expect(parseStorageSettings(JSON.stringify({ lossless: true, quality: 50, jpgQuality: 80 })).quality).toBe(
      80,
    );
    expect(parseStorageSettings(JSON.stringify({ lossless: true, jpgQuality: 80 })).quality).toBe(80);
    // Out-of-range legacy values still clamp.
    expect(parseStorageSettings(JSON.stringify({ lossless: true, quality: 50, jpgQuality: 250 })).quality).toBe(
      100,
    );
    // Serialized output no longer carries the legacy field.
    expect(serializeStorageSettings(DEFAULT_STORAGE_SETTINGS)).not.toContain("jpgQuality");
  });

  it("rejects invalid settings", () => {
    expect(() => parseStorageSettings("not json")).toThrow(GnumarusStorageSettingsError);
    expect(() => parseStorageSettings("{}")).toThrow(GnumarusStorageSettingsError);
    expect(() => parseStorageSettings(JSON.stringify({ lossless: "yes", quality: 50 }))).toThrow(
      GnumarusStorageSettingsError,
    );
    expect(() => parseStorageSettings(JSON.stringify({ lossless: true, quality: "high" }))).toThrow(
      GnumarusStorageSettingsError,
    );
  });
});
