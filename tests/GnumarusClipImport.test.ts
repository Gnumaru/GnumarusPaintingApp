import { describe, expect, it } from "vitest";
import { GnumarusClipError, isClipFile, parseClipFile } from "../src/project/GnumarusClip";
import { buildClipBytes } from "./helpers/clipFixture";

function pixels(x: number, y: number, width: number, height: number, rgba: [number, number, number, number]) {
  const out = [];
  for (let py = y; py < y + height; py += 1) {
    for (let px = x; px < x + width; px += 1) {
      out.push({ x: px, y: py, r: rgba[0], g: rgba[1], b: rgba[2], a: rgba[3] });
    }
  }
  return out;
}

describe("Clip Studio (.clip) import", () => {
  it("detects the CSFCHUNK signature", () => {
    const bytes = buildClipBytes({
      width: 4,
      height: 4,
      layers: [{ name: "Layer", pixels: pixels(0, 0, 1, 1, [255, 0, 0, 255]) }],
    });
    expect(isClipFile(bytes)).toBe(true);
    expect(isClipFile(bytes.slice(0, 8))).toBe(false);
    expect(isClipFile(new Uint8Array([1, 2, 3]))).toBe(false);
  });

  it("imports flattened folders, visibility, opacity, blend, offsets and pixels", async () => {
    const bytes = buildClipBytes({
      width: 8,
      height: 8,
      layers: [
        {
          name: "Group",
          folder: true,
          children: [
            {
              name: "Bottom",
              pixels: pixels(0, 0, 4, 4, [0, 0, 255, 255]),
            },
            {
              name: "Skipped gradient",
              special: "gradient",
              pixels: pixels(0, 0, 1, 1, [1, 2, 3, 255]),
            },
            {
              name: "Top",
              pixels: pixels(1, 1, 2, 2, [10, 20, 30, 200]),
              opacity: 128,
              visible: false,
              composite: 2,
              offsetX: 2,
              offsetY: 0,
            },
          ],
        },
      ],
    });
    const doc = await parseClipFile(bytes);
    expect(doc.width).toBe(8);
    expect(doc.height).toBe(8);
    expect(doc.frames).toBe(1);
    expect(doc.layers.map((layer) => layer.name)).toEqual(["Bottom", "Top"]);
    expect(doc.layers.map((layer) => layer.id)).toEqual(["layer0", "layer1"]);
    expect(doc.layers[0]).toMatchObject({
      visible: true,
      opacity: 1,
      blend: "normal",
      lockedChannels: { r: false, g: false, b: false, a: false },
    });
    expect(doc.layers[1]?.visible).toBe(false);
    expect(doc.layers[1]?.opacity).toBeCloseTo(128 / 256, 5);
    expect(doc.layers[1]?.blend).toBe("multiply");
    expect(doc.textures).toHaveLength(2);
    expect(doc.textures[0]).toMatchObject({ width: 4, height: 4 });
    expect(Array.from(doc.textures[0]?.buffer.slice(0, 4) ?? [])).toEqual([0, 0, 255, 255]);
    expect(doc.textures[1]).toMatchObject({ width: 2, height: 2 });
    expect(Array.from(doc.textures[1]?.buffer.slice(0, 4) ?? [])).toEqual([10, 20, 30, 200]);
    expect(Array.from(doc.textures[1]?.buffer.slice(-4) ?? [])).toEqual([10, 20, 30, 200]);
    const topContent = doc.contents[1];
    // Canvas bbox at (1+2, 1), size 2x2, centered on the 8x8 canvas:
    // x = 3 + 1 - 4 = 0, y = 1 + 1 - 4 = -2.
    expect(topContent?.transform).toMatchObject({ x: 0, y: -2 });
    expect(doc.cells).toEqual([
      { layer: "layer0", frame: 0, content: "content0" },
      { layer: "layer1", frame: 0, content: "content1" },
    ]);
  });

  it("fills missing-block paper offscreens with opaque white", async () => {
    const doc = await parseClipFile(
      buildClipBytes({
        width: 4,
        height: 4,
        layers: [{ name: "Paper", type: 1584, defaultFill: true }],
      }),
    );
    expect(doc.layers.map((layer) => layer.name)).toEqual(["Paper"]);
    expect(doc.textures[0]).toMatchObject({ width: 4, height: 4 });
    expect(Array.from(doc.textures[0]?.buffer.slice(0, 8) ?? [])).toEqual([255, 255, 255, 255, 255, 255, 255, 255]);
    expect(doc.textures[0]?.buffer.every((value) => value === 255)).toBe(true);
  });

  it("imports animation folders with tag-selected cels and shared frame cells", async () => {
    const bytes = buildClipBytes({
      width: 8,
      height: 8,
      frames: 3,
      frameRate: 30,
      layers: [
        {
          name: "Anim",
          animationFolder: true,
          opacity: 128,
          composite: 2,
          children: [
            { name: "Red", pixels: pixels(0, 0, 2, 2, [255, 0, 0, 255]) },
            { name: "Blue", pixels: pixels(4, 4, 1, 1, [0, 0, 255, 255]) },
            { name: "Empty" },
          ],
          track: {
            keys: [
              { frame: 0, value: 1, tag: "Red" },
              { frame: 4, value: 0, tag: "Blue" },
            ],
          },
        },
        {
          name: "Late",
          animationFolder: true,
          children: [{ name: "Green", pixels: pixels(2, 2, 1, 1, [0, 255, 0, 255]) }],
          track: {
            timeStart: 2,
            timeEnd: 6,
            motionStart: 0,
            motionEnd: 4,
            keys: [{ frame: 0, value: 0, tag: "Green" }],
          },
        },
      ],
    });
    const doc = await parseClipFile(bytes);
    expect(doc.frames).toBe(3);
    expect(doc.defaultFrameDuration).toBeCloseTo(1 / 30, 8);
    expect(doc.frameDurations).toEqual([]);
    expect(doc.layers.map((layer) => layer.name)).toEqual(["Anim", "Late"]);
    expect(doc.layers[0]).toMatchObject({ opacity: 0.5, blend: "multiply", visible: true });
    expect(doc.textures).toHaveLength(3);
    const animCells = doc.cells.filter((cell) => cell.layer === "layer0");
    expect(animCells.map((cell) => cell.frame)).toEqual([0, 1, 2]);
    expect(animCells[0]?.content).toBe(animCells[1]?.content);
    expect(animCells[2]?.content).not.toBe(animCells[0]?.content);
    const lateCells = doc.cells.filter((cell) => cell.layer === "layer1");
    expect(lateCells.map((cell) => cell.frame)).toEqual([1, 2]);
    expect(lateCells[0]?.content).toBe(lateCells[1]?.content);
  });

  it("trims textures to non-transparent pixels inside blocks", async () => {
    const doc = await parseClipFile(
      buildClipBytes({
        width: 300,
        height: 300,
        layers: [
          {
            name: "Dot",
            pixels: [{ x: 260, y: 260, r: 12, g: 34, b: 56, a: 255 }],
          },
        ],
      }),
    );
    expect(doc.textures[0]).toMatchObject({ width: 1, height: 1 });
    expect(Array.from(doc.textures[0]?.buffer ?? [])).toEqual([12, 34, 56, 255]);
    // Bbox at (260, 260) in a 300x300 canvas: x = 260 + 0.5 - 150 = 110.5.
    expect(doc.contents[0]?.transform.x).toBeCloseTo(110.5, 5);
    expect(doc.contents[0]?.transform.y).toBeCloseTo(110.5, 5);
  });

  it("reads rows spanning SQLite overflow pages and truncates long names", async () => {
    const longName = "N".repeat(6000);
    const doc = await parseClipFile(
      buildClipBytes({
        width: 4,
        height: 4,
        layers: [{ name: longName, pixels: pixels(0, 0, 1, 1, [1, 2, 3, 4]) }],
      }),
    );
    expect(doc.layers[0]?.name).toHaveLength(64);
    expect(doc.layers[0]?.name).toBe("N".repeat(64));
  });

  it("skips unsupported layer kinds and rejects files without importable layers", async () => {
    const unsupported = buildClipBytes({
      width: 4,
      height: 4,
      layers: [
        { name: "Gradient", special: "gradient", pixels: pixels(0, 0, 1, 1, [1, 2, 3, 255]) },
        { name: "Text", special: "text", pixels: pixels(0, 0, 1, 1, [1, 2, 3, 255]) },
        { name: "Story", type: 800, pixels: pixels(0, 0, 1, 1, [1, 2, 3, 255]) },
      ],
    });
    await expect(parseClipFile(unsupported)).rejects.toThrowError(/no importable layers/);

    const withRaster = buildClipBytes({
      width: 4,
      height: 4,
      layers: [
        { name: "Gradient", special: "gradient", pixels: pixels(0, 0, 1, 1, [1, 2, 3, 255]) },
        { name: "Raster", pixels: pixels(0, 0, 1, 1, [9, 8, 7, 255]) },
      ],
    });
    const doc = await parseClipFile(withRaster);
    expect(doc.layers.map((layer) => layer.name)).toEqual(["Raster"]);
  });

  it("rejects malformed containers, databases and oversized canvases", async () => {
    await expect(parseClipFile(new Uint8Array([1, 2, 3, 4]))).rejects.toThrowError(GnumarusClipError);
    const good = buildClipBytes({
      width: 4,
      height: 4,
      layers: [{ name: "Layer", pixels: pixels(0, 0, 1, 1, [1, 2, 3, 4]) }],
    });
    await expect(parseClipFile(good.slice(0, good.length - 1))).rejects.toThrowError(GnumarusClipError);
    const badMagic = good.slice();
    badMagic[0] = 0x58;
    await expect(parseClipFile(badMagic)).rejects.toThrowError(/not a Clip Studio/);
    const truncated = good.slice();
    truncated.fill(0, 8, 16);
    await expect(parseClipFile(truncated)).rejects.toThrowError(/file size/);
    const badDb = good.slice();
    let sqliteOffset = -1;
    for (let index = 0; index + 16 <= badDb.length; index += 1) {
      let match = true;
      for (let j = 0; j < 16; j += 1) {
        if (badDb[index + j] !== "SQLite format 3\0".charCodeAt(j)) {
          match = false;
          break;
        }
      }
      if (match) {
        sqliteOffset = index;
        break;
      }
    }
    expect(sqliteOffset).toBeGreaterThan(0);
    badDb[sqliteOffset] = 0;
    await expect(parseClipFile(badDb)).rejects.toThrowError(/invalid embedded SQLite/);
    const oversized = buildClipBytes({ width: 5000, height: 4, frames: 1, layers: [] });
    await expect(parseClipFile(oversized)).rejects.toThrowError(/import limit/);
  });
});
