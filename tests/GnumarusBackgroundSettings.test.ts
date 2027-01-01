import { describe, expect, it } from "vitest";
import {
  DEFAULT_BACKGROUND_SETTINGS,
  parseBackgroundSettings,
  serializeBackgroundSettings,
  GnumarusBackgroundSettingsError,
} from "../src/settings/GnumarusBackgroundSettings";

describe("GnumarusBackgroundSettings", () => {
  it("defaults to checkerboard", () => {
    expect(DEFAULT_BACKGROUND_SETTINGS).toEqual({
      mode: "checkerboard",
      color: "#808080",
      outOfCanvasColor: "#333333",
      paperTexture: "a",
    });
  });

  it("round-trips settings", () => {
    expect(
      parseBackgroundSettings(serializeBackgroundSettings({ mode: "solid", color: "#ff0000", outOfCanvasColor: "#112233", paperTexture: "b" })),
    ).toEqual({
      mode: "solid",
      color: "#ff0000",
      outOfCanvasColor: "#112233",
      paperTexture: "b",
    });
    expect(parseBackgroundSettings(serializeBackgroundSettings(DEFAULT_BACKGROUND_SETTINGS))).toEqual(
      DEFAULT_BACKGROUND_SETTINGS,
    );
  });

  it("tolerates legacy settings without the out of canvas color", () => {
    expect(parseBackgroundSettings(JSON.stringify({ mode: "solid", color: "#ff0000" }))).toEqual({
      mode: "solid",
      color: "#ff0000",
      outOfCanvasColor: "#333333",
      paperTexture: "a",
    });
  });

  it("rejects invalid settings", () => {
    expect(() => parseBackgroundSettings("not json")).toThrow(GnumarusBackgroundSettingsError);
    expect(() => parseBackgroundSettings("{}")).toThrow(GnumarusBackgroundSettingsError);
    expect(() =>
      parseBackgroundSettings(JSON.stringify({ mode: "gradient", color: "#ffffff" })),
    ).toThrow(GnumarusBackgroundSettingsError);
    expect(() =>
      parseBackgroundSettings(JSON.stringify({ mode: "solid", color: "red", outOfCanvasColor: "#333333" })),
    ).toThrow(GnumarusBackgroundSettingsError);
    expect(() =>
      parseBackgroundSettings(JSON.stringify({ mode: "solid", color: "#ffffff", outOfCanvasColor: "red" })),
    ).toThrow(GnumarusBackgroundSettingsError);
    expect(() =>
      parseBackgroundSettings(JSON.stringify({ mode: "paper", color: "#ffffff", paperTexture: "c" })),
    ).toThrow(GnumarusBackgroundSettingsError);
  });

  it("round-trips paper texture mode and defaults legacy paper selections", () => {
    expect(
      parseBackgroundSettings(serializeBackgroundSettings({ mode: "paper", color: "#808080", outOfCanvasColor: "#333333", paperTexture: "b" })),
    ).toEqual({ mode: "paper", color: "#808080", outOfCanvasColor: "#333333", paperTexture: "b" });
    expect(parseBackgroundSettings(JSON.stringify({ mode: "paper", color: "#808080" }))).toEqual({
      mode: "paper",
      color: "#808080",
      outOfCanvasColor: "#333333",
      paperTexture: "a",
    });
  });
});
