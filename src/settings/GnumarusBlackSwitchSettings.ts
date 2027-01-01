/**
 * "Switch out of black" settings for the color picker: when the paint color
 * is black and the user switches color models, the picker jumps to a vivid
 * color in the new model instead of staying black (where every axis drag
 * would start from a degenerate point). A separate opt-in setting applies
 * the same adjustment when the picker is opened on pure black.
 */

export interface GnumarusBlackSwitchSettings {
  switchOutOfBlack: boolean;
  switchOutOfBlackOnOpen: boolean;
}

export const DEFAULT_BLACK_SWITCH_SETTINGS: GnumarusBlackSwitchSettings = {
  switchOutOfBlack: true,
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

/** Only an explicit false disables the model-switch adjustment; everything else stays on. */
export function parseBlackSwitch(value: unknown): boolean {
  return value !== false;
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
  return {
    switchOutOfBlack: parseBlackSwitch(parsed["switchOutOfBlack"]),
    switchOutOfBlackOnOpen: parseBlackSwitchOnOpen(parsed["switchOutOfBlackOnOpen"]),
  };
}

export function serializeBlackSwitchSettings(settings: GnumarusBlackSwitchSettings): string {
  return JSON.stringify({
    switchOutOfBlack: parseBlackSwitch(settings.switchOutOfBlack),
    switchOutOfBlackOnOpen: parseBlackSwitchOnOpen(settings.switchOutOfBlackOnOpen),
  });
}
