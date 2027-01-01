import { unzipSync, zipSync } from "fflate";
import { sanitizeTextHtml } from "../text/GnumarusTextSanitize";
import {
  assistantHandleCount,
  DEFAULT_ASSISTANT_SNAP_DISTANCE_PX,
  defaultVanishingPointHandles,
  upgradeLegacyEllipseHandles,
  upgradeLegacyFisheyeHandles,
  upgradeLegacyTwoPointHandles,
  type GnumarusAssistantType,
} from "../canvas/GnumarusAssistants";
import {
  GNUMARUS_TILE_MAX_DIMENSION,
  GNUMARUS_TILE_MIN_DIMENSION,
  isValidTilePlacement,
  type GnumarusTilePlacement,
} from "../tilemap/GnumarusTilemap";
import {
  atlasTileKey,
  GNUMARUS_ATLAS_MAX_TILE_INDEX,
  GNUMARUS_ATLAS_TILE_SIZE,
} from "../atlas/GnumarusAtlas";
import type { GnumarusTextDocument } from "../text/GnumarusText";
import { parseFlyCamPose, type GnumarusFlyPose } from "../canvas/GnumarusFlyCamera";
import {
  clampAvifSpeed,
  clampJxlEffort,
  clampStoragePngLevel,
  clampStorageQuality,
  clampWebpEffortLevel,
  clampWebpMethod,
  clampWebpNearLossless,
  parseModelLighting,
  parseStorageFormat,
  type GnumarusModelLighting,
  type GnumarusStorageFormat,
} from "../settings/GnumarusStorageSettings";
import {
  DEFAULT_BACKGROUND_SETTINGS,
  parseBackgroundMode,
  type GnumarusBackgroundSettings,
} from "../settings/GnumarusBackgroundSettings";
import { parsePaperTextureId, type GnumarusPaperTextureId } from "../settings/GnumarusPaperTexture";
import {
  DEFAULT_CHECKER_SETTINGS,
  clampCheckerSize,
  type GnumarusCheckerSettings,
} from "../settings/GnumarusCheckerSettings";
import {
  DEFAULT_GRID_SETTINGS,
  clampGridMinZoom,
  clampGridOpacityPercent,
  type GnumarusGridSettings,
} from "../settings/GnumarusGridSettings";
import type { GnumarusLayerTransform } from "../canvas/GnumarusViewportMath";
import { IDENTITY_LAYER_TRANSFORM } from "../canvas/GnumarusViewportMath";
import { parseChannelLock, parseLayerBlendMode, type GnumarusChannelLock, type GnumarusLayerBlendMode } from "../canvas/GnumarusPixelBuffer";
import type { GnumarusHistoryManifest } from "../history/GnumarusHistoryPersist";
import { parseHistoryManifest } from "../history/GnumarusHistoryPersist";
import { parseBrushPreset, type GnumarusBrushPreset } from "../canvas/GnumarusBrushPresets";
import { parseSelectionBrushMode, type GnumarusSelectionBrushMode } from "../canvas/GnumarusPixelBuffer";
import { parseHdriToneMapping, type GnumarusHdriToneMapping } from "../hdri/GnumarusHdri";
import {
  parseBlurMode,
  parseRecolorModel,
  parseShadeHuePath,
  parseShadeMode,
  type GnumarusBlurMode,
  type GnumarusRecolorModel,
  type GnumarusShadeHuePath,
  type GnumarusShadeMode,
} from "../retouch/GnumarusRetouch";
import { sanitizeLayerMasks, sanitizeLayerParents } from "../canvas/GnumarusLayerTree";
import {
  clampFrameDurationSec,
  defaultFrameName,
  ensureFrameNames,
  normalizeFrameName,
  GNUMARUS_DEFAULT_FRAME_DURATION_SEC,
} from "../animation/GnumarusAnimationModel";

export interface GnumarusCellRef {
  frame: number;
  file: string;
}

export interface GnumarusTextureMeta {
  id: string;
  name: string;
  width: number;
  height: number;
  file: string;
}

export interface GnumarusTextMeta {
  id: string;
  name: string;
  /** Inline document (project-file text storage); mutually exclusive with file. */
  document?: GnumarusTextDocument;
  /** External file under texts/ (raw .html or single-file .zip); mutually exclusive with document. */
  file?: string;
}

export interface GnumarusSvgMeta {
  id: string;
  name: string;
  /** Inline SVG document (embedded storage); mutually exclusive with file. */
  document?: { svg: string };
  /** External file under svgs/ (raw .svg or single-file .zip); mutually exclusive with document. */
  file?: string;
}

export interface GnumarusModel3dMeta {
  id: string;
  name: string;
  /** External model file under 3dmodels/; models are always stored as raw files. */
  file: string;
  /** Persisted orbit view (defaults to the classic 3/4 angle when absent). */
  view?: GnumarusModel3dView;
  /** Shading used the last time a tool rendered this model (default unlit). */
  lighting?: GnumarusModelLighting;
}

/** Raw HDRI image stored under hdri/ plus its display tone-mapping settings. */
export interface GnumarusHdriMeta {
  id: string;
  name: string;
  /** External raw file under hdri/ (`<id>.hdr` or `<id>.exr`). */
  file: string;
  /** Source dimensions when known (from import decode), for metadata/placeholders. */
  width?: number;
  height?: number;
  /** Asset-level tone-mapping settings for display thumbnails/cell previews. */
  toneMapping?: GnumarusHdriToneMapping;
}

export interface GnumarusTilemapMeta {
  id: string;
  name: string;
  /** Tileset texture id (any project texture). */
  tilesetId: string;
  /** Tile width/height in pixels (1..1024, not necessarily square). */
  tileWidth: number;
  tileHeight: number;
  /** Sparse placements; grid origin is the top-left corner. */
  tiles: GnumarusTilePlacement[];
}

/** One paintable atlas tile: grid coords plus its own texture. */
export interface GnumarusAtlasTileMeta {
  x: number;
  y: number;
  textureId: string;
}

/** Paintable texture atlas: fixed-size tile grid, sparse (only painted tiles exist). */
export interface GnumarusAtlasMeta {
  id: string;
  name: string;
  /** Tile edge in pixels (fixed: only GNUMARUS_ATLAS_TILE_SIZE parses). */
  tileSize: number;
  /** Sparse tiles; grid origin is the top-left corner of tile (0, 0). */
  tiles: GnumarusAtlasTileMeta[];
}

/** One comic-panel hole (a transparent window; closed implicitly). */
export interface GnumarusPanelHoleMeta {
  id: string;
  /** Vertices in texture pixels; at least 3 finite points. */
  points: Array<{ x: number; y: number }>;
  /** Centered frame width in px (0 = no frame). */
  frameWidth: number;
  /** Frame color as `#rrggbb`. */
  frameColor: string;
}

/** Comic panel content (knockout solid + holes; always inline). */
export interface GnumarusPanelMeta {
  id: string;
  name: string;
  document: {
    /** Solid color as `#rrggbb` (gaps between holes read as gutters). */
    color: string;
    holes: GnumarusPanelHoleMeta[];
  };
}

/** Named frame sub-rectangle (an arbitrary crop of a composited frame). Unique names project-wide. */
export interface GnumarusRegionMeta {
  id: string;
  name: string;
  /** 0-based project frame this region crops. */
  frame: number;
  /** Top-left corner in frame pixels. */
  x: number;
  y: number;
  /** Size in frame pixels (at least 1x1). */
  w: number;
  h: number;
}

export interface GnumarusContentMeta {
  id: string;
  name: string;
  /** Null means the content carries only settings and renders nothing. */
  textureId: string | null;
  /** Rich text shown instead of a texture; mutually exclusive with textureId. */
  textId: string | null;
  /** Vector graphic shown instead of a texture or text; mutually exclusive with both. */
  svgId: string | null;
  /** 3D model shown instead of a texture, text or vector; mutually exclusive with all. */
  model3dId: string | null;
  /** Tilemap shown instead of a texture, text, vector or 3D model; mutually exclusive with all. */
  tilemapId: string | null;
  /** Paintable texture atlas shown instead of every other kind; mutually exclusive with all. Absent in legacy files means none. */
  atlasId?: string | null;
  /** Comic panel shown instead of every other kind; mutually exclusive with all. Absent in legacy files means none. */
  panelId?: string | null;
  /** Raw HDRI shown instead of every other kind; mutually exclusive with all. Absent in legacy files means none. */
  hdriId?: string | null;
  /** Saved fly-camera pose for editing this content; null when never flown. */
  flyCam: GnumarusFlyPose | null;
  transform: GnumarusLayerTransform;
}

export interface GnumarusMatrixCellRef {
  layer: string;
  frame: number;
  content: string;
}

export interface GnumarusFrameDurationRef {
  frame: number;
  duration: number;
}

export interface GnumarusNamedAnimationFrameMeta {
  /** 0-based project frame index. */
  frame: number;
  /** Per-frame duration override in seconds, or null for the project duration. */
  duration: number | null;
}

export interface GnumarusNamedAnimationMeta {
  name: string;
  loop: boolean;
  pingpong: boolean;
  reverse: boolean;
  frames: GnumarusNamedAnimationFrameMeta[];
  /** Tag color as `#rrggbb`; optional for legacy files (defaults to black). */
  color?: string;
}

export interface GnumarusAnimationMeta {
  frames: number;
  currentFrame: number;
  /** Project-wide fallback in seconds when a frame has no explicit duration. */
  defaultFrameDuration: number;
  /** Only frames with an explicit duration are listed. */
  frameDurations: GnumarusFrameDurationRef[];
  /** Display names per frame index (length matches frames). */
  frameNames: string[];
  /** Named frame sequences (may be empty). */
  namedAnimations: GnumarusNamedAnimationMeta[];
  /** Selected named animation, or null for the full timeline. */
  activeAnimation: string | null;
  /**
   * Active layer id restored on open; absent in legacy files (or unknown
   * ids) means the top layer.
   */
  activeLayer?: string;
  textures: GnumarusTextureMeta[];
  texts: GnumarusTextMeta[];
  svgs: GnumarusSvgMeta[];
  models3d: GnumarusModel3dMeta[];
  /** Raw HDRI images (absent in legacy files means none). */
  hdris?: GnumarusHdriMeta[];
  tilemaps: GnumarusTilemapMeta[];
  /** Paintable texture atlases (absent in legacy files means none). */
  atlases?: GnumarusAtlasMeta[];
  /** Comic panels (absent in legacy files means none). */
  panels?: GnumarusPanelMeta[];
  /** Named frame regions (absent in legacy files means none). */
  regions?: GnumarusRegionMeta[];
  contents: GnumarusContentMeta[];
  cells: GnumarusMatrixCellRef[];
}

export interface GnumarusLayerMeta {
  id: string;
  name: string;
  visible: boolean;
  /** Edit lock (blocks content edits, keeps rendering); absent means unlocked. */
  locked?: boolean;
  opacity: number;
  /** Compositing blend mode; absent in legacy files means normal. */
  blend?: GnumarusLayerBlendMode;
  lockedChannels: GnumarusChannelLock;
  /** Nesting parent (null/absent = root); unknown/self/cyclic links load as roots. */
  parentId?: string | null;
  /** Layer mask (modulates the parent instead of rendering); absent means normal. */
  mask?: boolean;
  /** Legacy size/transform/cells: present in old files, omitted in new ones. */
  width?: number;
  height?: number;
  transform?: GnumarusLayerTransform;
  cells?: GnumarusCellRef[];
}

export interface GnumarusProjectMeta {
  app: string;
  version: 3;
  width: number;
  height: number;
  layers: GnumarusLayerMeta[];
  animation: GnumarusAnimationMeta;
  /**
   * Texture storage settings at save time (format, lossless mode, lossy
   * quality, PNG level, JXL encoding effort, AVIF encoding speed, WebP
   * method/effort/near-lossless): reopening adopts them for future saves.
   * Absent in legacy files means sniff the format from the texture files.
   */
  storage?: GnumarusProjectTextureStorage;
  /** Snapshot of the tool options at save time; absent means keep current settings. */
  toolOptions?: GnumarusToolOptions;
  /** Snapshot of the export dialog at save time; absent means keep current settings. */
  exportDialog?: GnumarusExportDialogOptions;
  /** Canvas background settings at save time; absent in legacy files means keep current settings. */
  background?: GnumarusBackgroundSettings;
  /** Checkerboard pattern settings at save time; absent in legacy files means keep current settings. */
  checker?: GnumarusCheckerSettings;
  /** Pixel grid settings at save time; absent in legacy files means keep current settings. */
  grid?: GnumarusGridSettings;
  /** Painting assistants (frame-independent guides); absent in legacy files means none. */
  assistants?: GnumarusAssistantMeta[];
  /** Persisted undo/redo stacks (inline manifest + `history/*.jxl` files); absent means none. */
  history?: GnumarusHistoryManifest;
}

/** One stored painting assistant (geometry in project pixels, centered origin). */
export interface GnumarusAssistantMeta {
  id: string;
  name: string;
  type: string;
  visible?: boolean;
  locked?: boolean;
  snapping?: boolean;
  solo?: boolean;
  handles: Array<{ x: number; y: number }>;
  options?: Record<string, number>;
}

/** Tool options snapshot: every per-tool setting plus the selected brush preset. */
export interface GnumarusToolOptions {
  brushPresetName: string;
  brush: GnumarusBrushPreset;
  /**
   * Remembered brush parameters for each preset used in the project; absent
   * in legacy files (the current `brush` still restores the active preset).
   */
  brushPresetStates?: GnumarusBrushPreset[];
  brushAngle: number;
  brushSource: "tip" | "selection";
  selectionBrushMode: GnumarusSelectionBrushMode;
  paintTipName: string;
  paintDualName: string;
  maxBrushSize: number;
  lineWidth: number;
  lineWidthMin: number;
  lineShape: "square" | "circle" | "line";
  lineAntialias: boolean;
  curveWidth: number;
  curveWidthMin: number;
  curveShape: "square" | "circle" | "line";
  curveAntialias: boolean;
  shapeWidth: number;
  shapeFilled: boolean;
  shapeAntialias: boolean;
  gradientMode: "linear" | "radial";
  gradientDither: boolean;
  retouchSize: number;
  shadeMode: GnumarusShadeMode;
  shadeHuePath: GnumarusShadeHuePath;
  shadeAmount: number;
  blurMode: GnumarusBlurMode;
  recolorTolerance: number;
  recolorModel: GnumarusRecolorModel;
  bucketThreshold: number;
  bucketContiguous: boolean;
  bucketGapSize: number;
  featherRadius: number;
  growShrinkPx: number;
  tileTilesetId: string | null;
  pressureSensitivity: boolean;
  assistantSnapDistance: number;
}

export const GNUMARUS_APP_ID = "GnumarusPaintingAndAnimationApp";
export const GNUMARUS_PROJECT_FILE = "project.json";
/** Zipped project archive holding a single `project.json` entry. */
export const GNUMARUS_PROJECT_ARCHIVE_FILE = "project.gpa";

export class GnumarusProjectError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GnumarusProjectError";
  }
}

export function cellFilePath(layerId: string, frame: number): string {
  return `cells/${layerId}_frame${frame}.png`;
}

export function textureFilePath(textureId: string, ext = "png"): string {
  return `textures/${textureId}.${ext}`;
}

/** Raw HTML file for one text entry (`html` text storage mode). */
export function textFilePath(textId: string): string {
  return `texts/${textId}.html`;
}

/** Single-file ZIP holding one text entry (`htmlZip` text storage mode). */
export function textArchivePath(textId: string): string {
  return `texts/${textId}.zip`;
}

/** Valid external text file: `texts/<stem>.html` or `texts/<stem>.zip` (no traversal). */
export function parseTextFilePath(file: unknown): string | null {
  if (typeof file !== "string") {
    return null;
  }
  const match = /^texts\/([A-Za-z0-9_-]+)\.(html|zip)$/.exec(file);
  return match === null ? null : file;
}

/** Raw SVG file for one vector entry (`raw` svg storage mode). */
export function svgFilePath(svgId: string): string {
  return `svgs/${svgId}.svg`;
}

/** Single-file ZIP holding one vector entry (`compressed` svg storage mode). */
export function svgArchivePath(svgId: string): string {
  return `svgs/${svgId}.zip`;
}

/** Valid external vector file: `svgs/<stem>.svg` or `svgs/<stem>.zip` (no traversal). */
export function parseSvgFilePath(file: unknown): string | null {
  if (typeof file !== "string") {
    return null;
  }
  const match = /^svgs\/([A-Za-z0-9_-]+)\.(svg|zip)$/.exec(file);
  return match === null ? null : file;
}

/** Pack one SVG document as a single-file ZIP (`<svgId>.svg` inside). */
export function encodeSvgArchive(svgId: string, svg: string): Uint8Array {
  return zipSync({ [`${svgId}.svg`]: new TextEncoder().encode(svg) }, { level: 9 });
}

/**
 * Decode an external vector file to its SVG string. Raw `.svg` decodes
 * directly; `.zip` must hold exactly the matching `<stem>.svg` entry.
 * Throws GnumarusProjectError on corrupt archives or mismatched entries.
 */
export function decodeSvgFile(file: string, bytes: Uint8Array): string {
  const valid = parseSvgFilePath(file);
  if (valid === null) {
    throw new GnumarusProjectError(`project.json has a vector graphic with an invalid file: ${file}`);
  }
  if (file.endsWith(".svg")) {
    return new TextDecoder().decode(bytes);
  }
  let entries: Record<string, Uint8Array>;
  try {
    entries = unzipSync(bytes) as Record<string, Uint8Array>;
  } catch {
    throw new GnumarusProjectError(`vector file is not a valid archive: ${file}`);
  }
  const stem = file.slice("svgs/".length, -".zip".length);
  const expected = `${stem}.svg`;
  const names = Object.keys(entries);
  if (names.length !== 1 || names[0] !== expected || entries[expected] === undefined) {
    throw new GnumarusProjectError(`vector archive has no ${expected} inside: ${file}`);
  }
  return new TextDecoder().decode(entries[expected] as Uint8Array);
}

/** 3D model extensions readable via three.js loaders (plus .blend via in-memory glTF). */
export const SUPPORTED_MODEL3D_EXTENSIONS = ["glb", "gltf", "obj", "stl", "ply", "fbx", "dae", "3mf", "amf", "blend"] as const;

export type GnumarusModel3dExtension = (typeof SUPPORTED_MODEL3D_EXTENSIONS)[number];

/** Lowercase 3D model extension of a file name, or null when unsupported. */
export function parseModel3dExtension(fileName: string): GnumarusModel3dExtension | null {
  const dot = fileName.toLowerCase().lastIndexOf(".");
  if (dot < 0) {
    return null;
  }
  const ext = fileName.toLowerCase().slice(dot + 1);
  return (SUPPORTED_MODEL3D_EXTENSIONS as readonly string[]).includes(ext)
    ? (ext as GnumarusModel3dExtension)
    : null;
}

/** Raw model file for one 3D entry (`3dmodels/<id>.<ext>`). */
export function model3dFilePath(modelId: string, ext: string): string {
  return `3dmodels/${modelId}.${ext.toLowerCase()}`;
}

/** Valid external model file: `3dmodels/<stem>.<supported ext>` (no traversal). */
export function parseModel3dFilePath(file: unknown): string | null {
  if (typeof file !== "string") {
    return null;
  }
  const match = /^3dmodels\/([A-Za-z0-9_-]+)\.([A-Za-z0-9]+)$/.exec(file);
  if (match === null || parseModel3dExtension(file) === null) {
    return null;
  }
  return file;
}

/** Raw HDRI file for one HDRI entry (`hdri/<id>.<hdr|exr>`), original format/ext. */
export function hdriFilePath(hdriId: string, ext: string): string {
  return `hdri/${hdriId}.${ext.toLowerCase()}`;
}

/** Valid raw HDRI file path: `hdri/<stem>.<hdr|exr>` (no traversal). */
export function parseHdriFilePath(file: unknown): string | null {
  if (typeof file !== "string") {
    return null;
  }
  const match = /^hdri\/([A-Za-z0-9_-]+)\.([A-Za-z0-9]+)$/.exec(file);
  if (match === null) {
    return null;
  }
  const ext = (match[2] ?? "").toLowerCase();
  return ext === "hdr" || ext === "exr" ? file : null;
}

/** Orbit view of a 3D model: azimuth/elevation in degrees, camera distance, pan in unit-box units. */
export interface GnumarusModel3dView {
  azimuth: number;
  elevation: number;
  distance: number;
  panX: number;
  panY: number;
}

/** Default view: classic 3/4 angle matching the original fixed render. */
export const GNUMARUS_MODEL3D_DEFAULT_VIEW: GnumarusModel3dView = {
  azimuth: 39.8,
  elevation: 24.1,
  distance: 3.43,
  panX: 0,
  panY: 0,
};

function finiteOr(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

/** Lenient view parse: out-of-range or missing fields fall back to defaults. */
export function parseModel3dView(value: unknown): GnumarusModel3dView {
  if (!isRecord(value)) {
    return { ...GNUMARUS_MODEL3D_DEFAULT_VIEW };
  }
  const clamp = (raw: number, min: number, max: number): number => Math.min(max, Math.max(min, raw));
  return {
    azimuth: finiteOr(value["azimuth"], GNUMARUS_MODEL3D_DEFAULT_VIEW.azimuth),
    elevation: clamp(finiteOr(value["elevation"], GNUMARUS_MODEL3D_DEFAULT_VIEW.elevation), -89, 89),
    distance: clamp(finiteOr(value["distance"], GNUMARUS_MODEL3D_DEFAULT_VIEW.distance), 0.5, 50),
    panX: clamp(finiteOr(value["panX"], 0), -10, 10),
    panY: clamp(finiteOr(value["panY"], 0), -10, 10),
  };
}

/** Pack one text document as a single-file ZIP (`<textId>.html` inside). */
export function encodeTextArchive(textId: string, html: string): Uint8Array {
  return zipSync({ [`${textId}.html`]: new TextEncoder().encode(html) }, { level: 9 });
}

/**
 * Decode an external text file to its HTML string. Raw `.html` decodes
 * directly; `.zip` must hold exactly the matching `<stem>.html` entry.
 * Throws GnumarusProjectError on corrupt archives or mismatched entries.
 */
export function decodeTextFile(file: string, bytes: Uint8Array): string {
  const valid = parseTextFilePath(file);
  if (valid === null) {
    throw new GnumarusProjectError(`project.json has a text with an invalid file: ${file}`);
  }
  if (file.endsWith(".html")) {
    return new TextDecoder().decode(bytes);
  }
  let entries: Record<string, Uint8Array>;
  try {
    entries = unzipSync(bytes) as Record<string, Uint8Array>;
  } catch {
    throw new GnumarusProjectError(`text file is not a valid archive: ${file}`);
  }
  const stem = file.slice("texts/".length, -".zip".length);
  const expected = `${stem}.html`;
  const names = Object.keys(entries);
  if (names.length !== 1 || names[0] !== expected || entries[expected] === undefined) {
    throw new GnumarusProjectError(`text archive has no ${expected} inside: ${file}`);
  }
  return new TextDecoder().decode(entries[expected] as Uint8Array);
}

export function createDefaultProject(width: number, height: number): GnumarusProjectMeta {
  return {
    app: GNUMARUS_APP_ID,
    version: 3,
    width,
    height,
    layers: [
      {
        id: "layer0",
        name: "L1",
        visible: true,
        opacity: 1,
        lockedChannels: { r: false, g: false, b: false, a: false },
        blend: "normal",
      },
    ],
    animation: {
      frames: 1,
      currentFrame: 0,
      defaultFrameDuration: GNUMARUS_DEFAULT_FRAME_DURATION_SEC,
      frameDurations: [],
      frameNames: [defaultFrameName(0)],
      namedAnimations: [],
      activeAnimation: null,
      regions: [],
      textures: [{ id: "layer0", name: "t1", width, height, file: textureFilePath("layer0") }],
      texts: [],
      svgs: [],
      models3d: [],
      hdris: [],
      tilemaps: [],
      atlases: [],
      panels: [],
      contents: [
        {
          id: "content1",
          name: "C1",
          textureId: "layer0",
          textId: null,
          svgId: null,
          model3dId: null,
          tilemapId: null,
          atlasId: null,
          panelId: null,
          hdriId: null,
          flyCam: null,
          transform: { ...IDENTITY_LAYER_TRANSFORM },
        },
      ],
      cells: [{ layer: "layer0", frame: 0, content: "content1" }],
    },
  };
}

export function serializeProject(project: GnumarusProjectMeta): string {
  return JSON.stringify(project, null, 2);
}

/**
 * Pack serialized project JSON as a ZIP archive at maximum compression,
 * with a single `project.json` entry identical to the plain bytes.
 */
export function encodeProjectArchive(jsonText: string): Uint8Array {
  return zipSync({ [GNUMARUS_PROJECT_FILE]: new TextEncoder().encode(jsonText) }, { level: 9 });
}

/** Unpack a project archive back to its serialized JSON text. */
export function decodeProjectArchive(bytes: Uint8Array): string {
  let entries: Record<string, Uint8Array>;
  try {
    entries = unzipSync(bytes);
  } catch (error) {
    throw new GnumarusProjectError(
      `project.gpa is not a valid zip archive (${error instanceof Error ? error.message : String(error)})`,
    );
  }
  const inner = entries[GNUMARUS_PROJECT_FILE];
  if (inner === undefined) {
    throw new GnumarusProjectError("project.gpa has no project.json inside");
  }
  return new TextDecoder().decode(inner);
}

/** Texture container extensions used for project texture files. */
export const GNUMARUS_TEXTURE_EXTENSIONS = ["jxl", "webp", "avif", "png", "jpg"] as const;

/**
 * Companion grayscale alpha file for a JPEG texture file, or null when the
 * path is not a JPEG color file (companions never nest).
 */
export function textureAlphaCompanion(file: string): string | null {
  if (!file.endsWith(".jpg") || file.endsWith(".alpha.jpg")) {
    return null;
  }
  return `${file.slice(0, -".jpg".length)}.alpha.jpg`;
}

/**
 * Content directories owned by a project folder. Created on every save even
 * when empty so users can drop files in for the content-manager discovery.
 * Legacy `cells/` is read-only (migration source, never written) and
 * tilemaps live inline in project.json, so neither is included; the
 * `brushes/` cache lives in origin private storage, not in projects.
 */
export const GNUMARUS_PROJECT_CONTENT_DIRS = ["textures", "texts", "svgs", "3dmodels", "hdri"] as const;

export type GnumarusDiscoveredContentKind = "texture" | "text" | "svg" | "model3d" | "hdri";

/**
 * Classify a project-relative file path for content discovery: only the
 * right type in the right directory counts, regardless of the current
 * storage settings (any supported extension/mode). JPEG alpha companions
 * (`*.alpha.jpg`) are storage artifacts, never standalone content, so they
 * are ignored. Returns null for anything else (wrong dir, wrong type,
 * traversal attempts, companions).
 */
export function classifyDiscoveredContentFile(file: unknown): GnumarusDiscoveredContentKind | null {
  if (typeof file !== "string" || file.includes("\\")) {
    return null;
  }
  const lower = file.toLowerCase();
  if (lower.startsWith("textures/")) {
    if (lower.endsWith(".alpha.jpg")) {
      return null;
    }
    const dot = lower.lastIndexOf(".");
    if (dot < 0) {
      return null;
    }
    const ext = lower.slice(dot + 1);
    if (!(GNUMARUS_TEXTURE_EXTENSIONS as readonly string[]).includes(ext)) {
      return null;
    }
    return textureFileStem(file) === null ? null : "texture";
  }
  if (lower.startsWith("texts/")) {
    return parseTextFilePath(file) === null ? null : "text";
  }
  if (lower.startsWith("svgs/")) {
    return parseSvgFilePath(file) === null ? null : "svg";
  }
  if (lower.startsWith("3dmodels/")) {
    return parseModel3dFilePath(file) === null ? null : "model3d";
  }
  if (lower.startsWith("hdri/")) {
    return parseHdriFilePath(file) === null ? null : "hdri";
  }
  return null;
}

/** Stem of a `textures/<stem>.<ext>` path, or null when malformed. */
export function textureFileStem(file: string): string | null {
  const match = /^textures\/([A-Za-z0-9_-]+)\.[A-Za-z0-9]+$/.exec(file);
  return match === null || match[1] === undefined ? null : match[1];
}

/**
 * Every file path referenced by a project: texture files, their JPEG alpha
 * companions, external text files, legacy per-cell files, and persisted
 * undo-history payloads (`history/*.jxl`, legacy `history/*.bin`).
 */
export function collectProjectFileReferences(project: GnumarusProjectMeta): Set<string> {
  const out = new Set<string>();
  for (const texture of project.animation.textures) {
    out.add(texture.file);
    const companion = textureAlphaCompanion(texture.file);
    if (companion !== null) {
      out.add(companion);
    }
  }
  for (const text of project.animation.texts) {
    if (text.file !== undefined) {
      out.add(text.file);
    }
  }
  for (const vector of project.animation.svgs) {
    if (vector.file !== undefined) {
      out.add(vector.file);
    }
  }
  for (const model of project.animation.models3d) {
    out.add(model.file);
  }
  for (const hdri of project.animation.hdris ?? []) {
    out.add(hdri.file);
  }
  for (const layer of project.layers) {
    for (const cell of layer.cells ?? []) {
      out.add(cell.file);
    }
  }
  for (const file of collectHistoryFileReferences(project.history)) {
    out.add(file);
  }
  return out;
}

/** Every `history/*.jxl` payload (plus legacy `history/*.bin`) referenced by a history manifest. */
export function collectHistoryFileReferences(manifest: GnumarusHistoryManifest | undefined): Set<string> {
  const out = new Set<string>();
  if (manifest === undefined) {
    return out;
  }
  const collectRef = (ref: { file: string }): void => {
    if (typeof ref.file === "string" && ref.file.length > 0) {
      out.add(ref.file);
    }
  };
  const collectDiff = (diff: { before: { file: string }; after: { file: string } }): void => {
    collectRef(diff.before);
    collectRef(diff.after);
  };
  for (const entry of [...manifest.undo, ...manifest.redo]) {
    switch (entry.type) {
      case "stroke":
        collectDiff(entry.diff);
        break;
      case "merge":
        if (entry.merge.lowerDiff !== null) {
          collectDiff(entry.merge.lowerDiff);
        }
        collectRef(entry.merge.upper.buffer);
        break;
      case "resize":
        collectRef(entry.resize.beforeBuffer);
        collectRef(entry.resize.afterBuffer);
        break;
      case "fit":
        collectRef(entry.fit.beforeBuffer);
        collectRef(entry.fit.afterBuffer);
        break;
      case "fitBatch":
        for (const fit of entry.fits) {
          collectRef(fit.beforeBuffer);
          collectRef(fit.afterBuffer);
        }
        break;
      case "reloadBatch":
        for (const reload of entry.reloads) {
          collectRef(reload.beforeBuffer);
          collectRef(reload.afterBuffer);
        }
        break;
      default:
        break;
    }
  }
  return out;
}

/**
 * Every texture path that can exist for one stem (`t1`, `t2`, ...): one per
 * container extension plus the JPEG alpha companion.
 */
export function staleTextureCandidates(stem: string): string[] {
  const out = GNUMARUS_TEXTURE_EXTENSIONS.map((ext) => textureFilePath(stem, ext));
  out.push(textureFilePath(`${stem}.alpha`, "jpg"));
  return out;
}

/** Old paths that are no longer referenced: each old path missing from the new set. */
export function findStaleProjectPaths(
  oldPaths: Iterable<string>,
  newPaths: ReadonlySet<string>,
): string[] {
  const stale: string[] = [];
  for (const old of oldPaths) {
    if (!newPaths.has(old)) {
      stale.push(old);
    }
  }
  return stale;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Texture storage settings carried by a project: the format (plus
 * lossless mode, lossy quality, PNG level, JXL encoding effort, AVIF
 * encoding speed and WebP method/effort/near-lossless) used for its
 * texture files. Reopening adopts them for future saves.
 */
export interface GnumarusProjectTextureStorage {
  format: GnumarusStorageFormat;
  lossless: boolean;
  quality: number;
  pngLevel: number;
  /** JXL encoder effort 1..10, default 7 (absent in older projects). */
  jxlEffort: number;
  /** AVIF encoder speed 0..10, default 6 (absent in older projects). */
  avifSpeed: number;
  /** WebP compression method 0..6, default 4 (absent in older projects). */
  webpMethod: number;
  /** WebP lossless preset effort level 0..9, default 6 (absent in older projects). */
  webpEffortLevel: number;
  /** WebP near-lossless preprocessing 0..100, default 100 = off (absent in older projects). */
  webpNearLossless: number;
}

/**
 * Parse the project texture storage section. Lenient by design (absent,
 * null or malformed means undefined, so the opener sniffs the texture
 * files instead): storage preferences must never block opening a project.
 */
export function parseProjectTextureStorage(value: unknown): GnumarusProjectTextureStorage | undefined {
  if (value === undefined || value === null || !isRecord(value)) {
    return undefined;
  }
  return {
    format: parseStorageFormat(value.format),
    lossless: typeof value.lossless === "boolean" ? value.lossless : true,
    quality: clampStorageQuality(typeof value.quality === "number" ? value.quality : 95),
    pngLevel: clampStoragePngLevel(typeof value.pngLevel === "number" ? value.pngLevel : 9),
    jxlEffort: clampJxlEffort(typeof value.jxlEffort === "number" ? value.jxlEffort : 7),
    avifSpeed: clampAvifSpeed(typeof value.avifSpeed === "number" ? value.avifSpeed : 6),
    webpMethod: clampWebpMethod(typeof value.webpMethod === "number" ? value.webpMethod : 4),
    webpEffortLevel:
      clampWebpEffortLevel(typeof value.webpEffortLevel === "number" ? value.webpEffortLevel : 6),
    webpNearLossless:
      clampWebpNearLossless(typeof value.webpNearLossless === "number" ? value.webpNearLossless : 100),
  };
}

/**
 * Parse the optional canvas background section. Absent/malformed containers
 * mean keep-current-settings; invalid fields fall back to defaults so a
 * stale preference can never block opening a project.
 */
export function parseProjectBackgroundSettings(
  value: unknown,
): GnumarusBackgroundSettings | undefined {
  if (!isRecord(value)) {
    return undefined;
  }
  return {
    mode: parseBackgroundMode(value.mode),
    color: exportHexColor(value.color, DEFAULT_BACKGROUND_SETTINGS.color),
    outOfCanvasColor: exportHexColor(
      value.outOfCanvasColor,
      DEFAULT_BACKGROUND_SETTINGS.outOfCanvasColor,
    ),
    paperTexture: parsePaperTextureId(value.paperTexture),
  };
}

/**
 * Parse the optional checkerboard section. Absent/malformed containers mean
 * keep-current-settings; invalid fields are clamped or fall back to default,
 * including the legacy single `size` field.
 */
export function parseProjectCheckerSettings(
  value: unknown,
): GnumarusCheckerSettings | undefined {
  if (!isRecord(value)) {
    return undefined;
  }
  const defaults = DEFAULT_CHECKER_SETTINGS;
  const rawSizeX =
    typeof value.sizeX === "number"
      ? value.sizeX
      : typeof value.size === "number"
        ? value.size
        : defaults.sizeX;
  const rawSizeY =
    typeof value.sizeY === "number"
      ? value.sizeY
      : typeof value.size === "number"
        ? value.size
        : defaults.sizeY;
  return {
    mode: value.mode === "screen" ? "screen" : "image",
    sizeX: clampCheckerSize(rawSizeX),
    sizeY: clampCheckerSize(rawSizeY),
    colorA: exportHexColor(value.colorA, defaults.colorA),
    colorB: exportHexColor(value.colorB, defaults.colorB),
  };
}

/**
 * Parse the optional pixel-grid section. Absent/malformed containers mean
 * keep-current-settings; invalid fields are clamped or fall back to default,
 * including the v1 `minZoomPercent` spelling.
 */
export function parseProjectGridSettings(value: unknown): GnumarusGridSettings | undefined {
  if (!isRecord(value)) {
    return undefined;
  }
  const defaults = DEFAULT_GRID_SETTINGS;
  const rawMinZoom =
    typeof value.minZoom === "number"
      ? value.minZoom
      : typeof value.minZoomPercent === "number"
        ? value.minZoomPercent / 100
        : defaults.minZoom;
  return {
    minZoom: clampGridMinZoom(rawMinZoom),
    opacityPercent:
      typeof value.opacityPercent === "number"
        ? clampGridOpacityPercent(value.opacityPercent)
        : defaults.opacityPercent,
  };
}

/** Texture file extension mapped to its storage format (companions count as JPEG). */
export function textureFileStorageFormat(file: unknown): GnumarusStorageFormat | null {
  if (typeof file !== "string") {
    return null;
  }
  const lower = file.toLowerCase();
  if (lower.endsWith(".alpha.jpg")) {
    return "jpg";
  }
  if (lower.endsWith(".jxl")) {
    return "jxl";
  }
  if (lower.endsWith(".webp")) {
    return "webp";
  }
  if (lower.endsWith(".avif")) {
    return "avif";
  }
  if (lower.endsWith(".png")) {
    return "png";
  }
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) {
    return "jpg";
  }
  return null;
}

/**
 * Sniff a project texture format from its texture file list: the majority
 * extension wins, ties keep the first-seen format, unrecognized files are
 * ignored. Null when nothing recognizable is stored (keep current settings).
 */
export function sniffTextureStorageFormat(files: ReadonlyArray<string>): GnumarusStorageFormat | null {
  const counts = new Map<GnumarusStorageFormat, number>();
  const order: GnumarusStorageFormat[] = [];
  for (const file of files) {
    const format = textureFileStorageFormat(file);
    if (format === null) {
      continue;
    }
    if (!counts.has(format)) {
      order.push(format);
    }
    counts.set(format, (counts.get(format) ?? 0) + 1);
  }
  let best: GnumarusStorageFormat | null = null;
  let bestCount = 0;
  for (const format of order) {
    const count = counts.get(format) ?? 0;
    if (count > bestCount) {
      best = format;
      bestCount = count;
    }
  }
  return best;
}

function parseFinite(value: unknown, what: string, min: number, max: number): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max) {
    throw new GnumarusProjectError(`project.json has invalid tool options (${what})`);
  }
  return value;
}

function parseIntIn(value: unknown, what: string, min: number, max: number): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < min || value > max) {
    throw new GnumarusProjectError(`project.json has invalid tool options (${what})`);
  }
  return value;
}

function parseBool(value: unknown, what: string): boolean {
  if (typeof value !== "boolean") {
    throw new GnumarusProjectError(`project.json has invalid tool options (${what})`);
  }
  return value;
}

function parseNonEmptyString(value: unknown, what: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new GnumarusProjectError(`project.json has invalid tool options (${what})`);
  }
  return value;
}

function parseEnum<T extends string>(value: unknown, what: string, allowed: readonly T[]): T {
  if (typeof value !== "string" || !(allowed as readonly string[]).includes(value)) {
    throw new GnumarusProjectError(`project.json has invalid tool options (${what})`);
  }
  return value as T;
}

/** Parse optional per-preset brush memories (absent means legacy file). */
function parseBrushPresetStates(value: unknown): GnumarusBrushPreset[] | undefined {
  if (value === undefined || value === null) {
    return undefined;
  }
  if (!Array.isArray(value)) {
    throw new GnumarusProjectError("project.json has invalid tool options (brushPresetStates)");
  }
  const states: GnumarusBrushPreset[] = [];
  const seen = new Set<string>();
  for (const entry of value) {
    let state: GnumarusBrushPreset;
    try {
      state = parseBrushPreset(JSON.stringify(entry));
    } catch (error) {
      throw new GnumarusProjectError(
        `project.json has invalid tool options (brushPresetStates): ${error instanceof Error ? error.message : String(error)}`,
      );
    }
    if (seen.has(state.name)) {
      throw new GnumarusProjectError(
        "project.json has invalid tool options (brushPresetStates): duplicate preset name",
      );
    }
    seen.add(state.name);
    states.push(state);
  }
  return states;
}

/** Strict tool-options snapshot (absent section means keep current settings). */
export function parseToolOptions(value: unknown): GnumarusToolOptions | undefined {
  if (value === undefined || value === null) {
    return undefined;
  }
  if (!isRecord(value)) {
    throw new GnumarusProjectError("project.json has invalid tool options");
  }
  let brush: GnumarusBrushPreset;
  try {
    brush = parseBrushPreset(JSON.stringify(value.brush));
  } catch (error) {
    throw new GnumarusProjectError(
      `project.json has invalid tool options (brush): ${error instanceof Error ? error.message : String(error)}`,
    );
  }
  const brushPresetStates = parseBrushPresetStates(value.brushPresetStates);
  return {
    brushPresetName: parseNonEmptyString(value.brushPresetName, "brushPresetName"),
    brush,
    ...(brushPresetStates === undefined ? {} : { brushPresetStates }),
    brushAngle: Math.round(parseFinite(value.brushAngle, "brushAngle", -180, 180)),
    brushSource: parseEnum(value.brushSource, "brushSource", ["tip", "selection"] as const),
    selectionBrushMode: parseSelectionBrushMode(value.selectionBrushMode),
    paintTipName: typeof value.paintTipName === "string" ? value.paintTipName : missingToolOption("paintTipName"),
    paintDualName: typeof value.paintDualName === "string" ? value.paintDualName : missingToolOption("paintDualName"),
    maxBrushSize: parseIntIn(value.maxBrushSize, "maxBrushSize", 1, 2048),
    lineWidth: parseFinite(value.lineWidth, "lineWidth", 0.1, 2048),
    lineWidthMin: parseFinite(value.lineWidthMin, "lineWidthMin", 0.1, 2048),
    lineShape: parseEnum(value.lineShape, "lineShape", ["square", "circle", "line"] as const),
    lineAntialias: parseBool(value.lineAntialias, "lineAntialias"),
    curveWidth: parseFinite(value.curveWidth, "curveWidth", 0.1, 2048),
    curveWidthMin: parseFinite(value.curveWidthMin, "curveWidthMin", 0.1, 2048),
    curveShape: parseEnum(value.curveShape, "curveShape", ["square", "circle", "line"] as const),
    curveAntialias: parseBool(value.curveAntialias, "curveAntialias"),
    shapeWidth: parseFinite(value.shapeWidth, "shapeWidth", 0.1, 2048),
    shapeFilled: parseBool(value.shapeFilled, "shapeFilled"),
    shapeAntialias: parseBool(value.shapeAntialias, "shapeAntialias"),
    gradientMode: parseEnum(value.gradientMode, "gradientMode", ["linear", "radial"] as const),
    gradientDither: parseBool(value.gradientDither, "gradientDither"),
    retouchSize: parseFinite(value.retouchSize, "retouchSize", 0.1, 2048),
    shadeMode: parseShadeMode(value.shadeMode),
    // Lenient default for projects saved before the hue path option existed.
    shadeHuePath: parseShadeHuePath(value.shadeHuePath),
    shadeAmount: parseFinite(value.shadeAmount, "shadeAmount", 0, 1),
    blurMode: parseBlurMode(value.blurMode),
    // Lenient default for projects saved before the recolor color model option.
    // Legacy files stored tolerance as 0..100 percent points; migrate them to
    // the byte range 0..255 (30% -> 77 bytes) so their behavior is preserved.
    ...(() => {
      if (value.recolorModel === undefined) {
        const legacy = parseIntIn(value.recolorTolerance, "recolorTolerance", 0, 100);
        return {
          recolorTolerance: Math.min(255, Math.round(legacy * 2.55)),
          recolorModel: "hsl" as const,
        };
      }
      return {
        recolorTolerance: parseIntIn(value.recolorTolerance, "recolorTolerance", 0, 255),
        recolorModel: parseRecolorModel(value.recolorModel),
      };
    })(),
    bucketThreshold: parseIntIn(value.bucketThreshold, "bucketThreshold", 0, 100),
    bucketContiguous: parseBool(value.bucketContiguous, "bucketContiguous"),
    // Lenient default (not strict like its siblings): projects saved before
    // this option existed carry no value and must still open.
    bucketGapSize: value.bucketGapSize === undefined ? 0 : parseIntIn(value.bucketGapSize, "bucketGapSize", 0, 16),
    featherRadius: parseIntIn(value.featherRadius, "featherRadius", 0, 32),
    growShrinkPx: parseIntIn(value.growShrinkPx, "growShrink", 1, 64),
    tileTilesetId:
      value.tileTilesetId === null
        ? null
        : typeof value.tileTilesetId === "string" && value.tileTilesetId.length > 0
          ? value.tileTilesetId
          : missingToolOption("tileTilesetId"),
    pressureSensitivity: parseBool(value.pressureSensitivity, "pressureSensitivity"),
    // Lenient default (not strict like its siblings): projects saved before
    // this option existed carry no value and must still open.
    assistantSnapDistance:
      value.assistantSnapDistance === undefined
        ? DEFAULT_ASSISTANT_SNAP_DISTANCE_PX
        : parseIntIn(value.assistantSnapDistance, "assistantSnapDistance", 0, 1000),
  };
}

/** Export dialog snapshot: every tab plus the active tab and the last sheet stem. */
export interface GnumarusExportDialogOptions {
  tab: "frame" | "animation" | "sheet" | "full" | "atlas";
  frame: number;
  format: string;
  lossless: boolean;
  quality: number;
  webpMethod: number;
  webpEffortLevel: number;
  webpNearLossless: number;
  jxlEffort: number;
  avifSpeed: number;
  animation: string;
  animatedFormat: string;
  animatedLossless: boolean;
  animatedQuality: number;
  animatedWebpMethod: number;
  animatedWebpEffortLevel: number;
  animatedWebpNearLossless: number;
  animatedJxlEffort: number;
  animatedAvifSpeed: number;
  sheetSource: "all" | "animations" | "regions" | "both";
  sheetAnimations: string[];
  sheetRegions: string[];
  sheetFrames: string;
  /** "individual" exports one file per frame instead of arranging a sheet. */
  sheetLayout: "line" | "column" | "per-line" | "per-column" | "packed" | "fixed-rows" | "fixed-cols" | "individual";
  sheetTrim: "none" | "uniform" | "individual";
  sheetExtrude: boolean;
  sheetBorder: boolean;
  sheetPadding: boolean;
  sheetInnerPadding: boolean;
  sheetAllowRotation: boolean;
  sheetVisibleLayersOnly: boolean;
  sheetAnimationData: boolean;
  sheetDebugCorners: boolean;
  sheetAnimationNamePrefix: string;
  sheetAnimationNameSuffix: string;
  sheetCount: number;
  sheetFullSize: boolean;
  sheetFormat: string;
  sheetLossless: boolean;
  sheetQuality: number;
  sheetWebpMethod: number;
  sheetWebpEffortLevel: number;
  sheetWebpNearLossless: number;
  sheetJxlEffort: number;
  sheetAvifSpeed: number;
  sheetNameStem: string;
  /** Atlas-export tab: selected atlas id, texture format/compression and folder name. */
  atlasId: string;
  atlasFormat: string;
  atlasLossless: boolean;
  atlasQuality: number;
  atlasWebpMethod: number;
  atlasWebpEffortLevel: number;
  atlasWebpNearLossless: number;
  atlasAvifSpeed: number;
  atlasFolderName: string;
  background: boolean;
  backgroundType: "project" | "solid" | "checkers" | "paper";
  solidColor: string;
  backgroundPaper: GnumarusPaperTextureId;
  checkerWidth: number;
  checkerHeight: number;
  checkerColorA: string;
  checkerColorB: string;
}

/** Default export dialog: what a fresh project (or a legacy file) shows. */
export const GNUMARUS_DEFAULT_EXPORT_DIALOG_OPTIONS: GnumarusExportDialogOptions = {
  tab: "frame",
  frame: 1,
  format: "image/png",
  lossless: true,
  quality: 92,
  webpMethod: 4,
  webpEffortLevel: 6,
  webpNearLossless: 100,
  jxlEffort: 7,
  avifSpeed: 6,
  animation: "",
  animatedFormat: "gif",
  animatedLossless: true,
  animatedQuality: 92,
  animatedWebpMethod: 4,
  animatedWebpEffortLevel: 6,
  animatedWebpNearLossless: 100,
  animatedJxlEffort: 7,
  animatedAvifSpeed: 6,
  sheetSource: "animations",
  sheetAnimations: [],
  sheetRegions: [],
  sheetFrames: "",
  sheetLayout: "line",
  sheetTrim: "none",
  sheetExtrude: false,
  sheetBorder: false,
  sheetPadding: false,
  sheetInnerPadding: false,
  sheetAllowRotation: true,
  sheetVisibleLayersOnly: true,
  sheetAnimationData: true,
  sheetDebugCorners: false,
  sheetAnimationNamePrefix: "",
  sheetAnimationNameSuffix: "",
  sheetCount: 2,
  sheetFullSize: false,
  sheetFormat: "image/png",
  sheetLossless: true,
  sheetQuality: 92,
  sheetWebpMethod: 4,
  sheetWebpEffortLevel: 6,
  sheetWebpNearLossless: 100,
  sheetJxlEffort: 7,
  sheetAvifSpeed: 6,
  sheetNameStem: "",
  atlasId: "",
  atlasFormat: "image/png",
  atlasLossless: true,
  atlasQuality: 92,
  atlasWebpMethod: 4,
  atlasWebpEffortLevel: 6,
  atlasWebpNearLossless: 100,
  atlasAvifSpeed: 6,
  atlasFolderName: "",
  background: false,
  backgroundType: "project",
  solidColor: "#808080",
  backgroundPaper: "a",
  checkerWidth: 16,
  checkerHeight: 16,
  checkerColorA: "#c7c7c7",
  checkerColorB: "#949494",
};

function exportBool(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function exportInt(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isInteger(value) ? value : fallback;
}

function exportString(value: unknown, fallback: string): string {
  return typeof value === "string" ? value : fallback;
}

function exportStringList(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.filter((entry): entry is string => typeof entry === "string");
}

function exportEnum<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === "string" && (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
}

function exportHexColor(value: unknown, fallback: string): string {
  return typeof value === "string" && /^#[0-9a-fA-F]{6}$/.test(value) ? value : fallback;
}

/**
 * Lenient export-dialog snapshot (absent section means keep current
 * settings). Unlike tool options, a corrupt preference never blocks
 * opening the project: every invalid field quietly falls back to the
 * default so a stale export setting cannot brick an artwork file.
 */
export function parseExportDialogOptions(value: unknown): GnumarusExportDialogOptions | undefined {
  if (value === undefined || value === null) {
    return undefined;
  }
  if (!isRecord(value)) {
    return undefined;
  }
  const d = GNUMARUS_DEFAULT_EXPORT_DIALOG_OPTIONS;
  const quality = (field: string): number => {
    const raw = value[field];
    return typeof raw === "number" && Number.isFinite(raw) ? Math.min(100, Math.max(1, Math.round(raw))) : d.quality;
  };
  const codecInt = (field: string, clamp: (raw: number) => number, fallback: number): number => {
    const raw = value[field];
    return typeof raw === "number" && Number.isFinite(raw) ? clamp(Math.floor(raw)) : fallback;
  };
  return {
    tab: exportEnum(value.tab, ["frame", "animation", "sheet", "full", "atlas"] as const, d.tab),
    frame: Math.max(1, exportInt(value.frame, d.frame)),
    format: exportString(value.format, d.format) === "" ? d.format : exportString(value.format, d.format),
    lossless: exportBool(value.lossless, d.lossless),
    quality: quality("quality"),
    webpMethod: codecInt("webpMethod", clampWebpMethod, d.webpMethod),
    webpEffortLevel: codecInt("webpEffortLevel", clampWebpEffortLevel, d.webpEffortLevel),
    webpNearLossless: codecInt("webpNearLossless", clampWebpNearLossless, d.webpNearLossless),
    jxlEffort: codecInt("jxlEffort", clampJxlEffort, d.jxlEffort),
    avifSpeed: codecInt("avifSpeed", clampAvifSpeed, d.avifSpeed),
    animation: exportString(value.animation, d.animation),
    animatedFormat: exportString(value.animatedFormat, d.animatedFormat) === "" ? d.animatedFormat : exportString(value.animatedFormat, d.animatedFormat),
    animatedLossless: exportBool(value.animatedLossless, d.animatedLossless),
    animatedQuality: quality("animatedQuality"),
    animatedWebpMethod: codecInt("animatedWebpMethod", clampWebpMethod, d.animatedWebpMethod),
    animatedWebpEffortLevel: codecInt("animatedWebpEffortLevel", clampWebpEffortLevel, d.animatedWebpEffortLevel),
    animatedWebpNearLossless: codecInt("animatedWebpNearLossless", clampWebpNearLossless, d.animatedWebpNearLossless),
    animatedJxlEffort: codecInt("animatedJxlEffort", clampJxlEffort, d.animatedJxlEffort),
    animatedAvifSpeed: codecInt("animatedAvifSpeed", clampAvifSpeed, d.animatedAvifSpeed),
    sheetSource: exportEnum(value.sheetSource, ["all", "animations", "regions", "both"] as const, d.sheetSource),
    sheetAnimations: exportStringList(value.sheetAnimations),
    sheetRegions: exportStringList(value.sheetRegions),
    sheetFrames: exportString(value.sheetFrames, d.sheetFrames),
    sheetLayout: exportEnum(
      value.sheetLayout,
      ["line", "column", "per-line", "per-column", "packed", "fixed-rows", "fixed-cols", "individual"] as const,
      d.sheetLayout,
    ),
    sheetTrim: exportEnum(value.sheetTrim, ["none", "uniform", "individual"] as const, d.sheetTrim),
    sheetExtrude: exportBool(value.sheetExtrude, d.sheetExtrude),
    sheetBorder: exportBool(value.sheetBorder, d.sheetBorder),
    sheetPadding: exportBool(value.sheetPadding, d.sheetPadding),
    sheetInnerPadding: exportBool(value.sheetInnerPadding, d.sheetInnerPadding),
    sheetAllowRotation: exportBool(value.sheetAllowRotation, d.sheetAllowRotation),
    sheetVisibleLayersOnly: exportBool(value.sheetVisibleLayersOnly, d.sheetVisibleLayersOnly),
    sheetAnimationData: exportBool(value.sheetAnimationData, d.sheetAnimationData),
    sheetDebugCorners: exportBool(value.sheetDebugCorners, d.sheetDebugCorners),
    sheetAnimationNamePrefix: exportString(value.sheetAnimationNamePrefix, d.sheetAnimationNamePrefix),
    sheetAnimationNameSuffix: exportString(value.sheetAnimationNameSuffix, d.sheetAnimationNameSuffix),
    sheetCount: exportInt(value.sheetCount, d.sheetCount),
    sheetFullSize: exportBool(value.sheetFullSize, d.sheetFullSize),
    sheetFormat: exportString(value.sheetFormat, d.sheetFormat) === "" ? d.sheetFormat : exportString(value.sheetFormat, d.sheetFormat),
    sheetLossless: exportBool(value.sheetLossless, d.sheetLossless),
    sheetQuality: quality("sheetQuality"),
    sheetWebpMethod: codecInt("sheetWebpMethod", clampWebpMethod, d.sheetWebpMethod),
    sheetWebpEffortLevel: codecInt("sheetWebpEffortLevel", clampWebpEffortLevel, d.sheetWebpEffortLevel),
    sheetWebpNearLossless: codecInt("sheetWebpNearLossless", clampWebpNearLossless, d.sheetWebpNearLossless),
    sheetJxlEffort: codecInt("sheetJxlEffort", clampJxlEffort, d.sheetJxlEffort),
    sheetAvifSpeed: codecInt("sheetAvifSpeed", clampAvifSpeed, d.sheetAvifSpeed),
    sheetNameStem: exportString(value.sheetNameStem, d.sheetNameStem),
    atlasId: exportString(value.atlasId, d.atlasId),
    atlasFormat:
      exportString(value.atlasFormat, d.atlasFormat) === ""
        ? d.atlasFormat
        : exportString(value.atlasFormat, d.atlasFormat),
    atlasLossless: exportBool(value.atlasLossless, d.atlasLossless),
    atlasQuality: quality("atlasQuality"),
    atlasWebpMethod: codecInt("atlasWebpMethod", clampWebpMethod, d.atlasWebpMethod),
    atlasWebpEffortLevel: codecInt("atlasWebpEffortLevel", clampWebpEffortLevel, d.atlasWebpEffortLevel),
    atlasWebpNearLossless: codecInt("atlasWebpNearLossless", clampWebpNearLossless, d.atlasWebpNearLossless),
    atlasAvifSpeed: codecInt("atlasAvifSpeed", clampAvifSpeed, d.atlasAvifSpeed),
    atlasFolderName: exportString(value.atlasFolderName, d.atlasFolderName),
    background: exportBool(value.background, d.background),
    backgroundType: exportEnum(
      value.backgroundType,
      ["project", "solid", "checkers", "paper"] as const,
      d.backgroundType,
    ),
    solidColor: exportHexColor(value.solidColor, d.solidColor),
    backgroundPaper: exportEnum(value.backgroundPaper, ["a", "b"] as const, d.backgroundPaper),
    checkerWidth: typeof value.checkerWidth === "number" && Number.isInteger(value.checkerWidth) ? Math.min(128, Math.max(1, value.checkerWidth)) : d.checkerWidth,
    checkerHeight: typeof value.checkerHeight === "number" && Number.isInteger(value.checkerHeight) ? Math.min(128, Math.max(1, value.checkerHeight)) : d.checkerHeight,
    checkerColorA: exportHexColor(value.checkerColorA, d.checkerColorA),
    checkerColorB: exportHexColor(value.checkerColorB, d.checkerColorB),
  };
}

/** Throw for a missing/invalid tool-options field (keeps the parse table readable). */
function missingToolOption(what: string): never {
  throw new GnumarusProjectError(`project.json has invalid tool options (${what})`);
}

const GNUMARUS_ASSISTANT_TYPES = new Set([
  "ruler",
  "parallel-ruler",
  "vanishing-point",
  "ellipse",
  "infinite-ruler",
  "concentric-ellipse",
  "spline",
  "perspective",
  "two-point",
  "perspective-ellipse",
  "fisheye-point",
  "curvilinear",
]);

function isFinitePoint(value: unknown): value is { x: number; y: number } {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }
  const point = value as Record<string, unknown>;
  return (
    typeof point["x"] === "number" &&
    Number.isFinite(point["x"]) &&
    typeof point["y"] === "number" &&
    Number.isFinite(point["y"])
  );
}

/** Strict per-entry validation, but invalid entries are skipped (never break a project open). */
function parseAssistantMeta(value: unknown): GnumarusAssistantMeta | null {
  if (!isRecord(value)) {
    return null;
  }
  if (typeof value.id !== "string" || value.id.length === 0) {
    return null;
  }
  if (typeof value.name !== "string") {
    return null;
  }
  if (typeof value.type !== "string" || !GNUMARUS_ASSISTANT_TYPES.has(value.type)) {
    return null;
  }
  if (!Array.isArray(value.handles) || !value.handles.every(isFinitePoint)) {
    return null;
  }
  let handles = (value.handles as Array<{ x: number; y: number }>).map((handle) => ({ ...handle }));
  // Legacy single-handle vanishing points (pre-rig) expand around the center.
  if (value.type === "vanishing-point" && handles.length === 1) {
    const first = handles[0];
    if (first === undefined) {
      return null;
    }
    handles = defaultVanishingPointHandles(first);
  }
  // Legacy 2-handle fisheye circles [c,e] upgrade to [p1,p2,p3] preserving
  // the circle; old files open identically.
  if (value.type === "fisheye-point" && handles.length === 2) {
    const upgraded = upgradeLegacyFisheyeHandles(handles);
    if (upgraded === null) {
      return null;
    }
    handles = upgraded;
  }
  // Legacy 2-handle two-point VPs upgrade with center = midpoint.
  if (value.type === "two-point" && handles.length === 2) {
    const upgraded = upgradeLegacyTwoPointHandles(handles);
    if (upgraded === null) {
      return null;
    }
    handles = upgraded;
  }
  // Legacy 6-handle perspective ellipses (quad + center + edge) drop to the
  // quad; ellipse is always inscribed now. Old quads open identically.
  if (value.type === "perspective-ellipse" && handles.length === 6) {
    handles = handles.slice(0, 4).map((handle) => ({ ...handle }));
  }
  // Per-type handle count from the shared table (variable-size types need 2+ points).
  const expected = assistantHandleCount(value.type as GnumarusAssistantType);
  if (expected >= 0 ? handles.length !== expected : handles.length < 2) {
    return null;
  }
  // Legacy center-first ellipse handles (pre-rotation, bbox drag) upgrade to
  // [p1,p2,p3] preserving the shape; old files open identically.
  if ((value.type === "ellipse" || value.type === "concentric-ellipse") && handles.length === 3) {
    const c = handles[0];
    const xEnd = handles[1];
    const yEnd = handles[2];
    if (
      c !== undefined &&
      xEnd !== undefined &&
      yEnd !== undefined &&
      xEnd.y === c.y &&
      yEnd.x === c.x
    ) {
      const upgraded = upgradeLegacyEllipseHandles(handles);
      if (upgraded === null) {
        return null;
      }
      handles = upgraded;
    }
  }
  for (const flag of ["visible", "locked", "snapping", "solo"] as const) {
    if (value[flag] !== undefined && typeof value[flag] !== "boolean") {
      return null;
    }
  }
  let options: Record<string, number> | undefined;
  if (value.options !== undefined) {
    if (!isRecord(value.options)) {
      return null;
    }
    options = {};
    for (const [key, option] of Object.entries(value.options)) {
      if (typeof option !== "number" || !Number.isFinite(option)) {
        return null;
      }
      options[key] = option;
    }
  }
  return {
    id: value.id,
    name: value.name,
    type: value.type,
    ...(typeof value.visible === "boolean" ? { visible: value.visible } : {}),
    ...(typeof value.locked === "boolean" ? { locked: value.locked } : {}),
    ...(typeof value.snapping === "boolean" ? { snapping: value.snapping } : {}),
    ...(typeof value.solo === "boolean" ? { solo: value.solo } : {}),
    handles: handles.map((handle) => ({ ...handle })),
    ...(options === undefined ? {} : { options }),
  };
}

/**
 * Assistant list: absent in legacy files means none; invalid entries are
 * skipped so a corrupt guide never blocks opening the project.
 */
export function parseAssistantMetas(value: unknown): GnumarusAssistantMeta[] {
  if (value === undefined || value === null) {
    return [];
  }
  if (!Array.isArray(value)) {
    throw new GnumarusProjectError("project.json has invalid assistants");
  }
  const seen = new Set<string>();
  const out: GnumarusAssistantMeta[] = [];
  for (const entry of value) {
    const parsed = parseAssistantMeta(entry);
    if (parsed === null || seen.has(parsed.id)) {
      continue;
    }
    seen.add(parsed.id);
    out.push(parsed);
  }
  return out;
}

function parseLayerTransform(value: unknown): GnumarusLayerTransform {
  if (!isRecord(value)) {
    return { ...IDENTITY_LAYER_TRANSFORM };
  }
  const { x, y, rotation, flipX, flipY, scaleX, scaleY, skewX, skewY, rotationX, rotationY } = value;
  const parsedScaleX =
    typeof scaleX === "number" && Number.isFinite(scaleX) && scaleX > 0 ? (scaleX as number) : 1;
  const parsedScaleY =
    typeof scaleY === "number" && Number.isFinite(scaleY) && scaleY > 0 ? (scaleY as number) : 1;
  const parsedSkewX = typeof skewX === "number" && Number.isFinite(skewX) ? (skewX as number) : 0;
  const parsedSkewY = typeof skewY === "number" && Number.isFinite(skewY) ? (skewY as number) : 0;
  const parsedRotationX =
    typeof rotationX === "number" && Number.isFinite(rotationX) ? (rotationX as number) : 0;
  const parsedRotationY =
    typeof rotationY === "number" && Number.isFinite(rotationY) ? (rotationY as number) : 0;
  return {
    x: typeof x === "number" && Number.isFinite(x) ? x : 0,
    y: typeof y === "number" && Number.isFinite(y) ? y : 0,
    rotation: typeof rotation === "number" && Number.isFinite(rotation) ? rotation : 0,
    flipX: flipX === true,
    flipY: flipY === true,
    scaleX: parsedScaleX,
    scaleY: parsedScaleY,
    skewX: parsedSkewX,
    skewY: parsedSkewY,
    rotationX: parsedRotationX,
    rotationY: parsedRotationY,
  };
}

function checkedId(value: unknown, what: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new GnumarusProjectError(`project.json has an invalid ${what} id`);
  }
  return value;
}

function checkedName(value: unknown, what: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new GnumarusProjectError(`project.json has an invalid ${what} name`);
  }
  return value;
}

function parseAnimationMeta(value: unknown, layerIds: Set<string>, durationsInMs: boolean, width: number, height: number): GnumarusAnimationMeta {
  if (!isRecord(value)) {
    throw new GnumarusProjectError("project.json has an invalid animation section");
  }
  const { frames, currentFrame, defaultFrameDuration, frameDurations, frameNames, namedAnimations, activeAnimation, activeLayer, textures, texts, svgs, models3d, hdris, tilemaps, atlases, panels, regions, contents, cells } = value;
  if (!Number.isInteger(frames) || (frames as number) < 1) {
    throw new GnumarusProjectError("project.json has an invalid frame count");
  }
  const frameCount = frames as number;
  let startFrame = 0;
  if (currentFrame !== undefined) {
    if (!Number.isInteger(currentFrame)) {
      throw new GnumarusProjectError("project.json has an invalid current frame");
    }
    startFrame = Math.min(frameCount - 1, Math.max(0, currentFrame as number));
  }
  if (!Array.isArray(textures)) {
    throw new GnumarusProjectError("project.json has invalid textures");
  }
  const checkedTextures: GnumarusTextureMeta[] = [];
  const textureIds = new Set<string>();
  for (const entry of textures) {
    if (!isRecord(entry)) {
      throw new GnumarusProjectError("project.json has an invalid texture");
    }
    const id = checkedId(entry.id, "texture");
    if (textureIds.has(id)) {
      throw new GnumarusProjectError("project.json has duplicate texture ids");
    }
    textureIds.add(id);
    const { name, width, height, file } = entry;
    if (
      typeof width !== "number" ||
      !Number.isInteger(width) ||
      width < 1 ||
      typeof height !== "number" ||
      !Number.isInteger(height) ||
      height < 1
    ) {
      throw new GnumarusProjectError("project.json has a texture with invalid dimensions");
    }
    if (typeof file !== "string" || file.length === 0) {
      throw new GnumarusProjectError("project.json has a texture with an invalid file");
    }
    checkedTextures.push({ id, name: checkedName(name, "texture"), width, height, file });
  }
  const checkedTexts = parseTextMetas(texts);
  const textIds = new Set(checkedTexts.map((entry) => entry.id));
  const checkedSvgs = parseSvgMetas(svgs);
  const svgIds = new Set(checkedSvgs.map((entry) => entry.id));
  const checkedModels3d = parseModel3dMetas(models3d);
  const model3dIds = new Set(checkedModels3d.map((entry) => entry.id));
  const checkedHdris = parseHdriMetas(hdris);
  const hdriIds = new Set(checkedHdris.map((entry) => entry.id));
  const checkedTilemaps = parseTilemapMetas(tilemaps, textureIds);
  const tilemapIds = new Set(checkedTilemaps.map((entry) => entry.id));
  const checkedAtlases = parseAtlasMetas(atlases, textureIds);
  const atlasIds = new Set(checkedAtlases.map((entry) => entry.id));
  const checkedPanels = parsePanelMetas(panels);
  const panelIds = new Set(checkedPanels.map((entry) => entry.id));
  if (!Array.isArray(contents)) {
    throw new GnumarusProjectError("project.json has invalid contents");
  }
  const checkedContents: GnumarusContentMeta[] = [];
  const contentIds = new Set<string>();
  for (const entry of contents) {
    if (!isRecord(entry)) {
      throw new GnumarusProjectError("project.json has an invalid cell content");
    }
    const id = checkedId(entry.id, "content");
    if (contentIds.has(id)) {
      throw new GnumarusProjectError("project.json has duplicate content ids");
    }
    contentIds.add(id);
    const { name, textureId, textId, svgId, model3dId, tilemapId, atlasId, panelId, hdriId, flyCam, transform } = entry;
    if (textureId !== null && textureId !== undefined && typeof textureId !== "string") {
      throw new GnumarusProjectError("project.json has a content with an invalid texture reference");
    }
    const resolvedTexture = textureId === undefined ? null : (textureId as string | null);
    if (resolvedTexture !== null && !textureIds.has(resolvedTexture)) {
      throw new GnumarusProjectError("project.json has a content with an unknown texture");
    }
    if (textId !== null && textId !== undefined && typeof textId !== "string") {
      throw new GnumarusProjectError("project.json has a content with an invalid text reference");
    }
    const resolvedText = textId === undefined ? null : (textId as string | null);
    if (resolvedText !== null && !textIds.has(resolvedText)) {
      throw new GnumarusProjectError("project.json has a content with an unknown text");
    }
    if (svgId !== null && svgId !== undefined && typeof svgId !== "string") {
      throw new GnumarusProjectError("project.json has a content with an invalid vector reference");
    }
    const resolvedSvg = svgId === undefined ? null : (svgId as string | null);
    if (resolvedSvg !== null && !svgIds.has(resolvedSvg)) {
      throw new GnumarusProjectError("project.json has a content with an unknown vector graphic");
    }
    if (model3dId !== null && model3dId !== undefined && typeof model3dId !== "string") {
      throw new GnumarusProjectError("project.json has a content with an invalid 3D model reference");
    }
    const resolvedModel3d = model3dId === undefined ? null : (model3dId as string | null);
    if (resolvedModel3d !== null && !model3dIds.has(resolvedModel3d)) {
      throw new GnumarusProjectError("project.json has a content with an unknown 3D model");
    }
    if (tilemapId !== null && tilemapId !== undefined && typeof tilemapId !== "string") {
      throw new GnumarusProjectError("project.json has a content with an invalid tilemap reference");
    }
    const resolvedTilemap = tilemapId === undefined ? null : (tilemapId as string | null);
    if (resolvedTilemap !== null && !tilemapIds.has(resolvedTilemap)) {
      throw new GnumarusProjectError("project.json has a content with an unknown tilemap");
    }
    if (atlasId !== null && atlasId !== undefined && typeof atlasId !== "string") {
      throw new GnumarusProjectError("project.json has a content with an invalid atlas reference");
    }
    const resolvedAtlas = atlasId === undefined ? null : (atlasId as string | null);
    if (resolvedAtlas !== null && !atlasIds.has(resolvedAtlas)) {
      throw new GnumarusProjectError("project.json has a content with an unknown texture atlas");
    }
    if (panelId !== null && panelId !== undefined && typeof panelId !== "string") {
      throw new GnumarusProjectError("project.json has a content with an invalid panel reference");
    }
    const resolvedPanel = panelId === undefined ? null : (panelId as string | null);
    if (resolvedPanel !== null && !panelIds.has(resolvedPanel)) {
      throw new GnumarusProjectError("project.json has a content with an unknown comic panel");
    }
    if (hdriId !== null && hdriId !== undefined && typeof hdriId !== "string") {
      throw new GnumarusProjectError("project.json has a content with an invalid HDRI reference");
    }
    const resolvedHdri = hdriId === undefined ? null : (hdriId as string | null);
    if (resolvedHdri !== null && !hdriIds.has(resolvedHdri)) {
      throw new GnumarusProjectError("project.json has a content with an unknown HDRI");
    }
    const linkedKinds = [resolvedTexture, resolvedText, resolvedSvg, resolvedModel3d, resolvedTilemap, resolvedAtlas, resolvedPanel, resolvedHdri].filter((ref) => ref !== null).length;
    if (linkedKinds > 1) {
      throw new GnumarusProjectError("project.json has a content with more than one texture, text, vector graphic, 3D model, tilemap, atlas, comic panel or HDRI");
    }
    checkedContents.push({
      id,
      name: checkedName(name, "content"),
      textureId: resolvedTexture,
      textId: resolvedText,
      svgId: resolvedSvg,
      model3dId: resolvedModel3d,
      tilemapId: resolvedTilemap,
      atlasId: resolvedAtlas,
      panelId: resolvedPanel,
      hdriId: resolvedHdri,
      flyCam: parseFlyCamPose(flyCam),
      transform: parseLayerTransform(transform),
    });
  }
  if (!Array.isArray(cells)) {
    throw new GnumarusProjectError("project.json has invalid cells");
  }
  const checkedCells: GnumarusMatrixCellRef[] = [];
  const seenCells = new Set<string>();
  for (const entry of cells) {
    if (!isRecord(entry)) {
      throw new GnumarusProjectError("project.json has an invalid matrix cell");
    }
    const { layer, frame, content } = entry;
    if (typeof layer !== "string" || !layerIds.has(layer)) {
      throw new GnumarusProjectError("project.json has a cell with an unknown layer");
    }
    if (!Number.isInteger(frame) || (frame as number) < 0 || (frame as number) >= frameCount) {
      throw new GnumarusProjectError("project.json has a cell with an invalid frame");
    }
    if (typeof content !== "string" || !contentIds.has(content)) {
      throw new GnumarusProjectError("project.json has a cell with an unknown content");
    }
    const key = `${layer}\n${frame as number}`;
    if (seenCells.has(key)) {
      throw new GnumarusProjectError("project.json has a duplicated matrix cell");
    }
    seenCells.add(key);
    checkedCells.push({ layer, frame: frame as number, content: content as string });
  }
  let checkedDefaultSec = GNUMARUS_DEFAULT_FRAME_DURATION_SEC;
  if (defaultFrameDuration !== undefined) {
    if (typeof defaultFrameDuration !== "number" || !Number.isFinite(defaultFrameDuration)) {
      throw new GnumarusProjectError("project.json has an invalid default frame duration");
    }
    checkedDefaultSec = clampFrameDurationSec(durationsInMs ? (defaultFrameDuration as number) / 1000 : (defaultFrameDuration as number));
  }
  const checkedDurations: GnumarusFrameDurationRef[] = [];
  if (frameDurations !== undefined) {
    if (!Array.isArray(frameDurations)) {
      throw new GnumarusProjectError("project.json has invalid frame durations");
    }
    const seenFrames = new Set<number>();
    for (const entry of frameDurations) {
      if (!isRecord(entry)) {
        throw new GnumarusProjectError("project.json has an invalid frame duration");
      }
      const { frame, duration } = entry;
      if (!Number.isInteger(frame) || (frame as number) < 0 || (frame as number) >= frameCount) {
        throw new GnumarusProjectError("project.json has a frame duration with an invalid frame");
      }
      if (typeof duration !== "number" || !Number.isFinite(duration)) {
        throw new GnumarusProjectError("project.json has a frame duration with an invalid duration");
      }
      if (seenFrames.has(frame as number)) {
        throw new GnumarusProjectError("project.json has a duplicated frame duration");
      }
      seenFrames.add(frame as number);
      checkedDurations.push({ frame: frame as number, duration: clampFrameDurationSec(durationsInMs ? (duration as number) / 1000 : (duration as number)) });
    }
    checkedDurations.sort((left, right) => left.frame - right.frame);
  }
  let checkedNames: string[];
  if (frameNames === undefined) {
    checkedNames = ensureFrameNames(frameCount);
  } else {
    if (!Array.isArray(frameNames) || (frameNames as unknown[]).length !== frameCount) {
      throw new GnumarusProjectError("project.json has invalid frame names");
    }
    checkedNames = [];
    for (const entry of frameNames as unknown[]) {
      if (typeof entry !== "string" || normalizeFrameName(entry) === null) {
        throw new GnumarusProjectError("project.json has an invalid frame name");
      }
      checkedNames.push((entry as string).trim().slice(0, 64));
    }
  }
  const checkedAnimations = parseNamedAnimationMetas(namedAnimations, frameCount, durationsInMs);
  const checkedRegions = parseRegionMetas(regions, frameCount, width, height);
  return {
    frames: frameCount,
    currentFrame: startFrame,
    defaultFrameDuration: checkedDefaultSec,
    frameDurations: checkedDurations,
    frameNames: checkedNames,
    namedAnimations: checkedAnimations,
    activeAnimation: parseActiveAnimationName(activeAnimation, checkedAnimations),
    activeLayer: parseActiveLayerId(activeLayer, layerIds),
    textures: checkedTextures,
    texts: checkedTexts,
    svgs: checkedSvgs,
    models3d: checkedModels3d,
    hdris: checkedHdris,
    tilemaps: checkedTilemaps,
    atlases: checkedAtlases,
    panels: checkedPanels,
    regions: checkedRegions,
    contents: checkedContents,
    cells: checkedCells,
  };
}

/** Strict text list (absent in legacy files means none). Sanitized on load. */
function parseTextMetas(value: unknown): GnumarusTextMeta[] {
  if (value === undefined) {
    return [];
  }
  if (!Array.isArray(value)) {
    throw new GnumarusProjectError("project.json has invalid texts");
  }
  const checked: GnumarusTextMeta[] = [];
  const seenIds = new Set<string>();
  const seenFiles = new Set<string>();
  for (const entry of value) {
    if (!isRecord(entry)) {
      throw new GnumarusProjectError("project.json has an invalid text");
    }
    const id = checkedId(entry.id, "text");
    if (seenIds.has(id)) {
      throw new GnumarusProjectError("project.json has duplicate text ids");
    }
    seenIds.add(id);
    const { name, document, file } = entry;
    const hasDocument = isRecord(document) && typeof document.html === "string";
    const textFile = parseTextFilePath(file);
    if ((hasDocument ? 1 : 0) + (textFile === null ? 0 : 1) !== 1) {
      throw new GnumarusProjectError("project.json has a text with an invalid document");
    }
    if (textFile !== null) {
      if (seenFiles.has(textFile)) {
        throw new GnumarusProjectError("project.json has duplicate text files");
      }
      seenFiles.add(textFile);
      checked.push({ id, name: checkedName(name, "text"), file: textFile });
    } else {
      checked.push({
        id,
        name: checkedName(name, "text"),
        document: { html: sanitizeTextHtml((document as { html: string }).html) },
      });
    }
  }
  return checked;
}

/** Strict vector list (absent in legacy files means none). File contents load separately. */
function parseSvgMetas(value: unknown): GnumarusSvgMeta[] {
  if (value === undefined) {
    return [];
  }
  if (!Array.isArray(value)) {
    throw new GnumarusProjectError("project.json has invalid vector graphics");
  }
  const checked: GnumarusSvgMeta[] = [];
  const seenIds = new Set<string>();
  const seenFiles = new Set<string>();
  for (const entry of value) {
    if (!isRecord(entry)) {
      throw new GnumarusProjectError("project.json has an invalid vector graphic");
    }
    const id = checkedId(entry.id, "vector graphic");
    if (seenIds.has(id)) {
      throw new GnumarusProjectError("project.json has duplicate vector graphic ids");
    }
    seenIds.add(id);
    const { name, document, file } = entry;
    const hasDocument = isRecord(document) && typeof document.svg === "string" && (document.svg as string).length > 0;
    const svgFile = parseSvgFilePath(file);
    if ((hasDocument ? 1 : 0) + (svgFile === null ? 0 : 1) !== 1) {
      throw new GnumarusProjectError("project.json has a vector graphic with an invalid document");
    }
    if (svgFile !== null) {
      if (seenFiles.has(svgFile)) {
        throw new GnumarusProjectError("project.json has duplicate vector graphic files");
      }
      seenFiles.add(svgFile);
      checked.push({ id, name: checkedName(name, "vector graphic"), file: svgFile });
    } else {
      checked.push({
        id,
        name: checkedName(name, "vector graphic"),
        document: { svg: (document as { svg: string }).svg },
      });
    }
  }
  return checked;
}

/** Strict tilemap list (absent in legacy files means none). Inline; validated strictly. */
function parseTilemapMetas(value: unknown, textureIds: Set<string>): GnumarusTilemapMeta[] {
  if (value === undefined) {
    return [];
  }
  if (!Array.isArray(value)) {
    throw new GnumarusProjectError("project.json has invalid tilemaps");
  }
  const checked: GnumarusTilemapMeta[] = [];
  const seenIds = new Set<string>();
  for (const entry of value) {
    if (!isRecord(entry)) {
      throw new GnumarusProjectError("project.json has an invalid tilemap");
    }
    const id = checkedId(entry.id, "tilemap");
    if (seenIds.has(id)) {
      throw new GnumarusProjectError("project.json has duplicate tilemap ids");
    }
    seenIds.add(id);
    const { name, tilesetId, tileWidth, tileHeight, tiles } = entry;
    if (typeof tilesetId !== "string" || !textureIds.has(tilesetId)) {
      throw new GnumarusProjectError("project.json has a tilemap with an unknown tileset");
    }
    if (
      typeof tileWidth !== "number" ||
      !Number.isInteger(tileWidth) ||
      tileWidth < GNUMARUS_TILE_MIN_DIMENSION ||
      tileWidth > GNUMARUS_TILE_MAX_DIMENSION ||
      typeof tileHeight !== "number" ||
      !Number.isInteger(tileHeight) ||
      tileHeight < GNUMARUS_TILE_MIN_DIMENSION ||
      tileHeight > GNUMARUS_TILE_MAX_DIMENSION
    ) {
      throw new GnumarusProjectError("project.json has a tilemap with invalid tile dimensions");
    }
    if (!Array.isArray(tiles)) {
      throw new GnumarusProjectError("project.json has a tilemap with invalid tiles");
    }
    const checkedTiles: GnumarusTilePlacement[] = [];
    const seenCells = new Set<string>();
    for (const placement of tiles) {
      if (!isValidTilePlacement(placement)) {
        throw new GnumarusProjectError("project.json has a tilemap with an invalid tile");
      }
      const key = `${placement.x},${placement.y}`;
      if (seenCells.has(key)) {
        throw new GnumarusProjectError("project.json has a tilemap with duplicate tiles");
      }
      seenCells.add(key);
      checkedTiles.push({ ...placement });
    }
    checked.push({ id, name: checkedName(name, "tilemap"), tilesetId, tileWidth, tileHeight, tiles: checkedTiles });
  }
  return checked;
}

/** Strict atlas list (absent in legacy files means none). Tile size is fixed. */
function parseAtlasMetas(value: unknown, textureIds: Set<string>): GnumarusAtlasMeta[] {
  if (value === undefined) {
    return [];
  }
  if (!Array.isArray(value)) {
    throw new GnumarusProjectError("project.json has invalid atlases");
  }
  const checked: GnumarusAtlasMeta[] = [];
  const seenIds = new Set<string>();
  for (const entry of value) {
    if (!isRecord(entry)) {
      throw new GnumarusProjectError("project.json has an invalid texture atlas");
    }
    const id = checkedId(entry.id, "atlas");
    if (seenIds.has(id)) {
      throw new GnumarusProjectError("project.json has duplicate atlas ids");
    }
    seenIds.add(id);
    const { name, tileSize, tiles } = entry;
    if (typeof tileSize !== "number" || tileSize !== GNUMARUS_ATLAS_TILE_SIZE) {
      throw new GnumarusProjectError("project.json has an atlas with an invalid tile size");
    }
    if (!Array.isArray(tiles)) {
      throw new GnumarusProjectError("project.json has an atlas with invalid tiles");
    }
    const checkedTiles: GnumarusAtlasTileMeta[] = [];
    const seenCells = new Set<string>();
    for (const tile of tiles) {
      if (!isRecord(tile)) {
        throw new GnumarusProjectError("project.json has an atlas with an invalid tile");
      }
      const { x, y, textureId } = tile;
      if (
        typeof x !== "number" ||
        !Number.isInteger(x) ||
        Math.abs(x) > GNUMARUS_ATLAS_MAX_TILE_INDEX ||
        typeof y !== "number" ||
        !Number.isInteger(y) ||
        Math.abs(y) > GNUMARUS_ATLAS_MAX_TILE_INDEX
      ) {
        throw new GnumarusProjectError("project.json has an atlas with invalid tile coordinates");
      }
      if (typeof textureId !== "string" || !textureIds.has(textureId)) {
        throw new GnumarusProjectError("project.json has an atlas with an unknown tile texture");
      }
      const key = atlasTileKey(x, y);
      if (seenCells.has(key)) {
        throw new GnumarusProjectError("project.json has an atlas with duplicate tiles");
      }
      seenCells.add(key);
      checkedTiles.push({ x, y, textureId });
    }
    checked.push({ id, name: checkedName(name, "atlas"), tileSize, tiles: checkedTiles });
  }
  return checked;
}

/** Strict comic panel list (absent in legacy files means none). Always inline. */
function parsePanelMetas(value: unknown): GnumarusPanelMeta[] {
  if (value === undefined) {
    return [];
  }
  if (!Array.isArray(value)) {
    throw new GnumarusProjectError("project.json has invalid comic panels");
  }
  const checked: GnumarusPanelMeta[] = [];
  const seenIds = new Set<string>();
  for (const entry of value) {
    if (!isRecord(entry)) {
      throw new GnumarusProjectError("project.json has an invalid comic panel");
    }
    const id = checkedId(entry.id, "comic panel");
    if (seenIds.has(id)) {
      throw new GnumarusProjectError("project.json has duplicate comic panel ids");
    }
    seenIds.add(id);
    const { name, document } = entry;
    if (!isRecord(document)) {
      throw new GnumarusProjectError("project.json has a comic panel with an invalid document");
    }
    const { color, holes } = document;
    if (typeof color !== "string" || !/^#[0-9a-fA-F]{6}$/.test(color)) {
      throw new GnumarusProjectError("project.json has a comic panel with an invalid solid color");
    }
    if (!Array.isArray(holes)) {
      throw new GnumarusProjectError("project.json has a comic panel with invalid holes");
    }
    const checkedHoles: GnumarusPanelHoleMeta[] = [];
    const seenHoleIds = new Set<string>();
    for (const holeEntry of holes) {
      if (!isRecord(holeEntry)) {
        throw new GnumarusProjectError("project.json has a comic panel with an invalid hole");
      }
      const holeId = checkedId(holeEntry.id, "panel hole");
      if (seenHoleIds.has(holeId)) {
        throw new GnumarusProjectError("project.json has duplicate panel hole ids");
      }
      seenHoleIds.add(holeId);
      const { points, frameWidth, frameColor } = holeEntry;
      if (!Array.isArray(points) || points.length < 3) {
        throw new GnumarusProjectError("project.json has a panel hole with too few points");
      }
      const checkedPoints: Array<{ x: number; y: number }> = [];
      for (const point of points) {
        if (!isRecord(point) || typeof point.x !== "number" || !Number.isFinite(point.x) || typeof point.y !== "number" || !Number.isFinite(point.y)) {
          throw new GnumarusProjectError("project.json has a panel hole with an invalid point");
        }
        checkedPoints.push({ x: point.x as number, y: point.y as number });
      }
      if (typeof frameWidth !== "number" || !Number.isFinite(frameWidth) || frameWidth < 0 || frameWidth > 1024) {
        throw new GnumarusProjectError("project.json has a panel hole with an invalid frame width");
      }
      if (typeof frameColor !== "string" || !/^#[0-9a-fA-F]{6}$/.test(frameColor)) {
        throw new GnumarusProjectError("project.json has a panel hole with an invalid frame color");
      }
      checkedHoles.push({ id: holeId, points: checkedPoints, frameWidth, frameColor });
    }
    checked.push({ id, name: checkedName(name, "comic panel"), document: { color, holes: checkedHoles } });
  }
  return checked;
}

/** Strict region list (absent in legacy files means none). Names are unique project-wide. */
function parseRegionMetas(
  value: unknown,
  frameCount: number,
  width: number,
  height: number,
): GnumarusRegionMeta[] {
  if (value === undefined) {
    return [];
  }
  if (!Array.isArray(value)) {
    throw new GnumarusProjectError("project.json has invalid regions");
  }
  const checked: GnumarusRegionMeta[] = [];
  const seenIds = new Set<string>();
  const seenNames = new Set<string>();
  for (const entry of value) {
    if (!isRecord(entry)) {
      throw new GnumarusProjectError("project.json has an invalid region");
    }
    const id = checkedId(entry.id, "region");
    if (seenIds.has(id)) {
      throw new GnumarusProjectError("project.json has duplicate region ids");
    }
    seenIds.add(id);
    const name = checkedName(entry.name, "region");
    if (seenNames.has(name)) {
      throw new GnumarusProjectError("project.json has duplicate region names");
    }
    seenNames.add(name);
    const { frame, textureId, x, y, w, h } = entry;
    if (typeof frame !== "number" && typeof textureId === "string") {
      continue;
    }
    if (typeof frame !== "number" || !Number.isInteger(frame) || frame < 0 || frame >= frameCount) {
      throw new GnumarusProjectError("project.json has a region with an invalid frame");
    }
    for (const edge of [x, y, w, h]) {
      if (typeof edge !== "number" || !Number.isInteger(edge)) {
        throw new GnumarusProjectError("project.json has a region with a non-integer box");
      }
    }
    const box = { x: x as number, y: y as number, w: w as number, h: h as number };
    if (box.w < 1 || box.h < 1 || box.x < 0 || box.y < 0 || box.x + box.w > width || box.y + box.h > height) {
      throw new GnumarusProjectError("project.json has a region outside its frame");
    }
    checked.push({ id, name, frame: frame as number, ...box });
  }
  return checked;
}

/** Strict 3D model list (absent in legacy files means none). Files load separately. */
function parseModel3dMetas(value: unknown): GnumarusModel3dMeta[] {
  if (value === undefined) {
    return [];
  }
  if (!Array.isArray(value)) {
    throw new GnumarusProjectError("project.json has invalid 3D models");
  }
  const checked: GnumarusModel3dMeta[] = [];
  const seenIds = new Set<string>();
  const seenFiles = new Set<string>();
  for (const entry of value) {
    if (!isRecord(entry)) {
      throw new GnumarusProjectError("project.json has an invalid 3D model");
    }
    const id = checkedId(entry.id, "3D model");
    if (seenIds.has(id)) {
      throw new GnumarusProjectError("project.json has duplicate 3D model ids");
    }
    seenIds.add(id);
    const { name, file, view, lighting } = entry;
    const modelFile = parseModel3dFilePath(file);
    if (modelFile === null) {
      throw new GnumarusProjectError("project.json has a 3D model with an invalid file");
    }
    if (seenFiles.has(modelFile)) {
      throw new GnumarusProjectError("project.json has duplicate 3D model files");
    }
    seenFiles.add(modelFile);
    checked.push({ id, name: checkedName(name, "3D model"), file: modelFile, view: parseModel3dView(view), lighting: parseModelLighting(lighting) });
  }
  return checked;
}

/** Strict HDRI list (absent in legacy files means none). Files load separately. */
function parseHdriMetas(value: unknown): GnumarusHdriMeta[] {
  if (value === undefined) {
    return [];
  }
  if (!Array.isArray(value)) {
    throw new GnumarusProjectError("project.json has invalid HDRIs");
  }
  const checked: GnumarusHdriMeta[] = [];
  const seenIds = new Set<string>();
  const seenFiles = new Set<string>();
  for (const entry of value) {
    if (!isRecord(entry)) {
      throw new GnumarusProjectError("project.json has an invalid HDRI");
    }
    const id = checkedId(entry.id, "HDRI");
    if (seenIds.has(id)) {
      throw new GnumarusProjectError("project.json has duplicate HDRI ids");
    }
    seenIds.add(id);
    const { name, file, width, height, toneMapping } = entry;
    const hdriFile = parseHdriFilePath(file);
    if (hdriFile === null) {
      throw new GnumarusProjectError("project.json has an HDRI with an invalid file");
    }
    if (seenFiles.has(hdriFile)) {
      throw new GnumarusProjectError("project.json has duplicate HDRI files");
    }
    seenFiles.add(hdriFile);
    const parsed: GnumarusHdriMeta = {
      id,
      name: checkedName(name, "HDRI"),
      file: hdriFile,
      toneMapping: parseHdriToneMapping(toneMapping),
    };
    if (width !== undefined || height !== undefined) {
      if (
        typeof width !== "number" ||
        !Number.isInteger(width) ||
        width < 1 ||
        typeof height !== "number" ||
        !Number.isInteger(height) ||
        height < 1
      ) {
        throw new GnumarusProjectError("project.json has an HDRI with invalid dimensions");
      }
      parsed.width = width;
      parsed.height = height;
    }
    checked.push(parsed);
  }
  return checked;
}

/** Strict named-animation list (absent in legacy files means none). */
function parseNamedAnimationMetas(value: unknown, frameCount: number, durationsInMs: boolean): GnumarusNamedAnimationMeta[] {
  if (value === undefined) {
    return [];
  }
  if (!Array.isArray(value)) {
    throw new GnumarusProjectError("project.json has invalid named animations");
  }
  const checked: GnumarusNamedAnimationMeta[] = [];
  const seenNames = new Set<string>();
  for (const entry of value) {
    if (!isRecord(entry)) {
      throw new GnumarusProjectError("project.json has an invalid named animation");
    }
    const { name, loop, pingpong, reverse, frames } = entry;
    const color = (entry as { color?: unknown }).color;
    if (typeof name !== "string" || name.trim().length === 0) {
      throw new GnumarusProjectError("project.json has a named animation with an invalid name");
    }
    const trimmed = name.trim().slice(0, 64);
    if (seenNames.has(trimmed)) {
      throw new GnumarusProjectError(`project.json has a duplicated animation name "${trimmed}"`);
    }
    seenNames.add(trimmed);
    // Legacy string loop modes map onto the flags with identical playback.
    let checkedLoop: boolean;
    let checkedPingpong: boolean;
    let checkedReverse: boolean;
    if (typeof loop === "string") {
      if (loop === "backward") {
        checkedLoop = true;
        checkedPingpong = false;
        checkedReverse = true;
      } else if (loop === "ping-pong-backward") {
        checkedLoop = true;
        checkedPingpong = true;
        checkedReverse = true;
      } else if (loop === "forward") {
        checkedLoop = true;
        checkedPingpong = false;
        checkedReverse = false;
      } else if (loop === "ping-pong") {
        checkedLoop = true;
        checkedPingpong = true;
        checkedReverse = false;
      } else if (loop === "none") {
        checkedLoop = false;
        checkedPingpong = false;
        checkedReverse = false;
      } else {
        throw new GnumarusProjectError("project.json has an animation with an invalid loop mode");
      }
      const legacyBackward = (entry as { backward?: unknown }).backward;
      if (reverse === true || legacyBackward === true) {
        checkedReverse = true;
      }
    } else {
      if (typeof loop !== "boolean" || typeof pingpong !== "boolean" || typeof reverse !== "boolean") {
        throw new GnumarusProjectError("project.json has an animation with invalid loop flags");
      }
      checkedLoop = loop;
      checkedPingpong = pingpong;
      checkedReverse = reverse;
    }
    if (!Array.isArray(frames)) {
      throw new GnumarusProjectError("project.json has a named animation with invalid frames");
    }
    const checkedFrames: GnumarusNamedAnimationFrameMeta[] = [];
    for (const item of frames) {
      if (!isRecord(item)) {
        throw new GnumarusProjectError("project.json has a named animation with an invalid frame");
      }
      const { frame, duration } = item;
      if (!Number.isInteger(frame) || (frame as number) < 0 || (frame as number) >= frameCount) {
        throw new GnumarusProjectError("project.json has a named animation with an invalid frame");
      }
      if (duration !== null && duration !== undefined && (typeof duration !== "number" || !Number.isFinite(duration))) {
        throw new GnumarusProjectError("project.json has a named animation with an invalid duration");
      }
      checkedFrames.push({
        frame: frame as number,
        duration: duration === undefined || duration === null ? null : clampFrameDurationSec(durationsInMs ? (duration as number) / 1000 : (duration as number)),
      });
    }
    const checkedColor =
      typeof color === "string" && /^#[0-9a-fA-F]{6}$/.test(color)
        ? `#${color.slice(1).toLowerCase()}`
        : "#000000";
    checked.push({ name: trimmed, loop: checkedLoop, pingpong: checkedPingpong, reverse: checkedReverse, frames: checkedFrames, color: checkedColor });
  }
  return checked;
}

/**
 * Active animation selection: unknown names coerce to null (like current
 * frame clamping), malformed values throw.
 */
function parseActiveAnimationName(value: unknown, animations: GnumarusNamedAnimationMeta[]): string | null {
  if (value === undefined || value === null) {
    return null;
  }
  if (typeof value !== "string") {
    throw new GnumarusProjectError("project.json has an invalid active animation");
  }
  return animations.some((entry) => entry.name === value) ? value : null;
}

/**
 * Active layer id (absent in legacy files means the top layer). Malformed
 * values throw; unknown ids resolve to absent so externally edited projects
 * still open.
 */
function parseActiveLayerId(value: unknown, layerIds: Set<string>): string | undefined {
  if (value === undefined || value === null) {
    return undefined;
  }
  if (typeof value !== "string" || value.length === 0) {
    throw new GnumarusProjectError("project.json has an invalid active layer");
  }
  return layerIds.has(value) ? value : undefined;
}

function migrateLegacyLayersToAnimation(
  layers: GnumarusLayerMeta[],
  projectWidth: number,
  projectHeight: number,
): GnumarusAnimationMeta {
  const textures: GnumarusTextureMeta[] = [];
  const contents: GnumarusContentMeta[] = [];
  const cells: GnumarusMatrixCellRef[] = [];
  layers.forEach((layer, index) => {
    const width = layer.width !== undefined && layer.width >= 1 ? Math.floor(layer.width) : projectWidth;
    const height = layer.height !== undefined && layer.height >= 1 ? Math.floor(layer.height) : projectHeight;
    const legacyCell = layer.cells?.[0];
    textures.push({
      id: layer.id,
      name: `t${index + 1}`,
      width,
      height,
      file: legacyCell?.file ?? textureFilePath(layer.id),
    });
    const contentId = `content${index + 1}`;
    contents.push({
      id: contentId,
      name: `C${index + 1}`,
      textureId: layer.id,
      textId: null,
      svgId: null,
      model3dId: null,
      tilemapId: null,
      atlasId: null,
      panelId: null,
      hdriId: null,
      flyCam: null,
      transform: layer.transform !== undefined ? { ...layer.transform } : { ...IDENTITY_LAYER_TRANSFORM },
    });
    cells.push({ layer: layer.id, frame: 0, content: contentId });
  });
  return {
    frames: 1,
    currentFrame: 0,
    defaultFrameDuration: GNUMARUS_DEFAULT_FRAME_DURATION_SEC,
    frameDurations: [],
    frameNames: [defaultFrameName(0)],
    namedAnimations: [],
    activeAnimation: null,
    regions: [],
    textures,
    texts: [],
    svgs: [],
    models3d: [],
    hdris: [],
    tilemaps: [],
    atlases: [],
    panels: [],
    contents,
    cells,
  };
}

export function parseProject(jsonText: string): GnumarusProjectMeta {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText) as unknown;
  } catch {
    throw new GnumarusProjectError("project.json is not valid JSON");
  }
  if (!isRecord(parsed)) {
    throw new GnumarusProjectError("project.json root must be an object");
  }
  const {
    app,
    version,
    width,
    height,
    layers,
    animation,
    storage,
    toolOptions,
    exportDialog,
    background,
    checker,
    grid,
    assistants,
    history,
  } = parsed;
  if (app !== GNUMARUS_APP_ID) {
    throw new GnumarusProjectError("project.json app id mismatch");
  }
  if (version !== 1 && version !== 2 && version !== 3) {
    throw new GnumarusProjectError("unsupported project version");
  }
  // Version 1 stored frame durations in milliseconds; version 2 uses seconds.
  const durationsInMs = version === 1;
  if (typeof width !== "number" || typeof height !== "number" || width < 1 || height < 1) {
    throw new GnumarusProjectError("project.json has invalid dimensions");
  }
  const widthDim = Math.floor(width);
  const heightDim = Math.floor(height);
  if (!Array.isArray(layers) || layers.length === 0) {
    throw new GnumarusProjectError("project.json has no layers");
  }
  const layerIds = new Set<string>();
  const checkedLayers: GnumarusLayerMeta[] = layers.map((entry: unknown) => {
    if (!isRecord(entry)) {
      throw new GnumarusProjectError("project.json has an invalid layer");
    }
    const { id, name, visible, locked, opacity, width, height, transform, lockedChannels, cells, blend, parentId, mask } = entry;
    if (typeof id !== "string" || typeof name !== "string") {
      throw new GnumarusProjectError("project.json has a layer with invalid id/name");
    }
    if (layerIds.has(id)) {
      throw new GnumarusProjectError("project.json has duplicate layer ids");
    }
    layerIds.add(id);
    if (typeof visible !== "boolean" || typeof opacity !== "number") {
      throw new GnumarusProjectError("project.json has a layer with invalid flags");
    }
    const checked: GnumarusLayerMeta = {
      id,
      name,
      visible,
      opacity,
      blend: parseLayerBlendMode(blend),
      lockedChannels: parseChannelLock(lockedChannels),
    };
    if (locked !== undefined) {
      if (typeof locked !== "boolean") {
        throw new GnumarusProjectError("project.json has a layer with an invalid lock flag");
      }
      if (locked) {
        checked.locked = true;
      }
    }
    if (parentId !== undefined && parentId !== null) {
      if (typeof parentId !== "string") {
        throw new GnumarusProjectError("project.json has a layer with an invalid parent");
      }
      checked.parentId = parentId;
    }
    if (mask !== undefined) {
      if (typeof mask !== "boolean") {
        throw new GnumarusProjectError("project.json has a layer with an invalid mask flag");
      }
      if (mask) {
        checked.mask = true;
      }
    }
    if (typeof width === "number" && width >= 1) {
      checked.width = Math.floor(width);
    } else if (width !== undefined) {
      throw new GnumarusProjectError("project.json has a layer with invalid dimensions");
    }
    if (typeof height === "number" && height >= 1) {
      checked.height = Math.floor(height);
    } else if (height !== undefined) {
      throw new GnumarusProjectError("project.json has a layer with invalid dimensions");
    }
    if (transform !== undefined) {
      checked.transform = parseLayerTransform(transform);
    }
    if (cells !== undefined) {
      if (!Array.isArray(cells)) {
        throw new GnumarusProjectError("project.json has a layer with an invalid cell list");
      }
      checked.cells = cells.map((cell: unknown) => {
        if (!isRecord(cell) || typeof cell.frame !== "number" || typeof cell.file !== "string") {
          throw new GnumarusProjectError("project.json has an invalid cell");
        }
        return { frame: cell.frame, file: cell.file };
      });
    }
    return checked;
  });
  // Unknown, self and cyclic parents load as roots (kept only when valid).
  // Unworkable mask flags (no parent, under masks, with children) load as
  // normal layers.
  {
    const order = checkedLayers.map((layer) => layer.id);
    const raw = new Map<string, unknown>();
    for (const layer of checkedLayers) {
      raw.set(layer.id, layer.parentId ?? null);
    }
    const parents = sanitizeLayerParents(order, raw);
    for (const layer of checkedLayers) {
      const next = parents.get(layer.id) ?? null;
      if (next === null) {
        delete layer.parentId;
      } else {
        layer.parentId = next;
      }
    }
    const isMask = new Map<string, boolean>(checkedLayers.map((layer) => [layer.id, layer.mask === true]));
    sanitizeLayerMasks(order, parents, isMask);
    for (const layer of checkedLayers) {
      if (isMask.get(layer.id) === true) {
        layer.mask = true;
      } else {
        delete layer.mask;
      }
    }
  }
  const checkedAnimation =
    animation === undefined
      ? migrateLegacyLayersToAnimation(checkedLayers, widthDim, heightDim)
      : parseAnimationMeta(animation, layerIds, durationsInMs, widthDim, heightDim);
  const checkedAssistants = parseAssistantMetas(assistants);
  // Tolerant: absent or malformed history means no restored stacks, never a failed open.
  const checkedHistory = parseHistoryManifest(history);
  return {
    app: GNUMARUS_APP_ID,
    version: 3,
    width: Math.floor(width),
    height: Math.floor(height),
    layers: checkedLayers,
    animation: checkedAnimation,
    storage: parseProjectTextureStorage(storage),
    toolOptions: parseToolOptions(toolOptions),
    exportDialog: parseExportDialogOptions(exportDialog),
    background: parseProjectBackgroundSettings(background),
    checker: parseProjectCheckerSettings(checker),
    grid: parseProjectGridSettings(grid),
    // Absent (or emptied) in the file means none; keeps legacy round-trips stable.
    assistants: checkedAssistants.length > 0 ? checkedAssistants : undefined,
    ...(checkedHistory === null ? {} : { history: checkedHistory }),
  };
}
