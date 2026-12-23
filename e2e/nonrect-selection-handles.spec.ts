import { expect, test, type Page } from "@playwright/test";
import {
  getFloatingTransform,
  getSelectionHandle,
  layerScreenTarget,
  loadBlankProject,
  selectTool,
} from "./e2e-helpers";

async function expectSelectionHandlesVisible(page: Page): Promise<void> {
  for (const id of ["resize-se", "rotate-se", "skew-e", "flip-n", "center"]) {
    const group = page.locator(`gnumarus-shell [data-testid="pp-handle"][data-handle="${id}"]`);
    await expect(group).toHaveCount(1);
    const visible = await group.evaluate((element) => {
      const style = getComputedStyle(element);
      const rect = element.getBoundingClientRect();
      return style.display !== "none" && rect.width > 0 && rect.height > 0;
    });
    expect(visible, `handle ${id} should be visible`).toBe(true);
  }
}

test("destructive selection transform shows handles for an elliptical selection and resizes/rotates it @recent", async ({
  page,
}) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await selectTool(page, "Elliptical selection");
  const start = await layerScreenTarget(page, 12, 12);
  const end = await layerScreenTarget(page, 40, 34);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(end.x, end.y, { steps: 6 });
  await page.mouse.up();

  await selectTool(page, "Destructive selection transform");
  await expectSelectionHandlesVisible(page);
  await expect(page.locator('gnumarus-shell [data-testid="selection-mask"]').first()).toBeVisible();

  const resize = await getSelectionHandle(page, "resize-se");
  await page.mouse.move(resize.x, resize.y);
  await page.mouse.down();
  await page.mouse.move(resize.x + 18, resize.y + 12, { steps: 6 });
  await page.mouse.up();
  const resized = await getFloatingTransform(page);
  expect(resized).not.toBeNull();
  expect(Math.abs((resized?.scaleX ?? 1) - 1)).toBeGreaterThan(0.02);
  expect(Math.abs((resized?.scaleY ?? 1) - 1)).toBeGreaterThan(0.02);
  await expectSelectionHandlesVisible(page);

  const rotate = await getSelectionHandle(page, "rotate-se");
  await page.mouse.move(rotate.x, rotate.y);
  await page.mouse.down();
  await page.mouse.move(rotate.x + 16, rotate.y + 10, { steps: 6 });
  await page.mouse.up();
  const rotated = await getFloatingTransform(page);
  expect(Math.abs(rotated?.rotation ?? 0)).toBeGreaterThan(0.005);
  await expectSelectionHandlesVisible(page);
});

test("destructive selection transform shows handles for a freehand lasso and polygonal lasso mask @recent", async ({
  page,
}) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await selectTool(page, "Freehand lasso");
  const first = await layerScreenTarget(page, 12, 12);
  const second = await layerScreenTarget(page, 42, 14);
  const third = await layerScreenTarget(page, 25, 40);
  await page.mouse.move(first.x, first.y);
  await page.mouse.down();
  await page.mouse.move(second.x, second.y, { steps: 6 });
  await page.mouse.move(third.x, third.y, { steps: 6 });
  await page.mouse.move(first.x, first.y, { steps: 6 });
  await page.mouse.up();

  await selectTool(page, "Destructive selection transform");
  await expectSelectionHandlesVisible(page);
  await expect(page.locator('gnumarus-shell [data-testid="selection-mask"]').first()).toBeVisible();
  const rotate = await getSelectionHandle(page, "rotate-se");
  await page.mouse.move(rotate.x, rotate.y);
  await page.mouse.down();
  await page.mouse.move(rotate.x + 14, rotate.y + 8, { steps: 6 });
  await page.mouse.up();
  expect(Math.abs((await getFloatingTransform(page))?.rotation ?? 0)).toBeGreaterThan(0.005);

  // Polygonal lasso produces the same non-rectangular masked boundary path.
  await page.keyboard.press("Escape");
  await selectTool(page, "Polygonal lasso");
  const p1 = await layerScreenTarget(page, 10, 10);
  const p2 = await layerScreenTarget(page, 38, 10);
  const p3 = await layerScreenTarget(page, 22, 38);
  await page.mouse.click(p1.x, p1.y);
  await page.mouse.click(p2.x, p2.y);
  await page.mouse.click(p3.x, p3.y);
  await page.keyboard.press("Enter");
  await selectTool(page, "Destructive selection transform");
  await expectSelectionHandlesVisible(page);
});
