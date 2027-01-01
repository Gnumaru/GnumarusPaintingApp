import { describe, expect, it } from "vitest";
import {
  BLACK_SWITCH_SETTINGS_STORAGE_KEY,
  DEFAULT_BLACK_SWITCH_SETTINGS,
  GnumarusBlackSwitchSettingsError,
  parseBlackSwitchOnOpen,
  parseBlackSwitchSettings,
  serializeBlackSwitchSettings,
} from "../src/settings/GnumarusBlackSwitchSettings";

describe("GnumarusBlackSwitchSettings", () => {
  it("defaults to not switching out of black when the picker opens", () => {
    expect(DEFAULT_BLACK_SWITCH_SETTINGS).toEqual({ switchOutOfBlackOnOpen: false });
    expect(BLACK_SWITCH_SETTINGS_STORAGE_KEY).toBe("gnumarus.settings.blackSwitch.v1");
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
    expect(parseBlackSwitchSettings(serializeBlackSwitchSettings({ switchOutOfBlackOnOpen: true }))).toEqual({
      switchOutOfBlackOnOpen: true,
    });
    expect(parseBlackSwitchSettings(serializeBlackSwitchSettings(DEFAULT_BLACK_SWITCH_SETTINGS))).toEqual(
      DEFAULT_BLACK_SWITCH_SETTINGS,
    );
  });

  it("rejects invalid settings", () => {
    expect(() => parseBlackSwitchSettings("not json")).toThrow(GnumarusBlackSwitchSettingsError);
    expect(() => parseBlackSwitchSettings("[1,2]")).toThrow(GnumarusBlackSwitchSettingsError);
    expect(parseBlackSwitchSettings("{}")).toEqual({ switchOutOfBlackOnOpen: false });
    // Legacy stored settings with the removed model-switch flag (and no
    // open-picker flag) keep the open-picker setting off and drop the flag.
    expect(parseBlackSwitchSettings('{"switchOutOfBlack":true}')).toEqual({
      switchOutOfBlackOnOpen: false,
    });
    expect(parseBlackSwitchSettings('{"switchOutOfBlack":false,"switchOutOfBlackOnOpen":true}')).toEqual({
      switchOutOfBlackOnOpen: true,
    });
  });
});
