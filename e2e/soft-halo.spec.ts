import { expect, test } from "@playwright/test";
import { layerScreenTarget, loadBlankProject, readPixel, setBrushColor } from "./e2e-helpers";

async function paintSingleDab(page: import("@playwright/test").Page, color: string, size: number): Promise<void> {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 256);
  await setBrushColor(page, color);
  const box = page.locator('gnumarus-shell [data-testid="tool-options"]');
  await box.locator("#brushPreset").selectOption("Soft Round");
  await box.locator("#brushSize").fill(String(size));
  const center = await layerScreenTarget(page, 128, 128);
  await page.mouse.move(center.x, center.y);
  await page.mouse.down();
  await page.mouse.up();
}

test("size-200 soft dab keeps a Krita-like narrow halo @recent", async ({ page }) => {
  await paintSingleDab(page, "#0000ff", 200);
  // Opaque core reaches ~88% of the radius (was ~50% before the halo cap).
  for (const x of [128, 180, 205]) {
    expect(await readPixel(page, x, 128)).toEqual({ r: 0, g: 0, b: 255, a: 255 });
  }
  // Halo spans ~12px: fading at dx=92, gone a few px past the rim.
  const fading = await readPixel(page, 220, 128);
  expect(fading?.a ?? -1).toBeGreaterThan(100);
  expect(fading?.a ?? 256).toBeLessThan(255);
  expect((await readPixel(page, 232, 128))?.a).toBe(0);
});

test("size-8 soft dab is unchanged by the halo cap @recent", async ({ page }) => {
  await paintSingleDab(page, "#0000ff", 8);
  expect(await readPixel(page, 128, 128)).toEqual({ r: 0, g: 0, b: 255, a: 255 });
  const rim = await readPixel(page, 132, 128);
  expect(rim?.a ?? 256).toBeLessThan(8);
  expect((await readPixel(page, 136, 128))?.a).toBe(0);
});
