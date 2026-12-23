import { expect, test, type Page } from "@playwright/test";
import { layerScreenTarget, loadBlankProject, selectTool } from "./e2e-helpers";

async function pathBox(page: Page, testId: string): Promise<{ width: number; height: number }> {
  return page.locator(`gnumarus-shell [data-testid="${testId}"]`).evaluate((element) => {
    const box = (element as SVGGraphicsElement).getBBox();
    return { width: box.width, height: box.height };
  });
}

test("freehand lasso shows a filled area outline and closing edge while dragging @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await selectTool(page, "Freehand lasso");
  const fill = page.locator('gnumarus-shell [data-testid="lasso-preview-fill"]');
  const halo = page.locator('gnumarus-shell [data-testid="lasso-preview-halo"]');
  const outline = page.locator('gnumarus-shell [data-testid="lasso-preview"]');
  const close = page.locator('gnumarus-shell [data-testid="lasso-preview-close"]');
  const vertices = page.locator('gnumarus-shell [data-testid="lasso-preview-vertex"]');

  const start = await layerScreenTarget(page, 12, 12);
  const second = await layerScreenTarget(page, 42, 14);
  const third = await layerScreenTarget(page, 26, 42);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  // The first point already shows a start marker.
  await expect(vertices.filter({ visible: true })).toHaveCount(1);
  await page.mouse.move(second.x, second.y, { steps: 6 });
  await page.mouse.move(third.x, third.y, { steps: 6 });

  await expect(fill).toBeVisible();
  await expect(halo).toBeVisible();
  await expect(outline).toBeVisible();
  await expect(close).toBeVisible();
  const closed = await fill.getAttribute("d");
  expect(closed).toContain("M");
  expect(closed?.endsWith("Z")).toBe(true);
  expect((await pathBox(page, "lasso-preview-fill")).width).toBeGreaterThan(40);
  expect((await pathBox(page, "lasso-preview-fill")).height).toBeGreaterThan(30);
  expect(await fill.getAttribute("fill-opacity")).toBe("0.22");
  expect(await halo.getAttribute("stroke")).toBe("#000000");
  expect(await outline.getAttribute("stroke")).toBe("#ffffff");
  expect(await outline.getAttribute("stroke-dasharray")).toBe("6 4");
  const closeCoords = await close.evaluate((element) => ({
    x1: Number(element.getAttribute("x1")),
    y1: Number(element.getAttribute("y1")),
    x2: Number(element.getAttribute("x2")),
    y2: Number(element.getAttribute("y2")),
  }));
  expect(Number.isFinite(closeCoords.x1)).toBe(true);
  expect(Number.isFinite(closeCoords.y1)).toBe(true);
  expect(Math.hypot(closeCoords.x2 - closeCoords.x1, closeCoords.y2 - closeCoords.y1)).toBeGreaterThan(10);

  // The live cursor point extends the preview while the button is held.
  const before = await outline.getAttribute("d");
  const fourth = await layerScreenTarget(page, 48, 42);
  await page.mouse.move(fourth.x, fourth.y, { steps: 4 });
  expect(await outline.getAttribute("d")).not.toBe(before);

  await page.mouse.move(start.x, start.y, { steps: 4 });
  await page.mouse.up();
  await expect(fill).toBeHidden();
  await expect(halo).toBeHidden();
  await expect(outline).toBeHidden();
  await expect(close).toBeHidden();
  await expect(vertices.filter({ visible: true })).toHaveCount(0);
});

test("polygonal lasso shows closing edge area fill and vertex dots while placing points @recent", async ({
  page,
}) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await selectTool(page, "Polygonal lasso");
  const fill = page.locator('gnumarus-shell [data-testid="lasso-preview-fill"]');
  const halo = page.locator('gnumarus-shell [data-testid="lasso-preview-halo"]');
  const outline = page.locator('gnumarus-shell [data-testid="lasso-preview"]');
  const close = page.locator('gnumarus-shell [data-testid="lasso-preview-close"]');
  const vertices = page.locator('gnumarus-shell [data-testid="lasso-preview-vertex"]');

  const first = await layerScreenTarget(page, 12, 12);
  const second = await layerScreenTarget(page, 44, 12);
  const third = await layerScreenTarget(page, 24, 42);
  await page.mouse.click(first.x, first.y);
  await expect(vertices.filter({ visible: true })).toHaveCount(1);
  await page.mouse.click(second.x, second.y);
  await expect(vertices.filter({ visible: true })).toHaveCount(2);
  await page.mouse.move(third.x, third.y, { steps: 4 });
  await expect(vertices.filter({ visible: true })).toHaveCount(2);
  await expect(fill).toBeVisible();
  await expect(halo).toBeVisible();
  await expect(outline).toBeVisible();
  await expect(close).toBeVisible();
  const closed = await fill.getAttribute("d");
  expect(closed?.endsWith("Z")).toBe(true);
  const box = await pathBox(page, "lasso-preview-fill");
  expect(box.width).toBeGreaterThan(40);
  expect(box.height).toBeGreaterThan(30);
  // The rubber-band path keeps the open vertex list contract (no Z).
  const openPath = await outline.getAttribute("d");
  expect(openPath?.endsWith("Z")).toBe(false);
  expect(openPath?.split("L").length).toBe(3);
  expect(await halo.getAttribute("stroke")).toBe("#000000");
  expect(await close.getAttribute("stroke")).toBe("#ffffff");

  await page.keyboard.press("Enter");
  await expect(fill).toBeHidden();
  await expect(halo).toBeHidden();
  await expect(outline).toBeHidden();
  await expect(close).toBeHidden();
  await expect(vertices.filter({ visible: true })).toHaveCount(0);
});
