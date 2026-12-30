import { describe, expect, it } from "vitest";
import {
  APP_ZOOM_SETTINGS_STORAGE_KEY,
  DEFAULT_APP_ZOOM_SETTINGS,
  GNUMARUS_APP_ZOOM_MAX_PERCENT,
  GNUMARUS_APP_ZOOM_MIN_PERCENT,
  GnumarusAppZoomSettingsError,
  appZoomCssValue,
  clampAppZoomPercent,
  parseAppZoomSettings,
  serializeAppZoomSettings,
} from "../src/settings/GnumarusAppZoomSettings";

describe("GnumarusAppZoomSettings", () => {
  it("defaults the application zoom to 100 percent", () => {
    expect(DEFAULT_APP_ZOOM_SETTINGS).toEqual({ percent: 100 });
    expect(APP_ZOOM_SETTINGS_STORAGE_KEY).toBe("gnumarus.settings.appZoom.v1");
    expect(GNUMARUS_APP_ZOOM_MIN_PERCENT).toBe(50);
    expect(GNUMARUS_APP_ZOOM_MAX_PERCENT).toBe(500);
  });

  it("clamps application zoom to 50..500", () => {
    expect(clampAppZoomPercent(50)).toBe(50);
    expect(clampAppZoomPercent(100)).toBe(100);
    expect(clampAppZoomPercent(120)).toBe(120);
    expect(clampAppZoomPercent(125.5)).toBe(125.5);
    expect(clampAppZoomPercent(500)).toBe(500);
    expect(clampAppZoomPercent(20)).toBe(50);
    expect(clampAppZoomPercent(900)).toBe(500);
    expect(clampAppZoomPercent(Number.NaN)).toBe(100);
    expect(clampAppZoomPercent(Number.POSITIVE_INFINITY)).toBe(100);
  });

  it("converts percent to a CSS zoom value", () => {
    expect(appZoomCssValue(100)).toBe("1");
    expect(appZoomCssValue(120)).toBe("1.2");
    expect(appZoomCssValue(150)).toBe("1.5");
    expect(appZoomCssValue(50)).toBe("0.5");
    expect(appZoomCssValue(500)).toBe("5");
    expect(appZoomCssValue(25)).toBe("0.5");
    expect(appZoomCssValue(900)).toBe("5");
  });

  it("round-trips settings and clamps parsed values", () => {
    expect(serializeAppZoomSettings(parseAppZoomSettings(serializeAppZoomSettings(DEFAULT_APP_ZOOM_SETTINGS)))).toBe(
      serializeAppZoomSettings(DEFAULT_APP_ZOOM_SETTINGS),
    );
    expect(parseAppZoomSettings(JSON.stringify({ percent: 120 }))).toEqual({ percent: 120 });
    expect(parseAppZoomSettings(JSON.stringify({ percent: 10 }))).toEqual({ percent: 50 });
    expect(parseAppZoomSettings(JSON.stringify({ percent: 900 }))).toEqual({ percent: 500 });
  });

  it("rejects invalid settings", () => {
    expect(() => parseAppZoomSettings("not json")).toThrow(GnumarusAppZoomSettingsError);
    expect(() => parseAppZoomSettings("{}")).toThrow(GnumarusAppZoomSettingsError);
    expect(() => parseAppZoomSettings(JSON.stringify({ percent: "high" }))).toThrow(
      GnumarusAppZoomSettingsError,
    );
    expect(() => parseAppZoomSettings("[]")).toThrow(GnumarusAppZoomSettingsError);
  });
});
