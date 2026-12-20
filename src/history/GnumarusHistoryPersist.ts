/**
 * Persisted undo/redo history: the manifest (plain JSON, stored inline in
 * project.json) plus one JXL lossless file per pixel payload under
 * `history/`. Buffers always travel as separate `.jxl` files (never base64
 * in JSON) and are only read on demand, so opening a project never pays
 * for history bytes until an undo/redo actually needs them. The JSON
 * manifest stores only pointers (`file/width/height/bytes`) plus the
 * metadata needed to apply each patch (`layerId`/`textureId` and the
 * diff `x/y/w/h` box).
 */
import type {
  GnumarusAddedContentSnapshot,
  GnumarusAddedFrameSnapshot,
  GnumarusAddedLayerSnapshot,
  GnumarusAddedTextSnapshot,
  GnumarusAssistantRecord,
  GnumarusAtlasStrokeRecord,
  GnumarusCellTransformRecord,
  GnumarusFitRecord,
  GnumarusFloatingEraseRecord,
  GnumarusFloatingSnapshot,
  GnumarusFloatingTransformRecord,
  GnumarusHistoryEntry,
  GnumarusImageDiff,
  GnumarusMergeRecord,
  GnumarusModelViewRecord,
  GnumarusProjectResizeRecord,
  GnumarusRegionRecord,
  GnumarusReloadRecord,
  GnumarusResizeRecord,
  GnumarusTextRecord,
  GnumarusPanelRecord,
  GnumarusAddedPanelSnapshot,
  GnumarusTilemapRecord,
} from "./GnumarusHistory";

export interface GnumarusHistoryBufferRef {
  file: string;
  width: number;
  height: number;
  bytes: number;
}

export interface GnumarusHistoryDiffMeta {
  x: number;
  y: number;
  w: number;
  h: number;
  before: GnumarusHistoryBufferRef;
  after: GnumarusHistoryBufferRef;
}

export interface GnumarusHistoryResizeMeta {
  layerId: string;
  textureId: string;
  beforeWidth: number;
  beforeHeight: number;
  beforeBuffer: GnumarusHistoryBufferRef;
  afterWidth: number;
  afterHeight: number;
  afterBuffer: GnumarusHistoryBufferRef;
}

export interface GnumarusHistoryFitMeta {
  textureId: string;
  beforeWidth: number;
  beforeHeight: number;
  beforeBuffer: GnumarusHistoryBufferRef;
  afterWidth: number;
  afterHeight: number;
  afterBuffer: GnumarusHistoryBufferRef;
  transforms: GnumarusFitRecord["transforms"];
}

/** Persisted floating commit snapshot (pixel + mask sidecars, placement inline). */
export interface GnumarusHistoryFloatingMeta {
  layerId: string;
  frame: number;
  textureId: string;
  cutDepth: number;
  layerName?: string;
  placement: GnumarusFloatingTransformRecord["before"];
  initial: GnumarusFloatingTransformRecord["before"];
  width: number;
  height: number;
  pixels: GnumarusHistoryBufferRef;
  mask: GnumarusHistoryBufferRef;
}

export interface GnumarusHistoryReloadMeta {
  textureId: string;
  width: number;
  height: number;
  beforeBuffer: GnumarusHistoryBufferRef;
  afterBuffer: GnumarusHistoryBufferRef;
}

export interface GnumarusHistoryMergeMeta {
  lowerLayerId: string;
  lowerDiff: GnumarusHistoryDiffMeta | null;
  upper: {
    id: string;
    name: string;
    textureName: string | null;
    visible: boolean;
    locked: boolean;
    opacity: number;
    blend: GnumarusMergeRecord["upper"]["blend"];
    width: number;
    height: number;
    transform: GnumarusMergeRecord["upper"]["transform"];
    lockedChannels: GnumarusMergeRecord["upper"]["lockedChannels"];
    parentId: string | null;
    isMask: boolean;
    stackIndex: number;
    buffer: GnumarusHistoryBufferRef;
    cells: Array<{ frame: number; content: string }>;
    detachedContents: string[];
  };
  removedLayer: boolean;
  dissociatedCell: { layer: string; frame: number; content: string } | null;
  associatedCell: { layer: string; frame: number; content: string } | null;
  textureLink: { contentId: string; before: string | null; after: string | null } | null;
}

export interface GnumarusHistoryAtlasTileMeta {
  tx: number;
  ty: number;
  textureId: string;
  diff: GnumarusHistoryDiffMeta;
}

export interface GnumarusHistoryAtlasStrokeMeta {
  atlasId: string;
  layerName?: string;
  cutSelection?: true;
  eraseSelection?: true;
  diffs: GnumarusHistoryAtlasTileMeta[];
  added: Array<{ tx: number; ty: number; textureId: string }>;
  removed: Array<{ tx: number; ty: number; textureId: string }>;
  floating?: GnumarusHistoryFloatingMeta;
}

/** Persisted floating-buffer erase (masked Delete while floating). */
export interface GnumarusHistoryFloatingEraseMeta {
  layerId: string;
  frame: number;
  layerName?: string;
  width: number;
  height: number;
  diff: GnumarusHistoryDiffMeta;
}

export type GnumarusHistoryEntryMeta =
  | {
      type: "stroke";
      layerId: string;
      layerName?: string;
      cutSelection?: true;
      eraseSelection?: true;
      diff: GnumarusHistoryDiffMeta;
      floating?: GnumarusHistoryFloatingMeta;
    }
  | { type: "atlas-stroke"; atlasStroke: GnumarusHistoryAtlasStrokeMeta }
  | { type: "merge"; merge: GnumarusHistoryMergeMeta }
  | { type: "resize"; resize: GnumarusHistoryResizeMeta }
  | { type: "project-resize"; projectResize: GnumarusProjectResizeRecord }
  | { type: "fit"; fit: GnumarusHistoryFitMeta; floating?: GnumarusHistoryFloatingMeta }
  | { type: "fitBatch"; fits: GnumarusHistoryFitMeta[] }
  | { type: "reloadBatch"; reloads: GnumarusHistoryReloadMeta[] }
  | { type: "text"; text: GnumarusTextRecord }
  | { type: "panel"; panel: GnumarusPanelRecord }
  | { type: "tilemap"; tilemap: GnumarusTilemapRecord }
  | { type: "model3d-view"; view: GnumarusModelViewRecord }
  | { type: "region"; region: GnumarusRegionRecord }
  | { type: "assistant"; assistant: GnumarusAssistantRecord }
  | { type: "addLayer"; addLayer: GnumarusAddedLayerSnapshot }
  | { type: "addFrame"; addFrame: GnumarusAddedFrameSnapshot }
  | { type: "addContent"; addContent: GnumarusAddedContentSnapshot }
 | { type: "addText"; addText: GnumarusAddedTextSnapshot }
 | { type: "addPanel"; addPanel: GnumarusAddedPanelSnapshot }
  | { type: "cell-transform"; transform: GnumarusCellTransformRecord }
  | { type: "floating-transform"; transform: GnumarusFloatingTransformRecord }
  | { type: "floating-erase"; floatingErase: GnumarusHistoryFloatingEraseMeta };

export interface GnumarusHistoryTextureHash {
  id: string;
  hash: string;
}

export interface GnumarusHistoryManifest {
  version: 1;
  undo: GnumarusHistoryEntryMeta[];
  redo: GnumarusHistoryEntryMeta[];
  textures: GnumarusHistoryTextureHash[];
}

function bufferRef(path: string, width: number, height: number): GnumarusHistoryBufferRef {
  return { file: path, width, height, bytes: width * height * 4 };
}

/** Encode one RGBA patch to JXL lossless bytes (injected so tests can use the raw codec). */
export type GnumarusHistoryPixelEncoder = (
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
) => Promise<Uint8Array>;

/** Decode one history payload (JXL today, raw RGBA for legacy `.bin` files). */
export type GnumarusHistoryPixelDecoder = (encoded: Uint8Array) => Promise<{
  width: number;
  height: number;
  buffer: Uint8ClampedArray;
}>;

async function serializeDiff(
  diff: GnumarusImageDiff,
  files: Map<string, Uint8Array>,
  makePath: (slot: string) => string,
  encode: GnumarusHistoryPixelEncoder,
): Promise<GnumarusHistoryDiffMeta> {
  const beforePath = makePath("before");
  const afterPath = makePath("after");
  files.set(beforePath, await encode(diff.before, diff.w, diff.h));
  files.set(afterPath, await encode(diff.after, diff.w, diff.h));
  return {
    x: diff.x,
    y: diff.y,
    w: diff.w,
    h: diff.h,
    before: bufferRef(beforePath, diff.w, diff.h),
    after: bufferRef(afterPath, diff.w, diff.h),
  };
}

/** Expand a 0..255 selection mask to RGBA grayscale (JXL has no gray-alpha path). */
function maskToRgba(mask: Uint8Array): Uint8ClampedArray {
  const out = new Uint8ClampedArray(mask.length * 4);
  for (let index = 0; index < mask.length; index += 1) {
    const value = mask[index] ?? 0;
    out[index * 4] = value;
    out[index * 4 + 1] = value;
    out[index * 4 + 2] = value;
    out[index * 4 + 3] = 255;
  }
  return out;
}

async function serializeFloating(
  snapshot: GnumarusFloatingSnapshot,
  files: Map<string, Uint8Array>,
  makePath: (slot: string) => string,
  encode: GnumarusHistoryPixelEncoder,
): Promise<GnumarusHistoryFloatingMeta> {
  const pixelsPath = makePath("floating-pixels");
  const maskPath = makePath("floating-mask");
  files.set(pixelsPath, await encode(snapshot.buffer, snapshot.width, snapshot.height));
  files.set(maskPath, await encode(maskToRgba(snapshot.mask), snapshot.width, snapshot.height));
  const out: GnumarusHistoryFloatingMeta = {
    layerId: snapshot.layerId,
    frame: snapshot.frame,
    textureId: snapshot.textureId,
    cutDepth: snapshot.cutDepth,
    placement: { ...snapshot.placement },
    initial: { ...snapshot.initial },
    width: snapshot.width,
    height: snapshot.height,
    pixels: bufferRef(pixelsPath, snapshot.width, snapshot.height),
    mask: bufferRef(maskPath, snapshot.width, snapshot.height),
  };
  if (typeof snapshot.layerName === "string" && snapshot.layerName.length > 0) {
    out.layerName = snapshot.layerName;
  }
  return out;
}

/** Raw pixel bytes carried by one entry (used for the MiB cap). */
export function historyEntryTextureBytes(entry: GnumarusHistoryEntry): number {
  let total = 0;
  const diffBytes = (value: GnumarusImageDiff): void => {
    total += value.before.byteLength + value.after.byteLength;
  };
  const rectBytes = (beforeWidth: number, beforeHeight: number, afterWidth: number, afterHeight: number): void => {
    total += beforeWidth * beforeHeight * 4 + afterWidth * afterHeight * 4;
  };
  switch (entry.type) {
    case "stroke":
      diffBytes(entry.diff);
      if (entry.floating !== undefined) {
        total += entry.floating.buffer.byteLength + entry.floating.mask.byteLength;
      }
      break;
    case "floating-erase":
      diffBytes(entry.floatingErase.diff);
      break;
    case "merge":
      if (entry.merge.lowerDiff !== null) {
        diffBytes(entry.merge.lowerDiff);
      }
      total += entry.merge.upper.width * entry.merge.upper.height * 4;
      break;
    case "resize":
      rectBytes(entry.resize.beforeWidth, entry.resize.beforeHeight, entry.resize.afterWidth, entry.resize.afterHeight);
      break;
    case "fit":
      rectBytes(entry.fit.beforeWidth, entry.fit.beforeHeight, entry.fit.afterWidth, entry.fit.afterHeight);
      if (entry.floating !== undefined) {
        total += entry.floating.buffer.byteLength + entry.floating.mask.byteLength;
      }
      break;
    case "fitBatch":
      for (const fit of entry.fits) {
        rectBytes(fit.beforeWidth, fit.beforeHeight, fit.afterWidth, fit.afterHeight);
      }
      break;
    case "reloadBatch":
      for (const reload of entry.reloads) {
        total += reload.width * reload.height * 4 * 2;
      }
      break;
    case "atlas-stroke":
      for (const tile of entry.atlasStroke.diffs) {
        diffBytes(tile.diff);
      }
      if (entry.atlasStroke.floating !== undefined) {
        total += entry.atlasStroke.floating.buffer.byteLength + entry.atlasStroke.floating.mask.byteLength;
      }
      break;
    default:
      break;
  }
  return total;
}

function pad4(index: number): string {
  return String(index).padStart(4, "0");
}

/**
 * Serialize one entry: metadata plus JXL lossless files collected into
 * `files` (keyed by project-relative path). `stack` is "u" (undo) or "r"
 * (redo) and `index` the position inside that stack, so file names stay
 * deterministic across saves. Pixel encoding goes through `encode`
 * (JXL lossless in the app, raw codec in unit tests).
 */
export async function serializeHistoryEntry(
  entry: GnumarusHistoryEntry,
  stack: "u" | "r",
  index: number,
  files: Map<string, Uint8Array>,
  encode: GnumarusHistoryPixelEncoder,
): Promise<GnumarusHistoryEntryMeta> {
  const makePath = (slot: string): string => `history/${stack}${pad4(index)}-${entry.type}-${slot}.jxl`;
  switch (entry.type) {
    case "stroke": {
      const diff = await serializeDiff(entry.diff, files, makePath, encode);
      const out: Extract<GnumarusHistoryEntryMeta, { type: "stroke" }> = { type: "stroke", layerId: entry.layerId, diff };
      if (typeof entry.layerName === "string" && entry.layerName.length > 0) {
        out.layerName = entry.layerName;
      }
      if (entry.cutSelection === true) {
        out.cutSelection = true;
      }
      if (entry.eraseSelection === true) {
        out.eraseSelection = true;
      }
      if (entry.floating !== undefined) {
        out.floating = await serializeFloating(entry.floating, files, makePath, encode);
      }
      return out;
    }
    case "atlas-stroke": {
      const diffs: GnumarusHistoryAtlasTileMeta[] = [];
      for (let tileIndex = 0; tileIndex < entry.atlasStroke.diffs.length; tileIndex += 1) {
        const tile = entry.atlasStroke.diffs[tileIndex];
        if (tile === undefined) {
          continue;
        }
        const diff = await serializeDiff(
          tile.diff,
          files,
          (slot) => makePath(`tile${tileIndex}-${tile.tx}_${tile.ty}-${slot}`),
          encode,
        );
        diffs.push({ tx: tile.tx, ty: tile.ty, textureId: tile.textureId, diff });
      }
      const out: Extract<GnumarusHistoryEntryMeta, { type: "atlas-stroke" }> = {
        type: "atlas-stroke",
        atlasStroke: {
          atlasId: entry.atlasStroke.atlasId,
          diffs,
          added: entry.atlasStroke.added.map((tile) => ({ ...tile })),
          removed: entry.atlasStroke.removed.map((tile) => ({ ...tile })),
        },
      };
      if (typeof entry.atlasStroke.layerName === "string" && entry.atlasStroke.layerName.length > 0) {
        out.atlasStroke.layerName = entry.atlasStroke.layerName;
      }
      if (entry.atlasStroke.cutSelection === true) {
        out.atlasStroke.cutSelection = true;
      }
      if (entry.atlasStroke.eraseSelection === true) {
        out.atlasStroke.eraseSelection = true;
      }
      if (entry.atlasStroke.floating !== undefined) {
        out.atlasStroke.floating = await serializeFloating(entry.atlasStroke.floating, files, makePath, encode);
      }
      return out;
    }
    case "floating-erase": {
      const r = entry.floatingErase;
      const diff = await serializeDiff(r.diff, files, makePath, encode);
      const out: Extract<GnumarusHistoryEntryMeta, { type: "floating-erase" }> = {
        type: "floating-erase",
        floatingErase: {
          layerId: r.layerId,
          frame: r.frame,
          width: r.width,
          height: r.height,
          diff,
        },
      };
      if (typeof r.layerName === "string" && r.layerName.length > 0) {
        out.floatingErase.layerName = r.layerName;
      }
      return out;
    }
    case "merge": {
      const lowerDiff =
        entry.merge.lowerDiff === null
          ? null
          : await serializeDiff(entry.merge.lowerDiff, files, (slot) => makePath(`lower-${slot}`), encode);
      const upperPath = makePath("upper");
      files.set(upperPath, await encode(entry.merge.upper.buffer, entry.merge.upper.width, entry.merge.upper.height));
      const upper = entry.merge.upper;
      return {
        type: "merge",
        merge: {
          lowerLayerId: entry.merge.lowerLayerId,
          lowerDiff,
          upper: {
            id: upper.id,
            name: upper.name,
            textureName: upper.textureName,
            visible: upper.visible,
            locked: upper.locked,
            opacity: upper.opacity,
            blend: upper.blend,
            width: upper.width,
            height: upper.height,
            transform: { ...upper.transform },
            lockedChannels: { ...upper.lockedChannels },
            parentId: upper.parentId,
            isMask: upper.isMask,
            stackIndex: upper.stackIndex,
            buffer: bufferRef(upperPath, upper.width, upper.height),
            cells: upper.cells.map((cell) => ({ ...cell })),
            detachedContents: [...upper.detachedContents],
          },
          removedLayer: entry.merge.removedLayer,
          dissociatedCell: entry.merge.dissociatedCell === null ? null : { ...entry.merge.dissociatedCell },
          associatedCell: entry.merge.associatedCell === null ? null : { ...entry.merge.associatedCell },
          textureLink: entry.merge.textureLink === null ? null : { ...entry.merge.textureLink },
        },
      };
    }
    case "resize": {
      const r: GnumarusResizeRecord = entry.resize;
      const beforePath = makePath("before");
      const afterPath = makePath("after");
      files.set(beforePath, await encode(r.beforeBuffer, r.beforeWidth, r.beforeHeight));
      files.set(afterPath, await encode(r.afterBuffer, r.afterWidth, r.afterHeight));
      return {
        type: "resize",
        resize: {
          layerId: r.layerId,
          textureId: r.textureId,
          beforeWidth: r.beforeWidth,
          beforeHeight: r.beforeHeight,
          beforeBuffer: bufferRef(beforePath, r.beforeWidth, r.beforeHeight),
          afterWidth: r.afterWidth,
          afterHeight: r.afterHeight,
          afterBuffer: bufferRef(afterPath, r.afterWidth, r.afterHeight),
        },
      };
    }
    case "project-resize":
      return { type: "project-resize", projectResize: { ...entry.projectResize } };
    case "fit": {
      const f: GnumarusFitRecord = entry.fit;
      const beforePath = makePath("before");
      const afterPath = makePath("after");
      files.set(beforePath, await encode(f.beforeBuffer, f.beforeWidth, f.beforeHeight));
      files.set(afterPath, await encode(f.afterBuffer, f.afterWidth, f.afterHeight));
      const out: Extract<GnumarusHistoryEntryMeta, { type: "fit" }> = {
        type: "fit",
        fit: {
          textureId: f.textureId,
          beforeWidth: f.beforeWidth,
          beforeHeight: f.beforeHeight,
          beforeBuffer: bufferRef(beforePath, f.beforeWidth, f.beforeHeight),
          afterWidth: f.afterWidth,
          afterHeight: f.afterHeight,
          afterBuffer: bufferRef(afterPath, f.afterWidth, f.afterHeight),
          transforms: f.transforms.map((t) => ({ contentId: t.contentId, before: { ...t.before }, after: { ...t.after } })),
        },
      };
      if (entry.floating !== undefined) {
        out.floating = await serializeFloating(entry.floating, files, makePath, encode);
      }
      return out;
    }
    case "fitBatch": {
      const fits: GnumarusHistoryFitMeta[] = [];
      for (let fitIndex = 0; fitIndex < entry.fits.length; fitIndex += 1) {
        const f = entry.fits[fitIndex];
        if (f === undefined) {
          continue;
        }
        const beforePath = makePath(`fit${fitIndex}-before`);
        const afterPath = makePath(`fit${fitIndex}-after`);
        files.set(beforePath, await encode(f.beforeBuffer, f.beforeWidth, f.beforeHeight));
        files.set(afterPath, await encode(f.afterBuffer, f.afterWidth, f.afterHeight));
        fits.push({
          textureId: f.textureId,
          beforeWidth: f.beforeWidth,
          beforeHeight: f.beforeHeight,
          beforeBuffer: bufferRef(beforePath, f.beforeWidth, f.beforeHeight),
          afterWidth: f.afterWidth,
          afterHeight: f.afterHeight,
          afterBuffer: bufferRef(afterPath, f.afterWidth, f.afterHeight),
          transforms: f.transforms.map((t) => ({ contentId: t.contentId, before: { ...t.before }, after: { ...t.after } })),
        });
      }
      return { type: "fitBatch", fits };
    }
    case "reloadBatch": {
      const reloads: GnumarusHistoryReloadMeta[] = [];
      for (let reloadIndex = 0; reloadIndex < entry.reloads.length; reloadIndex += 1) {
        const reload = entry.reloads[reloadIndex];
        if (reload === undefined) {
          continue;
        }
        const beforePath = makePath(`reload${reloadIndex}-before`);
        const afterPath = makePath(`reload${reloadIndex}-after`);
        files.set(beforePath, await encode(reload.beforeBuffer, reload.width, reload.height));
        files.set(afterPath, await encode(reload.afterBuffer, reload.width, reload.height));
        reloads.push({
          textureId: reload.textureId,
          width: reload.width,
          height: reload.height,
          beforeBuffer: bufferRef(beforePath, reload.width, reload.height),
          afterBuffer: bufferRef(afterPath, reload.width, reload.height),
        });
      }
      return { type: "reloadBatch", reloads };
    }
    case "text":
      return { type: "text", text: entry.text };
    case "panel":
      return { type: "panel", panel: entry.panel };
    case "tilemap":
      return { type: "tilemap", tilemap: entry.tilemap };
    case "model3d-view":
      return { type: "model3d-view", view: entry.view };
    case "region":
      return { type: "region", region: entry.region };
    case "assistant":
      return { type: "assistant", assistant: entry.assistant };
    case "addLayer":
      return { type: "addLayer", addLayer: entry.addLayer };
    case "addFrame":
      return { type: "addFrame", addFrame: entry.addFrame };
    case "addContent":
      return { type: "addContent", addContent: entry.addContent };
    case "addText":
      return { type: "addText", addText: entry.addText };
    case "addPanel":
      return { type: "addPanel", addPanel: entry.addPanel };
    case "cell-transform":
      return {
        type: "cell-transform",
        transform: {
          contentId: entry.transform.contentId,
          before: { ...entry.transform.before },
          after: { ...entry.transform.after },
        },
      };
    case "floating-transform":
      return {
        type: "floating-transform",
        transform: {
          layerId: entry.transform.layerId,
          frame: entry.transform.frame,
          ...(typeof entry.transform.layerName === "string" && entry.transform.layerName.length > 0
            ? { layerName: entry.transform.layerName }
            : {}),
          before: { ...entry.transform.before },
          after: { ...entry.transform.after },
        },
      };
  }
}

/**
 * Walk undo (most recent first) then redo (next-to-redo first), keeping
 * entries while both caps allow: at most `maxSteps` entries and at most
 * `maxBytes` of raw texture bytes. Counting stops at the first cap hit,
 * so the result is always a contiguous, applicable suffix. Pure.
 */
export function selectHistoryToSave(
  undo: readonly GnumarusHistoryEntry[],
  redo: readonly GnumarusHistoryEntry[],
  maxSteps: number,
  maxBytes: number,
): { undo: GnumarusHistoryEntry[]; redo: GnumarusHistoryEntry[] } {
  const keptUndo: GnumarusHistoryEntry[] = [];
  const keptRedo: GnumarusHistoryEntry[] = [];
  let steps = 0;
  let bytes = 0;
  const take = (entry: GnumarusHistoryEntry): boolean => {
    if (steps + 1 > maxSteps) {
      return false;
    }
    const entryBytes = historyEntryTextureBytes(entry);
    if (bytes + entryBytes > maxBytes) {
      return false;
    }
    steps += 1;
    bytes += entryBytes;
    return true;
  };
  for (let index = undo.length - 1; index >= 0; index -= 1) {
    const entry = undo[index];
    if (entry === undefined || !take(entry)) {
      break;
    }
    keptUndo.unshift(entry);
  }
  for (let index = redo.length - 1; index >= 0; index -= 1) {
    const entry = redo[index];
    if (entry === undefined || !take(entry)) {
      break;
    }
    keptRedo.unshift(entry);
  }
  return { undo: keptUndo, redo: keptRedo };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isBufferRef(value: unknown): value is GnumarusHistoryBufferRef {
  return (
    isRecord(value) &&
    typeof value["file"] === "string" &&
    (value["file"] as string).length > 0 &&
    Number.isInteger(value["width"]) &&
    Number.isInteger(value["height"]) &&
    Number.isInteger(value["bytes"]) &&
    (value["bytes"] as number) >= 0
  );
}

function isDiffMeta(value: unknown): value is GnumarusHistoryDiffMeta {
  return (
    isRecord(value) &&
    Number.isInteger(value["x"]) &&
    Number.isInteger(value["y"]) &&
    Number.isInteger(value["w"]) &&
    Number.isInteger(value["h"]) &&
    isBufferRef(value["before"]) &&
    isBufferRef(value["after"])
  );
}

function isResizeMeta(value: unknown): value is GnumarusHistoryResizeMeta {
  return (
    isRecord(value) &&
    typeof value["layerId"] === "string" &&
    typeof value["textureId"] === "string" &&
    Number.isInteger(value["beforeWidth"]) &&
    Number.isInteger(value["beforeHeight"]) &&
    Number.isInteger(value["afterWidth"]) &&
    Number.isInteger(value["afterHeight"]) &&
    isBufferRef(value["beforeBuffer"]) &&
    isBufferRef(value["afterBuffer"])
  );
}

function isPanelHoleMeta(value: unknown): boolean {
  if (!isRecord(value)) {
    return false;
  }
  if (typeof value["id"] !== "string" || (value["id"] as string).length === 0) {
    return false;
  }
  const points = value["points"];
  if (!Array.isArray(points) || points.length < 3) {
    return false;
  }
  for (const point of points) {
    if (!isRecord(point) || typeof point["x"] !== "number" || !Number.isFinite(point["x"]) || typeof point["y"] !== "number" || !Number.isFinite(point["y"])) {
      return false;
    }
  }
  if (typeof value["frameWidth"] !== "number" || !Number.isFinite(value["frameWidth"]) || (value["frameWidth"] as number) < 0) {
    return false;
  }
  return typeof value["frameColor"] === "string" && /^#[0-9a-fA-F]{6}$/.test(value["frameColor"] as string);
}

function isPanelDocument(value: unknown): value is GnumarusPanelRecord["before"] {
  if (!isRecord(value)) {
    return false;
  }
  if (typeof value["color"] !== "string" || !/^#[0-9a-fA-F]{6}$/.test(value["color"] as string)) {
    return false;
  }
  const holes = value["holes"];
  return Array.isArray(holes) && (holes as unknown[]).every(isPanelHoleMeta);
}

function isPanelMeta(value: unknown): value is GnumarusPanelRecord {
  if (!isRecord(value)) {
    return false;
  }
  if (typeof value["panelId"] !== "string" || (value["panelId"] as string).length === 0) {
    return false;
  }
  return isPanelDocument(value["before"]) && isPanelDocument(value["after"]);
}

function isProjectResizeMeta(value: unknown): value is GnumarusProjectResizeRecord {
  return (
    isRecord(value) &&
    Number.isInteger(value["beforeWidth"]) &&
    (value["beforeWidth"] as number) >= 1 &&
    Number.isInteger(value["beforeHeight"]) &&
    (value["beforeHeight"] as number) >= 1 &&
    Number.isInteger(value["afterWidth"]) &&
    (value["afterWidth"] as number) >= 1 &&
    Number.isInteger(value["afterHeight"]) &&
    (value["afterHeight"] as number) >= 1
  );
}

function isFitMeta(value: unknown): value is GnumarusHistoryFitMeta {
  return (
    isRecord(value) &&
    typeof value["textureId"] === "string" &&
    Number.isInteger(value["beforeWidth"]) &&
    Number.isInteger(value["beforeHeight"]) &&
    Number.isInteger(value["afterWidth"]) &&
    Number.isInteger(value["afterHeight"]) &&
    isBufferRef(value["beforeBuffer"]) &&
    isBufferRef(value["afterBuffer"]) &&
    Array.isArray(value["transforms"])
  );
}

function isReloadMeta(value: unknown): value is GnumarusHistoryReloadMeta {
  return (
    isRecord(value) &&
    typeof value["textureId"] === "string" &&
    Number.isInteger(value["width"]) &&
    Number.isInteger(value["height"]) &&
    isBufferRef(value["beforeBuffer"]) &&
    isBufferRef(value["afterBuffer"])
  );
}

function isMergeMeta(value: unknown): value is GnumarusHistoryMergeMeta {
  if (!isRecord(value)) {
    return false;
  }
  if (typeof value["lowerLayerId"] !== "string") {
    return false;
  }
  const lower = value["lowerDiff"];
  if (lower !== null && !isDiffMeta(lower)) {
    return false;
  }
  if (!isRecord(value["upper"])) {
    return false;
  }
  const upper = value["upper"] as Record<string, unknown>;
  return typeof upper["id"] === "string" && isBufferRef(upper["buffer"]);
}

function isLayerTransform(value: unknown): value is GnumarusCellTransformRecord["before"] {
  if (!isRecord(value)) {
    return false;
  }
  const numbers = ["x", "y", "rotation", "scaleX", "scaleY", "skewX", "skewY", "rotationX", "rotationY"] as const;
  for (const key of numbers) {
    if (typeof value[key] !== "number" || !Number.isFinite(value[key] as number)) {
      return false;
    }
  }
  return typeof value["flipX"] === "boolean" && typeof value["flipY"] === "boolean";
}

function isCellTransformMeta(value: unknown): value is GnumarusCellTransformRecord {
  return (
    isRecord(value) &&
    typeof value["contentId"] === "string" &&
    (value["contentId"] as string).length > 0 &&
    isLayerTransform(value["before"]) &&
    isLayerTransform(value["after"])
  );
}

function isFloatingPlacement(value: unknown): value is GnumarusFloatingTransformRecord["before"] {
  if (!isRecord(value)) {
    return false;
  }
  const numbers = ["cx", "cy", "rotation", "scaleX", "scaleY", "skewX", "skewY", "rotationX", "rotationY"] as const;
  for (const key of numbers) {
    if (typeof value[key] !== "number" || !Number.isFinite(value[key] as number)) {
      return false;
    }
  }
  return typeof value["flipX"] === "boolean" && typeof value["flipY"] === "boolean";
}

function isFloatingTransformMeta(value: unknown): value is GnumarusFloatingTransformRecord {
  if (!isRecord(value)) {
    return false;
  }
  if (typeof value["layerId"] !== "string" || (value["layerId"] as string).length === 0) {
    return false;
  }
  if (!Number.isInteger(value["frame"]) || (value["frame"] as number) < 0) {
    return false;
  }
  if (value["layerName"] !== undefined && typeof value["layerName"] !== "string") {
    return false;
  }
  return isFloatingPlacement(value["before"]) && isFloatingPlacement(value["after"]);
}

function isFloatingEraseMeta(value: unknown): value is GnumarusHistoryFloatingEraseMeta {
  if (!isRecord(value)) {
    return false;
  }
  if (typeof value["layerId"] !== "string" || (value["layerId"] as string).length === 0) {
    return false;
  }
  if (!Number.isInteger(value["frame"]) || (value["frame"] as number) < 0) {
    return false;
  }
  if (value["layerName"] !== undefined && typeof value["layerName"] !== "string") {
    return false;
  }
  const width = value["width"];
  const height = value["height"];
  if (!Number.isInteger(width) || (width as number) < 1 || !Number.isInteger(height) || (height as number) < 1) {
    return false;
  }
  const diff = value["diff"];
  if (!isDiffMeta(diff)) {
    return false;
  }
  const w = diff.w;
  const h = diff.h;
  if (diff.x < 0 || diff.y < 0 || w < 1 || h < 1) {
    return false;
  }
  if (diff.x + w > (width as number) || diff.y + h > (height as number)) {
    return false;
  }
  return (
    diff.before.width === w &&
    diff.before.height === h &&
    diff.before.bytes === w * h * 4 &&
    diff.after.width === w &&
    diff.after.height === h &&
    diff.after.bytes === w * h * 4
  );
}

function isAddedTextMeta(value: unknown): value is GnumarusAddedTextSnapshot {
  if (!isRecord(value)) {
    return false;
  }
  if (typeof value["textId"] !== "string" || (value["textId"] as string).length === 0) {
    return false;
  }
  if (typeof value["textName"] !== "string") {
    return false;
  }
  const document = value["document"];
  if (!isRecord(document) || typeof document["html"] !== "string") {
    return false;
  }
  if (value["contentId"] !== null && (typeof value["contentId"] !== "string" || (value["contentId"] as string).length === 0)) {
    return false;
  }
  if (value["contentName"] !== null && typeof value["contentName"] !== "string") {
    return false;
  }
  if (typeof value["createdContent"] !== "boolean") {
    return false;
  }
  if (typeof value["layerId"] !== "string" || (value["layerId"] as string).length === 0) {
    return false;
  }
  return Number.isInteger(value["frame"]) && (value["frame"] as number) >= 0;
}

function isAddedPanelMeta(value: unknown): value is GnumarusAddedPanelSnapshot {
  if (!isRecord(value)) {
    return false;
  }
  if (typeof value["panelId"] !== "string" || (value["panelId"] as string).length === 0) {
    return false;
  }
  if (typeof value["panelName"] !== "string") {
    return false;
  }
  if (!isPanelDocument(value["document"])) {
    return false;
  }
  if (value["contentId"] !== null && (typeof value["contentId"] !== "string" || (value["contentId"] as string).length === 0)) {
    return false;
  }
  if (value["contentName"] !== null && typeof value["contentName"] !== "string") {
    return false;
  }
  if (typeof value["createdContent"] !== "boolean") {
    return false;
  }
  if (typeof value["layerId"] !== "string" || (value["layerId"] as string).length === 0) {
    return false;
  }
  return Number.isInteger(value["frame"]) && (value["frame"] as number) >= 0;
}

const KNOWN_ENTRY_TYPES = new Set([
  "stroke",
  "atlas-stroke",
  "merge",
  "resize",
  "project-resize",
  "fit",
  "fitBatch",
  "reloadBatch",
  "text",
  "panel",
  "tilemap",
  "model3d-view",
  "region",
  "assistant",
  "addLayer",
  "addFrame",
  "addContent",
  "addText",
  "addPanel",
  "cell-transform",
  "floating-transform",
  "floating-erase",
]);

function isFloatingSnapshotMeta(value: unknown): value is GnumarusHistoryFloatingMeta {
  if (!isRecord(value)) {
    return false;
  }
  if (typeof value["layerId"] !== "string" || (value["layerId"] as string).length === 0) {
    return false;
  }
  if (!Number.isInteger(value["frame"]) || (value["frame"] as number) < 0) {
    return false;
  }
  if (typeof value["textureId"] !== "string" || (value["textureId"] as string).length === 0) {
    return false;
  }
  if (!Number.isInteger(value["cutDepth"]) || (value["cutDepth"] as number) < 0) {
    return false;
  }
  if (value["layerName"] !== undefined && typeof value["layerName"] !== "string") {
    return false;
  }
  if (!Number.isInteger(value["width"]) || (value["width"] as number) < 1) {
    return false;
  }
  if (!Number.isInteger(value["height"]) || (value["height"] as number) < 1) {
    return false;
  }
  const width = value["width"] as number;
  const height = value["height"] as number;
  const pixels = value["pixels"];
  const mask = value["mask"];
  if (!isBufferRef(pixels) || !isBufferRef(mask)) {
    return false;
  }
  if (
    pixels.width !== width ||
    pixels.height !== height ||
    mask.width !== width ||
    mask.height !== height
  ) {
    return false;
  }
  return isFloatingPlacement(value["placement"]) && isFloatingPlacement(value["initial"]);
}

function isAtlasTileRef(value: unknown): boolean {
  if (!isRecord(value)) {
    return false;
  }
  return (
    Number.isInteger(value["tx"]) &&
    Number.isInteger(value["ty"]) &&
    typeof value["textureId"] === "string" &&
    (value["textureId"] as string).length > 0
  );
}

function isAtlasStrokeMeta(value: unknown): value is GnumarusHistoryAtlasStrokeMeta {
  if (!isRecord(value)) {
    return false;
  }
  if (typeof value["atlasId"] !== "string" || (value["atlasId"] as string).length === 0) {
    return false;
  }
  if (value["layerName"] !== undefined && typeof value["layerName"] !== "string") {
    return false;
  }
  if (value["cutSelection"] !== undefined && value["cutSelection"] !== true) {
    return false;
  }
  if (value["eraseSelection"] !== undefined && value["eraseSelection"] !== true) {
    return false;
  }
  const diffs = value["diffs"];
  const added = value["added"];
  const removed = value["removed"];
  if (!Array.isArray(diffs) || !Array.isArray(added) || !Array.isArray(removed)) {
    return false;
  }
  for (const tile of diffs as unknown[]) {
    if (!isRecord(tile) || !isAtlasTileRef(tile) || !isDiffMeta(tile["diff"])) {
      return false;
    }
  }
  if (
    !(added as unknown[]).every(isAtlasTileRef) ||
    !(removed as unknown[]).every(isAtlasTileRef)
  ) {
    return false;
  }
  const floating = value["floating"];
  return floating === undefined || isFloatingSnapshotMeta(floating);
}

function isEntryMeta(value: unknown): value is GnumarusHistoryEntryMeta {
  if (!isRecord(value) || typeof value["type"] !== "string" || !KNOWN_ENTRY_TYPES.has(value["type"])) {
    return false;
  }
  switch (value["type"]) {
    case "stroke": {
      const layerName = value["layerName"];
      const cutSelection = value["cutSelection"];
      const eraseSelection = value["eraseSelection"];
      const floating = value["floating"];
      return (
        typeof value["layerId"] === "string" &&
        isDiffMeta(value["diff"]) &&
        (layerName === undefined || typeof layerName === "string") &&
        (cutSelection === undefined || cutSelection === true) &&
        (eraseSelection === undefined || eraseSelection === true) &&
        (floating === undefined || isFloatingSnapshotMeta(floating))
      );
    }
    case "atlas-stroke":
      return isAtlasStrokeMeta(value["atlasStroke"]);
    case "merge":
      return isMergeMeta(value["merge"]);
    case "resize":
      return isResizeMeta(value["resize"]);
    case "project-resize":
      return isProjectResizeMeta(value["projectResize"]);
    case "fit": {
      const floating = value["floating"];
      return isFitMeta(value["fit"]) && (floating === undefined || isFloatingSnapshotMeta(floating));
    }
    case "fitBatch":
      return Array.isArray(value["fits"]) && (value["fits"] as unknown[]).every(isFitMeta);
    case "reloadBatch":
      return Array.isArray(value["reloads"]) && (value["reloads"] as unknown[]).every(isReloadMeta);
    case "cell-transform":
      return isCellTransformMeta(value["transform"]);
    case "floating-transform":
      return isFloatingTransformMeta(value["transform"]);
    case "floating-erase":
      return isFloatingEraseMeta(value["floatingErase"]);
    case "addText":
      return isAddedTextMeta(value["addText"]);
    case "addPanel":
      return isAddedPanelMeta(value["addPanel"]);
    case "text":
      return isRecord(value["text"]);
    case "panel":
      return isPanelMeta(value["panel"]);
    case "tilemap":
    case "model3d-view":
    case "region":
    case "assistant":
    case "addLayer":
    case "addFrame":
    case "addContent":
      return isRecord(value[value["type"] as string]);
    default:
      return false;
  }
}

/**
 * Parse a history manifest tolerantly: anything absent or malformed yields
 * null (no history) instead of failing the project open.
 */
export function parseHistoryManifest(value: unknown): GnumarusHistoryManifest | null {
  if (value === undefined || value === null) {
    return null;
  }
  if (!isRecord(value)) {
    return null;
  }
  const version = value["version"];
  const undo = value["undo"];
  const redo = value["redo"];
  const textures = value["textures"];
  if (version !== 1 || !Array.isArray(undo) || !Array.isArray(redo) || !Array.isArray(textures)) {
    return null;
  }
  if (!undo.every(isEntryMeta) || !redo.every(isEntryMeta)) {
    return null;
  }
  if (
    !(textures as unknown[]).every(
      (entry) => isRecord(entry) && typeof entry["id"] === "string" && typeof entry["hash"] === "string",
    )
  ) {
    return null;
  }
  return value as unknown as GnumarusHistoryManifest;
}

export interface GnumarusMaterializedLoad {
  path: string;
  width: number;
  height: number;
  rawBytes: number;
  assign: (fileBytes: Uint8Array) => Promise<void>;
}

/** Allocate the placeholder: zero-length until the loader fills it in. */
function emptyBuffer(): Uint8ClampedArray {
  return new Uint8ClampedArray(0);
}

function copyRawBytes(bytes: Uint8Array): Uint8ClampedArray {
  return new Uint8ClampedArray(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
}

/** Deep copy: history snapshots must never alias the live document. */
function clonePanelDocument(document: GnumarusPanelRecord["before"]): GnumarusPanelRecord["before"] {
  return {
    color: document.color,
    holes: document.holes.map((hole) => ({
      id: hole.id,
      points: hole.points.map((point) => ({ x: point.x, y: point.y })),
      frameWidth: hole.frameWidth,
      frameColor: hole.frameColor,
    })),
  };
}

/**
 * Rebuild an entry with empty placeholder buffers plus the list of file
 * loads that materialize it. Each load decodes its `.jxl` payload (or
 * copies a legacy `.bin` raw payload), validates dimensions against the
 * manifest ref, and swaps in the real buffer; a mismatch throws so the
 * entry is dropped instead of corrupting the canvas.
 */
export function materializeHistoryEntry(
  meta: GnumarusHistoryEntryMeta,
  decode: GnumarusHistoryPixelDecoder,
): {
  entry: GnumarusHistoryEntry;
  loads: GnumarusMaterializedLoad[];
} {
  const loads: GnumarusMaterializedLoad[] = [];
  const takePixels = (
    ref: GnumarusHistoryBufferRef,
    assignPixels: (pixels: Uint8ClampedArray) => void,
  ): void => {
    loads.push({
      path: ref.file,
      width: ref.width,
      height: ref.height,
      rawBytes: ref.width * ref.height * 4,
      assign: async (fileBytes: Uint8Array): Promise<void> => {
        if (ref.file.endsWith(".bin")) {
          if (fileBytes.length !== ref.width * ref.height * 4) {
            throw new Error(`history file ${ref.file} has ${fileBytes.length} bytes, expected ${ref.width * ref.height * 4}`);
          }
          assignPixels(copyRawBytes(fileBytes));
          return;
        }
        const decoded = await decode(fileBytes);
        if (decoded.width !== ref.width || decoded.height !== ref.height) {
          throw new Error(
            `history file ${ref.file} decoded as ${decoded.width}x${decoded.height}, expected ${ref.width}x${ref.height}`,
          );
        }
        if (decoded.buffer.length !== ref.width * ref.height * 4) {
          throw new Error(`history file ${ref.file} decoded to ${decoded.buffer.length} bytes, expected ${ref.width * ref.height * 4}`);
        }
        assignPixels(decoded.buffer);
      },
    });
  };
  const takeDiff = (diff: GnumarusHistoryDiffMeta): GnumarusImageDiff => {
    const out: GnumarusImageDiff = {
      x: diff.x,
      y: diff.y,
      w: diff.w,
      h: diff.h,
      before: emptyBuffer(),
      after: emptyBuffer(),
    };
    const beforeRef = diff.before;
    const afterRef = diff.after;
    takePixels(beforeRef, (pixels) => {
      out.before = pixels;
    });
    takePixels(afterRef, (pixels) => {
      out.after = pixels;
    });
    return out;
  };
  const takeResize = (metaResize: GnumarusHistoryResizeMeta): GnumarusResizeRecord => {
    const out: GnumarusResizeRecord = {
      layerId: metaResize.layerId,
      textureId: metaResize.textureId,
      beforeWidth: metaResize.beforeWidth,
      beforeHeight: metaResize.beforeHeight,
      beforeBuffer: emptyBuffer(),
      afterWidth: metaResize.afterWidth,
      afterHeight: metaResize.afterHeight,
      afterBuffer: emptyBuffer(),
    };
    takePixels(metaResize.beforeBuffer, (pixels) => {
      out.beforeBuffer = pixels;
    });
    takePixels(metaResize.afterBuffer, (pixels) => {
      out.afterBuffer = pixels;
    });
    return out;
  };
  const takeFit = (metaFit: GnumarusHistoryFitMeta): GnumarusFitRecord => {
    const out: GnumarusFitRecord = {
      textureId: metaFit.textureId,
      beforeWidth: metaFit.beforeWidth,
      beforeHeight: metaFit.beforeHeight,
      beforeBuffer: emptyBuffer(),
      afterWidth: metaFit.afterWidth,
      afterHeight: metaFit.afterHeight,
      afterBuffer: emptyBuffer(),
      transforms: metaFit.transforms.map((t) => ({
        contentId: t.contentId,
        before: { ...t.before },
        after: { ...t.after },
      })),
    };
    takePixels(metaFit.beforeBuffer, (pixels) => {
      out.beforeBuffer = pixels;
    });
    takePixels(metaFit.afterBuffer, (pixels) => {
      out.afterBuffer = pixels;
    });
    return out;
  };
  const takeReload = (metaReload: GnumarusHistoryReloadMeta): GnumarusReloadRecord => {
    const out: GnumarusReloadRecord = {
      textureId: metaReload.textureId,
      width: metaReload.width,
      height: metaReload.height,
      beforeBuffer: emptyBuffer(),
      afterBuffer: emptyBuffer(),
    };
    takePixels(metaReload.beforeBuffer, (pixels) => {
      out.beforeBuffer = pixels;
    });
    takePixels(metaReload.afterBuffer, (pixels) => {
      out.afterBuffer = pixels;
    });
    return out;
  };
  const takeFloating = (metaFloating: GnumarusHistoryFloatingMeta): GnumarusFloatingSnapshot => {
    const out: GnumarusFloatingSnapshot = {
      layerId: metaFloating.layerId,
      frame: metaFloating.frame,
      textureId: metaFloating.textureId,
      cutDepth: metaFloating.cutDepth,
      ...(typeof metaFloating.layerName === "string" && metaFloating.layerName.length > 0
        ? { layerName: metaFloating.layerName }
        : {}),
      placement: { ...metaFloating.placement },
      initial: { ...metaFloating.initial },
      width: metaFloating.width,
      height: metaFloating.height,
      buffer: emptyBuffer(),
      mask: new Uint8Array(0),
    };
    takePixels(metaFloating.pixels, (pixels) => {
      out.buffer = pixels;
    });
    takePixels(metaFloating.mask, (pixels) => {
      // Masks travel as grayscale RGBA (see serializeFloating): keep the red channel.
      const mask = new Uint8Array(metaFloating.width * metaFloating.height);
      for (let index = 0; index < mask.length; index += 1) {
        mask[index] = pixels[index * 4] ?? 0;
      }
      out.mask = mask;
    });
    return out;
  };
  switch (meta.type) {
    case "stroke": {
      const diff = takeDiff(meta.diff);
      const entry: Extract<GnumarusHistoryEntry, { type: "stroke" }> = { type: "stroke", layerId: meta.layerId, diff };
      if (typeof meta.layerName === "string" && meta.layerName.length > 0) {
        entry.layerName = meta.layerName;
      }
      if (meta.cutSelection === true) {
        entry.cutSelection = true;
      }
      if (meta.eraseSelection === true) {
        entry.eraseSelection = true;
      }
      if (meta.floating !== undefined) {
        entry.floating = takeFloating(meta.floating);
      }
      return { entry, loads };
    }
    case "atlas-stroke": {
      const record: GnumarusAtlasStrokeRecord = {
        atlasId: meta.atlasStroke.atlasId,
        diffs: meta.atlasStroke.diffs.map((tile) => ({
          tx: tile.tx,
          ty: tile.ty,
          textureId: tile.textureId,
          diff: takeDiff(tile.diff),
        })),
        added: meta.atlasStroke.added.map((tile) => ({ ...tile })),
        removed: meta.atlasStroke.removed.map((tile) => ({ ...tile })),
      };
      if (typeof meta.atlasStroke.layerName === "string" && meta.atlasStroke.layerName.length > 0) {
        record.layerName = meta.atlasStroke.layerName;
      }
      if (meta.atlasStroke.cutSelection === true) {
        record.cutSelection = true;
      }
      if (meta.atlasStroke.eraseSelection === true) {
        record.eraseSelection = true;
      }
      if (meta.atlasStroke.floating !== undefined) {
        record.floating = takeFloating(meta.atlasStroke.floating);
      }
      return { entry: { type: "atlas-stroke", atlasStroke: record }, loads };
    }
    case "floating-erase": {
      const r = meta.floatingErase;
      const record: GnumarusFloatingEraseRecord = {
        layerId: r.layerId,
        frame: r.frame,
        ...(typeof r.layerName === "string" && r.layerName.length > 0 ? { layerName: r.layerName } : {}),
        width: r.width,
        height: r.height,
        diff: takeDiff(r.diff),
      };
      return { entry: { type: "floating-erase", floatingErase: record }, loads };
    }
    case "merge": {
      const diff = meta.merge.lowerDiff === null ? null : takeDiff(meta.merge.lowerDiff);
      const upperRef = meta.merge.upper.buffer;
      const upperBuffer: { current: Uint8ClampedArray } = { current: emptyBuffer() };
      takePixels(upperRef, (pixels) => {
        upperBuffer.current = pixels;
      });
      const upper = {
        id: meta.merge.upper.id,
        name: meta.merge.upper.name,
        textureName: meta.merge.upper.textureName,
        visible: meta.merge.upper.visible,
        locked: meta.merge.upper.locked,
        opacity: meta.merge.upper.opacity,
        blend: meta.merge.upper.blend,
        width: meta.merge.upper.width,
        height: meta.merge.upper.height,
        transform: { ...meta.merge.upper.transform },
        lockedChannels: { ...meta.merge.upper.lockedChannels },
        parentId: meta.merge.upper.parentId,
        isMask: meta.merge.upper.isMask,
        stackIndex: meta.merge.upper.stackIndex,
        buffer: emptyBuffer(),
        cells: meta.merge.upper.cells.map((cell) => ({ ...cell })),
        detachedContents: [...meta.merge.upper.detachedContents],
      };
      // Patch the buffer reference after load: keep object identity stable
      // by assigning through the closure holder.
      const entry = {
        type: "merge" as const,
        merge: {
          lowerLayerId: meta.merge.lowerLayerId,
          lowerDiff: diff,
          upper,
          removedLayer: meta.merge.removedLayer,
          dissociatedCell: meta.merge.dissociatedCell,
          associatedCell: meta.merge.associatedCell,
          textureLink: meta.merge.textureLink,
        },
      };
      const originalAssign = loads[loads.length - 1];
      if (originalAssign !== undefined) {
        const prev = originalAssign.assign;
        originalAssign.assign = async (bytes: Uint8Array): Promise<void> => {
          await prev(bytes);
          upper.buffer = upperBuffer.current;
        };
      }
      return { entry, loads };
    }
    case "resize":
      return { entry: { type: "resize", resize: takeResize(meta.resize) }, loads };
    case "project-resize":
      return { entry: { type: "project-resize", projectResize: { ...meta.projectResize } }, loads };
    case "fit": {
      const fit = takeFit(meta.fit);
      const entry: Extract<GnumarusHistoryEntry, { type: "fit" }> = { type: "fit", fit };
      if (meta.floating !== undefined) {
        entry.floating = takeFloating(meta.floating);
      }
      return { entry, loads };
    }
    case "fitBatch":
      return {
        entry: { type: "fitBatch", fits: meta.fits.map((fit) => takeFit(fit)) },
        loads,
      };
    case "reloadBatch":
      return {
        entry: { type: "reloadBatch", reloads: meta.reloads.map((reload) => takeReload(reload)) },
        loads,
      };
    case "text":
      return { entry: { type: "text", text: meta.text }, loads };
    case "panel":
      return {
        entry: {
          type: "panel",
          panel: {
            panelId: meta.panel.panelId,
            before: clonePanelDocument(meta.panel.before),
            after: clonePanelDocument(meta.panel.after),
          },
        },
        loads,
      };
    case "tilemap":
      return { entry: { type: "tilemap", tilemap: meta.tilemap }, loads };
    case "model3d-view":
      return { entry: { type: "model3d-view", view: meta.view }, loads };
    case "region":
      return { entry: { type: "region", region: meta.region }, loads };
    case "assistant":
      return { entry: { type: "assistant", assistant: meta.assistant }, loads };
    case "addLayer":
      return { entry: { type: "addLayer", addLayer: meta.addLayer }, loads };
    case "addFrame":
      return { entry: { type: "addFrame", addFrame: meta.addFrame }, loads };
    case "addContent":
      return { entry: { type: "addContent", addContent: meta.addContent }, loads };
    case "addText":
      return {
        entry: {
          type: "addText",
          addText: {
            ...meta.addText,
            document: { ...meta.addText.document },
          },
        },
        loads,
      };
    case "addPanel":
      return {
        entry: {
          type: "addPanel",
          addPanel: {
            ...meta.addPanel,
            document: clonePanelDocument(meta.addPanel.document),
          },
        },
        loads,
      };
    case "cell-transform":
      return {
        entry: {
          type: "cell-transform",
          transform: {
            contentId: meta.transform.contentId,
            before: { ...meta.transform.before },
            after: { ...meta.transform.after },
          },
        },
        loads,
      };
    case "floating-transform":
      return {
        entry: {
          type: "floating-transform",
          transform: {
            layerId: meta.transform.layerId,
            frame: meta.transform.frame,
            ...(typeof meta.transform.layerName === "string" && meta.transform.layerName.length > 0
              ? { layerName: meta.transform.layerName }
              : {}),
            before: { ...meta.transform.before },
            after: { ...meta.transform.after },
          },
        },
        loads,
      };
  }
}
