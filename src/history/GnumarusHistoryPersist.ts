/**
 * Persisted undo/redo history: the manifest (plain JSON, stored inline in
 * project.json) plus one raw RGBA file per pixel payload under `history/`.
 * Buffers always travel as separate files (never base64 in JSON) and are
 * only read on demand, so opening a project never pays for history bytes
 * until an undo/redo actually needs them.
 */
import type {
  GnumarusAddedContentSnapshot,
  GnumarusAddedFrameSnapshot,
  GnumarusAddedLayerSnapshot,
  GnumarusAssistantRecord,
  GnumarusFitRecord,
  GnumarusHistoryEntry,
  GnumarusImageDiff,
  GnumarusMergeRecord,
  GnumarusModelViewRecord,
  GnumarusRegionRecord,
  GnumarusReloadRecord,
  GnumarusResizeRecord,
  GnumarusTextRecord,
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

export type GnumarusHistoryEntryMeta =
  | { type: "stroke"; layerId: string; diff: GnumarusHistoryDiffMeta }
  | { type: "merge"; merge: GnumarusHistoryMergeMeta }
  | { type: "resize"; resize: GnumarusHistoryResizeMeta }
  | { type: "fit"; fit: GnumarusHistoryFitMeta }
  | { type: "fitBatch"; fits: GnumarusHistoryFitMeta[] }
  | { type: "reloadBatch"; reloads: GnumarusHistoryReloadMeta[] }
  | { type: "text"; text: GnumarusTextRecord }
  | { type: "tilemap"; tilemap: GnumarusTilemapRecord }
  | { type: "model3d-view"; view: GnumarusModelViewRecord }
  | { type: "region"; region: GnumarusRegionRecord }
  | { type: "assistant"; assistant: GnumarusAssistantRecord }
  | { type: "addLayer"; addLayer: GnumarusAddedLayerSnapshot }
  | { type: "addFrame"; addFrame: GnumarusAddedFrameSnapshot }
  | { type: "addContent"; addContent: GnumarusAddedContentSnapshot };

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

function copyBytes(source: Uint8ClampedArray): Uint8Array {
  const out = new Uint8Array(source.byteLength);
  out.set(source);
  return out;
}

function bufferRef(path: string, width: number, height: number): GnumarusHistoryBufferRef {
  return { file: path, width, height, bytes: width * height * 4 };
}

function serializeDiff(
  diff: GnumarusImageDiff,
  files: Map<string, Uint8Array>,
  makePath: (slot: string) => string,
): GnumarusHistoryDiffMeta {
  const beforePath = makePath("before");
  const afterPath = makePath("after");
  files.set(beforePath, copyBytes(diff.before));
  files.set(afterPath, copyBytes(diff.after));
  return {
    x: diff.x,
    y: diff.y,
    w: diff.w,
    h: diff.h,
    before: bufferRef(beforePath, diff.w, diff.h),
    after: bufferRef(afterPath, diff.w, diff.h),
  };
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
    default:
      break;
  }
  return total;
}

function pad4(index: number): string {
  return String(index).padStart(4, "0");
}

/**
 * Serialize one entry: metadata plus raw buffer files collected into
 * `files` (keyed by project-relative path). `stack` is "u" (undo) or "r"
 * (redo) and `index` the position inside that stack, so file names stay
 * deterministic across saves.
 */
export function serializeHistoryEntry(
  entry: GnumarusHistoryEntry,
  stack: "u" | "r",
  index: number,
  files: Map<string, Uint8Array>,
): GnumarusHistoryEntryMeta {
  const makePath = (slot: string): string => `history/${stack}${pad4(index)}-${entry.type}-${slot}.bin`;
  switch (entry.type) {
    case "stroke":
      return { type: "stroke", layerId: entry.layerId, diff: serializeDiff(entry.diff, files, makePath) };
    case "merge": {
      const lowerDiff =
        entry.merge.lowerDiff === null ? null : serializeDiff(entry.merge.lowerDiff, files, (slot) => makePath(`lower-${slot}`));
      const upperPath = makePath("upper");
      files.set(upperPath, copyBytes(entry.merge.upper.buffer));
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
      files.set(beforePath, copyBytes(r.beforeBuffer));
      files.set(afterPath, copyBytes(r.afterBuffer));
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
    case "fit": {
      const f: GnumarusFitRecord = entry.fit;
      const beforePath = makePath("before");
      const afterPath = makePath("after");
      files.set(beforePath, copyBytes(f.beforeBuffer));
      files.set(afterPath, copyBytes(f.afterBuffer));
      return {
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
    }
    case "fitBatch":
      return {
        type: "fitBatch",
        fits: entry.fits.map((f, fitIndex) => {
          const beforePath = makePath(`fit${fitIndex}-before`);
          const afterPath = makePath(`fit${fitIndex}-after`);
          files.set(beforePath, copyBytes(f.beforeBuffer));
          files.set(afterPath, copyBytes(f.afterBuffer));
          const out: GnumarusHistoryFitMeta = {
            textureId: f.textureId,
            beforeWidth: f.beforeWidth,
            beforeHeight: f.beforeHeight,
            beforeBuffer: bufferRef(beforePath, f.beforeWidth, f.beforeHeight),
            afterWidth: f.afterWidth,
            afterHeight: f.afterHeight,
            afterBuffer: bufferRef(afterPath, f.afterWidth, f.afterHeight),
            transforms: f.transforms.map((t) => ({ contentId: t.contentId, before: { ...t.before }, after: { ...t.after } })),
          };
          return out;
        }),
      };
    case "reloadBatch":
      return {
        type: "reloadBatch",
        reloads: entry.reloads.map((reload, reloadIndex) => {
          const beforePath = makePath(`reload${reloadIndex}-before`);
          const afterPath = makePath(`reload${reloadIndex}-after`);
          files.set(beforePath, copyBytes(reload.beforeBuffer));
          files.set(afterPath, copyBytes(reload.afterBuffer));
          const out: GnumarusHistoryReloadMeta = {
            textureId: reload.textureId,
            width: reload.width,
            height: reload.height,
            beforeBuffer: bufferRef(beforePath, reload.width, reload.height),
            afterBuffer: bufferRef(afterPath, reload.width, reload.height),
          };
          return out;
        }),
      };
    case "text":
      return { type: "text", text: entry.text };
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

const KNOWN_ENTRY_TYPES = new Set([
  "stroke",
  "merge",
  "resize",
  "fit",
  "fitBatch",
  "reloadBatch",
  "text",
  "tilemap",
  "model3d-view",
  "region",
  "assistant",
  "addLayer",
  "addFrame",
  "addContent",
]);

function isEntryMeta(value: unknown): value is GnumarusHistoryEntryMeta {
  if (!isRecord(value) || typeof value["type"] !== "string" || !KNOWN_ENTRY_TYPES.has(value["type"])) {
    return false;
  }
  switch (value["type"]) {
    case "stroke":
      return typeof value["layerId"] === "string" && isDiffMeta(value["diff"]);
    case "merge":
      return isMergeMeta(value["merge"]);
    case "resize":
      return isResizeMeta(value["resize"]);
    case "fit":
      return isFitMeta(value["fit"]);
    case "fitBatch":
      return Array.isArray(value["fits"]) && (value["fits"] as unknown[]).every(isFitMeta);
    case "reloadBatch":
      return Array.isArray(value["reloads"]) && (value["reloads"] as unknown[]).every(isReloadMeta);
    case "text":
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
  expectedBytes: number;
  assign: (bytes: Uint8Array) => void;
}

/** Allocate the placeholder: zero-length until the loader fills it in. */
function emptyBuffer(): Uint8ClampedArray {
  return new Uint8ClampedArray(0);
}

function fillBuffer(ref: GnumarusHistoryBufferRef, bytes: Uint8Array): Uint8ClampedArray {
  if (bytes.length !== ref.width * ref.height * 4) {
    throw new Error(`history file ${ref.file} has ${bytes.length} bytes, expected ${ref.width * ref.height * 4}`);
  }
  return new Uint8ClampedArray(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
}

/**
 * Rebuild an entry with empty placeholder buffers plus the list of file
 * loads that materialize it. Each load validates the exact byte length
 * and swaps in the real buffer; a mismatch throws so the entry is
 * dropped instead of corrupting the canvas.
 */
export function materializeHistoryEntry(meta: GnumarusHistoryEntryMeta): {
  entry: GnumarusHistoryEntry;
  loads: GnumarusMaterializedLoad[];
} {
  const loads: GnumarusMaterializedLoad[] = [];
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
    loads.push({
      path: beforeRef.file,
      expectedBytes: beforeRef.width * beforeRef.height * 4,
      assign: (bytes: Uint8Array): void => {
        out.before = fillBuffer(beforeRef, bytes);
      },
    });
    loads.push({
      path: afterRef.file,
      expectedBytes: afterRef.width * afterRef.height * 4,
      assign: (bytes: Uint8Array): void => {
        out.after = fillBuffer(afterRef, bytes);
      },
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
    const beforeRef = metaResize.beforeBuffer;
    const afterRef = metaResize.afterBuffer;
    loads.push({
      path: beforeRef.file,
      expectedBytes: beforeRef.width * beforeRef.height * 4,
      assign: (bytes: Uint8Array): void => {
        out.beforeBuffer = fillBuffer(beforeRef, bytes);
      },
    });
    loads.push({
      path: afterRef.file,
      expectedBytes: afterRef.width * afterRef.height * 4,
      assign: (bytes: Uint8Array): void => {
        out.afterBuffer = fillBuffer(afterRef, bytes);
      },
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
    const beforeRef = metaFit.beforeBuffer;
    const afterRef = metaFit.afterBuffer;
    loads.push({
      path: beforeRef.file,
      expectedBytes: beforeRef.width * beforeRef.height * 4,
      assign: (bytes: Uint8Array): void => {
        out.beforeBuffer = fillBuffer(beforeRef, bytes);
      },
    });
    loads.push({
      path: afterRef.file,
      expectedBytes: afterRef.width * afterRef.height * 4,
      assign: (bytes: Uint8Array): void => {
        out.afterBuffer = fillBuffer(afterRef, bytes);
      },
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
    const beforeRef = metaReload.beforeBuffer;
    const afterRef = metaReload.afterBuffer;
    loads.push({
      path: beforeRef.file,
      expectedBytes: beforeRef.width * beforeRef.height * 4,
      assign: (bytes: Uint8Array): void => {
        out.beforeBuffer = fillBuffer(beforeRef, bytes);
      },
    });
    loads.push({
      path: afterRef.file,
      expectedBytes: afterRef.width * afterRef.height * 4,
      assign: (bytes: Uint8Array): void => {
        out.afterBuffer = fillBuffer(afterRef, bytes);
      },
    });
    return out;
  };
  switch (meta.type) {
    case "stroke":
      return { entry: { type: "stroke", layerId: meta.layerId, diff: takeDiff(meta.diff) }, loads };
    case "merge": {
      const diff = meta.merge.lowerDiff === null ? null : takeDiff(meta.merge.lowerDiff);
      const upperRef = meta.merge.upper.buffer;
      const upperBuffer: { current: Uint8ClampedArray } = { current: emptyBuffer() };
      loads.push({
        path: upperRef.file,
        expectedBytes: upperRef.width * upperRef.height * 4,
        assign: (bytes: Uint8Array): void => {
          upperBuffer.current = fillBuffer(upperRef, bytes);
        },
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
        originalAssign.assign = (bytes: Uint8Array): void => {
          prev(bytes);
          upper.buffer = upperBuffer.current;
        };
      }
      return { entry, loads };
    }
    case "resize":
      return { entry: { type: "resize", resize: takeResize(meta.resize) }, loads };
    case "fit":
      return { entry: { type: "fit", fit: takeFit(meta.fit) }, loads };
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
  }
}
