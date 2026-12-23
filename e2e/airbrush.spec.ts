import { expect, test } from "@playwright/test";
import {
  layerScreenTarget,
  loadBlankProject,
  penDot,
  readPixel,
  setBrushColor,
  stubPenPointerCapture,
} from "./e2e-helpers";

test("Airbrush at size 200 paints a smooth soft band without dab seams or overlap darkening @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 256);
  const options = page.locator('gnumarus-shell [data-testid="tool-options"]');
  await options.locator("select#brushPreset").selectOption("Airbrush");
  await expect(page.locator("gnumarus-shell")).toContainText("Preset: Airbrush");
  // The Airbrush preset uses dense spacing, low-flow wash coverage and
  // pressure-to-opacity like a soft airbrush instead of building up dabs.
  await expect(options.locator("input#brushSpacing")).toHaveValue("10");
  await expect(options.locator("input#brushFlow")).toHaveValue("25");
  await expect(options.locator("select#pressureResponse")).toHaveValue("opacity");
  await expect(options.locator("input#airbrushRate")).toHaveValue("120");
  await expect(options.locator("input#accumulate")).not.toBeChecked();
  await setBrushColor(page, "#000000");
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { shell?: { setBrushSize(size: number): void } } };
    root.__gnumarus?.shell?.setBrushSize(200);
  });

  const start = await layerScreenTarget(page, 28, 128);
  const end = await layerScreenTarget(page, 228, 128);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(end.x, end.y, { steps: 40 });
  await page.mouse.up();

  // Along the centerline the coverage stays at the 25% flow ceiling with no
  // periodic gaps or darker overlapping dab centers.
  const centerAlphas: number[] = [];
  for (let x = 60; x <= 196; x += 4) {
    const pixel = await readPixel(page, x, 128);
    expect(pixel).not.toBeNull();
    centerAlphas.push(pixel!.a);
  }
  const minAlpha = Math.min(...centerAlphas);
  const maxAlpha = Math.max(...centerAlphas);
  expect(minAlpha).toBeGreaterThan(50);
  expect(maxAlpha).toBeLessThan(85);
  expect(maxAlpha - minAlpha).toBeLessThan(16);

  // Across the stroke the full-soft Gaussian-like tip falls off smoothly
  // instead of holding a flat 76%-radius solid core.
  const center = (await readPixel(page, 128, 128))?.a ?? 0;
  const halfRadius = (await readPixel(page, 128, 178))?.a ?? 0;
  const nearRim = (await readPixel(page, 128, 203))?.a ?? 0;
  expect(center).toBeGreaterThan(50);
  expect(halfRadius).toBeGreaterThan(center * 0.2);
  expect(halfRadius).toBeLessThan(center * 0.65);
  expect(nearRim).toBeLessThan(center * 0.35);
});

test("Airbrush held still stays within its wash opacity ceiling @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 256);
  const options = page.locator('gnumarus-shell [data-testid="tool-options"]');
  await options.locator("select#brushPreset").selectOption("Airbrush");
  await setBrushColor(page, "#000000");
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { shell?: { setBrushSize(size: number): void } } };
    root.__gnumarus?.shell?.setBrushSize(200);
  });
  const target = await layerScreenTarget(page, 128, 128);
  await page.mouse.move(target.x, target.y);
  await page.mouse.down();
  await page.waitForTimeout(350);
  await page.mouse.up();
  const held = await readPixel(page, 128, 128);
  expect(held).not.toBeNull();
  expect(held!.a).toBeGreaterThan(45);
  expect(held!.a).toBeLessThan(85);
});

test("Airbrush maps pen pressure to opacity @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 256);
  await stubPenPointerCapture(page);
  const options = page.locator('gnumarus-shell [data-testid="tool-options"]');
  await options.locator("select#brushPreset").selectOption("Airbrush");
  await expect(options.locator("select#pressureResponse")).toHaveValue("opacity");
  await setBrushColor(page, "#000000");
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { shell?: { setBrushSize(size: number): void } } };
    root.__gnumarus?.shell?.setBrushSize(64);
  });
  const low = await layerScreenTarget(page, 64, 128);
  const full = await layerScreenTarget(page, 192, 128);
  await penDot(page, low.x, low.y, 0.25);
  await penDot(page, full.x, full.y, 1);
  const lowAlpha = (await readPixel(page, 64, 128))?.a ?? 0;
  const fullAlpha = (await readPixel(page, 192, 128))?.a ?? 0;
  expect(lowAlpha).toBeGreaterThan(0);
  expect(fullAlpha).toBeGreaterThan(45);
  expect(lowAlpha).toBeLessThan(fullAlpha * 0.6);
});

test("Airbrush pressure back-and-forth keeps earlier coverage and pen-up low pressure does not erase a block @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 256);
  await stubPenPointerCapture(page);
  const options = page.locator('gnumarus-shell [data-testid="tool-options"]');
  await options.locator("select#brushPreset").selectOption("Airbrush");
  await setBrushColor(page, "#000000");
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { shell?: { setBrushSize(size: number): void } } };
    root.__gnumarus?.shell?.setBrushSize(64);
  });
  const high = await layerScreenTarget(page, 80, 128);
  const low = await layerScreenTarget(page, 176, 128);
  const overlap = await layerScreenTarget(page, 90, 128);
  const lowOnly = await layerScreenTarget(page, 90, 180);
  await page.evaluate(
    ([highPoint, lowPoint, overlapPoint, lowOnlyPoint]: Array<{ x: number; y: number }>) => {
      const root = document.querySelector("gnumarus-shell")?.shadowRoot ?? null;
      const target = root?.querySelector("canvas") as HTMLCanvasElement | null;
      if (target === null) {
        throw new Error("canvas is missing");
      }
      const send = (type: string, point: { x: number; y: number }, pressure: number): void => {
        target.dispatchEvent(
          new PointerEvent(type, {
            pointerId: 9,
            pointerType: "pen",
            isPrimary: true,
            button: 0,
            buttons: type === "pointerup" ? 0 : 1,
            clientX: point.x,
            clientY: point.y,
            pressure,
            bubbles: true,
            cancelable: true,
            composed: true,
          }),
        );
      };
      // High pressure starts the stroke, then the pen zig-zags back and forth
      // over the same area with lower pressures, ending with the light
      // pen-up tail event over already-painted pixels before pointerup.
      send("pointerdown", highPoint!, 1);
      send("pointermove", lowPoint!, 0.35);
      send("pointermove", highPoint!, 0.8);
      send("pointermove", lowPoint!, 0.25);
      send("pointermove", overlapPoint!, 0.05);
      send("pointermove", lowOnlyPoint!, 0.05);
      send("pointerup", lowOnlyPoint!, 0.05);
    },
    [high, low, overlap, lowOnly] as Array<{ x: number; y: number }>,
  );
  const highAlpha = (await readPixel(page, 80, 128))?.a ?? 0;
  const overlapAlpha = (await readPixel(page, 90, 128))?.a ?? 0;
  const lowOnlyAlpha = (await readPixel(page, 90, 180))?.a ?? 0;
  // Earlier high-pressure coverage is preserved pixel-by-pixel (no darker
  // stair-step blocks from repaint rectangles and no square erased on pen-up).
  expect(highAlpha).toBeGreaterThan(50);
  expect(overlapAlpha).toBeGreaterThan(35);
  // A pixel painted only by the light pen-up tail still stays translucent.
  expect(lowOnlyAlpha).toBeGreaterThan(0);
  expect(lowOnlyAlpha).toBeLessThan(15);
});
