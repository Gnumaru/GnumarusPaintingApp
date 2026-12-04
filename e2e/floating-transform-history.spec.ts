import { expect, test } from "@playwright/test";
import {
  floatingRect,
  getFloatingTransform,
  getSelectionHandle,
  layerScreenTarget,
  loadBlankProject,
  paintCenter,
  readPixel,
  selectTool,
  setBrushColor,
  stubProjectDirectory,
} from "./e2e-helpers";

async function historyRows(page: import("@playwright/test").Page): Promise<string[]> {
  return page.locator('gnumarus-shell [data-testid="history-window"] .history-row').evaluateAll((elements) =>
    elements.map((el) => (el.textContent ?? "").trim()),
  );
}

async function openHistory(page: import("@playwright/test").Page): Promise<import("@playwright/test").Locator> {
  await page.getByRole("button", { name: "View", exact: true }).click();
  await page.getByRole("button", { name: "Undo history", exact: true }).click();
  const window = page.locator('gnumarus-shell [data-testid="history-window"]');
  await expect(window).toBeVisible();
  return window;
}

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

async function makeFloating(page: import("@playwright/test").Page): Promise<void> {
  await loadBlankProject(page, 64);
  await setBrushColor(page, "#ff0000");
  await page.locator('gnumarus-shell [aria-label="Brush options"] select#brushPreset').selectOption("Pixel Hard");
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { shell?: { setBrushSize(size: number): void } } };
    root.__gnumarus?.shell?.setBrushSize(3);
  });
  await paintCenter(page);
  await selectTool(page, "Rectangular selection");
  const start = await layerScreenTarget(page, 30, 30);
  const end = await layerScreenTarget(page, 34, 34);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(end.x, end.y, { steps: 4 });
  await page.mouse.up();
  expect(await floatingRect(page)).toEqual({ x: 30, y: 30, width: 5, height: 5 });
}

test("destructive move drag is one undo step naming the layer @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await makeFloating(page);
  await selectTool(page, "Destructive selection transform");
  const before = await getFloatingTransform(page);
  expect(before).not.toBeNull();
  const grab = await layerScreenTarget(page, 31, 31);
  const drop = await layerScreenTarget(page, 39, 31);
  await page.mouse.move(grab.x, grab.y);
  await page.mouse.down();
  await page.mouse.move(drop.x, drop.y, { steps: 4 });
  await page.mouse.up();
  const moved = await getFloatingTransform(page);
  expect(moved).not.toBeNull();
  expect((moved?.cx ?? 0) - (before?.cx ?? 0)).toBeCloseTo(8, 0);
  const window = await openHistory(page);
  await expect(window).toContainText("Transform selection (L1: move)");
  const rows = await historyRows(page);
  expect(rows.filter((row) => row.startsWith("Transform selection"))).toEqual(["Transform selection (L1: move)"]);
  // NOTE: no Escape here — Escape merges the floating selection.
  await undo(page);
  expect((await getFloatingTransform(page))?.cx ?? null).toBeCloseTo(before?.cx ?? 0, 6);
  await redo(page);
  expect((await getFloatingTransform(page))?.cx ?? null).toBeCloseTo(moved?.cx ?? 0, 6);
});

test("destructive 3D drag is undoable and names the rotation @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await makeFloating(page);
  await selectTool(page, "Destructive selection 3D rotation");
  const before = await getFloatingTransform(page);
  expect(before).not.toBeNull();
  const center = await layerScreenTarget(page, 32, 32);
  await page.mouse.move(center.x, center.y);
  await page.mouse.down();
  await page.mouse.move(center.x, center.y + 40, { steps: 4 });
  await page.mouse.up();
  const tilted = await getFloatingTransform(page);
  expect(tilted).not.toBeNull();
  expect(Math.abs(tilted?.rotationX ?? 0)).toBeGreaterThan(0.1);
  const window = await openHistory(page);
  await expect(window).toContainText("rotation x");
  // NOTE: no Escape here — Escape merges the floating selection.
  await undo(page);
  expect((await getFloatingTransform(page))?.rotationX ?? null).toBeCloseTo(0, 6);
  await redo(page);
  expect(Math.abs((await getFloatingTransform(page))?.rotationX ?? 0)).toBeGreaterThan(0.1);
});

test("destructive flip click is a single named undo step @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await makeFloating(page);
  await selectTool(page, "Destructive selection transform");
  const handle = await getSelectionHandle(page, "flip-n");
  await page.mouse.click(handle.x, handle.y);
  expect((await getFloatingTransform(page))?.flipX).toBe(true);
  const window = await openHistory(page);
  await expect(window).toContainText("Transform selection (L1: flip x)");
  // NOTE: no Escape here — Escape merges the floating selection.
  await undo(page);
  expect((await getFloatingTransform(page))?.flipX).toBe(false);
});

test("committing after a transform keeps the merge undoable @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await makeFloating(page);
  await selectTool(page, "Destructive selection transform");
  const grab = await layerScreenTarget(page, 31, 31);
  const drop = await layerScreenTarget(page, 39, 31);
  await page.mouse.move(grab.x, grab.y);
  await page.mouse.down();
  await page.mouse.move(drop.x, drop.y, { steps: 4 });
  await page.mouse.up();
  await page.getByRole("button", { name: "Commit selection" }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Floating selection merged");
  expect(await readPixel(page, 40, 32)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  await undo(page);
  expect(await readPixel(page, 40, 32)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  await redo(page);
  expect(await readPixel(page, 40, 32)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
});

test("cut and commit rows are named, commit undo resurrects the floating @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await makeFloating(page);
  await selectTool(page, "Destructive selection transform");
  const grab = await layerScreenTarget(page, 31, 31);
  const drop = await layerScreenTarget(page, 39, 31);
  await page.mouse.move(grab.x, grab.y);
  await page.mouse.down();
  await page.mouse.move(drop.x, drop.y, { steps: 4 });
  await page.mouse.up();
  const moved = await getFloatingTransform(page);
  expect(moved).not.toBeNull();
  const window = await openHistory(page);
  await expect(window).toContainText("Cut selection (L1)");
  await expect(window).toContainText("Transform selection (L1: move)");
  await page.getByRole("button", { name: "Commit selection" }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Floating selection merged");
  await expect(window).toContainText("Commit transform (L1)");
  expect(await getFloatingTransform(page)).toBeNull();
  // Undoing the commit brings the floating selection back instead of a hole.
  await undo(page);
  const resurrected = await getFloatingTransform(page);
  expect(resurrected).not.toBeNull();
  expect(resurrected?.cx ?? 0).toBeCloseTo(moved?.cx ?? 0, 6);
  expect(await readPixel(page, 40, 32)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  await redo(page);
  expect(await getFloatingTransform(page)).toBeNull();
  expect(await readPixel(page, 40, 32)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
});

test("time travel across transform steps keeps every step and the floating @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await makeFloating(page);
  await selectTool(page, "Destructive selection transform");
  const before = await getFloatingTransform(page);
  const grab = await layerScreenTarget(page, 31, 31);
  const drop = await layerScreenTarget(page, 39, 31);
  await page.mouse.move(grab.x, grab.y);
  await page.mouse.down();
  await page.mouse.move(drop.x, drop.y, { steps: 4 });
  await page.mouse.up();
  const moved = await getFloatingTransform(page);
  expect(moved).not.toBeNull();
  await page.getByRole("button", { name: "Commit selection" }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Floating selection merged");
  const window = await openHistory(page);
  await expect(window).toContainText("Commit transform (L1)");
  // Back to the transform step: the floating is back, nothing vanished.
  await window.getByRole("button", { name: "Transform selection (L1: move)", exact: true }).click();
  expect(await getFloatingTransform(page)).not.toBeNull();
  let rows = await historyRows(page);
  expect(rows).toContain("Cut selection (L1)");
  expect(rows).toContain("Transform selection (L1: move)");
  expect(rows).toContain("Commit transform (L1)");
  // Back to the cut step: the floating sits at its original placement.
  await window.getByRole("button", { name: "Cut selection (L1)", exact: true }).click();
  const atCut = await getFloatingTransform(page);
  expect(atCut).not.toBeNull();
  expect(atCut?.cx ?? 0).toBeCloseTo(before?.cx ?? 0, 6);
  rows = await historyRows(page);
  expect(rows).toContain("Transform selection (L1: move)");
  expect(rows).toContain("Commit transform (L1)");
  // Forward again: the merge replays and the floating is gone.
  await window.getByRole("button", { name: "Commit transform (L1)", exact: true }).click();
  expect(await getFloatingTransform(page)).toBeNull();
  expect(await readPixel(page, 40, 32)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
});

test("commit snapshot survives save and reopen with lazy loads @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await makeFloating(page);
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
  await selectTool(page, "Destructive selection transform");
  const grab = await layerScreenTarget(page, 31, 31);
  const drop = await layerScreenTarget(page, 39, 31);
  await page.mouse.move(grab.x, grab.y);
  await page.mouse.down();
  await page.mouse.move(drop.x, drop.y, { steps: 4 });
  await page.mouse.up();
  await page.getByRole("button", { name: "Commit selection" }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Floating selection merged");
  const project = await stubProjectDirectory(page);
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Save Project", exact: true }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Saved to MockProject");
  const blobs = await project.writtenBlobs();
  const snapshots = Object.keys(blobs).filter((key) => key.includes("floating-"));
  expect(snapshots.length).toBeGreaterThan(0);
  // Reopen restores the stacks lazily; undoing the commit still resurrects.
  await loadBlankProject(page, 64);
  expect(await getFloatingTransform(page)).toBeNull();
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Open Project", exact: true }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Opened MockProject");
  expect(await readPixel(page, 40, 32)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  await undo(page);
  await expect
    .poll(async () => getFloatingTransform(page), { timeout: 5000 })
    .not.toBeNull();
  await redo(page);
  expect(await getFloatingTransform(page)).toBeNull();
  expect(await readPixel(page, 40, 32)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
});
