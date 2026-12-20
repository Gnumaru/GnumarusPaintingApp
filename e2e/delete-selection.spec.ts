import { expect, test, type Page } from "@playwright/test";
import {
  canvasScreenPixel,
  dragRect,
  getFloatingSelection,
  layerScreenTarget,
  loadBlankProject,
  paintLayerRect,
  readFloatingPixel,
  readPixel,
  selectTool,
} from "./e2e-helpers";

async function dragSelectionBody(
  page: Page,
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
): Promise<void> {
  const from = await layerScreenTarget(page, fromX, fromY);
  const to = await layerScreenTarget(page, toX, toY);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 6 });
  await page.mouse.up();
}

test("Delete with a pending rectangular selection clears only the selected pixels @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await paintLayerRect(page, "#ff0000", 0, 0, 63, 63);
  expect(await readPixel(page, 5, 5)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await readPixel(page, 15, 15)).toEqual({ r: 255, g: 0, b: 0, a: 255 });

  await selectTool(page, "Rectangular selection");
  await dragRect(page, 10, 10, 20, 20);
  expect(await getFloatingSelection(page)).toEqual({ x: 10, y: 10, width: 11, height: 11, selected: 121 });
  const status = page.locator('gnumarus-shell [data-testid="status-selection-size"]');
  await expect(status).toHaveText("Selection: 11 x 11 px");

  await page.keyboard.press("Delete");
  // Only the masked region is cleared; the selection stays active/pending.
  expect(await readPixel(page, 15, 15)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  expect(await readPixel(page, 10, 10)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  expect(await readPixel(page, 20, 20)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  expect(await readPixel(page, 5, 5)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await readPixel(page, 25, 25)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await getFloatingSelection(page)).toEqual({ x: 10, y: 10, width: 11, height: 11, selected: 121 });
  await expect(status).toHaveText("Selection: 11 x 11 px");

  // Undo and redo the erase as one history step while the mask stays active.
  await page.keyboard.press("Control+z");
  expect(await readPixel(page, 15, 15)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await readPixel(page, 5, 5)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await getFloatingSelection(page)).toEqual({ x: 10, y: 10, width: 11, height: 11, selected: 121 });
  await page.keyboard.press("Control+y");
  expect(await readPixel(page, 15, 15)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  expect(await readPixel(page, 5, 5)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  // Clearing the selection leaves the erased pixels transparent.
  await page.keyboard.press("Escape");
  expect(await readPixel(page, 15, 15)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
});

test("Delete with a non-rectangular selection clears only masked pixels @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await paintLayerRect(page, "#ff0000", 0, 0, 63, 63);
  await selectTool(page, "Elliptical selection");
  await dragRect(page, 10, 10, 20, 20);
  await page.keyboard.press("Delete");
  // Ellipse center is cleared; the bounding-box corner outside the mask stays red.
  expect(await readPixel(page, 15, 15)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  expect(await readPixel(page, 10, 10)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await readPixel(page, 20, 20)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await readPixel(page, 2, 2)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await getFloatingSelection(page)).not.toBeNull();
});

test("Delete with a materialized floating selection clears only its buffer and reveals the layer below @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  // Blue background with a red block selected and moved over the blue area.
  await paintLayerRect(page, "#0000ff", 0, 0, 63, 63);
  await paintLayerRect(page, "#ff0000", 10, 10, 20, 20);
  await selectTool(page, "Rectangular selection");
  await dragRect(page, 10, 10, 20, 20);
  await selectTool(page, "Destructive selection transform");
  await dragSelectionBody(page, 15, 15, 35, 15);
  expect(await getFloatingSelection(page)).toEqual({ x: 30, y: 10, width: 11, height: 11, selected: 121 });
  expect(await readFloatingPixel(page, 5, 5)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await readPixel(page, 35, 15)).toEqual({ r: 0, g: 0, b: 255, a: 255 });
  const destination = await layerScreenTarget(page, 35, 15);
  await expect.poll(async () => canvasScreenPixel(page, destination.x, destination.y)).toEqual({
    r: 255,
    g: 0,
    b: 0,
    a: 255,
  });

  await page.keyboard.press("Delete");
  // Floating content is cleared; the untouched home pixels show through.
  expect(await readFloatingPixel(page, 5, 5)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  expect(await readPixel(page, 35, 15)).toEqual({ r: 0, g: 0, b: 255, a: 255 });
  await expect.poll(async () => canvasScreenPixel(page, destination.x, destination.y)).toEqual({
    r: 0,
    g: 0,
    b: 255,
    a: 255,
  });
  expect(await getFloatingSelection(page)).toEqual({ x: 30, y: 10, width: 11, height: 11, selected: 121 });

  // Undo restores the floating pixels; redo clears them again.
  await page.keyboard.press("Control+z");
  expect(await readFloatingPixel(page, 5, 5)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await getFloatingSelection(page)).toEqual({ x: 30, y: 10, width: 11, height: 11, selected: 121 });
  await expect.poll(async () => canvasScreenPixel(page, destination.x, destination.y)).toEqual({
    r: 255,
    g: 0,
    b: 0,
    a: 255,
  });
  await page.keyboard.press("Control+y");
  expect(await readFloatingPixel(page, 5, 5)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  await expect.poll(async () => canvasScreenPixel(page, destination.x, destination.y)).toEqual({
    r: 0,
    g: 0,
    b: 255,
    a: 255,
  });

  // Committing drops the cleared selection; the background remains intact.
  await page.keyboard.press("Enter");
  expect(await getFloatingSelection(page)).toBeNull();
  expect(await readPixel(page, 35, 15)).toEqual({ r: 0, g: 0, b: 255, a: 255 });
});

test("Delete without a selection still resets the whole current cell texture @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await paintLayerRect(page, "#ff0000", 10, 10, 20, 20);
  await page.keyboard.press("Delete");
  expect(await readPixel(page, 15, 15)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  expect(await readPixel(page, 5, 5)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  await page.keyboard.press("Control+z");
  expect(await readPixel(page, 15, 15)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
});

async function readAtlasPixel(
  page: Page,
  x: number,
  y: number,
): Promise<{ r: number; g: number; b: number; a: number } | null> {
  return page.evaluate(([px, py]: number[]) => {
    const root = window as unknown as {
      __gnumarus?: {
        engine?: {
          getCellAtlasId(layerId: string, frame: number): string | null;
          getAtlas(id: string): { tileSize: number; tiles: Map<string, string> } | null;
          textures: Map<string, { buffer: Uint8ClampedArray; width: number; height: number }>;
        };
      };
    };
    const engine = root.__gnumarus?.engine;
    if (engine === undefined) {
      return null;
    }
    const atlasId = engine.getCellAtlasId("layer0", 0);
    const atlas = atlasId === null ? null : engine.getAtlas(atlasId);
    if (atlas === null) {
      return null;
    }
    const tx = Math.floor((px as number) / atlas.tileSize);
    const ty = Math.floor((py as number) / atlas.tileSize);
    const textureId = atlas.tiles.get(`${tx},${ty}`);
    const tex = textureId === undefined ? undefined : engine.textures.get(textureId);
    if (tex === undefined) {
      return null;
    }
    const lx = (px as number) - tx * atlas.tileSize;
    const ly = (py as number) - ty * atlas.tileSize;
    const at = (ly * tex.width + lx) * 4;
    return {
      r: tex.buffer[at] ?? 0,
      g: tex.buffer[at + 1] ?? 0,
      b: tex.buffer[at + 2] ?? 0,
      a: tex.buffer[at + 3] ?? 0,
    };
  }, [x, y]);
}

test("Delete with a pending selection on an atlas clears only the masked tile pixels @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const matrix = page.locator('gnumarus-shell [data-testid="animation-matrix"]');
  await matrix
    .locator('[data-testid="anim-cell"][data-matrix-layer="layer0"][data-matrix-frame="0"]')
    .click({ button: "right" });
  await page.locator("gnumarus-shell .context-menu").getByRole("button", { name: "Convert to atlas" }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Texture atlas created");
  await page.locator('gnumarus-shell [aria-label="Brush options"] select#brushPreset').selectOption("Pixel Hard");
  await selectTool(page, "Brush");
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { shell?: { setBrushColor(hex: string): void; setBrushSize(size: number): void } } };
    root.__gnumarus?.shell?.setBrushColor("#ff0000");
    root.__gnumarus?.shell?.setBrushSize(1);
  });
  for (const [x, y] of [[20, 20], [32, 32], [40, 32]] as Array<[number, number]>) {
    const target = await layerScreenTarget(page, x, y);
    await page.mouse.click(target.x, target.y);
  }
  expect(await readAtlasPixel(page, 20, 20)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await readAtlasPixel(page, 32, 32)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await readAtlasPixel(page, 40, 32)).toEqual({ r: 255, g: 0, b: 0, a: 255 });

  await selectTool(page, "Rectangular selection");
  await dragRect(page, 30, 30, 34, 34);
  await page.keyboard.press("Delete");
  expect(await readAtlasPixel(page, 32, 32)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  expect(await readAtlasPixel(page, 20, 20)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await readAtlasPixel(page, 40, 32)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await getFloatingSelection(page)).toEqual({ x: 30, y: 30, width: 5, height: 5, selected: 25 });

  await page.keyboard.press("Control+z");
  expect(await readAtlasPixel(page, 32, 32)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await getFloatingSelection(page)).toEqual({ x: 30, y: 30, width: 5, height: 5, selected: 25 });
  await page.keyboard.press("Control+y");
  expect(await readAtlasPixel(page, 32, 32)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
});
