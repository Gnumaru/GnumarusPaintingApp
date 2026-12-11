export type GnumarusBackgroundMode = "checkerboard" | "solid";

export interface GnumarusBackgroundSettings {
  mode: GnumarusBackgroundMode;
  color: string;
  outOfCanvasColor: string;
}

export const DEFAULT_BACKGROUND_SETTINGS: GnumarusBackgroundSettings = {
  mode: "checkerboard",
  color: "#808080",
  outOfCanvasColor: "#333333",
};

export const BACKGROUND_SETTINGS_STORAGE_KEY = "gnumarus.settings.background.v1";

export class GnumarusBackgroundSettingsError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GnumarusBackgroundSettingsError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isHexColor(value: unknown): value is string {
  return typeof value === "string" && /^#[0-9a-fA-F]{6}$/.test(value);
}

export function parseBackgroundSettings(jsonText: string): GnumarusBackgroundSettings {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText) as unknown;
  } catch {
    throw new GnumarusBackgroundSettingsError("background settings are not valid JSON");
  }
  if (!isRecord(parsed)) {
    throw new GnumarusBackgroundSettingsError("background settings root must be an object");
  }
  const { mode, color, outOfCanvasColor } = parsed;
  if (mode !== "checkerboard" && mode !== "solid") {
    throw new GnumarusBackgroundSettingsError("background settings have an invalid mode");
  }
  if (!isHexColor(color)) {
    throw new GnumarusBackgroundSettingsError("background settings have an invalid color");
  }
  if (outOfCanvasColor === undefined) {
    return { mode, color, outOfCanvasColor: DEFAULT_BACKGROUND_SETTINGS.outOfCanvasColor };
  }
  if (!isHexColor(outOfCanvasColor)) {
    throw new GnumarusBackgroundSettingsError("background settings have an invalid out of canvas color");
  }
  return { mode, color, outOfCanvasColor };
}

export function serializeBackgroundSettings(settings: GnumarusBackgroundSettings): string {
  const mode: GnumarusBackgroundMode = settings.mode === "solid" ? "solid" : "checkerboard";
  const color = isHexColor(settings.color) ? settings.color : DEFAULT_BACKGROUND_SETTINGS.color;
  const outOfCanvasColor = isHexColor(settings.outOfCanvasColor)
    ? settings.outOfCanvasColor
    : DEFAULT_BACKGROUND_SETTINGS.outOfCanvasColor;
  return JSON.stringify({ mode, color, outOfCanvasColor }, null, 2);
}
