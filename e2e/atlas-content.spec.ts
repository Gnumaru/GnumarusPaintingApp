import { expect, test } from "@playwright/test";
import {
  getAxisOverlay,
  getCanvasBorder,
  loadBlankProject,
  paintCenter,
  paintedPixelCount,
  selectTool,
  setBrushColor,
  stubProjectDirectory,
} from "./e2e-helpers";

async function engineAtlasId(page: import("@playwright/test").Page, layerId: string, frame: number): Promise<string | null> {
  return page.evaluate(([layer, targetFrame]: [string, number]) => {
    const root = window as unknown as {
      __gnumarus?: { engine?: { getCellAtlasId(layerId: string, frame: number): string | null } };
    };
    return root.__gnumarus?.engine?.getCellAtlasId(layer, targetFrame) ?? null;
  }, [layerId, frame] as [string, number]);
}

async function engineAtlasTileCount(page: import("@playwright/test").Page, atlasId: string): Promise<number> {
  return page.evaluate((id: string) => {
    const root = window as unknown as {
      __gnumarus?: { engine?: { getAtlas(id: string): { tiles: Map<string, string> } | null } };
    };
    return root.__gnumarus?.engine?.getAtlas(id)?.tiles.size ?? 0;
  }, atlasId);
}

function eyeFor(page: import("@playwright/test").Page, layerId: string): import("@playwright/test").Locator {
  return page.locator(
    `gnumarus-shell [data-testid="matrix-layer-visibility"][data-visibility-for="${layerId}"]`,
  );
}

async function engineAtlasPlaneCount(page: import("@playwright/test").Page, layerId: string): Promise<number> {
  return page.evaluate((id: string) => {
    const root = window as unknown as {
      __gnumarus?: { engine?: { getAtlasTilePlaneCount(layerId: string): number } };
    };
    return root.__gnumarus?.engine?.getAtlasTilePlaneCount(id) ?? 0;
  }, layerId);
}

async function cellMenu(page: import("@playwright/test").Page): Promise<import("@playwright/test").Locator> {
  const matrix = page.locator('gnumarus-shell [data-testid="animation-matrix"]');
  const cell = matrix.locator('[data-testid="anim-cell"][data-matrix-layer="layer0"][data-matrix-frame="0"]');
  await cell.click({ button: "right" });
  return page.locator("gnumarus-shell .context-menu");
}

test("cell converts to an empty paintable atlas @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const menu = await cellMenu(page);
  await menu.getByRole("button", { name: "Convert to atlas" }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Texture atlas created");
  expect(await engineAtlasId(page, "layer0", 0)).not.toBeNull();
  // Layer row shows the atlas kind.
  await expect(page.locator('gnumarus-shell [data-layer-id="layer0"]')).toContainText("atlas");
});

test("atlas cell paints with brush but refuses transform tools @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const menu = await cellMenu(page);
  await menu.getByRole("button", { name: "Convert to atlas" }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Texture atlas created");
  await setBrushColor(page, "#ff0000");
  await selectTool(page, "Brush");
  await paintCenter(page);
  expect(await paintedPixelCount(page)).toBeGreaterThan(0);
  // Undo the atlas stroke and confirm the pixels clear.
  await page.keyboard.press("Control+z");
  expect(await paintedPixelCount(page)).toBe(0);
  await page.keyboard.press("Control+Shift+z");
  expect(await paintedPixelCount(page)).toBeGreaterThan(0);
  // Non-destructive transform gestures are refused too.
  await page.keyboard.press("t");
  const canvas = page.locator("gnumarus-shell canvas");
  const box = await canvas.boundingBox();
  if (box === null) {
    throw new Error("canvas has no bounding box");
  }
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 24, box.y + box.height / 2, { steps: 4 });
  await page.mouse.up();
  const transform = await page.evaluate(() => {
    const root = window as unknown as {
      __gnumarus?: { engine?: { getLayers(): Array<{ id: string; transform: { x: number; y: number } }> } };
    };
    return root.__gnumarus?.engine?.getLayers() ?? [];
  });
  expect(transform[0]?.transform.x ?? 999).toBe(0);
  expect(transform[0]?.transform.y ?? 999).toBe(0);
});

test("convert refuses occupied cells and atlas survives save/reopen @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await setBrushColor(page, "#ff0000");
  await selectTool(page, "Brush");
  await paintCenter(page);
  expect(await paintedPixelCount(page)).toBeGreaterThan(0);
  const menu = await cellMenu(page);
  await menu.getByRole("button", { name: "Convert to atlas" }).click();
  expect(await engineAtlasId(page, "layer0", 0)).toBeNull();
  await expect(page.locator("gnumarus-shell")).toContainText("The current cell already has content");
  // Erase the stroke via undo, then convert for real and round-trip save.
  await page.keyboard.press("Control+z");
  const menu2 = await cellMenu(page);
  await menu2.getByRole("button", { name: "Convert to atlas" }).click();
  expect(await engineAtlasId(page, "layer0", 0)).not.toBeNull();
  const project = await stubProjectDirectory(page);
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Save Project", exact: true }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Saved to MockProject");
  const saved = await project.writtenProject();
  expect(saved).toContain('"atlases"');
  await loadBlankProject(page, 64);
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Open Project" }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Opened MockProject");
  expect(await engineAtlasId(page, "layer0", 0)).not.toBeNull();
});

test("atlas stroke across a tile boundary creates two tiles @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 1024, 64);
  const menu = await cellMenu(page);
  await menu.getByRole("button", { name: "Convert to atlas" }).click();
  const atlasId = await engineAtlasId(page, "layer0", 0);
  if (atlasId === null) {
    throw new Error("atlas was not created");
  }
  expect(await engineAtlasTileCount(page, atlasId)).toBe(0);
  await setBrushColor(page, "#00ff00");
  await selectTool(page, "Brush");
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { shell?: { setBrushSize(size: number): void } } };
    root.__gnumarus?.shell?.setBrushSize(20);
  });
  const { layerScreenTarget } = await import("./e2e-helpers");
  const start = await layerScreenTarget(page, 500, 32);
  const end = await layerScreenTarget(page, 524, 32);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(end.x, end.y, { steps: 8 });
  await page.mouse.up();
  expect(await paintedPixelCount(page)).toBeGreaterThan(0);
  expect(await engineAtlasTileCount(page, atlasId)).toBe(2);
  await page.keyboard.press("Control+z");
  expect(await paintedPixelCount(page)).toBe(0);
  expect(await engineAtlasTileCount(page, atlasId)).toBe(0);
  await page.keyboard.press("Control+Shift+z");
  expect(await paintedPixelCount(page)).toBeGreaterThan(0);
  expect(await engineAtlasTileCount(page, atlasId)).toBe(2);
});

test("atlas eraser clears and non-brush tools toast @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const menu = await cellMenu(page);
  await menu.getByRole("button", { name: "Convert to atlas" }).click();
  await setBrushColor(page, "#ff0000");
  await selectTool(page, "Brush");
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { shell?: { setBrushSize(size: number): void } } };
    root.__gnumarus?.shell?.setBrushSize(12);
  });
  const { paintCenter: paintAtCenter } = await import("./e2e-helpers");
  await paintAtCenter(page);
  const painted = await paintedPixelCount(page);
  expect(painted).toBeGreaterThan(0);
  await page.locator("gnumarus-shell select#blendMode").selectOption("eraser");
  await paintAtCenter(page);
  expect(await paintedPixelCount(page)).toBeLessThan(painted);
  await page.locator("gnumarus-shell select#blendMode").selectOption("normal");
  await selectTool(page, "Bucket fill");
  await paintAtCenter(page);
  await expect(page.locator("gnumarus-shell")).toContainText("Atlas");
  expect(await paintedPixelCount(page)).toBeLessThan(painted);
});

test("painted atlas survives save/reopen @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const menu = await cellMenu(page);
  await menu.getByRole("button", { name: "Convert to atlas" }).click();
  await setBrushColor(page, "#0000ff");
  await selectTool(page, "Brush");
  const { paintCenter: paintAtCenter2 } = await import("./e2e-helpers");
  await paintAtCenter2(page);
  const painted = await paintedPixelCount(page);
  expect(painted).toBeGreaterThan(0);
  await stubProjectDirectory(page);
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Save Project", exact: true }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Saved to MockProject");
  await loadBlankProject(page, 64);
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Open Project" }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Opened MockProject");
  expect(await engineAtlasId(page, "layer0", 0)).not.toBeNull();
  expect(await paintedPixelCount(page)).toBe(painted);
});

test("atlas tiles outside the project bounds still render @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const menu = await cellMenu(page);
  await menu.getByRole("button", { name: "Convert to atlas" }).click();
  const atlasId = await engineAtlasId(page, "layer0", 0);
  if (atlasId === null) {
    throw new Error("atlas was not created");
  }
  await setBrushColor(page, "#ff00ff");
  await selectTool(page, "Brush");
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { shell?: { setBrushSize(size: number): void } } };
    root.__gnumarus?.shell?.setBrushSize(24);
  });
  const canvas = page.locator("gnumarus-shell canvas");
  const box = await canvas.boundingBox();
  if (box === null) {
    throw new Error("canvas has no bounding box");
  }
  await selectTool(page, "Pan");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 300, box.y + box.height / 2, { steps: 8 });
  await page.mouse.up();
  await selectTool(page, "Brush");
  const { paintCenter } = await import("./e2e-helpers");
  await paintCenter(page);
  const outside = await page.evaluate(([id]: [string]) => {
    const root = window as unknown as {
      __gnumarus?: {
        engine?: {
          getAtlas(id: string): { tiles: Map<string, string> } | null;
          atlasContentBox(atlasId: string): { x0: number; y0: number; x1: number; y1: number } | null;
          getAtlasTilePlaneCount(layerId: string): number;
        };
      };
    };
    const engine = root.__gnumarus?.engine;
    if (engine === undefined) {
      return null;
    }
    const atlas = engine.getAtlas(id);
    const tileBox = engine.atlasContentBox(id);
    return {
      tileCount: atlas?.tiles.size ?? 0,
      tileKeys: atlas === null ? [] : [...atlas.tiles.keys()],
      box: tileBox,
      planes: engine.getAtlasTilePlaneCount("layer0"),
    };
  }, [atlasId] as [string]);
  if (outside === null) {
    throw new Error("engine missing");
  }
  expect(outside.tileCount).toBeGreaterThan(0);
  expect(outside.planes).toBe(outside.tileCount);
  const straddlesOutside =
    outside.box !== null && (outside.box.x0 < 0 || outside.box.y0 < 0 || outside.box.x1 > 64 || outside.box.y1 > 64);
  const hasOutsideTile = outside.tileKeys.some((key) => {
    const [tx, ty] = key.split(",").map((part) => Number.parseInt(part, 10));
    if (!Number.isInteger(tx) || !Number.isInteger(ty)) {
      return false;
    }
    return (tx as number) !== 0 || (ty as number) !== 0;
  });
  expect(straddlesOutside || hasOutsideTile).toBe(true);
});

test("atlas hides immediately when the layer eye closes @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const menu = await cellMenu(page);
  await menu.getByRole("button", { name: "Convert to atlas" }).click();
  await setBrushColor(page, "#ff0000");
  await selectTool(page, "Brush");
  await paintCenter(page);
  expect(await paintedPixelCount(page)).toBeGreaterThan(0);
  expect(await engineAtlasPlaneCount(page, "layer0")).toBeGreaterThan(0);
  await eyeFor(page, "layer0").click();
  expect(await engineAtlasPlaneCount(page, "layer0")).toBe(0);
  await eyeFor(page, "layer0").click();
  expect(await engineAtlasPlaneCount(page, "layer0")).toBeGreaterThan(0);
});

async function engineAtlasBackground(page: import("@playwright/test").Page): Promise<{
  activeIsAtlas: boolean;
  mainVisible: boolean;
  tiles: number;
  visibleTiles: number;
} | null> {
  return page.evaluate(() => {
    const root = window as unknown as {
      __gnumarus?: { engine?: { getAtlasBackgroundState(): { activeIsAtlas: boolean; mainVisible: boolean; tiles: number; visibleTiles: number } } };
    };
    return root.__gnumarus?.engine?.getAtlasBackgroundState() ?? null;
  });
}

test("atlas background follows painted tiles only @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const menu = await cellMenu(page);
  await menu.getByRole("button", { name: "Convert to atlas" }).click();
  await setBrushColor(page, "#ff0000");
  await selectTool(page, "Brush");
  await paintCenter(page);
  let bg = await engineAtlasBackground(page);
  if (bg === null) {
    throw new Error("background state missing");
  }
  expect(bg.activeIsAtlas).toBe(true);
  expect(bg.mainVisible).toBe(false);
  expect(bg.tiles).toBeGreaterThan(0);
  expect(bg.visibleTiles).toBe(bg.tiles);
  await page.getByRole("button", { name: "Add layer" }).click();
  bg = await engineAtlasBackground(page);
  if (bg === null) {
    throw new Error("background state missing");
  }
  expect(bg.activeIsAtlas).toBe(false);
  expect(bg.mainVisible).toBe(true);
  expect(bg.visibleTiles).toBe(0);
  const matrix = page.locator('gnumarus-shell [data-testid="animation-matrix"]');
  await matrix.locator('[data-testid="anim-cell"][data-matrix-layer="layer0"][data-matrix-frame="0"]').click();
  bg = await engineAtlasBackground(page);
  if (bg === null) {
    throw new Error("background state missing");
  }
  expect(bg.activeIsAtlas).toBe(true);
  expect(bg.mainVisible).toBe(false);
  expect(bg.visibleTiles).toBe(bg.tiles);
});

test("atlas hides the texture direction borders but keeps the canvas border @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await setBrushColor(page, "#ff0000");
  await selectTool(page, "Brush");
  await paintCenter(page);
  expect((await getAxisOverlay(page)).visible).toBe(true);
  expect((await getCanvasBorder(page)).visible).toBe(true);
  await page.keyboard.press("Control+z");
  const menu = await cellMenu(page);
  await menu.getByRole("button", { name: "Convert to atlas" }).click();
  expect((await getAxisOverlay(page)).visible).toBe(false);
  expect((await getCanvasBorder(page)).visible).toBe(true);
  await paintCenter(page);
  expect((await getAxisOverlay(page)).visible).toBe(false);
  expect((await getCanvasBorder(page)).visible).toBe(true);
});
