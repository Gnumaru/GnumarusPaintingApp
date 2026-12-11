import { expect, test } from "@playwright/test";
import {
  loadBlankProject,
  paintCenter,
  paintedPixelCount,
  selectTool,
  setBrushColor,
} from "./e2e-helpers";

async function cellMenu(page: import("@playwright/test").Page): Promise<import("@playwright/test").Locator> {
  const matrix = page.locator('gnumarus-shell [data-testid="animation-matrix"]');
  const cell = matrix.locator('[data-testid="anim-cell"][data-matrix-layer="layer0"][data-matrix-frame="0"]');
  await cell.click({ button: "right" });
  return page.locator("gnumarus-shell .context-menu");
}

async function atlasId(page: import("@playwright/test").Page): Promise<string> {
  const id = await page.evaluate(() => {
    const root = window as unknown as {
      __gnumarus?: { engine?: { getCellAtlasId(l: string, f: number): string | null } };
    };
    return root.__gnumarus?.engine?.getCellAtlasId("layer0", 0) ?? null;
  });
  if (id === null) {
    throw new Error("no atlas");
  }
  return id;
}

async function tileCount(page: import("@playwright/test").Page, id: string): Promise<number> {
  return page.evaluate((atlasId: string) => {
    const root = window as unknown as {
      __gnumarus?: { engine?: { getAtlas(i: string): { tiles: Map<string, string> } | null } };
    };
    return root.__gnumarus?.engine?.getAtlas(atlasId)?.tiles.size ?? 0;
  }, id);
}

async function paintBase(page: import("@playwright/test").Page): Promise<{ id: string; count: number }> {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const menu = await cellMenu(page);
  await menu.getByRole("button", { name: "Convert to atlas" }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Texture atlas created");
  await setBrushColor(page, "#ff0000");
  await selectTool(page, "Brush");
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { shell?: { setBrushSize(s: number): void } } };
    root.__gnumarus?.shell?.setBrushSize(12);
  });
  await paintCenter(page);
  const id = await atlasId(page);
  const count = await paintedPixelCount(page);
  expect(count).toBeGreaterThan(0);
  expect(await tileCount(page, id)).toBeGreaterThan(0);
  return { id, count };
}

test("atlas shading paints and undoes without blocked toast @recent", async ({ page }) => {
  const { id, count } = await paintBase(page);
  await selectTool(page, "Shading");
  await paintCenter(page);
  expect(await tileCount(page, id)).toBeGreaterThan(0);
  expect(await paintedPixelCount(page)).toBeGreaterThan(0);
  await expect(page.locator("gnumarus-shell")).not.toContainText("cannot be painted");
  // Undo removes the shade stroke but keeps the red base.
  await page.keyboard.press("Control+z");
  expect(await paintedPixelCount(page)).toBe(count);
  await page.keyboard.press("Control+Shift+z");
  expect(await paintedPixelCount(page)).toBeGreaterThan(0);
});

test("atlas blur paints and undoes without blocked toast @recent", async ({ page }) => {
  const { id } = await paintBase(page);
  await selectTool(page, "Blur");
  await paintCenter(page);
  expect(await tileCount(page, id)).toBeGreaterThan(0);
  expect(await paintedPixelCount(page)).toBeGreaterThan(0);
  await expect(page.locator("gnumarus-shell")).not.toContainText("cannot be painted");
  await page.keyboard.press("Control+z");
  expect(await paintedPixelCount(page)).toBeGreaterThan(0);
});

test("atlas recolor paints and undoes without blocked toast @recent", async ({ page }) => {
  const { id, count } = await paintBase(page);
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { engine?: { setRecolorTolerance(v: number): void } } };
    root.__gnumarus?.engine?.setRecolorTolerance(100);
  });
  await setBrushColor(page, "#0000ff");
  await selectTool(page, "Recolor");
  await paintCenter(page);
  expect(await tileCount(page, id)).toBeGreaterThan(0);
  expect(await paintedPixelCount(page)).toBeGreaterThan(0);
  await expect(page.locator("gnumarus-shell")).not.toContainText("cannot be painted");
  await page.keyboard.press("Control+z");
  expect(await paintedPixelCount(page)).toBe(count);
});

test("atlas jumble paints and undoes without blocked toast @recent", async ({ page }) => {
  const { id } = await paintBase(page);
  await selectTool(page, "Jumble");
  await paintCenter(page);
  expect(await tileCount(page, id)).toBeGreaterThan(0);
  expect(await paintedPixelCount(page)).toBeGreaterThan(0);
  await expect(page.locator("gnumarus-shell")).not.toContainText("cannot be painted");
  await page.keyboard.press("Control+z");
  expect(await paintedPixelCount(page)).toBeGreaterThan(0);
});

test("atlas clone copies from an Alt+click source @recent", async ({ page }) => {
  const { id } = await paintBase(page);
  await selectTool(page, "Clone");
  const canvas = page.locator("gnumarus-shell canvas");
  const box = await canvas.boundingBox();
  if (box === null) {
    throw new Error("canvas has no bounding box");
  }
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  // Alt+click sets the clone source at the red base.
  await page.keyboard.down("Alt");
  await page.mouse.click(cx, cy);
  await page.keyboard.up("Alt");
  const before = await paintedPixelCount(page);
  // Start the stroke away from the source so source != anchor (otherwise
  // clone is the identity). Clone copies the red base to the new spot.
  const sx = cx + 30;
  await page.mouse.move(sx, cy);
  await page.mouse.down();
  await page.mouse.move(sx + 16, cy + 8, { steps: 6 });
  await page.mouse.up();
  expect(await tileCount(page, id)).toBeGreaterThan(0);
  expect(await paintedPixelCount(page)).toBeGreaterThan(0);
  await expect(page.locator("gnumarus-shell")).not.toContainText("cannot be painted");
  await page.keyboard.press("Control+z");
  expect(await paintedPixelCount(page)).toBe(before);
});

test("atlas brush with smudge paints without blocked toast @recent", async ({ page }) => {
  const { id, count } = await paintBase(page);
  await page.evaluate(() => {
    const root = window as unknown as {
      __gnumarus?: { engine?: { setSmudge(rate: number, wet: number): boolean } };
    };
    root.__gnumarus?.engine?.setSmudge(0.5, 0.5);
  });
  await selectTool(page, "Brush");
  await setBrushColor(page, "#0000ff");
  await paintCenter(page);
  expect(await tileCount(page, id)).toBeGreaterThan(0);
  expect(await paintedPixelCount(page)).toBeGreaterThan(0);
  await expect(page.locator("gnumarus-shell")).not.toContainText("cannot be painted");
  await page.keyboard.press("Control+z");
  expect(await paintedPixelCount(page)).toBe(count);
});
