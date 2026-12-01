import { describe, expect, it } from "vitest";
import {
  assistantGuideDistance,
  assistantGuidePolyline,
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
    expect(isAssistantTypeImplemented("ellipse")).toBe(false);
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

  it("leaves ruler points free on a degenerate guide", () => {
    const handles = [
      { x: 5, y: 5 },
      { x: 5, y: 5 },
    ];
    expect(projectAssistantPoint("ruler", handles, {}, { x: 9, y: 1 })).toEqual({ x: 9, y: 1 });
    expect(assistantGuideDistance("ruler", handles, {}, { x: 9, y: 1 })).toBe(0);
  });

  it("measures ruler guide distance for hit-testing", () => {
    const handles = [
      { x: -10, y: 0 },
      { x: 10, y: 0 },
    ];
    expect(assistantGuideDistance("ruler", handles, {}, { x: 3, y: 4 })).toBe(4);
    expect(assistantGuideDistance("ellipse", [], {}, { x: 0, y: 0 })).toBe(Number.POSITIVE_INFINITY);
  });

  it("builds ruler creation handles and the guide polyline", () => {
    expect(
      defaultAssistantHandles("ruler", { x: 1, y: 2 }, { x: 3, y: 4 }),
    ).toEqual([
      { x: 1, y: 2 },
      { x: 3, y: 4 },
    ]);
    expect(defaultAssistantHandles("ellipse", { x: 0, y: 0 }, { x: 1, y: 1 })).toBeNull();
    expect(
      assistantGuidePolyline("ruler", [{ x: 1, y: 2 }, { x: 3, y: 4 }], {}),
    ).toEqual([
      { x: 1, y: 2 },
      { x: 3, y: 4 },
    ]);
  });

  it("hands out free Assistant N names", () => {
    expect(nextAssistantName(new Set())).toBe("Assistant 1");
    expect(nextAssistantName(new Set(["Assistant 1", "Assistant 2"]))).toBe("Assistant 3");
    expect(nextAssistantName(new Set(["Assistant 1", "Assistant 3"]))).toBe("Assistant 4");
  });
});
