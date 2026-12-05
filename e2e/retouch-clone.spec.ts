import { expect, test } from "@playwright/test";
import {
  layerScreenTarget,
  loadBlankProject,
  paintLayerRect,
  readPixel,
  selectTool,
} from "./e2e-helpers";

async function altClick(page: import("@playwright/test").Page, lx: number, ly: number): Promise<void> {
  const c = await layerScreenTarget(page, lx, ly);
  await page.keyboard.down("Alt");
  await page.mouse.click(c.x, c.y);
  await page.keyboard.up("Alt");
}

async function dotAt(page: import("@playwright/test").Page, lx: number, ly: number): Promise<void> {
  const c = await layerScreenTarget(page, lx, ly);
  await page.mouse.move(c.x, c.y);
  await page.mouse.down();
  await page.mouse.up();
}

test("clone stamps the alt-clicked source through the brush engine @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await paintLayerRect(page, "#ffffff", 0, 0, 63, 63);
  await paintLayerRect(page, "#ff0000", 16, 28, 23, 35);
  expect(await readPixel(page, 19, 32)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  await selectTool(page, "Clone");
  const box = page.locator('gnumarus-shell [data-testid="tool-options"]');
  await box.locator("#brushPreset").selectOption("Pixel Hard");
  await box.locator("#brushSize").fill("8");
  await altClick(page, 19, 32);
  await expect(page.locator('gnumarus-shell [data-testid="clone-source"]')).toBeVisible();
  await dotAt(page, 48, 32);
  expect(await readPixel(page, 48, 32)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  // One undo step removes the whole stroke, source block stays.
  await page.keyboard.press("Control+z");
  expect(await readPixel(page, 48, 32)).toEqual({ r: 255, g: 255, b: 255, a: 255 });
  expect(await readPixel(page, 19, 32)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
});

test("clone without a source paints nothing @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await paintLayerRect(page, "#ffffff", 0, 0, 63, 63);
  await selectTool(page, "Clone");
  const box = page.locator('gnumarus-shell [data-testid="tool-options"]');
  await box.locator("#brushPreset").selectOption("Pixel Hard");
  await box.locator("#brushSize").fill("8");
  await expect(page.locator('gnumarus-shell [data-testid="clone-source"]')).toBeHidden();
  await dotAt(page, 32, 32);
  expect(await readPixel(page, 32, 32)).toEqual({ r: 255, g: 255, b: 255, a: 255 });
  // No history entry for the no-op dab: a single undo removes the white
  // background itself, revealing the transparent blank project.
  await page.keyboard.press("Control+z");
  expect(await readPixel(page, 32, 32)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
});

test("clone shares brush size and soft tip, ignoring blend and accumulate @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await paintLayerRect(page, "#ffffff", 0, 0, 63, 63);
  await paintLayerRect(page, "#ff0000", 16, 28, 23, 35);
  await selectTool(page, "Clone");
  const box = page.locator('gnumarus-shell [data-testid="tool-options"]');
  // Clone hint first, then brush rows; blend and accumulate hidden (ignored).
  await expect(box).toContainText("Alt");
  await expect(box.locator("#brushPreset")).toBeVisible();
  await expect(box.locator("#brushSize")).toBeVisible();
  await expect(box.locator("#brushTipKind")).toBeVisible();
  await expect(box.locator("#stabilizerMode")).toBeVisible();
  await expect(box.locator("#blendMode")).toHaveCount(0);
  await expect(box.getByRole("checkbox", { name: "Accumulate" })).toHaveCount(0);
  const order = await box.evaluate((el) => {
    const ids: string[] = [];
    el.querySelectorAll("select, input, span").forEach((node) => {
      const element = node as HTMLElement;
      if (element.id === "brushPreset" || element.id === "brushSize") {
        ids.push(element.id);
      }
      if (element.textContent !== null && element.textContent.includes("Alt")) {
        ids.push("cloneHint");
      }
    });
    return ids;
  });
  expect(order.indexOf("cloneHint")).toBeLessThan(order.indexOf("brushPreset"));
  await box.locator("#brushPreset").selectOption("Pixel Hard");
  await box.locator("#brushSize").fill("1");
  await altClick(page, 19, 32);
  // Size 1 stamps a single pixel: far neighbor stays white.
  await dotAt(page, 48, 32);
  expect(await readPixel(page, 48, 32)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await readPixel(page, 52, 32)).toEqual({ r: 255, g: 255, b: 255, a: 255 });
  await page.keyboard.press("Control+z");
  // Size 8 stamps the whole footprint: 3px offset lands inside the red block.
  await box.locator("#brushSize").fill("8");
  await dotAt(page, 48, 32);
  expect(await readPixel(page, 51, 32)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  await page.keyboard.press("Control+z");
  // Soft tip still stamps (feathered): center copies the source.
  await box.locator("#brushPreset").selectOption("Soft Round");
  await box.locator("#brushSize").fill("16");
  await dotAt(page, 48, 32);
  expect(await readPixel(page, 48, 32)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  await page.keyboard.press("Control+z");
  expect(await readPixel(page, 48, 32)).toEqual({ r: 255, g: 255, b: 255, a: 255 });
});

test("clone stroke follows the drag offset and undoes in one step @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await paintLayerRect(page, "#ffffff", 0, 0, 63, 63);
  await paintLayerRect(page, "#ff0000", 16, 28, 31, 35);
  await selectTool(page, "Clone");
  const box = page.locator('gnumarus-shell [data-testid="tool-options"]');
  await box.locator("#brushPreset").selectOption("Pixel Hard");
  await box.locator("#brushSize").fill("4");
  await altClick(page, 23, 32);
  const a = await layerScreenTarget(page, 40, 32);
  const b = await layerScreenTarget(page, 48, 32);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 8 });
  await page.mouse.up();
  // Every dab follows the same source offset, so the stroke paints red throughout.
  expect(await readPixel(page, 44, 32)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await readPixel(page, 47, 32)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  // One undo step removes the whole stroke.
  await page.keyboard.press("Control+z");
  expect(await readPixel(page, 44, 32)).toEqual({ r: 255, g: 255, b: 255, a: 255 });
  expect(await readPixel(page, 47, 32)).toEqual({ r: 255, g: 255, b: 255, a: 255 });
  // Source block untouched.
  expect(await readPixel(page, 23, 32)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
});
