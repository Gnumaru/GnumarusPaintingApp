/**
 * New-project dialog presets: named canvas size + texture storage bundles
 * applied to the dialog fields when selected. The storage subset mirrors
 * the project texture storage settings (format/mode/lossy quality); PNG
 * is always lossless.
 */
import {
  GNUMARUS_DEFAULT_FRAME_DURATION_SEC,
  clampFrameDurationSec,
} from "../animation/GnumarusAnimationModel";
import {
  clampStorageQuality,
  parseStorageFormat,
  type GnumarusStorageFormat,
} from "./GnumarusStorageSettings";

export interface GnumarusNewProjectPreset {
  /** Display name in the preset dropdown. */
  name: string;
  width: number;
  height: number;
  format: GnumarusStorageFormat;
  lossless: boolean;
  /** Lossy quality 0..100; only meaningful when lossless is false. */
  quality: number;
  /** Animation frames per second (the dialog derives frametime as 1/fps). */
  fps: number;
}

export const GNUMARUS_NEW_PROJECT_PRESETS: GnumarusNewProjectPreset[] = [
  { name: "pixel landscape", width: 400, height: 224, format: "webp", lossless: true, quality: 50, fps: 4 },
  { name: "pixel sprite small", width: 16, height: 16, format: "webp", lossless: true, quality: 50, fps: 4 },
  { name: "pixel sprite medium", width: 48, height: 48, format: "webp", lossless: true, quality: 50, fps: 4 },
  { name: "pixel sprite large", width: 128, height: 128, format: "webp", lossless: true, quality: 50, fps: 4 },
  { name: "Notes XLQ", width: 1920, height: 1080, format: "jxl", lossless: false, quality: 0, fps: 12 },
  { name: "Sketches MQ", width: 1920, height: 1080, format: "jxl", lossless: false, quality: 34, fps: 12 },
  { name: "Sketches HQ", width: 1920, height: 1080, format: "jxl", lossless: false, quality: 75, fps: 12 },
  { name: "digital painting lossless", width: 1920, height: 1080, format: "jxl", lossless: true, quality: 50, fps: 12 },
  { name: "digital painting lossy", width: 1920, height: 1080, format: "jxl", lossless: false, quality: 95, fps: 12 },
];

/** Display name of the preset selected by default in the new-project dialog. */
export const DEFAULT_NEW_PROJECT_PRESET = "digital painting lossless";

/** localStorage key for user-created new-file presets. */
export const GNUMARUS_NEW_FILE_PRESET_STORAGE_KEY = "gnumarus.newFilePresets.v1";

/** Maximum stored length of a user preset name. */
export const GNUMARUS_NEW_FILE_PRESET_NAME_MAX = 64;

/** Sort user presets alphabetically by name (stable, locale-aware). */
export function sortNewFilePresets(presets: GnumarusNewProjectPreset[]): GnumarusNewProjectPreset[] {
  return [...presets].sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Full preset list for the dialog dropdown and lookup: the built-ins in
 * shipping order, then the user presets sorted alphabetically.
 */
export function allNewProjectPresets(customPresets: GnumarusNewProjectPreset[]): GnumarusNewProjectPreset[] {
  return [...GNUMARUS_NEW_PROJECT_PRESETS, ...sortNewFilePresets(customPresets)];
}

/**
 * True when the name is already taken by a built-in or a user preset
 * (trimmed, case-insensitive — near-duplicates would collide in the
 * dropdown, whose user entries carry a `* ` display prefix).
 */
export function isNewFilePresetNameTaken(name: string, customPresets: GnumarusNewProjectPreset[]): boolean {
  const wanted = name.trim().toLowerCase();
  if (wanted.length === 0) {
    return false;
  }
  return allNewProjectPresets(customPresets).some((entry) => entry.name.toLowerCase() === wanted);
}

/** Validate one stored user preset (unknown/invalid entries are skipped). */
function parseNewFilePresetEntry(value: unknown): GnumarusNewProjectPreset | null {
  if (typeof value !== "object" || value === null) {
    return null;
  }
  const entry = value as Record<string, unknown>;
  const name = typeof entry["name"] === "string" ? entry["name"].trim().slice(0, GNUMARUS_NEW_FILE_PRESET_NAME_MAX) : "";
  if (name.length === 0) {
    return null;
  }
  const width = Math.floor(Number(entry["width"]));
  const height = Math.floor(Number(entry["height"]));
  if (!Number.isFinite(width) || !Number.isFinite(height)) {
    return null;
  }
  const format = parseStorageFormat(entry["format"]);
  const fps = Number(entry["fps"]);
  if (!Number.isFinite(fps) || fps <= 0) {
    return null;
  }
  const lossless = typeof entry["lossless"] === "boolean" ? (entry["lossless"] as boolean) : true;
  return {
    name,
    width: Math.min(16384, Math.max(1, width)),
    height: Math.min(16384, Math.max(1, height)),
    format,
    lossless: format === "png" ? true : lossless,
    quality: clampStorageQuality(Number(entry["quality"])),
    fps,
  };
}

/**
 * Parse a stored user-preset list (a JSON array of preset objects).
 * Invalid entries are skipped so one corrupt preset never wipes the rest.
 */
export function parseNewFilePresetList(jsonText: string): GnumarusNewProjectPreset[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText) as unknown;
  } catch {
    throw new Error("new file preset list is not valid JSON");
  }
  if (!Array.isArray(parsed)) {
    throw new Error("new file preset list root must be an array");
  }
  const presets: GnumarusNewProjectPreset[] = [];
  for (const item of parsed) {
    const preset = parseNewFilePresetEntry(item);
    if (preset !== null && !presets.some((entry) => entry.name.toLowerCase() === preset.name.toLowerCase())) {
      presets.push(preset);
    }
  }
  return presets;
}

/** Serialize user presets for localStorage. */
export function serializeNewFilePresetList(presets: GnumarusNewProjectPreset[]): string {
  return JSON.stringify(presets, null, 2);
}

/** Dialog field values produced by applying a preset (or null when unknown). */
export interface GnumarusNewProjectFields {
  width: number;
  height: number;
  format: GnumarusStorageFormat;
  lossless: boolean;
  quality: number;
  fps: number;
}

/** Fallback animation rate for the dialog when no preset applies. */
export const GNUMARUS_NEW_PROJECT_DEFAULT_FPS = 12;

/** Settings "Default frames per second" field: float, clamped 1..24, default 4. */
export const GNUMARUS_SETTINGS_FPS_MIN = 1;
export const GNUMARUS_SETTINGS_FPS_MAX = 24;
export const GNUMARUS_SETTINGS_FPS_DEFAULT = 4;

/**
 * Frametime in seconds for an fps rate, clamped to the project duration
 * range and rounded to 9 decimals for stable display (1/12 = 0.083333333).
 */
export function fpsToFrametimeSec(fps: number): number {
  if (!Number.isFinite(fps) || fps <= 0) {
    return GNUMARUS_DEFAULT_FRAME_DURATION_SEC;
  }
  return Math.round(clampFrameDurationSec(1 / fps) * 1e9) / 1e9;
}

/**
 * Frames per second for a frametime in seconds, clamped to the project
 * duration range and rounded to 6 decimals so linked fields don't drift
 * (typing the displayed frametime back yields the same fps).
 */
export function frametimeSecToFps(frametimeSec: number): number {
  if (!Number.isFinite(frametimeSec) || frametimeSec <= 0) {
    return GNUMARUS_NEW_PROJECT_DEFAULT_FPS;
  }
  const clamped = clampFrameDurationSec(frametimeSec);
  return Math.round((1 / clamped) * 1e6) / 1e6;
}

/** True while the raw input looks like an unfinished decimal (e.g. "0."). */
export function isPartialDecimal(raw: string): boolean {
  const text = raw.trim();
  return text === "" || text.endsWith(".") || text.endsWith("e") || text.endsWith("E");
}

/**
 * Parse a "Default frames per second" settings field value: the fps number
 * when the text is a usable positive rate, null while it is empty, partial
 * or garbage (same mid-typing guards as the new-project fps field).
 */
export function parseSettingsFps(raw: string): number | null {
  if (isPartialDecimal(raw)) {
    return null;
  }
  const fps = Number(raw);
  if (!Number.isFinite(fps) || fps <= 0) {
    return null;
  }
  return fps;
}

/** Clamp a frame rate into the settings field range (float, 1..24). */
export function clampSettingsFps(fps: number): number {
  if (!Number.isFinite(fps)) {
    return GNUMARUS_SETTINGS_FPS_DEFAULT;
  }
  return Math.min(GNUMARUS_SETTINGS_FPS_MAX, Math.max(GNUMARUS_SETTINGS_FPS_MIN, fps));
}

/**
 * Duration in seconds for a settings fps value (clamped 1..24, then the
 * same 1/x mapping with 9-decimal rounding as the new-project dialog).
 */
export function settingsDurationSecForFps(fps: number): number {
  return fpsToFrametimeSec(clampSettingsFps(fps));
}

/**
 * Frames per second displayed for a project duration: exact 1/x mapping
 * with the new-project 6-decimal rounding, so fractional rates are never
 * rounded away (duration 0.3 s shows 3.333333 fps).
 */
export function settingsFpsForDurationSec(durationSec: number): number {
  return frametimeSecToFps(durationSec);
}

/** Look up a preset by name, normalizing its storage values. */
export function applyNewProjectPreset(
  name: string,
  customPresets: GnumarusNewProjectPreset[] = [],
): GnumarusNewProjectFields | null {
  const preset = allNewProjectPresets(customPresets).find((entry) => entry.name === name);
  if (preset === undefined) {
    return null;
  }
  const format = parseStorageFormat(preset.format);
  const lossless = format === "png" ? true : preset.lossless;
  const fps = Number.isFinite(preset.fps) && preset.fps > 0 ? preset.fps : GNUMARUS_NEW_PROJECT_DEFAULT_FPS;
  return {
    width: Math.min(16384, Math.max(1, Math.floor(preset.width))),
    height: Math.min(16384, Math.max(1, Math.floor(preset.height))),
    format,
    lossless,
    quality: clampStorageQuality(preset.quality),
    fps,
  };
}
