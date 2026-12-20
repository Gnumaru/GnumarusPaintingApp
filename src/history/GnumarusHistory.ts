import type { GnumarusChannelLock } from "../canvas/GnumarusPixelBuffer";
import type { GnumarusLayerTransform } from "../canvas/GnumarusViewportMath";
import type { GnumarusTextDocument } from "../text/GnumarusText";
import type { GnumarusPanelDocument } from "../canvas/GnumarusPanel";
import type { GnumarusTilePlacement } from "../tilemap/GnumarusTilemap";
import type { GnumarusLayerBlendMode } from "../canvas/GnumarusPixelBuffer";
import type { GnumarusModel3dView } from "../project/GnumarusProjectFormat";

export interface GnumarusImageDiff {
  x: number;
  y: number;
  w: number;
  h: number;
  before: Uint8ClampedArray;
  after: Uint8ClampedArray;
}

/**
 * Compute the bounding-box diff between two same-size buffers.
 * Returns null when nothing changed. Only the changed region is
 * copied, keeping undo history RAM proportional to stroke size.
 */
export function computeImageDiff(
  before: Uint8ClampedArray,
  after: Uint8ClampedArray,
  width: number,
  height: number,
): GnumarusImageDiff | null {
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = (y * width + x) * 4;
      if (
        before[i] !== after[i] ||
        before[i + 1] !== after[i + 1] ||
        before[i + 2] !== after[i + 2] ||
        before[i + 3] !== after[i + 3]
      ) {
        if (x < minX) {
          minX = x;
        }
        if (x > maxX) {
          maxX = x;
        }
        if (y < minY) {
          minY = y;
        }
        if (y > maxY) {
          maxY = y;
        }
      }
    }
  }
  if (maxX < 0) {
    return null;
  }
  const w = maxX - minX + 1;
  const h = maxY - minY + 1;
  const beforeRegion = new Uint8ClampedArray(w * h * 4);
  const afterRegion = new Uint8ClampedArray(w * h * 4);
  for (let row = 0; row < h; row += 1) {
    const src = ((minY + row) * width + minX) * 4;
    beforeRegion.set(before.subarray(src, src + w * 4), row * w * 4);
    afterRegion.set(after.subarray(src, src + w * 4), row * w * 4);
  }
  return { x: minX, y: minY, w, h, before: beforeRegion, after: afterRegion };
}

export function applyImageDiff(
  buffer: Uint8ClampedArray,
  width: number,
  diff: GnumarusImageDiff,
  side: "before" | "after",
): void {
  const data = side === "before" ? diff.before : diff.after;
  for (let row = 0; row < diff.h; row += 1) {
    const dst = ((diff.y + row) * width + diff.x) * 4;
    buffer.set(data.subarray(row * diff.w * 4, (row + 1) * diff.w * 4), dst);
  }
}

export interface GnumarusMergedLayerSnapshot {
  id: string;
  name: string;
  /** Owned texture name, or null when the layer had no layer-id texture. */
  textureName: string | null;
  visible: boolean;
  /** Edit-lock flag (blocks content edits, keeps rendering). */
  locked: boolean;
  opacity: number;
  blend: GnumarusLayerBlendMode;
  width: number;
  height: number;
  transform: GnumarusLayerTransform;
  lockedChannels: GnumarusChannelLock;
  parentId: string | null;
  isMask: boolean;
  stackIndex: number;
  buffer: Uint8ClampedArray;
  /** Cells of the removed layer, so undo can re-associate its contents. */
  cells: Array<{ frame: number; content: string }>;
  /** Contents that referenced the removed texture and were detached by the merge. */
  detachedContents: string[];
}

export interface GnumarusMergeRecord {
  lowerLayerId: string;
  lowerDiff: GnumarusImageDiff | null;
  upper: GnumarusMergedLayerSnapshot;
  /** False when the merged layer was kept and only one cell was dissociated. */
  removedLayer: boolean;
  /** Present when removedLayer is false: the cell dissociated by the merge. */
  dissociatedCell: { layer: string; frame: number; content: string } | null;
  /** Lower cell associated by the merge (relink when the lower cell had no texture). */
  associatedCell: { layer: string; frame: number; content: string } | null;
  /** Lower content texture swap (relink when the lower content had no texture). */
  textureLink: { contentId: string; before: string | null; after: string | null } | null;
}

export interface GnumarusResizeRecord {
  layerId: string;
  /** Content texture resized (layer ids double as texture ids in legacy projects). */
  textureId: string;
  beforeWidth: number;
  beforeHeight: number;
  beforeBuffer: Uint8ClampedArray;
  afterWidth: number;
  afterHeight: number;
  afterBuffer: Uint8ClampedArray;
}

/** Project canvas resize (no pixel payload; textures keep their project position). */
export interface GnumarusProjectResizeRecord {
  beforeWidth: number;
  beforeHeight: number;
  afterWidth: number;
  afterHeight: number;
}

export interface GnumarusFitTransformRecord {
  contentId: string;
  before: GnumarusLayerTransform;
  after: GnumarusLayerTransform;
}

export interface GnumarusFitRecord {
  textureId: string;
  beforeWidth: number;
  beforeHeight: number;
  beforeBuffer: Uint8ClampedArray;
  afterWidth: number;
  afterHeight: number;
  afterBuffer: Uint8ClampedArray;
  transforms: GnumarusFitTransformRecord[];
}

export interface GnumarusReloadRecord {
  textureId: string;
  width: number;
  height: number;
  beforeBuffer: Uint8ClampedArray;
  afterBuffer: Uint8ClampedArray;
}

export interface GnumarusTextRecord {
  textId: string;
  before: GnumarusTextDocument;
  after: GnumarusTextDocument;
}

/** Comic panel edit (whole-document snapshot; holes are plain point lists). */
export interface GnumarusPanelRecord {
  panelId: string;
  before: GnumarusPanelDocument;
  after: GnumarusPanelDocument;
}

/** Comic panel creation (panel + optional cell content link), mirroring text creation. */
export interface GnumarusAddedPanelSnapshot {
  panelId: string;
  panelName: string;
  document: GnumarusPanelDocument;
  contentId: string | null;
  contentName: string | null;
  createdContent: boolean;
  layerId: string;
  frame: number;
}

export interface GnumarusTilemapRecord {
  tilemapId: string;
  before: GnumarusTilePlacement[];
  after: GnumarusTilePlacement[];
}

/** One tile touched by an atlas brush stroke (bbox diff in tile pixels). */
export interface GnumarusAtlasTileDiff {
  tx: number;
  ty: number;
  textureId: string;
  diff: GnumarusImageDiff;
}

/** Atlas brush stroke: per-tile diffs plus created/removed tiles for undo. */
export interface GnumarusAtlasStrokeRecord {
  atlasId: string;
  layerName?: string;
  /** Selection cut (hole punch), not a paint stroke. */
  cutSelection?: true;
  /** Delete inside a pending selection (clears masked pixels only). */
  eraseSelection?: true;
  diffs: GnumarusAtlasTileDiff[];
  added: Array<{ tx: number; ty: number; textureId: string }>;
  removed: Array<{ tx: number; ty: number; textureId: string }>;
  /** Commit snapshot (in-place merge): undo resurrects the floating selection. */
  floating?: GnumarusFloatingSnapshot;
}

export interface GnumarusModelViewRecord {
  modelId: string;
  before: GnumarusModel3dView;
  after: GnumarusModel3dView;
}

/** Named frame region snapshot (null = absent) for region undo/redo. */
export interface GnumarusRegionSnapshot {
  id: string;
  name: string;
  frame: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

/** One region change; before/after share the region id (null = absent). */
export interface GnumarusRegionChange {
  id: string;
  before: GnumarusRegionSnapshot | null;
  after: GnumarusRegionSnapshot | null;
}

export interface GnumarusRegionRecord {
  regions: GnumarusRegionChange[];
}

/** Assistant snapshot for assistant undo/redo (plain data, no functions). */
export interface GnumarusAssistantSnapshot {
  id: string;
  name: string;
  type: string;
  visible: boolean;
  locked: boolean;
  snapping: boolean;
  solo: boolean;
  handles: Array<{ x: number; y: number }>;
  options: Record<string, number>;
}

/** One assistant list change as full before/after snapshots (lists stay tiny). */
export interface GnumarusAssistantRecord {
  before: GnumarusAssistantSnapshot[];
  after: GnumarusAssistantSnapshot[];
}

/** Snapshot of a freshly created (hence empty) layer for addLayer undo/redo. */
export interface GnumarusAddedLayerSnapshot {
  id: string;
  name: string;
  visible: boolean;
  /** Edit-lock flag (blocks content edits, keeps rendering). */
  locked: boolean;
  opacity: number;
  blend: GnumarusLayerBlendMode;
  width: number;
  height: number;
  lockedChannels: GnumarusChannelLock;
  parentId: string | null;
  isMask: boolean;
  /** Stack position at creation (clamped again on redo). */
  stackIndex: number;
  /** Active layer before creation (restored on undo when still present). */
  prevActiveLayerId: string | null;
}

/** Snapshot of a freshly inserted frame for addFrame undo/redo. */
export interface GnumarusAddedFrameSnapshot {
  /** Frame index right after insertion. */
  frame: number;
  name: string;
  /** Frame count right after insertion (guards against untracked deletes). */
  frameCount: number;
  /** Current frame before insertion (restored on undo when still valid). */
  prevFrame: number;
}

/** Snapshot of a freshly materialized cell content (plus its texture, if the cell needed one). */
export interface GnumarusAddedContentSnapshot {
  contentId: string;
  contentName: string;
  /** Texture created alongside, or null when the content stayed textureless. */
  textureId: string | null;
  textureName: string | null;
  textureWidth: number;
  textureHeight: number;
  layerId: string;
  frame: number;
  /** True when the content itself was created (false = reused textureless content). */
  createdContent: boolean;
}

/**
 * Snapshot of a freshly created rich-text entry (plus its cell content,
 * when the text tool materialized one). Undo removes the linkage and any
 * now-unreferenced content/entry; redo recreates both with the same ids.
 */
export interface GnumarusAddedTextSnapshot {
  textId: string;
  textName: string;
  document: GnumarusTextDocument;
  /** Content created alongside, or null when an existing content was reused. */
  contentId: string | null;
  contentName: string | null;
  /** True when the content itself was created (false = reused existing content). */
  createdContent: boolean;
  layerId: string;
  frame: number;
}

/** One non-destructive cell transform change (2D tool and 3D rotation tool share it). */
export interface GnumarusCellTransformRecord {
  contentId: string;
  before: GnumarusLayerTransform;
  after: GnumarusLayerTransform;
}

/** Floating selection placement (the transformable part of GnumarusFloatingSelection). */
export interface GnumarusFloatingPlacement {
  cx: number;
  cy: number;
  rotation: number;
  scaleX: number;
  scaleY: number;
  skewX: number;
  skewY: number;
  rotationX: number;
  rotationY: number;
  flipX: boolean;
  flipY: boolean;
}

/** One destructive selection transform change (2D tool and 3D rotation tool share it). */
export interface GnumarusFloatingTransformRecord {
  layerId: string;
  frame: number;
  /** Home layer name at push time (labels keep naming it after merges/deletes). */
  layerName?: string;
  before: GnumarusFloatingPlacement;
  after: GnumarusFloatingPlacement;
}

/**
 * One masked pixel erase inside an already-materialized floating selection
 * (Delete while floating): diff in floating-buffer local pixels, so undo
 * restores the floating content without touching the home texture.
 */
export interface GnumarusFloatingEraseRecord {
  layerId: string;
  frame: number;
  layerName?: string;
  width: number;
  height: number;
  diff: GnumarusImageDiff;
}

/**
 * Floating pixel state saved on a commit entry (grow-fit or in-place
 * stroke) so undoing the commit resurrects the selection instead of
 * leaving the cut hole behind. Buffers are owned copies; the live
 * floating selection gets its own copies on restore.
 */
export interface GnumarusFloatingSnapshot {
  layerId: string;
  frame: number;
  textureId: string;
  /** Undo depth of the cut entry (floating deactivates below it). */
  cutDepth: number;
  /** Home layer name at commit time (labels survive renames/deletes). */
  layerName?: string;
  /** Placement at commit time (pre-grow coordinates). */
  placement: GnumarusFloatingPlacement;
  /** As-cut placement (reset target after resurrection). */
  initial: GnumarusFloatingPlacement;
  width: number;
  height: number;
  buffer: Uint8ClampedArray;
  mask: Uint8Array;
}

/** Exact equality for cell transforms (all fields compared verbatim). */
export function cellTransformsEqual(a: GnumarusLayerTransform, b: GnumarusLayerTransform): boolean {
  return (
    a.x === b.x &&
    a.y === b.y &&
    a.rotation === b.rotation &&
    a.flipX === b.flipX &&
    a.flipY === b.flipY &&
    a.scaleX === b.scaleX &&
    a.scaleY === b.scaleY &&
    a.skewX === b.skewX &&
    a.skewY === b.skewY &&
    a.rotationX === b.rotationX &&
    a.rotationY === b.rotationY
  );
}

/** One changed aspect of a cell transform, in fixed display order. */
export type GnumarusCellTransformKind =
  | "move"
  | "rotation"
  | "flipX"
  | "flipY"
  | "scale"
  | "skewX"
  | "skewY"
  | "rotationX"
  | "rotationY";

/**
 * Which aspects changed between two cell transforms (fixed order: move,
 * rotation, flip x/y, scale, skew x/y, rotation x/y). Empty when identical.
 */
export function cellTransformKinds(
  before: GnumarusLayerTransform,
  after: GnumarusLayerTransform,
): GnumarusCellTransformKind[] {
  const kinds: GnumarusCellTransformKind[] = [];
  if (before.x !== after.x || before.y !== after.y) {
    kinds.push("move");
  }
  if (before.rotation !== after.rotation) {
    kinds.push("rotation");
  }
  if (before.flipX !== after.flipX) {
    kinds.push("flipX");
  }
  if (before.flipY !== after.flipY) {
    kinds.push("flipY");
  }
  if (before.scaleX !== after.scaleX || before.scaleY !== after.scaleY) {
    kinds.push("scale");
  }
  if (before.skewX !== after.skewX) {
    kinds.push("skewX");
  }
  if (before.skewY !== after.skewY) {
    kinds.push("skewY");
  }
  if (before.rotationX !== after.rotationX) {
    kinds.push("rotationX");
  }
  if (before.rotationY !== after.rotationY) {
    kinds.push("rotationY");
  }
  return kinds;
}

/**
 * Which aspects changed between two floating placements (same fixed order
 * as cell transforms). Empty when identical.
 */
export function floatingTransformKinds(
  before: GnumarusFloatingPlacement,
  after: GnumarusFloatingPlacement,
): GnumarusCellTransformKind[] {
  return cellTransformKinds(
    {
      x: before.cx,
      y: before.cy,
      rotation: before.rotation,
      flipX: before.flipX,
      flipY: before.flipY,
      scaleX: before.scaleX,
      scaleY: before.scaleY,
      skewX: before.skewX,
      skewY: before.skewY,
      rotationX: before.rotationX,
      rotationY: before.rotationY,
    },
    {
      x: after.cx,
      y: after.cy,
      rotation: after.rotation,
      flipX: after.flipX,
      flipY: after.flipY,
      scaleX: after.scaleX,
      scaleY: after.scaleY,
      skewX: after.skewX,
      skewY: after.skewY,
      rotationX: after.rotationX,
      rotationY: after.rotationY,
    },
  );
}

/** Equality for floating placements (all fields compared verbatim). */
export function floatingPlacementsEqual(a: GnumarusFloatingPlacement, b: GnumarusFloatingPlacement): boolean {
  return (
    a.cx === b.cx &&
    a.cy === b.cy &&
    a.rotation === b.rotation &&
    a.flipX === b.flipX &&
    a.flipY === b.flipY &&
    a.scaleX === b.scaleX &&
    a.scaleY === b.scaleY &&
    a.skewX === b.skewX &&
    a.skewY === b.skewY &&
    a.rotationX === b.rotationX &&
    a.rotationY === b.rotationY
  );
}

/**
 * Name lookups for history labels (null when the target is gone). The
 * shell wires these to the engine; unit tests use fakes. All lookups are
 * best-effort: a null answer falls back to the generic label.
 */
export interface GnumarusHistoryNameLookup {
  /** Layer using a texture (stroke, fit). */
  layerNameForTexture: (textureId: string) => string | null;
  /** Layer by id (merge lower, resize). */
  layerName: (layerId: string) => string | null;
  /** Layer whose cell (preferably the current frame) uses a content. */
  contentLayerName: (contentId: string) => string | null;
  /** Content by id (fallback when its layer is gone). */
  contentName: (contentId: string) => string | null;
  textName: (textId: string) => string | null;
  panelName: (panelId: string) => string | null;
  tilemapName: (tilemapId: string) => string | null;
  modelName: (modelId: string) => string | null;
  /** Translated single kind name (e.g. "move", "rotation x"). */
  cellTransformKindName: (kind: GnumarusCellTransformKind) => string;
}

/** i18n key plus params for one history entry (the shell just calls `tr`). */
export interface GnumarusHistoryLabel {
  key: string;
  params: Record<string, string | number>;
}

function joinedNames(names: string[]): string {
  return names.join(", ");
}

/** Names of assistants that changed between two snapshots (by id). */
function changedAssistantNames(record: GnumarusAssistantRecord): string[] {
  const before = new Map(record.before.map((snapshot) => [snapshot.id, JSON.stringify(snapshot)] as const));
  const after = new Map(record.after.map((snapshot) => [snapshot.id, JSON.stringify(snapshot)] as const));
  const ids = new Set([...before.keys(), ...after.keys()]);
  const names: string[] = [];
  for (const id of ids) {
    if (before.get(id) !== after.get(id)) {
      const snapshot = record.after.find((entry) => entry.id === id) ?? record.before.find((entry) => entry.id === id);
      if (snapshot !== undefined) {
        names.push(snapshot.name);
      }
    }
  }
  return names;
}

/**
 * Pure label for one history entry: an i18n key plus interpolation params,
 * with the altered target named when it can still be resolved. Entries
 * whose target is gone fall back to the generic label.
 */
export function historyEntryLabelDetail(
  entry: GnumarusHistoryEntry,
  lookup: GnumarusHistoryNameLookup,
): GnumarusHistoryLabel {
  switch (entry.type) {
    case "stroke": {
      const stored = typeof entry.layerName === "string" && entry.layerName.length > 0 ? entry.layerName : null;
      const name = stored ?? lookup.layerNameForTexture(entry.layerId);
      if (entry.floating !== undefined) {
        const commitName = (typeof entry.floating.layerName === "string" && entry.floating.layerName.length > 0
          ? entry.floating.layerName
          : null) ?? name;
        return commitName === null
          ? { key: "history.commitTransform", params: {} }
          : { key: "history.commitTransformTarget", params: { name: commitName } };
      }
      if (entry.cutSelection === true) {
        return name === null
          ? { key: "history.cutSelection", params: {} }
          : { key: "history.cutSelectionTarget", params: { name } };
      }
      if (entry.eraseSelection === true) {
        return name === null
          ? { key: "history.eraseSelection", params: {} }
          : { key: "history.eraseSelectionTarget", params: { name } };
      }
      return name === null
        ? { key: "history.stroke", params: {} }
        : { key: "history.strokeTarget", params: { name } };
    }
    case "merge": {
      const lower = lookup.layerNameForTexture(entry.merge.lowerLayerId) ?? lookup.layerName(entry.merge.lowerLayerId);
      if (lower === null) {
        return { key: "history.merge", params: {} };
      }
      return { key: "history.mergeTarget", params: { upper: entry.merge.upper.name, lower } };
    }
    case "resize": {
      const name = lookup.layerName(entry.resize.layerId);
      return name === null
        ? { key: "history.resize", params: {} }
        : { key: "history.resizeTarget", params: { name } };
    }
    case "project-resize": {
      return {
        key: "history.projectResize",
        params: { width: entry.projectResize.afterWidth, height: entry.projectResize.afterHeight },
      };
    }
    case "fit": {
      if (entry.floating !== undefined) {
        const stored = typeof entry.floating.layerName === "string" && entry.floating.layerName.length > 0
          ? entry.floating.layerName
          : null;
        const name = stored ?? lookup.layerNameForTexture(entry.fit.textureId);
        return name === null
          ? { key: "history.commitTransform", params: {} }
          : { key: "history.commitTransformTarget", params: { name } };
      }
      const name = lookup.layerNameForTexture(entry.fit.textureId);
      return name === null
        ? { key: "history.fit", params: {} }
        : { key: "history.fitTarget", params: { name } };
    }
    case "fitBatch": {
      const names: string[] = [];
      for (const fit of entry.fits) {
        const name = lookup.layerNameForTexture(fit.textureId);
        if (name === null) {
          return { key: "history.fitBatch", params: { count: entry.fits.length } };
        }
        if (!names.includes(name)) {
          names.push(name);
        }
      }
      if (names.length === 0 || names.length > 3) {
        return { key: "history.fitBatch", params: { count: entry.fits.length } };
      }
      return { key: "history.fitBatchTarget", params: { names: joinedNames(names) } };
    }
    case "reloadBatch": {
      const names: string[] = [];
      for (const reload of entry.reloads) {
        const name = lookup.layerNameForTexture(reload.textureId);
        if (name === null) {
          return { key: "history.reloadBatch", params: {} };
        }
        if (!names.includes(name)) {
          names.push(name);
        }
      }
      if (names.length === 0 || names.length > 3) {
        return { key: "history.reloadBatch", params: {} };
      }
      return { key: "history.reloadBatchTarget", params: { names: joinedNames(names) } };
    }
    case "text": {
      const name = lookup.textName(entry.text.textId);
      return name === null
        ? { key: "history.text", params: {} }
        : { key: "history.textTarget", params: { name } };
    }
    case "tilemap": {
      const name = lookup.tilemapName(entry.tilemap.tilemapId);
      return name === null
        ? { key: "history.tilemap", params: {} }
        : { key: "history.tilemapTarget", params: { name } };
    }
    case "atlas-stroke": {
      const name =
        typeof entry.atlasStroke.layerName === "string" && entry.atlasStroke.layerName.length > 0
          ? entry.atlasStroke.layerName
          : null;
      if (entry.atlasStroke.floating !== undefined) {
        const commitName = (typeof entry.atlasStroke.floating.layerName === "string" && entry.atlasStroke.floating.layerName.length > 0
          ? entry.atlasStroke.floating.layerName
          : null) ?? name;
        return commitName === null
          ? { key: "history.commitTransform", params: {} }
          : { key: "history.commitTransformTarget", params: { name: commitName } };
      }
      if (entry.atlasStroke.cutSelection === true) {
        return name === null
          ? { key: "history.cutSelection", params: {} }
          : { key: "history.cutSelectionTarget", params: { name } };
      }
      if (entry.atlasStroke.eraseSelection === true) {
        return name === null
          ? { key: "history.eraseSelection", params: {} }
          : { key: "history.eraseSelectionTarget", params: { name } };
      }
      return name === null
        ? { key: "history.stroke", params: {} }
        : { key: "history.strokeTarget", params: { name } };
    }
    case "panel": {
      const name = lookup.panelName(entry.panel.panelId);
      return name === null
        ? { key: "history.panel", params: {} }
        : { key: "history.panelTarget", params: { name } };
    }
    case "model3d-view": {
      const name = lookup.modelName(entry.view.modelId);
      return name === null
        ? { key: "history.modelView", params: {} }
        : { key: "history.modelViewTarget", params: { name } };
    }
    case "region": {
      const names: string[] = [];
      for (const change of entry.region.regions) {
        const name = change.after?.name ?? change.before?.name ?? null;
        if (name === null || name.length === 0) {
          return { key: "history.region", params: {} };
        }
        if (!names.includes(name)) {
          names.push(name);
        }
      }
      if (names.length === 0) {
        return { key: "history.region", params: {} };
      }
      return { key: "history.regionTarget", params: { names: joinedNames(names) } };
    }
    case "assistant": {
      const names = changedAssistantNames(entry.assistant);
      if (names.length === 0) {
        return { key: "history.assistant", params: {} };
      }
      return { key: "history.assistantTarget", params: { names: joinedNames(names) } };
    }
    case "addLayer":
      return { key: "history.addLayer", params: { name: entry.addLayer.name } };
    case "addFrame":
      return { key: "history.addFrame", params: { name: entry.addFrame.name } };
    case "addContent": {
      const name = entry.addContent.contentName;
      return typeof name === "string" && name.length > 0
        ? { key: "history.addContentTarget", params: { name } }
        : { key: "history.addContent", params: {} };
    }
    case "addText": {
      const name = entry.addText.textName;
      return typeof name === "string" && name.length > 0
        ? { key: "history.addTextTarget", params: { name } }
        : { key: "history.addText", params: {} };
    }
    case "addPanel": {
      const name = entry.addPanel.panelName;
      return typeof name === "string" && name.length > 0
        ? { key: "history.addPanelTarget", params: { name } }
        : { key: "history.addPanel", params: {} };
    }
    case "cell-transform": {
      const kinds = cellTransformKinds(entry.transform.before, entry.transform.after).map((kind) =>
        lookup.cellTransformKindName(kind),
      );
      const name =
        lookup.contentLayerName(entry.transform.contentId) ?? lookup.contentName(entry.transform.contentId);
      if (name !== null && kinds.length > 0) {
        return { key: "history.cellTransformTarget", params: { name, kinds: joinedNames(kinds) } };
      }
      if (kinds.length > 0) {
        return { key: "history.cellTransformKinds", params: { kinds: joinedNames(kinds) } };
      }
      if (name !== null) {
        return { key: "history.cellTransformOn", params: { name } };
      }
      return { key: "history.cellTransform", params: {} };
    }
    case "floating-transform": {
      const kinds = floatingTransformKinds(entry.transform.before, entry.transform.after).map((kind) =>
        lookup.cellTransformKindName(kind),
      );
      const stored = typeof entry.transform.layerName === "string" && entry.transform.layerName.length > 0
        ? entry.transform.layerName
        : null;
      const name = stored ?? lookup.layerName(entry.transform.layerId);
      if (name !== null && kinds.length > 0) {
        return { key: "history.floatingTransformTarget", params: { name, kinds: joinedNames(kinds) } };
      }
      if (kinds.length > 0) {
        return { key: "history.floatingTransformKinds", params: { kinds: joinedNames(kinds) } };
      }
      if (name !== null) {
        return { key: "history.floatingTransformOn", params: { name } };
      }
      return { key: "history.floatingTransform", params: {} };
    }
    case "floating-erase": {
      const stored = typeof entry.floatingErase.layerName === "string" && entry.floatingErase.layerName.length > 0
        ? entry.floatingErase.layerName
        : null;
      const name = stored ?? lookup.layerName(entry.floatingErase.layerId);
      return name === null
        ? { key: "history.eraseSelection", params: {} }
        : { key: "history.eraseSelectionTarget", params: { name } };
    }
  }
}

export type GnumarusHistoryEntry =
  | {
      type: "stroke";
      layerId: string;
      layerName?: string;
      /** Selection cut (hole punch), not a paint stroke. */
      cutSelection?: true;
      /** Delete inside a pending selection (clears masked pixels only). */
      eraseSelection?: true;
      /** Commit snapshot (in-place merge): undo resurrects the floating selection. */
      floating?: GnumarusFloatingSnapshot;
      diff: GnumarusImageDiff;
    }
  | { type: "merge"; merge: GnumarusMergeRecord }
  | { type: "resize"; resize: GnumarusResizeRecord }
  | { type: "project-resize"; projectResize: GnumarusProjectResizeRecord }
  | { type: "fit"; fit: GnumarusFitRecord; floating?: GnumarusFloatingSnapshot }
  | { type: "fitBatch"; fits: GnumarusFitRecord[] }
  | { type: "reloadBatch"; reloads: GnumarusReloadRecord[] }
  | { type: "text"; text: GnumarusTextRecord }
  | { type: "panel"; panel: GnumarusPanelRecord }
  | { type: "tilemap"; tilemap: GnumarusTilemapRecord }
  | { type: "atlas-stroke"; atlasStroke: GnumarusAtlasStrokeRecord }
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
  | { type: "floating-erase"; floatingErase: GnumarusFloatingEraseRecord };

export interface GnumarusHistoryLayer {
  buffer: Uint8ClampedArray;
  width: number;
}

export class GnumarusHistory {
  private readonly undoStack: GnumarusHistoryEntry[] = [];
  private readonly redoStack: GnumarusHistoryEntry[] = [];
  private readonly maxEntries: number;

  constructor(maxEntries = 100) {
    this.maxEntries = Math.max(1, Math.floor(maxEntries));
  }

  push(entry: GnumarusHistoryEntry): number {
    this.undoStack.push(entry);
    let evicted = 0;
    while (this.undoStack.length > this.maxEntries) {
      this.undoStack.shift();
      evicted += 1;
    }
    if (evicted > 0) {
      // Keep commit snapshots coherent with the trimmed stacks (mirrors
      // the live floating cutDepth shift the engine applies on eviction).
      const shift = (candidate: GnumarusHistoryEntry): void => {
        if (candidate.type === "stroke" && candidate.floating !== undefined) {
          candidate.floating.cutDepth = Math.max(0, candidate.floating.cutDepth - evicted);
        } else if (candidate.type === "fit" && candidate.floating !== undefined) {
          candidate.floating.cutDepth = Math.max(0, candidate.floating.cutDepth - evicted);
        }
      };
      for (const candidate of this.undoStack) {
        shift(candidate);
      }
      for (const candidate of this.redoStack) {
        shift(candidate);
      }
    }
    this.redoStack.length = 0;
    return evicted;
  }

  /** Replace both stacks (project load); trims to the runtime cap. */
  replaceStacks(undo: GnumarusHistoryEntry[], redo: GnumarusHistoryEntry[]): void {
    this.undoStack.length = 0;
    this.redoStack.length = 0;
    const undoKept = undo.slice(Math.max(0, undo.length - this.maxEntries));
    const redoKept = redo.slice(Math.max(0, redo.length - this.maxEntries));
    const shiftKept = (kept: GnumarusHistoryEntry[], removed: number): void => {
      if (removed <= 0) {
        return;
      }
      for (const candidate of kept) {
        if (candidate.type === "stroke" && candidate.floating !== undefined) {
          candidate.floating.cutDepth = Math.max(0, candidate.floating.cutDepth - removed);
        } else if (candidate.type === "fit" && candidate.floating !== undefined) {
          candidate.floating.cutDepth = Math.max(0, candidate.floating.cutDepth - removed);
        }
      }
    };
    shiftKept(undoKept, undo.length - undoKept.length);
    shiftKept(redoKept, redo.length - redoKept.length);
    this.undoStack.push(...undoKept);
    this.redoStack.push(...redoKept);
  }

  /**
   * Push a non-destructive cell transform (one entry per call; callers
   * coalesce drags into a single session entry themselves). Returns null
   * when nothing changed (no push, redo kept); otherwise the evicted count.
   */
  pushCellTransform(
    contentId: string,
    before: GnumarusLayerTransform,
    after: GnumarusLayerTransform,
  ): number | null {
    if (cellTransformsEqual(before, after)) {
      return null;
    }
    return this.push({ type: "cell-transform", transform: { contentId, before: { ...before }, after: { ...after } } });
  }

  /**
   * Push a destructive selection transform (one entry per call; callers
   * coalesce drags into a single session entry themselves). Returns null
   * when nothing changed (no push, redo kept); otherwise the evicted count.
   */
  pushFloatingTransform(
    layerId: string,
    frame: number,
    before: GnumarusFloatingPlacement,
    after: GnumarusFloatingPlacement,
    layerName?: string,
  ): number | null {
    if (floatingPlacementsEqual(before, after)) {
      return null;
    }
    return this.push({
      type: "floating-transform",
      transform: {
        layerId,
        frame,
        ...(typeof layerName === "string" && layerName.length > 0 ? { layerName } : {}),
        before: { ...before },
        after: { ...after },
      },
    });
  }

  /** Number of undoable entries (lets owners track entry lifecycles). */
  undoDepth(): number {
    return this.undoStack.length;
  }

  /** Number of redoable entries. */
  redoDepth(): number {
    return this.redoStack.length;
  }

  /** Undo entries oldest-first (read-only snapshot for the history panel). */
  undoEntries(): GnumarusHistoryEntry[] {
    return [...this.undoStack];
  }

  /** Redo entries in stack order (the next redo is the last element). */
  redoEntries(): GnumarusHistoryEntry[] {
    return [...this.redoStack];
  }

  canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  canRedo(): boolean {
    return this.redoStack.length > 0;
  }

  async undo(
    findLayer: (layerId: string) => GnumarusHistoryLayer | null,
    restoreLayer: (snapshot: GnumarusMergedLayerSnapshot) => void,
    applyResize?: (layerId: string, width: number, height: number, buffer: Uint8ClampedArray) => boolean,
    applyFit?: (
      textureId: string,
      width: number,
      height: number,
      buffer: Uint8ClampedArray,
      transforms: Array<{ contentId: string; transform: GnumarusLayerTransform }>,
    ) => boolean,
    associateCell?: (layerId: string, frame: number, contentId: string) => boolean,
    dissociateCell?: (layerId: string, frame: number) => boolean,
    setContentTexture?: (contentId: string, textureId: string | null) => boolean,
    applyText?: (textId: string, document: GnumarusTextDocument) => boolean,
    applyTilemap?: (tilemapId: string, tiles: GnumarusTilePlacement[]) => boolean,
    applyModelView?: (modelId: string, view: GnumarusModel3dView) => boolean,
    applyRegion?: (snapshots: Array<{ id: string; snapshot: GnumarusRegionSnapshot | null }>) => boolean,
    applyAssistants?: (assistants: GnumarusAssistantSnapshot[]) => boolean,
    applyAddedLayer?: (snapshot: GnumarusAddedLayerSnapshot, remove: boolean) => boolean,
    applyAddedFrame?: (snapshot: GnumarusAddedFrameSnapshot, remove: boolean) => boolean,
    applyAddedContent?: (snapshot: GnumarusAddedContentSnapshot, remove: boolean) => boolean,
    ensureLoaded?: (entry: GnumarusHistoryEntry) => Promise<boolean>,
    applyCellTransform?: (contentId: string, transform: GnumarusLayerTransform) => boolean,
    applyFloatingTransform?: (layerId: string, frame: number, transform: GnumarusFloatingPlacement) => boolean,
    restoreFloating?: (snapshot: GnumarusFloatingSnapshot) => boolean,
    applyAddedText?: (snapshot: GnumarusAddedTextSnapshot, remove: boolean) => boolean,
    applyProjectResize?: (width: number, height: number) => boolean,
    applyAddedPanel?: (snapshot: GnumarusAddedPanelSnapshot, remove: boolean) => boolean,
    applyPanel?: (panelId: string, document: GnumarusPanelDocument) => boolean,
    applyAtlasStroke?: (record: GnumarusAtlasStrokeRecord, side: "before" | "after") => boolean,
    applyFloatingErase?: (record: GnumarusFloatingEraseRecord, side: "before" | "after") => boolean,
  ): Promise<boolean> {
    let preserved = false;
    for (;;) {
      const entry = this.undoStack.pop();
      if (entry !== undefined && ensureLoaded !== undefined && !(await ensureLoaded(entry))) {
        continue;
      }
      if (entry === undefined) {
        return preserved;
      }
      if (entry.type === "stroke") {
        const layer = findLayer(entry.layerId);
        if (layer === null) {
          continue;
        }
        applyImageDiff(layer.buffer, layer.width, entry.diff, "before");
        if (entry.floating !== undefined && restoreFloating !== undefined) {
          restoreFloating(entry.floating);
        }
        this.redoStack.push(entry);
        return true;
      }
      if (entry.type === "resize") {
        if (applyResize === undefined) {
          continue;
        }
        const ok = applyResize(
          entry.resize.textureId,
          entry.resize.beforeWidth,
          entry.resize.beforeHeight,
          entry.resize.beforeBuffer,
        );
        if (!ok) {
          continue;
        }
        this.redoStack.push(entry);
        return true;
      }
      if (entry.type === "project-resize") {
        if (
          applyProjectResize === undefined ||
          !applyProjectResize(entry.projectResize.beforeWidth, entry.projectResize.beforeHeight)
        ) {
          continue;
        }
        this.redoStack.push(entry);
        return true;
      }
      if (entry.type === "fit") {
        if (applyFit === undefined) {
          continue;
        }
        const ok = applyFit(
          entry.fit.textureId,
          entry.fit.beforeWidth,
          entry.fit.beforeHeight,
          entry.fit.beforeBuffer,
          entry.fit.transforms.map((record) => ({ contentId: record.contentId, transform: { ...record.before } })),
        );
        if (!ok) {
          continue;
        }
        if (entry.floating !== undefined && restoreFloating !== undefined) {
          restoreFloating(entry.floating);
        }
        this.redoStack.push(entry);
        return true;
      }
      if (entry.type === "fitBatch") {
        if (applyFit === undefined) {
          continue;
        }
        let applied = false;
        for (let i = entry.fits.length - 1; i >= 0; i -= 1) {
          const fit = entry.fits[i];
          if (fit === undefined) {
            continue;
          }
          const ok = applyFit(
            fit.textureId,
            fit.beforeWidth,
            fit.beforeHeight,
            fit.beforeBuffer,
            fit.transforms.map((record) => ({ contentId: record.contentId, transform: { ...record.before } })),
          );
          if (ok) {
            applied = true;
          }
        }
        if (!applied) {
          continue;
        }
        this.redoStack.push(entry);
        return true;
      }
      if (entry.type === "reloadBatch") {
        if (applyFit === undefined) {
          continue;
        }
        let applied = false;
        for (let i = entry.reloads.length - 1; i >= 0; i -= 1) {
          const reload = entry.reloads[i];
          if (reload === undefined) {
            continue;
          }
          if (applyFit(reload.textureId, reload.width, reload.height, reload.beforeBuffer, [])) {
            applied = true;
          }
        }
        if (!applied) {
          continue;
        }
        this.redoStack.push(entry);
        return true;
      }
      if (entry.type === "text") {
        if (applyText === undefined || !applyText(entry.text.textId, entry.text.before)) {
          continue;
        }
        this.redoStack.push(entry);
        return true;
      }
      if (entry.type === "panel") {
        if (applyPanel === undefined || !applyPanel(entry.panel.panelId, entry.panel.before)) {
          continue;
        }
        this.redoStack.push(entry);
        return true;
      }
      if (entry.type === "tilemap") {
        if (applyTilemap === undefined || !applyTilemap(entry.tilemap.tilemapId, entry.tilemap.before)) {
          continue;
        }
        this.redoStack.push(entry);
        return true;
      }
      if (entry.type === "atlas-stroke") {
        if (applyAtlasStroke === undefined || !applyAtlasStroke(entry.atlasStroke, "before")) {
          continue;
        }
        this.redoStack.push(entry);
        return true;
      }
      if (entry.type === "model3d-view") {
        if (applyModelView === undefined || !applyModelView(entry.view.modelId, entry.view.before)) {
          continue;
        }
        this.redoStack.push(entry);
        return true;
      }
      if (entry.type === "region") {
        if (
          applyRegion === undefined ||
          !applyRegion(
            entry.region.regions.map((change) => ({
              id: change.id,
              snapshot: change.before === null ? null : { ...change.before },
            })),
          )
        ) {
          continue;
        }
        this.redoStack.push(entry);
        return true;
      }
      if (entry.type === "assistant") {
        if (
          applyAssistants === undefined ||
          !applyAssistants(entry.assistant.before.map((snapshot) => ({ ...snapshot })))
        ) {
          continue;
        }
        this.redoStack.push(entry);
        return true;
      }
      if (entry.type === "addLayer") {
        if (applyAddedLayer === undefined || !applyAddedLayer(entry.addLayer, true)) {
          continue;
        }
        this.redoStack.push(entry);
        return true;
      }
      if (entry.type === "addFrame") {
        if (applyAddedFrame === undefined || !applyAddedFrame(entry.addFrame, true)) {
          continue;
        }
        this.redoStack.push(entry);
        return true;
      }
      if (entry.type === "addContent") {
        if (applyAddedContent === undefined || !applyAddedContent(entry.addContent, true)) {
          continue;
        }
        this.redoStack.push(entry);
        return true;
      }
      if (entry.type === "addText") {
        if (applyAddedText === undefined || !applyAddedText(entry.addText, true)) {
          continue;
        }
        this.redoStack.push(entry);
        return true;
      }
      if (entry.type === "addPanel") {
        if (applyAddedPanel === undefined || !applyAddedPanel(entry.addPanel, true)) {
          continue;
        }
        this.redoStack.push(entry);
        return true;
      }
      if (entry.type === "cell-transform") {
        if (applyCellTransform === undefined) {
          continue;
        }
        if (!applyCellTransform(entry.transform.contentId, { ...entry.transform.before })) {
          // No matching live target (undone past its lifetime): keep the
          // step so time travel never silently deletes it.
          this.redoStack.push(entry);
          preserved = true;
          continue;
        }
        this.redoStack.push(entry);
        return true;
      }
      if (entry.type === "floating-transform") {
        if (applyFloatingTransform === undefined) {
          continue;
        }
        if (
          !applyFloatingTransform(entry.transform.layerId, entry.transform.frame, { ...entry.transform.before })
        ) {
          // No matching active floating selection: preserve the step.
          this.redoStack.push(entry);
          preserved = true;
          continue;
        }
        this.redoStack.push(entry);
        return true;
      }
      if (entry.type === "floating-erase") {
        if (applyFloatingErase === undefined) {
          continue;
        }
        if (!applyFloatingErase(entry.floatingErase, "before")) {
          // No matching active floating selection: preserve the step.
          this.redoStack.push(entry);
          preserved = true;
          continue;
        }
        this.redoStack.push(entry);
        return true;
      }
      const needsAssociate = !entry.merge.removedLayer;
      if (needsAssociate && associateCell === undefined) {
        continue;
      }
      const needsDissociateUndo = entry.merge.associatedCell !== null;
      if (needsDissociateUndo && dissociateCell === undefined) {
        continue;
      }
      const needsTextureUndo = entry.merge.textureLink !== null;
      if (needsTextureUndo && setContentTexture === undefined) {
        continue;
      }
      const lower = findLayer(entry.merge.lowerLayerId);
      if (lower === null) {
        continue;
      }
      if (entry.merge.lowerDiff !== null) {
        applyImageDiff(lower.buffer, lower.width, entry.merge.lowerDiff, "before");
      }
      if (entry.merge.removedLayer) {
        restoreLayer(entry.merge.upper);
      } else {
        const cell = entry.merge.dissociatedCell;
        if (cell === null || associateCell === undefined || !associateCell(cell.layer, cell.frame, cell.content)) {
          continue;
        }
      }
      const undone = entry.merge.associatedCell;
      if (undone !== null) {
        if (dissociateCell === undefined || !dissociateCell(undone.layer, undone.frame)) {
          continue;
        }
      }
      const unlinked = entry.merge.textureLink;
      if (unlinked !== null) {
        if (setContentTexture === undefined || !setContentTexture(unlinked.contentId, unlinked.before)) {
          continue;
        }
      }
      this.redoStack.push(entry);
      return true;
    }
  }

  async redo(
    findLayer: (layerId: string) => GnumarusHistoryLayer | null,
    removeLayer: (layerId: string) => void,
    applyResize?: (layerId: string, width: number, height: number, buffer: Uint8ClampedArray) => boolean,
    applyFit?: (
      textureId: string,
      width: number,
      height: number,
      buffer: Uint8ClampedArray,
      transforms: Array<{ contentId: string; transform: GnumarusLayerTransform }>,
    ) => boolean,
    dissociateCell?: (layerId: string, frame: number) => boolean,
    associateCell?: (layerId: string, frame: number, contentId: string) => boolean,
    setContentTexture?: (contentId: string, textureId: string | null) => boolean,
    applyText?: (textId: string, document: GnumarusTextDocument) => boolean,
    applyTilemap?: (tilemapId: string, tiles: GnumarusTilePlacement[]) => boolean,
    applyModelView?: (modelId: string, view: GnumarusModel3dView) => boolean,
    applyRegion?: (snapshots: Array<{ id: string; snapshot: GnumarusRegionSnapshot | null }>) => boolean,
    applyAssistants?: (assistants: GnumarusAssistantSnapshot[]) => boolean,
    applyAddedLayer?: (snapshot: GnumarusAddedLayerSnapshot, remove: boolean) => boolean,
    applyAddedFrame?: (snapshot: GnumarusAddedFrameSnapshot, remove: boolean) => boolean,
    applyAddedContent?: (snapshot: GnumarusAddedContentSnapshot, remove: boolean) => boolean,
    ensureLoaded?: (entry: GnumarusHistoryEntry) => Promise<boolean>,
    applyCellTransform?: (contentId: string, transform: GnumarusLayerTransform) => boolean,
    applyFloatingTransform?: (layerId: string, frame: number, transform: GnumarusFloatingPlacement) => boolean,
    clearFloating?: (snapshot: GnumarusFloatingSnapshot) => boolean,
    applyAddedText?: (snapshot: GnumarusAddedTextSnapshot, remove: boolean) => boolean,
    applyProjectResize?: (width: number, height: number) => boolean,
    applyAddedPanel?: (snapshot: GnumarusAddedPanelSnapshot, remove: boolean) => boolean,
    applyPanel?: (panelId: string, document: GnumarusPanelDocument) => boolean,
    applyAtlasStroke?: (record: GnumarusAtlasStrokeRecord, side: "before" | "after") => boolean,
    applyFloatingErase?: (record: GnumarusFloatingEraseRecord, side: "before" | "after") => boolean,
  ): Promise<boolean> {
    let preserved = false;
    for (;;) {
      const entry = this.redoStack.pop();
      if (entry !== undefined && ensureLoaded !== undefined && !(await ensureLoaded(entry))) {
        continue;
      }
      if (entry === undefined) {
        return preserved;
      }
      if (entry.type === "stroke") {
        const layer = findLayer(entry.layerId);
        if (layer === null) {
          continue;
        }
        applyImageDiff(layer.buffer, layer.width, entry.diff, "after");
        if (entry.floating !== undefined && clearFloating !== undefined) {
          clearFloating(entry.floating);
        }
        this.undoStack.push(entry);
        return true;
      }
      if (entry.type === "resize") {
        if (applyResize === undefined) {
          continue;
        }
        const ok = applyResize(
          entry.resize.textureId,
          entry.resize.afterWidth,
          entry.resize.afterHeight,
          entry.resize.afterBuffer,
        );
        if (!ok) {
          continue;
        }
        this.undoStack.push(entry);
        return true;
      }
      if (entry.type === "project-resize") {
        if (
          applyProjectResize === undefined ||
          !applyProjectResize(entry.projectResize.afterWidth, entry.projectResize.afterHeight)
        ) {
          continue;
        }
        this.undoStack.push(entry);
        return true;
      }
      if (entry.type === "fit") {
        if (applyFit === undefined) {
          continue;
        }
        const ok = applyFit(
          entry.fit.textureId,
          entry.fit.afterWidth,
          entry.fit.afterHeight,
          entry.fit.afterBuffer,
          entry.fit.transforms.map((record) => ({ contentId: record.contentId, transform: { ...record.after } })),
        );
        if (!ok) {
          continue;
        }
        if (entry.floating !== undefined && clearFloating !== undefined) {
          clearFloating(entry.floating);
        }
        this.undoStack.push(entry);
        return true;
      }
      if (entry.type === "fitBatch") {
        if (applyFit === undefined) {
          continue;
        }
        let applied = false;
        for (const fit of entry.fits) {
          const ok = applyFit(
            fit.textureId,
            fit.afterWidth,
            fit.afterHeight,
            fit.afterBuffer,
            fit.transforms.map((record) => ({ contentId: record.contentId, transform: { ...record.after } })),
          );
          if (ok) {
            applied = true;
          }
        }
        if (!applied) {
          continue;
        }
        this.undoStack.push(entry);
        return true;
      }
      if (entry.type === "reloadBatch") {
        if (applyFit === undefined) {
          continue;
        }
        let applied = false;
        for (const reload of entry.reloads) {
          if (applyFit(reload.textureId, reload.width, reload.height, reload.afterBuffer, [])) {
            applied = true;
          }
        }
        if (!applied) {
          continue;
        }
        this.undoStack.push(entry);
        return true;
      }
      if (entry.type === "text") {
        if (applyText === undefined || !applyText(entry.text.textId, entry.text.after)) {
          continue;
        }
        this.undoStack.push(entry);
        return true;
      }
      if (entry.type === "panel") {
        if (applyPanel === undefined || !applyPanel(entry.panel.panelId, entry.panel.after)) {
          continue;
        }
        this.undoStack.push(entry);
        return true;
      }
      if (entry.type === "tilemap") {
        if (applyTilemap === undefined || !applyTilemap(entry.tilemap.tilemapId, entry.tilemap.after)) {
          continue;
        }
        this.undoStack.push(entry);
        return true;
      }
      if (entry.type === "atlas-stroke") {
        if (applyAtlasStroke === undefined || !applyAtlasStroke(entry.atlasStroke, "after")) {
          continue;
        }
        this.undoStack.push(entry);
        return true;
      }
      if (entry.type === "region") {
        if (
          applyRegion === undefined ||
          !applyRegion(
            entry.region.regions.map((change) => ({
              id: change.id,
              snapshot: change.after === null ? null : { ...change.after },
            })),
          )
        ) {
          continue;
        }
        this.undoStack.push(entry);
        return true;
      }
      if (entry.type === "assistant") {
        if (
          applyAssistants === undefined ||
          !applyAssistants(entry.assistant.after.map((snapshot) => ({ ...snapshot })))
        ) {
          continue;
        }
        this.undoStack.push(entry);
        return true;
      }
      if (entry.type === "model3d-view") {
        if (applyModelView === undefined || !applyModelView(entry.view.modelId, entry.view.after)) {
          continue;
        }
        this.undoStack.push(entry);
        return true;
      }
      if (entry.type === "addLayer") {
        if (applyAddedLayer === undefined || !applyAddedLayer(entry.addLayer, false)) {
          continue;
        }
        this.undoStack.push(entry);
        return true;
      }
      if (entry.type === "addFrame") {
        if (applyAddedFrame === undefined || !applyAddedFrame(entry.addFrame, false)) {
          continue;
        }
        this.undoStack.push(entry);
        return true;
      }
      if (entry.type === "addContent") {
        if (applyAddedContent === undefined || !applyAddedContent(entry.addContent, false)) {
          continue;
        }
        this.undoStack.push(entry);
        return true;
      }
      if (entry.type === "addText") {
        if (applyAddedText === undefined || !applyAddedText(entry.addText, false)) {
          continue;
        }
        this.undoStack.push(entry);
        return true;
      }
      if (entry.type === "addPanel") {
        if (applyAddedPanel === undefined || !applyAddedPanel(entry.addPanel, false)) {
          continue;
        }
        this.undoStack.push(entry);
        return true;
      }
      if (entry.type === "cell-transform") {
        if (applyCellTransform === undefined) {
          continue;
        }
        if (!applyCellTransform(entry.transform.contentId, { ...entry.transform.after })) {
          // No matching live target: keep the step so it never vanishes.
          this.undoStack.push(entry);
          preserved = true;
          continue;
        }
        this.undoStack.push(entry);
        return true;
      }
      if (entry.type === "floating-transform") {
        if (applyFloatingTransform === undefined) {
          continue;
        }
        if (
          !applyFloatingTransform(entry.transform.layerId, entry.transform.frame, { ...entry.transform.after })
        ) {
          // No matching active floating selection: preserve the step.
          this.undoStack.push(entry);
          preserved = true;
          continue;
        }
        this.undoStack.push(entry);
        return true;
      }
      if (entry.type === "floating-erase") {
        if (applyFloatingErase === undefined) {
          continue;
        }
        if (!applyFloatingErase(entry.floatingErase, "after")) {
          // No matching active floating selection: preserve the step.
          this.undoStack.push(entry);
          preserved = true;
          continue;
        }
        this.undoStack.push(entry);
        return true;
      }
      const needsDissociateRedo = !entry.merge.removedLayer;
      if (needsDissociateRedo && dissociateCell === undefined) {
        continue;
      }
      const needsAssociateRedo = entry.merge.associatedCell !== null;
      if (needsAssociateRedo && associateCell === undefined) {
        continue;
      }
      const needsTextureRedo = entry.merge.textureLink !== null;
      if (needsTextureRedo && setContentTexture === undefined) {
        continue;
      }
      const lower = findLayer(entry.merge.lowerLayerId);
      if (lower === null) {
        continue;
      }
      if (entry.merge.lowerDiff !== null) {
        applyImageDiff(lower.buffer, lower.width, entry.merge.lowerDiff, "after");
      }
      if (entry.merge.removedLayer) {
        removeLayer(entry.merge.upper.id);
      } else {
        const cell = entry.merge.dissociatedCell;
        if (cell === null || dissociateCell === undefined || !dissociateCell(cell.layer, cell.frame)) {
          continue;
        }
      }
      const redone = entry.merge.associatedCell;
      if (redone !== null) {
        if (associateCell === undefined || !associateCell(redone.layer, redone.frame, redone.content)) {
          continue;
        }
      }
      const relinked = entry.merge.textureLink;
      if (relinked !== null) {
        if (setContentTexture === undefined || !setContentTexture(relinked.contentId, relinked.after)) {
          continue;
        }
      }
      this.undoStack.push(entry);
      return true;
    }
  }

  clear(): void {
    this.undoStack.length = 0;
    this.redoStack.length = 0;
  }
}
