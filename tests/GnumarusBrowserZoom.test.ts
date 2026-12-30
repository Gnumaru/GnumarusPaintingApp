import { describe, expect, it } from "vitest";
import { isBrowserZoomDifferentFrom100 } from "../src/shell/GnumarusBrowserZoom";

describe("GnumarusBrowserZoom", () => {
  it("reports 100% for standard-DPI and HiDPI OS scaling", () => {
    expect(isBrowserZoomDifferentFrom100({ outerWidth: 1000, innerWidth: 976, devicePixelRatio: 1 })).toBe(false);
    expect(isBrowserZoomDifferentFrom100({ outerWidth: 1000, innerWidth: 1000, devicePixelRatio: 2 })).toBe(false);
    expect(isBrowserZoomDifferentFrom100({ outerWidth: 1366, innerWidth: 1342, devicePixelRatio: 1 })).toBe(false);
    expect(isBrowserZoomDifferentFrom100({ outerWidth: 683, innerWidth: 683, devicePixelRatio: 2.5 })).toBe(false);
  });

  it("detects Chrome zoom steps below 100% at 1x and HiDPI scaling", () => {
    // Measured headed Chrome geometry at 1000px outer width, OS scale 1.
    expect(isBrowserZoomDifferentFrom100({ outerWidth: 1000, innerWidth: 1220, devicePixelRatio: 0.8 })).toBe(true);
    expect(isBrowserZoomDifferentFrom100({ outerWidth: 1000, innerWidth: 1084, devicePixelRatio: 0.9 })).toBe(true);
    expect(isBrowserZoomDifferentFrom100({ outerWidth: 1366, innerWidth: 1677, devicePixelRatio: 0.8 })).toBe(true);
    expect(isBrowserZoomDifferentFrom100({ outerWidth: 600, innerWidth: 720, devicePixelRatio: 0.8 })).toBe(true);
    // Same browser zoom on a 2x OS-scaled display (DPR 1.6).
    expect(isBrowserZoomDifferentFrom100({ outerWidth: 1000, innerWidth: 1220, devicePixelRatio: 1.6 })).toBe(true);
  });

  it("detects Chrome zoom steps above 100% at 1x and HiDPI scaling", () => {
    expect(isBrowserZoomDifferentFrom100({ outerWidth: 1000, innerWidth: 887, devicePixelRatio: 1.1 })).toBe(true);
    expect(isBrowserZoomDifferentFrom100({ outerWidth: 1366, innerWidth: 1220, devicePixelRatio: 1.1 })).toBe(true);
    expect(isBrowserZoomDifferentFrom100({ outerWidth: 600, innerWidth: 524, devicePixelRatio: 1.1 })).toBe(true);
    expect(isBrowserZoomDifferentFrom100({ outerWidth: 1000, innerWidth: 781, devicePixelRatio: 1.25 })).toBe(true);
    expect(isBrowserZoomDifferentFrom100({ outerWidth: 683, innerWidth: 546, devicePixelRatio: 2.5 })).toBe(true);
    expect(isBrowserZoomDifferentFrom100({ outerWidth: 1000, innerWidth: 488, devicePixelRatio: 2 })).toBe(true);
  });

  it("ignores browser frame ratios and very narrow windows as non-zoom", () => {
    // Small windows at 100% have larger outer/inner ratios from chrome UI.
    expect(isBrowserZoomDifferentFrom100({ outerWidth: 600, innerWidth: 576, devicePixelRatio: 1 })).toBe(false);
    expect(isBrowserZoomDifferentFrom100({ outerWidth: 400, innerWidth: 376, devicePixelRatio: 1 })).toBe(false);
    expect(isBrowserZoomDifferentFrom100({ outerWidth: 300, innerWidth: 276, devicePixelRatio: 1 })).toBe(false);
    expect(isBrowserZoomDifferentFrom100({ outerWidth: 200, innerWidth: 120, devicePixelRatio: 0.6 })).toBe(false);
  });

  it("rejects viewport shrink from docked devtools or sidebars at 100% zoom", () => {
    // innerWidth reduced by a sidebar while outerWidth and DPR stay normal.
    expect(isBrowserZoomDifferentFrom100({ outerWidth: 1000, innerWidth: 700, devicePixelRatio: 1 })).toBe(false);
    expect(isBrowserZoomDifferentFrom100({ outerWidth: 1366, innerWidth: 900, devicePixelRatio: 1.25 })).toBe(false);
    expect(isBrowserZoomDifferentFrom100({ outerWidth: 1200, innerWidth: 1000, devicePixelRatio: 1 })).toBe(false);
  });

  it("safely ignores invalid or non-finite metrics", () => {
    expect(isBrowserZoomDifferentFrom100({ outerWidth: 0, innerWidth: 0, devicePixelRatio: 0 })).toBe(false);
    expect(isBrowserZoomDifferentFrom100({ outerWidth: 1000, innerWidth: 0, devicePixelRatio: 1 })).toBe(false);
    expect(isBrowserZoomDifferentFrom100({ outerWidth: Number.NaN, innerWidth: 1000, devicePixelRatio: 1 })).toBe(false);
    expect(isBrowserZoomDifferentFrom100({ outerWidth: 1000, innerWidth: Infinity, devicePixelRatio: 1 })).toBe(false);
    expect(isBrowserZoomDifferentFrom100({ outerWidth: 1000, innerWidth: 1000, devicePixelRatio: -1 })).toBe(false);
  });
});
