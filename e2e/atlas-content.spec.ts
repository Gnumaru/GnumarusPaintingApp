import { expect, test } from "@playwright/test";
import {
  canvasScreenPixel,
  getAxisOverlay,
  getCanvasBorder,
  layerScreenTarget,
  loadBlankProject,
  paintCenter,
  paintedPixelCount,
  readPixel,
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
  // Brush size memory is separate for eraser; match the painted size before clearing.
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { shell?: { setBrushSize(size: number): void } } };
    root.__gnumarus?.shell?.setBrushSize(12);
  });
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

test("atlas strokes painted on tiles outside the project bounds render @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const menu = await cellMenu(page);
  await menu.getByRole("button", { name: "Convert to atlas" }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Texture atlas created");
  const atlasId = await engineAtlasId(page, "layer0", 0);
  if (atlasId === null) {
    throw new Error("atlas was not created");
  }
  await setBrushColor(page, "#ff0000");
  await selectTool(page, "Brush");
  await page.evaluate(() => {
    const root = window as unknown as {
      __gnumarus?: { shell?: { setBrushSize(size: number): void }; engine?: { setZoom(z: number): void } };
    };
    root.__gnumarus?.shell?.setBrushSize(20);
    root.__gnumarus?.engine?.setZoom(0.5);
  });
  const start = await layerScreenTarget(page, 32, 32);
  const end = await layerScreenTarget(page, 600, 32);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(end.x, end.y, { steps: 20 });
  await page.mouse.up();
  expect(await engineAtlasTileCount(page, atlasId)).toBe(2);
  const tileKeys = await page.evaluate(([id]: [string]) => {
    const root = window as unknown as {
      __gnumarus?: { engine?: { getAtlas(atlasId: string): { tiles: Map<string, string> } | null } };
    };
    const atlas = root.__gnumarus?.engine?.getAtlas(id) ?? null;
    return atlas === null ? [] : [...atlas.tiles.keys()];
  }, [atlasId] as [string]);
  expect(tileKeys).toContain("1,0");
  // Tile 1,0 is entirely outside the 64x64 project; its GPU texture must
  // follow the painted pixels, not stay frozen at the creation snapshot.
  await expect.poll(async () => canvasScreenPixel(page, end.x, end.y)).toEqual({
    r: 255,
    g: 0,
    b: 0,
    a: 255,
  });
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

test("atlas rect cut moves across tiles and merges @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 1024, 64);
  const menu = await cellMenu(page);
  await menu.getByRole("button", { name: "Convert to atlas" }).click();
  await setBrushColor(page, "#ff0000");
  await selectTool(page, "Brush");
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { shell?: { setBrushSize(size: number): void } } };
    root.__gnumarus?.shell?.setBrushSize(20);
  });
  const { layerScreenTarget, dragRect, getFloatingSelection, canvasScreenPixel } = await import("./e2e-helpers");
  const paintFrom = await layerScreenTarget(page, 490, 32);
  const paintTo = await layerScreenTarget(page, 534, 32);
  await page.mouse.move(paintFrom.x, paintFrom.y);
  await page.mouse.down();
  await page.mouse.move(paintTo.x, paintTo.y, { steps: 8 });
  await page.mouse.up();
  expect(await paintedPixelCount(page)).toBeGreaterThan(0);
  await selectTool(page, "Rectangular selection");
  await dragRect(page, 495, 20, 515, 44);
  const floating = await getFloatingSelection(page);
  expect(floating).not.toBeNull();
  expect(floating?.selected ?? 0).toBeGreaterThan(0);
  await selectTool(page, "Destructive selection transform");
  const from = await layerScreenTarget(page, 505, 32);
  const to = await layerScreenTarget(page, 605, 32);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 8 });
  expect(await canvasScreenPixel(page, to.x, to.y)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  await page.mouse.up();
  await page.keyboard.press("Enter");
  expect(await getFloatingSelection(page)).toBeNull();
  expect(await readPixel(page, 605, 32)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  const afterMove = await paintedPixelCount(page);
  await page.keyboard.press("Control+z");
  expect(await readPixel(page, 605, 32)).not.toEqual({ r: 255, g: 0, b: 0, a: 255 });
  await page.keyboard.press("Control+Shift+z");
  expect(await readPixel(page, 605, 32)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await paintedPixelCount(page)).toBe(afterMove);
});

test("atlas boolean union combines two rects @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const menu = await cellMenu(page);
  await menu.getByRole("button", { name: "Convert to atlas" }).click();
  await setBrushColor(page, "#ff0000");
  await selectTool(page, "Brush");
  const { layerScreenTarget, dragRect: drag, getFloatingSelection: getFloating } = await import("./e2e-helpers");
  const a0 = await layerScreenTarget(page, 10, 10);
  const a1 = await layerScreenTarget(page, 20, 20);
  await page.mouse.move(a0.x, a0.y);
  await page.mouse.down();
  await page.mouse.move(a1.x, a1.y, { steps: 8 });
  await page.mouse.up();
  await selectTool(page, "Rectangular selection");
  await drag(page, 10, 10, 12, 12);
  expect(await getFloating(page)).toEqual({ x: 10, y: 10, width: 3, height: 3, selected: 9 });
  await page.keyboard.down("Shift");
  await drag(page, 20, 20, 22, 22);
  await page.keyboard.up("Shift");
  const union = await getFloating(page);
  expect(union).not.toBeNull();
  expect(union?.width).toBe(13);
  expect(union?.height).toBe(13);
  expect(union?.selected ?? 0).toBeGreaterThan(9);
  await page.keyboard.press("Enter");
  expect(await getFloating(page)).toBeNull();
});

test("atlas brush paints only inside the floating selection @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const menu = await cellMenu(page);
  await menu.getByRole("button", { name: "Convert to atlas" }).click();
  await selectTool(page, "Rectangular selection");
  const { dragRect: drag, layerScreenTarget: target } = await import("./e2e-helpers");
  await drag(page, 30, 30, 34, 34);
  await page.keyboard.press("b");
  await setBrushColor(page, "#0000ff");
  const outside = await target(page, 10, 10);
  await page.mouse.click(outside.x, outside.y);
  expect(await readPixel(page, 10, 10)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  const inside = await target(page, 32, 32);
  await page.mouse.click(inside.x, inside.y);
  expect(await readPixel(page, 32, 32)).toEqual({ r: 0, g: 0, b: 255, a: 255 });
  await page.keyboard.press("Control+z");
  expect(await readPixel(page, 32, 32)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
});

test("atlas ellipse cut creates a floating selection @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const menu = await cellMenu(page);
  await menu.getByRole("button", { name: "Convert to atlas" }).click();
  await setBrushColor(page, "#ff0000");
  await selectTool(page, "Brush");
  await paintCenter(page);
  expect(await paintedPixelCount(page)).toBeGreaterThan(0);
  await selectTool(page, "Elliptical selection");
  const { dragRect: drag, getFloatingSelection: getFloating } = await import("./e2e-helpers");
  await drag(page, 20, 20, 44, 44);
  const floating = await getFloating(page);
  expect(floating).not.toBeNull();
  expect(floating?.selected ?? 0).toBeGreaterThan(0);
  await page.keyboard.press("Enter");
  expect(await getFloating(page)).toBeNull();
});

test("atlas copy and paste round-trips the cutout @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const menu = await cellMenu(page);
  await menu.getByRole("button", { name: "Convert to atlas" }).click();
  await setBrushColor(page, "#ff0000");
  await selectTool(page, "Brush");
  await paintCenter(page);
  expect(await paintedPixelCount(page)).toBeGreaterThan(0);
  await selectTool(page, "Rectangular selection");
  const { dragRect: drag, getFloatingSelection: getFloating } = await import("./e2e-helpers");
  await drag(page, 20, 20, 40, 40);
  expect(await getFloating(page)).not.toBeNull();
  await page.keyboard.press("Control+c");
  await page.keyboard.press("Escape");
  expect(await getFloating(page)).toBeNull();
  await page.keyboard.press("Control+v");
  const pasted = await getFloating(page);
  expect(pasted).not.toBeNull();
  expect(pasted?.width).toBe(21);
  expect(pasted?.height).toBe(21);
  await page.keyboard.press("Enter");
  expect(await getFloating(page)).toBeNull();
  expect(await paintedPixelCount(page)).toBeGreaterThan(0);
});

test("atlas polygonal lasso cut creates a floating selection @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const menu = await cellMenu(page);
  await menu.getByRole("button", { name: "Convert to atlas" }).click();
  await setBrushColor(page, "#ff0000");
  await selectTool(page, "Brush");
  await paintCenter(page);
  expect(await paintedPixelCount(page)).toBeGreaterThan(0);
  await page.keyboard.press("p");
  const { layerScreenTarget, getFloatingSelection: getFloating } = await import("./e2e-helpers");
  for (const [x, y] of [[20, 20], [40, 20], [30, 40]] as Array<[number, number]>) {
    const target = await layerScreenTarget(page, x, y);
    await page.mouse.click(target.x, target.y);
  }
  await page.keyboard.press("Enter");
  const floating = await getFloating(page);
  expect(floating).not.toBeNull();
  expect(floating?.selected ?? 0).toBeGreaterThan(0);
  await page.keyboard.press("Enter");
  expect(await getFloating(page)).toBeNull();
});

test("atlas color selection cuts similar pixels @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const menu = await cellMenu(page);
  await menu.getByRole("button", { name: "Convert to atlas" }).click();
  await setBrushColor(page, "#ff0000");
  await selectTool(page, "Brush");
  await paintCenter(page);
  expect(await paintedPixelCount(page)).toBeGreaterThan(0);
  await selectTool(page, "Color selection");
  const { layerScreenTarget, getFloatingSelection: getFloating } = await import("./e2e-helpers");
  const seed = await layerScreenTarget(page, 32, 32);
  await page.mouse.click(seed.x, seed.y);
  const floating = await getFloating(page);
  expect(floating).not.toBeNull();
  expect(floating?.selected ?? 0).toBeGreaterThan(0);
  await page.keyboard.press("Enter");
  expect(await getFloating(page)).toBeNull();
});

test("atlas freehand lasso cut creates a floating selection @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const menu = await cellMenu(page);
  await menu.getByRole("button", { name: "Convert to atlas" }).click();
  await setBrushColor(page, "#ff0000");
  await selectTool(page, "Brush");
  await paintCenter(page);
  await selectTool(page, "Freehand lasso");
  const { layerScreenTarget, getFloatingSelection: getFloating } = await import("./e2e-helpers");
  const p0 = await layerScreenTarget(page, 20, 20);
  const p1 = await layerScreenTarget(page, 40, 20);
  const p2 = await layerScreenTarget(page, 30, 40);
  await page.mouse.move(p0.x, p0.y);
  await page.mouse.down();
  await page.mouse.move(p1.x, p1.y, { steps: 5 });
  await page.mouse.move(p2.x, p2.y, { steps: 5 });
  await page.mouse.up();
  const floating = await getFloating(page);
  expect(floating).not.toBeNull();
  expect(floating?.selected ?? 0).toBeGreaterThan(0);
  await page.keyboard.press("Enter");
  expect(await getFloating(page)).toBeNull();
});

test("atlas boolean subtract shrinks the pending selection @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const menu = await cellMenu(page);
  await menu.getByRole("button", { name: "Convert to atlas" }).click();
  await setBrushColor(page, "#ff0000");
  await selectTool(page, "Brush");
  await paintCenter(page);
  await selectTool(page, "Rectangular selection");
  const { dragRect: drag, getFloatingSelection: getFloating } = await import("./e2e-helpers");
  await drag(page, 10, 10, 30, 30);
  const before = await getFloating(page);
  expect(before).not.toBeNull();
  const beforeSelected = before?.selected ?? 0;
  expect(beforeSelected).toBeGreaterThan(0);
  await page.keyboard.down("Alt");
  await page.keyboard.down("Shift");
  await drag(page, 10, 10, 15, 15);
  await page.keyboard.up("Shift");
  await page.keyboard.up("Alt");
  const after = await getFloating(page);
  expect(after).not.toBeNull();
  expect(after?.selected ?? 0).toBeLessThan(beforeSelected);
  await page.keyboard.press("Enter");
  expect(await getFloating(page)).toBeNull();
});

test("atlas destransform cuts the whole content when nothing is selected @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const menu = await cellMenu(page);
  await menu.getByRole("button", { name: "Convert to atlas" }).click();
  await setBrushColor(page, "#ff0000");
  await selectTool(page, "Brush");
  await paintCenter(page);
  expect(await paintedPixelCount(page)).toBeGreaterThan(0);
  await selectTool(page, "Destructive selection transform");
  const { layerScreenTarget, getFloatingSelection: getFloating, canvasScreenPixel } = await import("./e2e-helpers");
  const from = await layerScreenTarget(page, 32, 32);
  const to = await layerScreenTarget(page, 50, 32);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 5 });
  expect(await canvasScreenPixel(page, to.x, to.y)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  await page.mouse.up();
  await page.keyboard.press("Enter");
  expect(await getFloating(page)).toBeNull();
  expect(await paintedPixelCount(page)).toBeGreaterThan(0);
});

test("atlas external paste centers on the project @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const menu = await cellMenu(page);
  await menu.getByRole("button", { name: "Convert to atlas" }).click();
  const pasted = await page.evaluate(() => {
    const root = window as unknown as {
      __gnumarus?: {
        engine?: {
          pasteExternalImage(buffer: Uint8ClampedArray, width: number, height: number): boolean;
          getFloatingRect(): { x: number; y: number; width: number; height: number } | null;
        };
      };
    };
    const buffer = new Uint8ClampedArray(8 * 8 * 4).fill(255);
    const ok = root.__gnumarus?.engine?.pasteExternalImage(buffer, 8, 8) ?? false;
    return { ok, rect: root.__gnumarus?.engine?.getFloatingRect() ?? null };
  });
  expect(pasted.ok).toBe(true);
  expect(pasted.rect).toEqual({ x: 28, y: 28, width: 8, height: 8 });
  await page.keyboard.press("Enter");
  const { getFloatingSelection: getFloating } = await import("./e2e-helpers");
  expect(await getFloating(page)).toBeNull();
  expect(await readPixel(page, 32, 32)).toEqual({ r: 255, g: 255, b: 255, a: 255 });
});
