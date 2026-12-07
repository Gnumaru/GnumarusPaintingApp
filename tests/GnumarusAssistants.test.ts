import { describe, expect, it } from "vitest";
import {
  applyVanishingPointHandleDrag,
  assistantGuideDistance,
  assistantGuidePolylines,
  assistantHandleCount,
  clampAssistantSnapDistance,
  defaultAssistantHandles,
  defaultVanishingPointHandles,
  DEFAULT_ASSISTANT_SNAP_DISTANCE_PX,
  ellipseFrameFromHandles,
  isAssistantTypeImplemented,
  isDirectionLockedAssistant,
  isRulerEndpointProjection,
  lineIntersection,
  nextAssistantName,
  parseAssistant,
  parseAssistantType,
  projectAssistantPoint,
  shouldBreakSnapJump,
  upgradeLegacyEllipseHandles,
  upgradeLegacyFisheyeHandles,
  upgradeLegacyTwoPointHandles,
  upgradeLegacyVanishingPointHandles,
  VANISHING_POINT_MIDDLE_OFFSET,
  VANISHING_POINT_TIP_OFFSET,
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

  it("projects parallel-ruler points onto the temporary through the stroke start", () => {
    const handles = [
      { x: -10, y: 0 },
      { x: 10, y: 0 },
    ];
    // Without a stroke there is no temporary yet: base line for hit-testing.
    expect(projectAssistantPoint("parallel-ruler", handles, {}, { x: 30, y: 7 })).toEqual({ x: 30, y: 0 });
    expect(projectAssistantPoint("parallel-ruler", handles, {}, { x: 3, y: 4 })).toEqual({ x: 3, y: 0 });
    // Once the stroke begins, the origin pins the temporary (never the base).
    expect(
      projectAssistantPoint("parallel-ruler", handles, {}, { x: 10, y: 7 }, { strokeBegin: { x: 0, y: 5 } }),
    ).toEqual({ x: 10, y: 5 });
    expect(
      projectAssistantPoint("parallel-ruler", handles, {}, { x: 0, y: 5 }, { strokeBegin: { x: 0, y: 5 } }),
    ).toEqual({ x: 0, y: 5 });
    // Degenerate base never snaps, with or without a stroke.
    expect(
      projectAssistantPoint(
        "parallel-ruler",
        [
          { x: 5, y: 5 },
          { x: 5, y: 5 },
        ],
        {},
        { x: 9, y: 1 },
        { strokeBegin: { x: 0, y: 5 } },
      ),
    ).toBeNull();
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
    // Ellipse guides are built by three clicks, not by drag.
    expect(defaultAssistantHandles("ellipse", { x: 0, y: 0 }, { x: 2, y: 4 })).toBeNull();
    expect(defaultAssistantHandles("concentric-ellipse", { x: 0, y: 0 }, { x: 2, y: 4 })).toBeNull();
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
    // 5-handle rig; only the center drives the snap math.
    const vp = [
      { x: 0, y: 0 },
      { x: -32, y: 0 },
      { x: -64, y: 0 },
      { x: 32, y: 0 },
      { x: 64, y: 0 },
    ];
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

  it("flags direction-locked assistants (VP/perspective/two-point/fisheye/parallel/concentric)", () => {
    expect(isDirectionLockedAssistant("vanishing-point")).toBe(true);
    expect(isDirectionLockedAssistant("perspective")).toBe(true);
    expect(isDirectionLockedAssistant("two-point")).toBe(true);
    expect(isDirectionLockedAssistant("fisheye-point")).toBe(true);
    expect(isDirectionLockedAssistant("parallel-ruler")).toBe(true);
    expect(isDirectionLockedAssistant("concentric-ellipse")).toBe(true);
    expect(isDirectionLockedAssistant("ruler")).toBe(false);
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

  it("snaps ellipse strokes to the nearest curve point, rotated", () => {
    // Axis-aligned ellipse via 3 clicks: p1-p2 horizontal diameter, p3 rim.
    const ellipse = [
      { x: -20, y: 0 },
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
    // Rotated 45 degrees: p1-p2 diagonal, p3 off-axis defines the minor.
    const rotated = [
      { x: 0, y: 0 },
      { x: 20, y: 20 },
      { x: 0, y: 20 },
    ];
    const frame = ellipseFrameFromHandles(rotated);
    expect(frame).not.toBeNull();
    if (frame !== null) {
      expect(frame.cx).toBeCloseTo(10, 9);
      expect(frame.cy).toBeCloseTo(10, 9);
      expect(frame.a).toBeCloseTo(Math.hypot(20, 20) / 2, 6);
      // The third click lies on the ellipse by construction: snapping it stays.
      const stays = projectAssistantPoint("ellipse", rotated, {}, { x: 0, y: 20 });
      expect(stays?.x).toBeCloseTo(0, 6);
      expect(stays?.y).toBeCloseTo(20, 6);
      // Far point pulls onto the rotated curve (finite, near the ellipse).
      const far = projectAssistantPoint("ellipse", rotated, {}, { x: 30, y: 30 });
      expect(far).not.toBeNull();
    }
    // Collinear third click is degenerate: no snap.
    expect(projectAssistantPoint("ellipse", [{ x: 0, y: 0 }, { x: 20, y: 0 }, { x: 40, y: 0 }], {}, { x: 10, y: 5 })).toBeNull();
  });

  it("upgrades legacy center-first ellipse handles preserving the shape", () => {
    // Old axis-aligned files: [center,(cx+rx,cy),(cx,cy+ry)].
    expect(upgradeLegacyEllipseHandles([{ x: 0, y: 0 }, { x: 20, y: 0 }, { x: 0, y: 10 }])).toEqual([
      { x: -20, y: 0 },
      { x: 20, y: 0 },
      { x: 0, y: 10 },
    ]);
    // Vertical major preserves orientation.
    expect(upgradeLegacyEllipseHandles([{ x: 5, y: 5 }, { x: 5, y: 5 }, { x: 5, y: 5 }])).toBeNull();
    expect(upgradeLegacyEllipseHandles([{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 5 }])).toBeNull();
    // New 3-point handles are not legacy: no upgrade.
    expect(
      upgradeLegacyEllipseHandles([
        { x: -20, y: 0 },
        { x: 20, y: 0 },
        { x: 0, y: 10 },
      ]),
    ).toBeNull();
    // Legacy file parses to the rotated frame with the same radii.
    const parsed = parseAssistant({
      id: "a1",
      name: "Ellipse 1",
      type: "ellipse",
      handles: [
        { x: 0, y: 0 },
        { x: 20, y: 0 },
        { x: 0, y: 10 },
      ],
    });
    expect(parsed?.handles).toEqual([
      { x: -20, y: 0 },
      { x: 20, y: 0 },
      { x: 0, y: 10 },
    ]);
    const frame = ellipseFrameFromHandles(parsed?.handles ?? []);
    expect(frame?.a).toBeCloseTo(20, 9);
    expect(frame?.b).toBeCloseTo(10, 9);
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

  it("snaps concentric-ellipse strokes to the temporary through the stroke start", () => {
    // Base circle radius 30 via 3 clicks: p1-p2 diameter, p3 rim.
    const base = [
      { x: -30, y: 0 },
      { x: 30, y: 0 },
      { x: 0, y: 30 },
    ];
    // Without a stroke there is no temporary yet: base single ellipse.
    const onBase = projectAssistantPoint("concentric-ellipse", base, {}, { x: 32, y: 0 });
    expect(onBase?.x).toBeCloseTo(30, 6);
    expect(onBase?.y).toBeCloseTo(0, 6);
    // Stroke starts 5px outside the base east (35,0): temporary radius 35,
    // same shape. A dab on the temporary stays; the base never wins.
    const begin = { strokeBegin: { x: 35, y: 0 } };
    const onTemporary = projectAssistantPoint("concentric-ellipse", base, {}, { x: 35, y: 0 }, begin);
    expect(onTemporary?.x).toBeCloseTo(35, 6);
    expect(onTemporary?.y).toBeCloseTo(0, 6);
    // Off the temporary: projected back onto it, not onto the base.
    const off = projectAssistantPoint("concentric-ellipse", base, {}, { x: 35, y: 7 }, begin);
    // Temporary circle radius 35: radial projection of (35,7).
    const length = Math.hypot(35, 7);
    expect(off?.x).toBeCloseTo((35 * 35) / length, 4);
    expect(off?.y).toBeCloseTo((35 * 7) / length, 4);
    // Center is a deadzone (no radius), like the VP.
    expect(projectAssistantPoint("concentric-ellipse", base, {}, { x: 5, y: 0 }, { strokeBegin: { x: 0, y: 0 } })).toBeNull();
    // Degenerate diameters snap nowhere.
    expect(
      projectAssistantPoint("concentric-ellipse", [{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 5 }], {}, { x: 1, y: 1 }),
    ).toBeNull();
    expect(
      projectAssistantPoint(
        "concentric-ellipse",
        [{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 5 }],
        {},
        { x: 1, y: 1 },
        { strokeBegin: { x: 10, y: 0 } },
      ),
    ).toBeNull();
    // Ellipse guides are built by three clicks, not by drag.
    expect(defaultAssistantHandles("concentric-ellipse", { x: 0, y: 0 }, { x: 2, y: 4 })).toBeNull();
    // Base renders a single ellipse (rings option is legacy, ignored).
    expect(assistantGuidePolylines("concentric-ellipse", base, {}))?.toHaveLength(1);
    expect(assistantGuidePolylines("concentric-ellipse", base, { rings: 2 }))?.toHaveLength(1);
    // Legacy center-first handles upgrade preserving the circle.
    expect(upgradeLegacyEllipseHandles([{ x: 0, y: 0 }, { x: 30, y: 0 }, { x: 0, y: 30 }])).toEqual([
      { x: -30, y: 0 },
      { x: 30, y: 0 },
      { x: 0, y: 30 },
    ]);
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

  it("validates the phase 3 handle counts and legacy ring options on parse", () => {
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
    // Legacy rings option still parses (old files open) but renders one base ellipse.
    expect(withRings?.options).toEqual({ rings: 5 });
    expect(assistantGuidePolylines("concentric-ellipse", withRings?.handles ?? [], withRings?.options ?? {})).toHaveLength(1);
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
    // Illegal concave quad (one vertex inside the others' triangle): no snap.
    const dented = [
      { x: 30, y: 30 },
      { x: 40, y: 0 },
      { x: 40, y: 40 },
      { x: 0, y: 40 },
    ];
    expect(projectAssistantPoint("perspective", dented, {}, { x: 30, y: 4 }, begin)).toBeNull();
    // Bowtie (opposite edges cross): no snap.
    const bowtie = [
      { x: 0, y: 0 },
      { x: 40, y: 40 },
      { x: 40, y: 0 },
      { x: 0, y: 40 },
    ];
    expect(projectAssistantPoint("perspective", bowtie, {}, { x: 30, y: 4 }, begin)).toBeNull();
    expect(defaultAssistantHandles("perspective", { x: 0, y: 0 }, { x: 40, y: 20 })).toEqual([
      { x: 0, y: 0 },
      { x: 40, y: 0 },
      { x: 40, y: 20 },
      { x: 0, y: 20 },
    ]);
    const lines = assistantGuidePolylines("perspective", quad, {});
    expect(lines).toHaveLength(15);
    expect(lines?.[0]).toEqual([
      { x: 0, y: 0 },
      { x: 40, y: 0 },
      { x: 40, y: 40 },
      { x: 0, y: 40 },
      { x: 0, y: 0 },
    ]);
    // Perspective (not affine): a slanted quad divides edges projectively,
    // not equally. Top-edge mid (u=0.5) leaves the document midpoint.
    const slanted = [
      { x: 0, y: 0 },
      { x: 40, y: 0 },
      { x: 40, y: 40 },
      { x: 10, y: 30 },
    ];
    const slantedLines = assistantGuidePolylines("perspective", slanted, {});
    expect(slantedLines).toHaveLength(15);
    // Vertical midline (i=4, u=0.5): top end H(0.5,0)=(16,0); linear midpoint
    // would be exactly (20,0). Perspective must clearly differ (wrong if equal).
    const midVertical = slantedLines?.[7];
    expect(midVertical).toBeDefined();
    expect(midVertical?.length).toBe(2);
    const topMid = midVertical?.[0] as { x: number; y: number };
    expect(Math.abs(topMid.x - 20)).toBeGreaterThan(1);
    expect(topMid.y).toBeCloseTo(0, 6);
    // Illegal concave quad renders the outer triangle plus spokes.
    const dentedLines = assistantGuidePolylines("perspective", dented, {});
    expect(dentedLines).toHaveLength(4);
    // Bowtie renders only the (crossed) quad border.
    expect(assistantGuidePolylines("perspective", bowtie, {})).toHaveLength(1);
  });

  it("snaps two-point strokes to VP rays or the vertical, honoring the lock", () => {
    // VP1 left (-100,0), VP2 below (0,-100), center of vision at the origin:
    // horizon is the x-axis, band is |y| <= size.
    const guides = [
      { x: -100, y: 0 },
      { x: 0, y: -100 },
      { x: 0, y: 0 },
    ];
    const begin = { strokeBegin: { x: 0, y: 0 } };
    // Along +x (on the horizon): the VP1 ray (x axis) wins.
    const east = projectAssistantPoint("two-point", guides, {}, { x: 10, y: 1 }, begin);
    expect(east?.x).toBeCloseTo(10, 6);
    expect(east?.y).toBeCloseTo(0, 6);
    // Vertical: straight above the origin snaps back onto x=0.
    const north = projectAssistantPoint("two-point", guides, {}, { x: 1, y: -10 }, begin);
    expect(north?.x).toBeCloseTo(0, 6);
    // A locked rail sticks even when another rail is nearer (anti-flicker).
    const locked = projectAssistantPoint("two-point", guides, {}, { x: 1, y: -10 }, { ...begin, twoPointLock: 0 });
    expect(locked?.y).toBeCloseTo(0, 6);
    const lockedVertical = projectAssistantPoint("two-point", guides, {}, { x: 10, y: -10 }, { ...begin, twoPointLock: 2 });
    expect(lockedVertical?.x).toBeCloseTo(0, 6);
    // Legacy rayVp lock still pins VP1 (backward compat).
    const legacy = projectAssistantPoint("two-point", guides, {}, { x: 1, y: -10 }, { ...begin, rayVp: { x: -100, y: 0 } });
    expect(legacy?.y).toBeCloseTo(0, 6);
    // No band gate: far strokes still snap (direction-locked, no cutoff).
    // Point == origin snaps to itself.
    expect(projectAssistantPoint("two-point", guides, {}, { x: 0, y: 200 }, { strokeBegin: { x: 0, y: 200 } })).toEqual({ x: 0, y: 200 });
    // No stroke origin: no rail to lock onto.
    expect(projectAssistantPoint("two-point", guides, {}, { x: 10, y: 1 })).toBeNull();
    // Coincident VPs: degenerate horizon.
    const stacked = [
      { x: 0, y: 0 },
      { x: 0, y: 0 },
      { x: 0, y: 0 },
    ];
    expect(projectAssistantPoint("two-point", stacked, {}, { x: 10, y: 1 }, begin)).toBeNull();
    // Three clicks, not drag.
    expect(defaultAssistantHandles("two-point", { x: 1, y: 2 }, { x: 3, y: 4 })).toBeNull();
    // Horizon plus ceiling/floor perspective grid (2 stations x 2 VPs x
    // 15 offsets each: i=0 once plus 2x7; infinite lines through the VP).
    const horizon = assistantGuidePolylines("two-point", guides, {});
    expect(horizon).toHaveLength(61);
    expect(horizon?.[0]).toHaveLength(2);
    // Legacy 2-handle VPs upgrade with center = midpoint.
    expect(upgradeLegacyTwoPointHandles([{ x: -100, y: 0 }, { x: 0, y: -100 }])).toEqual([
      { x: -100, y: 0 },
      { x: 0, y: -100 },
      { x: -50, y: -50 },
    ]);
    expect(upgradeLegacyTwoPointHandles([{ x: 5, y: 5 }])).toBeNull();
    expect(upgradeLegacyTwoPointHandles([{ x: 0, y: 0 }, { x: 0, y: 0 }])).toBeNull();
  });

  it("snaps perspective-ellipse strokes to the inscribed curve", () => {
    // Unit square quad: inscribed circle radius 20 centered (20,20) in a
    // 40x40 square. Touch points are the side midpoints by construction.
    const guide = [
      { x: 0, y: 0 },
      { x: 40, y: 0 },
      { x: 40, y: 40 },
      { x: 0, y: 40 },
    ];
    // Rightmost touch point stays.
    const right = projectAssistantPoint("perspective-ellipse", guide, {}, { x: 42, y: 20 });
    expect(right?.x).toBeCloseTo(40, 1);
    expect(right?.y).toBeCloseTo(20, 1);
    // Top touch point stays.
    const top = projectAssistantPoint("perspective-ellipse", guide, {}, { x: 20, y: -2 });
    expect(top?.x).toBeCloseTo(20, 1);
    expect(top?.y).toBeCloseTo(0, 1);
    // Singular quad (zero area): null.
    const flat = [
      { x: 5, y: 5 },
      { x: 5, y: 5 },
      { x: 5, y: 5 },
      { x: 5, y: 5 },
    ];
    expect(projectAssistantPoint("perspective-ellipse", flat, {}, { x: 9, y: 1 })).toBeNull();
    expect(defaultAssistantHandles("perspective-ellipse", { x: 0, y: 0 }, { x: 40, y: 20 })).toEqual([
      { x: 0, y: 0 },
      { x: 40, y: 0 },
      { x: 40, y: 20 },
      { x: 0, y: 20 },
    ]);
    const drawn = assistantGuidePolylines("perspective-ellipse", guide, {});
    // Ellipse + quad + 2 diameters + 2 perspective midlines.
    expect(drawn).toHaveLength(6);
    expect(drawn?.[0]).toHaveLength(64);
    // Quad border closes.
    expect(drawn?.[1]?.length).toBeGreaterThanOrEqual(5);
    // Legacy 6-handle files drop to the quad.
    const legacy = parseAssistant({
      id: "a1",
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
    });
    expect(legacy?.handles).toEqual([
      { x: 0, y: 0 },
      { x: 40, y: 0 },
      { x: 40, y: 40 },
      { x: 0, y: 40 },
    ]);
  });

  it("snaps fisheye strokes to temporaries sharing the base diameter", () => {
    // Base horizontal diameter (-20,0)-(20,0) with rim (0,10): center (0,0), a=20, b=10.
    const guide = [
      { x: -20, y: 0 },
      { x: 20, y: 0 },
      { x: 0, y: 10 },
    ];
    // Stroke starts inside the central strip, off the axis: temporary shares
    // h0-h1, second diameter from the origin. A dab on the temporary stays.
    const begin = { strokeBegin: { x: 0, y: 5 } };
    const onTemporary = projectAssistantPoint("fisheye-point", guide, {}, { x: 0, y: 5 }, begin);
    expect(onTemporary?.x).toBeCloseTo(0, 6);
    expect(onTemporary?.y).toBeCloseTo(5, 6);
    // Off the temporary: projected back onto it, not onto the base.
    const off = projectAssistantPoint("fisheye-point", guide, {}, { x: 5, y: 5 }, begin);
    expect(off).not.toBeNull();
    // Neighboring strip: start right of h1 (e.g. x=30, inside [+20,+60]).
    // Temporary shares the displaced diameter [20,60].
    const neighborBegin = { strokeBegin: { x: 30, y: 5 } };
    const neighbor = projectAssistantPoint("fisheye-point", guide, {}, { x: 30, y: 5 }, neighborBegin);
    expect(neighbor?.x).toBeCloseTo(30, 6);
    expect(neighbor?.y).toBeCloseTo(5, 6);
    // On the axis: no temporary (all three strips degenerate).
    expect(
      projectAssistantPoint("fisheye-point", guide, {}, { x: 5, y: 0 }, { strokeBegin: { x: 5, y: 0 } }),
    ).toBeNull();
    // On a wall (x=+20): all strips degenerate.
    expect(
      projectAssistantPoint("fisheye-point", guide, {}, { x: 20, y: 5 }, { strokeBegin: { x: 20, y: 5 } }),
    ).toBeNull();
    // Far outside all strips: free.
    expect(
      projectAssistantPoint("fisheye-point", guide, {}, { x: 100, y: 0 }, { strokeBegin: { x: 100, y: 5 } }),
    ).toBeNull();
    // No stroke origin: base ellipse for hit-testing.
    const base = projectAssistantPoint("fisheye-point", guide, {}, { x: 22, y: 0 });
    expect(base?.x).toBeCloseTo(20, 6);
    // Three clicks, not drag.
    expect(defaultAssistantHandles("fisheye-point", { x: 1, y: 2 }, { x: 3, y: 4 })).toBeNull();
    // Base ellipse plus two walls.
    const drawn = assistantGuidePolylines("fisheye-point", guide, {});
    expect(drawn).toHaveLength(3);
    expect(drawn?.[0]).toHaveLength(64);
    expect(drawn?.[1]).toHaveLength(2);
    expect(drawn?.[2]).toHaveLength(2);
    // Legacy 2-handle circles upgrade preserving the circle.
    expect(upgradeLegacyFisheyeHandles([{ x: 0, y: 0 }, { x: 10, y: 0 }])).toEqual([
      { x: -10, y: 0 },
      { x: 10, y: 0 },
      { x: 0, y: 10 },
    ]);
    expect(upgradeLegacyFisheyeHandles([{ x: 5, y: 5 }])).toBeNull();
    expect(upgradeLegacyFisheyeHandles([{ x: 0, y: 0 }, { x: 0, y: 0 }])).toBeNull();
  });

  it("validates the phase 4 handle counts on parse", () => {
    const parse = (
      type: string,
      handles: Array<{ x: number; y: number }>,
    ): ReturnType<typeof parseAssistant> => parseAssistant({ id: "a1", name: "A1", type, handles });
    expect(parse("perspective", [{ x: 0, y: 0 }, { x: 1, y: 1 }])).toBeNull();
    expect(parse("two-point", [{ x: 0, y: 0 }])).toBeNull();
    // Legacy 2-handle two-point VPs upgrade with center = midpoint.
    expect(
      parse("two-point", [
        { x: -100, y: 0 },
        { x: 0, y: -100 },
      ]),
    ).not.toBeNull();
    // New counts: perspective-ellipse needs 4 (6 is legacy), fisheye needs 3 (2 is legacy).
    expect(
      parse("perspective-ellipse", [
        { x: 0, y: 0 },
        { x: 1, y: 1 },
        { x: 2, y: 2 },
      ]),
    ).toBeNull();
    // Legacy 6-handle perspective-ellipse drops to the quad.
    expect(
      parse("perspective-ellipse", [
        { x: 0, y: 0 },
        { x: 40, y: 0 },
        { x: 40, y: 40 },
        { x: 0, y: 40 },
        { x: 20, y: 20 },
        { x: 30, y: 30 },
      ]),
    ).not.toBeNull();
    expect(parse("fisheye-point", [{ x: 0, y: 0 }])).toBeNull();
    // Legacy 2-handle fisheye upgrades to 3.
    expect(
      parse("fisheye-point", [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
      ]),
    ).not.toBeNull();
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

  it("builds a 5-handle vanishing-point rig with defaults", () => {
    expect(assistantHandleCount("vanishing-point")).toBe(5);
    expect(VANISHING_POINT_MIDDLE_OFFSET).toBe(32);
    expect(VANISHING_POINT_TIP_OFFSET).toBe(64);
    expect(defaultVanishingPointHandles({ x: 10, y: 20 })).toEqual([
      { x: 10, y: 20 },
      { x: -22, y: 20 },
      { x: -54, y: 20 },
      { x: 42, y: 20 },
      { x: 74, y: 20 },
    ]);
    // Creation plants the rig on click (drag ignored).
    expect(defaultAssistantHandles("vanishing-point", { x: 1, y: 2 }, { x: 30, y: 40 })).toEqual(
      defaultVanishingPointHandles({ x: 1, y: 2 }),
    );
    // The fan plus both structural arms.
    const polylines = assistantGuidePolylines(
      "vanishing-point",
      defaultVanishingPointHandles({ x: 0, y: 0 }),
      {},
    );
    expect(polylines).toHaveLength(14);
    expect(polylines?.[12]).toEqual([
      { x: 0, y: 0 },
      { x: -64, y: 0 },
    ]);
    expect(polylines?.[13]).toEqual([
      { x: 0, y: 0 },
      { x: 64, y: 0 },
    ]);
  });

  it("upgrades legacy single-handle vanishing points to the rig", () => {
    expect(upgradeLegacyVanishingPointHandles([{ x: 5, y: 6 }])).toEqual(defaultVanishingPointHandles({ x: 5, y: 6 }));
    expect(upgradeLegacyVanishingPointHandles([])).toBeNull();
    expect(upgradeLegacyVanishingPointHandles([{ x: 0, y: 0 }, { x: 1, y: 1 }])).toBeNull();
    expect(upgradeLegacyVanishingPointHandles([{ x: Number.NaN, y: 0 }])).toBeNull();
    const parsed = parseAssistant({ id: "a1", name: "VP", type: "vanishing-point", handles: [{ x: 5, y: 6 }] });
    expect(parsed?.handles).toEqual(defaultVanishingPointHandles({ x: 5, y: 6 }));
  });

  it("computes line intersections with a parallel guard", () => {
    expect(lineIntersection({ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 0, y: 5 }, { x: 10, y: 5 })).toBeNull();
    expect(lineIntersection({ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 1, y: 1 }, { x: 2, y: 2 })).toBeNull();
    const crossing = lineIntersection({ x: -10, y: 0 }, { x: 10, y: 10 }, { x: -10, y: 10 }, { x: 10, y: 0 });
    expect(crossing?.x).toBeCloseTo(0, 9);
    expect(crossing?.y).toBeCloseTo(5, 9);
  });

  it("rotates a vanishing-point arm around the center on middle drag", () => {
    const before = defaultVanishingPointHandles({ x: 0, y: 0 });
    // Drag middleA straight up: arm A points up, tip follows at the same length.
    const after = before.map((handle) => ({ ...handle }));
    after[1] = { x: -32, y: 32 };
    const result = applyVanishingPointHandleDrag(before, after, 1);
    expect(result[0]).toEqual({ x: 0, y: 0 });
    expect(result[1]).toEqual({ x: -32, y: 32 });
    // Old middle→tip length 32 preserved along the new ray (length 32√2 + 32).
    const expectedLength = Math.hypot(-32, 32) + 32;
    const tip = result[2] as { x: number; y: number };
    expect(Math.hypot(tip.x, tip.y)).toBeCloseTo(expectedLength, 6);
    expect(tip.x / tip.y).toBeCloseTo(-1, 6);
    // The other arm is untouched.
    expect(result[3]).toEqual({ x: 32, y: 0 });
    expect(result[4]).toEqual({ x: 64, y: 0 });
  });

  it("relocates the center to the arm crossing on tip drag", () => {
    const before = defaultVanishingPointHandles({ x: 0, y: 0 });
    // Drag tipA up: arm A tilts, the center slides to the crossing with arm B (the x-axis).
    const after = before.map((handle) => ({ ...handle }));
    after[2] = { x: -64, y: 32 };
    const result = applyVanishingPointHandleDrag(before, after, 2);
    // Arm A through (-32,0)-(-64,32) meets y=0 at x=-32: the center moves left (opposite-ish lever).
    expect((result[0] as { x: number }).x).toBeCloseTo(-32, 6);
    expect((result[0] as { y: number }).y).toBeCloseTo(0, 6);
    expect(result[1]).toEqual({ x: -32, y: 0 });
    expect(result[2]).toEqual({ x: -64, y: 32 });
    expect(result[3]).toEqual({ x: 32, y: 0 });
    expect(result[4]).toEqual({ x: 64, y: 0 });
  });

  it("keeps the center on parallel tip drags and degenerate middles", () => {
    // Both arms horizontal: dragging a tip along the line never crosses.
    const before = defaultVanishingPointHandles({ x: 0, y: 0 });
    const along = before.map((handle) => ({ ...handle }));
    along[2] = { x: -100, y: 0 };
    const kept = applyVanishingPointHandleDrag(before, along, 2);
    expect(kept[0]).toEqual({ x: 0, y: 0 });
    expect(kept[2]).toEqual({ x: -100, y: 0 });
    // Middle dragged onto the center: no ray to extend along, tip stays.
    const collapsed = before.map((handle) => ({ ...handle }));
    collapsed[1] = { x: 0, y: 0 };
    const guarded = applyVanishingPointHandleDrag(before, collapsed, 1);
    expect(guarded[0]).toEqual({ x: 0, y: 0 });
    expect(guarded[1]).toEqual({ x: 0, y: 0 });
    expect(guarded[2]).toEqual({ x: -64, y: 0 });
  });

  it("clamps the snap distance to 0..1000 screen px", () => {
    expect(DEFAULT_ASSISTANT_SNAP_DISTANCE_PX).toBe(200);
    expect(clampAssistantSnapDistance(200)).toBe(200);
    expect(clampAssistantSnapDistance(42.7)).toBe(43);
    expect(clampAssistantSnapDistance(-5)).toBe(0);
    expect(clampAssistantSnapDistance(5000)).toBe(1000);
    expect(clampAssistantSnapDistance(Number.NaN)).toBe(200);
  });

  it("re-extends both tips on center drag preserving arm lengths", () => {
    const before = defaultVanishingPointHandles({ x: 0, y: 0 });
    const after = before.map((handle) => ({ ...handle }));
    after[0] = { x: 10, y: 10 };
    const result = applyVanishingPointHandleDrag(before, after, 0);
    // Middles stay pinned; each tip lands on its new ray at ray + old length.
    expect(result[1]).toEqual({ x: -32, y: 0 });
    expect(result[3]).toEqual({ x: 32, y: 0 });
    const tipA = result[2] as { x: number; y: number };
    const tipB = result[4] as { x: number; y: number };
    const rayA = Math.hypot(-32 - 10, 0 - 10);
    const rayB = Math.hypot(32 - 10, 0 - 10);
    expect(Math.hypot(tipA.x - 10, tipA.y - 10)).toBeCloseTo(rayA + 32, 6);
    expect(Math.hypot(tipB.x - 10, tipB.y - 10)).toBeCloseTo(rayB + 32, 6);
  });
});

describe("snap jump breaks", () => {
  it("breaks long jumps and ticks but keeps smooth exits", () => {
    // Through an ellipse center: 1px in, ~40px snapped => break (no chord).
    expect(shouldBreakSnapJump(0, 0, 1, 0, -20, 0, 20, 0)).toBe(true);
    // Normal along-guide step: snapped follows input => keep the segment.
    expect(shouldBreakSnapJump(0, 0, 2, 0, 0, 0, 2, 0)).toBe(false);
    // Short exit tick (within slack+input): keep for smooth leave.
    expect(shouldBreakSnapJump(0, 0, 1, 0, 0, 0, 1, 0)).toBe(false);
    expect(shouldBreakSnapJump(0, 0, 1, 0, 0, 0, 2, 0)).toBe(false);
    // Long snap<->free tick (scribbling across a wide magnet reach): break.
    expect(shouldBreakSnapJump(0, 0, 1, 0, 25, 0, 1, 0)).toBe(true);
    expect(shouldBreakSnapJump(0, 0, 1, 0, 0, 0, 25, 0)).toBe(true);
    // Free->free: keep.
    expect(shouldBreakSnapJump(0, 0, 30, 0, 0, 0, 30, 0)).toBe(false);
  });
});
