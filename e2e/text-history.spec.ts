import { expect, test } from "@playwright/test";
import {
  cellTextId,
  createHelloText,
  layerScreenTarget,
  loadBlankProject,
  textHtml,
} from "./e2e-helpers";

async function undoDepth(page: import("@playwright/test").Page): Promise<number> {
  return page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { engine?: { undoDepth?(): number } } };
    return root.__gnumarus?.engine?.undoDepth?.() ?? -1;
  });
}

async function cellTextHtml(page: import("@playwright/test").Page, layerId: string, frame: number): Promise<string | null> {
  const textId = await cellTextId(page, layerId, frame);
  if (textId === null) {
    return null;
  }
  return textHtml(page, textId);
}

async function cellHasContent(page: import("@playwright/test").Page, layerId: string, frame: number): Promise<boolean> {
  const textId = await cellTextId(page, layerId, frame);
  return textId !== null;
}

async function historyRows(page: import("@playwright/test").Page): Promise<string[]> {
  await page.locator('gnumarus-shell [data-testid="history-window"]').waitFor({ state: "attached", timeout: 2000 }).catch(() => null);
  const open = await page.locator('gnumarus-shell [data-testid="history-window"]').count();
  if (open === 0) {
    await page.evaluate(() => {
      const root = window as unknown as { __gnumarus?: { shell?: { runAction(actionId: string): boolean } } };
      root.__gnumarus?.shell?.runAction("undo-history");
    });
  }
  return page.locator("gnumarus-shell .history-row").evaluateAll((elements) =>
    elements.map((element) => (element.textContent ?? "").trim()),
  );
}

test("text tool OK without typing still records one undo step @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  expect(await undoDepth(page)).toBe(0);
  // Click the canvas with the text tool, then OK immediately: the default
  // text lands on the cell and must be undoable.
  await page.locator('gnumarus-shell [data-testid="tool-text"]').click();
  const target = await layerScreenTarget(page, 32, 32);
  await page.mouse.click(target.x, target.y);
  await expect(page.locator('gnumarus-shell [data-testid="text-editor-dialog"]')).toBeVisible();
  await page.locator('gnumarus-shell [data-testid="text-ok"]').click();
  await expect(page.locator('gnumarus-shell [data-testid="text-editor-dialog"]')).toBeHidden();
  expect(await cellHasContent(page, "layer0", 0)).toBe(true);
  expect(await undoDepth(page)).toBe(1);
  // One undo removes the whole creation: the cell is empty again.
  await page.keyboard.press("Control+z");
  expect(await cellHasContent(page, "layer0", 0)).toBe(false);
  expect(await undoDepth(page)).toBe(0);
  // Redo restores the default text.
  await page.keyboard.press("Control+y");
  expect(await cellHasContent(page, "layer0", 0)).toBe(true);
  expect(await cellTextHtml(page, "layer0", 0)).toContain("Text");
});

test("typed text records creation underneath the edit @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const textId = await createHelloText(page);
  expect(textId).not.toBeNull();
  // Creation + edit: two undo steps, creation underneath.
  expect(await undoDepth(page)).toBe(2);
  const rows = await historyRows(page);
  expect(rows.length).toBeGreaterThanOrEqual(2);
  expect(rows[rows.length - 1]).toMatch(/text|texto/i);
  // First undo reverts the edit, keeping the default text.
  await page.keyboard.press("Control+z");
  expect(await cellTextHtml(page, "layer0", 0)).toContain("Text");
  expect(await cellHasContent(page, "layer0", 0)).toBe(true);
  // Second undo removes the creation: empty cell.
  await page.keyboard.press("Control+z");
  expect(await cellHasContent(page, "layer0", 0)).toBe(false);
  // Redo restores both steps in order.
  await page.keyboard.press("Control+y");
  expect(await cellHasContent(page, "layer0", 0)).toBe(true);
  await page.keyboard.press("Control+y");
  expect(await cellTextHtml(page, "layer0", 0)).toContain("Hello");
});

test("cancelled text creation records nothing @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await page.locator('gnumarus-shell [data-testid="tool-text"]').click();
  const target = await layerScreenTarget(page, 32, 32);
  await page.mouse.click(target.x, target.y);
  await expect(page.locator('gnumarus-shell [data-testid="text-editor-dialog"]')).toBeVisible();
  await page.locator('gnumarus-shell [data-testid="text-cancel"]').click();
  await expect(page.locator('gnumarus-shell [data-testid="text-editor-dialog"]')).toBeHidden();
  // The untouched default text stays without history (cancel keeps prior behavior).
  expect(await undoDepth(page)).toBe(0);
  // A later edit of that text records only the edit (no stale creation step).
  await page.locator('gnumarus-shell [data-testid="tool-text"]').click();
  await page.mouse.click(target.x, target.y);
  await expect(page.locator('gnumarus-shell [data-testid="text-editor-dialog"]')).toBeVisible();
  const area = page.locator('gnumarus-shell [data-testid="text-editor-area"]');
  await area.click();
  await page.keyboard.press("Control+a");
  await page.keyboard.type("Again");
  await page.locator('gnumarus-shell [data-testid="text-ok"]').click();
  await expect(page.locator('gnumarus-shell [data-testid="text-editor-dialog"]')).toBeHidden();
  expect(await undoDepth(page)).toBe(1);
  await page.keyboard.press("Control+z");
  expect(await cellTextHtml(page, "layer0", 0)).toContain("Text");
});
