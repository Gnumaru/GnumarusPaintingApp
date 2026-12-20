import { describe, expect, it } from "vitest";
import { createPixelBuffer } from "../src/canvas/GnumarusPixelBuffer";
import { GnumarusJxlCodec } from "../src/codec/jxl/GnumarusJxl";
import { computeImageDiff, type GnumarusHistoryEntry } from "../src/history/GnumarusHistory";
import {
  historyEntryTextureBytes,
  materializeHistoryEntry,
  parseHistoryManifest,
  selectHistoryToSave,
  serializeHistoryEntry,
  type GnumarusHistoryPixelDecoder,
  type GnumarusHistoryPixelEncoder,
} from "../src/history/GnumarusHistoryPersist";

function strokeEntry(size: number, fill: number): GnumarusHistoryEntry {
  const before = createPixelBuffer(size, size);
  const after = createPixelBuffer(size, size);
  for (let i = 0; i < after.length; i += 4) {
    after[i] = fill;
    after[i + 1] = fill;
    after[i + 2] = fill;
    after[i + 3] = 255;
  }
  const diff = computeImageDiff(before, after, size, size);
  if (diff === null) {
    throw new Error("expected a diff");
  }
  return { type: "stroke", layerId: "layer0", diff };
}

function textEntry(id: string): GnumarusHistoryEntry {
  return {
    type: "text",
    text: { textId: id, before: { html: "a" }, after: { html: "b" } },
  };
}

async function jxlCodec(): Promise<{
  encode: GnumarusHistoryPixelEncoder;
  decode: GnumarusHistoryPixelDecoder;
}> {
  const codec = await GnumarusJxlCodec.create();
  return {
    encode: async (pixels, width, height) => codec.encode(pixels, width, height, { lossless: true, effort: 1 }),
    decode: async (encoded) => codec.decode(encoded),
  };
}

describe("history persistence", () => {
  it("counts raw texture bytes per entry", () => {
    const stroke = strokeEntry(4, 7);
    // 4x4 diff, before+after.
    expect(historyEntryTextureBytes(stroke)).toBe(4 * 4 * 4 * 2);
    expect(historyEntryTextureBytes(textEntry("t1"))).toBe(0);
  });

  it("caps by steps and bytes from the newest backwards", () => {
    const entries: GnumarusHistoryEntry[] = [strokeEntry(4, 1), strokeEntry(4, 2), strokeEntry(4, 3)];
    const eachBytes = historyEntryTextureBytes(entries[0] as GnumarusHistoryEntry);
    // Enough for 2 steps.
    const kept = selectHistoryToSave(entries, [], 2, eachBytes * 2);
    expect(kept.undo.length).toBe(2);
    // Bytes cap hits first: only the newest fits.
    const capped = selectHistoryToSave(entries, [], 100, eachBytes + 1);
    expect(capped.undo.length).toBe(1);
    // Zero steps saves nothing.
    expect(selectHistoryToSave(entries, [], 0, 1024 * 1024).undo.length).toBe(0);
  });

  it("round-trips a stroke through JXL serialize/materialize with validation", async () => {
    const { encode, decode } = await jxlCodec();
    const entry = { ...strokeEntry(4, 9), layerName: "L1" };
    const files = new Map<string, Uint8Array>();
    const meta = await serializeHistoryEntry(entry, "u", 0, files, encode);
    expect(meta.type).toBe("stroke");
    expect(files.size).toBe(2);
    for (const path of files.keys()) {
      expect(path.endsWith(".jxl")).toBe(true);
    }
    for (const bytes of files.values()) {
      expect(Array.from(bytes.subarray(0, 2))).toEqual([0xff, 0x0a]);
    }
    if (meta.type !== "stroke") {
      throw new Error("expected stroke meta");
    }
    expect(meta.layerName).toBe("L1");
    const materialized = materializeHistoryEntry(meta, decode);
    expect(materialized.loads.length).toBe(2);
    // Placeholders start empty (lazy).
    const stroke = materialized.entry;
    if (stroke.type !== "stroke") {
      throw new Error("expected stroke");
    }
    expect(stroke.diff.before.length).toBe(0);
    for (const load of materialized.loads) {
      const bytes = files.get(load.path);
      if (bytes === undefined) {
        throw new Error(`missing file ${load.path}`);
      }
      await load.assign(bytes);
    }
    const original = entry as { type: "stroke"; diff: { before: Uint8ClampedArray; after: Uint8ClampedArray } };
    expect([...stroke.diff.before]).toEqual([...original.diff.before]);
    expect([...stroke.diff.after]).toEqual([...original.diff.after]);
    expect(stroke.layerName).toBe("L1");
  });

  it("round-trips an atlas-stroke with added/removed tiles", async () => {
    const { encode, decode } = await jxlCodec();
    const before = createPixelBuffer(4, 4);
    const after = createPixelBuffer(4, 4);
    for (let i = 0; i < after.length; i += 4) {
      after[i] = 9;
      after[i + 1] = 9;
      after[i + 2] = 9;
      after[i + 3] = 255;
    }
    const diff = computeImageDiff(before, after, 4, 4);
    if (diff === null) {
      throw new Error("expected a diff");
    }
    const entry: GnumarusHistoryEntry = {
      type: "atlas-stroke",
      atlasStroke: {
        atlasId: "atlas1",
        layerName: "L1",
        diffs: [{ tx: 0, ty: 0, textureId: "tex1", diff }],
        added: [{ tx: 0, ty: 0, textureId: "tex1" }],
        removed: [],
      },
    };
    expect(historyEntryTextureBytes(entry)).toBe(diff.before.byteLength + diff.after.byteLength);
    const files = new Map<string, Uint8Array>();
    const meta = await serializeHistoryEntry(entry, "u", 0, files, encode);
    expect(meta.type).toBe("atlas-stroke");
    expect(files.size).toBe(2);
    if (meta.type !== "atlas-stroke") {
      throw new Error("expected atlas-stroke meta");
    }
    expect(meta.atlasStroke.atlasId).toBe("atlas1");
    expect(meta.atlasStroke.diffs.length).toBe(1);
    const materialized = materializeHistoryEntry(meta, decode);
    expect(materialized.loads.length).toBe(2);
    const restored = materialized.entry;
    if (restored.type !== "atlas-stroke") {
      throw new Error("expected atlas-stroke entry");
    }
    expect(restored.atlasStroke.diffs.length).toBe(1);
    expect(restored.atlasStroke.added).toEqual([{ tx: 0, ty: 0, textureId: "tex1" }]);
    for (const load of materialized.loads) {
      const bytes = files.get(load.path);
      if (bytes === undefined) {
        throw new Error(`missing file ${load.path}`);
      }
      await load.assign(bytes);
    }
    expect([...restored.atlasStroke.diffs[0]!.diff.before]).toEqual([...diff.before]);
    expect(parseHistoryManifest({ version: 1, undo: [meta], redo: [], textures: [] })?.undo.length).toBe(1);
  });

  it("round-trips a floating-buffer erase and stroke erase flag", async () => {
    const { encode, decode } = await jxlCodec();
    const before = createPixelBuffer(4, 4);
    for (let i = 0; i < before.length; i += 4) {
      before[i] = 20;
      before[i + 1] = 30;
      before[i + 2] = 40;
      before[i + 3] = 255;
    }
    const after = before.slice();
    after.set([0, 0, 0, 0, 0, 0, 0, 0], (1 * 4 + 1) * 4);
    const diff = computeImageDiff(before, after, 4, 4);
    if (diff === null) {
      throw new Error("expected a diff");
    }
    const entry: GnumarusHistoryEntry = {
      type: "floating-erase",
      floatingErase: { layerId: "layer0", frame: 0, layerName: "L1", width: 4, height: 4, diff },
    };
    expect(historyEntryTextureBytes(entry)).toBe(diff.before.byteLength + diff.after.byteLength);
    const files = new Map<string, Uint8Array>();
    const meta = await serializeHistoryEntry(entry, "u", 0, files, encode);
    expect(meta.type).toBe("floating-erase");
    expect(files.size).toBe(2);
    if (meta.type !== "floating-erase") {
      throw new Error("expected floating-erase meta");
    }
    expect(meta.floatingErase.layerName).toBe("L1");
    expect(parseHistoryManifest({ version: 1, undo: [meta], redo: [], textures: [] })?.undo.length).toBe(1);
    const materialized = materializeHistoryEntry(meta, decode);
    expect(materialized.loads.length).toBe(2);
    for (const load of materialized.loads) {
      const bytes = files.get(load.path);
      if (bytes === undefined) {
        throw new Error(`missing file ${load.path}`);
      }
      await load.assign(bytes);
    }
    if (materialized.entry.type !== "floating-erase") {
      throw new Error("expected floating-erase entry");
    }
    expect(materialized.entry.floatingErase.layerId).toBe("layer0");
    expect(materialized.entry.floatingErase.frame).toBe(0);
    expect(materialized.entry.floatingErase.layerName).toBe("L1");
    expect(materialized.entry.floatingErase.width).toBe(4);
    expect(materialized.entry.floatingErase.height).toBe(4);
    expect([...materialized.entry.floatingErase.diff.before]).toEqual([...diff.before]);
    expect([...materialized.entry.floatingErase.diff.after]).toEqual([...diff.after]);

    const bad = JSON.parse(JSON.stringify({ version: 1, undo: [meta], redo: [], textures: [] })) as {
      undo: Array<{ floatingErase: Record<string, unknown> }>;
    };
    bad.undo[0]!.floatingErase["width"] = 2;
    expect(parseHistoryManifest(bad)).toBeNull();

    const eraseStroke = { ...strokeEntry(4, 9), eraseSelection: true } as Extract<GnumarusHistoryEntry, { type: "stroke" }>;
    const strokeFiles = new Map<string, Uint8Array>();
    const strokeMeta = await serializeHistoryEntry(eraseStroke, "u", 1, strokeFiles, encode);
    expect(strokeMeta.type).toBe("stroke");
    if (strokeMeta.type !== "stroke") {
      throw new Error("expected stroke meta");
    }
    expect(strokeMeta.eraseSelection).toBe(true);
    expect(parseHistoryManifest({ version: 1, undo: [strokeMeta], redo: [], textures: [] })?.undo.length).toBe(1);
    const strokeMaterialized = materializeHistoryEntry(strokeMeta, decode);
    if (strokeMaterialized.entry.type !== "stroke") {
      throw new Error("expected stroke entry");
    }
    expect(strokeMaterialized.entry.eraseSelection).toBe(true);
  });

  it("tolerates stroke manifests without a layer name and rejects bad ones", async () => {
    const { encode, decode } = await jxlCodec();
    const files = new Map<string, Uint8Array>();
    const meta = await serializeHistoryEntry(strokeEntry(4, 9), "u", 0, files, encode);
    expect(parseHistoryManifest({ version: 1, undo: [meta], redo: [], textures: [] })?.undo.length).toBe(1);
    const legacy = JSON.parse(JSON.stringify({ version: 1, undo: [meta], redo: [], textures: [] })) as {
      undo: Array<Record<string, unknown>>;
    };
    const legacyStroke = legacy.undo[0] as Record<string, unknown>;
    delete legacyStroke["layerName"];
    expect(parseHistoryManifest(legacy)?.undo.length).toBe(1);
    const bad = JSON.parse(JSON.stringify({ version: 1, undo: [meta], redo: [], textures: [] })) as {
      undo: Array<Record<string, unknown>>;
    };
    (bad.undo[0] as Record<string, unknown>)["layerName"] = 42;
    expect(parseHistoryManifest(bad)).toBeNull();
    void decode;
  });

  it("round-trips a cell transform inline without files", async () => {
    const { encode, decode } = await jxlCodec();
    const before = { x: 0, y: 0, rotation: 0, flipX: false, flipY: false, scaleX: 1, scaleY: 1, skewX: 0, skewY: 0, rotationX: 0, rotationY: 0 };
    const after = { x: 3, y: 4, rotation: 0.5, flipX: true, flipY: false, scaleX: 2, scaleY: 2, skewX: 0.1, skewY: 0, rotationX: 0.2, rotationY: 0 };
    const entry = { type: "cell-transform" as const, transform: { contentId: "c9", before, after } };
    const files = new Map<string, Uint8Array>();
    const meta = await serializeHistoryEntry(entry, "u", 0, files, encode);
    expect(meta.type).toBe("cell-transform");
    expect(files.size).toBe(0);
    if (meta.type !== "cell-transform") {
      throw new Error("expected cell-transform");
    }
    expect(meta.transform.contentId).toBe("c9");
    const materialized = materializeHistoryEntry(meta, decode);
    expect(materialized.loads.length).toBe(0);
    if (materialized.entry.type !== "cell-transform") {
      throw new Error("expected cell-transform entry");
    }
    expect(materialized.entry.transform.after).toEqual(after);
  });

  it("round-trips a text creation inline without files", async () => {
    const { encode, decode } = await jxlCodec();
    const entry = {
      type: "addText" as const,
      addText: {
        textId: "t1",
        textName: "Text 1",
        document: { html: "<div>Hi</div>" },
        contentId: "c1",
        contentName: "C1",
        createdContent: true,
        layerId: "layer0",
        frame: 0,
      },
    };
    const files = new Map<string, Uint8Array>();
    const meta = await serializeHistoryEntry(entry, "u", 0, files, encode);
    expect(meta.type).toBe("addText");
    expect(files.size).toBe(0);
    if (meta.type !== "addText") {
      throw new Error("expected addText meta");
    }
    const materialized = materializeHistoryEntry(meta, decode);
    expect(materialized.loads.length).toBe(0);
    if (materialized.entry.type !== "addText") {
      throw new Error("expected addText entry");
    }
    expect(materialized.entry.addText).toEqual(entry.addText);
    // Manifest round-trip keeps valid entries and rejects malformed ones.
    const manifest = { version: 1, undo: [meta], redo: [], textures: [] };
    expect(parseHistoryManifest(manifest)?.undo.length).toBe(1);
    const bad = JSON.parse(JSON.stringify(manifest)) as {
      undo: Array<{ addText: Record<string, unknown> }>;
    };
    delete bad.undo[0]?.addText["textId"];
    expect(parseHistoryManifest(bad)).toBeNull();
  });

  it("round-trips a project resize inline without files", async () => {
    const { encode, decode } = await jxlCodec();
    const entry = {
      type: "project-resize" as const,
      projectResize: { beforeWidth: 64, beforeHeight: 64, afterWidth: 100, afterHeight: 80 },
    };
    const files = new Map<string, Uint8Array>();
    const meta = await serializeHistoryEntry(entry, "u", 0, files, encode);
    expect(meta.type).toBe("project-resize");
    expect(files.size).toBe(0);
    if (meta.type !== "project-resize") {
      throw new Error("expected project-resize meta");
    }
    const materialized = materializeHistoryEntry(meta, decode);
    expect(materialized.loads.length).toBe(0);
    if (materialized.entry.type !== "project-resize") {
      throw new Error("expected project-resize entry");
    }
    expect(materialized.entry.projectResize).toEqual(entry.projectResize);
    // Manifest round-trip keeps valid entries and rejects malformed ones.
    const manifest = { version: 1, undo: [meta], redo: [], textures: [] };
    expect(parseHistoryManifest(manifest)?.undo.length).toBe(1);
    const bad = JSON.parse(JSON.stringify(manifest)) as {
      undo: Array<{ projectResize: Record<string, unknown> }>;
    };
    delete bad.undo[0]?.projectResize["afterWidth"];
    expect(parseHistoryManifest(bad)).toBeNull();
    const zero = JSON.parse(JSON.stringify(manifest)) as {
      undo: Array<{ projectResize: Record<string, unknown> }>;
    };
    zero.undo[0]!.projectResize["afterWidth"] = 0;
    expect(parseHistoryManifest(zero)).toBeNull();
  });

  it("round-trips a panel edit inline without files", async () => {
    const { encode, decode } = await jxlCodec();
    const entry = {
      type: "panel" as const,
      panel: {
        panelId: "p1",
        before: { color: "#ffffff", holes: [] as Array<{ id: string; points: Array<{ x: number; y: number }>; frameWidth: number; frameColor: string }> },
        after: {
          color: "#ffffff",
          holes: [{ id: "h1", points: [{ x: 0, y: 0 }, { x: 8, y: 0 }, { x: 8, y: 8 }], frameWidth: 3, frameColor: "#000000" }],
        },
      },
    };
    const files = new Map<string, Uint8Array>();
    const meta = await serializeHistoryEntry(entry, "u", 0, files, encode);
    expect(meta.type).toBe("panel");
    expect(files.size).toBe(0);
    if (meta.type !== "panel") {
      throw new Error("expected panel meta");
    }
    const materialized = materializeHistoryEntry(meta, decode);
    expect(materialized.loads.length).toBe(0);
    if (materialized.entry.type !== "panel") {
      throw new Error("expected panel entry");
    }
    expect(materialized.entry.panel).toEqual(entry.panel);
    const manifest = { version: 1, undo: [meta], redo: [], textures: [] };
    expect(parseHistoryManifest(manifest)?.undo.length).toBe(1);
    const bad = JSON.parse(JSON.stringify(manifest)) as {
      undo: Array<{ panel: { after: { holes: Array<{ points: unknown }> } } }>;
    };
    bad.undo[0]!.panel.after.holes = [{ points: [{ x: 0 }] }];
    expect(parseHistoryManifest(bad)).toBeNull();
  });

  it("round-trips a panel creation inline without files", async () => {
    const { encode, decode } = await jxlCodec();
    const entry = {
      type: "addPanel" as const,
      addPanel: {
        panelId: "p1",
        panelName: "P1",
        document: { color: "#ffffff", holes: [] as Array<{ id: string; points: Array<{ x: number; y: number }>; frameWidth: number; frameColor: string }> },
        contentId: "c1",
        contentName: "C1",
        createdContent: true,
        layerId: "layer0",
        frame: 0,
      },
    };
    const files = new Map<string, Uint8Array>();
    const meta = await serializeHistoryEntry(entry, "u", 0, files, encode);
    expect(meta.type).toBe("addPanel");
    expect(files.size).toBe(0);
    if (meta.type !== "addPanel") {
      throw new Error("expected addPanel meta");
    }
    const materialized = materializeHistoryEntry(meta, decode);
    expect(materialized.loads.length).toBe(0);
    if (materialized.entry.type !== "addPanel") {
      throw new Error("expected addPanel entry");
    }
    expect(materialized.entry.addPanel).toEqual(entry.addPanel);
    const manifest = { version: 1, undo: [meta], redo: [], textures: [] };
    expect(parseHistoryManifest(manifest)?.undo.length).toBe(1);
    const bad = JSON.parse(JSON.stringify(manifest)) as {
      undo: Array<{ addPanel: Record<string, unknown> }>;
    };
    delete bad.undo[0]?.addPanel["panelId"];
    expect(parseHistoryManifest(bad)).toBeNull();
  });

  it("round-trips a floating transform inline without files", async () => {
    const { encode, decode } = await jxlCodec();
    const before = { cx: 10, cy: 20, rotation: 0, flipX: false, flipY: false, scaleX: 1, scaleY: 1, skewX: 0, skewY: 0, rotationX: 0, rotationY: 0 };
    const after = { ...before, cx: 18, rotationY: 0.4 };
    const entry = { type: "floating-transform" as const, transform: { layerId: "layer0", frame: 0, layerName: "L1", before, after } };
    const files = new Map<string, Uint8Array>();
    const meta = await serializeHistoryEntry(entry, "u", 0, files, encode);
    expect(meta.type).toBe("floating-transform");
    expect(files.size).toBe(0);
    if (meta.type !== "floating-transform") {
      throw new Error("expected floating-transform meta");
    }
    expect(meta.transform.layerName).toBe("L1");
    const materialized = materializeHistoryEntry(meta, decode);
    expect(materialized.loads.length).toBe(0);
    if (materialized.entry.type !== "floating-transform") {
      throw new Error("expected floating-transform entry");
    }
    expect(materialized.entry.transform.after).toEqual(after);
    expect(materialized.entry.transform.layerName).toBe("L1");
    // Missing layer name stays tolerable (falls back to the plain label).
    const noName = JSON.parse(JSON.stringify({ version: 1, undo: [meta], redo: [], textures: [] })) as {
      undo: Array<{ type: string; transform: Record<string, unknown> }>;
    };
    delete noName.undo[0]?.transform?.["layerName"];
    expect(parseHistoryManifest(noName)?.undo.length).toBe(1);
    // Wrong-typed fields reject the whole manifest (never a corrupt open).
    const bad = JSON.parse(JSON.stringify({ version: 1, undo: [meta], redo: [], textures: [] })) as {
      undo: Array<{ type: string; transform: Record<string, unknown> }>;
    };
    (bad.undo[0]?.transform as Record<string, unknown>)["frame"] = -1;
    expect(parseHistoryManifest(bad)).toBeNull();
  });

  it("round-trips cut and commit markers with a floating snapshot", async () => {
    const { encode, decode } = await jxlCodec();
    const placement = { cx: 10, cy: 12, rotation: 0, flipX: false, flipY: false, scaleX: 1, scaleY: 1, skewX: 0, skewY: 0, rotationX: 0, rotationY: 0 };
    const snapshot = {
      layerId: "layer0",
      frame: 0,
      textureId: "layer0",
      cutDepth: 3,
      layerName: "L1",
      placement: { ...placement },
      initial: { ...placement, cx: 8 },
      width: 2,
      height: 2,
      buffer: new Uint8ClampedArray([1, 2, 3, 255, 4, 5, 6, 255, 7, 8, 9, 255, 10, 11, 12, 255]),
      mask: new Uint8Array([255, 128, 0, 255]),
    };
    const base = strokeEntry(2, 7);
    if (base.type !== "stroke") {
      throw new Error("expected stroke");
    }
    const cut = { ...base, cutSelection: true as const };
    // Markers + snapshot count toward the byte caps.
    expect(historyEntryTextureBytes(cut)).toBe(historyEntryTextureBytes(base));
    const commit = { ...base, floating: snapshot };
    expect(historyEntryTextureBytes(commit)).toBe(
      historyEntryTextureBytes(base) + snapshot.buffer.byteLength + snapshot.mask.byteLength,
    );
    const files = new Map<string, Uint8Array>();
    const meta = await serializeHistoryEntry(commit, "u", 0, files, encode);
    expect(meta.type).toBe("stroke");
    // Diff before/after plus floating pixels/mask.
    expect(files.size).toBe(4);
    if (meta.type !== "stroke") {
      throw new Error("expected stroke meta");
    }
    expect(meta.cutSelection).toBeUndefined();
    expect(meta.floating?.layerName).toBe("L1");
    expect(meta.floating?.cutDepth).toBe(3);
    const materialized = materializeHistoryEntry(meta, decode);
    expect(materialized.loads.length).toBe(4);
    if (materialized.entry.type !== "stroke") {
      throw new Error("expected stroke entry");
    }
    expect(materialized.entry.floating?.width).toBe(2);
    for (const load of materialized.loads) {
      const bytes = files.get(load.path);
      if (bytes === undefined) {
        throw new Error(`missing file ${load.path}`);
      }
      await load.assign(bytes);
    }
    expect([...(materialized.entry.floating?.buffer ?? [])]).toEqual([...snapshot.buffer]);
    expect([...(materialized.entry.floating?.mask ?? [])]).toEqual([...snapshot.mask]);
    expect(materialized.entry.floating?.placement).toEqual(placement);
    expect(materialized.entry.floating?.layerName).toBe("L1");
    // Legacy manifests without the new fields still parse.
    const legacy = JSON.parse(JSON.stringify({ version: 1, undo: [meta], redo: [], textures: [] })) as {
      undo: Array<{ type: string; floating?: Record<string, unknown> }>;
    };
    delete legacy.undo[0]?.floating;
    expect(parseHistoryManifest(legacy)?.undo.length).toBe(1);
    // A corrupt snapshot rejects the manifest instead of opening half-broken.
    const bad = JSON.parse(JSON.stringify({ version: 1, undo: [meta], redo: [], textures: [] })) as {
      undo: Array<{ type: string; floating?: Record<string, unknown> }>;
    };
    (bad.undo[0]?.floating as Record<string, unknown>)["cutDepth"] = -1;
    expect(parseHistoryManifest(bad)).toBeNull();
  });

  it("round-trips a fit commit snapshot", async () => {
    const { encode, decode } = await jxlCodec();
    const placement = { cx: 4, cy: 4, rotation: 0, flipX: false, flipY: false, scaleX: 1, scaleY: 1, skewX: 0, skewY: 0, rotationX: 0, rotationY: 0 };
    const entry: GnumarusHistoryEntry = {
      type: "fit",
      fit: {
        textureId: "tex0", beforeWidth: 2, beforeHeight: 2, beforeBuffer: createPixelBuffer(2, 2),
        afterWidth: 4, afterHeight: 4, afterBuffer: createPixelBuffer(4, 4), transforms: [],
      },
      floating: {
        layerId: "layer0", frame: 0, textureId: "tex0", cutDepth: 2, placement: { ...placement }, initial: { ...placement },
        width: 1, height: 1, buffer: new Uint8ClampedArray([9, 9, 9, 255]), mask: new Uint8Array([255]),
      },
    };
    const files = new Map<string, Uint8Array>();
    const meta = await serializeHistoryEntry(entry, "u", 0, files, encode);
    expect(meta.type).toBe("fit");
    expect(files.size).toBe(4);
    if (meta.type !== "fit") {
      throw new Error("expected fit meta");
    }
    const materialized = materializeHistoryEntry(meta, decode);
    expect(materialized.loads.length).toBe(4);
    if (materialized.entry.type !== "fit" || materialized.entry.floating === undefined) {
      throw new Error("expected fit entry with snapshot");
    }
    for (const load of materialized.loads) {
      const bytes = files.get(load.path);
      if (bytes === undefined) {
        throw new Error(`missing file ${load.path}`);
      }
      await load.assign(bytes);
    }
    expect([...materialized.entry.floating.buffer]).toEqual([9, 9, 9, 255]);
    expect([...materialized.entry.floating.mask]).toEqual([255]);
  });

  it("loads legacy raw .bin payloads without decoding", async () => {
    const { decode } = await jxlCodec();
    const entry = strokeEntry(4, 6);
    if (entry.type !== "stroke") {
      throw new Error("expected stroke");
    }
    const rawBefore = new Uint8Array(entry.diff.before);
    const rawAfter = new Uint8Array(entry.diff.after);
    const meta = {
      type: "stroke" as const,
      layerId: "layer0",
      diff: {
        x: entry.diff.x,
        y: entry.diff.y,
        w: entry.diff.w,
        h: entry.diff.h,
        before: { file: "history/u0000-stroke-before.bin", width: 4, height: 4, bytes: 64 },
        after: { file: "history/u0000-stroke-after.bin", width: 4, height: 4, bytes: 64 },
      },
    };
    const materialized = materializeHistoryEntry(meta, async () => {
      throw new Error("decoder must not run for legacy .bin files");
    });
    expect(materialized.loads.length).toBe(2);
    await materialized.loads[0]?.assign(rawBefore);
    await materialized.loads[1]?.assign(rawAfter);
    const stroke = materialized.entry;
    if (stroke.type !== "stroke") {
      throw new Error("expected stroke");
    }
    expect([...stroke.diff.before]).toEqual([...entry.diff.before]);
    expect([...stroke.diff.after]).toEqual([...entry.diff.after]);
    void decode;
  });

  it("parses manifests tolerantly", async () => {
    const { encode, decode } = await jxlCodec();
    expect(parseHistoryManifest(undefined)).toBeNull();
    expect(parseHistoryManifest(null)).toBeNull();
    expect(parseHistoryManifest({})).toBeNull();
    const entry = strokeEntry(2, 3);
    const files = new Map<string, Uint8Array>();
    const meta = await serializeHistoryEntry(entry, "u", 0, files, encode);
    const manifest = { version: 1, undo: [meta], redo: [], textures: [] };
    expect(parseHistoryManifest(manifest)?.undo.length).toBe(1);
    expect(parseHistoryManifest({ ...manifest, version: 2 })).toBeNull();
    expect(parseHistoryManifest({ ...manifest, undo: [{ type: "nope" }] })).toBeNull();
    void decode;
  });

  it("rejects mismatched payloads on load", async () => {
    const { encode, decode } = await jxlCodec();
    const entry = strokeEntry(4, 5);
    const files = new Map<string, Uint8Array>();
    const meta = await serializeHistoryEntry(entry, "u", 3, files, encode);
    const materialized = materializeHistoryEntry(meta, decode);
    await expect(materialized.loads[0]?.assign(new Uint8Array(1))).rejects.toThrow();
    // Legacy raw path also rejects short buffers.
    const legacyMeta = {
      type: "stroke" as const,
      layerId: "layer0",
      diff: {
        x: 0,
        y: 0,
        w: 4,
        h: 4,
        before: { file: "history/u0003-stroke-before.bin", width: 4, height: 4, bytes: 64 },
        after: { file: "history/u0003-stroke-after.bin", width: 4, height: 4, bytes: 64 },
      },
    };
    const legacy = materializeHistoryEntry(legacyMeta, decode);
    await expect(legacy.loads[0]?.assign(new Uint8Array(1))).rejects.toThrow();
  });
});
