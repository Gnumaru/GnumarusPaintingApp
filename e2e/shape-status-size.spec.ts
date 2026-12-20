import { expect, test, type Page } from "@playwright/test";
import { layerToScreen, loadBlankProject, selectTool } from "./e2e-helpers";

function shapeSizeSpan(page: Page) {
  return page.locator('gnumarus-shell [data-testid="status-shape-size"]');
}

async function expectShapeSize(page: Page, text: string): Promise<void> {
  const span = shapeSizeSpan(page);
  await expect(span).toBeVisible();
  await expect(span).toHaveText(text);
}

test("rectangle tool shows its live bounding-box size and keeps it after release @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await expect(shapeSizeSpan(page)).toBeHidden();
  await selectTool(page, "Rectangle");
  const start = await layerToScreen(page, 10, 10);
  const grown = await layerToScreen(page, 29, 19);
  const shrunk = await layerToScreen(page, 19, 16);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await expectShapeSize(page, "Rectangle: 1 x 1 px");
  await page.mouse.move(grown.x, grown.y, { steps: 4 });
  await expectShapeSize(page, "Rectangle: 20 x 10 px");
  await page.mouse.move(shrunk.x, shrunk.y, { steps: 3 });
  await expectShapeSize(page, "Rectangle: 10 x 7 px");
  await page.mouse.up();
  await expectShapeSize(page, "Rectangle: 10 x 7 px");
  await selectTool(page, "Brush");
  await expect(shapeSizeSpan(page)).toBeHidden();
});

test("ellipse tool shows its live bounding-box size and clears on Escape @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await page.keyboard.press("h");
  const start = await layerToScreen(page, 10, 10);
  const mid = await layerToScreen(page, 20, 15);
  const end = await layerToScreen(page, 29, 19);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await expectShapeSize(page, "Ellipse: 1 x 1 px");
  await page.mouse.move(mid.x, mid.y, { steps: 4 });
  await expectShapeSize(page, "Ellipse: 11 x 6 px");
  await page.mouse.move(end.x, end.y, { steps: 4 });
  await expectShapeSize(page, "Ellipse: 20 x 10 px");
  await page.keyboard.press("Escape");
  await expect(shapeSizeSpan(page)).toBeHidden();
  await page.mouse.up();
  await expect(shapeSizeSpan(page)).toBeHidden();
});

test("shape status size is localized in Brazilian Portuguese @recent", async ({ page }) => {
  await page.addInitScript(() => {
    window.localStorage.setItem("gnumarus.settings.locale.v1", JSON.stringify({ locale: "pt-BR" }));
  });
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await page.keyboard.press("d");
  const start = await layerToScreen(page, 10, 10);
  const end = await layerToScreen(page, 24, 16);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(end.x, end.y, { steps: 3 });
  await expectShapeSize(page, "Retângulo: 15 x 7 px");
  await page.mouse.up();
  await expectShapeSize(page, "Retângulo: 15 x 7 px");
  await page.keyboard.press("h");
  await expect(shapeSizeSpan(page)).toBeHidden();
  const a = await layerToScreen(page, 10, 10);
  const b = await layerToScreen(page, 24, 16);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 3 });
  await expectShapeSize(page, "Elipse: 15 x 7 px");
  await page.mouse.up();
});
