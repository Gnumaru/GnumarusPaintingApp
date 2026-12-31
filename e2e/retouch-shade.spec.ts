import { expect, test } from "@playwright/test";
import {
  clickLayerPoint,
  layerScreenTarget,
  loadBlankProject,
  paintLayerRect,
  readPixel,
  selectTool,
  setBrushColor,
} from "./e2e-helpers";

const TOOL_OPTIONS = 'gnumarus-shell [data-testid="tool-options"]';

/** Configure Pixel Hard 1px longest hue shading at 30% with yellow paint. */
async function configureLongestHueShading(page: import("@playwright/test").Page): Promise<void> {
  const box = page.locator(TOOL_OPTIONS);
  await box.locator("#brushPreset").selectOption("Pixel Hard");
  await box.locator("#brushSize").fill("1");
  await box.locator("#shadeMode").selectOption("hue");
  await box.locator("#shadeHuePath").selectOption("longest");
  await box.locator("#shadeAmount").fill("30");
  const accumulate = box.getByRole("checkbox", { name: "Accumulate" });
  if (!(await accumulate.isChecked())) {
    await accumulate.check();
  }
  await setBrushColor(page, "#ffff00");
}

/** Two stored 30% steps from red along the long CCW arc land on ~246° (blue). */
async function storeDirectionAt246(
  page: import("@playwright/test").Page,
  x: number,
  y: number,
): Promise<void> {
  await clickLayerPoint(page, x, y);
  await clickLayerPoint(page, x, y);
  const px = await readPixel(page, x, y);
  expect(px).not.toBeNull();
  expect(px!.r).toBeLessThan(40);
  expect(px!.g).toBeGreaterThan(100);
  expect(px!.g).toBeLessThan(190);
  expect(px!.b).toBeGreaterThan(200);
}

/**
 * Click once at a pixel whose buffer was just discarded. A fresh longest
 * pick from ~246° to yellow 109.8° takes the clockwise arc to ~313°
 * (magenta), while a stale CCW direction would continue to ~205° (teal).
 */
async function expectFreshLongestFrom246(
  page: import("@playwright/test").Page,
  x: number,
  y: number,
): Promise<void> {
  await clickLayerPoint(page, x, y);
  const px = await readPixel(page, x, y);
  expect(px).not.toBeNull();
  expect(px!.r).toBeGreaterThan(150);
  expect(px!.r).toBeLessThan(230);
  expect(px!.g).toBeLessThan(100);
  expect(px!.b).toBeGreaterThan(220);
}

async function backAndForth(page: import("@playwright/test").Page): Promise<void> {
  const a = await layerScreenTarget(page, 16, 32);
  const b = await layerScreenTarget(page, 48, 32);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 8 });
  await page.mouse.move(a.x, a.y, { steps: 8 });
  await page.mouse.up();
}

test("shading paints through the stroke engine and undoes in one step @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await paintLayerRect(page, "#808080", 0, 0, 63, 63);
  await selectTool(page, "Shading");
  const box = page.locator('gnumarus-shell [data-testid="tool-options"]');
  // Shading now shares the brush options (preset/size/tip, no blend).
  await expect(box.locator("#brushPreset")).toBeVisible();
  await expect(box.locator("#brushSize")).toBeVisible();
  await expect(box.locator("#brushTipKind")).toBeVisible();
  await expect(box.locator("#blendMode")).toHaveCount(0);
  await box.locator("#brushPreset").selectOption("Pixel Hard");
  await box.locator("#brushSize").fill("8");
  // Small per-dab amount so many accumulated dabs brighten substantially
  // without clipping to white; OKHSL lifts lightness additively.
  await box.locator("#shadeAmount").fill("2");
  // Accumulate is on by default: overlapping dabs compound within the stroke.
  await expect(box.getByRole("checkbox", { name: "Accumulate" })).toBeChecked();
  await backAndForth(page);
  const painted = await readPixel(page, 32, 32);
  expect(painted).not.toBeNull();
  // Gray 128 lightened across many accumulated dabs warms toward OKHSL
  // yellow (r ≈ g > b) and is well past a single 2% application (~140).
  expect(painted!.r).toBeGreaterThan(160);
  expect(Math.abs(painted!.r - painted!.g)).toBeLessThanOrEqual(3);
  expect(painted!.g).toBeGreaterThan(painted!.b);
  expect(painted!.b).toBeLessThan(240);
  // One undo step removes the whole stroke.
  await page.keyboard.press("Control+z");
  expect(await readPixel(page, 32, 32)).toEqual({ r: 128, g: 128, b: 128, a: 255 });
});

test("shading without accumulate applies once per stroke @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await paintLayerRect(page, "#808080", 0, 0, 63, 63);
  await selectTool(page, "Shading");
  const box = page.locator('gnumarus-shell [data-testid="tool-options"]');
  await box.locator("#brushPreset").selectOption("Pixel Hard");
  await box.locator("#brushSize").fill("8");
  await box.getByRole("checkbox", { name: "Accumulate" }).uncheck();
  await backAndForth(page);
  // Union mask + repaint from the snapshot: overlapping dabs in one stroke
  // apply exactly once (OKHSL gray lighten 0.2 -> 182,183,160).
  const painted = await readPixel(page, 32, 32);
  expect(painted).toEqual({ r: 182, g: 183, b: 160, a: 255 });
  // A second stroke compounds on the first (each stroke snapshots anew).
  await backAndForth(page);
  const twice = await readPixel(page, 32, 32);
  expect(twice!.r).toBeGreaterThan(182);
  expect(Math.abs(twice!.r - twice!.g)).toBeLessThanOrEqual(3);
  expect(twice!.g).toBeGreaterThan(twice!.b);
  expect(twice!.b).toBeLessThan(240);
  await page.keyboard.press("Control+z");
  expect(await readPixel(page, 32, 32)).toEqual({ r: 182, g: 183, b: 160, a: 255 });
  await page.keyboard.press("Control+z");
  expect(await readPixel(page, 32, 32)).toEqual({ r: 128, g: 128, b: 128, a: 255 });
});

test("shading shares brush size and soft tip, ignoring blend @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await paintLayerRect(page, "#808080", 0, 0, 63, 63);
  await selectTool(page, "Shading");
  const box = page.locator('gnumarus-shell [data-testid="tool-options"]');
  // Brush rows are present, blend is hidden (ignored for shading).
  // Default preset is Soft Round, so spacing controls are visible.
  // Shade-exclusive options come before the brush rows.
  await expect(box.locator("#brushPreset")).toBeVisible();
  await expect(box.locator("#brushSize")).toBeVisible();
  await expect(box.locator("#brushTipKind")).toBeVisible();
  await expect(box.locator("#brushSpacing")).toBeVisible();
  await expect(box.locator("#stabilizerMode")).toBeVisible();
  await expect(box.locator("#blendMode")).toHaveCount(0);
  await expect(box.locator("#shadeMode")).toBeVisible();
  await expect(box.locator("#shadeHuePath")).toBeVisible();
  await expect(box.locator("#shadeAmount")).toBeVisible();
  const order = await box.evaluate((el) => {
    const ids: string[] = [];
    el.querySelectorAll("select, input").forEach((node) => {
      const id = (node as HTMLElement).id;
      if (
        id === "shadeMode" ||
        id === "shadeHuePath" ||
        id === "shadeAmount" ||
        id === "brushPreset" ||
        id === "brushSize"
      ) {
        ids.push(id);
      }
    });
    return ids;
  });
  expect(order.indexOf("shadeMode")).toBeLessThan(order.indexOf("shadeHuePath"));
  expect(order.indexOf("shadeHuePath")).toBeLessThan(order.indexOf("brushPreset"));
  expect(order.indexOf("shadeAmount")).toBeLessThan(order.indexOf("brushSize"));
  // Brush size drives the shading footprint: size 1 paints 1px, size 8 paints wide.
  await box.locator("#brushPreset").selectOption("Pixel Hard");
  await box.locator("#brushSize").fill("1");
  await box.locator("#shadeAmount").fill("100");
  const center = await layerScreenTarget(page, 32, 32);
  await page.mouse.move(center.x, center.y);
  await page.mouse.down();
  await page.mouse.up();
  expect(await readPixel(page, 32, 32)).toEqual({ r: 255, g: 255, b: 255, a: 255 });
  expect(await readPixel(page, 40, 32)).toEqual({ r: 128, g: 128, b: 128, a: 255 });
  await page.keyboard.press("Control+z");
  await box.locator("#brushSize").fill("8");
  await page.mouse.move(center.x, center.y);
  await page.mouse.down();
  await page.mouse.up();
  expect(await readPixel(page, 35, 32)).not.toEqual({ r: 128, g: 128, b: 128, a: 255 });
  await page.keyboard.press("Control+z");
  // Soft tip still shades (feathered): center goes white with full amount.
  await box.locator("#brushPreset").selectOption("Soft Round");
  await box.locator("#brushSize").fill("16");
  await page.mouse.move(center.x, center.y);
  await page.mouse.down();
  await page.mouse.up();
  expect(await readPixel(page, 32, 32)).toEqual({ r: 255, g: 255, b: 255, a: 255 });
  await page.keyboard.press("Control+z");
  expect(await readPixel(page, 32, 32)).toEqual({ r: 128, g: 128, b: 128, a: 255 });
});

test("shading hue feathers with soft tip and flow @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await paintLayerRect(page, "#808080", 0, 0, 63, 63);
  await selectTool(page, "Shading");
  const box = page.locator('gnumarus-shell [data-testid="tool-options"]');
  await box.locator("#brushPreset").selectOption("Airbrush");
  await box.locator("#shadeMode").selectOption("hue");
  await box.locator("#shadeAmount").fill("100");
  await setBrushColor(page, "#ff0000");
  const center = await layerScreenTarget(page, 32, 32);
  await page.mouse.move(center.x, center.y);
  await page.mouse.down();
  await page.mouse.up();
  const middle = await readPixel(page, 32, 32);
  const edge = await readPixel(page, 24, 32);
  expect(middle).not.toBeNull();
  expect(edge).not.toBeNull();
  // Both pick up red, but the soft low-flow edge stays paler than the middle:
  // saturation feathers instead of stamping a flat hard disc.
  const satOf = (c: { r: number; g: number; b: number }): number => Math.max(c.r, c.g, c.b) - Math.min(c.r, c.g, c.b);
  expect(satOf(middle!)).toBeGreaterThan(0);
  expect(satOf(edge!)).toBeGreaterThan(0);
  expect(satOf(edge!)).toBeLessThan(satOf(middle!));
  await page.keyboard.press("Control+z");
  expect(await readPixel(page, 32, 32)).toEqual({ r: 128, g: 128, b: 128, a: 255 });
});


test("shading hue path chooses shortest or longest arc @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await paintLayerRect(page, "#ff0000", 0, 0, 63, 63);
  await selectTool(page, "Shading");
  const box = page.locator(TOOL_OPTIONS);
  await expect(box.locator("#shadeHuePath")).toHaveValue("shortest");
  await expect(box.locator("#shadeHuePath option")).toHaveText(["Shortest", "Longest"]);
  await box.locator("#brushPreset").selectOption("Pixel Hard");
  await box.locator("#brushSize").fill("1");
  await box.locator("#shadeMode").selectOption("hue");
  await box.locator("#shadeAmount").fill("50");
  await setBrushColor(page, "#ffff00");
  await clickLayerPoint(page, 16, 32);
  const short = await readPixel(page, 16, 32);
  expect(short).not.toBeNull();
  // OKHSL shortest red 29.2° -> yellow 109.8° at 50%: ~69.5° orange.
  expect(short!.r).toBeGreaterThan(170);
  expect(short!.g).toBeGreaterThan(90);
  expect(short!.g).toBeLessThan(150);
  expect(short!.b).toBeLessThan(40);
  await box.locator("#shadeHuePath").selectOption("longest");
  await clickLayerPoint(page, 48, 32);
  const long = await readPixel(page, 48, 32);
  expect(long).not.toBeNull();
  // Longest red -> yellow at 50%: ~249.5° blue.
  expect(long!.r).toBeLessThan(40);
  expect(long!.g).toBeGreaterThan(100);
  expect(long!.g).toBeLessThan(170);
  expect(long!.b).toBeGreaterThan(200);
  // Red 29.2° to cyan 194.8° is 165.5° apart in OKHSL (no HSL 180° tie):
  // shortest takes CW to ~112° (olive) and longest takes CCW to ~292°
  // (violet).
  await box.locator("#shadeHuePath").selectOption("shortest");
  await setBrushColor(page, "#00ffff");
  await clickLayerPoint(page, 32, 32);
  const shortCyan = await readPixel(page, 32, 32);
  expect(shortCyan!.r).toBeGreaterThan(100);
  expect(shortCyan!.r).toBeLessThan(180);
  expect(shortCyan!.g).toBeGreaterThan(110);
  expect(shortCyan!.g).toBeLessThan(180);
  expect(shortCyan!.b).toBeLessThan(40);
  await box.locator("#shadeHuePath").selectOption("longest");
  await clickLayerPoint(page, 40, 32);
  const longCyan = await readPixel(page, 40, 32);
  expect(longCyan!.r).toBeGreaterThan(100);
  expect(longCyan!.r).toBeLessThan(180);
  expect(longCyan!.g).toBeGreaterThan(70);
  expect(longCyan!.g).toBeLessThan(140);
  expect(longCyan!.b).toBeGreaterThan(220);
});

test("longest shading preserves per-pixel direction across strokes and antipode @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await paintLayerRect(page, "#ff0000", 0, 0, 63, 63);
  await selectTool(page, "Shading");
  const box = page.locator(TOOL_OPTIONS);
  await box.locator("#brushPreset").selectOption("Pixel Hard");
  await box.locator("#brushSize").fill("1");
  await box.locator("#shadeMode").selectOption("hue");
  await box.locator("#shadeHuePath").selectOption("longest");
  await box.locator("#shadeAmount").fill("30");
  await setBrushColor(page, "#ffff00");
  await clickLayerPoint(page, 32, 32);
  const first = await readPixel(page, 32, 32);
  // Red 29.2° -> yellow 109.8° along the long CCW arc (30% of 279.4°):
  // lands on ~305° (magenta).
  expect(first!.r).toBeGreaterThan(130);
  expect(first!.r).toBeLessThan(220);
  expect(first!.g).toBeLessThan(120);
  expect(first!.b).toBeGreaterThan(220);
  await clickLayerPoint(page, 32, 32);
  const second = await readPixel(page, 32, 32);
  // Stored CCW from ~305° -> ~246° (blue); a fresh longest pick would
  // instead jump clockwise to ~313° with a high red channel.
  expect(second!.r).toBeLessThan(40);
  expect(second!.g).toBeGreaterThan(100);
  expect(second!.g).toBeLessThan(190);
  expect(second!.b).toBeGreaterThan(200);
  await clickLayerPoint(page, 32, 32);
  const third = await readPixel(page, 32, 32);
  // Stored CCW continues to ~205° (teal) instead of reversing to violet.
  expect(third!.r).toBeLessThan(40);
  expect(third!.g).toBeGreaterThan(120);
  expect(third!.g).toBeLessThan(190);
  expect(third!.b).toBeGreaterThan(130);
  expect(third!.b).toBeLessThan(200);

  // The union-mask repaint path (accumulate off) keeps the same direction.
  await paintLayerRect(page, "#ff0000", 0, 0, 63, 63);
  await setBrushColor(page, "#ffff00");
  await box.getByRole("checkbox", { name: "Accumulate" }).uncheck();
  await clickLayerPoint(page, 24, 24);
  const unionFirst = await readPixel(page, 24, 24);
  expect(unionFirst!.b).toBeGreaterThan(220);
  expect(unionFirst!.r).toBeGreaterThan(130);
  await clickLayerPoint(page, 24, 24);
  const unionSecond = await readPixel(page, 24, 24);
  expect(unionSecond!.r).toBeLessThan(40);
  expect(unionSecond!.g).toBeGreaterThan(100);
  expect(unionSecond!.g).toBeLessThan(190);
  expect(unionSecond!.b).toBeGreaterThan(200);
  await clickLayerPoint(page, 24, 24);
  const unionThird = await readPixel(page, 24, 24);
  expect(unionThird!.r).toBeLessThan(40);
  expect(unionThird!.g).toBeGreaterThan(120);
  expect(unionThird!.g).toBeLessThan(190);
  expect(unionThird!.b).toBeGreaterThan(130);
  expect(unionThird!.b).toBeLessThan(200);
});

test("shading hue direction resets on tool, mode, and path changes @recent", async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await paintLayerRect(page, "#ff0000", 0, 0, 63, 63);
  await selectTool(page, "Shading");
  await configureLongestHueShading(page);
  const box = page.locator(TOOL_OPTIONS);

  await storeDirectionAt246(page, 8, 8);
  await selectTool(page, "Brush");
  await selectTool(page, "Shading");
  await expectFreshLongestFrom246(page, 8, 8);

  await storeDirectionAt246(page, 16, 8);
  await box.locator("#shadeMode").selectOption("lighten");
  await box.locator("#shadeMode").selectOption("hue");
  await expectFreshLongestFrom246(page, 16, 8);

  await storeDirectionAt246(page, 24, 8);
  await box.locator("#shadeHuePath").selectOption("shortest");
  await box.locator("#shadeHuePath").selectOption("longest");
  await expectFreshLongestFrom246(page, 24, 8);
});

test("shading hue direction resets on layer, frame, and outside content edits @recent", async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await paintLayerRect(page, "#ff0000", 0, 0, 63, 63);
  await selectTool(page, "Shading");
  await configureLongestHueShading(page);

  const layerIds = await page.evaluate(() => {
    const root = window as unknown as {
      __gnumarus?: { engine?: { getActiveLayerId(): string; addLayer(): string; setActiveLayer(id: string): boolean } };
    };
    const engine = root.__gnumarus?.engine;
    if (engine === undefined) {
      return null;
    }
    const first = engine.getActiveLayerId();
    const added = engine.addLayer();
    engine.setActiveLayer(first);
    return { first, added };
  });
  expect(layerIds).not.toBeNull();
  await storeDirectionAt246(page, 8, 8);
  await page.evaluate(([added, first]: string[]) => {
    const root = window as unknown as { __gnumarus?: { engine?: { setActiveLayer(id: string): boolean } } };
    root.__gnumarus?.engine?.setActiveLayer(added);
    root.__gnumarus?.engine?.setActiveLayer(first);
  }, [layerIds!.added, layerIds!.first]);
  await expectFreshLongestFrom246(page, 8, 8);

  // Append an empty frame, return to frame 0, then switch away and back.
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { engine?: { addFrame(): number; setCurrentFrame(frame: number): boolean } } };
    root.__gnumarus?.engine?.addFrame();
    root.__gnumarus?.engine?.setCurrentFrame(0);
  });
  await storeDirectionAt246(page, 16, 8);
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { engine?: { setCurrentFrame(frame: number): boolean } } };
    root.__gnumarus?.engine?.setCurrentFrame(1);
    root.__gnumarus?.engine?.setCurrentFrame(0);
  });
  await expectFreshLongestFrom246(page, 16, 8);

  // Any destructive edit outside shading (shape commit while shading active).
  await storeDirectionAt246(page, 24, 8);
  await paintLayerRect(page, "#ffff00", 0, 0, 3, 3);
  await expectFreshLongestFrom246(page, 24, 8);
});

test("shading hue direction resets on undo and redo @recent", async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await paintLayerRect(page, "#ff0000", 0, 0, 63, 63);
  await selectTool(page, "Shading");
  await configureLongestHueShading(page);

  // Three stored 30% steps keep CCW from 246° to ~205° (teal).
  const tealAt = async (x: number, y: number): Promise<void> => {
    await clickLayerPoint(page, x, y);
    await clickLayerPoint(page, x, y);
    await clickLayerPoint(page, x, y);
    const px = await readPixel(page, x, y);
    expect(px).not.toBeNull();
    expect(px!.r).toBeLessThan(40);
    expect(px!.g).toBeGreaterThan(120);
    expect(px!.g).toBeLessThan(190);
    expect(px!.b).toBeGreaterThan(130);
    expect(px!.b).toBeLessThan(200);
  };

  await tealAt(8, 8);
  await page.keyboard.press("Control+z");
  const undone = await readPixel(page, 8, 8);
  expect(undone!.b).toBeGreaterThan(200);
  // Fresh longest from ~246° picks clockwise ~313° (magenta), not stored CCW teal.
  await expectFreshLongestFrom246(page, 8, 8);

  await tealAt(16, 8);
  await page.keyboard.press("Control+z");
  await page.keyboard.press("Control+y");
  const redone = await readPixel(page, 16, 8);
  expect(redone!.g).toBeGreaterThan(120);
  expect(redone!.g).toBeLessThan(190);
  expect(redone!.b).toBeGreaterThan(130);
  expect(redone!.b).toBeLessThan(200);
  await clickLayerPoint(page, 16, 8);
  const afterRedo = await readPixel(page, 16, 8);
  // Fresh longest from ~205° picks clockwise ~285° (blue-violet), not stored CCW teal.
  expect(afterRedo!.r).toBeGreaterThan(90);
  expect(afterRedo!.r).toBeLessThan(170);
  expect(afterRedo!.g).toBeGreaterThan(70);
  expect(afterRedo!.g).toBeLessThan(140);
  expect(afterRedo!.b).toBeGreaterThan(220);
});

/** Inspect the engine's precomputed per-texture direction mask buffers. */
async function shadeMaskInfo(
  page: import("@playwright/test").Page,
): Promise<Array<{ width: number; height: number; bytes: number }>> {
  return page.evaluate(() => {
    const root = window as unknown as {
      __gnumarus?: {
        engine?: {
          shadeHueMasks?: Map<string, { width: number; height: number; mask: Uint8Array }>;
        };
      };
    };
    const masks = root.__gnumarus?.engine?.shadeHueMasks;
    if (!(masks instanceof Map)) {
      return [];
    }
    return Array.from(masks.values()).map((entry) => ({
      width: entry.width,
      height: entry.height,
      bytes: entry.mask.length,
    }));
  });
}

test("shading precomputes the full 1-bit direction buffer and skips transparent pixels @recent", async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  // Left half opaque red, right half fully transparent.
  await paintLayerRect(page, "#ff0000", 0, 0, 31, 63);
  await selectTool(page, "Shading");
  await configureLongestHueShading(page);
  const box = page.locator(TOOL_OPTIONS);

  // The mask is entirely unknown until the first shading stroke.
  expect(await shadeMaskInfo(page)).toEqual([]);
  // Shading a transparent pixel leaves it untouched and pushes no history.
  await clickLayerPoint(page, 48, 32);
  expect(await readPixel(page, 48, 32)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  // The whole 64x64 buffer is allocated and filled up front (512 bytes = 1 bit/px).
  expect(await shadeMaskInfo(page)).toEqual([{ width: 64, height: 64, bytes: 512 }]);

  // Changing the hue path discards the buffer completely (unknown again).
  await box.locator("#shadeHuePath").selectOption("shortest");
  expect(await shadeMaskInfo(page)).toEqual([]);
  // A touch on a transparent area refills the whole buffer even though the
  // pixel write path skips it.
  await clickLayerPoint(page, 48, 32);
  expect(await shadeMaskInfo(page)).toEqual([{ width: 64, height: 64, bytes: 512 }]);

  // Opaque pixel uses the fresh shortest direction: OKHSL red 29.2° -> yellow
  // 109.8° at 30% lands on ~53° orange instead of the old longest ~305° magenta.
  await clickLayerPoint(page, 8, 8);
  const shaded = await readPixel(page, 8, 8);
  expect(shaded).not.toBeNull();
  expect(shaded!.r).toBeGreaterThan(170);
  expect(shaded!.r).toBeLessThan(240);
  expect(shaded!.g).toBeGreaterThan(70);
  expect(shaded!.g).toBeLessThan(150);
  expect(shaded!.b).toBeLessThan(40);

  // Transparent no-op strokes pushed no history entries: one undo removes
  // only the opaque shading step.
  await page.keyboard.press("Control+z");
  expect(await readPixel(page, 8, 8)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
});
