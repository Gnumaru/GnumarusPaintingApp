/**
 * Pure content-manager helpers: byte formatting, SVG element counting and
 * usage aggregation over plain project snapshots (unit-testable without a
 * canvas or the engine). The engine only wires its live maps into these.
 */

import { similarityScore } from "../actions/GnumarusActions";

/** One cell reference in layer/frame coordinates with its layer name. */
export interface GnumarusManagedUsageCell {
  layerId: string;
  layerName: string;
  frame: number;
}

/** Usage roll-up for one managed payload: every cell it appears in. */
export interface GnumarusManagedUsage {
  count: number;
  cells: GnumarusManagedUsageCell[];
}

/** One row of the content-manager dialog (thumbnails resolve in the shell). */
export interface GnumarusManagedItem {
  kind: "texture" | "content" | "text" | "svg" | "model3d" | "hdri" | "tilemap" | "atlas" | "panel" | "layer" | "frame";
  id: string;
  name: string;
  sizeBytes: number;
  /** Type-specific metadata line (resolution, vertices, tiles, ...). */
  meta: string;
  usage: GnumarusManagedUsage;
  /** Cell contents referencing this payload (empty for content rows). */
  contents: Array<{ id: string; name: string }>;
}

/** Whole-project snapshot feeding the dialog. */
export interface GnumarusContentSnapshot {
  textures: Array<{ id: string; name: string; width: number; height: number; sizeBytes: number }>;
  contents: Array<{ id: string; name: string; kindLabel: string; refId: string | null; sizeBytes: number }>;
  texts: Array<{ id: string; name: string; sizeBytes: number; charCount: number }>;
  svgs: Array<{ id: string; name: string; sizeBytes: number; elementCount: number }>;
  models: Array<{ id: string; name: string; ext: string; sizeBytes: number }>;
  hdris: Array<{ id: string; name: string; ext: string; width: number; height: number; sizeBytes: number }>;
  tilemaps: Array<{
    id: string;
    name: string;
    tilesetId: string;
    tileWidth: number;
    tileHeight: number;
    tileCount: number;
    sizeBytes: number;
  }>;
  atlases: Array<{
    id: string;
    name: string;
    tileSize: number;
    tileCount: number;
    sizeBytes: number;
  }>;
  panels: Array<{ id: string; name: string; holeCount: number; sizeBytes: number }>;
  layers: Array<{ id: string; name: string }>;
  frames: Array<{ index: number; name: string }>;
  usage: {
    textures: Record<string, GnumarusManagedUsageCell[]>;
    contents: Record<string, GnumarusManagedUsageCell[]>;
    texts: Record<string, GnumarusManagedUsageCell[]>;
    svgs: Record<string, GnumarusManagedUsageCell[]>;
    models: Record<string, GnumarusManagedUsageCell[]>;
    hdris: Record<string, GnumarusManagedUsageCell[]>;
    tilemaps: Record<string, GnumarusManagedUsageCell[]>;
    atlases: Record<string, GnumarusManagedUsageCell[]>;
    panels: Record<string, GnumarusManagedUsageCell[]>;
  };
  /** Payload id -> ids of the cell contents referencing it. */
  refs: {
    textures: Record<string, string[]>;
    texts: Record<string, string[]>;
    svgs: Record<string, string[]>;
    models: Record<string, string[]>;
    hdris: Record<string, string[]>;
    tilemaps: Record<string, string[]>;
    atlases: Record<string, string[]>;
    panels: Record<string, string[]>;
  };
}

/** Human byte count: B, KB (1024) or MB with one decimal. */
export function formatContentBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) {
    return "0 B";
  }
  if (bytes < 1024) {
    return `${Math.floor(bytes)} B`;
  }
  const kb = bytes / 1024;
  if (kb < 1024) {
    const rounded = Math.round(kb * 10) / 10;
    return `${rounded} KB`;
  }
  const mb = kb / 1024;
  return `${Math.round(mb * 10) / 10} MB`;
}

/** Graphic elements in an SVG source (paths and basic shapes). */
export function countSvgElements(svg: string): number {
  const matches = svg.match(/<(?:path|rect|circle|ellipse|line|polyline|polygon|use|text|image)\b/gi);
  return matches === null ? 0 : matches.length;
}

/** Metadata line builders (locale-neutral formatting only). */
export function textureMeta(width: number, height: number): string {
  return `${width} × ${height}`;
}

export function modelMeta(ext: string): string {
  return ext.startsWith(".") ? ext : `.${ext}`;
}

/**
 * Rank managed items by name similarity like the run-action palette: empty
 * queries keep everything in name order, non-matching names are dropped.
 */
export function searchManagedItems(items: readonly GnumarusManagedItem[], query: string): GnumarusManagedItem[] {
  const trimmed = query.trim();
  if (trimmed === "") {
    return [...items].sort((left, right) => left.name.localeCompare(right.name));
  }
  return items
    .map((item) => ({ item, score: similarityScore(trimmed, item.name) }))
    .filter((entry) => entry.score > 0)
    .sort((left, right) => right.score - left.score || left.item.name.localeCompare(right.item.name))
    .map((entry) => entry.item);
}

/**
 * Distinct usage cells in one layer across every payload usage map,
 * deduplicated by frame and sorted by frame. Powers the Layers section of
 * the content manager without the shell reaching into engine internals.
 */
export function cellsInLayer(
  usage: GnumarusContentSnapshot["usage"],
  layerId: string,
): GnumarusManagedUsageCell[] {
  const seen = new Set<number>();
  const out: GnumarusManagedUsageCell[] = [];
  const maps: Array<Record<string, GnumarusManagedUsageCell[]>> = [
    usage.textures,
    usage.contents,
    usage.texts,
    usage.svgs,
    usage.models,
    usage.hdris,
    usage.tilemaps,
    usage.atlases,
    usage.panels,
  ];
  for (const map of maps) {
    for (const cells of Object.values(map)) {
      for (const cell of cells) {
        if (cell.layerId === layerId && !seen.has(cell.frame)) {
          seen.add(cell.frame);
          out.push(cell);
        }
      }
    }
  }
  return out.sort((left, right) => left.frame - right.frame);
}

/**
 * Distinct usage cells at one frame across every payload usage map,
 * deduplicated by layer and sorted by layer name. Powers the Frames
 * section of the content manager.
 */
export function cellsAtFrame(
  usage: GnumarusContentSnapshot["usage"],
  frame: number,
): GnumarusManagedUsageCell[] {
  const seen = new Set<string>();
  const out: GnumarusManagedUsageCell[] = [];
  const maps: Array<Record<string, GnumarusManagedUsageCell[]>> = [
    usage.textures,
    usage.contents,
    usage.texts,
    usage.svgs,
    usage.models,
    usage.hdris,
    usage.tilemaps,
    usage.atlases,
    usage.panels,
  ];
  for (const map of maps) {
    for (const cells of Object.values(map)) {
      for (const cell of cells) {
        if (cell.frame === frame && !seen.has(cell.layerId)) {
          seen.add(cell.layerId);
          out.push(cell);
        }
      }
    }
  }
  return out.sort((left, right) => left.layerName.localeCompare(right.layerName));
}

/**
 * Free name for a duplicated cell content: the base name with its trailing
 * number suffix incremented (`C5` → `C6`, `walk 12` → `walk 13`), or with a
 * `1` suffix appended when there is no trailing number (`walk` → `walk1`).
 * Colliding candidates keep incrementing until the name is unused, and the
 * result is capped at 64 characters like renames. Pure over the taken names,
 * so the engine wires its live content names in and unit tests cover it.
 */
export function duplicateContentName(existingNames: Iterable<string>, baseName: string): string {
  const taken = new Set(existingNames);
  const trimmed = baseName.trim().slice(0, 64);
  const base = trimmed.length > 0 ? trimmed : "C";
  const suffix = /^(.*?)(\d+)$/.exec(base);
  let stem = suffix !== null ? (suffix[1] as string) : base;
  let counter = suffix !== null ? Number.parseInt(suffix[2] as string, 10) : 0;
  if (!Number.isSafeInteger(counter) || counter < 0) {
    stem = base;
    counter = 0;
  }
  for (;;) {
    counter += 1;
    const digits = String(counter);
    if (stem.length + digits.length > 64) {
      stem = stem.slice(0, Math.max(0, 64 - digits.length));
    }
    const candidate = `${stem}${digits}`;
    if (!taken.has(candidate)) {
      return candidate;
    }
  }
}
