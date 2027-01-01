import { describe, expect, it } from "vitest";
import {
  BRUSH_PRESET_STORAGE_KEY,
  BUILT_IN_BRUSH_PRESETS,
  displayBrushPresetName,
  GnumarusBrushPresetError,
  parseBrushPreset,
  parseBrushPresetList,
  serializeBrushPreset,
  serializeBrushPresetList,
} from "../src/canvas/GnumarusBrushPresets";

describe("GnumarusBrushPresets", () => {
  it("round-trips a preset through JSON", () => {
    const preset = BUILT_IN_BRUSH_PRESETS[1];
    if (preset === undefined) {
      throw new Error("missing built-in preset");
    }
    const parsed = parseBrushPreset(serializeBrushPreset(preset));
    expect(parsed).toEqual(preset);
  });

  it("ships valid built-ins", () => {
    expect(BRUSH_PRESET_STORAGE_KEY).toBe("gnumarus.brushPresets.v1");
    expect(BUILT_IN_BRUSH_PRESETS.length).toBeGreaterThanOrEqual(5);
    const names = BUILT_IN_BRUSH_PRESETS.map((preset) => preset.name);
    expect(new Set(names).size).toBe(names.length);
    for (const preset of BUILT_IN_BRUSH_PRESETS) {
      expect(parseBrushPreset(serializeBrushPreset(preset))).toEqual(preset);
    }
  });

  it("ships the extended preset set", () => {
    const names = BUILT_IN_BRUSH_PRESETS.map((preset) => preset.name);
    for (const expected of [
      "Pixel Hard",
      "Pixel Hard (Pressure = Size)",
      "Soft Round",
      "Chalk",
      "Ink",
      "Airbrush",
      "Smudge",
      "Eraser Hard",
      "Eraser Soft",
      "Glaze",
      "Dry Brush",
      "Charcoal",
      "Blender",
      "Spray",
      "Chisel Marker",
      "Velocity Ink",
      "Tilt Brush",
      "Pixel Spray",
      "Pixel Spray (Pressure = Size)",
      "Pixel Dither",
      "Palette Shade",
      "Pencil",
    ]) {
      expect(names).toContain(expected);
    }
  });

  it("lists pixel-art brushes first", () => {
    const names = BUILT_IN_BRUSH_PRESETS.map((preset) => preset.name);
    expect(names.slice(0, 6)).toEqual([
      "Pixel Hard",
      "Pixel Hard (Pressure = Size)",
      "Pixel Spray",
      "Pixel Spray (Pressure = Size)",
      "Pixel Dither",
      "Palette Shade",
    ]);
  });

  it("ships Soft Round as a dense wash preset with pressure opacity", () => {
    const preset = BUILT_IN_BRUSH_PRESETS.find((entry) => entry.name === "Soft Round");
    if (preset === undefined) {
      throw new Error("missing Soft Round preset");
    }
    expect(preset.brushTipKind).toBe("soft");
    expect(preset.brushHardness).toBe(0.5);
    expect(preset.brushSpacing).toBe(0.1);
    expect(preset.brushFlow).toBe(1);
    expect(preset.pressureResponse).toBe("opacity");
    expect(preset.accumulate).toBe(false);
  });

  it("ships Pencil with bundled tip textures and Krita-like graphite parameters", () => {
    const preset = BUILT_IN_BRUSH_PRESETS.find((entry) => entry.name === "Pencil");
    if (preset === undefined) {
      throw new Error("missing Pencil preset");
    }
    expect(preset.brushSize).toBe(4);
    expect(preset.brushSizeMin).toBe(4);
    expect(preset.brushTipKind).toBe("image");
    expect(preset.brushTipTexture).toBe("pencil-texture");
    expect(preset.dualTipTexture).toBe("circle-mask");
    expect(preset.pressureResponse).toBe("opacity");
    expect(preset.pressureAlphaCurve).toBe("soft");
    expect(preset.brushSpacing).toBe(0.2);
    expect(preset.brushFlow).toBe(0.4);
    expect(preset.paintScatter).toBe(0.09);
    expect(preset.paintScatterBothAxes).toBe(true);
    expect(preset.tipAngleMode).toBe("direction");
    expect(preset.paintDualScale).toBe(1);
    expect(preset.paintDualStrength).toBe(1);
    expect(preset.accumulate).toBe(true);
    expect(parseBrushPreset(serializeBrushPreset(preset))).toEqual(preset);
  });

  it("ships Airbrush as a dense, full-soft wash preset with pressure opacity", () => {
    const preset = BUILT_IN_BRUSH_PRESETS.find((entry) => entry.name === "Airbrush");
    if (preset === undefined) {
      throw new Error("missing Airbrush preset");
    }
    expect(preset.brushTipKind).toBe("soft");
    expect(preset.brushHardness).toBe(0);
    expect(preset.brushSpacing).toBe(0.1);
    expect(preset.brushFlow).toBe(0.25);
    expect(preset.pressureResponse).toBe("opacity");
    expect(preset.airbrushRate).toBe(120);
    expect(preset.accumulate).toBe(false);
  });

  it("ships Eraser Soft as a full-soft wash eraser with pressure size+opacity", () => {
    const preset = BUILT_IN_BRUSH_PRESETS.find((entry) => entry.name === "Eraser Soft");
    if (preset === undefined) {
      throw new Error("missing Eraser Soft preset");
    }
    expect(preset.blendMode).toBe("eraser");
    expect(preset.brushTipKind).toBe("soft");
    expect(preset.brushHardness).toBe(0);
    expect(preset.brushSpacing).toBe(0.1);
    expect(preset.brushFlow).toBe(1);
    expect(preset.pressureResponse).toBe("size+opacity");
    expect(preset.pressureSizeCurve).toBe("soft");
    expect(preset.pressureAlphaCurve).toBe("linear");
    expect(preset.accumulate).toBe(false);
  });

  it("ships Pixel Hard (Pressure = Size) as a size-response Pixel Hard", () => {
    const preset = BUILT_IN_BRUSH_PRESETS.find((entry) => entry.name === "Pixel Hard (Pressure = Size)");
    if (preset === undefined) {
      throw new Error("missing size-response Pixel Hard preset");
    }
    const hard = BUILT_IN_BRUSH_PRESETS.find((entry) => entry.name === "Pixel Hard");
    if (hard === undefined) {
      throw new Error("missing Pixel Hard preset");
    }
    expect(preset.brushSize).toBe(8);
    expect(preset.brushSizeMin).toBe(1);
    expect(preset.pressureResponse).toBe("size");
    expect(preset.labelPt).toBe("Pixel duro (pressão = tamanho)");
    expect(preset.labelEs).toBe("Píxel duro (presión = tamaño)");
    expect(preset.labelFr).toBe("Pixel dur (pression = taille)");
    expect(preset.labelDe).toBe("Harter Pixel (Druck = Größe)");
    expect(preset.labelIt).toBe("Pixel duro (pressione = dimensione)");
    expect(preset.labelUk).toBe("Твердий піксель (натиск = розмір)");
    expect(preset.labelRu).toBe("Твёрдый пиксель (нажатие = размер)");
    expect(preset.labelZhHans).toBe("硬像素（压力 = 大小）");
    expect(preset.labelJa).toBe("ハードピクセル（筆圧 = サイズ）");
    expect(preset.labelKo).toBe("하드 픽셀(필압 = 크기)");
    expect(preset.labelAr).toBe("بكسل صلب (الضغط = الحجم)");
    expect(preset.labelHi).toBe("हार्ड पिक्सेल (दबाव = आकार)");
    expect({ ...preset, name: hard.name, labelPt: hard.labelPt, labelEs: hard.labelEs, labelFr: hard.labelFr, labelDe: hard.labelDe, labelIt: hard.labelIt, labelUk: hard.labelUk, labelRu: hard.labelRu, labelZhHans: hard.labelZhHans, labelJa: hard.labelJa, labelKo: hard.labelKo, labelAr: hard.labelAr, labelHi: hard.labelHi, pressureResponse: hard.pressureResponse, brushSize: hard.brushSize, brushSizeMin: hard.brushSizeMin }).toEqual(hard);
    expect(displayBrushPresetName(preset, "pt-BR")).toBe("Pixel duro (pressão = tamanho)");
    expect(displayBrushPresetName(preset, "es")).toBe("Píxel duro (presión = tamaño)");
    expect(displayBrushPresetName(preset, "fr")).toBe("Pixel dur (pression = taille)");
    expect(displayBrushPresetName(preset, "de")).toBe("Harter Pixel (Druck = Größe)");
    expect(displayBrushPresetName(preset, "it")).toBe("Pixel duro (pressione = dimensione)");
    expect(displayBrushPresetName(preset, "uk")).toBe("Твердий піксель (натиск = розмір)");
    expect(displayBrushPresetName(preset, "ru")).toBe("Твёрдый пиксель (нажатие = размер)");
    expect(displayBrushPresetName(preset, "zh-Hans")).toBe("硬像素（压力 = 大小）");
    expect(displayBrushPresetName(preset, "ja")).toBe("ハードピクセル（筆圧 = サイズ）");
    expect(displayBrushPresetName(preset, "ko")).toBe("하드 픽셀(필압 = 크기)");
    expect(displayBrushPresetName(preset, "ar")).toBe("بكسل صلب (الضغط = الحجم)");
    expect(displayBrushPresetName(preset, "hi")).toBe("हार्ड पिक्सेल (दबाव = आकार)");
    expect(parseBrushPreset(serializeBrushPreset(preset))).toEqual(preset);
  });

  it("ships Pixel Spray (Pressure = Size) as a size-response Pixel Spray", () => {
    const preset = BUILT_IN_BRUSH_PRESETS.find((entry) => entry.name === "Pixel Spray (Pressure = Size)");
    if (preset === undefined) {
      throw new Error("missing size-response Pixel Spray preset");
    }
    const spray = BUILT_IN_BRUSH_PRESETS.find((entry) => entry.name === "Pixel Spray");
    if (spray === undefined) {
      throw new Error("missing Pixel Spray preset");
    }
    expect(preset.brushSize).toBe(8);
    expect(preset.brushSizeMin).toBe(1);
    expect(preset.pressureResponse).toBe("size");
    expect(preset.labelPt).toBe("Spray de pixels (pressão = tamanho)");
    expect(preset.labelEs).toBe("Rociado de píxeles (presión = tamaño)");
    expect(preset.labelFr).toBe("Vaporisation de pixels (pression = taille)");
    expect(preset.labelDe).toBe("Pixel-Spray (Druck = Größe)");
    expect(preset.labelIt).toBe("Spruzzo di pixel (pressione = dimensione)");
    expect(preset.labelUk).toBe("Розпилення пікселів (натиск = розмір)");
    expect(preset.labelRu).toBe("Распыление пикселей (нажатие = размер)");
    expect(preset.labelZhHans).toBe("像素喷雾（压力 = 大小）");
    expect(preset.labelJa).toBe("ピクセルスプレー（筆圧 = サイズ）");
    expect(preset.labelKo).toBe("픽셀 스프레이(필압 = 크기)");
    expect(preset.labelAr).toBe("رش البكسل (الضغط = الحجم)");
    expect(preset.labelHi).toBe("पिक्सेल स्प्रे (दबाव = आकार)");
    expect({ ...preset, name: spray.name, labelPt: spray.labelPt, labelEs: spray.labelEs, labelFr: spray.labelFr, labelDe: spray.labelDe, labelIt: spray.labelIt, labelUk: spray.labelUk, labelRu: spray.labelRu, labelZhHans: spray.labelZhHans, labelJa: spray.labelJa, labelKo: spray.labelKo, labelAr: spray.labelAr, labelHi: spray.labelHi, pressureResponse: spray.pressureResponse, brushSizeMin: spray.brushSizeMin }).toEqual(spray);
    expect(displayBrushPresetName(preset, "pt-BR")).toBe("Spray de pixels (pressão = tamanho)");
    expect(displayBrushPresetName(preset, "es")).toBe("Rociado de píxeles (presión = tamaño)");
    expect(displayBrushPresetName(preset, "fr")).toBe("Vaporisation de pixels (pression = taille)");
    expect(displayBrushPresetName(preset, "de")).toBe("Pixel-Spray (Druck = Größe)");
    expect(displayBrushPresetName(preset, "it")).toBe("Spruzzo di pixel (pressione = dimensione)");
    expect(displayBrushPresetName(preset, "uk")).toBe("Розпилення пікселів (натиск = розмір)");
    expect(displayBrushPresetName(preset, "ru")).toBe("Распыление пикселей (нажатие = размер)");
    expect(displayBrushPresetName(preset, "zh-Hans")).toBe("像素喷雾（压力 = 大小）");
    expect(displayBrushPresetName(preset, "ja")).toBe("ピクセルスプレー（筆圧 = サイズ）");
    expect(displayBrushPresetName(preset, "ko")).toBe("픽셀 스프레이(필압 = 크기)");
    expect(displayBrushPresetName(preset, "ar")).toBe("رش البكسل (الضغط = الحجم)");
    expect(displayBrushPresetName(preset, "hi")).toBe("पिक्सेल स्प्रे (दबाव = आकार)");
    expect(parseBrushPreset(serializeBrushPreset(preset))).toEqual(preset);
  });

  it("round-trips the localized labels", () => {
    const preset = BUILT_IN_BRUSH_PRESETS[0];
    if (preset === undefined) {
      throw new Error("missing built-in preset");
    }
    const parsed = parseBrushPreset(serializeBrushPreset(preset));
    expect(parsed.labelPt).toBe(preset.labelPt);
    expect(parsed.labelEs).toBe(preset.labelEs);
    expect(parsed.labelFr).toBe(preset.labelFr);
    expect(parsed.labelDe).toBe(preset.labelDe);
    expect(parsed.labelIt).toBe(preset.labelIt);
    expect(parsed.labelUk).toBe(preset.labelUk);
    expect(parsed.labelRu).toBe(preset.labelRu);
    expect(parsed.labelZhHans).toBe(preset.labelZhHans);
    expect(parsed.labelJa).toBe(preset.labelJa);
    expect(parsed.labelKo).toBe(preset.labelKo);
    expect(parsed.labelAr).toBe(preset.labelAr);
    expect(parsed.labelHi).toBe(preset.labelHi);
    const without = JSON.parse(serializeBrushPreset(preset)) as Record<string, unknown>;
    delete without["labelPt"];
    delete without["labelEs"];
    delete without["labelFr"];
    delete without["labelDe"];
    delete without["labelIt"];
    delete without["labelUk"];
    delete without["labelRu"];
    delete without["labelZhHans"];
    delete without["labelJa"];
    delete without["labelKo"];
    delete without["labelAr"];
    delete without["labelHi"];
    expect(parseBrushPreset(JSON.stringify(without)).labelPt).toBeUndefined();
    expect(parseBrushPreset(JSON.stringify(without)).labelEs).toBeUndefined();
    expect(parseBrushPreset(JSON.stringify(without)).labelFr).toBeUndefined();
    expect(parseBrushPreset(JSON.stringify(without)).labelDe).toBeUndefined();
    expect(parseBrushPreset(JSON.stringify(without)).labelIt).toBeUndefined();
    expect(parseBrushPreset(JSON.stringify(without)).labelUk).toBeUndefined();
    expect(parseBrushPreset(JSON.stringify(without)).labelRu).toBeUndefined();
    expect(parseBrushPreset(JSON.stringify(without)).labelZhHans).toBeUndefined();
    expect(parseBrushPreset(JSON.stringify(without)).labelJa).toBeUndefined();
    expect(parseBrushPreset(JSON.stringify(without)).labelKo).toBeUndefined();
    expect(parseBrushPreset(JSON.stringify(without)).labelAr).toBeUndefined();
    expect(parseBrushPreset(JSON.stringify(without)).labelHi).toBeUndefined();
    expect(() => parseBrushPreset(JSON.stringify({ ...without, labelPt: "" }))).toThrow(
      GnumarusBrushPresetError,
    );
    expect(() => parseBrushPreset(JSON.stringify({ ...without, labelEs: "" }))).toThrow(
      GnumarusBrushPresetError,
    );
    expect(() => parseBrushPreset(JSON.stringify({ ...without, labelFr: "" }))).toThrow(
      GnumarusBrushPresetError,
    );
    expect(() => parseBrushPreset(JSON.stringify({ ...without, labelDe: "" }))).toThrow(
      GnumarusBrushPresetError,
    );
    expect(() => parseBrushPreset(JSON.stringify({ ...without, labelIt: "" }))).toThrow(
      GnumarusBrushPresetError,
    );
    expect(() => parseBrushPreset(JSON.stringify({ ...without, labelUk: "" }))).toThrow(
      GnumarusBrushPresetError,
    );
    expect(() => parseBrushPreset(JSON.stringify({ ...without, labelRu: "" }))).toThrow(
      GnumarusBrushPresetError,
    );
    expect(() => parseBrushPreset(JSON.stringify({ ...without, labelZhHans: "" }))).toThrow(
      GnumarusBrushPresetError,
    );
    expect(() => parseBrushPreset(JSON.stringify({ ...without, labelJa: "" }))).toThrow(
      GnumarusBrushPresetError,
    );
    expect(() => parseBrushPreset(JSON.stringify({ ...without, labelKo: "" }))).toThrow(
      GnumarusBrushPresetError,
    );
    expect(() => parseBrushPreset(JSON.stringify({ ...without, labelAr: "" }))).toThrow(
      GnumarusBrushPresetError,
    );
    expect(() => parseBrushPreset(JSON.stringify({ ...without, labelHi: "" }))).toThrow(
      GnumarusBrushPresetError,
    );
  });

  it("shows localized labels only in their locale with fallback to the name", () => {
    for (const preset of BUILT_IN_BRUSH_PRESETS) {
      expect(preset.labelPt).toBeTruthy();
      expect(preset.labelEs).toBeTruthy();
      expect(preset.labelFr).toBeTruthy();
      expect(preset.labelDe).toBeTruthy();
      expect(preset.labelIt).toBeTruthy();
      expect(preset.labelUk).toBeTruthy();
      expect(preset.labelRu).toBeTruthy();
      expect(preset.labelZhHans).toBeTruthy();
      expect(preset.labelJa).toBeTruthy();
      expect(preset.labelKo).toBeTruthy();
      expect(preset.labelAr).toBeTruthy();
      expect(preset.labelHi).toBeTruthy();
      expect(displayBrushPresetName(preset, "pt-BR")).toBe(preset.labelPt);
      expect(displayBrushPresetName(preset, "es")).toBe(preset.labelEs);
      expect(displayBrushPresetName(preset, "fr")).toBe(preset.labelFr);
      expect(displayBrushPresetName(preset, "de")).toBe(preset.labelDe);
      expect(displayBrushPresetName(preset, "it")).toBe(preset.labelIt);
      expect(displayBrushPresetName(preset, "uk")).toBe(preset.labelUk);
      expect(displayBrushPresetName(preset, "ru")).toBe(preset.labelRu);
      expect(displayBrushPresetName(preset, "zh-Hans")).toBe(preset.labelZhHans);
      expect(displayBrushPresetName(preset, "ja")).toBe(preset.labelJa);
      expect(displayBrushPresetName(preset, "ko")).toBe(preset.labelKo);
      expect(displayBrushPresetName(preset, "ar")).toBe(preset.labelAr);
      expect(displayBrushPresetName(preset, "hi")).toBe(preset.labelHi);
      expect(displayBrushPresetName(preset, "en")).toBe(preset.name);
    }
    const first = BUILT_IN_BRUSH_PRESETS[0];
    if (first === undefined) {
      throw new Error("missing built-in preset");
    }
    const custom = { ...first };
    delete custom.labelPt;
    delete custom.labelEs;
    delete custom.labelFr;
    delete custom.labelDe;
    delete custom.labelIt;
    delete custom.labelUk;
    delete custom.labelRu;
    delete custom.labelZhHans;
    delete custom.labelJa;
    delete custom.labelKo;
    delete custom.labelAr;
    delete custom.labelHi;
    expect(displayBrushPresetName(custom, "pt-BR")).toBe(custom.name);
    expect(displayBrushPresetName(custom, "es")).toBe(custom.name);
    expect(displayBrushPresetName(custom, "fr")).toBe(custom.name);
    expect(displayBrushPresetName(custom, "de")).toBe(custom.name);
    expect(displayBrushPresetName(custom, "it")).toBe(custom.name);
    expect(displayBrushPresetName(custom, "uk")).toBe(custom.name);
    expect(displayBrushPresetName(custom, "ru")).toBe(custom.name);
    expect(displayBrushPresetName(custom, "zh-Hans")).toBe(custom.name);
    expect(displayBrushPresetName(custom, "ja")).toBe(custom.name);
    expect(displayBrushPresetName(custom, "ko")).toBe(custom.name);
    expect(displayBrushPresetName(custom, "ar")).toBe(custom.name);
    expect(displayBrushPresetName(custom, "hi")).toBe(custom.name);
    expect(displayBrushPresetName(custom, "en")).toBe(custom.name);
  });

  it("round-trips brush-bar parameters and keeps them optional for legacy presets", () => {
    const first = BUILT_IN_BRUSH_PRESETS[0];
    if (first === undefined) {
      throw new Error("missing built-in preset");
    }
    expect(parseBrushPreset(serializeBrushPreset(first))).toEqual(first);
    const loaded = parseBrushPreset(serializeBrushPreset(first));
    expect(loaded.brushAngle).toBeUndefined();
    expect(loaded.brushAntialias).toBeUndefined();
    expect(loaded.brushPixelPerfect).toBeUndefined();
    expect(loaded.brushSource).toBeUndefined();
    expect(loaded.selectionBrushMode).toBeUndefined();
    expect(loaded.stabilizerMode).toBeUndefined();
    expect(loaded.ropeLength).toBeUndefined();
    expect(loaded.followStrength).toBeUndefined();

    const extended = {
      ...first,
      brushAngle: 42,
      brushAntialias: true,
      brushPixelPerfect: true,
      brushSource: "selection" as const,
      selectionBrushMode: "origin" as const,
      stabilizerMode: "follow" as const,
      ropeLength: 33,
      followStrength: 77,
    };
    expect(parseBrushPreset(serializeBrushPreset(extended))).toEqual(extended);
    const withBadAngle = JSON.stringify({ ...extended, brushAngle: 181 });
    expect(() => parseBrushPreset(withBadAngle)).toThrow(GnumarusBrushPresetError);
    const withBadBoolean = JSON.stringify({ ...extended, brushAntialias: "yes" });
    expect(() => parseBrushPreset(withBadBoolean)).toThrow(GnumarusBrushPresetError);
    const withBadSource = JSON.stringify({ ...extended, brushSource: "bogus" });
    expect(() => parseBrushPreset(withBadSource)).toThrow(GnumarusBrushPresetError);
    const withBadStabilizer = JSON.stringify({ ...extended, stabilizerMode: "magic" });
    expect(() => parseBrushPreset(withBadStabilizer)).toThrow(GnumarusBrushPresetError);
    const withBadRope = JSON.stringify({ ...extended, ropeLength: 0 });
    expect(() => parseBrushPreset(withBadRope)).toThrow(GnumarusBrushPresetError);
  });

  it("fills pixel-art defaults for older preset files", () => {
    const legacy = JSON.stringify({
      version: 1,
      name: "Legacy",
      brushSize: 4,
      brushShape: "circle",
      brushTipKind: "pixel",
      brushHardness: 0.5,
      brushSpacing: 0.15,
      brushFlow: 1,
      pressureResponse: "none",
      pressureSizeCurve: "linear",
      pressureAlphaCurve: "linear",
      paintFuzzy: 0,
      paintGrainStrength: 0,
      paintGrainScale: 8,
      tiltSizeAmount: 0,
      speedFadeAmount: 0,
      tipAngleMode: "none",
      airbrushRate: 0,
      smudgeRate: 0,
      smudgeWet: 0,
      paintDualScale: 1,
      paintDualStrength: 1,
      blendMode: "normal",
      accumulate: true,
    });
    expect(parseBrushPreset(legacy)).toMatchObject({
      pixelSprayDensity: 1,
      brushDither: false,
      brushColorMode: "solid",
    });
    expect(() => parseBrushPreset(JSON.stringify({ ...JSON.parse(legacy), pixelSprayDensity: 5 }))).toThrow(
      GnumarusBrushPresetError,
    );
  });

  it("defaults shade direction to forward and rejects bad values", () => {
    const base = {
      version: 1,
      name: "Legacy",
      brushSize: 4,
      brushShape: "circle",
      brushTipKind: "pixel",
      brushHardness: 0.5,
      brushSpacing: 0.15,
      brushFlow: 1,
      pressureResponse: "none",
      pressureSizeCurve: "linear",
      pressureAlphaCurve: "linear",
      paintFuzzy: 0,
      paintGrainStrength: 0,
      paintGrainScale: 8,
      tiltSizeAmount: 0,
      speedFadeAmount: 0,
      tipAngleMode: "none",
      airbrushRate: 0,
      smudgeRate: 0,
      smudgeWet: 0,
      paintDualScale: 1,
      paintDualStrength: 1,
      blendMode: "normal",
      accumulate: true,
    };
    expect(parseBrushPreset(JSON.stringify(base))).toMatchObject({ shadeDirection: "forward" });
    expect(
      parseBrushPreset(JSON.stringify({ ...base, shadeDirection: "backward" })).shadeDirection,
    ).toBe("backward");
    expect(() => parseBrushPreset(JSON.stringify({ ...base, shadeDirection: "sideways" }))).toThrow(
      GnumarusBrushPresetError,
    );
  });

  it("round-trips custom preset lists", () => {
    const first = BUILT_IN_BRUSH_PRESETS[0];
    if (first === undefined) {
      throw new Error("missing built-in preset");
    }
    const custom = { ...first, name: "Mine" };
    expect(parseBrushPresetList(serializeBrushPresetList([custom]))).toEqual([custom]);
    expect(parseBrushPresetList("[]")).toEqual([]);
  });

  it("defaults a missing brushSizeMin to brushSize", () => {
    const first = BUILT_IN_BRUSH_PRESETS[0];
    if (first === undefined) {
      throw new Error("missing built-in preset");
    }
    const base = JSON.parse(serializeBrushPreset(first)) as Record<string, unknown>;
    delete base["brushSizeMin"];
    const parsed = parseBrushPreset(JSON.stringify(base));
    expect(parsed.brushSizeMin).toBe(parsed.brushSize);
  });

  it("rejects invalid presets", () => {
    expect(() => parseBrushPreset("not json")).toThrow(GnumarusBrushPresetError);
    expect(() => parseBrushPreset("{}")).toThrow(GnumarusBrushPresetError);
    const first = BUILT_IN_BRUSH_PRESETS[0];
    if (first === undefined) {
      throw new Error("missing built-in preset");
    }
    const base = JSON.parse(serializeBrushPreset(first)) as Record<string, unknown>;
    expect(() => parseBrushPreset(JSON.stringify({ ...base, version: 2 }))).toThrow(GnumarusBrushPresetError);
    expect(() => parseBrushPreset(JSON.stringify({ ...base, name: "" }))).toThrow(GnumarusBrushPresetError);
    expect(() => parseBrushPreset(JSON.stringify({ ...base, brushSize: 9999 }))).toThrow(GnumarusBrushPresetError);
    expect(parseBrushPreset(JSON.stringify({ ...base, brushSize: 999 })).brushSize).toBe(999);
    expect(() => parseBrushPreset(JSON.stringify({ ...base, brushTipKind: "fancy" }))).toThrow(GnumarusBrushPresetError);
    expect(() => parseBrushPreset(JSON.stringify({ ...base, brushTipTexture: "missing-texture" }))).toThrow(
      GnumarusBrushPresetError,
    );
    expect(() => parseBrushPreset(JSON.stringify({ ...base, dualTipTexture: 42 }))).toThrow(
      GnumarusBrushPresetError,
    );
    expect(
      parseBrushPreset(JSON.stringify({ ...base, brushTipTexture: "pencil-texture", dualTipTexture: "circle-mask" })),
    ).toMatchObject({ brushTipTexture: "pencil-texture", dualTipTexture: "circle-mask" });
    expect(() => parseBrushPreset(JSON.stringify({ ...base, accumulate: "yes" }))).toThrow(GnumarusBrushPresetError);
    expect(parseBrushPreset(JSON.stringify({ ...base, brushShape: "line" })).brushShape).toBe("line");
    expect(() => parseBrushPreset(JSON.stringify({ ...base, brushShape: "triangle" }))).toThrow(GnumarusBrushPresetError);
    expect(() => parseBrushPresetList("{}")).toThrow(GnumarusBrushPresetError);
    expect(() => parseBrushPresetList("[{}]")).toThrow(GnumarusBrushPresetError);
  });
});

describe("tip dynamics preset fields", () => {
  it("old JSON without the fields parses with identity dynamics", () => {
    const first = BUILT_IN_BRUSH_PRESETS[0];
    if (first === undefined) {
      throw new Error("missing built-in preset");
    }
    const base = JSON.parse(serializeBrushPreset(first)) as Record<string, unknown>;
    for (const field of [
      "paintScatter",
      "paintScatterBothAxes",
      "paintCount",
      "paintCountJitter",
      "tipFixedAngle",
      "paintAngleJitter",
      "paintRoundness",
      "paintRoundnessJitter",
      "paintRoundnessMin",
      "paintSizeJitter",
      "paintSizeMin",
      "paintHueJitter",
      "paintSatJitter",
      "paintBrightJitter",
    ]) {
      delete base[field];
    }
    const parsed = parseBrushPreset(JSON.stringify(base));
    expect(parsed.paintScatter).toBe(0);
    expect(parsed.paintScatterBothAxes).toBe(false);
    expect(parsed.paintCount).toBe(1);
    expect(parsed.paintCountJitter).toBe(0);
    expect(parsed.tipFixedAngle).toBe(0);
    expect(parsed.paintAngleJitter).toBe(0);
    expect(parsed.paintRoundness).toBe(1);
    expect(parsed.paintRoundnessJitter).toBe(0);
    expect(parsed.paintRoundnessMin).toBe(1);
    expect(parsed.paintSizeJitter).toBe(0);
    expect(parsed.paintSizeMin).toBe(1);
    expect(parsed.paintHueJitter).toBe(0);
    expect(parsed.paintSatJitter).toBe(0);
    expect(parsed.paintBrightJitter).toBe(0);
    expect(parsed.tipAngleMode).toBe("none");
  });

  it("every built-in carries identity dynamics", () => {
    for (const preset of BUILT_IN_BRUSH_PRESETS) {
      if (preset.name === "Pencil") {
        continue;
      }
      expect(preset.paintScatter).toBe(0);
      expect(preset.paintScatterBothAxes).toBe(false);
      expect(preset.paintCount).toBe(1);
      expect(preset.paintCountJitter).toBe(0);
      expect(preset.tipFixedAngle).toBe(0);
      expect(preset.paintAngleJitter).toBe(0);
      expect(preset.paintRoundness).toBe(1);
      expect(preset.paintRoundnessJitter).toBe(0);
      expect(preset.paintRoundnessMin).toBe(1);
      expect(preset.paintSizeJitter).toBe(0);
      expect(preset.paintSizeMin).toBe(1);
      expect(preset.paintHueJitter).toBe(0);
      expect(preset.paintSatJitter).toBe(0);
      expect(preset.paintBrightJitter).toBe(0);
    }
  });

  it("round-trips non-default dynamics and the fixed angle mode", () => {
    const first = BUILT_IN_BRUSH_PRESETS[0];
    if (first === undefined) {
      throw new Error("missing built-in preset");
    }
    const edited = {
      ...first,
      tipAngleMode: "fixed" as const,
      tipFixedAngle: 45,
      paintScatter: 1.5,
      paintScatterBothAxes: true,
      paintCount: 4,
      paintCountJitter: 0.5,
      paintAngleJitter: 0.25,
      paintRoundness: 0.6,
      paintRoundnessJitter: 0.5,
      paintRoundnessMin: 0.3,
      paintSizeJitter: 0.5,
      paintSizeMin: 0.4,
      paintHueJitter: 0.2,
      paintSatJitter: 0.3,
      paintBrightJitter: 0.4,
    };
    const parsed = parseBrushPreset(serializeBrushPreset(edited));
    expect(parsed).toEqual(edited);
    const base = JSON.parse(serializeBrushPreset(first)) as Record<string, unknown>;
    expect(parseBrushPreset(JSON.stringify({ ...base, tipAngleMode: "fixed" })).tipAngleMode).toBe(
      "fixed",
    );
    expect(() => parseBrushPreset(JSON.stringify({ ...base, paintScatter: 99 }))).toThrow(
      GnumarusBrushPresetError,
    );
    expect(() => parseBrushPreset(JSON.stringify({ ...base, paintCount: 0 }))).toThrow(
      GnumarusBrushPresetError,
    );
    expect(() => parseBrushPreset(JSON.stringify({ ...base, tipAngleMode: "diagonal" }))).toThrow(
      GnumarusBrushPresetError,
    );
  });
});
