import { expect, test } from "@playwright/test";
import { createDefaultText, layerScreenTarget, loadBlankProject, paintCenter } from "./e2e-helpers";

function layerResize(page: import("@playwright/test").Page, layerId: string): import("@playwright/test").Locator {
  return page.locator(`gnumarus-shell [data-layer-id="${layerId}"] .layer-resize`);
}

test("layer resize row reports no cell content on an empty cell", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await expect(layerResize(page, "layer0")).toContainText("no cell content");
  await expect(layerResize(page, "layer0")).not.toContainText("×");
});

test("layer resize row reports no texture for textureless content", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const matrix = page.locator('gnumarus-shell [data-testid="animation-matrix"]');
  await matrix.locator('[data-testid="anim-cell"][data-matrix-frame="0"]').click({ button: "right" });
  await page.getByRole("button", { name: "Select content" }).click();
  await page.locator('gnumarus-shell [data-testid="content-picker-new"]').click();
  await page.locator('gnumarus-shell [data-testid="texture-picker-none"]').click();
  await expect(layerResize(page, "layer0")).toContainText("no texture");
  await expect(layerResize(page, "layer0")).not.toContainText("×");
});

test("layer resize row shows the texture resolution once painted", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await expect(layerResize(page, "layer0")).toContainText("no cell content");
  await paintCenter(page);
  await expect(layerResize(page, "layer0")).toContainText("64×64");
  await expect(layerResize(page, "layer0")).not.toContainText("no cell content");
});

test("layer resize row reports the content kind for textureless contents", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await createDefaultText(page);
  await expect(layerResize(page, "layer0")).toContainText("text");
  await expect(layerResize(page, "layer0")).not.toContainText("no texture");
  await expect(layerResize(page, "layer0")).not.toContainText("×");
});

test("layer resize row reports the panel kind for panel cells @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { shell?: { runAction(id: string): boolean } } };
    root.__gnumarus?.shell?.runAction("tool-panel");
  });
  const start = await layerScreenTarget(page, 16, 16);
  const end = await layerScreenTarget(page, 48, 48);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(end.x, end.y);
  await page.mouse.up();
  await expect(layerResize(page, "layer0")).toContainText("panel");
  await expect(layerResize(page, "layer0")).not.toContainText("no texture");
});
