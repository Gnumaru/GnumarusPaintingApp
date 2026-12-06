import { expect, test } from "@playwright/test";
import { canvasScreenPixel, layerScreenTarget, loadBlankProject, paintLayerRect, readPixel, stubProjectDirectory } from "./e2e-helpers";

async function runAction(page: import("@playwright/test").Page, id: string): Promise<boolean> {
  return page.evaluate((actionId: string) => {
    const root = window as unknown as { __gnumarus?: { shell?: { runAction(actionId: string): boolean } } };
    return root.__gnumarus?.shell?.runAction(actionId) ?? false;
  }, id);
}

async function cellPanelId(page: import("@playwright/test").Page): Promise<string | null> {
  return page.evaluate(() => {
    const root = window as unknown as {
      __gnumarus?: {
        engine?: {
          getActiveLayerId(): string;
          getCurrentFrame(): number;
          getCellPanelId(layerId: string, frame: number): string | null;
        };
      };
    };
    const engine = root.__gnumarus?.engine;
    return engine === undefined ? null : engine.getCellPanelId(engine.getActiveLayerId(), engine.getCurrentFrame());
  });
}

async function panelHoleCount(page: import("@playwright/test").Page): Promise<number> {
  return page.evaluate(() => {
    const root = window as unknown as {
      __gnumarus?: {
        engine?: {
          getActiveLayerId(): string;
          getCurrentFrame(): number;
          getCellPanelId(layerId: string, frame: number): string | null;
          getPanelDocument(panelId: string): { holes: unknown[] } | null;
        };
      };
    };
    const engine = root.__gnumarus?.engine;
    if (engine === undefined) {
      return -1;
    }
    const panelId = engine.getCellPanelId(engine.getActiveLayerId(), engine.getCurrentFrame());
    if (panelId === null) {
      return -1;
    }
    return engine.getPanelDocument(panelId)?.holes.length ?? -1;
  });
}

async function compositedAt(page: import("@playwright/test").Page, lx: number, ly: number): Promise<{ r: number; g: number; b: number }> {
  const target = await layerScreenTarget(page, lx, ly);
  const pixel = await canvasScreenPixel(page, target.x, target.y);
  return { r: pixel.r, g: pixel.g, b: pixel.b };
}

async function dragLayer(page: import("@playwright/test").Page, x0: number, y0: number, x1: number, y1: number): Promise<void> {
  const start = await layerScreenTarget(page, x0, y0);
  const end = await layerScreenTarget(page, x1, y1);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(end.x, end.y);
  await page.mouse.up();
}

async function makeRedUnderPanel(page: import("@playwright/test").Page): Promise<void> {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await paintLayerRect(page, "#ff0000", 0, 0, 63, 63);
  expect(await runAction(page, "insert-layer-above")).toBe(true);
  expect(await runAction(page, "tool-panel")).toBe(true);
  await dragLayer(page, 16, 16, 48, 48);
}

test("rect hole reveals the layer below with two-step undo @recent", async ({ page }) => {
  await makeRedUnderPanel(page);
  expect(await cellPanelId(page)).not.toBeNull();
  // Hole shows the red layer below; outside stays paper white.
  expect(await compositedAt(page, 32, 32)).toEqual({ r: 255, g: 0, b: 0 });
  expect(await compositedAt(page, 8, 8)).toEqual({ r: 255, g: 255, b: 255 });
  // First undo removes the hole (solid panel); second removes the creation.
  await page.keyboard.press("Control+z");
  expect(await compositedAt(page, 32, 32)).toEqual({ r: 255, g: 255, b: 255 });
  await page.keyboard.press("Control+z");
  expect(await compositedAt(page, 32, 32)).toEqual({ r: 255, g: 0, b: 0 });
  expect(await cellPanelId(page)).toBeNull();
  await page.keyboard.press("Control+y");
  expect(await compositedAt(page, 32, 32)).toEqual({ r: 255, g: 255, b: 255 });
  await page.keyboard.press("Control+y");
  expect(await compositedAt(page, 32, 32)).toEqual({ r: 255, g: 0, b: 0 });
});

test("knife splits the selected hole with a gutter @recent", async ({ page }) => {
  await makeRedUnderPanel(page);
  expect(await panelHoleCount(page)).toBe(1);
  await page.locator('gnumarus-shell [data-testid="tool-options"]').locator("#panelSubMode").selectOption("knife");
  await dragLayer(page, 32, 8, 32, 56);
  expect(await panelHoleCount(page)).toBe(2);
  // Gutter gap shows the paper color; both halves still reveal red.
  expect(await compositedAt(page, 32, 32)).toEqual({ r: 255, g: 255, b: 255 });
  expect(await compositedAt(page, 20, 32)).toEqual({ r: 255, g: 0, b: 0 });
  expect(await compositedAt(page, 44, 32)).toEqual({ r: 255, g: 0, b: 0 });
  await page.keyboard.press("Control+z");
  expect(await panelHoleCount(page)).toBe(1);
  await page.keyboard.press("Control+y");
  expect(await panelHoleCount(page)).toBe(2);
});

async function panelHoles(page: import("@playwright/test").Page): Promise<Array<{ points: Array<{ x: number; y: number }> }> | null> {
  return page.evaluate(() => {
    const root = window as unknown as {
      __gnumarus?: {
        engine?: {
          getActiveLayerId(): string;
          getCurrentFrame(): number;
          getCellPanelId(layerId: string, frame: number): string | null;
          getPanelDocument(panelId: string): { holes: Array<{ points: Array<{ x: number; y: number }> }> } | null;
        };
      };
    };
    const engine = root.__gnumarus?.engine;
    if (engine === undefined) {
      return null;
    }
    const panelId = engine.getCellPanelId(engine.getActiveLayerId(), engine.getCurrentFrame());
    return panelId === null ? null : (engine.getPanelDocument(panelId)?.holes ?? null);
  });
}

test("diagonal knife keeps four vertices per piece with straight cut edges @recent", async ({ page }) => {
  await makeRedUnderPanel(page);
  const before = await panelHoles(page);
  expect(before?.length).toBe(1);
  expect(before?.[0]?.points.length).toBe(4);
  await page.locator('gnumarus-shell [data-testid="tool-options"]').locator("#panelSubMode").selectOption("knife");
  // Top edge at 1/4 width, bottom edge at 3/4: the user's example cut.
  await dragLayer(page, 24, 8, 40, 56);
  const holes = await panelHoles(page);
  expect(holes?.length).toBe(2);
  for (const hole of holes ?? []) {
    expect(hole.points.length).toBe(4);
  }
  // Every original corner survives byte-identical: no edge angle changed.
  const flat = (holes ?? []).flatMap((hole) => hole.points);
  for (const corner of before?.[0]?.points ?? []) {
    expect(flat.some((p) => p.x === corner.x && p.y === corner.y)).toBe(true);
  }
  // Every vertex of both pieces lies exactly on the original rectangle
  // boundary: the old inset pushed cut vertices off the border edges,
  // which tilted the top/bottom segments slightly up/down.
  const xs = (before?.[0]?.points ?? []).map((p) => p.x);
  const ys = (before?.[0]?.points ?? []).map((p) => p.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  for (const hole of holes ?? []) {
    for (const p of hole.points) {
      const onBorder =
        Math.abs(p.x - minX) < 1e-6 || Math.abs(p.x - maxX) < 1e-6 || Math.abs(p.y - minY) < 1e-6 || Math.abs(p.y - maxY) < 1e-6;
      expect(onBorder).toBe(true);
    }
  }
});

test("holding Alt temporarily selects holes @recent", async ({ page }) => {
  await makeRedUnderPanel(page);
  const options = page.locator('gnumarus-shell [data-testid="tool-options"]');
  // Click the canvas once so the select box loses focus (focused fields swallow Alt).
  const center = await layerScreenTarget(page, 0, 0);
  await page.mouse.click(center.x, center.y);
  await page.keyboard.down("Alt");
  await expect(options.locator("#panelSubMode")).toHaveValue("select");
  // Clicking a hole selects it while Alt is held.
  const inside = await layerScreenTarget(page, 32, 32);
  await page.mouse.click(inside.x, inside.y);
  await expect(options.getByRole("button", { name: "Delete hole" })).toBeEnabled();
  // Releasing Alt always lands on the knife.
  await page.keyboard.up("Alt");
  await expect(options.locator("#panelSubMode")).toHaveValue("knife");
  // From the knife, Alt selects and release stays on the knife.
  await page.mouse.click(center.x, center.y);
  await page.keyboard.down("Alt");
  await expect(options.locator("#panelSubMode")).toHaveValue("select");
  await page.keyboard.up("Alt");
  await expect(options.locator("#panelSubMode")).toHaveValue("knife");
});

test("shift snaps the knife to 15-degree steps @recent", async ({ page }) => {
  await makeRedUnderPanel(page);
  await page.locator('gnumarus-shell [data-testid="tool-options"]').locator("#panelSubMode").selectOption("knife");
  const readDrag = (): Promise<{ x0: number; y0: number; x1: number; y1: number } | null> =>
    page.evaluate(() => {
      const root = window as unknown as { __gnumarus?: { engine?: { getPanelDrag(): { mode: string; x0: number; y0: number; x1: number; y1: number } | null } } };
      return root.__gnumarus?.engine?.getPanelDrag() ?? null;
    });
  const start = await layerScreenTarget(page, 32, 8);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.keyboard.down("Shift");
  // ~7° from horizontal snaps to 0°: the end stays level with the start.
  const flat = await layerScreenTarget(page, 56, 11);
  await page.mouse.move(flat.x, flat.y);
  const snappedFlat = await readDrag();
  expect(snappedFlat).not.toBeNull();
  expect(snappedFlat?.y1 ?? -1).toBeCloseTo(snappedFlat?.y0 ?? -2, 6);
  // ~20° snaps to 15° at the same drag length.
  const tilted = await layerScreenTarget(page, 56, 16);
  await page.mouse.move(tilted.x, tilted.y);
  const snappedTilt = await readDrag();
  expect(snappedTilt).not.toBeNull();
  const dx = (snappedTilt?.x1 ?? 0) - (snappedTilt?.x0 ?? 0);
  const dy = (snappedTilt?.y1 ?? 0) - (snappedTilt?.y0 ?? 0);
  expect(Math.atan2(dy, dx) * (180 / Math.PI)).toBeCloseTo(15, 0);
  expect(Math.hypot(dx, dy)).toBeCloseTo(Math.hypot(24, 8), 0);
  await page.mouse.up();
  await page.keyboard.up("Shift");
});

test("textured cells refuse panels and panels rasterize @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await paintLayerRect(page, "#ff0000", 0, 0, 63, 63);
  expect(await runAction(page, "tool-panel")).toBe(true);
  await dragLayer(page, 16, 16, 48, 48);
  expect(await cellPanelId(page)).toBeNull();
  // Brush paint on a panel cell is blocked (no pixels, no history).
  expect(await runAction(page, "insert-layer-above")).toBe(true);
  expect(await runAction(page, "tool-panel")).toBe(true);
  await dragLayer(page, 16, 16, 48, 48);
  expect(await cellPanelId(page)).not.toBeNull();
  const depth = await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { engine?: { undoDepth(): number } } };
    return root.__gnumarus?.engine?.undoDepth() ?? -1;
  });
  expect(await runAction(page, "tool-brush")).toBe(true);
  const dot = await layerScreenTarget(page, 32, 32);
  await page.mouse.click(dot.x, dot.y);
  expect(await readPixel(page, 32, 32)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  expect(
    await page.evaluate(() => {
      const root = window as unknown as { __gnumarus?: { engine?: { undoDepth(): number } } };
      return root.__gnumarus?.engine?.undoDepth() ?? -1;
    }),
  ).toBe(depth);
  // Rasterize bakes paper + transparent hole into a texture.
  const baked = await page.evaluate(() => {
    const root = window as unknown as {
      __gnumarus?: { engine?: { getActiveLayerId(): string; getCurrentFrame(): number; rasterizePanelContent(l: string, f: number): boolean } };
    };
    const engine = root.__gnumarus?.engine;
    return engine === undefined ? false : engine.rasterizePanelContent(engine.getActiveLayerId(), engine.getCurrentFrame());
  });
  expect(baked).toBe(true);
  expect(await readPixel(page, 8, 8)).toEqual({ r: 255, g: 255, b: 255, a: 255 });
  expect(await readPixel(page, 32, 32)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
});

test("comic panels survive save and reopen @recent", async ({ page }) => {
  await makeRedUnderPanel(page);
  expect(await panelHoleCount(page)).toBe(1);
  const project = await stubProjectDirectory(page);
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Save Project", exact: true }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Saved to MockProject");
  const saved = await project.writtenProject();
  expect(saved).not.toBeNull();
  const meta = JSON.parse(saved as string) as { animation?: { panels?: unknown[] } };
  expect(meta.animation?.panels?.length).toBe(1);
  await loadBlankProject(page, 64);
  expect(await panelHoleCount(page)).toBe(-1);
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Open Project", exact: true }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Opened MockProject");
  expect(await panelHoleCount(page)).toBe(1);
  expect(await compositedAt(page, 32, 32)).toEqual({ r: 255, g: 0, b: 0 });
});

test("layer row reports the panel kind @recent", async ({ page }) => {
  await makeRedUnderPanel(page);
  const activeId = await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { engine?: { getActiveLayerId(): string } } };
    return root.__gnumarus?.engine?.getActiveLayerId() ?? "";
  });
  await expect(page.locator(`gnumarus-shell [data-layer-id="${activeId}"] .layer-resize`)).toContainText("panel");
});
