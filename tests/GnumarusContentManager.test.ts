import { describe, expect, it } from "vitest";
import {
  cellsAtFrame,
  cellsInLayer,
  countSvgElements,
  duplicateContentName,
  formatContentBytes,
  modelMeta,
  searchManagedItems,
  textureMeta,
  type GnumarusContentSnapshot,
  type GnumarusManagedItem,
} from "../src/content/GnumarusContentManager";

function item(name: string): GnumarusManagedItem {
  return {
    kind: "texture",
    id: name,
    name,
    sizeBytes: 10,
    meta: "",
    usage: { count: 0, cells: [] },
    contents: [],
  };
}

describe("GnumarusContentManager", () => {
  it("formats byte counts", () => {
    expect(formatContentBytes(0)).toBe("0 B");
    expect(formatContentBytes(512)).toBe("512 B");
    expect(formatContentBytes(1023)).toBe("1023 B");
    expect(formatContentBytes(1024)).toBe("1 KB");
    expect(formatContentBytes(1536)).toBe("1.5 KB");
    expect(formatContentBytes(1048576)).toBe("1 MB");
    expect(formatContentBytes(-5)).toBe("0 B");
  });

  it("counts svg graphic elements", () => {
    expect(countSvgElements(`<svg><path d="M0 0h1"/><rect width="2" height="2"/><circle r="1"/></svg>`)).toBe(3);
    expect(countSvgElements(`<svg><g><ellipse rx="1" ry="2"/><line x1="0" y1="0" x2="1" y2="1"/></g></svg>`)).toBe(2);
    expect(countSvgElements(`<svg><defs><linearGradient/></defs></svg>`)).toBe(0);
    expect(countSvgElements(`not xml`)).toBe(0);
  });

  it("builds locale-neutral meta lines", () => {
    expect(textureMeta(64, 32)).toBe("64 × 32");
    expect(modelMeta("stl")).toBe(".stl");
    expect(modelMeta(".obj")).toBe(".obj");
  });

  it("searches by name similarity like the action palette", () => {
    const items = [item("Wood tileset"), item("Hero sprite"), item("Wooden crate")];
    expect(searchManagedItems(items, "").map((entry) => entry.name)).toEqual([
      "Hero sprite",
      "Wood tileset",
      "Wooden crate",
    ]);
    expect(searchManagedItems(items, "wood").map((entry) => entry.name)).toEqual(["Wood tileset", "Wooden crate"]);
    expect(searchManagedItems(items, "zzz")).toEqual([]);
  });

  it("groups usage cells by layer and frame with dedupe", () => {
    const usage: GnumarusContentSnapshot["usage"] = {
      textures: {
        t1: [
          { layerId: "a", layerName: "A", frame: 0 },
          { layerId: "a", layerName: "A", frame: 1 },
        ],
      },
      contents: {
        c1: [
          { layerId: "a", layerName: "A", frame: 0 },
          { layerId: "b", layerName: "B", frame: 0 },
        ],
      },
      texts: {},
      svgs: {},
      models: {},
      hdris: {},
      tilemaps: {},
      atlases: {},
      panels: {},
    };
    // Same cell via two payloads counts once, sorted by frame.
    expect(cellsInLayer(usage, "a")).toEqual([
      { layerId: "a", layerName: "A", frame: 0 },
      { layerId: "a", layerName: "A", frame: 1 },
    ]);
    expect(cellsInLayer(usage, "b")).toEqual([{ layerId: "b", layerName: "B", frame: 0 }]);
    expect(cellsInLayer(usage, "missing")).toEqual([]);
    // Same frame via two payloads counts once per layer, sorted by name.
    expect(cellsAtFrame(usage, 0)).toEqual([
      { layerId: "a", layerName: "A", frame: 0 },
      { layerId: "b", layerName: "B", frame: 0 },
    ]);
    expect(cellsAtFrame(usage, 1)).toEqual([{ layerId: "a", layerName: "A", frame: 1 }]);
    expect(cellsAtFrame(usage, 7)).toEqual([]);
  });

  it("increments the numeric suffix of duplicate names", () => {
    expect(duplicateContentName([], "C5")).toBe("C6");
    expect(duplicateContentName(["C6"], "C5")).toBe("C7");
    expect(duplicateContentName(["C6", "C7"], "C5")).toBe("C8");
    expect(duplicateContentName([], "walk 12")).toBe("walk 13");
  });

  it("adds a numeric suffix when the base name has none", () => {
    expect(duplicateContentName([], "walk")).toBe("walk1");
    expect(duplicateContentName(["walk1"], "walk")).toBe("walk2");
    expect(duplicateContentName(["walk1", "walk2"], "walk")).toBe("walk3");
  });

  it("caps duplicate names at 64 characters", () => {
    const long = `x${"y".repeat(70)}`;
    const named = duplicateContentName([], long);
    expect(named.length).toBeLessThanOrEqual(64);
    expect(named.startsWith("x")).toBe(true);
  });
});
