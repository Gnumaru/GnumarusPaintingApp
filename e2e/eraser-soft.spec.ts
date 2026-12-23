import { expect, test } from "@playwright/test";
import {
  layerScreenTarget,
  loadBlankProject,
  readPixel,
  setBrushColor,
  stubPenPointerCapture,
} from "./e2e-helpers";

async function paintBlackSurface(page: import("@playwright/test").Page, size: number): Promise<void> {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, size);
  await page.evaluate(() => {
    const root = window as unknown as {
      __gnumarus?: { engine?: { setBackgroundMode(mode: string): void; setBackgroundColor(hex: string): void } };
    };
    root.__gnumarus?.engine?.setBackgroundMode("solid");
    root.__gnumarus?.engine?.setBackgroundColor("#ffffff");
  });
  const options = page.locator('gnumarus-shell [data-testid="tool-options"]');
  await options.locator("#brushPreset").selectOption("Pixel Hard");
  await setBrushColor(page, "#000000");
  await page.evaluate(() => {
    const root = window as unknown as {
      __gnumarus?: { engine?: { setShapeFilled(filled: boolean): void; commitShapeRect(x0: number, y0: number, x1: number, y1: number): boolean } };
    };
    root.__gnumarus?.engine?.setShapeFilled(true);
    root.__gnumarus?.engine?.commitShapeRect(0, 0, 511, 511);
  });
  expect(await readPixel(page, 16, 16)).toEqual({ r: 0, g: 0, b: 0, a: 255 });
  await options.locator("#brushPreset").selectOption("Eraser Soft");
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { shell?: { setBrushSize(size: number): void } } };
    root.__gnumarus?.shell?.setBrushSize(200);
  });
}

test("Eraser Soft preset maps pen pressure to size and opacity as a full-soft wash @recent", async ({ page }) => {
  await paintBlackSurface(page, 512);
  const options = page.locator('gnumarus-shell [data-testid="tool-options"]');
  await expect(options.locator("select#pressureResponse")).toHaveValue("size+opacity");
  await expect(options.locator("select#pressureSizeCurve")).toHaveValue("soft");
  await expect(options.locator("select#pressureAlphaCurve")).toHaveValue("linear");
  await expect(options.locator("input#brushFlow")).toHaveValue("100");
  await expect(options.locator("input#brushSpacing")).toHaveValue("10");
  await expect(options.locator("input#brushHardness")).toHaveValue("0");
  await expect(options.locator("input#accumulate")).not.toBeChecked();
  await expect(options.locator("select#brushPreset")).toHaveValue("Eraser Soft");
});

test("Eraser Soft 100% mouse dab erases fully with a smooth Gaussian-like falloff @recent", async ({ page }) => {
  await paintBlackSurface(page, 512);
  const center = await layerScreenTarget(page, 256, 256);
  await page.mouse.move(center.x, center.y);
  await page.mouse.down();
  await page.mouse.up();
  const centerAlpha = (await readPixel(page, 256, 256))?.a ?? 255;
  expect(centerAlpha).toBeLessThanOrEqual(2);
  const alphaAt = async (dx: number): Promise<number> => (await readPixel(page, 256 + dx, 256))?.a ?? -1;
  // Full erase at the center, smooth falloff through the middle, zero
  // elliptical solid plateau, and untouched black past the size-200 radius.
  const a20 = await alphaAt(20);
  const a40 = await alphaAt(40);
  const a50 = await alphaAt(50);
  const a60 = await alphaAt(60);
  const a75 = await alphaAt(75);
  const a110 = await alphaAt(110);
  expect(a20).toBeGreaterThan(25);
  expect(a20).toBeLessThan(85);
  expect(a40).toBeGreaterThan(120);
  expect(a40).toBeLessThan(170);
  expect(a50).toBeGreaterThan(165);
  expect(a50).toBeLessThan(210);
  expect(a60).toBeGreaterThan(195);
  expect(a60).toBeLessThan(235);
  expect(a75).toBeGreaterThan(230);
  expect(a75).toBeLessThan(252);
  expect(a110).toBe(255);
  expect(a20).toBeLessThan(a40);
  expect(a40).toBeLessThan(a50);
  expect(a50).toBeLessThan(a60);
  expect(a60).toBeLessThan(a75);
  expect(a75).toBeLessThan(a110);
});

test("Eraser Soft low-pressure pen stroke erases partially without accumulating to full opacity @recent", async ({ page }) => {
  await paintBlackSurface(page, 512);
  await stubPenPointerCapture(page);
  const radius = 220;
  const points: Array<{ x: number; y: number }> = [];
  for (let index = 0; index < 24; index += 1) {
    const angle = (index / 24) * Math.PI * 2;
    points.push(
      await layerScreenTarget(
        page,
        256 + Math.round(radius * Math.cos(angle)),
        256 + Math.round(radius * Math.sin(angle)),
      ),
    );
  }
  await page.evaluate(
    (circle: Array<{ x: number; y: number }>) => {
      const root = document.querySelector("gnumarus-shell")?.shadowRoot ?? null;
      const target = root?.querySelector("canvas") as HTMLCanvasElement | null;
      if (target === null) {
        throw new Error("canvas is missing");
      }
      const send = (type: string, point: { x: number; y: number }, pressure: number): void => {
        target.dispatchEvent(
          new PointerEvent(type, {
            pointerId: 17,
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
      send("pointerdown", circle[0]!, 0.4);
      for (let index = 1; index < circle.length; index += 1) {
        send("pointermove", circle[index]!, 0.4);
      }
      const last = circle[circle.length - 1]!;
      send("pointerup", last, 0.4);
    },
    points,
  );
  // At ~0.4 pressure the single-stroke ceiling is ~40% erase (alpha ~153)
  // everywhere on the ring; overlapping dabs must never push it toward 0.
  const ringSamples: number[] = [];
  for (let index = 0; index < 24; index += 1) {
    const angle = (index / 24) * Math.PI * 2;
    const px = 256 + Math.round(radius * Math.cos(angle));
    const py = 256 + Math.round(radius * Math.sin(angle));
    const alphas: number[] = [];
    for (let dy = -2; dy <= 2; dy += 1) {
      for (let dx = -2; dx <= 2; dx += 1) {
        alphas.push((await readPixel(page, px + dx, py + dy))?.a ?? 255);
      }
    }
    ringSamples.push(Math.min(...alphas));
  }
  const minRingAlpha = Math.min(...ringSamples);
  const maxRingAlpha = Math.max(...ringSamples);
  // Not saturated to transparent: stays near the pressure opacity ceiling.
  expect(minRingAlpha).toBeGreaterThan(125);
  expect(maxRingAlpha).toBeLessThan(195);
  // Center dab path center is partially erased (not untouched, not fully erased).
  const pathCenter = (await readPixel(page, 256 + radius, 256))?.a ?? 255;
  expect(pathCenter).toBeGreaterThan(130);
  expect(pathCenter).toBeLessThan(180);
});

test("Eraser Soft single self-crossing stroke has no visible dabs or cross tunneling @recent", async ({ page }) => {
  await paintBlackSurface(page, 512);
  await stubPenPointerCapture(page);
  const waypoints = await Promise.all(
    [
      [100, 300],
      [420, 300],
      [420, 120],
      [260, 120],
      [260, 380],
    ].map(([x, y]) => layerScreenTarget(page, x!, y!)),
  );
  await page.evaluate((vertices: Array<{ x: number; y: number }>) => {
    const root = document.querySelector("gnumarus-shell")?.shadowRoot ?? null;
    const target = root?.querySelector("canvas") as HTMLCanvasElement | null;
    if (target === null) {
      throw new Error("canvas is missing");
    }
    const send = (type: string, point: { x: number; y: number }, pressure: number): void => {
      target.dispatchEvent(
        new PointerEvent(type, {
          pointerId: 19,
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
    const dense: Array<{ x: number; y: number }> = [{ ...vertices[0]! }];
    for (let index = 1; index < vertices.length; index += 1) {
      const from = vertices[index - 1]!;
      const to = vertices[index]!;
      const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 3));
      for (let step = 1; step <= steps; step += 1) {
        const t = step / steps;
        dense.push({ x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t });
      }
    }
    send("pointerdown", dense[0]!, 0.75);
    for (let index = 1; index < dense.length; index += 1) {
      send("pointermove", dense[index]!, 0.75);
    }
    send("pointerup", dense[dense.length - 1]!, 0.75);
  }, waypoints);

  const horizontal: number[] = [];
  for (let x = 120; x <= 400; x += 2) {
    horizontal.push((await readPixel(page, x, 300))?.a ?? -1);
  }
  const vertical: number[] = [];
  for (let y = 140; y <= 360; y += 2) {
    vertical.push((await readPixel(page, 260, y))?.a ?? -1);
  }
  const crossing = (await readPixel(page, 260, 300))?.a ?? -1;
  // 0.75 pressure caps the single-stroke wash at ~25% remaining layer alpha.
  expect(crossing).toBeGreaterThan(55);
  expect(crossing).toBeLessThan(75);
  // Saturated wash accumulation fills the gaps between 10%-spaced soft dabs:
  // the arm tone stays flat instead of scalloping, and the self-crossing
  // stays at the same ceiling instead of forming a cross/Grille pattern.
  const all = [...horizontal, ...vertical];
  expect(Math.min(...all)).toBeGreaterThan(55);
  expect(Math.max(...all)).toBeLessThan(75);
  expect(Math.max(...all) - Math.min(...all)).toBeLessThanOrEqual(4);
  expect(Math.max(...horizontal) - Math.min(...horizontal)).toBeLessThanOrEqual(4);
  expect(Math.max(...vertical) - Math.min(...vertical)).toBeLessThanOrEqual(4);
  expect(Math.abs(crossing - horizontal[Math.floor(horizontal.length / 2)]!)).toBeLessThanOrEqual(3);
  // The whole interior around the crossing stays flat (no dab-grid / cross
  // tunneling pattern from max-combining two periodic dab chains).
  const overlap: number[] = [];
  for (let y = 280; y <= 320; y += 10) {
    for (let x = 240; x <= 280; x += 10) {
      overlap.push((await readPixel(page, x, y))?.a ?? -1);
    }
  }
  expect(Math.min(...overlap)).toBeGreaterThan(55);
  expect(Math.max(...overlap)).toBeLessThan(75);
  expect(Math.max(...overlap) - Math.min(...overlap)).toBeLessThanOrEqual(4);
});
