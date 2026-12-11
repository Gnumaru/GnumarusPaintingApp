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
    });
  });

  it("round-trips settings", () => {
    expect(
      parseBackgroundSettings(serializeBackgroundSettings({ mode: "solid", color: "#ff0000", outOfCanvasColor: "#112233" })),
    ).toEqual({
      mode: "solid",
      color: "#ff0000",
      outOfCanvasColor: "#112233",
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
  });
});
