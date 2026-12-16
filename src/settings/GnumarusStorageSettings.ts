/**
 * Project texture storage settings: how layer textures are encoded when
 * the project is saved. `format` selects the container (default WebP);
 * `lossless`/`quality` tune the lossy output of every lossy-capable format
 * (JPEG, JXL, WebP and AVIF; JPEG is always lossy), `pngLevel` tunes PNG
 * output, `jxlEffort` tunes the libjxl encoder effort (1..10, default 1)
 * when textures are saved as JXL and `avifSpeed` tunes the libavif
 * encoder speed (0 slowest..10 fastest, default 10) when textures are
 * saved as AVIF. JPEG output is a color file plus a grayscale alpha
 * companion.
 * `projectFile` selects the project data file itself:
 * zipped JSON (default) or plain JSON. Loading sniffs `.gpa`/`.json` and
 * `.jxl`/`.webp`/`.avif`/`.jpg`/`.png` per file, so these settings only
 * affect future saves. `textStorage` selects where rich text documents are
 * saved: inline in the project data file (`embedded`, the default), raw
 * `.html` files, or single-file `.zip` archives; loading sniffs each text
 * reference. `modelLighting` selects the default shading for 3D models when
 * rasterized: flat unlit colors (`unlit`, the default) or the file's own
 * lights with a directional fallback (`lit`); it only affects models
 * imported afterwards or touched by the 3D model transform / fly camera
 * tools, never the files.
 */
export type GnumarusStorageFormat = "jxl" | "webp" | "avif" | "jpg" | "png";

/** Project data file: zipped JSON archive (default) or plain JSON text. */
export type GnumarusProjectFileFormat = "gpa" | "json";

/**
 * Where rich text documents are stored on save: inline in the project data
 * file (default), one raw `.html` file per text under `texts/`, or one
 * single-file `.zip` per text under `texts/`. Loading sniffs each text
 * reference, so this setting only affects future saves.
 */
export type GnumarusTextStorage = "embedded" | "html" | "htmlZip";

/**
 * Where vector graphic documents are stored on save: raw `.svg` files
 * (default `compressed` single-file `.zip` archives) under `svgs/`, or
 * inline strings in the project data file (`embedded`). Loading sniffs
 * each vector reference, so this setting only affects future saves.
 */
export type GnumarusSvgStorage = "raw" | "compressed" | "embedded";

/**
 * How 3D models are shaded when rasterized: flat unlit colors drawn
 * directly from textures and vertex colors (`unlit`, the default), or lit
 * by the lights in the imported file with a directional light created when
 * the file has none (`lit`). This is the default stamped onto newly imported
 * models and applied when the 3D model transform / fly camera tools render
 * a model; rendering-only, never changes saved files.
 */
export type GnumarusModelLighting = "unlit" | "lit";

export interface GnumarusStorageSettings {
  /** Texture container format, default WebP. */
  format: GnumarusStorageFormat;
  /** Lossless output when true (default) for every lossy-capable format, lossy otherwise. */
  lossless: boolean;
  /** Lossy quality 0..100 for JPEG/JXL/WebP/AVIF, default 95; ignored unless lossy. */
  quality: number;
  /** PNG compression level 0..9, default 9. */
  pngLevel: number;
  /** JXL texture encoder effort 1..10, default 1. */
  jxlEffort: number;
  /** AVIF texture encoder speed 0..10 (0 slowest, 10 fastest), default 10. */
  avifSpeed: number;
  /** Brush tip JXL lossy quality 0..100, default 95. */
  brushQuality: number;
  /** Project data file format, default zipped JSON. */
  projectFile: GnumarusProjectFileFormat;
  /** Rich text storage, default inline in the project data file. */
  textStorage: GnumarusTextStorage;
  /** Vector graphic storage, default single-file ZIP archives. */
  svgStorage: GnumarusSvgStorage;
  /** 3D model shading, default flat unlit colors. */
  modelLighting: GnumarusModelLighting;
}

export const DEFAULT_STORAGE_SETTINGS: GnumarusStorageSettings = {
  format: "webp",
  lossless: true,
  quality: 95,
  pngLevel: 9,
  jxlEffort: 1,
  avifSpeed: 10,
  brushQuality: 95,
  projectFile: "gpa",
  textStorage: "embedded",
  svgStorage: "compressed",
  modelLighting: "unlit",
};

export const STORAGE_SETTINGS_STORAGE_KEY = "gnumarus.settings.storage.v1";

export const GNUMARUS_MIN_STORAGE_QUALITY = 0;
export const GNUMARUS_MAX_STORAGE_QUALITY = 100;

export const GNUMARUS_MIN_STORAGE_PNG_LEVEL = 0;
export const GNUMARUS_MAX_STORAGE_PNG_LEVEL = 9;

export const GNUMARUS_MIN_JXL_EFFORT = 1;
export const GNUMARUS_MAX_JXL_EFFORT = 10;

export const GNUMARUS_MIN_AVIF_SPEED = 0;
export const GNUMARUS_MAX_AVIF_SPEED = 10;

export class GnumarusStorageSettingsError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GnumarusStorageSettingsError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function clampStorageQuality(value: number): number {
  if (!Number.isFinite(value)) {
    return DEFAULT_STORAGE_SETTINGS.quality;
  }
  return Math.min(GNUMARUS_MAX_STORAGE_QUALITY, Math.max(GNUMARUS_MIN_STORAGE_QUALITY, Math.floor(value)));
}

export function clampStoragePngLevel(value: number): number {
  if (!Number.isFinite(value)) {
    return DEFAULT_STORAGE_SETTINGS.pngLevel;
  }
  return Math.min(
    GNUMARUS_MAX_STORAGE_PNG_LEVEL,
    Math.max(GNUMARUS_MIN_STORAGE_PNG_LEVEL, Math.floor(value)),
  );
}

export function clampJxlEffort(value: number): number {
  if (!Number.isFinite(value)) {
    return DEFAULT_STORAGE_SETTINGS.jxlEffort;
  }
  return Math.min(GNUMARUS_MAX_JXL_EFFORT, Math.max(GNUMARUS_MIN_JXL_EFFORT, Math.floor(value)));
}

export function clampAvifSpeed(value: number): number {
  if (!Number.isFinite(value)) {
    return DEFAULT_STORAGE_SETTINGS.avifSpeed;
  }
  return Math.min(GNUMARUS_MAX_AVIF_SPEED, Math.max(GNUMARUS_MIN_AVIF_SPEED, Math.floor(value)));
}

export function clampBrushQuality(value: number): number {
  if (!Number.isFinite(value)) {
    return DEFAULT_STORAGE_SETTINGS.brushQuality;
  }
  return Math.min(GNUMARUS_MAX_STORAGE_QUALITY, Math.max(GNUMARUS_MIN_STORAGE_QUALITY, Math.floor(value)));
}

export function parseStorageFormat(value: unknown): GnumarusStorageFormat {
  return value === "jxl" || value === "avif" || value === "jpg" || value === "png" ? value : "webp";
}

export function parseProjectFileFormat(value: unknown): GnumarusProjectFileFormat {
  return value === "json" ? "json" : "gpa";
}

export function parseModelLighting(value: unknown): GnumarusModelLighting {
  return value === "lit" ? "lit" : "unlit";
}

export function parseSvgStorage(value: unknown): GnumarusSvgStorage {
  if (value === "raw" || value === "embedded") {
    return value;
  }
  return "compressed";
}

export function parseTextStorage(value: unknown): GnumarusTextStorage {
  if (value === "html" || value === "htmlZip") {
    return value;
  }
  // Legacy value from before the option was renamed to "embedded".
  return "embedded";
}

/**
 * Unified lossy quality for JPEG/JXL/WebP/AVIF. Migration from the split
 * settings (shared `quality` default 50 plus a JPEG-only `jpgQuality`
 * default 95): a customized shared quality wins; otherwise a stored JPEG
 * quality wins — customized or the untouched 95, which is also the new
 * default; stores with neither fall back to the new default. When both
 * were customized, the shared one wins (it is the surviving setting).
 */
function parseUnifiedLossyQuality(quality: unknown, jpgQuality: unknown): number {
  if (typeof quality === "number" && quality !== 50) {
    return clampStorageQuality(quality);
  }
  if (typeof jpgQuality === "number") {
    return clampStorageQuality(jpgQuality);
  }
  if (typeof quality === "number") {
    return DEFAULT_STORAGE_SETTINGS.quality;
  }
  throw new GnumarusStorageSettingsError("storage settings have invalid fields");
}

export function parseStorageSettings(jsonText: string): GnumarusStorageSettings {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText) as unknown;
  } catch {
    throw new GnumarusStorageSettingsError("storage settings are not valid JSON");
  }
  if (!isRecord(parsed)) {
    throw new GnumarusStorageSettingsError("storage settings root must be an object");
  }
  const { format, lossless, quality, pngLevel, jxlEffort, avifSpeed, brushQuality, projectFile, textStorage, svgStorage, modelLighting } = parsed;
  if (typeof lossless !== "boolean") {
    throw new GnumarusStorageSettingsError("storage settings have invalid fields");
  }
  return {
    format: parseStorageFormat(format),
    lossless,
    quality: parseUnifiedLossyQuality(quality, parsed.jpgQuality),
    pngLevel: typeof pngLevel === "number" ? clampStoragePngLevel(pngLevel) : DEFAULT_STORAGE_SETTINGS.pngLevel,
    jxlEffort: typeof jxlEffort === "number" ? clampJxlEffort(jxlEffort) : DEFAULT_STORAGE_SETTINGS.jxlEffort,
    avifSpeed: typeof avifSpeed === "number" ? clampAvifSpeed(avifSpeed) : DEFAULT_STORAGE_SETTINGS.avifSpeed,
    brushQuality:
      typeof brushQuality === "number" ? clampBrushQuality(brushQuality) : DEFAULT_STORAGE_SETTINGS.brushQuality,
    projectFile: parseProjectFileFormat(projectFile),
    textStorage: parseTextStorage(textStorage),
    svgStorage: parseSvgStorage(svgStorage),
    modelLighting: parseModelLighting(modelLighting),
  };
}

export function serializeStorageSettings(settings: GnumarusStorageSettings): string {
  return JSON.stringify(
    {
      format: parseStorageFormat(settings.format),
      lossless: settings.lossless,
      quality: clampStorageQuality(settings.quality),
      pngLevel: clampStoragePngLevel(settings.pngLevel),
      jxlEffort: clampJxlEffort(settings.jxlEffort),
      avifSpeed: clampAvifSpeed(settings.avifSpeed),
      brushQuality: clampBrushQuality(settings.brushQuality),
      projectFile: parseProjectFileFormat(settings.projectFile),
      textStorage: parseTextStorage(settings.textStorage),
      svgStorage: parseSvgStorage(settings.svgStorage),
      modelLighting: parseModelLighting(settings.modelLighting),
    },
    null,
    2,
  );
}
