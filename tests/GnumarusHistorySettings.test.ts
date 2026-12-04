import { describe, expect, it } from "vitest";
import {
  DEFAULT_HISTORY_SETTINGS,
  clampHistorySteps,
  clampHistoryTextureMB,
  parseHistorySettings,
  serializeHistorySettings,
} from "../src/settings/GnumarusHistorySettings";

describe("history settings", () => {
  it("defaults to off with 200 steps and 10 MB", () => {
    expect(DEFAULT_HISTORY_SETTINGS).toEqual({ saveHistory: false, maxSteps: 200, maxTextureMB: 10 });
  });

  it("clamps steps to 0..1000 and size to 0..200", () => {
    expect(clampHistorySteps(-5)).toBe(0);
    expect(clampHistorySteps(0)).toBe(0);
    expect(clampHistorySteps(200)).toBe(200);
    expect(clampHistorySteps(1000)).toBe(1000);
    expect(clampHistorySteps(5000)).toBe(1000);
    expect(clampHistorySteps(Number.NaN)).toBe(200);
    expect(clampHistoryTextureMB(-1)).toBe(0);
    expect(clampHistoryTextureMB(10)).toBe(10);
    expect(clampHistoryTextureMB(200)).toBe(200);
    expect(clampHistoryTextureMB(999)).toBe(200);
    expect(clampHistoryTextureMB(Number.NaN)).toBe(10);
  });

  it("round-trips through storage with clamping", () => {
    expect(
      parseHistorySettings(serializeHistorySettings({ saveHistory: true, maxSteps: 50, maxTextureMB: 5 })),
    ).toEqual({ saveHistory: true, maxSteps: 50, maxTextureMB: 5 });
    expect(parseHistorySettings(serializeHistorySettings({ saveHistory: false, maxSteps: 5000, maxTextureMB: 999 }))).toEqual({
      saveHistory: false,
      maxSteps: 1000,
      maxTextureMB: 200,
    });
    expect(() => parseHistorySettings("nope")).toThrow();
    expect(() => parseHistorySettings("{}")).toThrow();
  });
});
