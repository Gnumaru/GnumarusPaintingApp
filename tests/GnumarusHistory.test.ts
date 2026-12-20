import { describe, expect, it } from "vitest";
import { createPixelBuffer, setPixel } from "../src/canvas/GnumarusPixelBuffer";
import { IDENTITY_LAYER_TRANSFORM } from "../src/canvas/GnumarusViewportMath";
import { GNUMARUS_MODEL3D_DEFAULT_VIEW } from "../src/project/GnumarusProjectFormat";
import {
  applyImageDiff,
  cellTransformKinds,
  computeImageDiff,
  floatingPlacementsEqual,
  floatingTransformKinds,
  GnumarusHistory,
  historyEntryLabelDetail,
  type GnumarusAddedContentSnapshot,
  type GnumarusAddedFrameSnapshot,
  type GnumarusAddedLayerSnapshot,
  type GnumarusFitRecord,
  type GnumarusFloatingPlacement,
  type GnumarusFloatingSnapshot,
  type GnumarusHistoryEntry,
  type GnumarusHistoryNameLookup,
  type GnumarusHistoryLayer,
  type GnumarusReloadRecord,
} from "../src/history/GnumarusHistory";

const BLACK = { r: 0, g: 0, b: 0, a: 255 };

function layerOf(buffer: Uint8ClampedArray): GnumarusHistoryLayer {
  return { buffer, width: 8 };
}

function layerOf4(buffer: Uint8ClampedArray): GnumarusHistoryLayer {
  return { buffer, width: 4 };
}

describe("GnumarusHistory", () => {
  it("computes null diff for identical buffers", async () => {
    const a = createPixelBuffer(8, 8);
    const b = createPixelBuffer(8, 8);
    expect(computeImageDiff(a, b, 8, 8)).toBeNull();
  });

  it("computes a tight bounding-box diff", async () => {
    const before = createPixelBuffer(8, 8);
    const after = createPixelBuffer(8, 8);
    setPixel(after, 8, 8, 2, 3, BLACK);
    setPixel(after, 8, 8, 5, 6, BLACK);
    const diff = computeImageDiff(before, after, 8, 8);
    expect(diff).not.toBeNull();
    expect({ x: diff?.x, y: diff?.y, w: diff?.w, h: diff?.h }).toEqual({ x: 2, y: 3, w: 4, h: 4 });
  });

  it("undoes and redoes a stroke", async () => {
    const buffer = createPixelBuffer(8, 8);
    const stroke = createPixelBuffer(8, 8);
    setPixel(stroke, 8, 8, 1, 1, BLACK);
    setPixel(stroke, 8, 8, 2, 2, BLACK);
    const history = new GnumarusHistory();
    expect(history.canUndo()).toBe(false);
    expect(history.canRedo()).toBe(false);
    const diff = computeImageDiff(buffer, stroke, 8, 8);
    expect(diff).not.toBeNull();
    if (diff === null) {
      throw new Error("expected a diff");
    }
    buffer.set(stroke);
    history.push({ type: "stroke", layerId: "layer0", diff });
    expect(history.canUndo()).toBe(true);

    expect(await history.undo(() => layerOf(buffer), async () => {})).toBe(true);
    expect(computeImageDiff(buffer, createPixelBuffer(8, 8), 8, 8)).toBeNull();
    expect(history.canUndo()).toBe(false);
    expect(history.canRedo()).toBe(true);

    expect(await history.redo(() => layerOf(buffer), async () => {})).toBe(true);
    expect(computeImageDiff(buffer, stroke, 8, 8)).toBeNull();
    expect(history.canUndo()).toBe(true);
    expect(history.canRedo()).toBe(false);

    expect(await history.redo(() => layerOf(buffer), async () => {})).toBe(false);
  });

  it("skips entries whose layer no longer exists", async () => {
    const history = new GnumarusHistory();
    const buffer = createPixelBuffer(8, 8);
    const stroke = createPixelBuffer(8, 8);
    setPixel(stroke, 8, 8, 1, 1, BLACK);
    const diff = computeImageDiff(buffer, stroke, 8, 8);
    if (diff === null) {
      throw new Error("expected a diff");
    }
    history.push({ type: "stroke", layerId: "gone", diff });
    expect(await history.undo(() => null, async () => {})).toBe(false);
    expect(history.canUndo()).toBe(false);
  });

  it("drops redo when a new action is pushed", async () => {
    const history = new GnumarusHistory();
    const empty = createPixelBuffer(4, 4);
    const first = createPixelBuffer(4, 4);
    setPixel(first, 4, 4, 0, 0, BLACK);
    const second = createPixelBuffer(4, 4);
    setPixel(second, 4, 4, 3, 3, BLACK);
    const buffer = createPixelBuffer(4, 4);
    buffer.set(first);
    const diffA = computeImageDiff(empty, first, 4, 4);
    const diffB = computeImageDiff(first, second, 4, 4);
    if (diffA === null || diffB === null) {
      throw new Error("expected diffs");
    }
    history.push({ type: "stroke", layerId: "layer0", diff: diffA });
    await history.undo(() => layerOf4(buffer), async () => {});
    buffer.set(first);
    history.push({ type: "stroke", layerId: "layer0", diff: diffB });
    expect(history.canRedo()).toBe(false);
  });

  it("caps the undo depth", async () => {
    const history = new GnumarusHistory(3);
    const base = createPixelBuffer(4, 4);
    for (let i = 0; i < 5; i += 1) {
      const next = createPixelBuffer(4, 4);
      setPixel(next, 4, 4, i % 4, 0, BLACK);
      const diff = computeImageDiff(base, next, 4, 4);
      if (diff === null) {
        throw new Error("expected a diff");
      }
      history.push({ type: "stroke", layerId: "layer0", diff });
    }
    const buffer = createPixelBuffer(4, 4);
    expect(await history.undo(() => layerOf4(buffer), async () => {})).toBe(true);
    expect(await history.undo(() => layerOf4(buffer), async () => {})).toBe(true);
    expect(await history.undo(() => layerOf4(buffer), async () => {})).toBe(true);
    expect(await history.undo(() => layerOf4(buffer), async () => {})).toBe(false);
  });

  it("applies diff sides directly", async () => {
    const before = createPixelBuffer(4, 4);
    const after = createPixelBuffer(4, 4);
    setPixel(after, 4, 4, 1, 1, BLACK);
    const diff = computeImageDiff(before, after, 4, 4);
    if (diff === null) {
      throw new Error("expected a diff");
    }
    const buffer = createPixelBuffer(4, 4);
    applyImageDiff(buffer, 4, diff, "after");
    expect(computeImageDiff(buffer, after, 4, 4)).toBeNull();
    applyImageDiff(buffer, 4, diff, "before");
    expect(computeImageDiff(buffer, before, 4, 4)).toBeNull();
  });

  it("undoes and redoes a fit with content transforms", async () => {
    const history = new GnumarusHistory();
    let texture = { width: 4, height: 4, buffer: createPixelBuffer(4, 4) };
    setPixel(texture.buffer, 4, 4, 2, 1, BLACK);
    const transforms = new Map<string, { x: number; y: number; rotation: number; flipX: boolean; flipY: boolean; scaleX: number; scaleY: number; skewX: number; skewY: number; rotationX: number; rotationY: number }>();
    transforms.set("content1", { x: 0, y: 0, rotation: 0, flipX: false, flipY: false, scaleX: 1, scaleY: 1, skewX: 0, skewY: 0, rotationX: 0, rotationY: 0 });
    const fitEntry = {
      type: "fit" as const,
      fit: {
        textureId: "tex1",
        beforeWidth: 4,
        beforeHeight: 4,
        beforeBuffer: texture.buffer.slice(),
        afterWidth: 1,
        afterHeight: 1,
        afterBuffer: texture.buffer.subarray((1 * 4 + 2) * 4, (1 * 4 + 2) * 4 + 4).slice(),
        transforms: [
          {
            contentId: "content1",
            before: { x: 0, y: 0, rotation: 0, flipX: false, flipY: false, scaleX: 1, scaleY: 1, skewX: 0, skewY: 0, rotationX: 0, rotationY: 0 },
            after: { x: 0.5, y: -0.5, rotation: 0, flipX: false, flipY: false, scaleX: 1, scaleY: 1, skewX: 0, skewY: 0, rotationX: 0, rotationY: 0 },
          },
        ],
      },
    };
    texture = { width: 1, height: 1, buffer: fitEntry.fit.afterBuffer.slice() };
    transforms.set("content1", { ...fitEntry.fit.transforms[0]!.after });
    history.push(fitEntry);
    const applyFit = (
      textureId: string,
      width: number,
      height: number,
      buffer: Uint8ClampedArray,
      items: Array<{ contentId: string; transform: { x: number } }>,
    ): boolean => {
      if (textureId !== "tex1") {
        return false;
      }
      texture = { width, height, buffer: buffer.slice() };
      for (const item of items) {
        const current = transforms.get(item.contentId);
        if (current !== undefined) {
          transforms.set(item.contentId, { ...current, x: item.transform.x });
        }
      }
      return true;
    };
    expect(await history.undo(() => null, async () => {}, undefined, applyFit)).toBe(true);
    expect(texture).toMatchObject({ width: 4, height: 4 });
    expect(transforms.get("content1")).toMatchObject({ x: 0 });
    expect(await history.redo(() => null, async () => {}, undefined, applyFit)).toBe(true);
    expect(texture).toMatchObject({ width: 1, height: 1 });
    expect(transforms.get("content1")).toMatchObject({ x: 0.5 });
  });

  it("undoes and redoes a merge", async () => {
    const layers = new Map<string, Uint8ClampedArray>();
    layers.set("lower", createPixelBuffer(4, 4));
    const upperBuffer = createPixelBuffer(4, 4);
    setPixel(upperBuffer, 4, 4, 1, 1, BLACK);
    const find = (id: string) => {
      const buffer = layers.get(id);
      return buffer === undefined ? null : { buffer, width: 4 };
    };
    const history = new GnumarusHistory();
    const lowerDiff = computeImageDiff(
      layers.get("lower") ?? createPixelBuffer(4, 4),
      upperBuffer,
      4,
      4,
    );
    history.push({
      type: "merge",
      merge: {
        lowerLayerId: "lower",
        lowerDiff,
        upper: {
          id: "upper",
          name: "Upper",
          textureName: "Texture 9",
          visible: true,
          locked: false,
          opacity: 1,
          width: 4,
          height: 4,
          transform: { x: 0, y: 0, rotation: 0, flipX: false, flipY: false, scaleX: 1, scaleY: 1, skewX: 0, skewY: 0, rotationX: 0, rotationY: 0 },
          lockedChannels: { r: false, g: false, b: false, a: false },
      blend: "normal",
          parentId: null,
          isMask: false,
          stackIndex: 1,
          buffer: upperBuffer,
          cells: [{ frame: 0, content: "content9" }],
          detachedContents: ["content7"],
        },
        removedLayer: true,
        dissociatedCell: null,
        associatedCell: null,
        textureLink: null,
      },
    });
    layers.get("lower")?.set(upperBuffer);
    layers.delete("upper");

    expect(await history.undo(find, (snapshot) => layers.set(snapshot.id, snapshot.buffer))).toBe(true);
    expect(layers.has("upper")).toBe(true);
    expect(computeImageDiff(layers.get("lower") ?? createPixelBuffer(4, 4), createPixelBuffer(4, 4), 4, 4)).toBeNull();

    expect(history.canRedo()).toBe(true);
    expect(
      await history.redo(find, (id) => {
        layers.delete(id);
      }),
    ).toBe(true);
    expect(layers.has("upper")).toBe(false);
    expect(computeImageDiff(layers.get("lower") ?? createPixelBuffer(4, 4), upperBuffer, 4, 4)).toBeNull();
  });

  it("undoes and redoes a keep-layer merge by re-associating the cell", async () => {
    const lower = createPixelBuffer(4, 4);
    const cells = new Map<string, string>();
    const history = new GnumarusHistory();
    const target = createPixelBuffer(4, 4);
    setPixel(target, 4, 4, 1, 1, BLACK);
    const lowerDiff = computeImageDiff(lower, target, 4, 4);
    expect(lowerDiff).not.toBeNull();
    history.push({
      type: "merge",
      merge: {
        lowerLayerId: "lower",
        lowerDiff,
        removedLayer: false,
        dissociatedCell: { layer: "upper", frame: 2, content: "content9" },
        associatedCell: null,
        textureLink: null,
        upper: {
          id: "upper",
          name: "Upper",
          textureName: "Texture 9",
          visible: true,
          locked: false,
          opacity: 1,
          width: 4,
          height: 4,
          transform: { x: 0, y: 0, rotation: 0, flipX: false, flipY: false, scaleX: 1, scaleY: 1, skewX: 0, skewY: 0, rotationX: 0, rotationY: 0 },
          lockedChannels: { r: false, g: false, b: false, a: false },
      blend: "normal",
          parentId: null,
          isMask: false,
          stackIndex: 1,
          buffer: createPixelBuffer(4, 4),
          cells: [
            { frame: 0, content: "content9" },
            { frame: 2, content: "content9" },
          ],
          detachedContents: [],
        },
      },
    });
    const find = () => ({ buffer: lower, width: 4 });
    const associate = (layerId: string, frame: number, contentId: string): boolean => {
      cells.set(`${layerId}\n${frame}`, contentId);
      return true;
    };
    const dissociate = (layerId: string, frame: number): boolean => {
      const key = `${layerId}\n${frame}`;
      if (!cells.has(key)) {
        return false;
      }
      cells.delete(key);
      return true;
    };
    lower.set(target);
    cells.delete("upper\n2");

    expect(await history.undo(find, async () => {}, undefined, undefined, associate)).toBe(true);
    expect(computeImageDiff(lower, createPixelBuffer(4, 4), 4, 4)).toBeNull();
    expect(cells.get("upper\n2")).toBe("content9");

    expect(history.canRedo()).toBe(true);
    expect(await history.redo(find, async () => {}, undefined, undefined, dissociate)).toBe(true);
    expect(computeImageDiff(lower, target, 4, 4)).toBeNull();
    expect(cells.has("upper\n2")).toBe(false);
  });

  it("undoes and redoes a relink merge with associated cell and texture link", async () => {
    const lower = createPixelBuffer(4, 4);
    const cells = new Map<string, string>();
    const textures = new Map<string, string | null>([
      ["content9", null],
      ["contentLower", "texLower"],
    ]);
    const history = new GnumarusHistory();
    history.push({
      type: "merge",
      merge: {
        lowerLayerId: "lower",
        lowerDiff: null,
        removedLayer: false,
        dissociatedCell: { layer: "upper", frame: 1, content: "content9" },
        associatedCell: { layer: "lower", frame: 1, content: "content9" },
        textureLink: { contentId: "contentLower", before: null, after: "texUpper" },
        upper: {
          id: "upper",
          name: "Upper",
          textureName: "Texture 9",
          visible: true,
          locked: false,
          opacity: 1,
          width: 4,
          height: 4,
          transform: { x: 0, y: 0, rotation: 0, flipX: false, flipY: false, scaleX: 1, scaleY: 1, skewX: 0, skewY: 0, rotationX: 0, rotationY: 0 },
          lockedChannels: { r: false, g: false, b: false, a: false },
      blend: "normal",
          parentId: null,
          isMask: false,
          stackIndex: 1,
          buffer: createPixelBuffer(4, 4),
          cells: [{ frame: 0, content: "content9" }],
          detachedContents: [],
        },
      },
    });
    const find = () => ({ buffer: lower, width: 4 });
    const associate = (layerId: string, frame: number, contentId: string): boolean => {
      cells.set(`${layerId}\n${frame}`, contentId);
      return true;
    };
    const dissociate = (layerId: string, frame: number): boolean => {
      const key = `${layerId}\n${frame}`;
      if (!cells.has(key)) {
        return false;
      }
      cells.delete(key);
      return true;
    };
    const setTexture = (contentId: string, textureId: string | null): boolean => {
      if (!textures.has(contentId)) {
        return false;
      }
      textures.set(contentId, textureId);
      return true;
    };
    cells.delete("upper\n1");
    cells.set("lower\n1", "content9");
    textures.set("contentLower", "texUpper");

    expect(await history.undo(find, async () => {}, undefined, undefined, associate, dissociate, setTexture)).toBe(true);
    expect(cells.get("upper\n1")).toBe("content9");
    expect(cells.has("lower\n1")).toBe(false);
    expect(textures.get("contentLower")).toBeNull();

    expect(history.canRedo()).toBe(true);
    expect(await history.redo(find, async () => {}, undefined, undefined, dissociate, associate, setTexture)).toBe(true);
    expect(cells.has("upper\n1")).toBe(false);
    expect(cells.get("lower\n1")).toBe("content9");
    expect(textures.get("contentLower")).toBe("texUpper");
  });

  it("tracks depths and reports evictions", async () => {
    const history = new GnumarusHistory(2);
    expect(history.undoDepth()).toBe(0);
    expect(history.redoDepth()).toBe(0);
    const entry = {
      type: "stroke" as const,
      layerId: "layer0",
      diff: { x: 0, y: 0, w: 1, h: 1, before: new Uint8ClampedArray(4), after: new Uint8ClampedArray(4) },
    };
    expect(history.push(entry)).toBe(0);
    expect(history.undoDepth()).toBe(1);
    expect(history.push(entry)).toBe(0);
    expect(history.undoDepth()).toBe(2);
    expect(history.push(entry)).toBe(1);
    expect(history.undoDepth()).toBe(2);
  });

  it("undoes a fit batch in reverse and redoes it in order", async () => {
    const fitRecord = (textureId: string): GnumarusFitRecord => ({
      textureId,
      beforeWidth: 4,
      beforeHeight: 4,
      beforeBuffer: createPixelBuffer(4, 4),
      afterWidth: 1,
      afterHeight: 1,
      afterBuffer: createPixelBuffer(1, 1),
      transforms: [{ contentId: `content${textureId}`, before: { ...IDENTITY_LAYER_TRANSFORM }, after: { ...IDENTITY_LAYER_TRANSFORM } }],
    });
    const history = new GnumarusHistory();
    const calls: string[] = [];
    const applyFit = (textureId: string, width: number, height: number): boolean => {
      calls.push(`${textureId}:${width}x${height}`);
      return true;
    };
    const findLayer = (): null => null;
    const noop = (): void => {};
    history.push({ type: "fitBatch", fits: [fitRecord("texA"), fitRecord("texB")] });
    expect(await history.undo(findLayer, noop, undefined, applyFit)).toBe(true);
    expect(calls).toEqual(["texB:4x4", "texA:4x4"]);
    expect(await history.redo(findLayer, noop, undefined, applyFit)).toBe(true);
    expect(calls).toEqual(["texB:4x4", "texA:4x4", "texA:1x1", "texB:1x1"]);
    expect(history.canUndo()).toBe(true);
    expect(history.canRedo()).toBe(false);
  });

  it("skips a fit batch when no texture applies", async () => {
    const history = new GnumarusHistory();
    const fit = {
      textureId: "gone",
      beforeWidth: 4,
      beforeHeight: 4,
      beforeBuffer: createPixelBuffer(4, 4),
      afterWidth: 1,
      afterHeight: 1,
      afterBuffer: createPixelBuffer(1, 1),
      transforms: [],
    };
    history.push({ type: "fitBatch", fits: [fit] });
    expect(await history.undo(() => null, async () => {}, undefined, () => false)).toBe(false);
    expect(history.canUndo()).toBe(false);
  });

  it("undoes a reload batch in reverse and redoes it in order", async () => {
    const reload = (textureId: string): { textureId: string; width: number; height: number; beforeBuffer: Uint8ClampedArray; afterBuffer: Uint8ClampedArray } => ({
      textureId,
      width: 4,
      height: 4,
      beforeBuffer: createPixelBuffer(4, 4),
      afterBuffer: createPixelBuffer(4, 4),
    });
    const history = new GnumarusHistory();
    const calls: string[] = [];
    const applyFit = (textureId: string, width: number, height: number): boolean => {
      calls.push(`${textureId}:${width}x${height}`);
      return true;
    };
    const findLayer = (): null => null;
    const noop = (): void => {};
    history.push({ type: "reloadBatch", reloads: [reload("texA"), reload("texB")] });
    expect(await history.undo(findLayer, noop, undefined, applyFit)).toBe(true);
    expect(calls).toEqual(["texB:4x4", "texA:4x4"]);
    expect(await history.redo(findLayer, noop, undefined, applyFit)).toBe(true);
    expect(calls).toEqual(["texB:4x4", "texA:4x4", "texA:4x4", "texB:4x4"]);
    expect(history.canUndo()).toBe(true);
    expect(history.canRedo()).toBe(false);
  });

  it("skips a reload batch when no texture applies", async () => {
    const history = new GnumarusHistory();
    history.push({
      type: "reloadBatch",
      reloads: [
        { textureId: "gone", width: 4, height: 4, beforeBuffer: createPixelBuffer(4, 4), afterBuffer: createPixelBuffer(4, 4) },
      ],
    });
    expect(await history.undo(() => null, async () => {}, undefined, () => false)).toBe(false);
    expect(history.canUndo()).toBe(false);
  });

  it("undoes and redoes a layer creation", async () => {
    const history = new GnumarusHistory();
    const layers = new Set<string>(["layer0"]);
    const snapshot: GnumarusAddedLayerSnapshot = {
      id: "layer1",
      name: "L2",
      visible: true,
      locked: false,
      opacity: 1,
      blend: "normal" as const,
      width: 4,
      height: 4,
      lockedChannels: { r: false, g: false, b: false, a: false },
      parentId: null as string | null,
      isMask: false,
      stackIndex: 1,
      prevActiveLayerId: "layer0" as string | null,
    };
    layers.add("layer1");
    history.push({ type: "addLayer", addLayer: snapshot });
    const calls: string[] = [];
    const applyAddedLayer = (entry: GnumarusAddedLayerSnapshot, remove: boolean): boolean => {
      calls.push(`${entry.id}:${remove ? "remove" : "reinsert"}`);
      if (remove) {
        if (!layers.has(entry.id)) {
          return false;
        }
        layers.delete(entry.id);
        return true;
      }
      if (layers.has(entry.id)) {
        return false;
      }
      layers.add(entry.id);
      return true;
    };
    const undoArgs = undefined;
    expect(await history.undo(() => null, async () => {}, undoArgs, undoArgs, undoArgs, undoArgs, undoArgs, undoArgs, undoArgs, undoArgs, undoArgs, undoArgs, applyAddedLayer, undefined)).toBe(true);
    expect(layers.has("layer1")).toBe(false);
    expect(calls).toEqual(["layer1:remove"]);
    expect(await history.redo(() => null, async () => {}, undoArgs, undoArgs, undoArgs, undoArgs, undoArgs, undoArgs, undoArgs, undoArgs, undoArgs, undoArgs, applyAddedLayer, undefined)).toBe(true);
    expect(layers.has("layer1")).toBe(true);
    expect(calls).toEqual(["layer1:remove", "layer1:reinsert"]);
    // Redo refuses when the id is already taken.
    history.push({ type: "addLayer", addLayer: snapshot });
    expect(await history.undo(() => null, async () => {}, undoArgs, undoArgs, undoArgs, undoArgs, undoArgs, undoArgs, undoArgs, undoArgs, undoArgs, undoArgs, applyAddedLayer, undefined)).toBe(true);
    expect(layers.has("layer1")).toBe(false);
    layers.add("layer1");
    expect(await history.redo(() => null, async () => {}, undoArgs, undoArgs, undoArgs, undoArgs, undoArgs, undoArgs, undoArgs, undoArgs, undoArgs, undoArgs, applyAddedLayer, undefined)).toBe(false);
  });

  it("skips undoing a layer creation when the layer is gone", async () => {
    const history = new GnumarusHistory();
    history.push({
      type: "addLayer",
      addLayer: {
        id: "gone",
        name: "Gone",
        visible: true,
        locked: false,
        opacity: 1,
        blend: "normal" as const,
        width: 4,
        height: 4,
        lockedChannels: { r: false, g: false, b: false, a: false },
        parentId: null,
        isMask: false,
        stackIndex: 0,
        prevActiveLayerId: null,
      },
    });
    expect(await history.undo(() => null, async () => {}, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, () => false, undefined)).toBe(false);
    expect(history.canUndo()).toBe(false);
  });

  it("undoes and redoes a frame creation", async () => {
    const history = new GnumarusHistory();
    let frames = 3;
    const snapshot = { frame: 1, name: "F2", frameCount: 3, prevFrame: 0 };
    history.push({ type: "addFrame", addFrame: snapshot });
    const calls: string[] = [];
    const applyAddedFrame = (entry: GnumarusAddedFrameSnapshot, remove: boolean): boolean => {
      calls.push(`${entry.frame}:${remove ? "remove" : "reinsert"}`);
      if (remove) {
        frames -= 1;
        return true;
      }
      frames += 1;
      return true;
    };
    const undoArgs = undefined;
    expect(await history.undo(() => null, async () => {}, undoArgs, undoArgs, undoArgs, undoArgs, undoArgs, undoArgs, undoArgs, undoArgs, undoArgs, undoArgs, undoArgs, applyAddedFrame)).toBe(true);
    expect(frames).toBe(2);
    expect(calls).toEqual(["1:remove"]);
    expect(await history.redo(() => null, async () => {}, undoArgs, undoArgs, undoArgs, undoArgs, undoArgs, undoArgs, undoArgs, undoArgs, undoArgs, undoArgs, undoArgs, applyAddedFrame)).toBe(true);
    expect(frames).toBe(3);
    expect(calls).toEqual(["1:remove", "1:reinsert"]);
  });

  it("skips undoing a frame creation after structural drift", async () => {
    const history = new GnumarusHistory();
    history.push({ type: "addFrame", addFrame: { frame: 1, name: "F2", frameCount: 3, prevFrame: 0 } });
    // Engine-level validation rejects stale indices, surfaced here as false.
    const applyAddedFrame = (): boolean => false;
    expect(await history.undo(() => null, async () => {}, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, applyAddedFrame)).toBe(false);
    expect(history.canUndo()).toBe(false);
  });

  it("undoes and redoes a cell materialization", async () => {
    const history = new GnumarusHistory();
    const snapshot: GnumarusAddedContentSnapshot = {
      contentId: "c1",
      contentName: "C1",
      textureId: "t1",
      textureName: "t1",
      textureWidth: 4,
      textureHeight: 4,
      layerId: "layer0",
      frame: 0,
      createdContent: true,
    };
    history.push({ type: "addContent", addContent: snapshot });
    const calls: string[] = [];
    const applyAddedContent = (entry: GnumarusAddedContentSnapshot, remove: boolean): boolean => {
      calls.push(`${entry.contentId}:${remove ? "remove" : "recreate"}`);
      return true;
    };
    const none = undefined;
    expect(
      await history.undo(() => null, async () => {}, none, none, none, none, none, none, none, none, none, none, none, none, applyAddedContent),
    ).toBe(true);
    expect(calls).toEqual(["c1:remove"]);
    expect(
      await history.redo(() => null, async () => {}, none, none, none, none, none, none, none, none, none, none, none, none, applyAddedContent),
    ).toBe(true);
    expect(calls).toEqual(["c1:remove", "c1:recreate"]);
  });

  it("undoes and redoes a text creation", async () => {
    const history = new GnumarusHistory();
    history.push({
      type: "addText",
      addText: {
        textId: "t1",
        textName: "Text 1",
        document: { html: "<div>Text</div>" },
        contentId: "c1",
        contentName: "C1",
        createdContent: true,
        layerId: "layer0",
        frame: 0,
      },
    });
    const calls: string[] = [];
    const applyAddedText = (snapshot: { textId: string }, remove: boolean): boolean => {
      calls.push(`${snapshot.textId}:${remove ? "remove" : "recreate"}`);
      return true;
    };
    const none = undefined;
    expect(
      await history.undo(() => null, async () => {}, none, none, none, none, none, none, none, none, none, none, none, none, none, none, none, none, none, applyAddedText),
    ).toBe(true);
    expect(calls).toEqual(["t1:remove"]);
    expect(
      await history.redo(() => null, async () => {}, none, none, none, none, none, none, none, none, none, none, none, none, none, none, none, none, none, applyAddedText),
    ).toBe(true);
    expect(calls).toEqual(["t1:remove", "t1:recreate"]);
  });

  it("skips a text creation without an applier", async () => {
    const history = new GnumarusHistory();
    history.push({
      type: "addText",
      addText: {
        textId: "t1",
        textName: "",
        document: { html: "<div>Text</div>" },
        contentId: null,
        contentName: null,
        createdContent: false,
        layerId: "layer0",
        frame: 0,
      },
    });
    expect(await history.undo(() => null, async () => {})).toBe(false);
    expect(history.canUndo()).toBe(false);
  });

  it("undoes and redoes a project resize", async () => {
    const history = new GnumarusHistory();
    history.push({
      type: "project-resize",
      projectResize: { beforeWidth: 64, beforeHeight: 64, afterWidth: 100, afterHeight: 80 },
    });
    const calls: Array<[number, number]> = [];
    const applyProjectResize = (width: number, height: number): boolean => {
      calls.push([width, height]);
      return true;
    };
    const none = undefined;
    expect(
      await history.undo(() => null, async () => {}, none, none, none, none, none, none, none, none, none, none, none, none, none, none, none, none, none, none, applyProjectResize),
    ).toBe(true);
    expect(calls).toEqual([[64, 64]]);
    expect(
      await history.redo(() => null, async () => {}, none, none, none, none, none, none, none, none, none, none, none, none, none, none, none, none, none, none, applyProjectResize),
    ).toBe(true);
    expect(calls).toEqual([[64, 64], [100, 80]]);
  });

  it("skips a project resize without an applier", async () => {
    const history = new GnumarusHistory();
    history.push({
      type: "project-resize",
      projectResize: { beforeWidth: 64, beforeHeight: 64, afterWidth: 100, afterHeight: 80 },
    });
    expect(await history.undo(() => null, async () => {})).toBe(false);
    expect(history.canUndo()).toBe(false);
  });

  it("skips a cell materialization without an applier", async () => {
    const history = new GnumarusHistory();
    history.push({
      type: "addContent",
      addContent: {
        contentId: "c1",
        contentName: "C1",
        textureId: null,
        textureName: null,
        textureWidth: 0,
        textureHeight: 0,
        layerId: "layer0",
        frame: 0,
        createdContent: true,
      },
    });
    expect(await history.undo(() => null, async () => {})).toBe(false);
    expect(history.canUndo()).toBe(false);
  });

  it("undoes and redoes a panel edit", async () => {
    const history = new GnumarusHistory();
    const before = { color: "#ffffff", holes: [] };
    const after = {
      color: "#ffffff",
      holes: [{ id: "hole1", points: [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }], frameWidth: 3, frameColor: "#000000" }],
    };
    history.push({ type: "panel", panel: { panelId: "p1", before, after } });
    const calls: Array<[string, { color: string; holes: unknown[] }]> = [];
    const applyPanel = (panelId: string, document: { color: string; holes: unknown[] }): boolean => {
      calls.push([panelId, document]);
      return true;
    };
    const none = undefined;
    expect(
      await history.undo(() => null, async () => {}, none, none, none, none, none, none, none, none, none, none, none, none, none, none, none, none, none, none, none, none, applyPanel),
    ).toBe(true);
    expect(calls).toEqual([["p1", before]]);
    expect(
      await history.redo(() => null, async () => {}, none, none, none, none, none, none, none, none, none, none, none, none, none, none, none, none, none, none, none, none, applyPanel),
    ).toBe(true);
    expect(calls).toEqual([["p1", before], ["p1", after]]);
  });

  it("skips a panel edit without an applier", async () => {
    const history = new GnumarusHistory();
    history.push({
      type: "panel",
      panel: { panelId: "p1", before: { color: "#ffffff", holes: [] }, after: { color: "#000000", holes: [] } },
    });
    expect(await history.undo(() => null, async () => {})).toBe(false);
    expect(history.canUndo()).toBe(false);
  });

  it("undoes and redoes a panel creation", async () => {
    const history = new GnumarusHistory();
    history.push({
      type: "addPanel",
      addPanel: {
        panelId: "p1",
        panelName: "P1",
        document: { color: "#ffffff", holes: [] },
        contentId: "c1",
        contentName: "C1",
        createdContent: true,
        layerId: "layer0",
        frame: 0,
      },
    });
    const calls: string[] = [];
    const applyAddedPanel = (snapshot: { panelId: string }, remove: boolean): boolean => {
      calls.push(`${snapshot.panelId}:${remove ? "remove" : "recreate"}`);
      return true;
    };
    const none = undefined;
    expect(
      await history.undo(() => null, async () => {}, none, none, none, none, none, none, none, none, none, none, none, none, none, none, none, none, none, none, none, applyAddedPanel),
    ).toBe(true);
    expect(calls).toEqual(["p1:remove"]);
    expect(
      await history.redo(() => null, async () => {}, none, none, none, none, none, none, none, none, none, none, none, none, none, none, none, none, none, none, none, applyAddedPanel),
    ).toBe(true);
    expect(calls).toEqual(["p1:remove", "p1:recreate"]);
  });

  it("pushes separate cell transform steps per call (drags coalesce via session)", async () => {
    const history = new GnumarusHistory();
    const t0 = { ...IDENTITY_LAYER_TRANSFORM };
    const t1 = { ...IDENTITY_LAYER_TRANSFORM, x: 5 };
    const t2 = { ...IDENTITY_LAYER_TRANSFORM, x: 9, rotation: 0.5 };
    expect(history.pushCellTransform("c1", t0, t0)).toBeNull();
    expect(history.undoDepth()).toBe(0);
    expect(history.pushCellTransform("c1", t0, t1)).not.toBeNull();
    expect(history.undoDepth()).toBe(1);
    // Separate calls stay separate steps (no cross-action coalescing).
    expect(history.pushCellTransform("c1", t1, t2)).not.toBeNull();
    expect(history.undoDepth()).toBe(2);
    expect(history.pushCellTransform("c2", t0, t1)).not.toBeNull();
    expect(history.undoDepth()).toBe(3);
  });

  it("undoes and redoes a cell transform", async () => {
    const history = new GnumarusHistory();
    const before = { ...IDENTITY_LAYER_TRANSFORM };
    const after = { ...IDENTITY_LAYER_TRANSFORM, x: 7, rotationY: 0.3 };
    const transforms = new Map<string, typeof before>([["c1", { ...before }]]);
    const apply = (contentId: string, transform: typeof before): boolean => {
      if (!transforms.has(contentId)) {
        return false;
      }
      transforms.set(contentId, { ...transform });
      return true;
    };
    history.pushCellTransform("c1", before, after);
    transforms.set("c1", { ...after });
    const none = undefined;
    expect(
      await history.undo(() => null, async () => {}, none, none, none, none, none, none, none, none, none, none, none, none, none, none, apply),
    ).toBe(true);
    expect(transforms.get("c1")).toEqual(before);
    expect(
      await history.redo(() => null, async () => {}, none, none, none, none, none, none, none, none, none, none, none, none, none, none, apply),
    ).toBe(true);
    expect(transforms.get("c1")).toEqual(after);
  });

  it("preserves a cell transform when the content is gone", async () => {
    const history = new GnumarusHistory();
    history.pushCellTransform("missing", IDENTITY_LAYER_TRANSFORM, { ...IDENTITY_LAYER_TRANSFORM, x: 1 });
    const none = undefined;
    // No live target: the step moves to redo instead of vanishing.
    expect(
      await history.undo(() => null, async () => {}, none, none, none, none, none, none, none, none, none, none, none, none, none, none, () => false),
    ).toBe(true);
    expect(history.undoDepth()).toBe(0);
    expect(history.redoDepth()).toBe(1);
    expect(
      await history.redo(() => null, async () => {}, none, none, none, none, none, none, none, none, none, none, none, none, none, none, () => false),
    ).toBe(true);
    expect(history.undoDepth()).toBe(1);
    expect(history.redoDepth()).toBe(0);
  });

  it("describes which cell transform aspects changed", () => {
    const t0 = { ...IDENTITY_LAYER_TRANSFORM };
    expect(cellTransformKinds(t0, t0)).toEqual([]);
    expect(cellTransformKinds(t0, { ...t0, x: 2 })).toEqual(["move"]);
    expect(cellTransformKinds(t0, { ...t0, y: 3 })).toEqual(["move"]);
    expect(cellTransformKinds(t0, { ...t0, rotation: 0.5 })).toEqual(["rotation"]);
    expect(cellTransformKinds(t0, { ...t0, flipX: true })).toEqual(["flipX"]);
    expect(cellTransformKinds(t0, { ...t0, flipY: true })).toEqual(["flipY"]);
    expect(cellTransformKinds(t0, { ...t0, scaleX: 2 })).toEqual(["scale"]);
    expect(cellTransformKinds(t0, { ...t0, scaleY: 2, scaleX: 2 })).toEqual(["scale"]);
    expect(cellTransformKinds(t0, { ...t0, skewX: 0.5 })).toEqual(["skewX"]);
    expect(cellTransformKinds(t0, { ...t0, skewY: 0.5 })).toEqual(["skewY"]);
    expect(cellTransformKinds(t0, { ...t0, rotationX: 0.5 })).toEqual(["rotationX"]);
    expect(cellTransformKinds(t0, { ...t0, rotationY: 0.5 })).toEqual(["rotationY"]);
    expect(
      cellTransformKinds(t0, { ...t0, x: 1, rotation: 0.5, flipX: true, scaleX: 2, skewY: 0.1, rotationY: 0.2 }),
    ).toEqual(["move", "rotation", "flipX", "scale", "skewY", "rotationY"]);
  });
});

describe("historyEntryLabelDetail", () => {
  function testLookup(names: {
    textureLayers?: Record<string, string | null>;
    layers?: Record<string, string | null>;
    contentLayers?: Record<string, string | null>;
    contents?: Record<string, string | null>;
    texts?: Record<string, string | null>;
    panels?: Record<string, string | null>;
    tilemaps?: Record<string, string | null>;
    models?: Record<string, string | null>;
  }): GnumarusHistoryNameLookup {
    const pick = (map: Record<string, string | null> | undefined, id: string): string | null => map?.[id] ?? null;
    return {
      layerNameForTexture: (id) => pick(names.textureLayers, id),
      layerName: (id) => pick(names.layers, id),
      contentLayerName: (id) => pick(names.contentLayers, id),
      contentName: (id) => pick(names.contents, id),
      textName: (id) => pick(names.texts, id),
      panelName: (id) => pick(names.panels, id),
      tilemapName: (id) => pick(names.tilemaps, id),
      modelName: (id) => pick(names.models, id),
      cellTransformKindName: (kind) => `[${kind}]`,
    };
  }

  const emptyLookup = testLookup({});

  function stroke(layerId = "tex0"): Extract<GnumarusHistoryEntry, { type: "stroke" }> {
    return {
      type: "stroke",
      layerId,
      diff: { x: 0, y: 0, w: 1, h: 1, before: new Uint8ClampedArray(4), after: new Uint8ClampedArray(4) },
    };
  }

  function merge(lowerLayerId = "layer0", upperName = "L2"): GnumarusHistoryEntry {
    return {
      type: "merge",
      merge: {
        lowerLayerId,
        lowerDiff: null,
        upper: {
          id: "upper",
          name: upperName,
          textureName: null,
          visible: true,
          locked: false,
          opacity: 1,
          blend: "normal",
          width: 4,
          height: 4,
          transform: { ...IDENTITY_LAYER_TRANSFORM },
          lockedChannels: { r: false, g: false, b: false, a: false },
          parentId: null,
          isMask: false,
          stackIndex: 1,
          buffer: new Uint8ClampedArray(64),
          cells: [],
          detachedContents: [],
        },
        removedLayer: true,
        dissociatedCell: null,
        associatedCell: null,
        textureLink: null,
      },
    };
  }

  it("names the stroke texture owner and falls back when gone", () => {
    const lookup = testLookup({ textureLayers: { tex0: "L1" } });
    expect(historyEntryLabelDetail(stroke("tex0"), lookup)).toEqual({
      key: "history.strokeTarget",
      params: { name: "L1" },
    });
    expect(historyEntryLabelDetail(stroke("tex9"), lookup)).toEqual({ key: "history.stroke", params: {} });
    // Push-time names win over later lookups.
    expect(historyEntryLabelDetail({ ...stroke("tex9"), layerName: "L9" }, lookup)).toEqual({
      key: "history.strokeTarget",
      params: { name: "L9" },
    });
  });

  it("names selection cuts and transform commits instead of paint strokes", () => {
    const lookup = testLookup({ textureLayers: { tex0: "L1" } });
    expect(historyEntryLabelDetail({ ...stroke("tex0"), cutSelection: true }, lookup)).toEqual({
      key: "history.cutSelectionTarget",
      params: { name: "L1" },
    });
    expect(historyEntryLabelDetail({ ...stroke("gone"), cutSelection: true }, lookup)).toEqual({
      key: "history.cutSelection",
      params: {},
    });
    const snapshot = (name?: string): GnumarusFloatingSnapshot => ({
      layerId: "layer0",
      frame: 0,
      textureId: "tex0",
      cutDepth: 2,
      ...(name === undefined ? {} : { layerName: name }),
      placement: {
        cx: 5, cy: 5, rotation: 0, flipX: false, flipY: false,
        scaleX: 1, scaleY: 1, skewX: 0, skewY: 0, rotationX: 0, rotationY: 0,
      },
      initial: {
        cx: 4, cy: 4, rotation: 0, flipX: false, flipY: false,
        scaleX: 1, scaleY: 1, skewX: 0, skewY: 0, rotationX: 0, rotationY: 0,
      },
      width: 2,
      height: 2,
      buffer: new Uint8ClampedArray(16),
      mask: new Uint8Array(4),
    });
    // In-place merge commits (stroke) prefer the snapshot name, then the lookup.
    expect(historyEntryLabelDetail({ ...stroke("tex0"), floating: snapshot("L9") }, lookup)).toEqual({
      key: "history.commitTransformTarget",
      params: { name: "L9" },
    });
    expect(historyEntryLabelDetail({ ...stroke("tex0"), floating: snapshot() }, lookup)).toEqual({
      key: "history.commitTransformTarget",
      params: { name: "L1" },
    });
    expect(historyEntryLabelDetail({ ...stroke("gone"), floating: snapshot() }, lookup)).toEqual({
      key: "history.commitTransform",
      params: {},
    });
  });

  it("names both merge sides and falls back when the lower texture is gone", () => {
    const lookup = testLookup({ textureLayers: { tex0: "L1" }, layers: { layer0: "L1-legacy" } });
    expect(historyEntryLabelDetail(merge("tex0", "L2"), lookup)).toEqual({
      key: "history.mergeTarget",
      params: { upper: "L2", lower: "L1" },
    });
    // Legacy manifests stored a layer id instead of a texture id.
    expect(historyEntryLabelDetail(merge("layer0", "L2"), lookup)).toEqual({
      key: "history.mergeTarget",
      params: { upper: "L2", lower: "L1-legacy" },
    });
    expect(historyEntryLabelDetail(merge("gone", "L2"), lookup)).toEqual({ key: "history.merge", params: {} });
  });

  it("names single-target pixel entries and falls back when gone", () => {
    const lookup = testLookup({ layers: { layer0: "L1" }, textureLayers: { tex0: "L1" } });
    expect(
      historyEntryLabelDetail({ type: "resize", resize: { layerId: "layer0", textureId: "tex0", beforeWidth: 4, beforeHeight: 4, beforeBuffer: new Uint8ClampedArray(64), afterWidth: 8, afterHeight: 8, afterBuffer: new Uint8ClampedArray(256) } }, lookup),
    ).toEqual({ key: "history.resizeTarget", params: { name: "L1" } });
    expect(
      historyEntryLabelDetail({ type: "fit", fit: { textureId: "tex0", beforeWidth: 4, beforeHeight: 4, beforeBuffer: new Uint8ClampedArray(64), afterWidth: 8, afterHeight: 8, afterBuffer: new Uint8ClampedArray(256), transforms: [] } }, lookup),
    ).toEqual({ key: "history.fitTarget", params: { name: "L1" } });
    expect(
      historyEntryLabelDetail({ type: "fit", fit: { textureId: "missing", beforeWidth: 4, beforeHeight: 4, beforeBuffer: new Uint8ClampedArray(64), afterWidth: 8, afterHeight: 8, afterBuffer: new Uint8ClampedArray(256), transforms: [] } }, lookup),
    ).toEqual({ key: "history.fit", params: {} });
    // Grow-merge commits name the snapshot layer, then the live layer.
    const placement = {
      cx: 5, cy: 5, rotation: 0, flipX: false, flipY: false,
      scaleX: 1, scaleY: 1, skewX: 0, skewY: 0, rotationX: 0, rotationY: 0,
    };
    const snapshot = {
      layerId: "layer0", frame: 0, textureId: "tex0", cutDepth: 2, layerName: "L9",
      placement, initial: placement, width: 2, height: 2,
      buffer: new Uint8ClampedArray(16), mask: new Uint8Array(4),
    };
    const fitOf = (textureId: string): GnumarusFitRecord => ({
      textureId, beforeWidth: 4, beforeHeight: 4, beforeBuffer: new Uint8ClampedArray(64),
      afterWidth: 8, afterHeight: 8, afterBuffer: new Uint8ClampedArray(256), transforms: [],
    });
    expect(historyEntryLabelDetail({ type: "fit", fit: fitOf("tex0"), floating: snapshot }, lookup)).toEqual({
      key: "history.commitTransformTarget",
      params: { name: "L9" },
    });
    expect(
      historyEntryLabelDetail({ type: "fit", fit: fitOf("other"), floating: { ...snapshot, layerName: undefined } }, lookup),
    ).toEqual({ key: "history.commitTransform", params: {} });
  });

  it("lists batch layers when fully resolved, else falls back to the count", () => {
    const fit = (textureId: string): GnumarusFitRecord => ({
      textureId,
      beforeWidth: 4,
      beforeHeight: 4,
      beforeBuffer: new Uint8ClampedArray(64),
      afterWidth: 4,
      afterHeight: 4,
      afterBuffer: new Uint8ClampedArray(64),
      transforms: [],
    });
    const lookup = testLookup({ textureLayers: { tex0: "L1", tex1: "L2" } });
    expect(historyEntryLabelDetail({ type: "fitBatch", fits: [fit("tex0"), fit("tex1")] }, lookup)).toEqual({
      key: "history.fitBatchTarget",
      params: { names: "L1, L2" },
    });
    expect(historyEntryLabelDetail({ type: "fitBatch", fits: [fit("tex0"), fit("missing")] }, lookup)).toEqual({
      key: "history.fitBatch",
      params: { count: 2 },
    });
    const reload = (textureId: string): GnumarusReloadRecord => ({
      textureId,
      width: 4,
      height: 4,
      beforeBuffer: new Uint8ClampedArray(64),
      afterBuffer: new Uint8ClampedArray(64),
    });
    expect(historyEntryLabelDetail({ type: "reloadBatch", reloads: [reload("tex0")] }, lookup)).toEqual({
      key: "history.reloadBatchTarget",
      params: { names: "L1" },
    });
    expect(historyEntryLabelDetail({ type: "reloadBatch", reloads: [reload("missing")] }, lookup)).toEqual({
      key: "history.reloadBatch",
      params: {},
    });
  });

  it("names text, tilemap and model entries and falls back when gone", () => {
    const lookup = testLookup({ texts: { text1: "T1" }, tilemaps: { tile1: "Tiles" }, models: { model1: "Cube" } });
    expect(
      historyEntryLabelDetail({ type: "text", text: { textId: "text1", before: { html: "a" }, after: { html: "b" } } }, lookup),
    ).toEqual({ key: "history.textTarget", params: { name: "T1" } });
    expect(
      historyEntryLabelDetail({ type: "text", text: { textId: "gone", before: { html: "a" }, after: { html: "b" } } }, lookup),
    ).toEqual({ key: "history.text", params: {} });
    expect(historyEntryLabelDetail({ type: "tilemap", tilemap: { tilemapId: "tile1", before: [], after: [] } }, lookup)).toEqual({
      key: "history.tilemapTarget",
      params: { name: "Tiles" },
    });
    expect(historyEntryLabelDetail({ type: "tilemap", tilemap: { tilemapId: "gone", before: [], after: [] } }, lookup)).toEqual({
      key: "history.tilemap",
      params: {},
    });
    expect(
      historyEntryLabelDetail(
        { type: "model3d-view", view: { modelId: "model1", before: GNUMARUS_MODEL3D_DEFAULT_VIEW, after: GNUMARUS_MODEL3D_DEFAULT_VIEW } },
        lookup,
      ),
    ).toEqual({ key: "history.modelViewTarget", params: { name: "Cube" } });
    expect(
      historyEntryLabelDetail(
        { type: "model3d-view", view: { modelId: "gone", before: GNUMARUS_MODEL3D_DEFAULT_VIEW, after: GNUMARUS_MODEL3D_DEFAULT_VIEW } },
        lookup,
      ),
    ).toEqual({ key: "history.modelView", params: {} });
  });

  it("names changed regions and assistants from their snapshots", () => {
    const regionEntry: GnumarusHistoryEntry = {
      type: "region",
      region: {
        regions: [
          { id: "r1", before: null, after: { id: "r1", name: "R1", frame: 0, x: 0, y: 0, w: 4, h: 4 } },
          { id: "r2", before: { id: "r2", name: "R2", frame: 0, x: 0, y: 0, w: 4, h: 4 }, after: { id: "r2", name: "R2b", frame: 0, x: 1, y: 1, w: 4, h: 4 } },
        ],
      },
    };
    expect(historyEntryLabelDetail(regionEntry, emptyLookup)).toEqual({
      key: "history.regionTarget",
      params: { names: "R1, R2b" },
    });
    expect(
      historyEntryLabelDetail({ type: "region", region: { regions: [] } }, emptyLookup),
    ).toEqual({ key: "history.region", params: {} });
    const assistantEntry: GnumarusHistoryEntry = {
      type: "assistant",
      assistant: {
        before: [{ id: "a1", name: "Guide", type: "ruler", visible: true, locked: false, snapping: true, solo: false, handles: [{ x: 0, y: 0 }], options: {} }],
        after: [{ id: "a1", name: "Guide", type: "ruler", visible: true, locked: false, snapping: true, solo: false, handles: [{ x: 5, y: 5 }], options: {} }],
      },
    };
    expect(historyEntryLabelDetail(assistantEntry, emptyLookup)).toEqual({
      key: "history.assistantTarget",
      params: { names: "Guide" },
    });
  });

  it("names created content and cell-transform targets with kinds", () => {
    expect(
      historyEntryLabelDetail(
        { type: "addContent", addContent: { contentId: "c1", contentName: "C1", textureId: null, textureName: null, textureWidth: 0, textureHeight: 0, layerId: "layer0", frame: 0, createdContent: true } },
        emptyLookup,
      ),
    ).toEqual({ key: "history.addContentTarget", params: { name: "C1" } });
    expect(
      historyEntryLabelDetail(
        { type: "addText", addText: { textId: "t1", textName: "Text 1", document: { html: "<div>Hi</div>" }, contentId: "c1", contentName: "C1", createdContent: true, layerId: "layer0", frame: 0 } },
        emptyLookup,
      ),
    ).toEqual({ key: "history.addTextTarget", params: { name: "Text 1" } });
    expect(
      historyEntryLabelDetail(
        { type: "addText", addText: { textId: "t1", textName: "", document: { html: "<div>Hi</div>" }, contentId: null, contentName: null, createdContent: false, layerId: "layer0", frame: 0 } },
        emptyLookup,
      ),
    ).toEqual({ key: "history.addText", params: {} });
    expect(
      historyEntryLabelDetail(
        { type: "panel", panel: { panelId: "p1", before: { color: "#ffffff", holes: [] }, after: { color: "#000000", holes: [] } } },
        testLookup({ panels: { p1: "Panel 1" } }),
      ),
    ).toEqual({ key: "history.panelTarget", params: { name: "Panel 1" } });
    expect(
      historyEntryLabelDetail(
        { type: "panel", panel: { panelId: "gone", before: { color: "#ffffff", holes: [] }, after: { color: "#000000", holes: [] } } },
        emptyLookup,
      ),
    ).toEqual({ key: "history.panel", params: {} });
    expect(
      historyEntryLabelDetail(
        {
          type: "addPanel",
          addPanel: { panelId: "p1", panelName: "Panel 1", document: { color: "#ffffff", holes: [] }, contentId: "c1", contentName: "C1", createdContent: true, layerId: "layer0", frame: 0 },
        },
        emptyLookup,
      ),
    ).toEqual({ key: "history.addPanelTarget", params: { name: "Panel 1" } });
    expect(
      historyEntryLabelDetail(
        { type: "project-resize", projectResize: { beforeWidth: 64, beforeHeight: 64, afterWidth: 100, afterHeight: 80 } },
        emptyLookup,
      ),
    ).toEqual({ key: "history.projectResize", params: { width: 100, height: 80 } });
    const t0 = { ...IDENTITY_LAYER_TRANSFORM };
    const lookup = testLookup({ contentLayers: { c1: "L1" }, contents: { c1: "C1" } });
    const moved = { ...t0, x: 4 };
    expect(historyEntryLabelDetail({ type: "cell-transform", transform: { contentId: "c1", before: t0, after: moved } }, lookup)).toEqual({
      key: "history.cellTransformTarget",
      params: { name: "L1", kinds: "[move]" },
    });
    const noLayer = testLookup({ contents: { c1: "C1" } });
    expect(historyEntryLabelDetail({ type: "cell-transform", transform: { contentId: "c1", before: t0, after: moved } }, noLayer)).toEqual({
      key: "history.cellTransformTarget",
      params: { name: "C1", kinds: "[move]" },
    });
    expect(historyEntryLabelDetail({ type: "cell-transform", transform: { contentId: "gone", before: t0, after: moved } }, emptyLookup)).toEqual({
      key: "history.cellTransformKinds",
      params: { kinds: "[move]" },
    });
  });

  it("names selection erase entries", () => {
    const lookup = testLookup({ layers: { layer0: "L1" }, textureLayers: { tex0: "L1" } });
    expect(historyEntryLabelDetail({ ...stroke("tex0"), eraseSelection: true }, lookup)).toEqual({
      key: "history.eraseSelectionTarget",
      params: { name: "L1" },
    });
    expect(historyEntryLabelDetail({ ...stroke("gone"), eraseSelection: true }, lookup)).toEqual({
      key: "history.eraseSelection",
      params: {},
    });
    const diff = { x: 0, y: 0, w: 1, h: 1, before: new Uint8ClampedArray(4), after: new Uint8ClampedArray(4) };
    expect(
      historyEntryLabelDetail(
        { type: "floating-erase", floatingErase: { layerId: "layer0", frame: 0, layerName: "L1", width: 2, height: 2, diff } },
        lookup,
      ),
    ).toEqual({ key: "history.eraseSelectionTarget", params: { name: "L1" } });
    expect(
      historyEntryLabelDetail(
        { type: "floating-erase", floatingErase: { layerId: "gone", frame: 0, width: 2, height: 2, diff } },
        testLookup({}),
      ),
    ).toEqual({ key: "history.eraseSelection", params: {} });
    expect(
      historyEntryLabelDetail(
        { type: "atlas-stroke", atlasStroke: { atlasId: "atlas1", layerName: "L7", eraseSelection: true, diffs: [], added: [], removed: [] } },
        testLookup({ layers: { layer0: "L1" } }),
      ),
    ).toEqual({ key: "history.eraseSelectionTarget", params: { name: "L7" } });
  });
});

describe("GnumarusFloatingTransform", () => {
  const placement0 = (): GnumarusFloatingPlacement => ({
    cx: 0,
    cy: 0,
    rotation: 0,
    flipX: false,
    flipY: false,
    scaleX: 1,
    scaleY: 1,
    skewX: 0,
    skewY: 0,
    rotationX: 0,
    rotationY: 0,
  });

  function testLookup(): GnumarusHistoryNameLookup {
    const none = (_id: string): string | null => null;
    return {
      layerNameForTexture: none,
      layerName: none,
      contentLayerName: none,
      contentName: none,
      textName: none,
      panelName: none,
      tilemapName: none,
      modelName: none,
      cellTransformKindName: (kind) => `[${kind}]`,
    };
  }

  it("describes which floating placement aspects changed", () => {
    const p0 = placement0();
    expect(floatingTransformKinds(p0, p0)).toEqual([]);
    expect(floatingPlacementsEqual(p0, p0)).toBe(true);
    expect(floatingPlacementsEqual(p0, { ...p0, cx: 2 })).toBe(false);
    expect(floatingTransformKinds(p0, { ...p0, cx: 2, cy: 1 })).toEqual(["move"]);
    expect(floatingTransformKinds(p0, { ...p0, rotation: 0.5, rotationX: 0.2, flipY: true, scaleY: 2, skewX: 0.1 })).toEqual([
      "rotation",
      "flipY",
      "scale",
      "skewX",
      "rotationX",
    ]);
  });

  it("pushes floating transforms per call and skips no-ops", () => {
    const history = new GnumarusHistory();
    const p0 = placement0();
    expect(history.pushFloatingTransform("layer0", 0, p0, p0)).toBeNull();
    expect(history.undoDepth()).toBe(0);
    expect(history.pushFloatingTransform("layer0", 0, p0, { ...p0, cx: 5 })).not.toBeNull();
    expect(history.undoDepth()).toBe(1);
    expect(history.pushFloatingTransform("layer0", 0, { ...p0, cx: 5 }, { ...p0, cx: 9 })).not.toBeNull();
    expect(history.undoDepth()).toBe(2);
  });

  it("preserves a floating transform when the floating selection is gone", async () => {
    const history = new GnumarusHistory();
    const p0 = placement0();
    const moved = { ...p0, cx: 4, cy: 2 };
    let current: GnumarusFloatingPlacement | null = { ...p0 };
    const apply = (layerId: string, frame: number, transform: GnumarusFloatingPlacement): boolean => {
      if (current === null || layerId !== "layer0" || frame !== 0) {
        return false;
      }
      current = { ...transform };
      return true;
    };
    const none = undefined;
    history.pushFloatingTransform("layer0", 0, p0, moved);
    current = { ...moved };
    expect(
      await history.undo(() => null, async () => {}, none, none, none, none, none, none, none, none, none, none, none, none, none, none, none, apply),
    ).toBe(true);
    expect(current).toEqual(p0);
    expect(
      await history.redo(() => null, async () => {}, none, none, none, none, none, none, none, none, none, none, none, none, none, none, none, apply),
    ).toBe(true);
    expect(current).toEqual(moved);
    // No live floating selection: the step moves stacks instead of vanishing.
    const gone = new GnumarusHistory();
    gone.pushFloatingTransform("layer0", 0, p0, moved);
    expect(gone.undoDepth()).toBe(1);
    current = null;
    expect(
      await gone.undo(() => null, async () => {}, none, none, none, none, none, none, none, none, none, none, none, none, none, none, none, apply),
    ).toBe(true);
    expect(gone.undoDepth()).toBe(0);
    expect(gone.redoDepth()).toBe(1);
    expect(current).toBeNull();
    // Revived floating selection: redo applies the preserved step again.
    current = { ...p0 };
    expect(
      await gone.redo(() => null, async () => {}, none, none, none, none, none, none, none, none, none, none, none, none, none, none, none, apply),
    ).toBe(true);
    expect(current).toEqual(moved);
    expect(gone.undoDepth()).toBe(1);
    expect(gone.redoDepth()).toBe(0);
  });

  it("undoes a commit stroke by restoring pixels and resurrecting the floating", async () => {
    const history = new GnumarusHistory();
    const width = 4;
    const before = new Uint8ClampedArray([1, 0, 0, 255, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
    const after = new Uint8ClampedArray([1, 0, 0, 255, 9, 9, 9, 255, 0, 0, 0, 0, 0, 0, 0, 0]);
    const layer = { buffer: before.slice(), width };
    const find = (): { buffer: Uint8ClampedArray; width: number } => layer;
    const snapshot = {
      layerId: "layer0",
      frame: 0,
      textureId: "tex0",
      cutDepth: 1,
      layerName: "L1",
      placement: { ...placement0(), cx: 3, cy: 3 },
      initial: placement0(),
      width: 1,
      height: 1,
      buffer: new Uint8ClampedArray([7, 7, 7, 255]),
      mask: new Uint8Array([255]),
    };
    history.push({ type: "stroke", layerId: "tex0", diff: { x: 0, y: 0, w: width, h: 1, before: before.slice(), after: after.slice() }, floating: { ...snapshot, buffer: snapshot.buffer.slice(), mask: snapshot.mask.slice() } });
    layer.buffer = after.slice();
    let restored: GnumarusFloatingSnapshot | null = null;
    let cleared = 0;
    const none = undefined;
    expect(
      await history.undo(find, async () => {}, none, none, none, none, none, none, none, none, none, none, none, none, none, none, none, none, (s) => {
        restored = s;
        return true;
      }),
    ).toBe(true);
    expect(layer.buffer).toEqual(before);
    expect(restored).not.toBeNull();
    expect(
      await history.redo(find, async () => {}, none, none, none, none, none, none, none, none, none, none, none, none, none, none, none, none, (s) => {
        cleared += 1;
        expect(s.layerId).toBe("layer0");
        return true;
      }),
    ).toBe(true);
    expect(layer.buffer).toEqual(after);
    expect(cleared).toBe(1);
  });

  it("undoes and redoes a floating-buffer erase", async () => {
    const history = new GnumarusHistory();
    const before = new Uint8ClampedArray([8, 8, 8, 255, 8, 8, 8, 255, 8, 8, 8, 255, 8, 8, 8, 255]);
    const after = before.slice();
    after.set([0, 0, 0, 0], 0);
    const diff = computeImageDiff(before, after, 2, 2);
    if (diff === null) {
      throw new Error("expected a diff");
    }
    const floating = { buffer: after.slice(), width: 2 };
    const apply = (record: { diff: typeof diff }, side: "before" | "after"): boolean => {
      applyImageDiff(floating.buffer, floating.width, record.diff, side);
      return true;
    };
    const none = undefined;
    history.push({
      type: "floating-erase",
      floatingErase: { layerId: "layer0", frame: 0, width: 2, height: 2, diff },
    });
    const undoArgs = [none, none, none, none, none, none, none, none, none, none, none, none, none, none, none, none, none, none, none, none, none, none, apply] as const;
    expect(await history.undo(() => null, async () => {}, ...undoArgs)).toBe(true);
    expect([...floating.buffer.slice(0, 4)]).toEqual([8, 8, 8, 255]);
    expect(await history.redo(() => null, async () => {}, ...undoArgs)).toBe(true);
    expect([...floating.buffer.slice(0, 4)]).toEqual([0, 0, 0, 0]);

    // Missing floating target: preserve the entry for a later redo/undo cycle.
    const preserved = new GnumarusHistory();
    preserved.push({
      type: "floating-erase",
      floatingErase: { layerId: "layer0", frame: 0, width: 2, height: 2, diff },
    });
    const reject = [
      none, none, none, none, none, none, none, none, none, none, none, none, none, none, none, none, none, none, none, none, none, none,
      (): boolean => false,
    ] as const;
    expect(await preserved.undo(() => null, async () => {}, ...reject)).toBe(true);
    expect(preserved.undoDepth()).toBe(0);
    expect(preserved.redoDepth()).toBe(1);
    expect(await preserved.redo(() => null, async () => {}, ...reject)).toBe(true);
    expect(preserved.undoDepth()).toBe(1);
    expect(preserved.redoDepth()).toBe(0);
  });

  it("names floating-transform targets with kinds", () => {
    const t0 = placement0();
    const lookup = testLookup();
    const moved = { ...t0, cx: 4 };
    expect(
      historyEntryLabelDetail({ type: "floating-transform", transform: { layerId: "layer0", frame: 0, layerName: "L1", before: t0, after: moved } }, lookup),
    ).toEqual({ key: "history.floatingTransformTarget", params: { name: "L1", kinds: "[move]" } });
    expect(
      historyEntryLabelDetail({ type: "floating-transform", transform: { layerId: "gone", frame: 0, before: t0, after: moved } }, testLookup()),
    ).toEqual({ key: "history.floatingTransformKinds", params: { kinds: "[move]" } });
    expect(
      historyEntryLabelDetail({ type: "floating-transform", transform: { layerId: "layer0", frame: 0, layerName: "L1", before: t0, after: t0 } }, lookup),
    ).toEqual({ key: "history.floatingTransformOn", params: { name: "L1" } });
    expect(
      historyEntryLabelDetail({ type: "floating-transform", transform: { layerId: "gone", frame: 0, before: t0, after: t0 } }, testLookup()),
    ).toEqual({ key: "history.floatingTransform", params: {} });
  });
});
