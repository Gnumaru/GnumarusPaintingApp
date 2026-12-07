import { describe, expect, it } from "vitest";
import {
  assistantGuideDistance,
  assistantGuidePolylines,
  assistantHandleCount,
  defaultAssistantHandles,
  isAssistantTypeImplemented,
  isDirectionLockedAssistant,
  isRulerEndpointProjection,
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
    expect(isAssistantTypeImplemented("perspective")).toBe(true);
    expect(isAssistantTypeImplemented("two-point")).toBe(true);
    expect(isAssistantTypeImplemented("perspective-ellipse")).toBe(true);
    expect(isAssistantTypeImplemented("fisheye-point")).toBe(true);
    expect(isAssistantTypeImplemented("curvilinear")).toBe(false);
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
      solo: false,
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
    // Opposite side of the VP: same infinite line (t negative), still snaps.
    expect(
      projectAssistantPoint("vanishing-point", vp, {}, { x: -10, y: 0 }, { strokeBegin: { x: 5, y: 0 } }),
    ).toEqual({ x: -10, y: 0 });
    expect(
      projectAssistantPoint("vanishing-point", vp, {}, { x: -10, y: 3 }, { strokeBegin: { x: 5, y: 0 } }),
    ).toEqual({ x: -10, y: 0 });
  });

  it("flags direction-locked assistants (VP/perspective/two-point/fisheye)", () => {
    expect(isDirectionLockedAssistant("vanishing-point")).toBe(true);
    expect(isDirectionLockedAssistant("perspective")).toBe(true);
    expect(isDirectionLockedAssistant("two-point")).toBe(true);
    expect(isDirectionLockedAssistant("fisheye-point")).toBe(true);
    expect(isDirectionLockedAssistant("ruler")).toBe(false);
    expect(isDirectionLockedAssistant("parallel-ruler")).toBe(false);
    expect(isDirectionLockedAssistant("ellipse")).toBe(false);
    expect(isDirectionLockedAssistant("infinite-ruler")).toBe(false);
    expect(isDirectionLockedAssistant("spline")).toBe(false);
  });

  it("parses the solo flag defaulting to false", () => {
    const base = {
      id: "a1",
      name: "A1",
      type: "ruler",
      handles: [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
      ],
    };
    expect(parseAssistant(base)?.solo).toBe(false);
    expect(parseAssistant({ ...base, solo: true })?.solo).toBe(true);
    expect(parseAssistant({ ...base, solo: false })?.solo).toBe(false);
    // Non-boolean solo is not accepted as true, but never breaks the entry.
    expect(parseAssistant({ ...base, solo: 1 })?.solo).toBe(false);
  });

  it("detects ruler projections past the segment tips", () => {
    const ruler = [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
    ];
    // Inside the segment (including the tips): magnet path, no clamp bypass.
    expect(isRulerEndpointProjection("ruler", ruler, { x: 5, y: 3 })).toBe(false);
    expect(isRulerEndpointProjection("ruler", ruler, { x: 0, y: 0 })).toBe(false);
    expect(isRulerEndpointProjection("ruler", ruler, { x: 10, y: 0 })).toBe(false);
    // Beyond either tip along the axis: trapped at the endpoint.
    expect(isRulerEndpointProjection("ruler", ruler, { x: -4, y: 0 })).toBe(true);
    expect(isRulerEndpointProjection("ruler", ruler, { x: 14, y: 1 })).toBe(true);
    // Diagonal beyond the corner still counts (t outside [0,1]).
    expect(isRulerEndpointProjection("ruler", ruler, { x: 14, y: 8 })).toBe(true);
    // Only the clamped ruler type bypasses; infinite lines have no tips.
    expect(isRulerEndpointProjection("parallel-ruler", ruler, { x: -4, y: 0 })).toBe(false);
    expect(isRulerEndpointProjection("infinite-ruler", ruler, { x: 14, y: 0 })).toBe(false);
    // Degenerate rulers never clamp.
    expect(
      isRulerEndpointProjection("ruler", [{ x: 5, y: 5 }, { x: 5, y: 5 }], { x: 99, y: 99 }),
    ).toBe(false);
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

  it("snaps perspective strokes to the nearer grid family", () => {
    // Unit square: u along +x, v along +y; stroke starts at the origin.
    const quad = [
      { x: 0, y: 0 },
      { x: 40, y: 0 },
      { x: 40, y: 40 },
      { x: 0, y: 40 },
    ];
    const begin = { strokeBegin: { x: 0, y: 0 } };
    // Closer to the u axis than the v axis: follows u.
    const alongU = projectAssistantPoint("perspective", quad, {}, { x: 30, y: 4 }, begin);
    expect(alongU).toEqual({ x: 30, y: 0 });
    // Closer to v: follows v.
    const alongV = projectAssistantPoint("perspective", quad, {}, { x: 4, y: 30 }, begin);
    expect(alongV).toEqual({ x: 0, y: 30 });
    // No stroke origin: the guide cannot orient itself.
    expect(projectAssistantPoint("perspective", quad, {}, { x: 30, y: 4 })).toBeNull();
    // Degenerate axis: null.
    const flat = [
      { x: 5, y: 5 },
      { x: 5, y: 5 },
      { x: 5, y: 5 },
      { x: 5, y: 5 },
    ];
    expect(projectAssistantPoint("perspective", flat, {}, { x: 9, y: 1 }, begin)).toBeNull();
    expect(defaultAssistantHandles("perspective", { x: 0, y: 0 }, { x: 40, y: 20 })).toEqual([
      { x: 0, y: 0 },
      { x: 40, y: 0 },
      { x: 40, y: 20 },
      { x: 0, y: 20 },
    ]);
    const lines = assistantGuidePolylines("perspective", quad, {});
    expect(lines).toHaveLength(7);
    expect(lines?.[0]).toEqual([
      { x: 0, y: 0 },
      { x: 40, y: 0 },
      { x: 40, y: 40 },
      { x: 0, y: 40 },
      { x: 0, y: 0 },
    ]);
  });

  it("snaps two-point strokes to the nearer ray, honoring the lock", () => {
    // VP1 left, VP2 below; the stroke starts at the origin.
    const vps = [
      { x: -100, y: 0 },
      { x: 0, y: -100 },
    ];
    const begin = { strokeBegin: { x: 0, y: 0 } };
    // Along +x: the VP1 ray (x axis) wins over the VP2 ray (y axis).
    const east = projectAssistantPoint("two-point", vps, {}, { x: 10, y: 1 }, begin);
    expect(east?.x).toBeCloseTo(10, 6);
    expect(east?.y).toBeCloseTo(0, 6);
    // Along +y: the VP2 ray wins.
    const south = projectAssistantPoint("two-point", vps, {}, { x: 1, y: 10 }, begin);
    expect(south?.x).toBeCloseTo(0, 6);
    expect(south?.y).toBeCloseTo(10, 6);
    // A locked VP sticks even when the other rail is nearer (anti-flicker).
    const locked = projectAssistantPoint("two-point", vps, {}, { x: 1, y: 10 }, { ...begin, rayVp: { x: -100, y: 0 } });
    expect(locked?.y).toBeCloseTo(0, 6);
    // No stroke origin: no ray to lock onto.
    expect(projectAssistantPoint("two-point", vps, {}, { x: 10, y: 1 })).toBeNull();
    // Both vanishing points on the stroke origin: degenerate.
    const stacked = [
      { x: 0, y: 0 },
      { x: 0, y: 0 },
    ];
    expect(projectAssistantPoint("two-point", stacked, {}, { x: 10, y: 1 }, begin)).toBeNull();
    expect(defaultAssistantHandles("two-point", { x: 1, y: 2 }, { x: 3, y: 4 })).toEqual([
      { x: 1, y: 2 },
      { x: 3, y: 4 },
    ]);
    const fans = assistantGuidePolylines("two-point", vps, {});
    expect(fans).toHaveLength(8);
  });

  it("snaps perspective-ellipse strokes to the mapped curve", () => {
    // Unit square quad + centered ellipse with half-size radii.
    const guide = [
      { x: 0, y: 0 },
      { x: 40, y: 0 },
      { x: 40, y: 40 },
      { x: 0, y: 40 },
      { x: 20, y: 20 },
      { x: 30, y: 30 },
    ];
    // Rightmost mapped point: uv (0.75, 0.5) -> (30, 20).
    const right = projectAssistantPoint("perspective-ellipse", guide, {}, { x: 32, y: 20 });
    expect(right?.x).toBeCloseTo(30, 4);
    expect(right?.y).toBeCloseTo(20, 4);
    // Top mapped point: uv (0.5, 0.25) -> (20, 10).
    const top = projectAssistantPoint("perspective-ellipse", guide, {}, { x: 20, y: 8 });
    expect(top?.x).toBeCloseTo(20, 4);
    expect(top?.y).toBeCloseTo(10, 4);
    // Singular quad (zero area): null.
    const flat = [
      { x: 5, y: 5 },
      { x: 5, y: 5 },
      { x: 5, y: 5 },
      { x: 5, y: 5 },
      { x: 5, y: 5 },
      { x: 6, y: 6 },
    ];
    expect(projectAssistantPoint("perspective-ellipse", flat, {}, { x: 9, y: 1 })).toBeNull();
    // Zero radii: null.
    const degenerate = [
      { x: 0, y: 0 },
      { x: 40, y: 0 },
      { x: 40, y: 40 },
      { x: 0, y: 40 },
      { x: 20, y: 20 },
      { x: 20, y: 20 },
    ];
    expect(projectAssistantPoint("perspective-ellipse", degenerate, {}, { x: 9, y: 1 })).toBeNull();
    expect(defaultAssistantHandles("perspective-ellipse", { x: 0, y: 0 }, { x: 40, y: 20 })).toEqual([
      { x: 0, y: 0 },
      { x: 40, y: 0 },
      { x: 40, y: 20 },
      { x: 0, y: 20 },
      { x: 20, y: 10 },
      { x: 30, y: 15 },
    ]);
    const drawn = assistantGuidePolylines("perspective-ellipse", guide, {});
    expect(drawn).toHaveLength(2);
    expect(drawn?.[0]).toHaveLength(64);
  });

  it("snaps fisheye strokes to the circle through the stroke origin", () => {
    const guide = [
      { x: 0, y: 0 },
      { x: 30, y: 0 },
    ];
    // Stroke starts on the +x axis: the circle has r=10 through it; the
    // snap is the radial projection (nearest circle point).
    const begin = { strokeBegin: { x: 10, y: 0 } };
    const above = projectAssistantPoint("fisheye-point", guide, {}, { x: 10, y: 3 }, begin);
    expect(above === null).toBe(false);
    if (above !== null) {
      // On the circle and strictly nearer than the stroke origin.
      expect(Math.hypot(above.x, above.y)).toBeCloseTo(10, 6);
      expect(Math.hypot(above.x - 10, above.y - 3)).toBeLessThan(3);
    }
    // A farther stroke origin makes a bigger circle; straight above it,
    // the snap lands back on the origin (which is on the circle).
    const farBegin = { strokeBegin: { x: 0, y: 20 } };
    const far = projectAssistantPoint("fisheye-point", guide, {}, { x: 0, y: 23 }, farBegin);
    expect(far?.x).toBeCloseTo(0, 6);
    expect(far?.y).toBeCloseTo(20, 6);
    // Stroke starting on the center: no circle to snap to.
    expect(
      projectAssistantPoint("fisheye-point", guide, {}, { x: 5, y: 5 }, { strokeBegin: { x: 0, y: 0 } }),
    ).toBeNull();
    // No stroke origin: null.
    expect(projectAssistantPoint("fisheye-point", guide, {}, { x: 10, y: 3 })).toBeNull();
    expect(defaultAssistantHandles("fisheye-point", { x: 1, y: 2 }, { x: 3, y: 4 })).toEqual([
      { x: 1, y: 2 },
      { x: 3, y: 4 },
    ]);
    const drawn = assistantGuidePolylines("fisheye-point", guide, {});
    expect(drawn).toHaveLength(9);
  });

  it("validates the phase 4 handle counts on parse", () => {
    const parse = (
      type: string,
      handles: Array<{ x: number; y: number }>,
    ): ReturnType<typeof parseAssistant> => parseAssistant({ id: "a1", name: "A1", type, handles });
    expect(parse("perspective", [{ x: 0, y: 0 }, { x: 1, y: 1 }])).toBeNull();
    expect(parse("two-point", [{ x: 0, y: 0 }])).toBeNull();
    // New counts: perspective-ellipse needs 6 (3 is legacy), fisheye needs 2 (1 is legacy).
    expect(
      parse("perspective-ellipse", [
        { x: 0, y: 0 },
        { x: 1, y: 1 },
        { x: 2, y: 2 },
      ]),
    ).toBeNull();
    expect(parse("fisheye-point", [{ x: 0, y: 0 }])).toBeNull();
    expect(
      parse("perspective", [
        { x: 0, y: 0 },
        { x: 1, y: 0 },
        { x: 1, y: 1 },
        { x: 0, y: 1 },
      ]),
    ).not.toBeNull();
  });

  it("hands out free per-type names", () => {
    expect(nextAssistantName(new Set(), "ruler")).toBe("Ruler 1");
    expect(nextAssistantName(new Set(["Ruler 1", "Ruler 2"]), "ruler")).toBe("Ruler 3");
    expect(nextAssistantName(new Set(["Ruler 1", "Ruler 3"]), "ruler")).toBe("Ruler 2");
    // Counters are independent per type.
    expect(nextAssistantName(new Set(["Ruler 1", "Ruler 2"]), "ellipse")).toBe("Ellipse 1");
    expect(nextAssistantName(new Set(["Ellipse 1"]), "vanishing-point")).toBe("Vanishing point 1");
    expect(nextAssistantName(new Set(), "two-point")).toBe("Two point 1");
  });
});
