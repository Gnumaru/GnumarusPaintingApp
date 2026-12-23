import { expect, test } from "@playwright/test";
import { layerScreenTarget, loadBlankProject, readPixel, setBrushColor, stubPenPointerCapture } from "./e2e-helpers";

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

test("size-200 soft dab keeps a narrow halo @recent", async ({ page }) => {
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

test("size-200 Soft Round pressure stroke is a homogeneous wash without visible dabs @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 256);
  await stubPenPointerCapture(page);
  const box = page.locator('gnumarus-shell [data-testid="tool-options"]');
  await box.locator("#brushPreset").selectOption("Soft Round");
  await expect(box.locator("input#brushSpacing")).toHaveValue("10");
  await expect(box.locator("input#accumulate")).not.toBeChecked();
  await setBrushColor(page, "#000000");
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { shell?: { setBrushSize(size: number): void } } };
    root.__gnumarus?.shell?.setBrushSize(200);
  });
  const targets = await Promise.all(
    [28, 70, 112, 154, 196, 228].map((x) => layerScreenTarget(page, x, 128)),
  );
  await page.evaluate(
    (points: Array<{ x: number; y: number }>) => {
      const root = document.querySelector("gnumarus-shell")?.shadowRoot ?? null;
      const target = root?.querySelector("canvas") as HTMLCanvasElement | null;
      if (target === null) {
        throw new Error("canvas is missing");
      }
      const send = (type: string, point: { x: number; y: number }, pressure: number): void => {
        target.dispatchEvent(
          new PointerEvent(type, {
            pointerId: 11,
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
      const pressures = [0.18, 0.14, 0.17, 0.13, 0.15];
      send("pointerdown", points[0]!, 0.15);
      for (let index = 1; index < points.length; index += 1) {
        send("pointermove", points[index]!, pressures[index - 1]!);
      }
      send("pointerup", points[points.length - 1]!, 0.15);
    },
    targets,
  );
  const alphas: number[] = [];
  for (let x = 60; x <= 196; x += 2) {
    const pixel = await readPixel(page, x, 128);
    expect(pixel).not.toBeNull();
    alphas.push(pixel!.a);
  }
  const minAlpha = Math.min(...alphas);
  const maxAlpha = Math.max(...alphas);
  // Pressure ~0.15 on flow 1 caps the wash near 38 alpha; overlapping dabs
  // must not accumulate into dark blobs/seams along the stroke.
  expect(minAlpha).toBeGreaterThan(24);
  expect(maxAlpha).toBeLessThan(62);
  expect(maxAlpha - minAlpha).toBeLessThan(18);
});

test("pen-up zero pressure tail does not stamp an opaque dab @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 256);
  await stubPenPointerCapture(page);
  await setBrushColor(page, "#000000");
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { shell?: { setBrushSize(size: number): void } } };
    root.__gnumarus?.shell?.setBrushSize(64);
  });
  const start = await layerScreenTarget(page, 60, 128);
  const mid = await layerScreenTarget(page, 100, 128);
  const release = await layerScreenTarget(page, 104, 128);
  await page.evaluate(
    ([startPoint, midPoint, releasePoint]: Array<{ x: number; y: number }>) => {
      const root = document.querySelector("gnumarus-shell")?.shadowRoot ?? null;
      const target = root?.querySelector("canvas") as HTMLCanvasElement | null;
      if (target === null) {
        throw new Error("canvas is missing");
      }
      const send = (type: string, point: { x: number; y: number }, pressure: number): void => {
        target.dispatchEvent(
          new PointerEvent(type, {
            pointerId: 12,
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
      send("pointerdown", startPoint!, 0.15);
      send("pointermove", midPoint!, 0.15);
      // Rare tablet tail: a pointermove reporting zero pressure before up.
      send("pointermove", releasePoint!, 0);
      send("pointerup", releasePoint!, 0);
    },
    [start, mid, release] as Array<{ x: number; y: number }>,
  );
  const releaseCenter = (await readPixel(page, 104, 128))?.a ?? 0;
  expect(releaseCenter).toBeGreaterThan(20);
  expect(releaseCenter).toBeLessThan(90);
  for (const [x, y] of [[104, 128], [104, 108], [124, 128], [84, 128]] as Array<[number, number]>) {
    const alpha = (await readPixel(page, x, y))?.a ?? 0;
    expect(alpha).toBeLessThan(100);
  }
});

test("pen stroke that always reports zero pressure still paints at full pressure @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await stubPenPointerCapture(page);
  await setBrushColor(page, "#000000");
  const start = await layerScreenTarget(page, 32, 32);
  const end = await layerScreenTarget(page, 36, 32);
  await page.evaluate(
    ([startPoint, endPoint]: Array<{ x: number; y: number }>) => {
      const root = document.querySelector("gnumarus-shell")?.shadowRoot ?? null;
      const target = root?.querySelector("canvas") as HTMLCanvasElement | null;
      if (target === null) {
        throw new Error("canvas is missing");
      }
      const send = (type: string, point: { x: number; y: number }, pressure: number): void => {
        target.dispatchEvent(
          new PointerEvent(type, {
            pointerId: 13,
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
      send("pointerdown", startPoint!, 0);
      send("pointermove", endPoint!, 0);
      send("pointerup", endPoint!, 0);
    },
    [start, end] as Array<{ x: number; y: number }>,
  );
  expect((await readPixel(page, 32, 32))?.a).toBe(255);
});
