import { expect, test } from "@playwright/test";
import { getLayerTransform, getSelectionHandle, loadBlankProject, stubProjectDirectory } from "./e2e-helpers";

async function undo(page: import("@playwright/test").Page): Promise<void> {
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { shell?: { runAction(id: string): boolean } } };
    root.__gnumarus?.shell?.runAction("undo");
  });
}

async function redo(page: import("@playwright/test").Page): Promise<void> {
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { shell?: { runAction(id: string): boolean } } };
    root.__gnumarus?.shell?.runAction("redo");
  });
}

async function setTransform(
  page: import("@playwright/test").Page,
  transform: Record<string, number | boolean>,
): Promise<void> {
  await page.evaluate((t) => {
    const root = window as unknown as { __gnumarus?: { engine?: { setLayerTransform(id: string, transform: unknown): boolean } } };
    root.__gnumarus?.engine?.setLayerTransform("layer0", t);
  }, transform);
}

test("non-destructive 2D transform undo/redo @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const initial = await getLayerTransform(page);
  expect(initial.x).toBeCloseTo(0, 6);
  await setTransform(page, { x: 7 });
  expect((await getLayerTransform(page)).x).toBeCloseTo(7, 6);
  await undo(page);
  expect((await getLayerTransform(page)).x).toBeCloseTo(initial.x, 6);
  await redo(page);
  expect((await getLayerTransform(page)).x).toBeCloseTo(7, 6);
  await page.getByRole("button", { name: "View", exact: true }).click();
  await page.getByRole("button", { name: "Undo history", exact: true }).click();
  await expect(page.locator('gnumarus-shell [data-testid="history-window"]')).toContainText("Transform cell (L1: move)");
});

test("non-destructive 3D tilt undo/redo @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await setTransform(page, { rotationX: 0.4, rotationY: -0.2 });
  const tilted = await getLayerTransform(page);
  expect(tilted.rotationX).toBeCloseTo(0.4, 6);
  expect(tilted.rotationY).toBeCloseTo(-0.2, 6);
  await undo(page);
  const undone = await getLayerTransform(page);
  expect(undone.rotationX).toBeCloseTo(0, 6);
  expect(undone.rotationY).toBeCloseTo(0, 6);
  await redo(page);
  const redone = await getLayerTransform(page);
  expect(redone.rotationX).toBeCloseTo(0.4, 6);
  expect(redone.rotationY).toBeCloseTo(-0.2, 6);
});

test("separate transform calls stay separate undo steps @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await setTransform(page, { x: 1 });
  await setTransform(page, { x: 2 });
  await setTransform(page, { x: 3 });
  expect((await getLayerTransform(page)).x).toBeCloseTo(3, 6);
  const depth = await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { engine?: { undoDepth(): number } } };
    return root.__gnumarus?.engine?.undoDepth() ?? -1;
  });
  expect(depth).toBe(3);
  await undo(page);
  expect((await getLayerTransform(page)).x).toBeCloseTo(2, 6);
  await undo(page);
  await undo(page);
  expect((await getLayerTransform(page)).x).toBeCloseTo(0, 6);
});

test("one transform-tool drag is one undo step @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const depthBefore = await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { engine?: { undoDepth(): number } } };
    return root.__gnumarus?.engine?.undoDepth() ?? -1;
  });
  await page.keyboard.press("t");
  const canvas = page.locator("gnumarus-shell canvas");
  const box = await canvas.boundingBox();
  if (box === null) {
    throw new Error("canvas has no bounding box");
  }
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 40, box.y + box.height / 2, { steps: 4 });
  await page.mouse.up();
  expect((await getLayerTransform(page)).x).not.toBeCloseTo(0, 6);
  const depthAfter = await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { engine?: { undoDepth(): number } } };
    return root.__gnumarus?.engine?.undoDepth() ?? -1;
  });
  expect(depthAfter - depthBefore).toBe(1);
  await undo(page);
  expect((await getLayerTransform(page)).x).toBeCloseTo(0, 6);
});

test("reset transform is undoable and history panel labels it @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await setTransform(page, { x: 5, rotation: 0.5 });
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { engine?: { resetLayerTransform(id: string): boolean } } };
    root.__gnumarus?.engine?.resetLayerTransform("layer0");
  });
  const reset = await getLayerTransform(page);
  expect(reset.x).toBeCloseTo(0, 6);
  expect(reset.rotation).toBeCloseTo(0, 6);
  await undo(page);
  const undone = await getLayerTransform(page);
  expect(undone.x).toBeCloseTo(5, 6);
  expect(undone.rotation).toBeCloseTo(0.5, 6);
  await page.getByRole("button", { name: "View", exact: true }).click();
  await page.getByRole("button", { name: "Undo history", exact: true }).click();
  const window = page.locator('gnumarus-shell [data-testid="history-window"]');
  await expect(window).toBeVisible();
  await expect(window).toContainText("Transform cell (L1: move, rotation)");
});

test("cell transform survives save and reopen @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await page.evaluate(() => {
    const root = window as unknown as {
      __gnumarus?: {
        shell?: {
          setSaveHistoryWithProject(enabled: boolean): void;
          setMaxHistorySteps(steps: number): void;
          setMaxHistoryTextureMB(mb: number): void;
        };
      };
    };
    root.__gnumarus?.shell?.setSaveHistoryWithProject(true);
    root.__gnumarus?.shell?.setMaxHistorySteps(200);
    root.__gnumarus?.shell?.setMaxHistoryTextureMB(10);
  });
  await setTransform(page, { x: 6 });
  const project = await stubProjectDirectory(page);
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Save Project", exact: true }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Saved to MockProject");
  const saved = await project.writtenProject();
  expect(saved).not.toBeNull();
  const meta = JSON.parse(saved as string) as { history?: { undo: Array<{ type: string }> } };
  expect(meta.history?.undo.some((entry) => entry.type === "cell-transform")).toBe(true);
  await loadBlankProject(page, 64);
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Open Project", exact: true }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Opened MockProject");
  expect((await getLayerTransform(page)).x).toBeCloseTo(6, 6);
  await undo(page);
  expect((await getLayerTransform(page)).x).toBeCloseTo(0, 6);
});

test("non-destructive move drag snaps to whole pixels when untransformed @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await page.keyboard.press("t");
  const drag = async (dx: number, dy: number): Promise<void> => {
    const grab = await getSelectionHandle(page, "center");
    await page.mouse.move(grab.x, grab.y);
    await page.mouse.down();
    await page.mouse.move(grab.x + dx, grab.y + dy, { steps: 4 });
    await page.mouse.up();
  };
  await drag(13, 7);
  const snapped = await getLayerTransform(page);
  expect(Math.abs(snapped.x - Math.round(snapped.x))).toBeLessThan(1e-6);
  expect(Math.abs(snapped.y - Math.round(snapped.y))).toBeLessThan(1e-6);
  expect(Math.abs(snapped.x) + Math.abs(snapped.y)).toBeGreaterThan(0);

  await setTransform(page, { rotation: 0.5 });
  const before = await getLayerTransform(page);
  // Past the 4px tap threshold so the center tap converts to a move,
  // but small enough to stay fractional in layer pixels.
  await drag(6, 2);
  const free = await getLayerTransform(page);
  const dx = free.x - before.x;
  const dy = free.y - before.y;
  expect(Math.abs(dx) + Math.abs(dy)).toBeGreaterThan(0.05);
  expect(Math.abs(dx - Math.round(dx)) + Math.abs(dy - Math.round(dy))).toBeGreaterThan(0.05);
});
