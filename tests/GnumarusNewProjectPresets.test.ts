import { describe, expect, it } from "vitest";
import {
  allNewProjectPresets,
  applyNewProjectPreset,
  clampSettingsFps,
  defaultNewProjectPresetBackground,
  defaultNewProjectPresetBrushPreset,
  fpsToFrametimeSec,
  frametimeSecToFps,
  GNUMARUS_NEW_PROJECT_DEFAULT_BRUSH_PRESET,
  GNUMARUS_NEW_PROJECT_PIXEL_BRUSH_PRESET,
  GNUMARUS_NEW_PROJECT_PRESETS,
  newProjectPresetDefaults,
  isNewFilePresetNameTaken,
  isPartialDecimal,
  parseNewFilePresetList,
  parseSettingsFps,
  serializeNewFilePresetList,
  settingsDurationSecForFps,
  settingsFpsForDurationSec,
  sortNewFilePresets,
  type GnumarusNewProjectPreset,
} from "../src/settings/GnumarusNewProjectPresets";

describe("GnumarusNewProjectPresets", () => {
  it("ships the initial nine presets", () => {
    expect(GNUMARUS_NEW_PROJECT_PRESETS.map((preset) => preset.name)).toEqual([
      "pixel landscape",
      "pixel sprite small",
      "pixel sprite medium",
      "pixel sprite large",
      "Notes XLQ",
      "Sketches MQ",
      "Sketches HQ",
      "digital painting lossless",
      "digital painting lossy",
    ]);
  });

  it("keeps every preset inside the dialog limits with PNG always lossless", () => {
    for (const preset of GNUMARUS_NEW_PROJECT_PRESETS) {
      const applied = applyNewProjectPreset(preset.name);
      expect(applied).not.toBeNull();
      expect(applied?.width).toBeGreaterThanOrEqual(1);
      expect(applied?.width).toBeLessThanOrEqual(16384);
      expect(applied?.height).toBeGreaterThanOrEqual(1);
      expect(applied?.height).toBeLessThanOrEqual(16384);
      expect(["png", "webp", "avif", "jxl"]).toContain(applied?.format);
      if (applied?.format === "png") {
        expect(applied.lossless).toBe(true);
      }
      expect(applied?.quality).toBeGreaterThanOrEqual(0);
      expect(applied?.quality).toBeLessThanOrEqual(100);
    }
  });

  it("applies the documented preset values with default brush and background associations", () => {
    expect(applyNewProjectPreset("pixel landscape")).toEqual({
      width: 400,
      height: 224,
      format: "webp",
      lossless: true,
      quality: 50,
      fps: 4,
      brushPreset: "Pixel Hard (Pressure = Size)",
      background: { mode: "checkerboard", checkerMode: "image" },
    });
    expect(applyNewProjectPreset("pixel sprite small")).toEqual({
      width: 16,
      height: 16,
      format: "webp",
      lossless: true,
      quality: 50,
      fps: 4,
      brushPreset: "Pixel Hard (Pressure = Size)",
      background: { mode: "checkerboard", checkerMode: "image" },
    });
    expect(applyNewProjectPreset("Notes XLQ")).toEqual({
      width: 1920,
      height: 1080,
      format: "jxl",
      lossless: false,
      quality: 0,
      fps: 12,
      brushPreset: "Pencil",
      background: { mode: "paper", paperTexture: "b" },
    });
    expect(applyNewProjectPreset("Sketches MQ")).toEqual({
      width: 1920,
      height: 1080,
      format: "jxl",
      lossless: false,
      quality: 34,
      fps: 12,
      brushPreset: "Pencil",
      background: { mode: "paper", paperTexture: "b" },
    });
    expect(applyNewProjectPreset("Sketches HQ")).toEqual({
      width: 1920,
      height: 1080,
      format: "jxl",
      lossless: false,
      quality: 75,
      fps: 12,
      brushPreset: "Pencil",
      background: { mode: "paper", paperTexture: "b" },
    });
    expect(applyNewProjectPreset("digital painting lossless")).toEqual({
      width: 1920,
      height: 1080,
      format: "jxl",
      lossless: true,
      quality: 50,
      fps: 12,
      brushPreset: "Soft Round",
      background: { mode: "solid", color: "#ffffff" },
    });
    expect(applyNewProjectPreset("digital painting lossy")).toEqual({
      width: 1920,
      height: 1080,
      format: "jxl",
      lossless: false,
      quality: 95,
      fps: 12,
      brushPreset: "Soft Round",
      background: { mode: "solid", color: "#ffffff" },
    });
  });

  it("associates every built-in preset by name category", () => {
    for (const preset of GNUMARUS_NEW_PROJECT_PRESETS) {
      const lower = preset.name.toLowerCase();
      const pixel = lower.startsWith("pixel");
      const paper = lower.startsWith("notes") || lower.startsWith("sketches");
      expect(preset.brushPreset).toBe(
        pixel
          ? GNUMARUS_NEW_PROJECT_PIXEL_BRUSH_PRESET
          : paper
            ? "Pencil"
            : GNUMARUS_NEW_PROJECT_DEFAULT_BRUSH_PRESET,
      );
      if (pixel) {
        expect(preset.background).toEqual({ mode: "checkerboard", checkerMode: "image" });
      } else if (preset.name.toLowerCase().startsWith("digital painting")) {
        expect(preset.background).toEqual({ mode: "solid", color: "#ffffff" });
      } else {
        expect(preset.background).toEqual({ mode: "paper", paperTexture: "b" });
      }
    }
    expect(defaultNewProjectPresetBrushPreset("pixel anything")).toBe("Pixel Hard (Pressure = Size)");
    expect(defaultNewProjectPresetBrushPreset("Pixel Sprite")).toBe("Pixel Hard (Pressure = Size)");
    expect(defaultNewProjectPresetBrushPreset("Notes x")).toBe("Pencil");
    expect(defaultNewProjectPresetBrushPreset("sketches x")).toBe("Pencil");
    expect(defaultNewProjectPresetBrushPreset("digital painting x")).toBe("Soft Round");
    expect(defaultNewProjectPresetBackground("pixel anything")).toEqual({
      mode: "checkerboard",
      checkerMode: "image",
    });
    expect(defaultNewProjectPresetBackground("digital painting x")).toEqual({
      mode: "solid",
      color: "#ffffff",
    });
    expect(defaultNewProjectPresetBackground("Notes x")).toEqual({ mode: "paper", paperTexture: "b" });
    expect(defaultNewProjectPresetBackground("sketches x")).toEqual({ mode: "paper", paperTexture: "b" });
    expect(defaultNewProjectPresetBackground("My Banner")).toEqual({
      mode: "checkerboard",
      checkerMode: "image",
    });
    expect(newProjectPresetDefaults("pixel custom")).toEqual({
      brushPreset: "Pixel Hard (Pressure = Size)",
      background: { mode: "checkerboard", checkerMode: "image" },
    });
  });

  it("returns null for unknown preset names", () => {
    expect(applyNewProjectPreset("nope")).toBeNull();
    expect(applyNewProjectPreset("")).toBeNull();
  });

  it("gives pixel-art presets 4 fps and every other preset 12 fps", () => {
    for (const preset of GNUMARUS_NEW_PROJECT_PRESETS) {
      const applied = applyNewProjectPreset(preset.name);
      const pixelArt = preset.name === "pixel landscape" || preset.name.startsWith("pixel sprite");
      expect(applied?.fps).toBe(pixelArt ? 4 : 12);
    }
  });

  it("links fps and frametime through 1/x with clamping", () => {
    expect(fpsToFrametimeSec(4)).toBe(0.25);
    expect(fpsToFrametimeSec(12)).toBe(0.083333333);
    expect(frametimeSecToFps(0.25)).toBe(4);
    // Typing the displayed frametime back yields the same fps (no drift).
    expect(frametimeSecToFps(fpsToFrametimeSec(12))).toBe(12);
    expect(frametimeSecToFps(fpsToFrametimeSec(29.97))).toBe(29.97);
    // Out-of-range sides clamp through the duration limits (0.001..60 s).
    expect(fpsToFrametimeSec(0.01)).toBe(60);
    expect(fpsToFrametimeSec(5000)).toBe(0.001);
    expect(frametimeSecToFps(100)).toBe(0.016667);
    expect(frametimeSecToFps(0)).toBe(12);
    expect(fpsToFrametimeSec(Number.NaN)).toBe(0.25);
  });

  it("links the settings fps field to the duration without rounding", () => {
    expect(settingsFpsForDurationSec(0.25)).toBe(4);
    expect(settingsFpsForDurationSec(0.125)).toBe(8);
    // Fractional rates survive: nothing is forced to an integer.
    expect(settingsFpsForDurationSec(0.3)).toBe(3.333333);
    expect(settingsDurationSecForFps(4)).toBe(0.25);
    expect(settingsDurationSecForFps(2.5)).toBe(0.4);
    // Typing the displayed fps back yields the same duration (no drift).
    expect(settingsDurationSecForFps(settingsFpsForDurationSec(0.125))).toBe(0.125);
    expect(settingsFpsForDurationSec(7.5)).toBe(0.133333);
  });

  it("clamps the settings fps field into 1..24", () => {
    expect(clampSettingsFps(0.5)).toBe(1);
    expect(clampSettingsFps(25)).toBe(24);
    expect(clampSettingsFps(Number.NaN)).toBe(4);
    expect(clampSettingsFps(12)).toBe(12);
    expect(settingsDurationSecForFps(25)).toBe(fpsToFrametimeSec(24));
    expect(settingsDurationSecForFps(0)).toBe(fpsToFrametimeSec(1));
  });

  it("parses settings fps text with the mid-typing guards", () => {
    expect(parseSettingsFps("4")).toBe(4);
    expect(parseSettingsFps("2.5")).toBe(2.5);
    expect(parseSettingsFps("")).toBeNull();
    expect(parseSettingsFps("1.")).toBeNull();
    expect(parseSettingsFps("abc")).toBeNull();
    expect(parseSettingsFps("0")).toBeNull();
    expect(parseSettingsFps("-3")).toBeNull();
  });

  it("spots unfinished decimal input", () => {
    expect(isPartialDecimal("")).toBe(true);
    expect(isPartialDecimal("0.")).toBe(true);
    expect(isPartialDecimal("12.")).toBe(true);
    expect(isPartialDecimal("0.25")).toBe(false);
    expect(isPartialDecimal("12")).toBe(false);
  });

  it("round-trips user presets through JSON", () => {
    const customs: GnumarusNewProjectPreset[] = [
      { name: "Banner", width: 800, height: 200, format: "webp", lossless: false, quality: 80, fps: 12, ...newProjectPresetDefaults("Banner") },
      { name: "Square", width: 64, height: 64, format: "png", lossless: true, quality: 50, fps: 4, ...newProjectPresetDefaults("Square") },
    ];
    expect(parseNewFilePresetList(serializeNewFilePresetList(customs))).toEqual(customs);
    expect(parseNewFilePresetList("[]")).toEqual([]);
  });

  it("rejects malformed preset lists but skips single bad entries", () => {
    expect(() => parseNewFilePresetList("nope")).toThrow(/valid JSON/);
    expect(() => parseNewFilePresetList("{}")).toThrow(/array/);
    expect(
      parseNewFilePresetList(
        JSON.stringify([
          { name: "Good", width: 80, height: 70, format: "webp", lossless: true, quality: 50, fps: 12 },
          { name: "", width: 80, height: 70, format: "webp", lossless: true, quality: 50, fps: 12 },
          { name: "NoDims", format: "webp", lossless: true, quality: 50, fps: 12 },
          { name: "BadFps", width: 80, height: 70, format: "webp", lossless: true, quality: 50, fps: -3 },
          "just a string",
          null,
          { name: "good", width: 10, height: 10, format: "png", lossless: true, quality: 50, fps: 4 },
        ]),
      ),
    ).toEqual([
      {
        name: "Good",
        width: 80,
        height: 70,
        format: "webp",
        lossless: true,
        quality: 50,
        fps: 12,
        ...newProjectPresetDefaults("Good"),
      },
    ]);
  });

  it("normalizes stored values into the dialog limits", () => {
    expect(
      parseNewFilePresetList(
        JSON.stringify([{ name: "  Big  ", width: 99999, height: 0.5, format: "mystery", lossless: false, quality: 500, fps: 30 }]),
      ),
    ).toEqual([
      {
        name: "Big",
        width: 16384,
        height: 1,
        format: "webp",
        lossless: false,
        quality: 100,
        fps: 30,
        ...newProjectPresetDefaults("Big"),
      },
    ]);
    // PNG is always lossless.
    expect(parseNewFilePresetList(JSON.stringify([{ name: "P", width: 8, height: 8, format: "png", lossless: false, quality: 10, fps: 4 }]))).toEqual([
      {
        name: "P",
        width: 8,
        height: 8,
        format: "png",
        lossless: true,
        quality: 10,
        fps: 4,
        ...newProjectPresetDefaults("P"),
      },
    ]);
  });

  it("sorts user presets alphabetically after the built-ins", () => {
    const customs: GnumarusNewProjectPreset[] = [
      { name: "zeta", width: 8, height: 8, format: "png", lossless: true, quality: 50, fps: 4, ...newProjectPresetDefaults("zeta") },
      { name: "Alpha", width: 8, height: 8, format: "png", lossless: true, quality: 50, fps: 4, ...newProjectPresetDefaults("Alpha") },
      { name: "mid", width: 8, height: 8, format: "png", lossless: true, quality: 50, fps: 4, ...newProjectPresetDefaults("mid") },
    ];
    expect(sortNewFilePresets(customs).map((entry) => entry.name)).toEqual(["Alpha", "mid", "zeta"]);
    const all = allNewProjectPresets(customs);
    expect(all.slice(0, GNUMARUS_NEW_PROJECT_PRESETS.length)).toEqual(GNUMARUS_NEW_PROJECT_PRESETS);
    expect(all.slice(GNUMARUS_NEW_PROJECT_PRESETS.length).map((entry) => entry.name)).toEqual(["Alpha", "mid", "zeta"]);
  });

  it("treats built-in and user names as taken regardless of case", () => {
    const customs: GnumarusNewProjectPreset[] = [
      { name: "My Banner", width: 8, height: 8, format: "png", lossless: true, quality: 50, fps: 4, ...newProjectPresetDefaults("My Banner") },
    ];
    expect(isNewFilePresetNameTaken("pixel sprite small", customs)).toBe(true);
    expect(isNewFilePresetNameTaken("PIXEL SPRITE SMALL", customs)).toBe(true);
    expect(isNewFilePresetNameTaken("my banner", customs)).toBe(true);
    expect(isNewFilePresetNameTaken("  My Banner  ", customs)).toBe(true);
    expect(isNewFilePresetNameTaken("something new", customs)).toBe(false);
    expect(isNewFilePresetNameTaken("", customs)).toBe(false);
    expect(isNewFilePresetNameTaken("   ", [])).toBe(false);
  });

  it("applies user presets by name with the same normalization", () => {
    const customs: GnumarusNewProjectPreset[] = [
      { name: "My Banner", width: 800, height: 200, format: "webp", lossless: false, quality: 80, fps: 12, ...newProjectPresetDefaults("My Banner") },
    ];
    expect(applyNewProjectPreset("My Banner", customs)).toEqual({
      width: 800,
      height: 200,
      format: "webp",
      lossless: false,
      quality: 80,
      fps: 12,
      ...newProjectPresetDefaults("My Banner"),
    });
    // Built-ins keep working when customs are present; misses stay null.
    expect(applyNewProjectPreset("pixel sprite small", customs)?.width).toBe(16);
    expect(applyNewProjectPreset("nope", customs)).toBeNull();
  });
});
