import { describe, expect, it } from "vitest";
import {
  atlasContentBox,
  atlasTileBounds,
  atlasTileForPixel,
  atlasTileKey,
  atlasTilesInRect,
  GNUMARUS_ATLAS_TILE_SIZE,
  parseAtlasTileKey,
} from "../src/atlas/GnumarusAtlas";

describe("GnumarusAtlas grid", () => {
  it("keys tiles and parses them back", () => {
    expect(atlasTileKey(3, -2)).toBe("3,-2");
    expect(parseAtlasTileKey("3,-2")).toEqual({ tx: 3, ty: -2 });
    expect(parseAtlasTileKey("0,0")).toEqual({ tx: 0, ty: 0 });
    expect(parseAtlasTileKey("a,b")).toBeNull();
    expect(parseAtlasTileKey("1.5,2")).toBeNull();
    expect(parseAtlasTileKey("1")).toBeNull();
  });

  it("floors points into tiles, including negatives and borders", () => {
    const T = GNUMARUS_ATLAS_TILE_SIZE;
    expect(atlasTileForPixel(0, 0)).toEqual({ tx: 0, ty: 0 });
    expect(atlasTileForPixel(T - 0.5, T - 0.5)).toEqual({ tx: 0, ty: 0 });
    expect(atlasTileForPixel(T, T)).toEqual({ tx: 1, ty: 1 });
    expect(atlasTileForPixel(-0.5, -0.5)).toEqual({ tx: -1, ty: -1 });
    expect(atlasTileForPixel(-T, -T)).toEqual({ tx: -1, ty: -1 });
    expect(atlasTileForPixel(-T - 1, 2 * T)).toEqual({ tx: -2, ty: 2 });
  });

  it("computes tile bounds in cell space", () => {
    const T = GNUMARUS_ATLAS_TILE_SIZE;
    expect(atlasTileBounds(0, 0)).toEqual({ x0: 0, y0: 0, x1: T, y1: T });
    expect(atlasTileBounds(-1, 2)).toEqual({ x0: -T, y0: 2 * T, x1: 0, y1: 3 * T });
  });

  it("lists intersecting tiles without spilling on aligned borders", () => {
    const T = GNUMARUS_ATLAS_TILE_SIZE;
    expect(atlasTilesInRect(0, 0, T, T)).toEqual([{ tx: 0, ty: 0 }]);
    expect(atlasTilesInRect(0, 0, T + 1, T + 1)).toEqual([
      { tx: 0, ty: 0 },
      { tx: 1, ty: 0 },
      { tx: 0, ty: 1 },
      { tx: 1, ty: 1 },
    ]);
    expect(atlasTilesInRect(-T, -T, 0, 0)).toEqual([{ tx: -1, ty: -1 }]);
    expect(atlasTilesInRect(10, 10, 9, 20)).toEqual([]);
    expect(atlasTilesInRect(Number.NaN, 0, 10, 10)).toEqual([]);
  });

  it("builds the content box or null when empty", () => {
    const T = GNUMARUS_ATLAS_TILE_SIZE;
    expect(atlasContentBox([])).toBeNull();
    expect(atlasContentBox([{ tx: 0, ty: 0 }])).toEqual({ x0: 0, y0: 0, x1: T, y1: T });
    expect(atlasContentBox([{ tx: -1, ty: 2 }, { tx: 1, ty: 0 }])).toEqual({
      x0: -T,
      y0: 0,
      x1: 2 * T,
      y1: 3 * T,
    });
  });
});
