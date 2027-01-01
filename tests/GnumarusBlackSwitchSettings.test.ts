import { describe, expect, it } from "vitest";
import {
  BLACK_SWITCH_SETTINGS_STORAGE_KEY,
  DEFAULT_BLACK_SWITCH_SETTINGS,
  GnumarusBlackSwitchSettingsError,
  parseBlackSwitch,
  parseBlackSwitchOnOpen,
  parseBlackSwitchSettings,
  serializeBlackSwitchSettings,
} from "../src/settings/GnumarusBlackSwitchSettings";

describe("GnumarusBlackSwitchSettings", () => {
  it("defaults to switching out of black on model change but not on opening the picker", () => {
    expect(DEFAULT_BLACK_SWITCH_SETTINGS).toEqual({
      switchOutOfBlack: true,
      switchOutOfBlackOnOpen: false,
    });
    expect(BLACK_SWITCH_SETTINGS_STORAGE_KEY).toBe("gnumarus.settings.blackSwitch.v1");
  });

  it("only an explicit false disables the switch", () => {
    expect(parseBlackSwitch(false)).toBe(false);
    expect(parseBlackSwitch(true)).toBe(true);
    expect(parseBlackSwitch(undefined)).toBe(true);
    expect(parseBlackSwitch(null)).toBe(true);
    expect(parseBlackSwitch(0)).toBe(true);
    expect(parseBlackSwitch("false")).toBe(true);
  });

  it("only an explicit true enables switching out of black when opening the picker", () => {
    expect(parseBlackSwitchOnOpen(true)).toBe(true);
    expect(parseBlackSwitchOnOpen(false)).toBe(false);
    expect(parseBlackSwitchOnOpen(undefined)).toBe(false);
    expect(parseBlackSwitchOnOpen(null)).toBe(false);
    expect(parseBlackSwitchOnOpen(1)).toBe(false);
    expect(parseBlackSwitchOnOpen("true")).toBe(false);
  });

  it("round-trips settings", () => {
    expect(
      parseBlackSwitchSettings(
        serializeBlackSwitchSettings({ switchOutOfBlack: false, switchOutOfBlackOnOpen: true }),
      ),
    ).toEqual({ switchOutOfBlack: false, switchOutOfBlackOnOpen: true });
    expect(parseBlackSwitchSettings(serializeBlackSwitchSettings(DEFAULT_BLACK_SWITCH_SETTINGS))).toEqual(
      DEFAULT_BLACK_SWITCH_SETTINGS,
    );
  });

  it("rejects invalid settings", () => {
    expect(() => parseBlackSwitchSettings("not json")).toThrow(GnumarusBlackSwitchSettingsError);
    expect(() => parseBlackSwitchSettings("[1,2]")).toThrow(GnumarusBlackSwitchSettingsError);
    expect(parseBlackSwitchSettings("{}")).toEqual({
      switchOutOfBlack: true,
      switchOutOfBlackOnOpen: false,
    });
    // Legacy stored settings only have the model-switch flag; the new
    // open-picker setting keeps its off default.
    expect(parseBlackSwitchSettings('{"switchOutOfBlack":false}')).toEqual({
      switchOutOfBlack: false,
      switchOutOfBlackOnOpen: false,
    });
  });
});
