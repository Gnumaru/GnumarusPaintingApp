import { expect, test } from "@playwright/test";
import { layerPixelToScreen } from "../src/canvas/GnumarusViewportMath";
import { getViewState, layerScreenTarget, layerToScreen, loadBlankProject, openPicker, paintedPixelCount, readBox, readPixel, selectTool, setBrushColor, shapePreviewPixels, shapePreviewVisible, stubProjectDirectory } from "./e2e-helpers";

test("line tool draws two-click segments with the active brush", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await page.evaluate(() => {
    const root = window as unknown as {
      __gnumarus?: {
        engine?: {
          loadProject(
            width: number,
            height: number,
            inputs: Array<{
              id: string;
              name: string;
              visible: boolean;
              opacity: number;
              width: number;
              height: number;
              buffer: Uint8ClampedArray;
              transform: { x: number; y: number; rotation: number; flipX: boolean; flipY: boolean; scaleX: number; scaleY: number; skewX: number; skewY: number; rotationX: number; rotationY: number };
            }>,
          ): void;
        };
      };
    };
    root.__gnumarus?.engine?.loadProject(64, 64, [
      {
        id: "tiny",
        name: "Tiny",
        visible: true,
        opacity: 1,
        width: 8,
        height: 8,
        buffer: new Uint8ClampedArray(8 * 8 * 4),
        transform: { x: 0, y: 0, rotation: 0, flipX: false, flipY: false, scaleX: 1, scaleY: 1, skewX: 0, skewY: 0, rotationX: 0, rotationY: 0 },
      },
    ]);
  });
  await setBrushColor(page, "#ff0000");
  await selectTool(page, 'Line');
  const options = page.locator('gnumarus-shell [data-testid="tool-options"]');
  await expect(options).toContainText("Brush size");
  await expect(options).toContainText("Anti-aliasing");
  await page.locator('gnumarus-shell [aria-label="Line options"] select#brushPreset').selectOption("Pixel Hard");
  await page.locator("gnumarus-shell input#brushSize").fill("1");
  await expect(page.locator("gnumarus-shell input#brushSize")).toHaveValue("1");
  const canvas = page.locator("gnumarus-shell canvas");
  const box = await canvas.boundingBox();
  if (box === null) {
    throw new Error("canvas has no bounding box");
  }
  const clickAt = async (lx: number, ly: number): Promise<void> => {
    const state = await getViewState(page);
    const target = layerPixelToScreen(
      lx,
      ly,
      { left: box.x, top: box.y, width: box.width, height: box.height },
      8,
      8,
      { zoom: state.zoom, panX: state.panX, panY: state.panY, rotation: state.rotation, flipX: false, flipY: false },
      { x: 0, y: 0, rotation: 0, flipX: false, flipY: false, scaleX: 1, scaleY: 1, skewX: 0, skewY: 0, rotationX: 0, rotationY: 0 },
    );
    await page.mouse.click(target.x, target.y);
  };
  await clickAt(1, 1);
  expect(await readPixel(page, 1, 1)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  await clickAt(6, 1);
  expect(await readPixel(page, 1, 1)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await readPixel(page, 6, 1)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await readPixel(page, 3, 1)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await readPixel(page, 3, 3)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  await page.keyboard.press("Control+z");
  expect(await readPixel(page, 1, 1)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  await page.locator("gnumarus-shell input#brushAntialias").check();
  await expect(page.locator("gnumarus-shell")).toContainText("Brush anti-aliasing: on");
  await clickAt(0, 0);
  await clickAt(7, 7);
  expect(await readPixel(page, 3, 3)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  const edge = await readPixel(page, 3, 4);
  expect(edge).not.toBeNull();
  expect(edge!.r).toBe(255);
  expect(edge!.a).toBeGreaterThan(0);
  expect(edge!.a).toBeLessThan(255);
  await page.keyboard.press("n");
  await expect(page.locator("gnumarus-shell")).toContainText("line");
});

test("line tool paints with soft tips and textured presets @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await setBrushColor(page, "#ff0000");
  await selectTool(page, 'Line');
  // A soft tip feathers the line edges like a brush stroke does.
  await page.locator('gnumarus-shell [aria-label="Line options"] select#brushPreset').selectOption("Soft Round");
  await page.locator("gnumarus-shell input#brushSize").fill("8");
  const canvas = page.locator("gnumarus-shell canvas");
  const box = await canvas.boundingBox();
  if (box === null) {
    throw new Error("canvas has no bounding box");
  }
  const clickAt = async (lx: number, ly: number): Promise<void> => {
    const state = await getViewState(page);
    const target = layerPixelToScreen(
      lx, ly,
      { left: box.x, top: box.y, width: box.width, height: box.height },
      64, 64,
      { zoom: state.zoom, panX: state.panX, panY: state.panY, rotation: state.rotation, flipX: false, flipY: false },
      { x: 0, y: 0, rotation: 0, flipX: false, flipY: false, scaleX: 1, scaleY: 1, skewX: 0, skewY: 0, rotationX: 0, rotationY: 0 },
    );
    await page.mouse.click(target.x, target.y);
  };
  await clickAt(20, 32);
  await clickAt(44, 32);
  expect(await readPixel(page, 32, 32)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  let feathered = false;
  for (let y = 24; y < 32; y += 1) {
    const pixel = await readPixel(page, 32, y);
    if (pixel !== null && pixel.r === 255 && pixel.a > 0 && pixel.a < 255) {
      feathered = true;
      break;
    }
  }
  expect(feathered).toBe(true);
  // A spray preset dithers the line instead of laying flat color.
  await page.locator('gnumarus-shell [aria-label="Line options"] select#brushPreset').selectOption("Pixel Spray");
  await clickAt(20, 40);
  await clickAt(44, 40);
  let painted = 0;
  let empty = 0;
  for (let x = 20; x <= 44; x += 1) {
    const pixel = await readPixel(page, x, 40);
    if (pixel !== null && pixel.a > 0) {
      painted += 1;
    } else {
      empty += 1;
    }
  }
  expect(painted).toBeGreaterThan(0);
  expect(empty).toBeGreaterThan(0);
});

test("line tool chains segments until Enter or Escape @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await page.evaluate(() => {
    const root = window as unknown as {
      __gnumarus?: {
        engine?: {
          loadProject(
            width: number,
            height: number,
            inputs: Array<{
              id: string;
              name: string;
              visible: boolean;
              opacity: number;
              width: number;
              height: number;
              buffer: Uint8ClampedArray;
              transform: { x: number; y: number; rotation: number; flipX: boolean; flipY: boolean; scaleX: number; scaleY: number; skewX: number; skewY: number; rotationX: number; rotationY: number };
            }>,
          ): void;
        };
      };
    };
    root.__gnumarus?.engine?.loadProject(64, 64, [
      {
        id: "tiny",
        name: "Tiny",
        visible: true,
        opacity: 1,
        width: 8,
        height: 8,
        buffer: new Uint8ClampedArray(8 * 8 * 4),
        transform: { x: 0, y: 0, rotation: 0, flipX: false, flipY: false, scaleX: 1, scaleY: 1, skewX: 0, skewY: 0, rotationX: 0, rotationY: 0 },
      },
    ]);
  });
  await setBrushColor(page, "#ff0000");
  await selectTool(page, 'Line');
  await page.locator('gnumarus-shell [aria-label="Line options"] select#brushPreset').selectOption("Pixel Hard");
  await page.locator("gnumarus-shell input#brushSize").fill("1");
  const canvas = page.locator("gnumarus-shell canvas");
  const box = await canvas.boundingBox();
  if (box === null) {
    throw new Error("canvas has no bounding box");
  }
  const clickAt = async (lx: number, ly: number): Promise<void> => {
    const state = await getViewState(page);
    const target = layerPixelToScreen(
      lx,
      ly,
      { left: box.x, top: box.y, width: box.width, height: box.height },
      8,
      8,
      { zoom: state.zoom, panX: state.panX, panY: state.panY, rotation: state.rotation, flipX: false, flipY: false },
      { x: 0, y: 0, rotation: 0, flipX: false, flipY: false, scaleX: 1, scaleY: 1, skewX: 0, skewY: 0, rotationX: 0, rotationY: 0 },
    );
    await page.mouse.click(target.x, target.y);
  };
  // First click only arms; the next two clicks paint a chained corner.
  await clickAt(1, 1);
  await expect(page.locator("gnumarus-shell")).toContainText("Line: click to add points, Enter or Esc to finish");
  expect(await readPixel(page, 1, 1)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  await clickAt(6, 1);
  expect(await readPixel(page, 3, 1)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  await clickAt(6, 6);
  expect(await readPixel(page, 6, 3)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  // Enter ends the chain keeping the paint; the next click only arms.
  await page.keyboard.press("Enter");
  await clickAt(1, 6);
  expect(await readPixel(page, 1, 6)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  expect(await readPixel(page, 6, 3)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  await clickAt(4, 6);
  expect(await readPixel(page, 2, 6)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  // Escape ends the chain too, without touching committed paint.
  await page.keyboard.press("Escape");
  await clickAt(0, 7);
  expect(await readPixel(page, 0, 7)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  expect(await readPixel(page, 2, 6)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  // Undo removes the last committed segment first.
  await page.keyboard.press("Control+z");
  expect(await readPixel(page, 2, 6)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  expect(await readPixel(page, 6, 3)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
});

test("bucket fill closes small gaps instead of leaking @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const canvas = page.locator("gnumarus-shell canvas");
  const box = await canvas.boundingBox();
  if (box === null) {
    throw new Error("canvas has no bounding box");
  }
  const clickAt = async (lx: number, ly: number): Promise<void> => {
    const state = await getViewState(page);
    const target = layerPixelToScreen(
      lx,
      ly,
      { left: box.x, top: box.y, width: box.width, height: box.height },
      64,
      64,
      { zoom: state.zoom, panX: state.panX, panY: state.panY, rotation: state.rotation, flipX: false, flipY: false },
      { x: 0, y: 0, rotation: 0, flipX: false, flipY: false, scaleX: 1, scaleY: 1, skewX: 0, skewY: 0, rotationX: 0, rotationY: 0 },
    );
    await page.mouse.click(target.x, target.y);
  };
  // Black 1px box (20,20)-(43,43) with a 2px gap on the top edge.
  await setBrushColor(page, "#000000");
  await selectTool(page, "Line");
  await page.locator('gnumarus-shell [aria-label="Line options"] select#brushPreset').selectOption("Pixel Hard");
  await page.locator("gnumarus-shell input#brushSize").fill("1");
  await clickAt(20, 20);
  await clickAt(29, 20);
  // Disarm before the gap so the chained stroke does not bridge it.
  await page.keyboard.press("Escape");
  await clickAt(32, 20);
  await clickAt(43, 20);
  await clickAt(43, 43);
  await clickAt(20, 43);
  await clickAt(20, 20);
  await selectTool(page, "Bucket fill");
  const gap = page.locator('gnumarus-shell [aria-label="Bucket options"] input#bucketGap');
  await expect(gap).toHaveValue("0");
  await setBrushColor(page, "#ff0000");
  // Default (0): the fill leaks through the gap.
  await clickAt(32, 32);
  expect(await readPixel(page, 32, 32)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await readPixel(page, 32, 10)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  await page.keyboard.press("Control+z");
  expect(await readPixel(page, 32, 10)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  // Closed gaps contain the fill; the bridge itself stays unpainted.
  await gap.fill("2");
  await expect(page.locator("gnumarus-shell")).toContainText("Close gaps: 2");
  await clickAt(32, 32);
  expect(await readPixel(page, 32, 32)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await readPixel(page, 32, 10)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  expect(await readPixel(page, 30, 20)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  expect(await readPixel(page, 31, 20)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  // The gap size survives save and reopen.
  const project = await stubProjectDirectory(page);
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Save Project", exact: true }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Saved to MockProject");
  const saved = await project.writtenProject();
  expect(saved).not.toBeNull();
  const meta = JSON.parse(saved as string) as { toolOptions?: { bucketGapSize?: number } };
  expect(meta.toolOptions?.bucketGapSize).toBe(2);
  await gap.fill("0");
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Open Project", exact: true }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Opened MockProject");
  await expect(gap).toHaveValue("2");
});

test("brush and line previews follow the mouse", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  const previewState = (): Promise<{ brush: string; line: string }> =>
    page.evaluate(() => {
      const root = document.querySelector("gnumarus-shell")?.shadowRoot;
      const host = root?.getElementById("canvasHost") ?? null;
      const brush = host?.querySelector('[data-testid="brush-preview"]') as HTMLElement | null;
      const line = host?.querySelector('[data-testid="line-preview"]') as SVGSVGElement | null;
      return { brush: brush?.style.display ?? "missing", line: line?.style.display ?? "missing" };
    });
  const canvas = page.locator("gnumarus-shell canvas");
  const box = await canvas.boundingBox();
  if (box === null) {
    throw new Error("canvas has no bounding box");
  }
  await page.getByRole("button", { name: "Brush", exact: true }).click();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await expect.poll(() => previewState().then((state) => state.brush)).toBe("block");
  const tipSize = await page.evaluate(() => {
    const root = document.querySelector("gnumarus-shell")?.shadowRoot;
    const tip = root?.getElementById("canvasHost")?.querySelector('[data-testid="brush-preview"]') as HTMLElement | null;
    return { w: tip?.style.width ?? "", radius: tip?.style.borderRadius ?? "" };
  });
  expect(tipSize.w).not.toBe("");
  expect(tipSize.radius).toBe("50%");
  await selectTool(page, 'Line');
  await expect(page.locator('gnumarus-shell [data-testid="tool-options"]')).toContainText("Brush size");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await expect.poll(() => previewState().then((state) => state.brush)).toBe("block");
  const state = await getViewState(page);
  const target = layerPixelToScreen(
    2,
    2,
    { left: box.x, top: box.y, width: box.width, height: box.height },
    64,
    64,
    { zoom: state.zoom, panX: state.panX, panY: state.panY, rotation: state.rotation, flipX: false, flipY: false },
    { x: 0, y: 0, rotation: 0, flipX: false, flipY: false, scaleX: 1, scaleY: 1, skewX: 0, skewY: 0, rotationX: 0, rotationY: 0 },
  );
  await page.mouse.click(target.x, target.y);
  await page.mouse.move(target.x + 40, target.y);
  // The rubber line is a pixel raster now, not an SVG overlay.
  await expect.poll(() => shapePreviewVisible(page)).toBe(true);
  await page.keyboard.press("Escape");
  await expect.poll(() => shapePreviewVisible(page)).toBe(false);
  expect(await paintedPixelCount(page)).toBe(0);
});

test("brush anti-aliasing smooths diagonal edges", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await page.evaluate(() => {
    const root = window as unknown as {
      __gnumarus?: {
        engine?: {
          loadProject(
            width: number,
            height: number,
            inputs: Array<{
              id: string;
              name: string;
              visible: boolean;
              opacity: number;
              width: number;
              height: number;
              buffer: Uint8ClampedArray;
              transform: { x: number; y: number; rotation: number; flipX: boolean; flipY: boolean; scaleX: number; scaleY: number; skewX: number; skewY: number; rotationX: number; rotationY: number };
            }>,
          ): void;
        };
      };
    };
    root.__gnumarus?.engine?.loadProject(64, 64, [
      {
        id: "tiny",
        name: "Tiny",
        visible: true,
        opacity: 1,
        width: 8,
        height: 8,
        buffer: new Uint8ClampedArray(8 * 8 * 4),
        transform: { x: 0, y: 0, rotation: 0, flipX: false, flipY: false, scaleX: 1, scaleY: 1, skewX: 0, skewY: 0, rotationX: 0, rotationY: 0 },
      },
    ]);
  });
  await setBrushColor(page, "#ff0000");
  await page.getByRole("button", { name: "Brush", exact: true }).click();
  await page.locator('gnumarus-shell [aria-label="Brush options"] select#brushPreset').selectOption("Pixel Hard");
  await expect(page.locator('gnumarus-shell [data-testid="tool-options"]')).toContainText("Anti-aliasing");
  const flagOf = (): Promise<boolean> =>
    page.evaluate(() => {
      const root = window as unknown as { __gnumarus?: { engine?: { getBrushAntialias(): boolean } } };
      return root.__gnumarus?.engine?.getBrushAntialias() ?? true;
    });
  expect(await flagOf()).toBe(false);
  const canvas = page.locator("gnumarus-shell canvas");
  const box = await canvas.boundingBox();
  if (box === null) {
    throw new Error("canvas has no bounding box");
  }
  const dragDiagonal = async (): Promise<void> => {
    const state = await getViewState(page);
    const rect = { left: box.x, top: box.y, width: box.width, height: box.height };
    const view = { zoom: state.zoom, panX: state.panX, panY: state.panY, rotation: state.rotation, flipX: false, flipY: false };
    const layer = { x: 0, y: 0, rotation: 0, flipX: false, flipY: false, scaleX: 1, scaleY: 1, skewX: 0, skewY: 0, rotationX: 0, rotationY: 0 };
    const start = layerPixelToScreen(1, 1, rect, 8, 8, view, layer);
    const end = layerPixelToScreen(6, 6, rect, 8, 8, view, layer);
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(end.x, end.y, { steps: 8 });
    await page.mouse.up();
  };
  await dragDiagonal();
  expect(await readPixel(page, 1, 1)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await readPixel(page, 2, 1)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  await page.keyboard.press("Delete");
  expect(await readPixel(page, 1, 1)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  await page.locator("gnumarus-shell input#brushAntialias").check();
  await expect(page.locator("gnumarus-shell")).toContainText("Brush anti-aliasing: on");
  expect(await flagOf()).toBe(true);
  await dragDiagonal();
  expect(await readPixel(page, 1, 1)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  const soft = await readPixel(page, 2, 1);
  expect(soft).not.toBeNull();
  expect(soft!.r).toBe(255);
  expect(soft!.a).toBeGreaterThan(0);
  expect(soft!.a).toBeLessThan(255);
  await page.keyboard.press("n");
  await expect(page.locator("gnumarus-shell")).toContainText("line");
});

test("Delete resets the current cell texture to zeros", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const canvas = page.locator("gnumarus-shell canvas");
  const box = await canvas.boundingBox();
  if (box === null) {
    throw new Error("canvas has no bounding box");
  }
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  expect(await readPixel(page, 32, 32)).toEqual({ r: 0, g: 0, b: 0, a: 255 });
  const row = page.locator('gnumarus-shell [data-layer-id="layer0"]');
  await row.locator(".layer-name").dblclick();
  const renameInput = row.locator("input.layer-rename");
  await expect(renameInput).toBeVisible();
  await renameInput.press("Delete");
  expect(await readPixel(page, 32, 32)).toEqual({ r: 0, g: 0, b: 0, a: 255 });
  await page.keyboard.press("Escape");
  await row.getByRole("button", { name: "Lock red channel" }).click();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await page.keyboard.press("Delete");
  expect(await readPixel(page, 32, 32)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  await page.keyboard.press("Control+z");
  expect(await readPixel(page, 32, 32)).toEqual({ r: 0, g: 0, b: 0, a: 255 });
});

test("curve tool draws cubic beziers with four clicks", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await page.evaluate(() => {
    const root = window as unknown as {
      __gnumarus?: {
        engine?: {
          loadProject(
            width: number,
            height: number,
            inputs: Array<{
              id: string;
              name: string;
              visible: boolean;
              opacity: number;
              width: number;
              height: number;
              buffer: Uint8ClampedArray;
              transform: { x: number; y: number; rotation: number; flipX: boolean; flipY: boolean; scaleX: number; scaleY: number; skewX: number; skewY: number; rotationX: number; rotationY: number };
            }>,
          ): void;
        };
      };
    };
    root.__gnumarus?.engine?.loadProject(64, 64, [
      {
        id: "tiny",
        name: "Tiny",
        visible: true,
        opacity: 1,
        width: 8,
        height: 8,
        buffer: new Uint8ClampedArray(8 * 8 * 4),
        transform: { x: 0, y: 0, rotation: 0, flipX: false, flipY: false, scaleX: 1, scaleY: 1, skewX: 0, skewY: 0, rotationX: 0, rotationY: 0 },
      },
    ]);
  });
  await setBrushColor(page, "#ff0000");
  await selectTool(page, 'Curve');
  await expect(page.locator('gnumarus-shell [data-testid="tool-options"]')).toContainText("Brush size");
  await expect(page.locator('gnumarus-shell [data-testid="tool-options"]')).toContainText("Anti-aliasing");
  await page.locator('gnumarus-shell [aria-label="Curve options"] select#brushPreset').selectOption("Pixel Hard");
  await page.locator("gnumarus-shell input#brushSize").fill("1");
  await expect(page.locator("gnumarus-shell input#brushSize")).toHaveValue("1");
  const phaseOf = (): Promise<string> =>
    page.evaluate(() => {
      const root = window as unknown as { __gnumarus?: { engine?: { getCurvePhase(): string } } };
      return root.__gnumarus?.engine?.getCurvePhase() ?? "missing";
    });
  const rasterVisible = (): Promise<boolean> =>
    page.evaluate(() => {
      const root = window as unknown as { __gnumarus?: { engine?: { isShapePreviewVisible(): boolean } } };
      return root.__gnumarus?.engine?.isShapePreviewVisible() ?? false;
    });
  const canvas = page.locator("gnumarus-shell canvas");
  const box = await canvas.boundingBox();
  if (box === null) {
    throw new Error("canvas has no bounding box");
  }
  const toScreen = async (lx: number, ly: number): Promise<{ x: number; y: number }> => {
    const state = await getViewState(page);
    return layerPixelToScreen(
      lx,
      ly,
      { left: box.x, top: box.y, width: box.width, height: box.height },
      8,
      8,
      { zoom: state.zoom, panX: state.panX, panY: state.panY, rotation: state.rotation, flipX: false, flipY: false },
      { x: 0, y: 0, rotation: 0, flipX: false, flipY: false, scaleX: 1, scaleY: 1, skewX: 0, skewY: 0, rotationX: 0, rotationY: 0 },
    );
  };
  expect(await phaseOf()).toBe("idle");
  const start = await toScreen(1, 4);
  const end = await toScreen(6, 4);
  const c1 = await toScreen(2, 1);
  const c2 = await toScreen(5, 6);
  await page.mouse.click(start.x, start.y);
  expect(await phaseOf()).toBe("awaitP3");
  await page.mouse.click(end.x, end.y);
  expect(await phaseOf()).toBe("awaitC1");
  expect(await rasterVisible()).toBe(true);
  await page.mouse.click(c1.x, c1.y);
  expect(await phaseOf()).toBe("awaitC2");
  await page.mouse.click(c2.x, c2.y);
  // After committing, the next segment immediately starts at the old end.
  expect(await phaseOf()).toBe("awaitP3");
  expect(await rasterVisible()).toBe(true);
  expect(await readPixel(page, 1, 4)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await readPixel(page, 6, 4)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  const apex = [await readPixel(page, 3, 3), await readPixel(page, 4, 3)];
  expect(apex.some((pixel) => pixel !== null && pixel.r === 255 && pixel.a === 255)).toBe(true);
  expect(await readPixel(page, 0, 0)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  await page.keyboard.press("Escape");
  expect(await phaseOf()).toBe("idle");
  expect(await rasterVisible()).toBe(false);
  await page.keyboard.press("Control+z");
  expect(await readPixel(page, 1, 4)).toEqual({ r: 0, g: 0, b: 0, a: 0 });

  // Cancelling mid-segment discards the pending curve without painting.
  const restart = await toScreen(1, 1);
  const reend = await toScreen(6, 1);
  await page.mouse.click(restart.x, restart.y);
  await page.mouse.click(reend.x, reend.y);
  await page.mouse.click(c1.x, c1.y);
  expect(await phaseOf()).toBe("awaitC2");
  await page.keyboard.press("Escape");
  expect(await phaseOf()).toBe("idle");
  expect(await readPixel(page, 1, 1)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  await page.keyboard.press("c");
  await expect(page.locator("gnumarus-shell")).toContainText("curve");
  await page.keyboard.press("b");
  await expect(page.locator("gnumarus-shell")).toContainText("brush");
});

test("brush and line widths accept floats with AA-dependent rounding", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await page.evaluate(() => {
    const root = window as unknown as {
      __gnumarus?: {
        engine?: {
          loadProject(
            width: number,
            height: number,
            inputs: Array<{
              id: string;
              name: string;
              visible: boolean;
              opacity: number;
              width: number;
              height: number;
              buffer: Uint8ClampedArray;
              transform: { x: number; y: number; rotation: number; flipX: boolean; flipY: boolean; scaleX: number; scaleY: number; skewX: number; skewY: number; rotationX: number; rotationY: number };
            }>,
          ): void;
        };
      };
    };
    root.__gnumarus?.engine?.loadProject(64, 64, [
      {
        id: "tiny",
        name: "Tiny",
        visible: true,
        opacity: 1,
        width: 8,
        height: 8,
        buffer: new Uint8ClampedArray(8 * 8 * 4),
        transform: { x: 0, y: 0, rotation: 0, flipX: false, flipY: false, scaleX: 1, scaleY: 1, skewX: 0, skewY: 0, rotationX: 0, rotationY: 0 },
      },
    ]);
  });
  await setBrushColor(page, "#ff0000");
  await page.getByRole("button", { name: "Brush", exact: true }).click();
  await page.locator('gnumarus-shell [aria-label="Brush options"] select#brushPreset').selectOption("Pixel Hard");
  await page.locator("gnumarus-shell select#brushShape").selectOption("square");
  const brushOf = (): Promise<number> =>
    page.evaluate(() => {
      const root = window as unknown as { __gnumarus?: { engine?: { getBrushSize(): number } } };
      return root.__gnumarus?.engine?.getBrushSize() ?? 0;
    });
  await page.locator("gnumarus-shell input#brushSize").fill("0");
  expect(await brushOf()).toBeCloseTo(0.1, 5);
  await expect(page.locator("gnumarus-shell")).toContainText("Brush size: 0.1");
  await page.locator("gnumarus-shell input#brushSize").fill("1.5");
  expect(await brushOf()).toBeCloseTo(1.5, 5);
  await expect(page.locator("gnumarus-shell")).toContainText("Brush size: 0.1 – 1.5");
  const canvas = page.locator("gnumarus-shell canvas");
  const box = await canvas.boundingBox();
  if (box === null) {
    throw new Error("canvas has no bounding box");
  }
  const clickAt = async (lx: number, ly: number): Promise<void> => {
    const state = await getViewState(page);
    const target = layerPixelToScreen(
      lx,
      ly,
      { left: box.x, top: box.y, width: box.width, height: box.height },
      8,
      8,
      { zoom: state.zoom, panX: state.panX, panY: state.panY, rotation: state.rotation, flipX: false, flipY: false },
      { x: 0, y: 0, rotation: 0, flipX: false, flipY: false, scaleX: 1, scaleY: 1, skewX: 0, skewY: 0, rotationX: 0, rotationY: 0 },
    );
    await page.mouse.click(target.x, target.y);
  };
  await expect(page.locator("gnumarus-shell input#brushAntialias")).not.toBeChecked();
  await clickAt(4, 4);
  expect(await readPixel(page, 5, 5)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  await page.keyboard.press("Delete");
  await page.locator("gnumarus-shell input#brushAntialias").check();
  await clickAt(4, 4);
  const soft = await readPixel(page, 5, 5);
  expect(soft).not.toBeNull();
  expect(soft!.r).toBe(255);
  expect(soft!.a).toBeGreaterThan(0);
  expect(soft!.a).toBeLessThan(255);
  await selectTool(page, 'Line');
  await page.locator("gnumarus-shell input#brushSize").fill("1.5");
  expect(await brushOf()).toBeCloseTo(1.5, 5);
  await expect(page.locator("gnumarus-shell")).toContainText("Brush size");
});

test("hsv triangle and hue ring edit the color in any model", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  const picker = await openPicker(page, "brushColor");
  const wheel = picker.locator('[data-testid="hsv-wheel"]');
  const ring = picker.locator('[data-testid="hsv-ring"]');
  const triangle = picker.locator('[data-testid="hsv-triangle"]');
  await expect(wheel).toBeVisible();
  await picker.locator("select#modelSelect").selectOption("rgb");
  await expect(ring).toBeVisible();
  await expect(triangle).toBeVisible();
  await picker.locator("#hexInput").fill("#ff0000");
  await picker.locator("select#modelSelect").selectOption("hsv");
  await expect(picker.getByLabel("Hue", { exact: true })).toHaveValue("0.0");
  await expect(picker.getByLabel("Saturation", { exact: true })).toHaveValue("100.0");
  await expect(picker.getByLabel("Value", { exact: true })).toHaveValue("100.0");
  await picker.locator("select#modelSelect").selectOption("rgb");
  await picker.getByLabel("Alpha", { exact: true }).fill("128");
  await expect(page.locator("gnumarus-shell")).toContainText("#ff000080");
  await picker.locator("select#modelSelect").selectOption("hsv");
  const ringBox = await ring.boundingBox();
  if (ringBox === null) {
    throw new Error("hue ring has no bounding box");
  }
  await page.mouse.click(ringBox.x + ringBox.width * 0.9, ringBox.y + ringBox.height / 2);
  expect(Number(await picker.getByLabel("Hue", { exact: true }).inputValue())).toBeCloseTo(90, 0);
  await expect(picker.getByLabel("Saturation", { exact: true })).toHaveValue("100.0");
  await expect(picker.getByLabel("Value", { exact: true })).toHaveValue("100.0");
  await expect(picker.locator("#hexInput")).toHaveValue("#80ff0080");
  await picker.locator("select#modelSelect").selectOption("rgb");
  await picker.getByLabel("Alpha", { exact: true }).fill("255");
  await picker.locator("select#modelSelect").selectOption("hsv");
  await page.mouse.click(ringBox.x + ringBox.width / 2, ringBox.y + ringBox.height * 0.9);
  await expect(picker.getByLabel("Hue", { exact: true })).toHaveValue("180.0");
  await expect(picker.locator("#hexInput")).toHaveValue("#00ffff");
  const triBox = await triangle.boundingBox();
  if (triBox === null) {
    throw new Error("hsv triangle has no bounding box");
  }
  // The svg viewBox is 136x136 with an inscribed flat-top triangle:
  // white (9.11,34), hue (126.89,34), black apex (68,136).
  const triAt = (lx: number, ly: number): { x: number; y: number } => ({
    x: triBox.x + (lx / 136) * triBox.width,
    y: triBox.y + (ly / 136) * triBox.height,
  });
  let p = triAt(9.11, 34);
  await page.mouse.click(p.x, p.y);
  // Pure white has no defined hue, so the axis shows 0 (tracked hue stays 180).
  await expect(picker.getByLabel("Hue", { exact: true })).toHaveValue("0.0");
  await expect(picker.getByLabel("Saturation", { exact: true })).toHaveValue("0.0");
  await expect(picker.getByLabel("Value", { exact: true })).toHaveValue("100.0");
  await expect(picker.locator("#hexInput")).toHaveValue("#ffffff");
  p = triAt(126.89, 34);
  await page.mouse.click(p.x, p.y);
  await expect(picker.getByLabel("Saturation", { exact: true })).toHaveValue("100.0");
  await expect(picker.getByLabel("Value", { exact: true })).toHaveValue("100.0");
  await expect(picker.locator("#hexInput")).toHaveValue("#00ffff");
  p = triAt(68, 34);
  await page.mouse.click(p.x, p.y);
  expect(Number(await picker.getByLabel("Saturation", { exact: true }).inputValue())).toBeCloseTo(50, 0);
  await triangle.focus();
  await page.keyboard.down("Shift");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.up("Shift");
  expect(Number(await picker.getByLabel("Saturation", { exact: true }).inputValue())).toBeCloseTo(40, 0);
  p = triAt(68, 135.9);
  await page.mouse.click(p.x, p.y);
  await expect(picker.locator("#hexInput")).toHaveValue("#000000");
  await expect(picker.getByLabel("Value", { exact: true })).toHaveValue("0.0");
  await expect(picker.getByLabel("Hue", { exact: true })).toHaveValue("0.0");
  await triangle.focus();
  await page.keyboard.press("ArrowUp");
  await expect(picker.locator("#hexInput")).toHaveValue("#030303");
  expect(Number(await picker.getByLabel("Value", { exact: true }).inputValue())).toBeCloseTo(1, 0);
  await ring.focus();
  await page.keyboard.press("End");
  await expect(picker.getByLabel("Hue", { exact: true })).toHaveValue("0.0");
  // Saturation stayed zero from the black apex, so the hue flip keeps neutral gray.
  await expect(picker.locator("#hexInput")).toHaveValue("#030303");
});

test("normal blend accumulates translucent paint and eraser subtracts alpha", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await page.evaluate(() => {
    const root = window as unknown as {
      __gnumarus?: {
        engine?: {
          loadProject(
            width: number,
            height: number,
            inputs: Array<{
              id: string;
              name: string;
              visible: boolean;
              opacity: number;
              width: number;
              height: number;
              buffer: Uint8ClampedArray;
              transform: { x: number; y: number; rotation: number; flipX: boolean; flipY: boolean; scaleX: number; scaleY: number; skewX: number; skewY: number; rotationX: number; rotationY: number };
            }>,
          ): void;
        };
      };
    };
    root.__gnumarus?.engine?.loadProject(64, 64, [
      {
        id: "tiny",
        name: "Tiny",
        visible: true,
        opacity: 1,
        width: 8,
        height: 8,
        buffer: new Uint8ClampedArray(8 * 8 * 4),
        transform: { x: 0, y: 0, rotation: 0, flipX: false, flipY: false, scaleX: 1, scaleY: 1, skewX: 0, skewY: 0, rotationX: 0, rotationY: 0 },
      },
    ]);
  });
  await setBrushColor(page, "#00000080");
  await page.getByRole("button", { name: "Brush", exact: true }).click();
  await page.locator('gnumarus-shell [aria-label="Brush options"] select#brushPreset').selectOption("Pixel Hard");
  await page.locator("gnumarus-shell input#brushSize").fill("1");
  await page.locator("gnumarus-shell select#blendMode").selectOption("normal");
  await expect(page.locator("gnumarus-shell")).toContainText("Blend mode: Normal");
  const canvas = page.locator("gnumarus-shell canvas");
  const box = await canvas.boundingBox();
  if (box === null) {
    throw new Error("canvas has no bounding box");
  }
  const clickAt = async (lx: number, ly: number): Promise<void> => {
    const state = await getViewState(page);
    const target = layerPixelToScreen(
      lx,
      ly,
      { left: box.x, top: box.y, width: box.width, height: box.height },
      8,
      8,
      { zoom: state.zoom, panX: state.panX, panY: state.panY, rotation: state.rotation, flipX: false, flipY: false },
      { x: 0, y: 0, rotation: 0, flipX: false, flipY: false, scaleX: 1, scaleY: 1, skewX: 0, skewY: 0, rotationX: 0, rotationY: 0 },
    );
    await page.mouse.click(target.x, target.y);
  };
  await clickAt(4, 4);
  expect(await readPixel(page, 4, 4)).toEqual({ r: 0, g: 0, b: 0, a: 128 });
  await clickAt(4, 4);
  expect(await readPixel(page, 4, 4)).toEqual({ r: 0, g: 0, b: 0, a: 192 });
  await page.keyboard.press("Delete");
  expect(await readPixel(page, 4, 4)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  await page.locator("gnumarus-shell select#blendMode").selectOption("copy");
  await clickAt(4, 4);
  await clickAt(4, 4);
  expect(await readPixel(page, 4, 4)).toEqual({ r: 0, g: 0, b: 0, a: 128 });
  await page.locator("gnumarus-shell select#blendMode").selectOption("eraser");
  await expect(page.locator("gnumarus-shell")).toContainText("Blend mode: Eraser");
  await clickAt(4, 4);
  expect(await readPixel(page, 4, 4)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  await setBrushColor(page, "#00000020");
  await page.locator("gnumarus-shell select#blendMode").selectOption("copy");
  await clickAt(2, 2);
  expect(await readPixel(page, 2, 2)).toEqual({ r: 0, g: 0, b: 0, a: 32 });
  await page.locator("gnumarus-shell select#blendMode").selectOption("eraser");
  await clickAt(2, 2);
  expect(await readPixel(page, 2, 2)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  await page.getByRole("button", { name: "Bucket fill" }).click();
  await expect(page.locator('gnumarus-shell [data-testid="tool-options"]')).toContainText("Blend mode");
});

test("E toggles eraser and strokes can opt out of accumulation", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  const blendOf = (): Promise<string> =>
    page.evaluate(() => {
      const root = window as unknown as { __gnumarus?: { engine?: { getBlendMode(): string } } };
      return root.__gnumarus?.engine?.getBlendMode() ?? "missing";
    });
  expect(await blendOf()).toBe("normal");
  await page.keyboard.press("e");
  expect(await blendOf()).toBe("eraser");
  await expect(page.locator("gnumarus-shell")).toContainText("Blend mode: Eraser");
  await page.keyboard.press("e");
  expect(await blendOf()).toBe("normal");
  await expect(page.locator("gnumarus-shell")).toContainText("Blend mode: Normal");
  await page.locator("gnumarus-shell select#blendMode").selectOption("copy");
  await page.evaluate(() => {
    (document.activeElement as HTMLElement | null)?.blur?.();
  });
  await page.keyboard.press("e");
  expect(await blendOf()).toBe("eraser");
  await page.keyboard.press("e");
  expect(await blendOf()).toBe("copy");
  await expect(page.locator("gnumarus-shell")).toContainText("Blend mode: Copy");
  await page.evaluate(() => {
    const root = window as unknown as {
      __gnumarus?: {
        engine?: {
          loadProject(
            width: number,
            height: number,
            inputs: Array<{
              id: string;
              name: string;
              visible: boolean;
              opacity: number;
              width: number;
              height: number;
              buffer: Uint8ClampedArray;
              transform: { x: number; y: number; rotation: number; flipX: boolean; flipY: boolean; scaleX: number; scaleY: number; skewX: number; skewY: number; rotationX: number; rotationY: number };
            }>,
          ): void;
        };
      };
    };
    root.__gnumarus?.engine?.loadProject(64, 64, [
      {
        id: "tiny",
        name: "Tiny",
        visible: true,
        opacity: 1,
        width: 8,
        height: 8,
        buffer: new Uint8ClampedArray(8 * 8 * 4),
        transform: { x: 0, y: 0, rotation: 0, flipX: false, flipY: false, scaleX: 1, scaleY: 1, skewX: 0, skewY: 0, rotationX: 0, rotationY: 0 },
      },
    ]);
  });
  await setBrushColor(page, "#00000080");
  await page.getByRole("button", { name: "Brush", exact: true }).click();
  await page.locator('gnumarus-shell [aria-label="Brush options"] select#brushPreset').selectOption("Pixel Hard");
  await page.locator("gnumarus-shell input#brushSize").fill("1");
  await page.locator("gnumarus-shell select#blendMode").selectOption("normal");
  await expect(page.locator('gnumarus-shell input#accumulate')).toBeChecked();
  const canvas = page.locator("gnumarus-shell canvas");
  const box = await canvas.boundingBox();
  if (box === null) {
    throw new Error("canvas has no bounding box");
  }
  const scrubBackAndForth = async (): Promise<void> => {
    const state = await getViewState(page);
    const rect = { left: box.x, top: box.y, width: box.width, height: box.height };
    const view = { zoom: state.zoom, panX: state.panX, panY: state.panY, rotation: state.rotation, flipX: false, flipY: false };
    const layer = { x: 0, y: 0, rotation: 0, flipX: false, flipY: false, scaleX: 1, scaleY: 1, skewX: 0, skewY: 0, rotationX: 0, rotationY: 0 };
    const start = layerPixelToScreen(1, 4, rect, 8, 8, view, layer);
    const end = layerPixelToScreen(6, 4, rect, 8, 8, view, layer);
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(end.x, end.y, { steps: 1 });
    await page.mouse.move(start.x, start.y, { steps: 1 });
    await page.mouse.up();
  };
  await scrubBackAndForth();
  expect(await readPixel(page, 3, 4)).toEqual({ r: 0, g: 0, b: 0, a: 192 });
  await page.keyboard.press("Delete");
  expect(await readPixel(page, 3, 4)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  await page.locator("gnumarus-shell input#accumulate").uncheck();
  await expect(page.locator("gnumarus-shell")).toContainText("Accumulate: off");
  await scrubBackAndForth();
  expect(await readPixel(page, 3, 4)).toEqual({ r: 0, g: 0, b: 0, a: 128 });
});

test("line tool snaps to 15-degree steps while Shift is held @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await selectTool(page, "Line");
  const toScreen = async (lx: number, ly: number): Promise<{ x: number; y: number }> => layerScreenTarget(page, lx, ly);
  const start = await toScreen(16, 32);
  await page.mouse.click(start.x, start.y);
  await page.keyboard.down("Shift");
  // ~7deg would stay near-horizontal only when snapped to 0deg.
  const hover = await toScreen(56, 37);
  await page.mouse.move(hover.x, hover.y);
  const preview = await shapePreviewPixels(page);
  expect(preview).not.toBeNull();
  const painted: Array<[number, number]> = [];
  if (preview !== null) {
    for (let y = 0; y < preview.height; y += 1) {
      for (let x = 0; x < preview.width; x += 1) {
        if ((preview.buffer[(y * preview.width + x) * 4 + 3] ?? 0) > 10) {
          painted.push([x, y]);
        }
      }
    }
  }
  expect(painted.length).toBeGreaterThan(10);
  const xs = painted.map(([x]) => x);
  expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(15);
  for (const [, y] of painted) {
    expect(Math.abs(y - 32)).toBeLessThanOrEqual(9);
  }
  // The commit lands on the same snapped line.
  await page.mouse.click(hover.x, hover.y);
  await page.keyboard.up("Shift");
  await page.keyboard.press("Escape");
  expect((await readPixel(page, 40, 32))?.a ?? 0).toBeGreaterThan(100);
  expect((await readPixel(page, 54, 43))?.a ?? 255).toBe(0);
});

test("curve tool chains four-click segments and ends with Escape @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await setBrushColor(page, "#ff0000");
  await selectTool(page, "Curve");
  await page.locator('gnumarus-shell [aria-label="Curve options"] select#brushPreset').selectOption("Pixel Hard");
  await page.locator("gnumarus-shell input#brushSize").fill("1");
  const phaseOf = (): Promise<string> =>
    page.evaluate(() => {
      const root = window as unknown as { __gnumarus?: { engine?: { getCurvePhase(): string } } };
      return root.__gnumarus?.engine?.getCurvePhase() ?? "missing";
    });
  const clickLayer = async (x: number, y: number): Promise<void> => {
    const point = await layerToScreen(page, x, y);
    await page.mouse.click(point.x, point.y);
  };
  const clickSegment = async (
    start: [number, number],
    end: [number, number],
    c1: [number, number],
    c2: [number, number],
  ): Promise<void> => {
    await clickLayer(...start);
    expect(await phaseOf()).toBe("awaitP3");
    await clickLayer(...end);
    expect(await phaseOf()).toBe("awaitC1");
    await clickLayer(...c1);
    expect(await phaseOf()).toBe("awaitC2");
    await clickLayer(...c2);
    expect(await phaseOf()).toBe("awaitP3");
  };

  await clickSegment([10, 32], [30, 32], [15, 20], [25, 44]);
  expect(await readPixel(page, 10, 32)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await readPixel(page, 30, 32)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  // The next segment starts automatically at the previous end point.
  await clickLayer(50, 32);
  expect(await phaseOf()).toBe("awaitC1");
  await clickLayer(35, 32);
  expect(await phaseOf()).toBe("awaitC2");
  await clickLayer(45, 32);
  expect(await phaseOf()).toBe("awaitP3");
  expect(await readPixel(page, 40, 32)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await readPixel(page, 50, 32)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await shapePreviewVisible(page)).toBe(true);
  await page.keyboard.press("Escape");
  expect(await phaseOf()).toBe("idle");
  expect(await shapePreviewVisible(page)).toBe(false);
  // Committed segments survive ending the chain and undo one segment at a time.
  await page.keyboard.press("Control+z");
  expect(await readPixel(page, 40, 32)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  expect(await readPixel(page, 50, 32)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  expect(await readPixel(page, 10, 32)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  await page.keyboard.press("Control+z");
  expect(await readPixel(page, 10, 32)).toEqual({ r: 0, g: 0, b: 0, a: 0 });

  // A partial segment cancelled with Escape paints nothing and clears the chain.
  await clickLayer(10, 10);
  await clickLayer(30, 10);
  await clickLayer(20, 5);
  expect(await phaseOf()).toBe("awaitC2");
  await page.keyboard.press("Escape");
  expect(await phaseOf()).toBe("idle");
  expect(await shapePreviewVisible(page)).toBe(false);
  expect(await readPixel(page, 10, 10)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
});


test("curve Enter and Return advance one state step with defaults @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await setBrushColor(page, "#ff0000");
  await selectTool(page, "Curve");
  await page.locator('gnumarus-shell [aria-label="Curve options"] select#brushPreset').selectOption("Pixel Hard");
  await page.locator("gnumarus-shell input#brushSize").fill("1");
  const phaseOf = (): Promise<string> =>
    page.evaluate(() => {
      const root = window as unknown as { __gnumarus?: { engine?: { getCurvePhase(): string } } };
      return root.__gnumarus?.engine?.getCurvePhase() ?? "missing";
    });
  const clickLayer = async (x: number, y: number): Promise<void> => {
    const point = await layerToScreen(page, x, y);
    await page.mouse.click(point.x, point.y);
  };
  const moveLayer = async (x: number, y: number): Promise<void> => {
    const point = await layerToScreen(page, x, y);
    await page.mouse.move(point.x, point.y);
  };
  const pressReturnKey = async (): Promise<void> => {
    await page.evaluate(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Return", bubbles: true, cancelable: true }));
    });
  };

  // Enter advances exactly one state per press:
  // awaitP3 -> awaitC1 (endpoint at current mouse, no paint yet),
  // awaitC1 -> awaitC2 (C1 = P0, no paint yet),
  // awaitC2 -> awaitP3 (C2 = P3, commit and chain from P3).
  await clickLayer(10, 10);
  expect(await phaseOf()).toBe("awaitP3");
  await moveLayer(30, 10);
  await page.keyboard.press("Enter");
  expect(await phaseOf()).toBe("awaitC1");
  expect(await readPixel(page, 20, 10)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  await page.keyboard.press("Enter");
  expect(await phaseOf()).toBe("awaitC2");
  expect(await readPixel(page, 20, 10)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  await page.keyboard.press("Enter");
  expect(await phaseOf()).toBe("awaitP3");
  expect(await readPixel(page, 10, 10)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await readPixel(page, 20, 10)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await readPixel(page, 30, 10)).toEqual({ r: 255, g: 0, b: 0, a: 255 });

  // Return behaves the same as Enter at awaitC1 then awaitC2. The chain
  // started at P3=(30,10); clicking (50,10) sets P3 and awaits C1.
  await clickLayer(50, 10);
  expect(await phaseOf()).toBe("awaitC1");
  await pressReturnKey();
  expect(await phaseOf()).toBe("awaitC2");
  expect(await readPixel(page, 40, 10)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  await pressReturnKey();
  expect(await phaseOf()).toBe("awaitP3");
  expect(await readPixel(page, 40, 10)).toEqual({ r: 255, g: 0, b: 0, a: 255 });

  // Return at awaitC2 defaults only the missing second handle to P3 and
  // commits. P0=(50,10), P3=(50,40), C1=(40,10), C2 defaults to P3; the
  // mouse at (10,50) must not be used as C2. The curve midpoint is (46,25).
  await clickLayer(50, 40);
  expect(await phaseOf()).toBe("awaitC1");
  await clickLayer(40, 10);
  expect(await phaseOf()).toBe("awaitC2");
  await moveLayer(10, 50);
  await pressReturnKey();
  expect(await phaseOf()).toBe("awaitP3");
  expect(await readPixel(page, 46, 25)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await readPixel(page, 20, 30)).toEqual({ r: 0, g: 0, b: 0, a: 0 });

  // Return at awaitP3 uses the current mouse position as P3, advances to
  // awaitC1 without painting yet, and Esc still cancels the chain.
  await moveLayer(50, 60);
  await pressReturnKey();
  expect(await phaseOf()).toBe("awaitC1");
  expect(await readPixel(page, 50, 50)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  await page.keyboard.press("Escape");
  expect(await phaseOf()).toBe("idle");
  expect(await readPixel(page, 46, 25)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
});


test("curve tool snaps endpoints and handles to 15-degree steps while Shift is held @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await setBrushColor(page, "#ff0000");
  await selectTool(page, "Curve");
  await page.locator('gnumarus-shell [aria-label="Curve options"] select#brushPreset').selectOption("Pixel Hard");
  await page.locator("gnumarus-shell input#brushSize").fill("1");
  const phaseOf = (): Promise<string> =>
    page.evaluate(() => {
      const root = window as unknown as { __gnumarus?: { engine?: { getCurvePhase(): string } } };
      return root.__gnumarus?.engine?.getCurvePhase() ?? "missing";
    });
  const clickLayer = async (x: number, y: number): Promise<void> => {
    const point = await layerToScreen(page, x, y);
    await page.mouse.click(point.x, point.y);
  };
  const moveLayer = async (x: number, y: number): Promise<void> => {
    const point = await layerToScreen(page, x, y);
    await page.mouse.move(point.x, point.y);
  };
  const previewRowBounds = async (): Promise<{ minY: number; maxY: number; count: number } | null> => {
    const preview = await shapePreviewPixels(page);
    if (preview === null) {
      return null;
    }
    let minY = Infinity;
    let maxY = -Infinity;
    let count = 0;
    for (let y = 0; y < preview.height; y += 1) {
      for (let x = 0; x < preview.width; x += 1) {
        if ((preview.buffer[(y * preview.width + x) * 4 + 3] ?? 0) > 10) {
          count += 1;
          minY = Math.min(minY, y);
          maxY = Math.max(maxY, y);
        }
      }
    }
    return count === 0 ? null : { minY, maxY, count };
  };

  // Endpoint snap: P0=(4,12), cursor at (56,18) would slope downward, but
  // Shift snaps it to the horizontal 0-degree step around P0.
  await clickLayer(4, 12);
  expect(await phaseOf()).toBe("awaitP3");
  await moveLayer(56, 18);
  await page.keyboard.down("Shift");
  await expect.poll(async () => (await previewRowBounds())?.count ?? 0).toBeGreaterThan(10);
  await expect.poll(async () => (await previewRowBounds())?.maxY ?? 99).toBeLessThanOrEqual(13);
  await clickLayer(56, 18);
  expect(await phaseOf()).toBe("awaitC1");
  await page.keyboard.up("Shift");
  // Default handles (C1=P0, C2=P3) commit a straight snapped horizontal line.
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
  expect(await phaseOf()).toBe("awaitP3");
  expect(await readPixel(page, 30, 12)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await readPixel(page, 30, 18)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  await page.keyboard.press("Escape");

  // Shift+Enter at awaitP3 snaps the endpoint that Enter places at the mouse.
  await clickLayer(4, 50);
  expect(await phaseOf()).toBe("awaitP3");
  await moveLayer(40, 54);
  await page.keyboard.down("Shift");
  await page.keyboard.press("Enter");
  expect(await phaseOf()).toBe("awaitC1");
  await page.keyboard.up("Shift");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
  expect(await readPixel(page, 20, 50)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await readPixel(page, 20, 54)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  await page.keyboard.press("Escape");

  // Handle snap at awaitC1: P0=(4,32), P3=(56,32), cursor at (58,38) would
  // bulge down, but Shift snaps the C1 handle to the horizontal 0-degree step
  // around P0. The preview snaps live on Shift down/up without mouse movement.
  await clickLayer(4, 32);
  expect(await phaseOf()).toBe("awaitP3");
  await clickLayer(56, 32);
  expect(await phaseOf()).toBe("awaitC1");
  await moveLayer(58, 38);
  await expect.poll(async () => (await previewRowBounds())?.maxY ?? 0).toBeGreaterThan(33);
  await page.keyboard.down("Shift");
  await expect.poll(async () => (await previewRowBounds())?.maxY ?? 99).toBeLessThanOrEqual(33);
  const snappedC1 = await previewRowBounds();
  expect(snappedC1?.count ?? 0).toBeGreaterThan(10);
  await clickLayer(58, 38);
  expect(await phaseOf()).toBe("awaitC2");

  // Handle snap at awaitC2: cursor at (6,37) would bulge down around P3, but
  // Shift snaps the C2 handle to the horizontal 180-degree step around P3.
  await moveLayer(6, 37);
  await expect.poll(async () => (await previewRowBounds())?.maxY ?? 99).toBeLessThanOrEqual(33);
  // Releasing Shift restores the unsnapped preview, pressing it snaps again.
  await page.keyboard.up("Shift");
  await expect.poll(async () => (await previewRowBounds())?.maxY ?? 0).toBeGreaterThan(33);
  await page.keyboard.down("Shift");
  await expect.poll(async () => (await previewRowBounds())?.maxY ?? 99).toBeLessThanOrEqual(33);
  const snappedPreview = await shapePreviewPixels(page);
  if (snappedPreview === null) {
    throw new Error("snapped curve preview is missing before the second handle click");
  }
  const beforeSnapCommit = await readBox(page, 0, 0, 63, 63);
  await clickLayer(6, 37);
  expect(await phaseOf()).toBe("awaitP3");
  await page.keyboard.up("Shift");
  const afterSnapCommit = await readBox(page, 0, 0, 63, 63);
  // Preview and commit must match pixel-for-pixel for the new snapped curve
  // (pixels untouched by the preview keep the earlier segments' paint).
  const expectedAfterCommit = beforeSnapCommit.slice();
  for (let i = 0; i < expectedAfterCommit.length; i += 4) {
    if ((snappedPreview.buffer[i + 3] ?? 0) > 0) {
      expectedAfterCommit[i] = snappedPreview.buffer[i] ?? 0;
      expectedAfterCommit[i + 1] = snappedPreview.buffer[i + 1] ?? 0;
      expectedAfterCommit[i + 2] = snappedPreview.buffer[i + 2] ?? 0;
      expectedAfterCommit[i + 3] = snappedPreview.buffer[i + 3] ?? 0;
    }
  }
  expect(afterSnapCommit).toEqual(expectedAfterCommit);
  expect(await readPixel(page, 30, 32)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await readPixel(page, 30, 37)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  await page.keyboard.press("Escape");
  expect(await phaseOf()).toBe("idle");
});
