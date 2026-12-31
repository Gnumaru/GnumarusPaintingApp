import { expect, test } from "@playwright/test";
import {
  layerScreenTarget,
  loadBlankProject,
  paintLayerRect,
  readPixel,
  selectTool,
  setBrushColor,
} from "./e2e-helpers";

async function dotAt(page: import("@playwright/test").Page, lx: number, ly: number): Promise<void> {
  const c = await layerScreenTarget(page, lx, ly);
  await page.mouse.move(c.x, c.y);
  await page.mouse.down();
  await page.mouse.up();
}

test("recolor shifts similar hues through the brush engine @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await paintLayerRect(page, "#ffffff", 0, 0, 63, 63);
  await setBrushColor(page, "#0000ff");
  const dot = await layerScreenTarget(page, 32, 32);
  await selectTool(page, "Brush");
  const brushBox = page.locator('gnumarus-shell [data-testid="tool-options"]');
  await brushBox.locator("#brushPreset").selectOption("Pixel Hard");
  await brushBox.locator("#brushSize").fill("8");
  await page.mouse.move(dot.x, dot.y);
  await page.mouse.down();
  await page.mouse.up();
  expect(await readPixel(page, 32, 32)).toEqual({ r: 0, g: 0, b: 255, a: 255 });
  await setBrushColor(page, "#ff0000");
  await selectTool(page, "Recolor");
  const box = page.locator('gnumarus-shell [data-testid="tool-options"]');
  await box.locator("#brushPreset").selectOption("Pixel Hard");
  await box.locator("#brushSize").fill("8");
  await box.locator("#recolorTolerance").fill("255");
  await dotAt(page, 32, 32);
  expect(await readPixel(page, 32, 32)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  // One undo step removes the recolor stroke, blue dot stays.
  await page.keyboard.press("Control+z");
  expect(await readPixel(page, 32, 32)).toEqual({ r: 0, g: 0, b: 255, a: 255 });
});

test("recolor outside tolerance paints nothing @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await paintLayerRect(page, "#ffffff", 0, 0, 63, 63);
  await setBrushColor(page, "#0000ff");
  const dot = await layerScreenTarget(page, 32, 32);
  await selectTool(page, "Brush");
  const brushBox = page.locator('gnumarus-shell [data-testid="tool-options"]');
  await brushBox.locator("#brushPreset").selectOption("Pixel Hard");
  await brushBox.locator("#brushSize").fill("2");
  await page.mouse.move(dot.x, dot.y);
  await page.mouse.down();
  await page.mouse.up();
  expect(await readPixel(page, 32, 32)).toEqual({ r: 0, g: 0, b: 255, a: 255 });
  await setBrushColor(page, "#ff0000");
  await selectTool(page, "Recolor");
  const box = page.locator('gnumarus-shell [data-testid="tool-options"]');
  await box.locator("#brushPreset").selectOption("Pixel Hard");
  await box.locator("#brushSize").fill("8");
  // Zero tolerance: blue is far from red on r/b channels, so nothing paints.
  await box.locator("#recolorTolerance").fill("0");
  await dotAt(page, 32, 32);
  expect(await readPixel(page, 32, 32)).toEqual({ r: 0, g: 0, b: 255, a: 255 });
  // No history entry for the no-op dab: undo removes the blue dot itself.
  await page.keyboard.press("Control+z");
  expect(await readPixel(page, 32, 32)).toEqual({ r: 255, g: 255, b: 255, a: 255 });
});

test("recolor shares brush size and soft tip, ignoring blend and accumulate @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await paintLayerRect(page, "#ffffff", 0, 0, 63, 63);
  await paintLayerRect(page, "#0000ff", 44, 28, 51, 35);
  await setBrushColor(page, "#ff0000");
  await selectTool(page, "Recolor");
  const box = page.locator('gnumarus-shell [data-testid="tool-options"]');
  // Tolerance first, then brush rows; blend and accumulate hidden (ignored).
  await expect(box.locator("#recolorTolerance")).toBeVisible();
  await expect(box.locator("#recolorTolerance")).toHaveAttribute("min", "0");
  await expect(box.locator("#recolorTolerance")).toHaveAttribute("max", "255");
  await expect(box.locator("#recolorTolerance")).toHaveValue("77");
  await expect(box.locator("#recolorModel")).toBeVisible();
  await expect(box.locator("#recolorModel")).toHaveValue("hsl");
  await expect(box.locator("#recolorModel option")).toHaveText(["HSL", "OKHSL"]);
  await expect(box.locator("#brushPreset")).toBeVisible();
  await expect(box.locator("#brushSize")).toBeVisible();
  await expect(box.locator("#brushTipKind")).toBeVisible();
  await expect(box.locator("#stabilizerMode")).toBeVisible();
  await expect(box.locator("#blendMode")).toHaveCount(0);
  await expect(box.getByRole("checkbox", { name: "Accumulate" })).toHaveCount(0);
  const order = await box.evaluate((el) => {
    const ids: string[] = [];
    el.querySelectorAll("select, input").forEach((node) => {
      const id = (node as HTMLElement).id;
      if (id === "recolorTolerance" || id === "recolorModel" || id === "brushPreset" || id === "brushSize") {
        ids.push(id);
      }
    });
    return ids;
  });
  expect(order.indexOf("recolorTolerance")).toBeLessThan(order.indexOf("recolorModel"));
  expect(order.indexOf("recolorModel")).toBeLessThan(order.indexOf("brushPreset"));
  expect(order.indexOf("recolorModel")).toBeLessThan(order.indexOf("brushSize"));
  await box.locator("#brushPreset").selectOption("Pixel Hard");
  await box.locator("#recolorTolerance").fill("255");
  // Size 1 stamps a single pixel: a far neighbor stays background white
  // (the filled blue rect carries the active brush outline, so check
  // well clear of it).
  await box.locator("#brushSize").fill("1");
  await dotAt(page, 48, 32);
  expect(await readPixel(page, 48, 32)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await readPixel(page, 60, 32)).toEqual({ r: 255, g: 255, b: 255, a: 255 });
  await page.keyboard.press("Control+z");
  // Size 8 stamps the whole footprint: 3px offset lands on red.
  await box.locator("#brushSize").fill("8");
  await dotAt(page, 48, 32);
  expect(await readPixel(page, 51, 32)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  await page.keyboard.press("Control+z");
  // Soft tip still recolors (feathered): center goes red.
  await box.locator("#brushPreset").selectOption("Soft Round");
  await box.locator("#brushSize").fill("16");
  await dotAt(page, 48, 32);
  expect(await readPixel(page, 48, 32)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  await page.keyboard.press("Control+z");
  expect(await readPixel(page, 48, 32)).toEqual({ r: 0, g: 0, b: 255, a: 255 });
});

test("recolor stroke follows the drag and undoes in one step @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await paintLayerRect(page, "#ffffff", 0, 0, 63, 63);
  await paintLayerRect(page, "#0000ff", 16, 28, 47, 35);
  await setBrushColor(page, "#ff0000");
  await selectTool(page, "Recolor");
  const box = page.locator('gnumarus-shell [data-testid="tool-options"]');
  await box.locator("#brushPreset").selectOption("Pixel Hard");
  await box.locator("#brushSize").fill("4");
  await box.locator("#recolorTolerance").fill("255");
  const a = await layerScreenTarget(page, 24, 32);
  const b = await layerScreenTarget(page, 40, 32);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 8 });
  await page.mouse.up();
  // Every dab recolors the blue band toward red.
  expect(await readPixel(page, 28, 32)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await readPixel(page, 36, 32)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  // One undo step removes the whole stroke.
  await page.keyboard.press("Control+z");
  expect(await readPixel(page, 28, 32)).toEqual({ r: 0, g: 0, b: 255, a: 255 });
  expect(await readPixel(page, 36, 32)).toEqual({ r: 0, g: 0, b: 255, a: 255 });
});

test("recolor color model option switches between HSL and OKHSL @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await paintLayerRect(page, "#000080", 0, 0, 63, 63);
  await setBrushColor(page, "#ff0000");
  await selectTool(page, "Recolor");
  const box = page.locator('gnumarus-shell [data-testid="tool-options"]');
  await box.locator("#brushPreset").selectOption("Pixel Hard");
  await box.locator("#brushSize").fill("1");
  await box.locator("#recolorTolerance").fill("255");
  await expect(box.locator("#recolorModel")).toHaveValue("hsl");
  await dotAt(page, 32, 32);
  // HSL keeps HSL lightness of #000080 (50%) => #800000.
  expect(await readPixel(page, 32, 32)).toEqual({ r: 128, g: 0, b: 0, a: 255 });
  await page.keyboard.press("Control+z");
  await box.locator("#recolorModel").selectOption("okhsl");
  await dotAt(page, 32, 32);
  // OKHSL keeps the OKHSL lightness of #000080 => darker #500000.
  expect(await readPixel(page, 32, 32)).toEqual({ r: 80, g: 0, b: 0, a: 255 });
  await page.keyboard.press("Control+z");
  expect(await readPixel(page, 32, 32)).toEqual({ r: 0, g: 0, b: 128, a: 255 });
});
