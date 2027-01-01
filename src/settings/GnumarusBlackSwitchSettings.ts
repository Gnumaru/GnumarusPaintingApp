/**
 * "Switch out of black" setting for the color picker: when the picker is
 * opened with a pure black paint color, the opt-in setting makes it jump
 * to a vivid color instead of staying at the degenerate black point.
 */

export interface GnumarusBlackSwitchSettings {
  switchOutOfBlackOnOpen: boolean;
}

export const DEFAULT_BLACK_SWITCH_SETTINGS: GnumarusBlackSwitchSettings = {
  switchOutOfBlackOnOpen: false,
};

export const BLACK_SWITCH_SETTINGS_STORAGE_KEY = "gnumarus.settings.blackSwitch.v1";

export class GnumarusBlackSwitchSettingsError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GnumarusBlackSwitchSettingsError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Only an explicit true enables switching out of black when the picker opens. */
export function parseBlackSwitchOnOpen(value: unknown): boolean {
  return value === true;
}

export function parseBlackSwitchSettings(jsonText: string): GnumarusBlackSwitchSettings {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText) as unknown;
  } catch {
    throw new GnumarusBlackSwitchSettingsError("black switch settings are not valid JSON");
  }
  if (!isRecord(parsed)) {
    throw new GnumarusBlackSwitchSettingsError("black switch settings root must be an object");
  }
  return { switchOutOfBlackOnOpen: parseBlackSwitchOnOpen(parsed["switchOutOfBlackOnOpen"]) };
}

export function serializeBlackSwitchSettings(settings: GnumarusBlackSwitchSettings): string {
  return JSON.stringify({
    switchOutOfBlackOnOpen: parseBlackSwitchOnOpen(settings.switchOutOfBlackOnOpen),
  });
}
