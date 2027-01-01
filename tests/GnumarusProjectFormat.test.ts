import { describe, expect, it } from "vitest";
import { unzipSync, zipSync } from "fflate";
import type { GnumarusFlyPose } from "../src/canvas/GnumarusFlyCamera";
import type { GnumarusModelLighting } from "../src/settings/GnumarusStorageSettings";
import type { GnumarusBrushPreset } from "../src/canvas/GnumarusBrushPresets";
import {
  cellFilePath,
  collectProjectFileReferences,
  createDefaultProject,
  decodeProjectArchive,
  decodeTextFile,
  encodeProjectArchive,
  encodeTextArchive,
  findStaleProjectPaths,
  parseProject,
  parseAssistantMetas,
  parseExportDialogOptions,
  GNUMARUS_DEFAULT_EXPORT_DIALOG_OPTIONS,
  type GnumarusExportDialogOptions,
  parseToolOptions,
  type GnumarusAssistantMeta,
  type GnumarusToolOptions,
  parseTextFilePath,
  serializeProject,
  staleTextureCandidates,
  decodeSvgFile,
  encodeSvgArchive,
  hdriFilePath,
  model3dFilePath,
  parseHdriFilePath,
  parseModel3dExtension,
  parseModel3dFilePath,
  parseSvgFilePath,
  sniffTextureStorageFormat,
  parseProjectTextureStorage,
  parseProjectBackgroundSettings,
  parseProjectCheckerSettings,
  parseProjectGridSettings,
  textureFileStorageFormat,
  svgArchivePath,
  svgFilePath,
  textArchivePath,
  textFilePath,
  textureAlphaCompanion,
  textureFilePath,
  GNUMARUS_APP_ID,
  GNUMARUS_PROJECT_ARCHIVE_FILE,
  GnumarusProjectError,
} from "../src/project/GnumarusProjectFormat";

describe("GnumarusProjectFormat", () => {
  it("round-trips the default single-layer project with animation", () => {
    const project = createDefaultProject(64, 64);
    expect(project.app).toBe(GNUMARUS_APP_ID);
    expect(project.layers.length).toBe(1);
    expect(project.animation.frames).toBe(1);
    expect(project.animation.frameNames).toEqual(["F1"]);
    expect(project.animation.textures).toEqual([
      { id: "layer0", name: "t1", width: 64, height: 64, file: textureFilePath("layer0") },
    ]);
    expect(project.animation.contents).toEqual([
      {
        id: "content1",
        name: "C1",
        textureId: "layer0",
        textId: null,
        svgId: null,
        model3dId: null,
        tilemapId: null,
        atlasId: null,
        panelId: null,
        hdriId: null,
        flyCam: null,
        transform: { x: 0, y: 0, rotation: 0, flipX: false, flipY: false, scaleX: 1, scaleY: 1, skewX: 0, skewY: 0, rotationX: 0, rotationY: 0 },
      },
    ]);
    expect(project.animation.cells).toEqual([{ layer: "layer0", frame: 0, content: "content1" }]);
    const parsed = parseProject(serializeProject(project));
    expect(parsed).toEqual(project);
  });

  it("round-trips named frame regions and defaults legacy files to none", () => {
    const project = createDefaultProject(64, 64);
    project.animation.regions = [
      { id: "region1", name: "Head", frame: 0, x: 1, y: 2, w: 10, h: 12 },
      { id: "region2", name: "Body", frame: 0, x: 20, y: 20, w: 30, h: 30 },
    ];
    const parsed = parseProject(serializeProject(project));
    expect(parsed.animation.regions).toEqual(project.animation.regions);
    // Legacy files without the regions key load with no regions.
    const legacy = JSON.parse(serializeProject(project)) as Record<string, unknown>;
    const animation = legacy["animation"] as Record<string, unknown>;
    delete animation["regions"];
    expect(parseProject(JSON.stringify(legacy)).animation.regions).toEqual([]);
    // Legacy texture-anchored regions are dropped instead of failing the open.
    const textured = JSON.parse(serializeProject(project)) as Record<string, unknown>;
    const texturedAnimation = textured["animation"] as Record<string, unknown>;
    texturedAnimation["regions"] = [
      { id: "region1", name: "Head", textureId: "layer0", x: 1, y: 2, w: 10, h: 12 },
    ];
    expect(parseProject(JSON.stringify(textured)).animation.regions).toEqual([]);
  });

  it("rejects regions with bad ids, names, frames or boxes", () => {
    const bad = (regions: unknown): string | null => {
      try {
        const project = createDefaultProject(64, 64);
        (project.animation as { regions: unknown }).regions = regions;
        parseProject(serializeProject(project));
        return null;
      } catch (error) {
        return error instanceof Error ? error.message : String(error);
      }
    };
    expect(bad([{ id: "region1", name: "A", frame: 3, x: 0, y: 0, w: 1, h: 1 }])).toMatch(/invalid frame/);
    expect(
      bad([
        { id: "region1", name: "A", frame: 0, x: 0, y: 0, w: 1, h: 1 },
        { id: "region1", name: "B", frame: 0, x: 0, y: 0, w: 1, h: 1 },
      ]),
    ).toMatch(/duplicate region ids/);
    expect(
      bad([
        { id: "region1", name: "A", frame: 0, x: 0, y: 0, w: 1, h: 1 },
        { id: "region2", name: "A", frame: 0, x: 0, y: 0, w: 1, h: 1 },
      ]),
    ).toMatch(/duplicate region names/);
    expect(bad([{ id: "region1", name: "", frame: 0, x: 0, y: 0, w: 1, h: 1 }])).toMatch(/invalid region name/);
    expect(bad([{ id: "region1", name: "A", frame: 0, x: 0.5, y: 0, w: 1, h: 1 }])).toMatch(/non-integer box/);
    expect(bad([{ id: "region1", name: "A", frame: 0, x: 0, y: 0, w: 0, h: 1 }])).toMatch(/outside its frame/);
    expect(bad([{ id: "region1", name: "A", frame: 0, x: 60, y: 60, w: 10, h: 10 }])).toMatch(/outside its frame/);
    expect(bad("regions")).toMatch(/invalid regions/);
  });

  it("round-trips nested layers and sanitizes bad parents to roots", () => {
    const base = createDefaultProject(64, 64);
    const layerTemplate = base.layers[0] as { id: string; name: string };
    void layerTemplate;
    const makeLayerSet = (ids: Array<{ id: string; parentId?: string }>): typeof base.layers => {
      return ids.map((entry) => ({
        id: entry.id,
        name: entry.id.toUpperCase(),
        visible: true,
        opacity: 1,
        blend: "normal" as const,
        lockedChannels: { r: false, g: false, b: false, a: false },
        ...(entry.parentId === undefined ? {} : { parentId: entry.parentId }),
      }));
    };
    const makeAnimationFor = (ids: string[]): typeof base.animation => {
      return {
        ...base.animation,
        textures: ids.map((id, index) => ({
          id,
          name: `t${index + 1}`,
          width: 64,
          height: 64,
          file: textureFilePath(id),
        })),
        contents: ids.map((id, index) => ({
          id: `content${index + 1}`,
          name: `C${index + 1}`,
          textureId: id,
          textId: null,
          svgId: null,
          model3dId: null,
          tilemapId: null,
          panelId: null,
          flyCam: null,
          transform: base.animation.contents[0]?.transform ?? {
            x: 0, y: 0, rotation: 0, flipX: false, flipY: false, scaleX: 1, scaleY: 1,
            skewX: 0, skewY: 0, rotationX: 0, rotationY: 0,
          },
        })),
        cells: ids.map((id, index) => ({ layer: id, frame: 0, content: `content${index + 1}` })),
      };
    };
    const nestedIds = [{ id: "b" }, { id: "c1", parentId: "a" }, { id: "a" }];
    const nested = {
      ...base,
      layers: makeLayerSet(nestedIds),
      animation: makeAnimationFor(["b", "c1", "a"]),
    };
    const parsed = parseProject(serializeProject(nested));
    expect(parsed.layers.map((layer) => [layer.id, layer.parentId ?? null])).toEqual([
      ["b", null],
      ["c1", "a"],
      ["a", null],
    ]);
    const badIds = [{ id: "x", parentId: "missing" }, { id: "y", parentId: "y" }, { id: "p", parentId: "q" }, { id: "q", parentId: "p" }];
    const bad = {
      ...base,
      layers: makeLayerSet(badIds),
      animation: makeAnimationFor(["x", "y", "p", "q"]),
    };
    const cleaned = parseProject(serializeProject(bad));
    expect(cleaned.layers.find((layer) => layer.id === "x")?.parentId ?? null).toBeNull();
    expect(cleaned.layers.find((layer) => layer.id === "y")?.parentId ?? null).toBeNull();
    const byId = new Map(cleaned.layers.map((layer) => [layer.id, layer.parentId ?? null]));
    const masked = {
      ...base,
      layers: makeLayerSet([{ id: "p" }, { id: "m", parentId: "p" }]).map((layer) =>
        layer.id === "m" ? { ...layer, mask: true } : layer,
      ),
      animation: makeAnimationFor(["p", "m"]),
    };
    const parsedMask = parseProject(serializeProject(masked));
    expect(parsedMask.layers.find((layer) => layer.id === "m")?.mask).toBe(true);
    expect(parsedMask.layers.find((layer) => layer.id === "p")?.mask).toBeUndefined();
    const badMask = {
      ...base,
      layers: [
        { id: "r", name: "R", visible: true, opacity: 1, blend: "normal" as const, lockedChannels: { r: false, g: false, b: false, a: false }, mask: true },
      ],
      animation: makeAnimationFor(["r"]),
    };
    const cleanedMask = parseProject(serializeProject(badMask));
    expect(cleanedMask.layers[0]?.mask).toBeUndefined();

    for (const start of ["p", "q"]) {
      const seen = new Set<string>();
      let current: string | null | undefined = start;
      while (typeof current === "string") {
        expect(seen.has(current)).toBe(false);
        seen.add(current);
        current = byId.get(current) ?? null;
      }
    }
  });

  it("migrates legacy layers to a single-frame animation", () => {
    const parsed = parseProject(
      JSON.stringify({
        app: GNUMARUS_APP_ID,
        version: 1,
        width: 64,
        height: 64,
        layers: [{ id: "layer0", name: "Layer 1", visible: true, opacity: 1, cells: [{ frame: 0, file: "cells/layer0_frame0.png" }] }],
      }),
    );
    expect(parsed.layers[0]).toMatchObject({ id: "layer0" });
    expect(parsed.layers[0]?.width).toBeUndefined();
    expect(parsed.animation.frames).toBe(1);
    expect(parsed.animation.frameNames).toEqual(["F1"]);
    expect(parsed.animation.defaultFrameDuration).toBe(0.25);
    expect(parsed.animation.frameDurations).toEqual([]);
    expect(parsed.animation.textures).toEqual([
      { id: "layer0", name: "t1", width: 64, height: 64, file: "cells/layer0_frame0.png" },
    ]);
    expect(parsed.animation.cells).toEqual([{ layer: "layer0", frame: 0, content: "content1" }]);
    const reparsed = parseProject(serializeProject(parsed));
    expect(reparsed).toEqual(parsed);
  });

  it("migrates legacy layers with explicit sizes and transforms", () => {
    const parsed = parseProject(
      JSON.stringify({
        app: GNUMARUS_APP_ID,
        version: 1,
        width: 64,
        height: 64,
        layers: [
          {
            id: "layer0",
            name: "Layer 0",
            visible: true,
            opacity: 0.5,
            width: 32,
            height: 16,
            transform: { x: 1, y: 2, rotation: 0.5, flipX: true, flipY: false, scaleX: 1, scaleY: 1, skewX: 0, skewY: 0, rotationX: 0, rotationY: 0 },
            lockedChannels: { r: true, g: false, b: false, a: false },
            cells: [{ frame: 0, file: "cells/layer0_frame0.png" }],
          },
        ],
      }),
    );
    expect(parsed.animation.textures[0]).toMatchObject({ id: "layer0", width: 32, height: 16 });
    expect(parsed.animation.contents[0]).toMatchObject({
      textureId: "layer0",
      textId: null,
      svgId: null,
      model3dId: null,
      tilemapId: null,
      panelId: null,
      flyCam: null,
      transform: { x: 1, y: 2, rotation: 0.5, flipX: true, flipY: false, scaleX: 1, scaleY: 1, skewX: 0, skewY: 0, rotationX: 0, rotationY: 0 },
    });
    expect(parsed.layers[0]).toMatchObject({ opacity: 0.5, lockedChannels: { r: true, g: false, b: false, a: false } });
  });

  it("round-trips shared contents across frames", () => {
    const project = createDefaultProject(8, 8);
    project.animation.frames = 3;
    project.animation.frameNames = ["Frame 1", "Frame 2", "Frame 3"];
    project.animation.contents.push({
      id: "content2",
      name: "Content 2",
      textureId: null,
      textId: null,
      svgId: null,
      model3dId: null,
      tilemapId: null,
      atlasId: null,
      panelId: null,
      hdriId: null,
      flyCam: null,
      transform: { x: 0, y: 0, rotation: 0, flipX: false, flipY: false, scaleX: 1, scaleY: 1, skewX: 0, skewY: 0, rotationX: 0, rotationY: 0 },
    });
    project.animation.cells.push(
      { layer: "layer0", frame: 1, content: "content1" },
      { layer: "layer0", frame: 2, content: "content2" },
    );
    project.animation.defaultFrameDuration = 0.25;
    project.animation.frameDurations = [
      { frame: 0, duration: 0.12 },
      { frame: 2, duration: 0.5 },
    ];
    const parsed = parseProject(serializeProject(project));
    expect(parsed).toEqual(project);
    expect(parsed.animation.defaultFrameDuration).toBe(0.25);
    expect(parsed.animation.frameDurations).toEqual([
      { frame: 0, duration: 0.12 },
      { frame: 2, duration: 0.5 },
    ]);
  });

  it("builds predictable texture paths", () => {
    expect(textureFilePath("layer0")).toBe("textures/layer0.png");
    expect(textureFilePath("tex12")).toBe("textures/tex12.png");
    expect(cellFilePath("layer0", 0)).toBe("cells/layer0_frame0.png");
  });

  it("rejects invalid project files", () => {
    expect(() => parseProject("not json")).toThrow(GnumarusProjectError);
    expect(() => parseProject("{}")).toThrow(GnumarusProjectError);
    expect(() =>
      parseProject(JSON.stringify({ app: "other", version: 1, width: 8, height: 8, layers: [] })),
    ).toThrow(GnumarusProjectError);
    const ok = createDefaultProject(8, 8);
    expect(() =>
      parseProject(serializeProject({ ...ok, width: 0 })),
    ).toThrow(GnumarusProjectError);
    expect(() =>
      parseProject(
        serializeProject({
          ...ok,
          animation: { ...ok.animation, frames: 0, cells: [] },
        }),
      ),
    ).toThrow(GnumarusProjectError);
    expect(() =>
      parseProject(
        serializeProject({
          ...ok,
          animation: { ...ok.animation, cells: [{ layer: "layer0", frame: 9, content: "content1" }] },
        }),
      ),
    ).toThrow(GnumarusProjectError);
    expect(() =>
      parseProject(
        serializeProject({
          ...ok,
          animation: { ...ok.animation, cells: [{ layer: "missing", frame: 0, content: "content1" }] },
        }),
      ),
    ).toThrow(GnumarusProjectError);
    expect(() =>
      parseProject(
        serializeProject({
          ...ok,
          animation: { ...ok.animation, cells: [{ layer: "layer0", frame: 0, content: "missing" }] },
        }),
      ),
    ).toThrow(GnumarusProjectError);
    expect(() =>
      parseProject(
        serializeProject({
          ...ok,
          animation: { ...ok.animation, frameDurations: [{ frame: 5, duration: 100 }] },
        }),
      ),
    ).toThrow(GnumarusProjectError);
    expect(() =>
      parseProject(
        serializeProject({
          ...ok,
          animation: {
            ...ok.animation,
            frameDurations: [
              { frame: 0, duration: 100 },
              { frame: 0, duration: 200 },
            ],
          },
        }),
      ),
    ).toThrow(GnumarusProjectError);
    expect(() =>
      parseProject(serializeProject({ ...ok, animation: { ...ok.animation, defaultFrameDuration: "fast" as unknown as number } })),
    ).toThrow(GnumarusProjectError);
    expect(() =>
      parseProject(
        serializeProject({
          ...ok,
          animation: { ...ok.animation, frameNames: ["", "Frame 2"].slice(0, 1) },
        }),
      ),
    ).toThrow(GnumarusProjectError);
    expect(() =>
      parseProject(
        JSON.stringify({
          ...JSON.parse(serializeProject(ok)) as Record<string, unknown>,
          animation: {
            ...ok.animation,
            frames: 2,
            frameNames: ["only-one"],
          },
        }),
      ),
    ).toThrow(GnumarusProjectError);
  });

  it("migrates projects without frame names to defaults", () => {
    const raw = JSON.parse(serializeProject(createDefaultProject(8, 8))) as {
      animation: Record<string, unknown>;
    } & Record<string, unknown>;
    const animation = raw.animation;
    delete animation["frameNames"];
    const parsed = parseProject(JSON.stringify(raw));
    expect(parsed.animation.frameNames).toEqual(["F1"]);
  });

  it("round-trips custom frame names", () => {
    const project = createDefaultProject(8, 8);
    project.animation.frames = 2;
    project.animation.frameNames = ["Intro", "Outro"];
    project.animation.cells.push({ layer: "layer0", frame: 1, content: "content1" });
    const parsed = parseProject(serializeProject(project));
    expect(parsed.animation.frameNames).toEqual(["Intro", "Outro"]);
  });

  it("migrates version 1 millisecond durations to seconds", () => {
    const raw = JSON.parse(serializeProject(createDefaultProject(8, 8))) as Record<string, unknown>;
    raw["version"] = 1;
    const animation = raw["animation"] as Record<string, unknown>;
    animation["frames"] = 2;
    animation["frameNames"] = ["F1", "F2"];
    animation["defaultFrameDuration"] = 250;
    animation["frameDurations"] = [{ frame: 1, duration: 500 }];
    animation["namedAnimations"] = [
      { name: "walk", loop: "forward", frames: [{ frame: 0, duration: 400 }] },
    ];
    const parsed = parseProject(JSON.stringify(raw));
    expect(parsed.version).toBe(3);
    expect(parsed.animation.defaultFrameDuration).toBe(0.25);
    expect(parsed.animation.frameDurations).toEqual([{ frame: 1, duration: 0.5 }]);
    expect(parsed.animation.namedAnimations).toEqual([
      { name: "walk", loop: true, pingpong: false, reverse: false, color: "#000000", frames: [{ frame: 0, duration: 0.4 }] },
    ]);
  });

  it("defaults to no named animations for legacy files", () => {
    const raw = JSON.parse(serializeProject(createDefaultProject(8, 8))) as {
      animation: Record<string, unknown>;
    } & Record<string, unknown>;
    const animation = raw.animation;
    delete animation["namedAnimations"];
    delete animation["activeAnimation"];
    const parsed = parseProject(JSON.stringify(raw));
    expect(parsed.animation.namedAnimations).toEqual([]);
    expect(parsed.animation.activeAnimation).toBeNull();
  });

  it("round-trips named animations with overrides", () => {
    const project = createDefaultProject(8, 8);
    project.animation.frames = 4;
    project.animation.frameNames = ["Frame 1", "Frame 2", "Frame 3", "Frame 4"];
    project.animation.namedAnimations = [
      {
        name: "walk",
        loop: true,
        pingpong: false,
        reverse: false,
        color: "#123456",
        frames: [
          { frame: 0, duration: 0.4 },
          { frame: 1, duration: null },
          { frame: 2, duration: null },
          { frame: 3, duration: null },
        ],
      },
      { name: "idle", loop: true, pingpong: true, reverse: false, color: "#000000", frames: [{ frame: 1, duration: 0.2 }] },
      { name: "moon", loop: true, pingpong: false, reverse: true, frames: [{ frame: 2, duration: null }] },
      { name: "yoyo", loop: true, pingpong: true, reverse: true, frames: [{ frame: 0, duration: null }] },
    ];
    project.animation.activeAnimation = "walk";
    const parsed = parseProject(serializeProject(project));
    expect(parsed.animation.namedAnimations).toEqual([
      {
        name: "walk",
        loop: true,
        pingpong: false,
        reverse: false,
        color: "#123456",
        frames: [
          { frame: 0, duration: 0.4 },
          { frame: 1, duration: null },
          { frame: 2, duration: null },
          { frame: 3, duration: null },
        ],
      },
      { name: "idle", loop: true, pingpong: true, reverse: false, color: "#000000", frames: [{ frame: 1, duration: 0.2 }] },
      { name: "moon", loop: true, pingpong: false, reverse: true, color: "#000000", frames: [{ frame: 2, duration: null }] },
      { name: "yoyo", loop: true, pingpong: true, reverse: true, color: "#000000", frames: [{ frame: 0, duration: null }] },
    ]);
    expect(parsed.animation.activeAnimation).toBe("walk");
  });

  it("migrates legacy reverse loops to the reverse flag and validates flags", () => {
    const base = createDefaultProject(8, 8);
    base.animation.frames = 2;
    base.animation.frameNames = ["F1", "F2"];
    const raw = JSON.parse(serializeProject(base)) as {
      animation: Record<string, unknown>;
    } & Record<string, unknown>;
    const animation = raw.animation;
    animation["namedAnimations"] = [
      { name: "Back", loop: "backward", frames: [{ frame: 0, duration: null }] },
      { name: "Yo", loop: "ping-pong-backward", frames: [{ frame: 1, duration: null }] },
      { name: "Old", loop: "forward", backward: true, frames: [{ frame: 0, duration: null }] },
    ];
    expect(parseProject(JSON.stringify(raw)).animation.namedAnimations).toEqual([
      { name: "Back", loop: true, pingpong: false, reverse: true, color: "#000000", frames: [{ frame: 0, duration: null }] },
      { name: "Yo", loop: true, pingpong: true, reverse: true, color: "#000000", frames: [{ frame: 1, duration: null }] },
      { name: "Old", loop: true, pingpong: false, reverse: true, color: "#000000", frames: [{ frame: 0, duration: null }] },
    ]);
    animation["namedAnimations"] = [{ name: "Bad", loop: true, pingpong: "yes", reverse: false, frames: [] }];
    expect(() => parseProject(JSON.stringify(raw))).toThrow(/invalid loop flags/);
  });

  it("round-trips the active layer and coerces unknown ids to the top layer", () => {
    const project = createDefaultProject(8, 8);
    project.animation.activeLayer = "layer0";
    expect(parseProject(serializeProject(project)).animation.activeLayer).toBe("layer0");
    const raw = JSON.parse(serializeProject(createDefaultProject(8, 8))) as {
      animation: Record<string, unknown>;
    } & Record<string, unknown>;
    const animation = raw.animation;
    delete animation["activeLayer"];
    expect(parseProject(JSON.stringify(raw)).animation.activeLayer).toBeUndefined();
    animation["activeLayer"] = "ghost";
    expect(parseProject(JSON.stringify(raw)).animation.activeLayer).toBeUndefined();
    animation["activeLayer"] = 42;
    expect(() => parseProject(JSON.stringify(raw))).toThrow(GnumarusProjectError);
    animation["activeLayer"] = "";
    expect(() => parseProject(JSON.stringify(raw))).toThrow(GnumarusProjectError);
  });

  it("rejects malformed named animations but coerces unknown selections", () => {
    const raw = JSON.parse(serializeProject(createDefaultProject(8, 8))) as {
      animation: Record<string, unknown>;
    } & Record<string, unknown>;
    const animation = raw.animation;
    animation["namedAnimations"] = [{ name: "walk", loop: "sideways", frames: [] }];
    expect(() => parseProject(JSON.stringify(raw))).toThrow(GnumarusProjectError);
    animation["namedAnimations"] = [
      { name: "walk", loop: "forward", frames: [{ frame: 0, duration: null }] },
      { name: "walk", loop: "none", frames: [] },
    ];
    expect(() => parseProject(JSON.stringify(raw))).toThrow(/duplicated animation name/);
    animation["namedAnimations"] = [{ name: "walk", loop: "forward", frames: [{ frame: 9, duration: null }] }];
    expect(() => parseProject(JSON.stringify(raw))).toThrow(GnumarusProjectError);
    animation["namedAnimations"] = [];
    animation["activeAnimation"] = "ghost";
    expect(parseProject(JSON.stringify(raw)).animation.activeAnimation).toBeNull();
    animation["activeAnimation"] = 42;
    expect(() => parseProject(JSON.stringify(raw))).toThrow(GnumarusProjectError);
  });

  it("packs the project JSON as a max-compression zip with identical bytes", () => {
    expect(GNUMARUS_PROJECT_ARCHIVE_FILE).toBe("project.gpa");
    const project = createDefaultProject(64, 64);
    project.animation.textures.push(
      ...Array.from({ length: 24 }, (_, index) => ({
        id: `layer${index + 1}`,
        name: `t${index + 1}`,
        width: 64,
        height: 64,
        file: `textures/t${index + 1}.jxl`,
      })),
    );
    const jsonText = serializeProject(project);
    const archived = encodeProjectArchive(jsonText);
    expect(Array.from(archived.slice(0, 2))).toEqual([0x50, 0x4b]);
    expect(archived.length).toBeLessThan(jsonText.length);
    const entries = unzipSync(archived);
    expect(Object.keys(entries).sort()).toEqual(["project.json"]);
    expect(new TextDecoder().decode(entries["project.json"] as Uint8Array)).toBe(jsonText);
    expect(parseProject(decodeProjectArchive(archived))).toEqual(project);
  });

  it("rejects corrupt archives with clear errors", () => {
    expect(() => decodeProjectArchive(new Uint8Array([1, 2, 3, 4]))).toThrow(/not a valid zip archive/);
    expect(() => decodeProjectArchive(new Uint8Array(0))).toThrow(/not a valid zip archive/);
    expect(() => decodeProjectArchive(zipSync({ "other.txt": new Uint8Array([1]) }))).toThrow(
      /no project\.json inside/,
    );
  });

  it("maps JPEG color files to their alpha companions", () => {
    expect(textureAlphaCompanion("textures/t1.jpg")).toBe("textures/t1.alpha.jpg");
    expect(textureAlphaCompanion("textures/t1.alpha.jpg")).toBeNull();
    expect(textureAlphaCompanion("textures/t1.png")).toBeNull();
    expect(textureAlphaCompanion("textures/t1.jxl")).toBeNull();
    expect(textureAlphaCompanion("textures/t1.webp")).toBeNull();
  });

  it("collects texture, companion and legacy cell references", () => {
    const project = createDefaultProject(64, 64);
    project.animation.textures = [
      { id: "a", name: "t1", width: 64, height: 64, file: "textures/t1.jpg" },
      { id: "b", name: "t2", width: 64, height: 64, file: "textures/t2.png" },
    ];
    project.layers = [
      {
        id: "layer0",
        name: "L1",
        visible: true,
        opacity: 1,
        lockedChannels: { r: false, g: false, b: false, a: false },
        cells: [{ frame: 0, file: "cells/layer0_frame0.png" }],
      },
    ];
    expect(collectProjectFileReferences(project)).toEqual(
      new Set(["textures/t1.jpg", "textures/t1.alpha.jpg", "textures/t2.png", "cells/layer0_frame0.png"]),
    );
  });

  it("lists every texture candidate for one stem", () => {
    expect(staleTextureCandidates("t1").sort()).toEqual(
      ["textures/t1.jxl", "textures/t1.webp", "textures/t1.avif", "textures/t1.png", "textures/t1.jpg", "textures/t1.alpha.jpg"].sort(),
    );
  });

  it("finds old paths missing from the new set", () => {
    expect(
      findStaleProjectPaths(
        ["project.gpa", "textures/t1.jxl", "textures/t1.alpha.jpg"],
        new Set(["project.gpa", "textures/t1.png"]),
      ).sort(),
    ).toEqual(["textures/t1.alpha.jpg", "textures/t1.jxl"].sort());
    expect(findStaleProjectPaths([], new Set(["project.gpa"]))).toEqual([]);
  });

  it("round-trips text entries shared across contents", () => {
    const project = createDefaultProject(8, 8);
    project.animation.frames = 2;
    project.animation.frameNames = ["F1", "F2"];
    project.animation.texts.push({ id: "text1", name: "T1", document: { html: "<div>Hello <b>bold</b></div>" } });
    project.animation.contents.push({
      id: "content2",
      name: "C2",
      textureId: null,
      textId: "text1",
      svgId: null,
      model3dId: null,
      tilemapId: null,
      panelId: null,
      flyCam: null,
      transform: { x: 5, y: 5, rotation: 0, flipX: false, flipY: false, scaleX: 1, scaleY: 1, skewX: 0, skewY: 0, rotationX: 0, rotationY: 0 },
    });
    project.animation.cells.push({ layer: "layer0", frame: 1, content: "content2" });
    const parsed = parseProject(serializeProject(project));
    expect(parsed.animation.texts).toEqual([
      { id: "text1", name: "T1", document: { html: "<div>Hello <b>bold</b></div>" } },
    ]);
    expect(parsed.animation.contents[1]).toMatchObject({ textureId: null, textId: "text1" });
  });

  it("migrates v2 projects without texts", () => {
    const project = createDefaultProject(8, 8);
    const downgraded = JSON.parse(serializeProject(project)) as Record<string, unknown>;
    downgraded["version"] = 2;
    const animation = downgraded["animation"] as Record<string, unknown>;
    delete animation["texts"];
    delete (animation["contents"] as Array<Record<string, unknown>>)[0]?.["textId"];
    const parsed = parseProject(JSON.stringify(downgraded));
    expect(parsed.version).toBe(3);
    expect(parsed.animation.texts).toEqual([]);
    expect(parsed.animation.contents[0]).toMatchObject({ textureId: "layer0", textId: null });
  });

  it("rejects unknown text references and dual texture+text contents", () => {
    const ok = createDefaultProject(8, 8);
    expect(() =>
      parseProject(
        serializeProject({
          ...ok,
          animation: {
            ...ok.animation,
            contents: [{ ...ok.animation.contents[0], textId: "missing" }],
          },
        }),
      ),
    ).toThrow(GnumarusProjectError);
    expect(() =>
      parseProject(
        serializeProject({
          ...ok,
          animation: {
            ...ok.animation,
            texts: [{ id: "text1", name: "T1", document: { html: "<div>Hi</div>" } }],
            contents: [{ ...ok.animation.contents[0], textId: "text1" }],
          },
        }),
      ),
    ).toThrow(GnumarusProjectError);
    expect(() =>
      parseProject(
        serializeProject({
          ...ok,
          animation: { ...ok.animation, texts: [{ id: "t", name: 7 as unknown as string, document: { html: "<div>x</div>" } }] },
        }),
      ),
    ).toThrow(GnumarusProjectError);
  });

  it("sanitizes text html on load", () => {
    const project = createDefaultProject(8, 8);
    project.animation.texts.push({
      id: "text1",
      name: "T1",
      document: { html: '<div onclick="evil()">x<script>bad()</script></div>' },
    });
    const parsed = parseProject(serializeProject(project));
    expect(parsed.animation.texts).toEqual([{ id: "text1", name: "T1", document: { html: "<div>x</div>" } }]);
  });

  it("maps text entries to external files and back", () => {
    expect(textFilePath("text1")).toBe("texts/text1.html");
    expect(textArchivePath("text1")).toBe("texts/text1.zip");
    expect(parseTextFilePath("texts/text1.html")).toBe("texts/text1.html");
    expect(parseTextFilePath("texts/my-text_2.zip")).toBe("texts/my-text_2.zip");
    expect(parseTextFilePath("texts/text1.png")).toBeNull();
    expect(parseTextFilePath("textures/t1.jxl")).toBeNull();
    expect(parseTextFilePath("texts/../../evil.html")).toBeNull();
    expect(parseTextFilePath("texts/.html")).toBeNull();
    expect(parseTextFilePath(undefined)).toBeNull();
  });

  it("round-trips single-file text archives", () => {
    const html = "<div>Hello <b>bold</b></div>";
    const bytes = encodeTextArchive("text1", html);
    expect(decodeTextFile("texts/text1.zip", bytes)).toBe(html);
    expect(decodeTextFile("texts/text1.html", new TextEncoder().encode(html))).toBe(html);
    expect(() => decodeTextFile("texts/text1.zip", new Uint8Array([1, 2, 3]))).toThrow(GnumarusProjectError);
    expect(() =>
      decodeTextFile("texts/text1.zip", zipSync({ "other.html": new TextEncoder().encode(html) }, { level: 9 })),
    ).toThrow(GnumarusProjectError);
    expect(() =>
      decodeTextFile(
        "texts/text1.zip",
        zipSync(
          { "text1.html": new TextEncoder().encode(html), "extra.html": new TextEncoder().encode("x") },
          { level: 9 },
        ),
      ),
    ).toThrow(GnumarusProjectError);
    expect(() => decodeTextFile("textures/t1.jxl", bytes)).toThrow(GnumarusProjectError);
  });

  it("parses external text references and rejects bad ones", () => {
    const project = createDefaultProject(8, 8);
    project.animation.texts.push({ id: "text1", name: "T1", file: "texts/text1.html" });
    project.animation.texts.push({ id: "text2", name: "T2", file: "texts/text2.zip" });
    const parsed = parseProject(serializeProject(project));
    expect(parsed.animation.texts).toEqual([
      { id: "text1", name: "T1", file: "texts/text1.html" },
      { id: "text2", name: "T2", file: "texts/text2.zip" },
    ]);
    expect(collectProjectFileReferences(parsed)).toContain("texts/text1.html");
    expect(collectProjectFileReferences(parsed)).toContain("texts/text2.zip");
    const both = createDefaultProject(8, 8);
    both.animation.texts.push({ id: "t", name: "T", document: { html: "<div>x</div>" }, file: "texts/t.html" } as never);
    expect(() => parseProject(serializeProject(both))).toThrow(GnumarusProjectError);
    const neither = createDefaultProject(8, 8);
    neither.animation.texts.push({ id: "t", name: "T" } as never);
    expect(() => parseProject(serializeProject(neither))).toThrow(GnumarusProjectError);
    for (const bad of ["texts/t.png", "texts/../t.html", "other/t.html", "texts/t.html/"]) {
      const invalid = createDefaultProject(8, 8);
      invalid.animation.texts.push({ id: "t", name: "T", file: bad });
      expect(() => parseProject(serializeProject(invalid))).toThrow(GnumarusProjectError);
    }
    const duplicate = createDefaultProject(8, 8);
    duplicate.animation.texts.push({ id: "t1", name: "A", file: "texts/shared.html" });
    duplicate.animation.texts.push({ id: "t2", name: "B", file: "texts/shared.html" });
    expect(() => parseProject(serializeProject(duplicate))).toThrow(GnumarusProjectError);
  });

  it("maps vector graphics to external files and back", () => {
    expect(svgFilePath("vec1")).toBe("svgs/vec1.svg");
    expect(svgArchivePath("vec1")).toBe("svgs/vec1.zip");
    expect(parseSvgFilePath("svgs/vec1.svg")).toBe("svgs/vec1.svg");
    expect(parseSvgFilePath("svgs/my-vec_2.zip")).toBe("svgs/my-vec_2.zip");
    expect(parseSvgFilePath("svgs/vec1.html")).toBeNull();
    expect(parseSvgFilePath("svgs/../vec1.svg")).toBeNull();
    expect(parseSvgFilePath("texts/vec1.svg")).toBeNull();
    expect(parseSvgFilePath(undefined)).toBeNull();
  });

  it("round-trips single-file vector archives", () => {
    const svg = '<svg width="10" height="10"><rect width="10" height="10"/></svg>';
    const bytes = encodeSvgArchive("vec1", svg);
    expect(decodeSvgFile("svgs/vec1.zip", bytes)).toBe(svg);
    expect(decodeSvgFile("svgs/vec1.svg", new TextEncoder().encode(svg))).toBe(svg);
    expect(() => decodeSvgFile("svgs/vec1.zip", new Uint8Array([1, 2, 3]))).toThrow(GnumarusProjectError);
    expect(() =>
      decodeSvgFile("svgs/vec1.zip", zipSync({ "other.svg": new TextEncoder().encode(svg) }, { level: 9 })),
    ).toThrow(GnumarusProjectError);
    expect(() => decodeSvgFile("texts/vec1.svg", bytes)).toThrow(GnumarusProjectError);
  });

  it("parses external vector references and rejects bad ones", () => {
    const project = createDefaultProject(8, 8);
    project.animation.svgs.push({ id: "vec1", name: "V1", document: { svg: "<svg></svg>" } });
    project.animation.svgs.push({ id: "vec2", name: "V2", file: "svgs/vec2.zip" });
    project.animation.contents.push({
      id: "content2",
      name: "C2",
      textureId: null,
      textId: null,
      svgId: "vec1",
      model3dId: null,
      tilemapId: null,
      panelId: null,
      flyCam: null,
      transform: { x: 0, y: 0, rotation: 0, flipX: false, flipY: false, scaleX: 1, scaleY: 1, skewX: 0, skewY: 0, rotationX: 0, rotationY: 0 },
    });
    const parsed = parseProject(serializeProject(project));
    expect(parsed.animation.svgs).toEqual([
      { id: "vec1", name: "V1", document: { svg: "<svg></svg>" } },
      { id: "vec2", name: "V2", file: "svgs/vec2.zip" },
    ]);
    expect(parsed.animation.contents[1]).toMatchObject({ svgId: "vec1" });
    expect(collectProjectFileReferences(parsed)).toContain("svgs/vec2.zip");
    const both = createDefaultProject(8, 8);
    both.animation.svgs.push({ id: "v", name: "V", document: { svg: "<svg></svg>" }, file: "svgs/v.svg" } as never);
    expect(() => parseProject(serializeProject(both))).toThrow(GnumarusProjectError);
    const neither = createDefaultProject(8, 8);
    neither.animation.svgs.push({ id: "v", name: "V" } as never);
    expect(() => parseProject(serializeProject(neither))).toThrow(GnumarusProjectError);
    const duplicate = createDefaultProject(8, 8);
    duplicate.animation.svgs.push({ id: "v1", name: "A", file: "svgs/shared.svg" });
    duplicate.animation.svgs.push({ id: "v2", name: "B", file: "svgs/shared.svg" });
    expect(() => parseProject(serializeProject(duplicate))).toThrow(GnumarusProjectError);
    const unknown = createDefaultProject(8, 8);
    unknown.animation.contents[0] = { ...unknown.animation.contents[0], svgId: "missing" };
    expect(() => parseProject(serializeProject(unknown))).toThrow(GnumarusProjectError);
    const dual = createDefaultProject(8, 8);
    dual.animation.texts.push({ id: "t", name: "T", document: { html: "<div>x</div>" } });
    dual.animation.contents[0] = { ...dual.animation.contents[0], textId: "t", svgId: "v" };
    dual.animation.svgs.push({ id: "v", name: "V", document: { svg: "<svg></svg>" } });
    expect(() => parseProject(serializeProject(dual))).toThrow(GnumarusProjectError);
  });

  it("maps 3D models to files and validates extensions", () => {
    expect(model3dFilePath("car1", "glb")).toBe("3dmodels/car1.glb");
    expect(model3dFilePath("car1", "GLB")).toBe("3dmodels/car1.glb");
    expect(parseModel3dExtension("car.glb")).toBe("glb");
    expect(parseModel3dExtension("CAR.FBX")).toBe("fbx");
    expect(parseModel3dExtension("scene.blend")).toBe("blend");
    expect(parseModel3dExtension("SCENE.BLEND")).toBe("blend");
    expect(parseModel3dExtension("car.txt")).toBeNull();
    expect(parseModel3dExtension("car")).toBeNull();
    expect(parseModel3dFilePath("3dmodels/car1.glb")).toBe("3dmodels/car1.glb");
    expect(parseModel3dFilePath("3dmodels/my-car_2.obj")).toBe("3dmodels/my-car_2.obj");
    expect(parseModel3dFilePath("3dmodels/scene1.blend")).toBe("3dmodels/scene1.blend");
    expect(parseModel3dFilePath("3dmodels/car1.txt")).toBeNull();
    expect(parseModel3dFilePath("3dmodels/../car1.glb")).toBeNull();
    expect(parseModel3dFilePath("textures/car1.glb")).toBeNull();
    expect(parseModel3dFilePath(undefined)).toBeNull();
  });

  it("parses 3D model references and rejects bad ones", () => {
    const project = createDefaultProject(8, 8);
    project.animation.models3d.push({ id: "model1", name: "M1", file: "3dmodels/model1.glb" });
    project.animation.contents.push({
      id: "content2",
      name: "C2",
      textureId: null,
      textId: null,
      svgId: null,
      model3dId: "model1",
      tilemapId: null,
      panelId: null,
      flyCam: null,
      transform: { x: 0, y: 0, rotation: 0, flipX: false, flipY: false, scaleX: 1, scaleY: 1, skewX: 0, skewY: 0, rotationX: 0, rotationY: 0 },
    });
    const parsed = parseProject(serializeProject(project));
    expect(parsed.animation.models3d).toEqual([
      {
        id: "model1",
        name: "M1",
        file: "3dmodels/model1.glb",
        view: { azimuth: 39.8, elevation: 24.1, distance: 3.43, panX: 0, panY: 0 },
        lighting: "unlit",
      },
    ]);
    expect(parsed.animation.contents[1]).toMatchObject({ model3dId: "model1" });
    expect(collectProjectFileReferences(parsed)).toContain("3dmodels/model1.glb");
    const lit = createDefaultProject(8, 8);
    lit.animation.models3d.push({ id: "model1", name: "M1", file: "3dmodels/model1.glb", lighting: "lit" });
    expect(parseProject(serializeProject(lit)).animation.models3d[0]).toMatchObject({ lighting: "lit" });
    const litGarbage = createDefaultProject(8, 8);
    litGarbage.animation.models3d.push({
      id: "model1",
      name: "M1",
      file: "3dmodels/model1.glb",
      lighting: "bright" as unknown as GnumarusModelLighting,
    });
    expect(parseProject(serializeProject(litGarbage)).animation.models3d[0]).toMatchObject({ lighting: "unlit" });
    const fly = createDefaultProject(8, 8);
    fly.animation.models3d.push({ id: "model1", name: "M1", file: "3dmodels/model1.glb" });
    fly.animation.contents[0] = {
      ...fly.animation.contents[0],
      textureId: null,
      model3dId: "model1",
      flyCam: { yawDeg: 12.5, pitchDeg: 200, x: 1, y: 2, z: 3 },
    };
    expect(parseProject(serializeProject(fly)).animation.contents[0]).toMatchObject({
      model3dId: "model1",
      flyCam: { yawDeg: 12.5, pitchDeg: 89, x: 1, y: 2, z: 3 },
    });
    const flyGarbage = createDefaultProject(8, 8);
    flyGarbage.animation.contents[0] = {
      ...flyGarbage.animation.contents[0],
      flyCam: { yawDeg: 1 } as unknown as GnumarusFlyPose,
    };
    expect(parseProject(serializeProject(flyGarbage)).animation.contents[0]?.flyCam).toBeNull();
    const badExt = createDefaultProject(8, 8);
    badExt.animation.models3d.push({ id: "m", name: "M", file: "3dmodels/m.txt" });
    expect(() => parseProject(serializeProject(badExt))).toThrow(GnumarusProjectError);
    const duplicate = createDefaultProject(8, 8);
    duplicate.animation.models3d.push({ id: "m1", name: "A", file: "3dmodels/shared.obj" });
    duplicate.animation.models3d.push({ id: "m2", name: "B", file: "3dmodels/shared.obj" });
    expect(() => parseProject(serializeProject(duplicate))).toThrow(GnumarusProjectError);
    const unknown = createDefaultProject(8, 8);
    unknown.animation.contents[0] = { ...unknown.animation.contents[0], model3dId: "missing" };
    expect(() => parseProject(serializeProject(unknown))).toThrow(GnumarusProjectError);
    const dual = createDefaultProject(8, 8);
    dual.animation.texts.push({ id: "t", name: "T", document: { html: "<div>x</div>" } });
    dual.animation.contents[0] = { ...dual.animation.contents[0], textId: "t", model3dId: "v" };
    dual.animation.models3d.push({ id: "v", name: "V", file: "3dmodels/v.stl" });
    expect(() => parseProject(serializeProject(dual))).toThrow(GnumarusProjectError);
  });

  it("maps HDRI files and round-trips HDRI content references", () => {
    expect(hdriFilePath("env1", "HDR")).toBe("hdri/env1.hdr");
    expect(hdriFilePath("env2", "exr")).toBe("hdri/env2.exr");
    expect(parseHdriFilePath("hdri/env1.hdr")).toBe("hdri/env1.hdr");
    expect(parseHdriFilePath("hdri/env2.EXR")).toBe("hdri/env2.EXR");
    expect(parseHdriFilePath("hdri/env.png")).toBeNull();
    expect(parseHdriFilePath("textures/env.hdr")).toBeNull();
    expect(parseHdriFilePath("hdri/../env.hdr")).toBeNull();
    const project = createDefaultProject(8, 8);
    project.animation.hdris = [
      {
        id: "hdri1",
        name: "Env",
        file: "hdri/hdri1.exr",
        width: 8,
        height: 4,
        toneMapping: {
          operator: "reinhard",
          exposure: 1.5,
          gamma: 2,
          reinhardKey: 0.25,
          reinhardWhite: 20,
          logBase: 3,
          maxLuminance: 50,
        },
      },
    ];
    project.animation.contents.push({
      id: "content2",
      name: "C2",
      textureId: null,
      textId: null,
      svgId: null,
      model3dId: null,
      tilemapId: null,
      atlasId: null,
      panelId: null,
      hdriId: "hdri1",
      flyCam: null,
      transform: { x: 0, y: 0, rotation: 0, flipX: false, flipY: false, scaleX: 1, scaleY: 1, skewX: 0, skewY: 0, rotationX: 0, rotationY: 0 },
    });
    const parsed = parseProject(serializeProject(project));
    expect(parsed.animation.hdris).toEqual(project.animation.hdris);
    expect(parsed.animation.contents[1]).toMatchObject({ hdriId: "hdri1", textureId: null });
    expect(collectProjectFileReferences(parsed)).toContain("hdri/hdri1.exr");
    const legacy = JSON.parse(serializeProject(createDefaultProject(8, 8))) as Record<string, unknown>;
    delete (legacy["animation"] as Record<string, unknown>)["hdris"];
    expect(parseProject(JSON.stringify(legacy)).animation.hdris).toEqual([]);
    const badPath = createDefaultProject(8, 8);
    (badPath.animation.hdris ??= []).push({ id: "h", name: "H", file: "hdri/h.png" });
    expect(() => parseProject(serializeProject(badPath))).toThrow(GnumarusProjectError);
    const duplicate = createDefaultProject(8, 8);
    (duplicate.animation.hdris ??= []).push(
      { id: "h1", name: "A", file: "hdri/shared.hdr" },
      { id: "h2", name: "B", file: "hdri/shared.hdr" },
    );
    expect(() => parseProject(serializeProject(duplicate))).toThrow(GnumarusProjectError);
    const unknown = createDefaultProject(8, 8);
    unknown.animation.contents[0] = { ...unknown.animation.contents[0], hdriId: "missing" };
    expect(() => parseProject(serializeProject(unknown))).toThrow(GnumarusProjectError);
    const dual = createDefaultProject(8, 8);
    (dual.animation.hdris ??= []).push({ id: "h", name: "H", file: "hdri/h.hdr" });
    dual.animation.contents[0] = { ...dual.animation.contents[0], hdriId: "h", svgId: "v" };
    dual.animation.svgs.push({ id: "v", name: "V", document: { svg: "<svg></svg>" } });
    expect(() => parseProject(serializeProject(dual))).toThrow(GnumarusProjectError);
  });

  it("parses tilemaps and rejects bad ones", () => {
    const project = createDefaultProject(8, 8);
    project.animation.tilemaps.push({
      id: "tm1",
      name: "TM1",
      tilesetId: "layer0",
      tileWidth: 16,
      tileHeight: 16,
      tiles: [{ x: 0, y: 0, tx: 1, ty: 2, flipH: true, flipV: false, rot: 90 }],
    });
    project.animation.contents.push({
      id: "content2",
      name: "C2",
      textureId: null,
      textId: null,
      svgId: null,
      model3dId: null,
      tilemapId: "tm1",
      flyCam: null,
      transform: { x: 0, y: 0, rotation: 0, flipX: false, flipY: false, scaleX: 1, scaleY: 1, skewX: 0, skewY: 0, rotationX: 0, rotationY: 0 },
    });
    const parsed = parseProject(serializeProject(project));
    expect(parsed.animation.tilemaps).toEqual([
      {
        id: "tm1",
        name: "TM1",
        tilesetId: "layer0",
        tileWidth: 16,
        tileHeight: 16,
        tiles: [{ x: 0, y: 0, tx: 1, ty: 2, flipH: true, flipV: false, rot: 90 }],
      },
    ]);
    expect(parsed.animation.contents[1]).toMatchObject({ tilemapId: "tm1" });
    const missingTileset = createDefaultProject(8, 8);
    missingTileset.animation.tilemaps.push({
      id: "t",
      name: "T",
      tilesetId: "nope",
      tileWidth: 16,
      tileHeight: 16,
      tiles: [],
    });
    expect(() => parseProject(serializeProject(missingTileset))).toThrow(GnumarusProjectError);
    const badDims = createDefaultProject(8, 8);
    badDims.animation.tilemaps.push({
      id: "t",
      name: "T",
      tilesetId: "layer0",
      tileWidth: 0,
      tileHeight: 16,
      tiles: [],
    });
    expect(() => parseProject(serializeProject(badDims))).toThrow(GnumarusProjectError);
    const badTile = createDefaultProject(8, 8);
    badTile.animation.tilemaps.push({
      id: "t",
      name: "T",
      tilesetId: "layer0",
      tileWidth: 16,
      tileHeight: 16,
      tiles: [{ x: 0, y: 0, tx: 0, ty: 0, flipH: false, flipV: false, rot: 45 }],
    } as never);
    expect(() => parseProject(serializeProject(badTile))).toThrow(GnumarusProjectError);
    const duplicate = createDefaultProject(8, 8);
    duplicate.animation.tilemaps.push({
      id: "t",
      name: "A",
      tilesetId: "layer0",
      tileWidth: 16,
      tileHeight: 16,
      tiles: [{ x: 0, y: 0, tx: 0, ty: 0, flipH: false, flipV: false, rot: 0 }],
    });
    duplicate.animation.tilemaps.push({
      id: "t",
      name: "B",
      tilesetId: "layer0",
      tileWidth: 16,
      tileHeight: 16,
      tiles: [],
    });
    expect(() => parseProject(serializeProject(duplicate))).toThrow(GnumarusProjectError);
    const unknown = createDefaultProject(8, 8);
    unknown.animation.contents[0] = { ...unknown.animation.contents[0], tilemapId: "missing" };
    expect(() => parseProject(serializeProject(unknown))).toThrow(GnumarusProjectError);
    const dual = createDefaultProject(8, 8);
    dual.animation.tilemaps.push({
      id: "t",
      name: "T",
      tilesetId: "layer0",
      tileWidth: 8,
      tileHeight: 8,
      tiles: [],
    });
    dual.animation.contents[0] = { ...dual.animation.contents[0], textId: "t", tilemapId: "t" };
    dual.animation.texts.push({ id: "t", name: "T", document: { html: "<div>x</div>" } });
    expect(() => parseProject(serializeProject(dual))).toThrow(GnumarusProjectError);
  });

  it("parses paintable texture atlases and rejects bad ones", () => {
    const project = createDefaultProject(8, 8);
    (project.animation.atlases ??= []).push({
      id: "a1",
      name: "A1",
      tileSize: 512,
      tiles: [
        { x: 0, y: 0, textureId: "layer0" },
        { x: -1, y: 2, textureId: "layer0" },
      ],
    });
    project.animation.contents.push({
      id: "content2",
      name: "C2",
      textureId: null,
      textId: null,
      svgId: null,
      model3dId: null,
      tilemapId: null,
      atlasId: "a1",
      panelId: null,
      flyCam: null,
      transform: { x: 0, y: 0, rotation: 0, flipX: false, flipY: false, scaleX: 1, scaleY: 1, skewX: 0, skewY: 0, rotationX: 0, rotationY: 0 },
    });
    const parsed = parseProject(serializeProject(project));
    expect(parsed.animation.atlases).toEqual([
      {
        id: "a1",
        name: "A1",
        tileSize: 512,
        tiles: [
          { x: 0, y: 0, textureId: "layer0" },
          { x: -1, y: 2, textureId: "layer0" },
        ],
      },
    ]);
    expect(parsed.animation.contents[1]).toMatchObject({ atlasId: "a1" });
    const badSize = createDefaultProject(8, 8);
    (badSize.animation.atlases ??= []).push({ id: "a", name: "A", tileSize: 256, tiles: [] });
    expect(() => parseProject(serializeProject(badSize))).toThrow(GnumarusProjectError);
    const unknownTexture = createDefaultProject(8, 8);
    (unknownTexture.animation.atlases ??= []).push({
      id: "a",
      name: "A",
      tileSize: 512,
      tiles: [{ x: 0, y: 0, textureId: "missing" }],
    });
    expect(() => parseProject(serializeProject(unknownTexture))).toThrow(GnumarusProjectError);
    const duplicate = createDefaultProject(8, 8);
    (duplicate.animation.atlases ??= []).push({
      id: "a",
      name: "A",
      tileSize: 512,
      tiles: [
        { x: 0, y: 0, textureId: "layer0" },
        { x: 0, y: 0, textureId: "layer0" },
      ],
    });
    expect(() => parseProject(serializeProject(duplicate))).toThrow(GnumarusProjectError);
    const unknown = createDefaultProject(8, 8);
    unknown.animation.contents[0] = { ...unknown.animation.contents[0], atlasId: "missing" };
    expect(() => parseProject(serializeProject(unknown))).toThrow(GnumarusProjectError);
    const dual = createDefaultProject(8, 8);
    (dual.animation.atlases ??= []).push({ id: "a", name: "A", tileSize: 512, tiles: [] });
    dual.animation.contents[0] = { ...dual.animation.contents[0], textureId: null, atlasId: "a", tilemapId: "t" };
    dual.animation.tilemaps.push({
      id: "t",
      name: "T",
      tilesetId: "layer0",
      tileWidth: 8,
      tileHeight: 8,
      tiles: [],
    });
    expect(() => parseProject(serializeProject(dual))).toThrow(GnumarusProjectError);
  });

  it("parses comic panels and rejects bad ones", () => {
    const project = createDefaultProject(8, 8);
    (project.animation.panels ??= []).push({
      id: "p1",
      name: "P1",
      document: {
        color: "#ffffff",
        holes: [
          { id: "h1", points: [{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 4, y: 4 }], frameWidth: 3, frameColor: "#000000" },
        ],
      },
    });
    project.animation.contents.push({
      id: "content2",
      name: "C2",
      textureId: null,
      textId: null,
      svgId: null,
      model3dId: null,
      tilemapId: null,
      panelId: "p1",
      flyCam: null,
      transform: { x: 0, y: 0, rotation: 0, flipX: false, flipY: false, scaleX: 1, scaleY: 1, skewX: 0, skewY: 0, rotationX: 0, rotationY: 0 },
    });
    const parsed = parseProject(serializeProject(project));
    expect(parsed.animation.panels).toEqual([
      {
        id: "p1",
        name: "P1",
        document: {
          color: "#ffffff",
          holes: [
            { id: "h1", points: [{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 4, y: 4 }], frameWidth: 3, frameColor: "#000000" },
          ],
        },
      },
    ]);
    expect(parsed.animation.contents[1]).toMatchObject({ panelId: "p1" });
    const badColor = createDefaultProject(8, 8);
    (badColor.animation.panels ??= []).push({ id: "p", name: "P", document: { color: "white", holes: [] } });
    expect(() => parseProject(serializeProject(badColor))).toThrow(GnumarusProjectError);
    const badHole = createDefaultProject(8, 8);
    (badHole.animation.panels ??= []).push({
      id: "p",
      name: "P",
      document: { color: "#ffffff", holes: [{ id: "h", points: [{ x: 0, y: 0 }], frameWidth: 0, frameColor: "#000000" }] },
    });
    expect(() => parseProject(serializeProject(badHole))).toThrow(GnumarusProjectError);
    const unknown = createDefaultProject(8, 8);
    unknown.animation.contents[0] = { ...unknown.animation.contents[0], panelId: "missing" };
    expect(() => parseProject(serializeProject(unknown))).toThrow(GnumarusProjectError);
    const dual = createDefaultProject(8, 8);
    (dual.animation.panels ??= []).push({ id: "p", name: "P", document: { color: "#ffffff", holes: [] } });
    dual.animation.contents[0] = { ...dual.animation.contents[0], panelId: "p" };
    expect(() => parseProject(serializeProject(dual))).toThrow(GnumarusProjectError);
  });
});

describe("GnumarusToolOptions", () => {
  function validToolOptions(): GnumarusToolOptions {
    return {
      brushPresetName: "Soft Round",
      brush: {
        version: 1,
        name: "Soft Round",
        brushSize: 16,
        brushSizeMin: 4,
        brushShape: "circle",
        brushTipKind: "soft",
        brushHardness: 0.5,
        brushSpacing: 0.15,
        brushFlow: 1,
        pressureResponse: "size+opacity",
        pressureSizeCurve: "linear",
        pressureAlphaCurve: "linear",
        paintFuzzy: 0,
        paintGrainStrength: 0,
        paintGrainScale: 8,
        tiltSizeAmount: 0,
        speedFadeAmount: 0,
        tipAngleMode: "none",
        paintScatter: 0,
        paintScatterBothAxes: false,
        paintCount: 1,
        paintCountJitter: 0,
        tipFixedAngle: 0,
        paintAngleJitter: 0,
        paintRoundness: 1,
        paintRoundnessJitter: 0,
        paintRoundnessMin: 1,
        paintSizeJitter: 0,
        paintSizeMin: 1,
        paintHueJitter: 0,
        paintSatJitter: 0,
        paintBrightJitter: 0,
        airbrushRate: 0,
        smudgeRate: 0,
        smudgeWet: 0,
        paintDualScale: 1,
        paintDualStrength: 0.5,
        pixelSprayDensity: 1,
        brushDither: false,
        brushColorMode: "solid",
        shadeDirection: "forward",
        blendMode: "normal",
        accumulate: true,
        symmetryMode: "off",
        wrapMode: "off",
      },
      brushAngle: 10,
      brushSource: "tip",
      selectionBrushMode: "stamp",
      paintTipName: "",
      paintDualName: "",
      maxBrushSize: 512,
      lineWidth: 2,
      lineWidthMin: 1,
      lineShape: "circle",
      lineAntialias: true,
      curveWidth: 2,
      curveWidthMin: 1,
      curveShape: "square",
      curveAntialias: true,
      shapeWidth: 4,
      shapeFilled: true,
      shapeAntialias: false,
      gradientMode: "radial",
      gradientDither: true,
      retouchSize: 12,
      shadeMode: "darken",
      shadeHuePath: "longest",
      shadeAmount: 0.5,
      blurMode: "sharpen",
      recolorTolerance: 180,
      recolorModel: "okhsl",
      bucketThreshold: 16,
      bucketContiguous: false,
      bucketGapSize: 3,
      featherRadius: 3,
      growShrinkPx: 2,
      tileTilesetId: null,
      pressureSensitivity: false,
      assistantSnapDistance: 200,
    };
  }

  it("round-trips a complete snapshot through JSON", () => {
    const parsed = parseToolOptions(JSON.parse(JSON.stringify(validToolOptions())));
    expect(parsed).toEqual(validToolOptions());
  });

  it("defaults a legacy snapshot without shadeHuePath to shortest", () => {
    const legacy = { ...validToolOptions(), shadeHuePath: undefined };
    const parsed = parseToolOptions(JSON.parse(JSON.stringify(legacy)));
    expect(parsed?.shadeHuePath).toBe("shortest");
  });
  it("defaults a legacy snapshot without recolorModel to hsl and migrates 0..100 tolerance", () => {
    const legacy = { ...validToolOptions(), recolorModel: undefined, recolorTolerance: 30 };
    const parsed = parseToolOptions(JSON.parse(JSON.stringify(legacy)));
    expect(parsed?.recolorModel).toBe("hsl");
    expect(parsed?.recolorTolerance).toBe(77);
  });


  it("treats a missing section as keep-current-settings", () => {
    expect(parseToolOptions(undefined)).toBeUndefined();
    expect(parseToolOptions(null)).toBeUndefined();
  });

  it("rejects malformed snapshots", () => {
    expect(() => parseToolOptions(42)).toThrow(GnumarusProjectError);
    expect(() => parseToolOptions({ ...validToolOptions(), brushPresetName: "" })).toThrow(GnumarusProjectError);
    expect(() => parseToolOptions({ ...validToolOptions(), brush: { version: 1 } })).toThrow(GnumarusProjectError);
    expect(() => parseToolOptions({ ...validToolOptions(), brushAngle: "x" })).toThrow(GnumarusProjectError);
    expect(() => parseToolOptions({ ...validToolOptions(), maxBrushSize: 0 })).toThrow(GnumarusProjectError);
    expect(() => parseToolOptions({ ...validToolOptions(), lineWidth: -1 })).toThrow(GnumarusProjectError);
    expect(() => parseToolOptions({ ...validToolOptions(), gradientMode: "conic" })).toThrow(GnumarusProjectError);
    expect(() => parseToolOptions({ ...validToolOptions(), bucketContiguous: 1 })).toThrow(GnumarusProjectError);
    expect(() => parseToolOptions({ ...validToolOptions(), bucketGapSize: 99 })).toThrow(GnumarusProjectError);
    expect(() => parseToolOptions({ ...validToolOptions(), bucketGapSize: -1 })).toThrow(GnumarusProjectError);
    expect(() => parseToolOptions({ ...validToolOptions(), featherRadius: 99 })).toThrow(GnumarusProjectError);
    expect(() => parseToolOptions({ ...validToolOptions(), recolorTolerance: 256 })).toThrow(GnumarusProjectError);
  });

  it("round-trips remembered brush parameters for every preset", () => {
    const options = validToolOptions();
    const chalk: GnumarusBrushPreset = {
      ...options.brush,
      name: "Chalk",
      brushSize: 3,
      brushSizeMin: 1,
      brushAngle: 42,
      brushAntialias: true,
      brushPixelPerfect: true,
      brushSource: "selection",
      selectionBrushMode: "origin",
      stabilizerMode: "follow",
      ropeLength: 33,
      followStrength: 77,
      pixelSprayDensity: 0.4,
      brushDither: true,
      brushColorMode: "palette",
      shadeDirection: "backward",
    };
    options.brushPresetStates = [options.brush, chalk];
    const parsed = parseToolOptions(JSON.parse(JSON.stringify(options)));
    expect(parsed).toEqual(options);
    expect(parsed?.brushPresetStates?.map((state) => state.name)).toEqual(["Soft Round", "Chalk"]);
  });

  it("keeps legacy tool options without preset memories and rejects malformed memories", () => {
    const options = validToolOptions();
    options.brushPresetStates = [options.brush];
    const { brushPresetStates: _dropped, ...legacy } = options;
    const parsedLegacy = parseToolOptions(JSON.parse(JSON.stringify(legacy)));
    expect(parsedLegacy?.brushPresetStates).toBeUndefined();
    expect(parsedLegacy?.brush).toEqual(options.brush);
    expect(() => parseToolOptions({ ...options, brushPresetStates: "bogus" })).toThrow(GnumarusProjectError);
    expect(() => parseToolOptions({ ...options, brushPresetStates: [{ version: 1 }] })).toThrow(GnumarusProjectError);
    expect(() =>
      parseToolOptions({ ...options, brushPresetStates: [options.brush, { ...options.brush }] }),
    ).toThrow(GnumarusProjectError);
  });

  it("defaults a missing gap size so older snapshots still open", () => {
    const { bucketGapSize: _dropped, ...legacy } = validToolOptions();
    expect(parseToolOptions(legacy)?.bucketGapSize).toBe(0);
  });

  it("defaults a missing snap distance to 200 so older snapshots still open", () => {
    const { assistantSnapDistance: _dropped, ...legacy } = validToolOptions();
    expect(parseToolOptions(JSON.parse(JSON.stringify(legacy)))?.assistantSnapDistance).toBe(200);
    const custom = { ...validToolOptions(), assistantSnapDistance: 150 };
    expect(parseToolOptions(JSON.parse(JSON.stringify(custom)))?.assistantSnapDistance).toBe(150);
  });

  it("omits tool options from legacy projects", () => {
    const project = createDefaultProject(8, 8);
    expect(project.toolOptions).toBeUndefined();
    expect(parseProject(serializeProject(project)).toolOptions).toBeUndefined();
  });
});

describe("GnumarusAssistantMetas", () => {
  function validAssistant(): GnumarusAssistantMeta {
    return {
      id: "a1",
      name: "Assistant 1",
      type: "ruler",
      visible: true,
      locked: false,
      snapping: true,
      handles: [
        { x: -10, y: 0 },
        { x: 10, y: 0 },
      ],
      options: {},
    };
  }

  it("round-trips a complete entry through JSON", () => {
    expect(parseAssistantMetas(JSON.parse(JSON.stringify([validAssistant()])))).toEqual([validAssistant()]);
  });

  it("treats a missing section as no assistants", () => {
    expect(parseAssistantMetas(undefined)).toEqual([]);
    expect(parseAssistantMetas(null)).toEqual([]);
    const project = createDefaultProject(8, 8);
    expect(parseProject(serializeProject(project)).assistants).toBeUndefined();
  });

  it("skips invalid entries instead of throwing", () => {
    expect(() => parseAssistantMetas(42)).toThrow(GnumarusProjectError);
    expect(() => parseAssistantMetas("nope")).toThrow(GnumarusProjectError);
    // Not an array at all is a corrupt file; bad entries inside are skipped.
    const mixed = [
      validAssistant(),
      { id: "", name: "Empty", type: "ruler", handles: [{ x: 0, y: 0 }, { x: 1, y: 1 }] },
      { id: "a2", name: "Unknown", type: "teleporter", handles: [{ x: 0, y: 0 }, { x: 1, y: 1 }] },
      { id: "a3", name: "Short", type: "ruler", handles: [{ x: 0, y: 0 }] },
      { id: "a4", name: "NaN", type: "ruler", handles: [{ x: 0, y: 0 }, { x: Number.NaN, y: 1 }] },
      { id: "a1", name: "Dupe", type: "ruler", handles: [{ x: 0, y: 0 }, { x: 1, y: 1 }] },
    ];
    expect(parseAssistantMetas(JSON.parse(JSON.stringify(mixed, (_key, value) => (typeof value === "number" && Number.isNaN(value) ? "NaN-marker" : value))))).toEqual([
      validAssistant(),
    ]);
  });

  it("round-trips assistants through a saved project", () => {
    const project = createDefaultProject(8, 8);
    project.assistants = [validAssistant()];
    expect(parseProject(serializeProject(project)).assistants).toEqual([validAssistant()]);
  });

  it("round-trips the solo flag and rejects non-boolean solo", () => {
    const solo = { ...validAssistant(), solo: true };
    expect(parseAssistantMetas(JSON.parse(JSON.stringify([solo])))).toEqual([solo]);
    const bad = { ...validAssistant(), id: "a9", solo: "yes" };
    expect(parseAssistantMetas(JSON.parse(JSON.stringify([validAssistant(), bad])))).toEqual([validAssistant()]);
  });

  it("upgrades legacy single-handle vanishing points to the rig", () => {
    const legacy = { id: "a9", name: "Vanishing point 1", type: "vanishing-point", handles: [{ x: 5, y: 6 }] };
    expect(parseAssistantMetas(JSON.parse(JSON.stringify([legacy])))).toEqual([
      {
        id: "a9",
        name: "Vanishing point 1",
        type: "vanishing-point",
        handles: [
          { x: 5, y: 6 },
          { x: -27, y: 6 },
          { x: -59, y: 6 },
          { x: 37, y: 6 },
          { x: 69, y: 6 },
        ],
      },
    ]);
  });

  it("upgrades legacy center-first ellipse handles preserving the shape", () => {
    const legacy = { id: "a9", name: "Ellipse 1", type: "ellipse", handles: [{ x: 0, y: 0 }, { x: 20, y: 0 }, { x: 0, y: 10 }] };
    expect(parseAssistantMetas(JSON.parse(JSON.stringify([legacy])))).toEqual([
      {
        id: "a9",
        name: "Ellipse 1",
        type: "ellipse",
        handles: [
          { x: -20, y: 0 },
          { x: 20, y: 0 },
          { x: 0, y: 10 },
        ],
      },
    ]);
  });

  it("upgrades legacy 6-handle perspective ellipses dropping to the quad", () => {
    const legacy = {
      id: "a9",
      name: "Perspective ellipse 1",
      type: "perspective-ellipse",
      handles: [
        { x: 0, y: 0 },
        { x: 40, y: 0 },
        { x: 40, y: 40 },
        { x: 0, y: 40 },
        { x: 20, y: 20 },
        { x: 30, y: 30 },
      ],
    };
    expect(parseAssistantMetas(JSON.parse(JSON.stringify([legacy])))).toEqual([
      {
        id: "a9",
        name: "Perspective ellipse 1",
        type: "perspective-ellipse",
        handles: [
          { x: 0, y: 0 },
          { x: 40, y: 0 },
          { x: 40, y: 40 },
          { x: 0, y: 40 },
        ],
      },
    ]);
  });
});

describe("GnumarusExportDialogOptions", () => {
  function validExportDialog(): GnumarusExportDialogOptions {
    return {
      ...GNUMARUS_DEFAULT_EXPORT_DIALOG_OPTIONS,
      tab: "sheet",
      frame: 3,
      format: "image/webp",
      lossless: false,
      quality: 80,
      webpMethod: 1,
      webpEffortLevel: 2,
      webpNearLossless: 3,
      jxlEffort: 4,
      avifSpeed: 5,
      animation: "walk",
      animatedFormat: "webm-video",
      animatedLossless: false,
      animatedQuality: 70,
      animatedWebpMethod: 6,
      animatedWebpEffortLevel: 9,
      animatedWebpNearLossless: 50,
      animatedJxlEffort: 10,
      animatedAvifSpeed: 0,
      sheetSource: "both",
      sheetAnimations: ["walk", "idle"],
      sheetRegions: ["Head"],
      sheetFrames: "1,3-5",
      sheetLayout: "packed",
      sheetTrim: "individual",
      sheetExtrude: true,
      sheetBorder: true,
      sheetPadding: true,
      sheetInnerPadding: true,
      sheetAllowRotation: false,
      sheetVisibleLayersOnly: false,
      sheetAnimationData: false,
      sheetDebugCorners: true,
      sheetCount: 4,
      sheetFullSize: true,
      sheetFormat: "image/jpeg",
      sheetLossless: false,
      sheetQuality: 75,
      sheetWebpMethod: 2,
      sheetWebpEffortLevel: 8,
      sheetWebpNearLossless: 25,
      sheetJxlEffort: 3,
      sheetAvifSpeed: 9,
      sheetNameStem: "my-sheet",
      atlasId: "atlas2",
      atlasFormat: "image/webp",
      atlasLossless: false,
      atlasQuality: 66,
      atlasWebpMethod: 5,
      atlasWebpEffortLevel: 1,
      atlasWebpNearLossless: 75,
      atlasAvifSpeed: 4,
      atlasFolderName: "my-atlas",
      background: true,
      backgroundType: "paper",
      solidColor: "#123456",
      backgroundPaper: "b",
      checkerWidth: 32,
      checkerHeight: 8,
      checkerColorA: "#111111",
      checkerColorB: "#222222",
    };
  }

  it("round-trips a complete snapshot through JSON", () => {
    const parsed = parseExportDialogOptions(JSON.parse(JSON.stringify(validExportDialog())));
    expect(parsed).toEqual(validExportDialog());
  });

  it("treats a missing section as keep-current-settings", () => {
    expect(parseExportDialogOptions(undefined)).toBeUndefined();
    expect(parseExportDialogOptions(null)).toBeUndefined();
    expect(parseExportDialogOptions("nope")).toBeUndefined();
    const project = createDefaultProject(8, 8);
    expect(parseProject(serializeProject(project)).exportDialog).toBeUndefined();
  });

  it("falls back per field instead of bricking the project", () => {
    const d = GNUMARUS_DEFAULT_EXPORT_DIALOG_OPTIONS;
    const parsed = parseExportDialogOptions({
      tab: "everywhere",
      frame: -3,
      format: "",
      lossless: "yes",
      quality: 500,
      webpMethod: 99,
      webpEffortLevel: -5,
      webpNearLossless: "off",
      jxlEffort: 99,
      avifSpeed: -2,
      animation: 42,
      animatedFormat: "",
      animatedLossless: 0,
      animatedQuality: Number.NaN,
      animatedWebpMethod: 2.9,
      animatedWebpEffortLevel: 88,
      animatedWebpNearLossless: "max",
      animatedJxlEffort: -5,
      animatedAvifSpeed: 11,
      sheetSource: "frames",
      sheetAnimations: ["ok", 7],
      sheetRegions: {},
      sheetFrames: 9,
      sheetLayout: "masonry",
      sheetTrim: "auto",
      sheetExtrude: 1,
      sheetBorder: "yes",
      sheetPadding: null,
      sheetInnerPadding: 0,
      sheetAllowRotation: 1,
      sheetVisibleLayersOnly: null,
      sheetAnimationData: "true",
      sheetDebugCorners: 0,
      sheetCount: 2.5,
      sheetFullSize: "false",
      sheetFormat: "",
      sheetLossless: [],
      sheetQuality: -10,
      sheetWebpMethod: "x",
      sheetWebpEffortLevel: 99,
      sheetWebpNearLossless: 250,
      sheetJxlEffort: 3.7,
      sheetAvifSpeed: 99,
      sheetNameStem: 5,
      atlasId: 7,
      atlasFormat: "",
      atlasLossless: "no",
      atlasQuality: Number.NaN,
      atlasWebpMethod: -1,
      atlasWebpEffortLevel: 4.9,
      atlasWebpNearLossless: 50,
      atlasAvifSpeed: 99,
      atlasFolderName: {},
      background: 1,
      backgroundType: "gradient",
      solidColor: "red",
      backgroundPaper: "z",
      checkerWidth: 0,
      checkerHeight: 999,
      checkerColorA: "#12345",
      checkerColorB: null,
    });
    expect(parsed).toEqual({
      ...d,
      frame: 1,
      lossless: true,
      quality: 100,
      webpMethod: 6,
      webpEffortLevel: 0,
      jxlEffort: 10,
      avifSpeed: 0,
      animatedWebpMethod: 2,
      animatedWebpEffortLevel: 9,
      animatedJxlEffort: 1,
      animatedAvifSpeed: 10,
      sheetWebpEffortLevel: 9,
      sheetJxlEffort: 3,
      sheetAvifSpeed: 10,
      sheetAnimations: ["ok"],
      animatedQuality: d.animatedQuality,
      sheetQuality: 1,
      atlasWebpMethod: 0,
      atlasWebpEffortLevel: 4,
      atlasWebpNearLossless: 50,
      atlasAvifSpeed: 10,
      checkerHeight: 128,
      checkerWidth: 1,
    });
  });

  it("round-trips through a saved project", () => {
    const project = createDefaultProject(8, 8);
    project.exportDialog = validExportDialog();
    expect(parseProject(serializeProject(project)).exportDialog).toEqual(validExportDialog());
  });
});

describe("GnumarusHistoryManifest", () => {
  it("omits history from legacy projects", () => {
    const project = createDefaultProject(8, 8);
    expect(project.history).toBeUndefined();
    expect(parseProject(serializeProject(project)).history).toBeUndefined();
  });

  it("round-trips a manifest and collects its files", () => {
    const project = createDefaultProject(8, 8);
    project.history = {
      version: 1,
      undo: [
        {
          type: "stroke",
          layerId: "layer0",
          diff: {
            x: 0,
            y: 0,
            w: 2,
            h: 2,
            before: { file: "history/u0000-stroke-before.jxl", width: 2, height: 2, bytes: 16 },
            after: { file: "history/u0000-stroke-after.jxl", width: 2, height: 2, bytes: 16 },
          },
        },
      ],
      redo: [],
      textures: [],
    };
    const parsed = parseProject(serializeProject(project));
    expect(parsed.history?.undo.length).toBe(1);
    expect(collectProjectFileReferences(parsed)).toContain("history/u0000-stroke-before.jxl");
    expect(collectProjectFileReferences(parsed)).toContain("history/u0000-stroke-after.jxl");
  });

  it("drops corrupt history instead of failing the open", () => {
    const project = createDefaultProject(8, 8);
    const raw = JSON.parse(serializeProject(project)) as Record<string, unknown>;
    raw["history"] = { version: 99, undo: [], redo: [], textures: [] };
    expect(parseProject(JSON.stringify(raw)).history).toBeUndefined();
    const rawBad = JSON.parse(serializeProject(project)) as Record<string, unknown>;
    rawBad["history"] = { version: 1, undo: [{ type: "nope" }], redo: [], textures: [] };
    expect(parseProject(JSON.stringify(rawBad)).history).toBeUndefined();
  });

  it("round-trips the project texture storage section", () => {
    const project = createDefaultProject(64, 64);
    expect(parseProject(serializeProject(project)).storage).toBeUndefined();
    project.storage = { format: "jxl", lossless: false, quality: 34, pngLevel: 1, jxlEffort: 7, avifSpeed: 3, webpMethod: 6, webpEffortLevel: 9, webpNearLossless: 50 };
    const parsed = parseProject(serializeProject(project));
    expect(parsed.storage).toEqual({ format: "jxl", lossless: false, quality: 34, pngLevel: 1, jxlEffort: 7, avifSpeed: 3, webpMethod: 6, webpEffortLevel: 9, webpNearLossless: 50 });
  });

  it("parses the project texture storage section leniently", () => {
    expect(parseProjectTextureStorage(undefined)).toBeUndefined();
    expect(parseProjectTextureStorage(null)).toBeUndefined();
    expect(parseProjectTextureStorage(42)).toBeUndefined();
    expect(parseProjectTextureStorage({})).toEqual({ format: "webp", lossless: true, quality: 95, pngLevel: 9, jxlEffort: 7, avifSpeed: 6, webpMethod: 4, webpEffortLevel: 6, webpNearLossless: 100 });
    expect(parseProjectTextureStorage({ format: "png", lossless: true, quality: 250, pngLevel: -3 })).toEqual({
      format: "png",
      lossless: true,
      quality: 100,
      pngLevel: 0,
      jxlEffort: 7,
      avifSpeed: 6,
      webpMethod: 4,
      webpEffortLevel: 6,
      webpNearLossless: 100,
    });
    expect(parseProjectTextureStorage({ format: "jxl", jxlEffort: 99 })).toEqual({
      format: "jxl",
      lossless: true,
      quality: 95,
      pngLevel: 9,
      jxlEffort: 10,
      avifSpeed: 6,
      webpMethod: 4,
      webpEffortLevel: 6,
      webpNearLossless: 100,
    });
    expect(parseProjectTextureStorage({ format: "jxl", jxlEffort: -2 })).toEqual({
      format: "jxl",
      lossless: true,
      quality: 95,
      pngLevel: 9,
      jxlEffort: 1,
      avifSpeed: 6,
      webpMethod: 4,
      webpEffortLevel: 6,
      webpNearLossless: 100,
    });
    expect(parseProjectTextureStorage({ format: "jxl", jxlEffort: 6.8 })).toEqual({
      format: "jxl",
      lossless: true,
      quality: 95,
      pngLevel: 9,
      jxlEffort: 6,
      avifSpeed: 6,
      webpMethod: 4,
      webpEffortLevel: 6,
      webpNearLossless: 100,
    });
    expect(parseProjectTextureStorage({ format: "avif", avifSpeed: 99 })).toEqual({
      format: "avif",
      lossless: true,
      quality: 95,
      pngLevel: 9,
      jxlEffort: 7,
      avifSpeed: 10,
      webpMethod: 4,
      webpEffortLevel: 6,
      webpNearLossless: 100,
    });
    expect(parseProjectTextureStorage({ format: "avif", avifSpeed: -3 })).toEqual({
      format: "avif",
      lossless: true,
      quality: 95,
      pngLevel: 9,
      jxlEffort: 7,
      avifSpeed: 0,
      webpMethod: 4,
      webpEffortLevel: 6,
      webpNearLossless: 100,
    });
    expect(parseProjectTextureStorage({ format: "avif", avifSpeed: 4.9 })).toEqual({
      format: "avif",
      lossless: true,
      quality: 95,
      pngLevel: 9,
      jxlEffort: 7,
      avifSpeed: 4,
      webpMethod: 4,
      webpEffortLevel: 6,
      webpNearLossless: 100,
    });
    expect(parseProjectTextureStorage({ format: "bogus", lossless: "yes" })).toEqual({
      format: "webp",
      lossless: true,
      quality: 95,
      pngLevel: 9,
      jxlEffort: 7,
      avifSpeed: 6,
      webpMethod: 4,
      webpEffortLevel: 6,
      webpNearLossless: 100,
    });
    expect(parseProjectTextureStorage({ format: "webp", webpMethod: 99, webpEffortLevel: -3, webpNearLossless: 250 })).toEqual({
      format: "webp",
      lossless: true,
      quality: 95,
      pngLevel: 9,
      jxlEffort: 7,
      avifSpeed: 6,
      webpMethod: 6,
      webpEffortLevel: 0,
      webpNearLossless: 100,
    });
    expect(parseProjectTextureStorage({ format: "webp", webpMethod: 6.9, webpEffortLevel: 9.9, webpNearLossless: 12.8 })).toEqual({
      format: "webp",
      lossless: true,
      quality: 95,
      pngLevel: 9,
      jxlEffort: 7,
      avifSpeed: 6,
      webpMethod: 6,
      webpEffortLevel: 9,
      webpNearLossless: 12,
    });
    // A corrupt-but-present section is adopted with per-field fallbacks;
    // only a missing (or non-object) section sniffs the texture files.
    const legacy = createDefaultProject(8, 8);
    const rawWithJunk = JSON.parse(serializeProject(legacy)) as Record<string, unknown>;
    rawWithJunk["storage"] = { format: "jxl", lossless: "yes", quality: "high" };
    expect(parseProject(JSON.stringify(rawWithJunk)).storage).toEqual({
      format: "jxl",
      lossless: true,
      quality: 95,
      pngLevel: 9,
      jxlEffort: 7,
      avifSpeed: 6,
      webpMethod: 4,
      webpEffortLevel: 6,
      webpNearLossless: 100,
    });
  });

  it("round-trips project background, checkerboard and grid settings", () => {
    const project = createDefaultProject(64, 64);
    expect(project.background).toBeUndefined();
    expect(project.checker).toBeUndefined();
    expect(project.grid).toBeUndefined();
    const legacy = parseProject(serializeProject(project));
    expect(legacy.background).toBeUndefined();
    expect(legacy.checker).toBeUndefined();
    expect(legacy.grid).toBeUndefined();
    project.background = { mode: "solid", color: "#ffffff", outOfCanvasColor: "#112233", paperTexture: "b" };
    project.checker = { mode: "screen", sizeX: 8, sizeY: 24, colorA: "#000000", colorB: "#ffffff" };
    project.grid = { minZoom: 4, opacityPercent: 55 };
    const parsed = parseProject(serializeProject(project));
    expect(parsed.background).toEqual(project.background);
    expect(parsed.checker).toEqual(project.checker);
    expect(parsed.grid).toEqual(project.grid);
  });

  it("parses background, checkerboard and grid sections leniently", () => {
    expect(parseProjectBackgroundSettings(undefined)).toBeUndefined();
    expect(parseProjectBackgroundSettings(null)).toBeUndefined();
    expect(parseProjectBackgroundSettings("nope")).toBeUndefined();
    expect(parseProjectBackgroundSettings({ mode: "gradient", color: "white", outOfCanvasColor: 7 })).toEqual({
      mode: "checkerboard",
      color: "#808080",
      outOfCanvasColor: "#333333",
      paperTexture: "a",
    });
    expect(parseProjectBackgroundSettings({ mode: "solid", color: "#ABCDEF", outOfCanvasColor: "#010203" })).toEqual({
      mode: "solid",
      color: "#ABCDEF",
      outOfCanvasColor: "#010203",
      paperTexture: "a",
    });
    expect(parseProjectBackgroundSettings({ mode: "paper", color: "#ABCDEF", paperTexture: "b" })).toEqual({
      mode: "paper",
      color: "#ABCDEF",
      outOfCanvasColor: "#333333",
      paperTexture: "b",
    });
    expect(parseProjectBackgroundSettings({ mode: "paper", color: "#ABCDEF", paperTexture: "bad" })).toEqual({
      mode: "paper",
      color: "#ABCDEF",
      outOfCanvasColor: "#333333",
      paperTexture: "a",
    });

    expect(parseProjectCheckerSettings(undefined)).toBeUndefined();
    expect(parseProjectCheckerSettings(42)).toBeUndefined();
    expect(parseProjectCheckerSettings({})).toEqual({
      mode: "image",
      sizeX: 16,
      sizeY: 16,
      colorA: "#c7c7c7",
      colorB: "#949494",
    });
    expect(parseProjectCheckerSettings({ mode: "screen", size: 32 })).toEqual({
      mode: "screen",
      sizeX: 32,
      sizeY: 32,
      colorA: "#c7c7c7",
      colorB: "#949494",
    });
    expect(
      parseProjectCheckerSettings({ mode: "bogus", sizeX: 999, sizeY: -5, colorA: "red", colorB: "#00ff00" }),
    ).toEqual({
      mode: "image",
      sizeX: 128,
      sizeY: 1,
      colorA: "#c7c7c7",
      colorB: "#00ff00",
    });

    expect(parseProjectGridSettings(undefined)).toBeUndefined();
    expect(parseProjectGridSettings([])).toBeUndefined();
    expect(parseProjectGridSettings({})).toEqual({ minZoom: 10, opacityPercent: 100 });
    expect(parseProjectGridSettings({ minZoom: 1, opacityPercent: 250 })).toEqual({
      minZoom: 2,
      opacityPercent: 100,
    });
    expect(parseProjectGridSettings({ minZoomPercent: 400, opacityPercent: 55 })).toEqual({
      minZoom: 4,
      opacityPercent: 55,
    });
    expect(parseProjectGridSettings({ minZoom: "bad", opacityPercent: "loud" })).toEqual({
      minZoom: 10,
      opacityPercent: 100,
    });
  });

  it("sniffs the texture format from file extensions", () => {
    expect(sniffTextureStorageFormat([])).toBeNull();
    expect(sniffTextureStorageFormat(["textures/t1.webp"])).toBe("webp");
    expect(sniffTextureStorageFormat(["textures/t1.jxl", "textures/t2.jxl"])).toBe("jxl");
    expect(sniffTextureStorageFormat(["textures/t1.jpg", "textures/t1.alpha.jpg"])).toBe("jpg");
    // Majority wins; ties keep the first-seen format; unknown files are ignored.
    expect(sniffTextureStorageFormat(["textures/a.png", "textures/b.webp", "textures/c.webp"])).toBe("webp");
    expect(sniffTextureStorageFormat(["textures/a.png", "textures/b.webp"])).toBe("png");
    expect(sniffTextureStorageFormat(["readme.txt", "textures/a.avif"])).toBe("avif");
    expect(sniffTextureStorageFormat(["readme.txt"])).toBeNull();
    expect(textureFileStorageFormat("textures/T1.WEBP")).toBe("webp");
    expect(textureFileStorageFormat("textures/t1.alpha.jpg")).toBe("jpg");
    expect(textureFileStorageFormat("textures/t1.jpeg")).toBe("jpg");
    expect(textureFileStorageFormat(42)).toBeNull();
  });
});
