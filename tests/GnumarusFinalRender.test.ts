import { describe, expect, it } from "vitest";
import { createPixelBuffer, setPixel } from "../src/canvas/GnumarusPixelBuffer";
import { IDENTITY_LAYER_TRANSFORM } from "../src/canvas/GnumarusViewportMath";
import {
  compositeFinalImage,
  compositeLayersAt,
  compositeLayersAtProjectPoint,
  parseExportBackgroundType,
  resolveExportBackground,
  type GnumarusExportBackgroundRequest,
} from "../src/preview/GnumarusFinalRender";

describe("GnumarusFinalRender", () => {
  it("renders transparent for empty layers", () => {
    const flat = compositeFinalImage(2, 2, []);
    expect(flat.length).toBe(16);
    expect(Array.from(flat)).toEqual(new Array(16).fill(0));
  });

  it("flattens a single opaque pixel", () => {
    const buffer = createPixelBuffer(2, 2);
    setPixel(buffer, 2, 2, 0, 0, { r: 255, g: 0, b: 0, a: 255 });
    const flat = compositeFinalImage(2, 2, [
      { width: 2, height: 2, buffer, transform: { ...IDENTITY_LAYER_TRANSFORM }, visible: true, opacity: 1 },
    ]);
    expect(flat[0]).toBe(255);
    expect(flat[3]).toBe(255);
    expect(flat[4]).toBe(0);
    expect(flat[7]).toBe(0);
  });

  it("skips hidden layers and respects opacity", () => {
    const red = createPixelBuffer(1, 1);
    setPixel(red, 1, 1, 0, 0, { r: 255, g: 0, b: 0, a: 255 });
    const blue = createPixelBuffer(1, 1);
    setPixel(blue, 1, 1, 0, 0, { r: 0, g: 0, b: 255, a: 255 });
    const hidden = compositeFinalImage(1, 1, [
      { width: 1, height: 1, buffer: red, transform: { ...IDENTITY_LAYER_TRANSFORM }, visible: true, opacity: 1 },
      { width: 1, height: 1, buffer: blue, transform: { ...IDENTITY_LAYER_TRANSFORM }, visible: false, opacity: 1 },
    ]);
    expect(hidden[0]).toBe(255);
    const half = compositeFinalImage(1, 1, [
      { width: 1, height: 1, buffer: red, transform: { ...IDENTITY_LAYER_TRANSFORM }, visible: true, opacity: 1 },
      { width: 1, height: 1, buffer: blue, transform: { ...IDENTITY_LAYER_TRANSFORM }, visible: true, opacity: 0.5 },
    ]);
    expect(half[0]).toBe(128);
    expect(half[2]).toBe(128);
    expect(half[3]).toBe(255);
  });

  it("offsets layers by transform", () => {
    const buffer = createPixelBuffer(2, 2);
    setPixel(buffer, 2, 2, 0, 0, { r: 255, g: 0, b: 0, a: 255 });
    const flat = compositeFinalImage(4, 4, [
      {
        width: 2,
        height: 2,
        buffer,
        transform: { ...IDENTITY_LAYER_TRANSFORM, x: 1 },
        visible: true,
        opacity: 1,
      },
    ]);
    const at = (x: number, y: number): number => (y * 4 + x) * 4;
    expect(flat[at(2, 1)]).toBe(255);
    expect(flat[at(1, 1)]).toBe(0);
  });

  it("fills solid backgrounds opaquely under layers", () => {
    const buffer = createPixelBuffer(2, 2);
    setPixel(buffer, 2, 2, 1, 1, { r: 255, g: 0, b: 0, a: 255 });
    const flat = compositeFinalImage(
      2,
      2,
      [
        { width: 2, height: 2, buffer, transform: { ...IDENTITY_LAYER_TRANSFORM }, visible: true, opacity: 1 },
      ],
      { mode: "solid", checkerMode: "image", sizeX: 16, sizeY: 16, colorA: "#000000", colorB: "#ffffff", color: "#00ff00" },
    );
    const at = (x: number, y: number): number => (y * 2 + x) * 4;
    expect(Array.from(flat.subarray(at(0, 0), at(0, 0) + 4))).toEqual([0, 255, 0, 255]);
    expect(Array.from(flat.subarray(at(1, 1), at(1, 1) + 4))).toEqual([255, 0, 0, 255]);
  });

  it("blends layers before compositing the background underneath", () => {
    const bottom = new Uint8ClampedArray([128, 128, 128, 128]);
    const top = new Uint8ClampedArray([200, 200, 200, 255]);
    const layers = [
      { width: 1, height: 1, buffer: bottom, transform: { ...IDENTITY_LAYER_TRANSFORM }, visible: true, opacity: 1 },
      { width: 1, height: 1, buffer: top, transform: { ...IDENTITY_LAYER_TRANSFORM }, visible: true, opacity: 1, blend: "darken" as const },
    ];
    const transparent = compositeFinalImage(1, 1, layers);
    expect(Array.from(transparent)).toEqual([164, 164, 164, 255]);
    // Opaque background is applied only after the layer blend, so it cannot
    // become the Darken backdrop and change a fully opaque result.
    const withBackground = compositeFinalImage(1, 1, layers, {
      mode: "solid",
      checkerMode: "image",
      sizeX: 16,
      sizeY: 16,
      colorA: "#000000",
      colorB: "#ffffff",
      color: "#949494",
    });
    expect(Array.from(withBackground)).toEqual([164, 164, 164, 255]);
  });

  it("draws matching image-space checkerboard squares", () => {
    const flat = compositeFinalImage(4, 4, [], {
      mode: "checkerboard",
      checkerMode: "image",
      sizeX: 2,
      sizeY: 2,
      colorA: "#ffffff",
      colorB: "#000000",
      color: "#808080",
    });
    const at = (x: number, y: number): number => (y * 4 + x) * 4;
    // Matches the canvas shader (origin at the bottom): top-left is B, top row alternates every 2px.
    expect(Array.from(flat.subarray(at(0, 0), at(0, 0) + 3))).toEqual([0, 0, 0]);
    expect(Array.from(flat.subarray(at(2, 0), at(2, 0) + 3))).toEqual([255, 255, 255]);
    expect(Array.from(flat.subarray(at(0, 3), at(0, 3) + 3))).toEqual([255, 255, 255]);
    expect(Array.from(flat.subarray(at(2, 3), at(2, 3) + 3))).toEqual([0, 0, 0]);
    expect(flat[at(0, 0) + 3]).toBe(255);
  });

  it("ignores invalid background colors and keeps transparency", () => {
    const flat = compositeFinalImage(2, 2, [], {
      mode: "solid",
      checkerMode: "image",
      sizeX: 16,
      sizeY: 16,
      colorA: "#ffffff",
      colorB: "not-a-color",
      color: "also-bad",
    });
    expect(Array.from(flat)).toEqual(new Array(16).fill(0));
  });

  it("samples one composited pixel without background", () => {
    const red = createPixelBuffer(1, 1);
    setPixel(red, 1, 1, 0, 0, { r: 255, g: 0, b: 0, a: 255 });
    const blue = createPixelBuffer(1, 1);
    setPixel(blue, 1, 1, 0, 0, { r: 0, g: 0, b: 255, a: 255 });
    const layers = [
      { width: 1, height: 1, buffer: red, transform: { ...IDENTITY_LAYER_TRANSFORM }, visible: true, opacity: 1 },
      { width: 1, height: 1, buffer: blue, transform: { ...IDENTITY_LAYER_TRANSFORM }, visible: true, opacity: 0.5 },
    ];
    expect(compositeLayersAt(1, 1, layers, 0, 0)).toEqual({ r: 128, g: 0, b: 128, a: 255 });
    // Matches the full-canvas composite at the same pixel.
    const flat = compositeFinalImage(1, 1, layers);
    expect({ r: flat[0], g: flat[1], b: flat[2], a: flat[3] }).toEqual(
      compositeLayersAt(1, 1, layers, 0, 0),
    );
  });

  it("samples transparency and rejects out-of-canvas pixels", () => {
    expect(compositeLayersAt(2, 2, [], 0, 0)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
    expect(compositeLayersAt(2, 2, [], 2, 0)).toBeNull();
    expect(compositeLayersAt(2, 2, [], 0, 2)).toBeNull();
    expect(compositeLayersAt(2, 2, [], -1, 0)).toBeNull();
    expect(compositeLayersAt(0, 0, [], 0, 0)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  });

  it("skips hidden and fully transparent layers when sampling", () => {
    const red = createPixelBuffer(1, 1);
    setPixel(red, 1, 1, 0, 0, { r: 255, g: 0, b: 0, a: 255 });
    const green = createPixelBuffer(1, 1);
    setPixel(green, 1, 1, 0, 0, { r: 0, g: 255, b: 0, a: 255 });
    expect(
      compositeLayersAt(1, 1, [
        { width: 1, height: 1, buffer: red, transform: { ...IDENTITY_LAYER_TRANSFORM }, visible: true, opacity: 1 },
        { width: 1, height: 1, buffer: green, transform: { ...IDENTITY_LAYER_TRANSFORM }, visible: false, opacity: 1 },
      ], 0, 0),
    ).toEqual({ r: 255, g: 0, b: 0, a: 255 });
    expect(
      compositeLayersAt(1, 1, [
        { width: 1, height: 1, buffer: red, transform: { ...IDENTITY_LAYER_TRANSFORM }, visible: true, opacity: 0 },
      ], 0, 0),
    ).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  });

  it("samples transformed layers at arbitrary points outside project bounds", () => {
    const buffer = createPixelBuffer(2, 2);
    setPixel(buffer, 2, 2, 1, 1, { r: 255, g: 0, b: 0, a: 255 });
    const layers = [
      {
        width: 2,
        height: 2,
        buffer,
        transform: { ...IDENTITY_LAYER_TRANSFORM, x: 10, y: 8 },
        visible: true,
        opacity: 1,
      },
    ];
    expect(compositeLayersAtProjectPoint(2, 2, layers, 10.5, 8.5)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
    // Outside the transformed layer's footprint stays transparent.
    expect(compositeLayersAtProjectPoint(2, 2, layers, 10.5, 10.5)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
    // Same project pixel grid snapping as the in-project sampler.
    expect(compositeLayersAtProjectPoint(2, 2, layers, 10.2, 8.2)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
    expect(compositeLayersAtProjectPoint(2, 2, layers, 9.8, 8.2)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
    expect(compositeLayersAtProjectPoint(2, 2, layers, Number.NaN, 8.5)).toBeNull();
  });

  it("composites opacity, visibility and masks outside project bounds", () => {
    const makeLayer = (
      r: number,
      g: number,
      b: number,
      extra: { visible?: boolean; opacity?: number; masks?: Array<{ width: number; height: number; buffer: Uint8ClampedArray; transform: typeof IDENTITY_LAYER_TRANSFORM; opacity: number }> } = {},
    ) => {
      const buffer = createPixelBuffer(2, 2);
      setPixel(buffer, 2, 2, 1, 1, { r, g, b, a: 255 });
      return {
        width: 2,
        height: 2,
        buffer,
        transform: { ...IDENTITY_LAYER_TRANSFORM, x: 10, y: -6 },
        visible: extra.visible ?? true,
        opacity: extra.opacity ?? 1,
        masks: extra.masks,
      };
    };
    const layers = [
      makeLayer(255, 0, 0),
      makeLayer(0, 0, 255, { opacity: 0.5 }),
      makeLayer(0, 255, 0, { visible: false }),
    ];
    expect(compositeLayersAtProjectPoint(2, 2, layers, 10.5, -5.5)).toEqual({ r: 128, g: 0, b: 128, a: 255 });
    const blackMask = new Uint8ClampedArray(2 * 2 * 4);
    for (let i = 0; i < blackMask.length; i += 4) {
      blackMask[i + 3] = 255;
    }
    const masked = makeLayer(255, 0, 0, {
      masks: [
        {
          width: 2,
          height: 2,
          buffer: blackMask,
          transform: { ...IDENTITY_LAYER_TRANSFORM, x: 10, y: -6 },
          opacity: 1,
        },
      ],
    });
    expect(compositeLayersAtProjectPoint(2, 2, [masked], 10.5, -5.5)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  });
});

describe("layer masks", () => {
  it("white mask shows, black mask hides", async () => {
    const { compositeFinalImage } = await import("../src/preview/GnumarusFinalRender");
    const { IDENTITY_LAYER_TRANSFORM } = await import("../src/canvas/GnumarusViewportMath");
    const red = new Uint8ClampedArray([255, 0, 0, 255]);
    const white = new Uint8ClampedArray([255, 255, 255, 255]);
    const black = new Uint8ClampedArray([0, 0, 0, 255]);
    const base = { width: 1, height: 1, transform: { ...IDENTITY_LAYER_TRANSFORM }, visible: true, opacity: 1 };
    const shown = compositeFinalImage(1, 1, [
      { ...base, buffer: red, masks: [{ width: 1, height: 1, buffer: white, transform: { ...IDENTITY_LAYER_TRANSFORM }, opacity: 1 }] },
    ]);
    expect(Array.from(shown)).toEqual([255, 0, 0, 255]);
    const hidden = compositeFinalImage(1, 1, [
      { ...base, buffer: red, masks: [{ width: 1, height: 1, buffer: black, transform: { ...IDENTITY_LAYER_TRANSFORM }, opacity: 1 }] },
    ]);
    expect(Array.from(hidden)).toEqual([0, 0, 0, 0]);
  });

  it("transparent mask texels are identity and opacity scales the effect", async () => {
    const { compositeFinalImage } = await import("../src/preview/GnumarusFinalRender");
    const { IDENTITY_LAYER_TRANSFORM } = await import("../src/canvas/GnumarusViewportMath");
    const red = new Uint8ClampedArray([255, 0, 0, 255]);
    const clear = new Uint8ClampedArray([0, 0, 0, 0]);
    const black = new Uint8ClampedArray([0, 0, 0, 255]);
    const base = { width: 1, height: 1, transform: { ...IDENTITY_LAYER_TRANSFORM }, visible: true, opacity: 1 };
    const untouched = compositeFinalImage(1, 1, [
      { ...base, buffer: red, masks: [{ width: 1, height: 1, buffer: clear, transform: { ...IDENTITY_LAYER_TRANSFORM }, opacity: 1 }] },
    ]);
    expect(Array.from(untouched)).toEqual([255, 0, 0, 255]);
    const disabled = compositeFinalImage(1, 1, [
      { ...base, buffer: red, masks: [{ width: 1, height: 1, buffer: black, transform: { ...IDENTITY_LAYER_TRANSFORM }, opacity: 0 }] },
    ]);
    expect(Array.from(disabled)).toEqual([255, 0, 0, 255]);
  });

  it("parses the export background type with a project fallback", () => {
    expect(parseExportBackgroundType("solid")).toBe("solid");
    expect(parseExportBackgroundType("checkers")).toBe("checkers");
    expect(parseExportBackgroundType("paper")).toBe("paper");
    expect(parseExportBackgroundType("project")).toBe("project");
    expect(parseExportBackgroundType("nope")).toBe("project");
    expect(parseExportBackgroundType(undefined)).toBe("project");
  });

  it("resolves the export background for legacy and explicit choices", () => {
    const project = {
      mode: "checkerboard",
      checkerMode: "image",
      sizeX: 16,
      sizeY: 16,
      colorA: "#ffffff",
      colorB: "#000000",
      color: "#808080",
    } as const;
    const base: GnumarusExportBackgroundRequest = {
      enabled: false,
      type: "project",
      project: { ...project },
      solidColor: "#ff0000",
      checkerSizeX: 8,
      checkerSizeY: 8,
      checkerColorA: "#00ff00",
      checkerColorB: "#0000ff",
      checkerMode: "image",
    };
    // Unchecked keeps the legacy rule: transparent for alpha formats.
    expect(resolveExportBackground(true, base)).toBeUndefined();
    // ... and the project background otherwise.
    expect(resolveExportBackground(false, base)).toEqual({ ...project });
    // Checked with "project" bakes the canvas background even with alpha.
    expect(resolveExportBackground(true, { ...base, enabled: true })).toEqual({ ...project });
    // Checked with "solid" paints the solid color.
    expect(resolveExportBackground(true, { ...base, enabled: true, type: "solid" })).toEqual({
      ...project,
      mode: "solid",
      color: "#ff0000",
    });
    // Checked with "checkers" paints the custom pattern.
    expect(resolveExportBackground(true, { ...base, enabled: true, type: "checkers" })).toEqual({
      ...project,
      mode: "checkerboard",
      checkerMode: "image",
      sizeX: 8,
      sizeY: 8,
      colorA: "#00ff00",
      colorB: "#0000ff",
    });
    // Invalid colors fall back to the project ones; sizes clamp to 1..128.
    const bad = resolveExportBackground(true, {
      ...base,
      enabled: true,
      type: "checkers",
      checkerColorA: "nope",
      checkerSizeX: 999,
      checkerSizeY: 0,
    });
    expect(bad?.colorA).toBe("#ffffff");
    expect(bad?.colorB).toBe("#0000ff");
    expect(bad?.sizeX).toBe(128);
    expect(bad?.sizeY).toBe(1);
    const badSolid = resolveExportBackground(true, { ...base, enabled: true, type: "solid", solidColor: "zzz" });
    expect(badSolid?.color).toBe("#808080");
    const paperTexture = { width: 2, height: 2, buffer: new Uint8ClampedArray(16).fill(200) };
    const paperBase: GnumarusExportBackgroundRequest = {
      ...base,
      enabled: true,
      type: "paper",
      backgroundPaper: "b",
      paperTextures: {
        a: { width: 1, height: 1, buffer: new Uint8ClampedArray([1, 2, 3, 255]) },
        b: paperTexture,
      },
    };
    expect(resolveExportBackground(true, paperBase)).toEqual({
      ...project,
      mode: "paper",
      paper: paperTexture,
    });
    expect(resolveExportBackground(true, { ...paperBase, paperTextures: null })).toEqual({
      ...project,
      mode: "paper",
      paper: null,
    });
  });

  it("tiles a paper texture repeatedly across the project in final composition", () => {
    const paper = {
      width: 2,
      height: 2,
      buffer: new Uint8ClampedArray([
        10, 20, 30, 255, 40, 50, 60, 255,
        70, 80, 90, 255, 100, 110, 120, 255,
      ]),
    };
    const flat = compositeFinalImage(5, 3, [], {
      mode: "paper",
      checkerMode: "image",
      sizeX: 16,
      sizeY: 16,
      colorA: "#000000",
      colorB: "#ffffff",
      color: "#010203",
      paper,
    });
    const at = (x: number, y: number): number[] => {
      const index = (y * 5 + x) * 4;
      return Array.from(flat.subarray(index, index + 4));
    };
    expect(at(0, 0)).toEqual([10, 20, 30, 255]);
    expect(at(1, 0)).toEqual([40, 50, 60, 255]);
    expect(at(2, 0)).toEqual([10, 20, 30, 255]);
    expect(at(0, 1)).toEqual([70, 80, 90, 255]);
    expect(at(1, 1)).toEqual([100, 110, 120, 255]);
    expect(at(4, 2)).toEqual([10, 20, 30, 255]);
    // Missing texture falls back to the solid backdrop color.
    const fallback = compositeFinalImage(1, 1, [], {
      mode: "paper",
      checkerMode: "image",
      sizeX: 16,
      sizeY: 16,
      colorA: "#000000",
      colorB: "#ffffff",
      color: "#010203",
      paper: null,
    });
    expect(Array.from(fallback)).toEqual([1, 2, 3, 255]);
  });
});
