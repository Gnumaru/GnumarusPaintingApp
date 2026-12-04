import { describe, expect, it } from "vitest";
import { createPixelBuffer } from "../src/canvas/GnumarusPixelBuffer";
import { computeImageDiff, type GnumarusHistoryEntry } from "../src/history/GnumarusHistory";
import {
  historyEntryTextureBytes,
  materializeHistoryEntry,
  parseHistoryManifest,
  selectHistoryToSave,
  serializeHistoryEntry,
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

  it("round-trips a stroke through serialize/materialize with validation", () => {
    const entry = strokeEntry(4, 9);
    const files = new Map<string, Uint8Array>();
    const meta = serializeHistoryEntry(entry, "u", 0, files);
    expect(meta.type).toBe("stroke");
    expect(files.size).toBe(2);
    const materialized = materializeHistoryEntry(meta);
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
      load.assign(bytes);
    }
    const original = entry as { type: "stroke"; diff: { before: Uint8ClampedArray; after: Uint8ClampedArray } };
    expect([...stroke.diff.before]).toEqual([...original.diff.before]);
    expect([...stroke.diff.after]).toEqual([...original.diff.after]);
  });

  it("parses manifests tolerantly", () => {
    expect(parseHistoryManifest(undefined)).toBeNull();
    expect(parseHistoryManifest(null)).toBeNull();
    expect(parseHistoryManifest({})).toBeNull();
    const entry = strokeEntry(2, 3);
    const files = new Map<string, Uint8Array>();
    const meta = serializeHistoryEntry(entry, "u", 0, files);
    const manifest = { version: 1, undo: [meta], redo: [], textures: [] };
    expect(parseHistoryManifest(manifest)?.undo.length).toBe(1);
    expect(parseHistoryManifest({ ...manifest, version: 2 })).toBeNull();
    expect(parseHistoryManifest({ ...manifest, undo: [{ type: "nope" }] })).toBeNull();
  });

  it("rejects mismatched buffer sizes on load", () => {
    const entry = strokeEntry(4, 5);
    const files = new Map<string, Uint8Array>();
    const meta = serializeHistoryEntry(entry, "u", 3, files);
    const materialized = materializeHistoryEntry(meta);
    expect(() => materialized.loads[0]?.assign(new Uint8Array(1))).toThrow();
  });
});
