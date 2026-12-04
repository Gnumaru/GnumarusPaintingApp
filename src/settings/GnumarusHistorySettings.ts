/** Persisted undo-history settings (whether stacks travel with the project). */
export interface GnumarusHistorySettings {
  /** Save (and load) the undo/redo stacks with the project. Default off. */
  saveHistory: boolean;
  /** Max most-recent undo/redo entries persisted (0..1000). Default 200. */
  maxSteps: number;
  /** Max persisted texture bytes in MiB (0..200). Default 10. */
  maxTextureMB: number;
}

export const DEFAULT_HISTORY_SETTINGS: GnumarusHistorySettings = {
  saveHistory: false,
  maxSteps: 200,
  maxTextureMB: 10,
};

export const HISTORY_SETTINGS_STORAGE_KEY = "gnumarus.settings.history.v1";

export const GNUMARUS_MIN_HISTORY_STEPS = 0;
export const GNUMARUS_MAX_HISTORY_STEPS = 1000;
export const GNUMARUS_MIN_HISTORY_TEXTURE_MB = 0;
export const GNUMARUS_MAX_HISTORY_TEXTURE_MB = 200;

export class GnumarusHistorySettingsError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GnumarusHistorySettingsError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function clampHistorySteps(value: number): number {
  if (!Number.isFinite(value)) {
    return DEFAULT_HISTORY_SETTINGS.maxSteps;
  }
  return Math.min(GNUMARUS_MAX_HISTORY_STEPS, Math.max(GNUMARUS_MIN_HISTORY_STEPS, Math.floor(value)));
}

export function clampHistoryTextureMB(value: number): number {
  if (!Number.isFinite(value)) {
    return DEFAULT_HISTORY_SETTINGS.maxTextureMB;
  }
  return Math.min(GNUMARUS_MAX_HISTORY_TEXTURE_MB, Math.max(GNUMARUS_MIN_HISTORY_TEXTURE_MB, Math.floor(value)));
}

function clampHistorySettings(value: GnumarusHistorySettings): GnumarusHistorySettings {
  return {
    saveHistory: value.saveHistory,
    maxSteps: clampHistorySteps(value.maxSteps),
    maxTextureMB: clampHistoryTextureMB(value.maxTextureMB),
  };
}

export function parseHistorySettings(jsonText: string): GnumarusHistorySettings {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText) as unknown;
  } catch {
    throw new GnumarusHistorySettingsError("history settings are not valid JSON");
  }
  if (!isRecord(parsed)) {
    throw new GnumarusHistorySettingsError("history settings root must be an object");
  }
  const { saveHistory, maxSteps, maxTextureMB } = parsed;
  if (typeof saveHistory !== "boolean" || typeof maxSteps !== "number" || typeof maxTextureMB !== "number") {
    throw new GnumarusHistorySettingsError("history settings have invalid fields");
  }
  return clampHistorySettings({ saveHistory, maxSteps, maxTextureMB });
}

export function serializeHistorySettings(settings: GnumarusHistorySettings): string {
  return JSON.stringify(clampHistorySettings(settings), null, 2);
}
