export interface GnumarusAppZoomSettings {
  /** Application CSS zoom in whole/float percent (50..500). */
  percent: number;
}

export const DEFAULT_APP_ZOOM_SETTINGS: GnumarusAppZoomSettings = {
  percent: 100,
};

export const APP_ZOOM_SETTINGS_STORAGE_KEY = "gnumarus.settings.appZoom.v1";

export const GNUMARUS_APP_ZOOM_MIN_PERCENT = 50;
export const GNUMARUS_APP_ZOOM_MAX_PERCENT = 500;

export class GnumarusAppZoomSettingsError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GnumarusAppZoomSettingsError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Clamp an application zoom percent to 50..500, falling back to 100 if non-finite. */
export function clampAppZoomPercent(value: number): number {
  if (!Number.isFinite(value)) {
    return DEFAULT_APP_ZOOM_SETTINGS.percent;
  }
  return Math.min(GNUMARUS_APP_ZOOM_MAX_PERCENT, Math.max(GNUMARUS_APP_ZOOM_MIN_PERCENT, value));
}

/** CSS `zoom` value for a percent setting (120 -> "1.2", 100 -> "1"). */
export function appZoomCssValue(percent: number): string {
  return String(clampAppZoomPercent(percent) / 100);
}

export function parseAppZoomSettings(jsonText: string): GnumarusAppZoomSettings {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText) as unknown;
  } catch {
    throw new GnumarusAppZoomSettingsError("app zoom settings are not valid JSON");
  }
  if (!isRecord(parsed)) {
    throw new GnumarusAppZoomSettingsError("app zoom settings root must be an object");
  }
  const { percent } = parsed;
  if (typeof percent !== "number") {
    throw new GnumarusAppZoomSettingsError("app zoom settings have invalid fields");
  }
  return { percent: clampAppZoomPercent(percent) };
}

export function serializeAppZoomSettings(settings: GnumarusAppZoomSettings): string {
  return JSON.stringify({ percent: clampAppZoomPercent(settings.percent) }, null, 2);
}
