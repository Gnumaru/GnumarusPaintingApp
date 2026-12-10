/**
 * Texture-atlas grid math (pure, no DOM): fixed-size paintable tiles
 * addressed by integer grid coords, sparse (only painted tiles exist).
 * Cell space is unbounded canvas space: tile (tx, ty) covers
 * [tx*T, (tx+1)*T) x [ty*T, (ty+1)*T), flooring negatives correctly.
 */

/** Atlas tile edge in pixels (fixed; all atlases share it). */
export const GNUMARUS_ATLAS_TILE_SIZE = 512;

/** Largest absolute grid index accepted (keeps keys sane). */
export const GNUMARUS_ATLAS_MAX_TILE_INDEX = 100000;

/** Grid key for one atlas tile. */
export function atlasTileKey(tx: number, ty: number): string {
  return `${tx},${ty}`;
}

/** Parse a grid key back into coordinates (null when malformed). */
export function parseAtlasTileKey(key: string): { tx: number; ty: number } | null {
  const match = /^(-?\d+),(-?\d+)$/.exec(key);
  if (match === null) {
    return null;
  }
  const tx = Number.parseInt(match[1] ?? "", 10);
  const ty = Number.parseInt(match[2] ?? "", 10);
  if (!Number.isInteger(tx) || !Number.isInteger(ty)) {
    return null;
  }
  return { tx, ty };
}

/** Grid coords of the tile holding a cell-space point. */
export function atlasTileForPixel(
  x: number,
  y: number,
  tileSize: number = GNUMARUS_ATLAS_TILE_SIZE,
): { tx: number; ty: number } {
  return { tx: Math.floor(x / tileSize), ty: Math.floor(y / tileSize) };
}

/** Cell-space pixel bounds of one tile ([x0,x1) x [y0,y1)). */
export function atlasTileBounds(
  tx: number,
  ty: number,
  tileSize: number = GNUMARUS_ATLAS_TILE_SIZE,
): { x0: number; y0: number; x1: number; y1: number } {
  return { x0: tx * tileSize, y0: ty * tileSize, x1: (tx + 1) * tileSize, y1: (ty + 1) * tileSize };
}

/**
 * Grid tiles intersecting a cell-space rect ([x0,x1) x [y0,y1), may be
 * empty when the rect is degenerate). Coordinates may exceed the canvas
 * and go negative; tiles are floored accordingly.
 */
export function atlasTilesInRect(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  tileSize: number = GNUMARUS_ATLAS_TILE_SIZE,
): Array<{ tx: number; ty: number }> {
  if (
    !Number.isFinite(x0) ||
    !Number.isFinite(y0) ||
    !Number.isFinite(x1) ||
    !Number.isFinite(y1) ||
    !(tileSize > 0) ||
    !(x1 > x0) ||
    !(y1 > y0)
  ) {
    return [];
  }
  const start = atlasTileForPixel(x0, y0, tileSize);
  // Exclusive end: nudge inside so boundary-aligned rects don't spill
  // into the next tile (1e-6 dwarfs double rounding at capped indices).
  const last = atlasTileForPixel(x1 - 1e-6, y1 - 1e-6, tileSize);
  const tiles: Array<{ tx: number; ty: number }> = [];
  for (let ty = start.ty; ty <= last.ty; ty += 1) {
    for (let tx = start.tx; tx <= last.tx; tx += 1) {
      tiles.push({ tx, ty });
    }
  }
  return tiles;
}

/**
 * Tight cell-space box covering grid tiles ([min, max) bounds), or null
 * when empty. Callers expand by the brush footprint before tiling paint.
 */
export function atlasContentBox(
  tiles: Iterable<{ tx: number; ty: number }>,
  tileSize: number = GNUMARUS_ATLAS_TILE_SIZE,
): { x0: number; y0: number; x1: number; y1: number } | null {
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  let found = false;
  for (const tile of tiles) {
    if (!Number.isInteger(tile.tx) || !Number.isInteger(tile.ty)) {
      continue;
    }
    found = true;
    minX = Math.min(minX, tile.tx * tileSize);
    minY = Math.min(minY, tile.ty * tileSize);
    maxX = Math.max(maxX, (tile.tx + 1) * tileSize);
    maxY = Math.max(maxY, (tile.ty + 1) * tileSize);
  }
  if (!found) {
    return null;
  }
  return { x0: minX, y0: minY, x1: maxX, y1: maxY };
}
