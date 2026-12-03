import { describe, expect, it } from "vitest";
import {
  addSheetBorder,
  buildPackedSheetAnimationData,
  buildSheetAnimationData,
  composePackedSheet,
  composeSheet,
  computeSheetGeometry,
  cropPixels,
  cropSheetTrailing,
  extrudeRectPixels,
  frameContentBox,
  GNUMARUS_SHEET_LAYOUTS,
  packSheetRects,
  padRectMargins,
  padSheetPixels,
  paintSheetDebugCorners,
  rotatePixels90CW,
  uniformCropBox,
  type GnumarusSheetCell,
  type GnumarusSheetPacking,
  type GnumarusSheetStrip,
} from "../src/export/GnumarusSpritesheet";

function strips(...lists: number[][]): GnumarusSheetStrip[] {
  return lists.map((frames) => ({ frames }));
}

function solidFrame(width: number, height: number, value: number): Uint8ClampedArray {
  const pixels = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i += 1) {
    pixels[i * 4] = value;
    pixels[i * 4 + 1] = value;
    pixels[i * 4 + 2] = value;
    pixels[i * 4 + 3] = 255;
  }
  return pixels;
}

describe("GnumarusSpritesheet", () => {
  it("lists all seven sheet layouts", () => {
    expect(GNUMARUS_SHEET_LAYOUTS.map((entry) => entry.value)).toEqual([
      "line",
      "column",
      "per-line",
      "per-column",
      "packed",
      "fixed-rows",
      "fixed-cols",
    ]);
  });

  it("lays flat strips in one line or one column", () => {
    const line = computeSheetGeometry(strips([0, 1], [2]), "line", 1, true);
    expect(line.cols).toBe(3);
    expect(line.rows).toBe(1);
    expect(line.cells).toEqual([
      { col: 0, row: 0, frame: 0 },
      { col: 1, row: 0, frame: 1 },
      { col: 2, row: 0, frame: 2 },
    ]);
    const column = computeSheetGeometry(strips([0, 1], [2]), "column", 1, true);
    expect(column.cols).toBe(1);
    expect(column.rows).toBe(3);
    expect(column.cells).toEqual([
      { col: 0, row: 0, frame: 0 },
      { col: 0, row: 1, frame: 1 },
      { col: 0, row: 2, frame: 2 },
    ]);
  });

  it("keeps one animation per line or column with ragged edges", () => {
    const perLine = computeSheetGeometry(strips([0, 1], [2]), "per-line", 1, true);
    expect(perLine.cols).toBe(2);
    expect(perLine.rows).toBe(2);
    expect(perLine.cells).toEqual([
      { col: 0, row: 0, frame: 0 },
      { col: 1, row: 0, frame: 1 },
      { col: 0, row: 1, frame: 2 },
    ]);
    const perColumn = computeSheetGeometry(strips([0, 1], [2]), "per-column", 1, true);
    expect(perColumn.cols).toBe(2);
    expect(perColumn.rows).toBe(2);
    expect(perColumn.cells).toEqual([
      { col: 0, row: 0, frame: 0 },
      { col: 0, row: 1, frame: 1 },
      { col: 1, row: 0, frame: 2 },
    ]);
  });

  it("packs 40 frames into 6 columns and 7 rows when narrow", () => {
    const frames = Array.from({ length: 40 }, (_, index) => index);
    const packed = computeSheetGeometry(strips(frames), "packed", 1, false);
    expect(packed.cols).toBe(6);
    expect(packed.rows).toBe(7);
    expect(packed.cells).toHaveLength(40);
    expect(packed.cells[6]).toEqual({ col: 0, row: 1, frame: 6 });
    expect(packed.cells[39]).toEqual({ col: 3, row: 6, frame: 39 });
  });

  it("packs wide by rounding the column count up", () => {
    const frames = Array.from({ length: 40 }, (_, index) => index);
    const packed = computeSheetGeometry(strips(frames), "packed", 1, true);
    expect(packed.cols).toBe(7);
    expect(packed.rows).toBe(6);
    expect(packed.cells).toHaveLength(40);
    expect(packed.cells[7]).toEqual({ col: 0, row: 1, frame: 7 });
    expect(packed.cells[39]).toEqual({ col: 4, row: 5, frame: 39 });
    // 1..3 frames: a single column when narrow, two columns when wide.
    expect(computeSheetGeometry(strips([0]), "packed", 1, false)).toMatchObject({ cols: 1, rows: 1 });
    expect(computeSheetGeometry(strips([0]), "packed", 1, true)).toMatchObject({ cols: 1, rows: 1 });
    expect(computeSheetGeometry(strips([0, 1, 2]), "packed", 1, false)).toMatchObject({ cols: 1, rows: 3 });
    expect(computeSheetGeometry(strips([0, 1, 2]), "packed", 1, true)).toMatchObject({ cols: 2, rows: 2 });
  });

  it("sizes fixed lines and columns to fit every frame", () => {
    const frames = [0, 1, 2, 3, 4];
    const rows = computeSheetGeometry(strips(frames), "fixed-rows", 2, true);
    expect(rows.rows).toBe(2);
    expect(rows.cols).toBe(3);
    // Column-major fill: frames run down each column first.
    expect(rows.cells.map((cell) => cell.frame)).toEqual([0, 1, 2, 3, 4]);
    expect(rows.cells[2]).toEqual({ col: 1, row: 0, frame: 2 });
    const cols = computeSheetGeometry(strips(frames), "fixed-cols", 3, true);
    expect(cols.cols).toBe(3);
    expect(cols.rows).toBe(2);
    expect(cols.cells[3]).toEqual({ col: 0, row: 1, frame: 3 });
  });

  it("treats the fixed count as a maximum unless full size is ensured", () => {
    // One frame in a 9-column grid: exact grid when ensured, single cell otherwise.
    const full = computeSheetGeometry(strips([0]), "fixed-cols", 9, true, true);
    expect(full).toMatchObject({ cols: 9, rows: 1 });
    expect(full.cells).toHaveLength(1);
    const maxed = computeSheetGeometry(strips([0]), "fixed-cols", 9, true, false);
    expect(maxed).toMatchObject({ cols: 1, rows: 1 });
    // Same for lines: 1 frame in 10 lines shrinks to one cell by default.
    const fullRows = computeSheetGeometry(strips([0]), "fixed-rows", 10, true, true);
    expect(fullRows).toMatchObject({ cols: 1, rows: 10 });
    const maxedRows = computeSheetGeometry(strips([0]), "fixed-rows", 10, true);
    expect(maxedRows).toMatchObject({ cols: 1, rows: 1 });
    // Partial grids still round up the open side in both modes.
    expect(computeSheetGeometry(strips([0, 1, 2]), "fixed-cols", 5, true, true)).toMatchObject({
      cols: 5,
      rows: 1,
    });
    expect(computeSheetGeometry(strips([0, 1, 2]), "fixed-cols", 5, true, false)).toMatchObject({
      cols: 3,
      rows: 1,
    });
  });

  it("rejects empty strips and bad fixed counts", () => {
    expect(() => computeSheetGeometry([], "line", 1, true)).toThrow(/at least one frame/);
    expect(() => computeSheetGeometry(strips([]), "packed", 1, true)).toThrow(/at least one frame/);
    expect(() => computeSheetGeometry(strips([0]), "fixed-rows", 0, true)).toThrow(/line count/);
    expect(() => computeSheetGeometry(strips([0]), "fixed-cols", -2, true)).toThrow(/column count/);
    expect(() => computeSheetGeometry(strips([0]), "fixed-rows", Number.NaN, true)).toThrow(/line count/);
  });

  it("blits frames side by side with exact pixels", () => {
    const geometry = computeSheetGeometry(strips([0, 1]), "line", 1, true);
    const frames = new Map([
      [0, solidFrame(2, 2, 10)],
      [1, solidFrame(2, 2, 200)],
    ]);
    const sheet = composeSheet(frames, geometry, 2, 2);
    expect(sheet.width).toBe(4);
    expect(sheet.height).toBe(2);
    // Left frame pixels.
    expect(Array.from(sheet.buffer.slice(0, 4))).toEqual([10, 10, 10, 255]);
    // Right frame pixels start at x=2.
    expect(Array.from(sheet.buffer.slice(8, 12))).toEqual([200, 200, 200, 255]);
  });

  it("leaves ragged cells transparent", () => {
    const geometry = computeSheetGeometry(strips([0, 1], [2]), "per-line", 1, true);
    const frames = new Map([
      [0, solidFrame(1, 1, 10)],
      [1, solidFrame(1, 1, 20)],
      [2, solidFrame(1, 1, 30)],
    ]);
    const sheet = composeSheet(frames, geometry, 1, 1);
    expect(sheet.width).toBe(2);
    expect(sheet.height).toBe(2);
    expect(Array.from(sheet.buffer)).toEqual([
      10, 10, 10, 255, 20, 20, 20, 255,
      30, 30, 30, 255, 0, 0, 0, 0,
    ]);
  });

  it("rejects missing or mis-sized frame pixels", () => {
    const geometry = computeSheetGeometry(strips([0, 1]), "line", 1, true);
    expect(() => composeSheet(new Map([[0, solidFrame(2, 2, 1)]]), geometry, 2, 2)).toThrow(
      /Missing pixels/,
    );
    expect(() =>
      composeSheet(
        new Map([
          [0, solidFrame(2, 2, 1)],
          [1, solidFrame(3, 3, 1)],
        ]),
        geometry,
        2,
        2,
      ),
    ).toThrow(/Invalid pixels/);
    expect(() => composeSheet(new Map(), geometry, 0, 2)).toThrow(/frame size/);
    expect(() => composeSheet(new Map(), { cols: 0, rows: 1, cells: [] }, 2, 2)).toThrow(/geometry/);
  });

  it("builds the animation-data sidecar with 1-based frames", () => {
    const geometry = computeSheetGeometry(strips([0, 1, 2]), "line", 1, true);
    const data = buildSheetAnimationData({
      sheetWidth: 48,
      sheetHeight: 16,
      frameWidth: 16,
      frameHeight: 16,
      fullWidth: 16,
      fullHeight: 16,
      sheet: "./test-sheet.png",
      cells: geometry.cells,
      animations: [
        {
          name: "walk",
          loop: true,
          pingpong: true,
          reverse: true,
          sequence: [
            { frame: 0, secs: 0.2 },
            { frame: 1, secs: 0.25 },
            { frame: 0, secs: 0.2 },
          ],
        },
      ],
      defaultFrameTime: 0.25,
      frameTimes: { "2": 0.5 },
    });
    expect(data).toEqual({
      default_frame_time: 0.25,
      texture: { w: 48, h: 16 },
      sheet: "./test-sheet.png",
      frames: {
        "1": { x: 0, y: 0, w: 16, h: 16, ox: 0, oy: 0, fw: 16, fh: 16, rotated: false, frame_time: 0.25 },
        "2": { x: 16, y: 0, w: 16, h: 16, ox: 0, oy: 0, fw: 16, fh: 16, rotated: false, frame_time: 0.5 },
        "3": { x: 32, y: 0, w: 16, h: 16, ox: 0, oy: 0, fw: 16, fh: 16, rotated: false, frame_time: 0.25 },
      },
      regions: {},
      animations: {
        walk: {
          name: "walk",
          loop: true,
          pingpong: true,
          reverse: true,
          frames: [
            { frame: 1, secs: 0.2 },
            { frame: 2, secs: 0.25 },
            { frame: 1, secs: 0.2 },
          ],
        },
      },
    });
    expect(() => JSON.parse(JSON.stringify(data))).not.toThrow();
  });

  it("keeps the first cell when a frame repeats and allows empty animations", () => {
    const data = buildSheetAnimationData({
      sheetWidth: 32,
      sheetHeight: 16,
      frameWidth: 16,
      frameHeight: 16,
      fullWidth: 16,
      fullHeight: 16,
      sheet: "./test-sheet.png",
      cells: [
        { col: 0, row: 0, frame: 0 },
        { col: 1, row: 0, frame: 1 },
        { col: 0, row: 1, frame: 0 },
      ],
      animations: [],
      defaultFrameTime: 0.25,
    });
    expect(data.frames).toEqual({
      "1": { x: 0, y: 0, w: 16, h: 16, ox: 0, oy: 0, fw: 16, fh: 16, rotated: false, frame_time: 0.25 },
      "2": { x: 16, y: 0, w: 16, h: 16, ox: 0, oy: 0, fw: 16, fh: 16, rotated: false, frame_time: 0.25 },
    });
    expect(data.regions).toEqual({});
    expect(data.animations).toEqual({});
    expect(data.default_frame_time).toBe(0.25);
  });

  it("rejects degenerate frame sizes for the sidecar", () => {
    expect(() =>
      buildSheetAnimationData({
        sheetWidth: 16,
        sheetHeight: 16,
        frameWidth: 0,
        frameHeight: 16,
        fullWidth: 16,
        fullHeight: 16,
        sheet: "./test-sheet.png",
        cells: [],
        animations: [],
        defaultFrameTime: 0.25,
      }),
    ).toThrow(/frame size/);
  });

  it("stores per-frame crop offsets in the sidecar, defaulting to zero", () => {
    const geometry = computeSheetGeometry(strips([0, 1]), "line", 1, true);
    const data = buildSheetAnimationData({
      sheetWidth: 32,
      sheetHeight: 16,
      frameWidth: 16,
      frameHeight: 16,
      fullWidth: 16,
      fullHeight: 16,
      sheet: "./test-sheet.png",
      cells: geometry.cells,
      animations: [],
      offsets: { "1": { ox: 3, oy: 4 }, "2": { ox: 3, oy: 4 } },
      defaultFrameTime: 0.2,
      frameTimes: { "1": 0.75 },
    });
    expect(data.frames).toEqual({
      "1": { x: 0, y: 0, w: 16, h: 16, ox: 3, oy: 4, fw: 16, fh: 16, rotated: false, frame_time: 0.75 },
      "2": { x: 16, y: 0, w: 16, h: 16, ox: 3, oy: 4, fw: 16, fh: 16, rotated: false, frame_time: 0.2 },
    });
    expect(data.default_frame_time).toBe(0.2);
  });

  it("emits crop offsets and the rotation flag on every frame for every layout", () => {
    const geometries: GnumarusSheetCell[][] = [
      computeSheetGeometry(strips([0, 1]), "line", 1, true).cells,
      computeSheetGeometry(strips([0, 1]), "column", 1, true).cells,
      computeSheetGeometry(strips([0, 1], [2]), "per-line", 1, true).cells,
      computeSheetGeometry(strips([0, 1], [2]), "per-column", 1, true).cells,
      computeSheetGeometry(strips([0, 1, 2]), "packed", 1, true).cells,
      computeSheetGeometry(strips([0, 1]), "fixed-rows", 2, true).cells,
      computeSheetGeometry(strips([0, 1]), "fixed-cols", 2, true).cells,
    ];
    for (const cells of geometries) {
      // No trim at all: offsets default to zero and nothing is rotated.
      const plain = buildSheetAnimationData({
        sheetWidth: 64,
        sheetHeight: 64,
        frameWidth: 16,
        frameHeight: 16,
        fullWidth: 16,
        fullHeight: 16,
        sheet: "./test-sheet.png",
        cells,
        animations: [],
        defaultFrameTime: 0.25,
      });
      expect(Object.keys(plain.frames).length).toBeGreaterThan(0);
      expect(plain.default_frame_time).toBe(0.25);
      for (const entry of Object.values(plain.frames)) {
        expect(entry).toEqual({ x: entry.x, y: entry.y, w: entry.w, h: entry.h, ox: 0, oy: 0, fw: 16, fh: 16, rotated: false, frame_time: 0.25 });
      }
      // Partial offsets: listed frames keep theirs, the rest default to zero.
      const firstKey = String((cells[0]?.frame ?? 0) + 1);
      const offset = buildSheetAnimationData({
        sheetWidth: 64,
        sheetHeight: 64,
        frameWidth: 16,
        frameHeight: 16,
        fullWidth: 16,
        fullHeight: 16,
        sheet: "./test-sheet.png",
        cells,
        animations: [],
        offsets: { [firstKey]: { ox: 5, oy: 7 } },
        defaultFrameTime: 0.25,
      });
      expect(offset.frames[firstKey]).toMatchObject({ ox: 5, oy: 7, rotated: false });
      for (const [key, entry] of Object.entries(offset.frames)) {
        if (key !== firstKey) {
          expect(entry).toMatchObject({ ox: 0, oy: 0, rotated: false });
        }
      }
    }
    // Individually trimmed sheets flag each frame, rotated or not.
    const packed = buildPackedSheetAnimationData({
      sheetWidth: 70,
      sheetHeight: 60,
      fullWidth: 64,
      fullHeight: 64,
      sheet: "./test-sheet.png",
      placements: [
        { frame: 0, x: 0, y: 0, w: 60, h: 10, ox: 2, oy: 3, rotated: false },
        { frame: 1, x: 0, y: 10, w: 60, h: 10, ox: 4, oy: 5, rotated: true },
      ],
      animations: [],
      defaultFrameTime: 0.25,
    });
    expect(packed.frames).toEqual({
      "1": { x: 0, y: 0, w: 60, h: 10, ox: 2, oy: 3, fw: 64, fh: 64, rotated: false, frame_time: 0.25 },
      "2": { x: 0, y: 10, w: 60, h: 10, ox: 4, oy: 5, fw: 64, fh: 64, rotated: true, frame_time: 0.25 },
    });
    expect(packed.default_frame_time).toBe(0.25);
    expect(packed.frames["1"]).toMatchObject({ fw: 64, fh: 64 });
    expect(packed.frames["2"]).toMatchObject({ fw: 64, fh: 64 });
    expect(packed.regions).toEqual({});
  });

  it("emits the pre-trim full frame size independently of the trimmed rects", () => {
    // Uniform-style trim: the grid rects are smaller than the full items.
    const trimmed = buildSheetAnimationData({
      sheetWidth: 20,
      sheetHeight: 10,
      frameWidth: 10,
      frameHeight: 5,
      fullWidth: 16,
      fullHeight: 16,
      sheet: "./test-sheet.png",
      cells: [
        { col: 0, row: 0, frame: 0 },
        { col: 1, row: 0, frame: 1 },
      ],
      animations: [],
      offsets: { "1": { ox: 3, oy: 4 }, "2": { ox: 3, oy: 4 } },
      defaultFrameTime: 0.25,
    });
    expect(trimmed.frames["1"]).toMatchObject({ w: 10, h: 5, ox: 3, oy: 4, fw: 16, fh: 16 });
    // Margin math restores the full box on every side: 3 + 10 + 3 == 16.
    const entry = trimmed.frames["1"] as { w: number; h: number; ox: number; oy: number; fw: number; fh: number };
    expect({ fw: entry.fw, fh: entry.fh }).toEqual({ fw: 16, fh: 16 });
    expect(entry.ox + entry.w).toBeLessThanOrEqual(16);
    expect(entry.oy + entry.h).toBeLessThanOrEqual(16);
    const packed = buildPackedSheetAnimationData({
      sheetWidth: 12,
      sheetHeight: 6,
      fullWidth: 16,
      fullHeight: 16,
      sheet: "./test-sheet.png",
      placements: [{ frame: 0, x: 0, y: 0, w: 10, h: 5, ox: 3, oy: 4, rotated: false }],
      animations: [],
      defaultFrameTime: 0.25,
    });
    expect(packed.frames["1"]).toMatchObject({ w: 10, h: 5, ox: 3, oy: 4, fw: 16, fh: 16 });
    expect(() =>
      buildSheetAnimationData({
        sheetWidth: 16,
        sheetHeight: 16,
        frameWidth: 16,
        frameHeight: 16,
        fullWidth: 0,
        fullHeight: 16,
        sheet: "./test-sheet.png",
        cells: [],
        animations: [],
        defaultFrameTime: 0.25,
      }),
    ).toThrow(/full frame size/);
    expect(() =>
      buildPackedSheetAnimationData({
        sheetWidth: 16,
        sheetHeight: 16,
        fullWidth: 16,
        fullHeight: -2,
        sheet: "./test-sheet.png",
        placements: [],
        animations: [],
        defaultFrameTime: 0.25,
      }),
    ).toThrow(/full frame size/);
  });

  it("pads smaller items to a common grid cell with top-left content", () => {
    const small = solidFrame(2, 1, 200);
    const same = padSheetPixels(small, 2, 1, 2, 1);
    expect(same.pixels).toBe(small);
    const padded = padSheetPixels(small, 2, 1, 4, 3);
    expect(padded.width).toBe(4);
    expect(padded.height).toBe(3);
    expect(Array.from(padded.pixels.slice(0, 8))).toEqual([200, 200, 200, 255, 200, 200, 200, 255]);
    expect(Array.from(padded.pixels.slice(8, 12))).toEqual([0, 0, 0, 0]);
    expect(Array.from(padded.pixels.slice(16, 20))).toEqual([0, 0, 0, 0]);
    expect(() => padSheetPixels(small, 2, 1, 1, 1)).toThrow(/pad target/);
    expect(() => padSheetPixels(new Uint8ClampedArray(4), 2, 1, 2, 1)).toThrow(/padding/);
  });

  it("splits frame and region slots into sidecar sections", () => {
    // Slots 0-1 are frames (repeats collapse), slots 2-3 are regions.
    const resolve = (slot: number): { section: "frames" | "regions"; key: string } => {
      if (slot === 2) {
        return { section: "regions", key: "Head" };
      }
      if (slot === 3) {
        return { section: "regions", key: "Body" };
      }
      return { section: "frames", key: String(slot + 1) };
    };
    const data = buildSheetAnimationData({
      sheetWidth: 64,
      sheetHeight: 32,
      frameWidth: 16,
      frameHeight: 16,
      fullWidth: 16,
      fullHeight: 16,
      sheet: "./test-sheet.png",
      cells: [
        { col: 0, row: 0, frame: 0 },
        { col: 1, row: 0, frame: 1 },
        { col: 2, row: 0, frame: 0 },
        { col: 3, row: 0, frame: 2 },
        { col: 0, row: 1, frame: 3 },
      ],
      animations: [],
      resolve,
      defaultFrameTime: 0.5,
    });
    expect(data.frames).toEqual({
      "1": { x: 0, y: 0, w: 16, h: 16, ox: 0, oy: 0, fw: 16, fh: 16, rotated: false, frame_time: 0.5 },
      "2": { x: 16, y: 0, w: 16, h: 16, ox: 0, oy: 0, fw: 16, fh: 16, rotated: false, frame_time: 0.5 },
    });
    expect(data.default_frame_time).toBe(0.5);
    expect(data.regions).toEqual({
      Head: { x: 48, y: 0, w: 16, h: 16, ox: 0, oy: 0, fw: 16, fh: 16, rotated: false },
      Body: { x: 0, y: 16, w: 16, h: 16, ox: 0, oy: 0, fw: 16, fh: 16, rotated: false },
    });
    const packed = buildPackedSheetAnimationData({
      sheetWidth: 32,
      sheetHeight: 32,
      fullWidth: 16,
      fullHeight: 16,
      sheet: "./test-sheet.png",
      placements: [
        { frame: 0, x: 0, y: 0, w: 10, h: 10, ox: 1, oy: 2, rotated: false },
        { frame: 2, x: 10, y: 0, w: 8, h: 6, ox: 3, oy: 4, rotated: true },
      ],
      animations: [],
      resolve,
      defaultFrameTime: 0.5,
    });
    expect(packed.frames).toEqual({
      "1": { x: 0, y: 0, w: 10, h: 10, ox: 1, oy: 2, fw: 16, fh: 16, rotated: false, frame_time: 0.5 },
    });
    expect(packed.default_frame_time).toBe(0.5);
    expect(packed.regions).toEqual({
      Head: { x: 10, y: 0, w: 8, h: 6, ox: 3, oy: 4, fw: 16, fh: 16, rotated: true },
    });
  });
});

/** Opaque rect frame: transparent everywhere except [x0..x1]x[y0..y1]. */
function rectFrame(width: number, height: number, x0: number, y0: number, x1: number, y1: number): Uint8ClampedArray {
  const pixels = new Uint8ClampedArray(width * height * 4);
  for (let y = y0; y <= y1; y += 1) {
    for (let x = x0; x <= x1; x += 1) {
      const offset = (y * width + x) * 4;
      pixels[offset] = 255;
      pixels[offset + 1] = 255;
      pixels[offset + 2] = 255;
      pixels[offset + 3] = 255;
    }
  }
  return pixels;
}

/** Packing invariant: every rect inside the bin and pairwise disjoint. */
function expectValidPacking(packing: GnumarusSheetPacking, rects: Array<{ frame: number; w: number; h: number }>): void {
  expect(packing.placements).toHaveLength(rects.length);
  const byFrame = new Map(packing.placements.map((placement) => [placement.frame, placement]));
  for (const rect of rects) {
    const placement = byFrame.get(rect.frame);
    expect(placement).toBeDefined();
    expect(placement?.w).toBe(rect.w);
    expect(placement?.h).toBe(rect.h);
    expect(placement?.x).toBeGreaterThanOrEqual(0);
    expect(placement?.y).toBeGreaterThanOrEqual(0);
    expect((placement?.x ?? 0) + (placement?.w ?? 0)).toBeLessThanOrEqual(packing.width);
    expect((placement?.y ?? 0) + (placement?.h ?? 0)).toBeLessThanOrEqual(packing.height);
  }
  for (let i = 0; i < packing.placements.length; i += 1) {
    for (let j = i + 1; j < packing.placements.length; j += 1) {
      const a = packing.placements[i] as { x: number; y: number; w: number; h: number };
      const b = packing.placements[j] as { x: number; y: number; w: number; h: number };
      const overlap =
        a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
      expect(overlap).toBe(false);
    }
  }
}

describe("GnumarusSpritesheetTrim", () => {
  it("finds the tight box of non-transparent pixels", () => {
    expect(frameContentBox(new Uint8ClampedArray(10 * 10 * 4), 10, 10)).toBeNull();
    expect(frameContentBox(solidFrame(10, 10, 7), 10, 10)).toEqual({ x: 0, y: 0, w: 10, h: 10 });
    expect(frameContentBox(rectFrame(10, 10, 2, 3, 2, 3), 10, 10)).toEqual({ x: 2, y: 3, w: 1, h: 1 });
    expect(frameContentBox(rectFrame(10, 10, 1, 2, 4, 6), 10, 10)).toEqual({ x: 1, y: 2, w: 4, h: 5 });
    // A single transparent hole does not split the box.
    const pixels = solidFrame(4, 4, 9);
    pixels[(1 * 4 + 1) * 4 + 3] = 0;
    expect(frameContentBox(pixels, 4, 4)).toEqual({ x: 0, y: 0, w: 4, h: 4 });
    expect(() => frameContentBox(new Uint8ClampedArray(8), 2, 2)).toThrow(/Invalid pixels/);
  });

  it("unions content boxes across frames for uniform trim", () => {
    // The spec example: 100x100 project, frame one opaque from (1,1) to
    // (98,98), frame two opaque from (50,50) to (98,98). The smallest crop
    // holding both is 98x98 at offset (1,1).
    const first = frameContentBox(rectFrame(100, 100, 1, 1, 98, 98), 100, 100);
    const second = frameContentBox(rectFrame(100, 100, 50, 50, 98, 98), 100, 100);
    expect(first).toEqual({ x: 1, y: 1, w: 98, h: 98 });
    expect(second).toEqual({ x: 50, y: 50, w: 49, h: 49 });
    expect(uniformCropBox([first, second], 100, 100)).toEqual({ x: 1, y: 1, w: 98, h: 98 });
    // Transparent frames contribute nothing; all-empty keeps the frame.
    expect(uniformCropBox([null, second], 100, 100)).toEqual({ x: 50, y: 50, w: 49, h: 49 });
    expect(uniformCropBox([null, null], 100, 100)).toEqual({ x: 0, y: 0, w: 100, h: 100 });
    expect(() => uniformCropBox([], 0, 100)).toThrow(/frame size/);
  });

  it("crops full-frame pixels to a box with exact bytes", () => {
    const pixels = rectFrame(10, 10, 1, 2, 4, 6);
    const cropped = cropPixels(pixels, 10, { x: 1, y: 2, w: 4, h: 5 });
    expect(cropped).toHaveLength(4 * 5 * 4);
    expect(Array.from(cropped.slice(0, 4))).toEqual([255, 255, 255, 255]);
    expect(() => cropPixels(pixels, 10, { x: 8, y: 8, w: 4, h: 4 })).toThrow(/crop box/);
    expect(() => cropPixels(new Uint8ClampedArray(10), 10, { x: 0, y: 0, w: 1, h: 1 })).toThrow(/pixels/);
  });

  it("packs four squares into their optimal 20x20 texture", () => {
    const rects = [0, 1, 2, 3].map((frame) => ({ frame, w: 10, h: 10 }));
    const packing = packSheetRects(rects);
    expect(packing.width * packing.height).toBe(400);
    expectValidPacking(packing, rects);
  });

  it("packs the two uniform-trim frames without overlap", () => {
    const rects = [
      { frame: 0, w: 98, h: 98 },
      { frame: 1, w: 49, h: 49 },
    ];
    const packing = packSheetRects(rects);
    expectValidPacking(packing, rects);
    const area = packing.width * packing.height;
    expect(area).toBeLessThanOrEqual(98 * 196);
    expect(area).toBeGreaterThanOrEqual(98 * 98 + 49 * 49);
  });

  it("never packs worse than a shelf and stays deterministic", () => {
    const rects = [
      { frame: 0, w: 60, h: 20 },
      { frame: 1, w: 30, h: 40 },
      { frame: 2, w: 25, h: 25 },
      { frame: 3, w: 10, h: 70 },
      { frame: 4, w: 45, h: 15 },
    ];
    const shelfArea = 60 * (20 + 40 + 25 + 70 + 15);
    const packing = packSheetRects(rects);
    expectValidPacking(packing, rects);
    expect(packing.width * packing.height).toBeLessThanOrEqual(shelfArea);
    expect(packSheetRects(rects)).toEqual(packing);
  });

  it("packs 200 rects inside the time budget with a valid result", () => {
    let seed = 123456789;
    const next = (max: number): number => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return 1 + (seed % max);
    };
    const rects = Array.from({ length: 200 }, (_, frame) => ({ frame, w: next(120), h: next(120) }));
    const started = Date.now();
    const packing = packSheetRects(rects, 1500);
    expect(Date.now() - started).toBeLessThan(2000);
    expectValidPacking(packing, rects);
  });

  it("rejects bad pack rects and handles the empty set", () => {
    expect(packSheetRects([])).toEqual({ width: 0, height: 0, placements: [] });
    expect(() => packSheetRects([{ frame: 0, w: 0, h: 5 }])).toThrow(/pack rect/);
    expect(() => packSheetRects([{ frame: 0, w: 2.5, h: 5 }])).toThrow(/pack rect/);
  });

  it("blits packed crops at their placements", () => {
    const packing = packSheetRects([
      { frame: 0, w: 2, h: 1 },
      { frame: 1, w: 1, h: 2 },
    ]);
    const frames = new Map([
      { frame: 0, entry: { pixels: solidFrame(2, 1, 10), w: 2, h: 1 } },
      { frame: 1, entry: { pixels: solidFrame(1, 2, 200), w: 1, h: 2 } },
    ].map(({ frame, entry }) => [frame, entry] as const));
    const sheet = composePackedSheet(frames, packing);
    expect(sheet.width).toBe(packing.width);
    expect(sheet.height).toBe(packing.height);
    // Every placed pixel round-trips through the texture.
    for (const placement of packing.placements) {
      const entry = frames.get(placement.frame) as { pixels: Uint8ClampedArray; w: number; h: number };
      for (let y = 0; y < placement.h; y += 1) {
        for (let x = 0; x < placement.w; x += 1) {
          const expected = Array.from(entry.pixels.slice((y * placement.w + x) * 4, (y * placement.w + x) * 4 + 4));
          const actual = Array.from(
            sheet.buffer.slice(
              ((placement.y + y) * sheet.width + placement.x + x) * 4,
              ((placement.y + y) * sheet.width + placement.x + x) * 4 + 4,
            ),
          );
          expect(actual).toEqual(expected);
        }
      }
    }
    expect(() => composePackedSheet(new Map(), packing)).toThrow(/Missing pixels/);
    expect(() => composePackedSheet(frames, { width: 0, height: 4, placements: [] })).toThrow(/packed spritesheet size/);
  });

  it("builds the packed sidecar with per-frame sizes and offsets", () => {
    const data = buildPackedSheetAnimationData({
      sheetWidth: 147,
      sheetHeight: 98,
      fullWidth: 100,
      fullHeight: 100,
      sheet: "./test-sheet.png",
      placements: [
        { frame: 0, x: 0, y: 0, w: 98, h: 98, ox: 1, oy: 1, rotated: false },
        { frame: 1, x: 98, y: 0, w: 49, h: 49, ox: 50, oy: 50, rotated: false },
      ],
      animations: [{ name: "spin", loop: true, pingpong: false, reverse: false, sequence: [{ frame: 1, secs: 0.5 }, { frame: 0, secs: 0.5 }] }],
      defaultFrameTime: 0.25,
      frameTimes: { "2": 1.5 },
    });
    expect(data.texture).toEqual({ w: 147, h: 98 });
    expect(data.sheet).toBe("./test-sheet.png");
    expect(data.frames["1"]).toMatchObject({ fw: 100, fh: 100 });
    expect(data.frames["2"]).toMatchObject({ fw: 100, fh: 100 });
    expect(data.frames).toEqual({
      "1": { x: 0, y: 0, w: 98, h: 98, ox: 1, oy: 1, fw: 100, fh: 100, rotated: false, frame_time: 0.25 },
      "2": { x: 98, y: 0, w: 49, h: 49, ox: 50, oy: 50, fw: 100, fh: 100, rotated: false, frame_time: 1.5 },
    });
    expect(data.default_frame_time).toBe(0.25);
    expect(data.animations.spin).toMatchObject({ name: "spin", loop: true, pingpong: false, reverse: false });
    expect(data.animations.spin?.frames).toEqual([
      { frame: 2, secs: 0.5 },
      { frame: 1, secs: 0.5 },
    ]);
    expect(() =>
      buildPackedSheetAnimationData({ sheetWidth: 0, sheetHeight: 8, fullWidth: 8, fullHeight: 8, sheet: "./test-sheet.png", placements: [], animations: [], defaultFrameTime: 0.25 }),
    ).toThrow(
      /packed spritesheet size/,
    );
  });

  it("rotates pixels 90 degrees clockwise exactly", () => {
    // 2x3 source with distinct red values: rotation yields 3x2.
    const pixels = new Uint8ClampedArray([
      1, 0, 0, 255, 2, 0, 0, 255,
      3, 0, 0, 255, 4, 0, 0, 255,
      5, 0, 0, 255, 6, 0, 0, 255,
    ]);
    const turned = rotatePixels90CW(pixels, 2, 3);
    expect(turned.width).toBe(3);
    expect(turned.height).toBe(2);
    expect(Array.from(turned.pixels).filter((_, index) => index % 4 === 0)).toEqual([5, 3, 1, 6, 4, 2]);
    for (const value of Array.from(turned.pixels).filter((_, index) => index % 4 === 3)) {
      expect(value).toBe(255);
    }
    // Four quarter turns round-trip to the original bytes.
    let roundTrip: { pixels: Uint8ClampedArray; width: number; height: number } = { pixels, width: 2, height: 3 };
    for (let i = 0; i < 4; i += 1) {
      roundTrip = rotatePixels90CW(roundTrip.pixels, roundTrip.width, roundTrip.height);
    }
    expect(roundTrip.width).toBe(2);
    expect(roundTrip.height).toBe(3);
    expect(Array.from(roundTrip.pixels)).toEqual(Array.from(pixels));
    const single = rotatePixels90CW(new Uint8ClampedArray([9, 8, 7, 255]), 1, 1);
    expect([single.width, single.height]).toEqual([1, 1]);
    expect(Array.from(single.pixels)).toEqual([9, 8, 7, 255]);
    expect(() => rotatePixels90CW(new Uint8ClampedArray(8), 2, 2)).toThrow(/rotation/);
  });

  it("packs complementary bars smaller with rotation allowed", () => {
    const rects = [
      { frame: 0, w: 60, h: 10 },
      { frame: 1, w: 10, h: 60 },
    ];
    const turned = packSheetRects(rects, 2000, true);
    expectValidPacking(turned, [
      { frame: 0, w: 60, h: 10 },
      { frame: 1, w: 60, h: 10 },
    ]);
    // Both bars share one 60x20 texture: one of them must be rotated.
    expect(turned.width * turned.height).toBe(1200);
    expect(turned.placements.filter((placement) => placement.rotated)).toHaveLength(1);
    const straight = packSheetRects(rects);
    expect(straight.placements.every((placement) => !placement.rotated)).toBe(true);
    expect(straight.width * straight.height).toBeGreaterThan(1200);
    expectValidPacking(straight, rects);
    // Rotation never changes square placements.
    const squares = packSheetRects(
      [0, 1, 2, 3].map((frame) => ({ frame, w: 10, h: 10 })),
      2000,
      true,
    );
    expect(squares.width * squares.height).toBe(400);
    expect(squares.placements.every((placement) => !placement.rotated)).toBe(true);
    // Deterministic with rotation on.
    expect(packSheetRects(rects, 2000, true)).toEqual(turned);
  });

  it("blits rotated placements transposed and flags them in the sidecar", () => {
    const packing = packSheetRects(
      [
        { frame: 0, w: 60, h: 10 },
        { frame: 1, w: 10, h: 60 },
      ],
      2000,
      true,
    );
    expect(packing.width * packing.height).toBe(1200);
    const frames = new Map([
      [0, { pixels: solidFrame(60, 10, 10), w: 60, h: 10 }],
      // Tall crop stored pre-rotation; the packer turned it into 60x10.
      [1, { pixels: solidFrame(10, 60, 200), w: 10, h: 60 }],
    ]);
    const sheet = composePackedSheet(frames, packing);
    expect(sheet.width).toBe(packing.width);
    expect(sheet.height).toBe(packing.height);
    // Every texture pixel round-trips from its (possibly rotated) source.
    for (const placement of packing.placements) {
      const entry = frames.get(placement.frame) as { pixels: Uint8ClampedArray; w: number; h: number };
      const source = placement.rotated ? rotatePixels90CW(entry.pixels, entry.w, entry.h).pixels : entry.pixels;
      for (let y = 0; y < placement.h; y += 1) {
        for (let x = 0; x < placement.w; x += 1) {
          const expected = Array.from(source.slice((y * placement.w + x) * 4, (y * placement.w + x) * 4 + 4));
          const actual = Array.from(
            sheet.buffer.slice(
              ((placement.y + y) * sheet.width + placement.x + x) * 4,
              ((placement.y + y) * sheet.width + placement.x + x) * 4 + 4,
            ),
          );
          expect(actual).toEqual(expected);
        }
      }
    }
    const data = buildPackedSheetAnimationData({
      sheetWidth: packing.width,
      sheetHeight: packing.height,
      fullWidth: 60,
      fullHeight: 60,
      sheet: "./test-sheet.png",
      placements: packing.placements.map((placement) => ({ ...placement, ox: 7, oy: 9 })),
      animations: [],
      defaultFrameTime: 0.25,
    });
    const rotatedFlags = Object.values(data.frames).map((entry) => entry.rotated);
    expect(rotatedFlags.filter(Boolean)).toHaveLength(1);
    expect(rotatedFlags).toHaveLength(2);
    for (const entry of Object.values(data.frames)) {
      expect(entry.frame_time).toBe(0.25);
    }
    expect(data.default_frame_time).toBe(0.25);
    expect(data.frames["1"]).toMatchObject({ fw: 60, fh: 60 });
    expect(data.frames["2"]).toMatchObject({ fw: 60, fh: 60 });
  });
});

describe("GnumarusSpritesheetFrameTimes", () => {
  it("falls back to the project default and skips regions", () => {
    const grid = buildSheetAnimationData({
      sheetWidth: 32,
      sheetHeight: 32,
      frameWidth: 16,
      frameHeight: 16,
      fullWidth: 16,
      fullHeight: 16,
      sheet: "./test-sheet.png",
      cells: [
        { col: 0, row: 0, frame: 0 },
        { col: 1, row: 0, frame: 1 },
        { col: 0, row: 1, frame: 2 },
      ],
      animations: [],
      resolve: (slot) => (slot === 2 ? { section: "regions", key: "Head" } : { section: "frames", key: String(slot + 1) }),
      defaultFrameTime: 0.25,
      frameTimes: { "2": 1 },
    });
    expect(grid.default_frame_time).toBe(0.25);
    expect(grid.frames["1"]).toMatchObject({ frame_time: 0.25 });
    expect(grid.frames["2"]).toMatchObject({ frame_time: 1 });
    expect(grid.regions["Head"]).not.toHaveProperty("frame_time");
    const packed = buildPackedSheetAnimationData({
      sheetWidth: 32,
      sheetHeight: 32,
      fullWidth: 16,
      fullHeight: 16,
      sheet: "./test-sheet.png",
      placements: [{ frame: 4, x: 0, y: 0, w: 10, h: 10, ox: 0, oy: 0, rotated: false }],
      animations: [],
      defaultFrameTime: 0.5,
    });
    expect(packed.default_frame_time).toBe(0.5);
    expect(packed.frames["5"]).toMatchObject({ frame_time: 0.5 });
  });

  it("rejects a non-finite default frame time", () => {
    expect(() =>
      buildSheetAnimationData({
        sheetWidth: 16,
        sheetHeight: 16,
        frameWidth: 16,
        frameHeight: 16,
        fullWidth: 16,
        fullHeight: 16,
        sheet: "./test-sheet.png",
        cells: [],
        animations: [],
        defaultFrameTime: Number.NaN,
      }),
    ).toThrow(/default frame time/);
    expect(() =>
      buildPackedSheetAnimationData({ sheetWidth: 16, sheetHeight: 16, fullWidth: 16, fullHeight: 16, sheet: "./test-sheet.png", placements: [], animations: [], defaultFrameTime: Number.POSITIVE_INFINITY }),
    ).toThrow(/default frame time/);
  });
});

describe("GnumarusSheetDebugCorners", () => {
  it("paints one solid corner pixel per corner", () => {
    const pixels = new Uint8ClampedArray(4 * 3 * 4);
    paintSheetDebugCorners(pixels, 4, 3);
    const at = (x: number, y: number): number[] => Array.from(pixels.slice((y * 4 + x) * 4, (y * 4 + x) * 4 + 4));
    expect(at(0, 0)).toEqual([0, 0, 255, 255]);
    expect(at(3, 0)).toEqual([255, 0, 0, 255]);
    expect(at(0, 2)).toEqual([0, 255, 0, 255]);
    expect(at(3, 2)).toEqual([255, 255, 0, 255]);
    // Interior pixels stay untouched (transparent here).
    expect(at(1, 1)).toEqual([0, 0, 0, 0]);
  });

  it("resolves overlaps in paint order on degenerate sizes", () => {
    const single = new Uint8ClampedArray(4);
    paintSheetDebugCorners(single, 1, 1);
    expect(Array.from(single)).toEqual([255, 255, 0, 255]);
    const wide = new Uint8ClampedArray(2 * 1 * 4);
    paintSheetDebugCorners(wide, 2, 1);
    const left = Array.from(wide.slice(0, 4));
    const right = Array.from(wide.slice(4, 8));
    expect(left).toEqual([0, 255, 0, 255]);
    expect(right).toEqual([255, 255, 0, 255]);
  });

  it("corners rotate along with the frame", () => {
    const pixels = new Uint8ClampedArray(4 * 2 * 4);
    paintSheetDebugCorners(pixels, 4, 2);
    const turned = rotatePixels90CW(pixels, 4, 2);
    expect(turned.width).toBe(2);
    expect(turned.height).toBe(4);
    const at = (x: number, y: number): number[] =>
      Array.from(turned.pixels.slice((y * turned.width + x) * 4, (y * turned.width + x) * 4 + 4));
    // 90 CW: old TL->TR, TR->BR, BL->TL, BR->BL.
    expect(at(1, 0)).toEqual([0, 0, 255, 255]);
    expect(at(1, 3)).toEqual([255, 0, 0, 255]);
    expect(at(0, 0)).toEqual([0, 255, 0, 255]);
    expect(at(0, 3)).toEqual([255, 255, 0, 255]);
  });

  it("rejects invalid buffers", () => {
    expect(() => paintSheetDebugCorners(new Uint8ClampedArray(4), 0, 1)).toThrow(/debug corners/);
    expect(() => paintSheetDebugCorners(new Uint8ClampedArray(4), 2, 1)).toThrow(/debug corners/);
  });
});

describe("GnumarusSheetGutters", () => {
  function rgba(pixels: Uint8ClampedArray, w: number, x: number, y: number): number[] {
    const at = (y * w + x) * 4;
    return [pixels[at] as number, pixels[at + 1] as number, pixels[at + 2] as number, pixels[at + 3] as number];
  }

  it("duplicates edges and corners outward", () => {
    const src = new Uint8ClampedArray([
      255, 0, 0, 255, 0, 255, 0, 255,
      0, 0, 255, 255, 255, 255, 255, 255,
    ]);
    const out = extrudeRectPixels(src, 2, 2);
    expect(out.width).toBe(4);
    expect(out.height).toBe(4);
    // Corners duplicate diagonally, edges duplicate straight out.
    const rows: string[] = [];
    for (let y = 0; y < 4; y += 1) {
      let row = "";
      for (let x = 0; x < 4; x += 1) {
        const [r, g, b] = rgba(out.pixels, 4, x, y);
        row += r === 255 && g === 0 && b === 0 ? "R" : r === 0 && g === 255 ? "G" : r === 0 && g === 0 ? "B" : "W";
      }
      rows.push(row);
    }
    expect(rows).toEqual(["RRGG", "RRGG", "BBWW", "BBWW"]);
    // 1px content becomes a uniform 3x3 block.
    const single = extrudeRectPixels(new Uint8ClampedArray([9, 8, 7, 255]), 1, 1);
    expect(single.width).toBe(3);
    expect(Array.from(single.pixels)).toEqual(Array(9).fill([9, 8, 7, 255]).flat());
    expect(() => extrudeRectPixels(new Uint8ClampedArray(4), 0, 2)).toThrow(/extrude/);
    expect(() => extrudeRectPixels(new Uint8ClampedArray(8), 1, 1)).toThrow(/extrude/);
  });

  it("pads only the selected sides with transparency", () => {
    const src = solidFrame(2, 1, 200);
    const padded = padRectMargins(src, 2, 1, { right: true, bottom: true });
    expect([padded.width, padded.height]).toEqual([3, 2]);
    expect(rgba(padded.pixels, 3, 0, 0)[3]).toBe(255);
    expect(rgba(padded.pixels, 3, 2, 0)[3]).toBe(0);
    expect(rgba(padded.pixels, 3, 0, 1)[3]).toBe(0);
    const none = padRectMargins(src, 2, 1, {});
    expect([none.width, none.height]).toEqual([2, 1]);
    expect(Array.from(none.pixels)).toEqual(Array.from(src));
    const all = padRectMargins(src, 2, 1, { left: true, top: true, right: true, bottom: true });
    expect([all.width, all.height]).toEqual([4, 3]);
    expect(rgba(all.pixels, 4, 1, 1)[0]).toBe(200);
    expect(rgba(all.pixels, 4, 0, 0)[3]).toBe(0);
    expect(() => padRectMargins(new Uint8ClampedArray(4), 0, 1, { right: true })).toThrow(/pad/);
  });

  it("crops trailing columns and rows", () => {
    const src = solidFrame(4, 3, 10);
    const cropped = cropSheetTrailing(src, 4, 3, 1, 1);
    expect([cropped.width, cropped.height]).toEqual([3, 2]);
    expect(cropped.buffer.length).toBe(3 * 2 * 4);
    const kept = cropSheetTrailing(src, 4, 3, 0, 0);
    expect([kept.width, kept.height]).toEqual([4, 3]);
    expect(() => cropSheetTrailing(src, 4, 3, 4, 0)).toThrow(/trailing crop/);
    expect(() => cropSheetTrailing(src, 4, 3, 0, 3)).toThrow(/trailing crop/);
  });

  it("adds a 1px transparent border around the sheet", () => {
    const src = solidFrame(2, 1, 10);
    const out = addSheetBorder(src, 2, 1);
    expect([out.width, out.height]).toEqual([4, 3]);
    expect(rgba(out.buffer, 4, 0, 0)[3]).toBe(0);
    expect(rgba(out.buffer, 4, 1, 1)[0]).toBe(10);
    expect(rgba(out.buffer, 4, 3, 2)[3]).toBe(0);
    expect(() => addSheetBorder(new Uint8ClampedArray(4), 0, 1)).toThrow(/border/);
  });

  it("keeps rotated packed crops consistent through extrude and pad", () => {
    // Pack the inflated rects (content + 1px extrude + 1px pad): the
    // complementary bars still turn one placement.
    const packing = packSheetRects(
      [
        { frame: 0, w: 63, h: 13 },
        { frame: 1, w: 13, h: 63 },
      ],
      2000,
      true,
    );
    expect(packing.placements.filter((placement) => placement.rotated)).toHaveLength(1);
    const expanded = new Map<number, { pixels: Uint8ClampedArray; w: number; h: number }>([
      [0, { pixels: solidFrame(60, 10, 10), w: 60, h: 10 }],
      [1, { pixels: solidFrame(10, 60, 200), w: 10, h: 60 }],
    ]);
    // Extrude, then pad where rotation moves it under the trailing crop.
    const placements = packing.placements.map((placement) => {
      const entry = expanded.get(placement.frame) as { pixels: Uint8ClampedArray; w: number; h: number };
      const extruded = extrudeRectPixels(entry.pixels, entry.w, entry.h);
      const padded = placement.rotated
        ? padRectMargins(extruded.pixels, extruded.width, extruded.height, { right: true, top: true })
        : padRectMargins(extruded.pixels, extruded.width, extruded.height, { right: true, bottom: true });
      return { ...placement, entry: padded };
    });
    const frames = new Map(
      placements.map((placement) => {
        const entry = (placement as unknown as { entry: { pixels: Uint8ClampedArray; width: number; height: number } }).entry;
        return [placement.frame, { pixels: entry.pixels, w: entry.width, h: entry.height }];
      }),
    );
    const sheet = composePackedSheet(
      frames,
      { ...packing, placements: placements.map(({ entry, ...rest }) => rest) },
    );
    expect([sheet.width, sheet.height]).toEqual([packing.width, packing.height]);
    // Opaque pixels are exactly the two extruded blocks (pad stays transparent).
    let opaque = 0;
    for (let i = 3; i < sheet.buffer.length; i += 4) {
      if ((sheet.buffer[i] as number) !== 0) {
        opaque += 1;
      }
    }
    expect(opaque).toBe((60 + 2) * (10 + 2) + (10 + 2) * (60 + 2));
    // Content sits one gutter pixel inside every placement, rotated or not.
    for (const placement of placements) {
      const expected = placement.frame === 0 ? 10 : 200;
      const at = ((placement.y + 1) * sheet.width + (placement.x + 1)) * 4;
      expect(sheet.buffer[at]).toBe(expected);
    }
  });

  it("offsets content inside pitched grid cells", () => {
    const geometry = computeSheetGeometry(strips([0, 1]), "line", 1, true);
    const data = buildSheetAnimationData({
      sheetWidth: 140,
      sheetHeight: 70,
      frameWidth: 64,
      frameHeight: 64,
      fullWidth: 64,
      fullHeight: 64,
      sheet: "./test-sheet.png",
      pitchX: 67,
      pitchY: 67,
      contentInset: 2,
      cells: geometry.cells,
      animations: [],
      defaultFrameTime: 0.25,
    });
    expect(data.frames["1"]).toMatchObject({ x: 2, y: 2, w: 64, h: 64 });
    expect(data.frames["2"]).toMatchObject({ x: 69, y: 2, w: 64, h: 64 });
    expect(data.texture).toEqual({ w: 140, h: 70 });
    expect(() =>
      buildSheetAnimationData({
        sheetWidth: 64,
        sheetHeight: 64,
        frameWidth: 64,
        frameHeight: 64,
        fullWidth: 64,
        fullHeight: 64,
        sheet: "./test-sheet.png",
        pitchX: 10,
        cells: geometry.cells,
        animations: [],
        defaultFrameTime: 0.25,
      }),
    ).toThrow(/pitch/);
    expect(() =>
      buildSheetAnimationData({
        sheetWidth: 64,
        sheetHeight: 64,
        frameWidth: 64,
        frameHeight: 64,
        fullWidth: 64,
        fullHeight: 64,
        sheet: "./test-sheet.png",
        contentInset: 99,
        cells: geometry.cells,
        animations: [],
        defaultFrameTime: 0.25,
      }),
    ).toThrow(/inset/);
  });

  it("counts inner padding as part of the fragment", () => {
    const geometry = computeSheetGeometry(strips([0, 1]), "line", 1, true);
    const data = buildSheetAnimationData({
      sheetWidth: 140,
      sheetHeight: 68,
      frameWidth: 64,
      frameHeight: 64,
      fullWidth: 64,
      fullHeight: 64,
      sheet: "./test-sheet.png",
      innerPad: 1,
      pitchX: 68,
      pitchY: 68,
      contentInset: 1,
      cells: geometry.cells,
      animations: [],
      defaultFrameTime: 0.25,
    });
    // A 64px fragment becomes 66px with a transparent 1px ring inside;
    // the rect origin shifts out by one so the content stays anchored.
    expect(data.frames["1"]).toMatchObject({ x: 1, y: 1, w: 66, h: 66, ox: -1, oy: -1 });
    expect(data.frames["2"]).toMatchObject({ x: 69, y: 1, w: 66, h: 66, ox: -1, oy: -1 });
    expect(data.texture).toEqual({ w: 140, h: 68 });
    expect(() =>
      buildSheetAnimationData({
        sheetWidth: 16,
        sheetHeight: 16,
        frameWidth: 16,
        frameHeight: 16,
        fullWidth: 16,
        fullHeight: 16,
        sheet: "./test-sheet.png",
        innerPad: 2,
        cells: geometry.cells,
        animations: [],
        defaultFrameTime: 0.25,
      }),
    ).toThrow(/inner padding/);
  });
});
