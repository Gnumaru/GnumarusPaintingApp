import { describe, expect, it } from "vitest";
import {
  assistantGuideDistance,
  assistantGuidePolylines,
  assistantHandleCount,
  defaultAssistantHandles,
  isAssistantTypeImplemented,
  nextAssistantName,
  parseAssistant,
  parseAssistantType,
  projectAssistantPoint,
} from "../src/canvas/GnumarusAssistants";

describe("GnumarusAssistants", () => {
  it("parses the 12 known types and rejects the rest", () => {
    for (const type of [
      "ruler",
      "parallel-ruler",
      "vanishing-point",
      "ellipse",
      "infinite-ruler",
      "concentric-ellipse",
      "spline",
      "perspective",
      "two-point",
      "perspective-ellipse",
      "fisheye-point",
      "curvilinear",
    ]) {
      expect(parseAssistantType(type)).toBe(type);
    }
    expect(parseAssistantType("lasso")).toBeNull();
    expect(parseAssistantType(42)).toBeNull();
    expect(isAssistantTypeImplemented("ruler")).toBe(true);
    expect(isAssistantTypeImplemented("parallel-ruler")).toBe(true);
    expect(isAssistantTypeImplemented("vanishing-point")).toBe(true);
    expect(isAssistantTypeImplemented("ellipse")).toBe(true);
    expect(isAssistantTypeImplemented("infinite-ruler")).toBe(true);
    expect(isAssistantTypeImplemented("concentric-ellipse")).toBe(true);
    expect(isAssistantTypeImplemented("spline")).toBe(true);
    expect(isAssistantTypeImplemented("perspective")).toBe(false);
  });

  it("requires the ruler handle count", () => {
    expect(assistantHandleCount("ruler")).toBe(2);
    expect(
      parseAssistant({
        id: "a1",
        name: "Assistant 1",
        type: "ruler",
        handles: [{ x: 0, y: 0 }],
      }),
    ).toBeNull();
  });

  it("round-trips a stored assistant with defaults", () => {
    const parsed = parseAssistant({
      id: "a1",
      name: "Assistant 1",
      type: "ruler",
      handles: [
        { x: -10, y: 0 },
        { x: 10, y: 0 },
      ],
    });
    expect(parsed).toEqual({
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
    });
  });

  it("skips malformed entries instead of throwing", () => {
    expect(parseAssistant(null)).toBeNull();
    expect(parseAssistant({ id: "a1", name: "x", type: "nope", handles: [] })).toBeNull();
    expect(parseAssistant({ id: "", name: "x", type: "ruler", handles: [] })).toBeNull();
    expect(
      parseAssistant({
        id: "a1",
        name: "x",
        type: "ruler",
        handles: [
          { x: 0, y: 0 },
          { x: Number.NaN, y: 0 },
        ],
      }),
    ).toBeNull();
    expect(
      parseAssistant({
        id: "a1",
        name: "x",
        type: "ruler",
        handles: [
          { x: 0, y: 0 },
          { x: 1, y: 1 },
        ],
        options: { subdivisions: "many" },
      }),
    ).toBeNull();
  });

  it("projects ruler points onto the clamped segment", () => {
    const handles = [
      { x: -10, y: 0 },
      { x: 10, y: 0 },
    ];
    expect(projectAssistantPoint("ruler", handles, {}, { x: 3, y: 4 })).toEqual({ x: 3, y: 0 });
    expect(projectAssistantPoint("ruler", handles, {}, { x: -30, y: 7 })).toEqual({ x: -10, y: 0 });
    expect(projectAssistantPoint("ruler", handles, {}, { x: 30, y: -7 })).toEqual({ x: 10, y: 0 });
  });

  it("projects parallel-ruler points onto the infinite line", () => {
    const handles = [
      { x: -10, y: 0 },
      { x: 10, y: 0 },
    ];
    // Unlike the ruler, there is no clamping to the segment.
    expect(projectAssistantPoint("parallel-ruler", handles, {}, { x: 30, y: 7 })).toEqual({ x: 30, y: 0 });
    expect(projectAssistantPoint("parallel-ruler", handles, {}, { x: 3, y: 4 })).toEqual({ x: 3, y: 0 });
    expect(defaultAssistantHandles("parallel-ruler", { x: 1, y: 2 }, { x: 3, y: 4 })).toEqual([
      { x: 1, y: 2 },
      { x: 3, y: 4 },
    ]);
    expect(assistantGuideDistance("parallel-ruler", handles, {}, { x: 3, y: 4 })).toBe(4);
  });

  it("leaves degenerate guides alone (null means no snap)", () => {
    const coincident = [
      { x: 5, y: 5 },
      { x: 5, y: 5 },
    ];
    expect(projectAssistantPoint("ruler", coincident, {}, { x: 9, y: 1 })).toBeNull();
    expect(assistantGuideDistance("ruler", coincident, {}, { x: 9, y: 1 })).toBe(Number.POSITIVE_INFINITY);
    expect(projectAssistantPoint("ellipse", [{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 5 }], {}, { x: 1, y: 1 })).toBeNull();
  });

  it("measures ruler guide distance for hit-testing", () => {
    const handles = [
      { x: -10, y: 0 },
      { x: 10, y: 0 },
    ];
    expect(assistantGuideDistance("ruler", handles, {}, { x: 3, y: 4 })).toBe(4);
    expect(assistantGuideDistance("ellipse", [], {}, { x: 0, y: 0 })).toBe(Number.POSITIVE_INFINITY);
  });

  it("builds ruler creation handles and the guide polylines", () => {
    expect(
      defaultAssistantHandles("ruler", { x: 1, y: 2 }, { x: 3, y: 4 }),
    ).toEqual([
      { x: 1, y: 2 },
      { x: 3, y: 4 },
    ]);
    expect(defaultAssistantHandles("ellipse", { x: 0, y: 0 }, { x: 2, y: 4 })).toEqual([
      { x: 1, y: 2 },
      { x: 2, y: 2 },
      { x: 1, y: 4 },
    ]);
    expect(
      assistantGuidePolylines("ruler", [{ x: 1, y: 2 }, { x: 3, y: 4 }], {}),
    ).toEqual([
      [
        { x: 1, y: 2 },
        { x: 3, y: 4 },
      ],
    ]);
  });

  it("snaps vanishing-point strokes along the ray from the stroke start", () => {
    const vp = [{ x: 0, y: 0 }];
    // No stroke origin: inert (a lone point has no ray to follow).
    expect(projectAssistantPoint("vanishing-point", vp, {}, { x: 9, y: 1 })).toBeNull();
    // On the ray through the stroke start: unchanged.
    expect(
      projectAssistantPoint("vanishing-point", vp, {}, { x: 10, y: 0 }, { strokeBegin: { x: 5, y: 0 } }),
    ).toEqual({ x: 10, y: 0 });
    // Off the ray: projected back onto it.
    expect(
      projectAssistantPoint("vanishing-point", vp, {}, { x: 10, y: 4 }, { strokeBegin: { x: 5, y: 0 } }),
    ).toEqual({ x: 10, y: 0 });
  });

  it("snaps ellipse strokes to the nearest curve point", () => {
    const ellipse = [
      { x: 0, y: 0 },
      { x: 20, y: 0 },
      { x: 0, y: 10 },
    ];
    // Rightmost point of the ellipse stays put.
    const onCurve = projectAssistantPoint("ellipse", ellipse, {}, { x: 20, y: 0 });
    expect(onCurve?.x).toBeCloseTo(20, 9);
    expect(onCurve?.y).toBeCloseTo(0, 9);
    // Just outside pulls back onto the curve.
    const pulled = projectAssistantPoint("ellipse", ellipse, {}, { x: 22, y: 0 });
    expect(pulled?.x).toBeCloseTo(20, 9);
    expect(pulled?.y).toBeCloseTo(0, 9);
    // Top of the ellipse.
    const top = projectAssistantPoint("ellipse", ellipse, {}, { x: 0, y: 12 });
    expect(top?.x).toBeCloseTo(0, 9);
    expect(top?.y).toBeCloseTo(10, 9);
    expect(assistantGuidePolylines("ellipse", ellipse, {})?.[0]).toHaveLength(64);
  });

  it("projects infinite-ruler points beyond the segment ends", () => {
    const handles = [
      { x: -10, y: 0 },
      { x: 10, y: 0 },
    ];
    // No clamping, unlike the ruler: the projection follows the line.
    expect(projectAssistantPoint("infinite-ruler", handles, {}, { x: 30, y: 7 })).toEqual({ x: 30, y: 0 });
    expect(projectAssistantPoint("infinite-ruler", handles, {}, { x: -30, y: -7 })).toEqual({ x: -30, y: 0 });
    expect(projectAssistantPoint("infinite-ruler", [{ x: 5, y: 5 }, { x: 5, y: 5 }], {}, { x: 9, y: 1 })).toBeNull();
    expect(
      defaultAssistantHandles("infinite-ruler", { x: 1, y: 2 }, { x: 3, y: 4 }),
    ).toEqual([
      { x: 1, y: 2 },
      { x: 3, y: 4 },
    ]);
    const lines = assistantGuidePolylines("infinite-ruler", handles, {});
    expect(lines).toHaveLength(3);
    // Main line spans far beyond the handles; ticks cross each handle.
    expect(lines?.[0]?.[0]?.x).toBeLessThan(-1e5);
    expect(lines?.[0]?.[1]?.x).toBeGreaterThan(1e5);
    expect(lines?.[1]).toEqual([
      { x: -10, y: -10 },
      { x: -10, y: 10 },
    ]);
    expect(lines?.[2]).toEqual([
      { x: 10, y: -10 },
      { x: 10, y: 10 },
    ]);
  });

  it("snaps concentric-ellipse strokes to the nearest ring", () => {
    const rings = [
      { x: 0, y: 0 },
      { x: 30, y: 0 },
      { x: 0, y: 30 },
    ];
    // Default 3 rings (radii 10/20/30): the nearer ring wins.
    const inner = projectAssistantPoint("concentric-ellipse", rings, {}, { x: 14, y: 0 });
    expect(inner?.x).toBeCloseTo(10, 6);
    expect(inner?.y).toBeCloseTo(0, 6);
    const outer = projectAssistantPoint("concentric-ellipse", rings, {}, { x: 26, y: 0 });
    expect(outer?.x).toBeCloseTo(30, 6);
    expect(outer?.y).toBeCloseTo(0, 6);
    // rings: 1 behaves like the plain ellipse (full radii).
    const single = projectAssistantPoint("concentric-ellipse", rings, { rings: 1 }, { x: 22, y: 0 });
    expect(single?.x).toBeCloseTo(30, 6);
    expect(single?.y).toBeCloseTo(0, 6);
    // Bad ring counts fall back to the 3-ring default.
    for (const bad of [0, -2, Number.NaN]) {
      const fallback = projectAssistantPoint("concentric-ellipse", rings, { rings: bad }, { x: 26, y: 0 });
      expect(fallback?.x).toBeCloseTo(30, 6);
    }
    // Degenerate radii snap nowhere.
    expect(
      projectAssistantPoint("concentric-ellipse", [{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 5 }], {}, { x: 1, y: 1 }),
    ).toBeNull();
    expect(
      defaultAssistantHandles("concentric-ellipse", { x: 0, y: 0 }, { x: 2, y: 4 }),
    ).toEqual([
      { x: 1, y: 2 },
      { x: 2, y: 2 },
      { x: 1, y: 4 },
    ]);
    expect(assistantGuidePolylines("concentric-ellipse", rings, {}))?.toHaveLength(3);
    expect(assistantGuidePolylines("concentric-ellipse", rings, { rings: 2 }))?.toHaveLength(2);
  });

  it("snaps spline strokes to the Catmull-Rom curve", () => {
    // Straight control polygon: exact projection onto the line.
    const straight = [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 20, y: 0 },
      { x: 30, y: 0 },
    ];
    const flat = projectAssistantPoint("spline", straight, {}, { x: 15, y: 5 });
    expect(flat?.x).toBeCloseTo(15, 1);
    expect(flat?.y).toBeCloseTo(0, 9);
    // Control points lie on the curve.
    const bump = [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 20, y: 10 },
      { x: 30, y: 10 },
    ];
    const onKnot = projectAssistantPoint("spline", bump, {}, { x: 10, y: 0 });
    expect(onKnot?.x).toBeCloseTo(10, 9);
    expect(onKnot?.y).toBeCloseTo(0, 9);
    // Symmetric arch: the nearest point to a far peak keeps x by symmetry.
    const arch = [
      { x: 0, y: 0 },
      { x: 10, y: 10 },
      { x: 20, y: 10 },
      { x: 30, y: 0 },
    ];
    const peak = projectAssistantPoint("spline", arch, {}, { x: 15, y: 30 });
    expect(peak?.x).toBeCloseTo(15, 6);
    expect(peak === null).toBe(false);
    if (peak !== null) {
      expect(peak.y).toBeGreaterThan(5);
      expect(peak.y).toBeLessThan(15);
    }
    // Coincident handles collapse to their point; fewer than 2 snap nowhere.
    expect(projectAssistantPoint("spline", [{ x: 4, y: 4 }, { x: 4, y: 4 }], {}, { x: 9, y: 1 })).toEqual({
      x: 4,
      y: 4,
    });
    expect(projectAssistantPoint("spline", [{ x: 4, y: 4 }], {}, { x: 9, y: 1 })).toBeNull();
    // Creation subdivides the drag into four control points.
    expect(defaultAssistantHandles("spline", { x: 0, y: 0 }, { x: 30, y: 0 })).toEqual([
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 20, y: 0 },
      { x: 30, y: 0 },
    ]);
    const drawn = assistantGuidePolylines("spline", straight, {});
    expect(drawn).toHaveLength(1);
    expect(drawn?.[0]).toHaveLength(3 * 16 + 1);
    expect(drawn?.[0]?.[0]).toEqual({ x: 0, y: 0 });
    const drawnPoints = drawn?.[0] ?? [];
    expect(drawnPoints[drawnPoints.length - 1]).toEqual({ x: 30, y: 0 });
  });

  it("validates the phase 3 handle counts and ring options on parse", () => {
    const parse = (
      type: string,
      handles: Array<{ x: number; y: number }>,
      options?: Record<string, number>,
    ): ReturnType<typeof parseAssistant> =>
      parseAssistant(
        options === undefined
          ? { id: "a1", name: "A1", type, handles }
          : { id: "a1", name: "A1", type, handles, options },
      );
    expect(parse("infinite-ruler", [{ x: 0, y: 0 }])).toBeNull();
    expect(parse("concentric-ellipse", [{ x: 0, y: 0 }, { x: 1, y: 1 }])).toBeNull();
    expect(parse("spline", [{ x: 0, y: 0 }])).toBeNull();
    expect(parse("spline", [{ x: 0, y: 0 }, { x: 1, y: 1 }])).not.toBeNull();
    expect(
      parse("concentric-ellipse", [{ x: 0, y: 0 }, { x: 30, y: 0 }, { x: 0, y: 30 }])?.options,
    ).toEqual({});
    const withRings = parse(
      "concentric-ellipse",
      [{ x: 0, y: 0 }, { x: 30, y: 0 }, { x: 0, y: 30 }],
      { rings: 5 },
    );
    expect(withRings?.options).toEqual({ rings: 5 });
    expect(assistantGuidePolylines("concentric-ellipse", withRings?.handles ?? [], withRings?.options ?? {})).toHaveLength(5);
  });

  it("hands out free Assistant N names", () => {
    expect(nextAssistantName(new Set())).toBe("Assistant 1");
    expect(nextAssistantName(new Set(["Assistant 1", "Assistant 2"]))).toBe("Assistant 3");
    expect(nextAssistantName(new Set(["Assistant 1", "Assistant 3"]))).toBe("Assistant 4");
  });
});
