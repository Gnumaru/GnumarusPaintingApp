import { expect, test } from "@playwright/test";
import { canvasBox, canvasCenter, clickLayerPoint, dragCanvas, layerScreenTarget, loadBlankProject, mouseDot, paintCenter, paintedPixelCount, penDot, readPixel, selectTool, setBrushColor, stubPenPointerCapture, textureDims } from "./e2e-helpers";

test("brush size range paints max without pressure response @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await page.getByRole("button", { name: "Brush", exact: true }).click();
  await expect(page.locator('gnumarus-shell [data-testid="tool-options"]')).toContainText("Min size");
  await page.locator('gnumarus-shell [aria-label="Brush options"] select#brushPreset').selectOption("Pixel Hard");
  await page.locator("gnumarus-shell input#brushSize").fill("8");
  await page.locator("gnumarus-shell input#brushSizeMin").fill("2");
  await expect(page.locator("gnumarus-shell")).toContainText("Brush size: 2 – 8");
  // Without pressure response the max always paints, even for light pen touches.
  await expect(page.locator("gnumarus-shell select#pressureResponse")).toHaveValue("none");
  const center = await canvasCenter(page);
  await stubPenPointerCapture(page);
  await penDot(page, center.x, center.y, 0.1);
  const painted = await paintedPixelCount(page);
  await page.keyboard.press("Control+z");
  await page.locator("gnumarus-shell input#brushSizeMin").fill("8");
  await expect(page.locator("gnumarus-shell")).toContainText("Brush size: 8");
  await penDot(page, center.x, center.y, 0.1);
  expect(await paintedPixelCount(page)).toBe(painted);
});

test("brush min size clamps to the max @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await page.getByRole("button", { name: "Brush", exact: true }).click();
  await page.locator("gnumarus-shell input#brushSize").fill("4");
  await page.locator("gnumarus-shell input#brushSizeMin").fill("99");
  expect(await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { engine?: { getBrushSizeMin?(): number } } };
    return root.__gnumarus?.engine?.getBrushSizeMin?.() ?? -1;
  })).toBe(4);
  await expect(page.locator("gnumarus-shell")).toContainText("Brush size: 4");
});

test("pixel perfect snaps min and max size to 1 @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await page.getByRole("button", { name: "Brush", exact: true }).click();
  const box = page.locator('gnumarus-shell input#brushPixelPerfect');
  await expect(box).toBeEnabled();
  await page.locator("gnumarus-shell input#brushSize").fill("4");
  await page.locator("gnumarus-shell input#brushSizeMin").fill("2");
  await expect(box).toBeEnabled();
  await box.check();
  await expect(page.locator("gnumarus-shell input#brushSize")).toHaveValue("1");
  await expect(page.locator("gnumarus-shell input#brushSizeMin")).toHaveValue("1");
  await expect(page.locator("gnumarus-shell")).toContainText("Brush pixel perfect: on");
  await box.uncheck();
  await expect(page.locator("gnumarus-shell")).toContainText("Brush pixel perfect: off");
});

test("rectangle tool paints an outline and undoes @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await page.keyboard.press("d");
  await expect(page.locator("gnumarus-shell")).toContainText("rectangle");
  await page.locator('gnumarus-shell [data-testid="tool-options"] #brushPreset').selectOption("Pixel Hard");
  await page.locator('gnumarus-shell [data-testid="tool-options"] #brushSize').fill("2");
  const box = await canvasBox(page);
  const cx = box.width / 2;
  const cy = box.height / 2;
  await dragCanvas(page, cx - 20, cy - 10, cx + 20, cy + 10);
  expect(await paintedPixelCount(page)).toBeGreaterThan(0);
  // Outline leaves the interior empty (transparent black).
  expect(await readPixel(page, 32, 32)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  await page.keyboard.press("Control+z");
  expect(await paintedPixelCount(page)).toBe(0);
});

test("rectangle tool fills the interior when enabled @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await page.keyboard.press("d");
  await page.locator("gnumarus-shell input#shapeFilled").click();
  const box = await canvasBox(page);
  const cx = box.width / 2;
  const cy = box.height / 2;
  await dragCanvas(page, cx - 20, cy - 10, cx + 20, cy + 10);
  expect(await paintedPixelCount(page)).toBeGreaterThan(0);
  expect(await readPixel(page, 32, 32)).toEqual({ r: 0, g: 0, b: 0, a: 255 });
  await page.keyboard.press("Control+z");
  expect(await paintedPixelCount(page)).toBe(0);
});

test("ellipse tool paints an outline and undoes @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await page.keyboard.press("h");
  await expect(page.locator("gnumarus-shell")).toContainText("ellipse");
  await page.locator('gnumarus-shell [data-testid="tool-options"] #brushPreset').selectOption("Pixel Hard");
  await page.locator('gnumarus-shell [data-testid="tool-options"] #brushSize').fill("2");
  const box = await canvasBox(page);
  const cx = box.width / 2;
  const cy = box.height / 2;
  await dragCanvas(page, cx - 20, cy - 12, cx + 20, cy + 12);
  expect(await paintedPixelCount(page)).toBeGreaterThan(0);
  await page.keyboard.press("Control+z");
  expect(await paintedPixelCount(page)).toBe(0);
});

test("polygon tool commits on Enter and cancels on Escape @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await page.keyboard.press("j");
  await expect(page.locator("gnumarus-shell")).toContainText("polygon");
  await page.locator('gnumarus-shell [data-testid="tool-options"] #brushPreset').selectOption("Pixel Hard");
  await page.locator('gnumarus-shell [data-testid="tool-options"] #brushSize').fill("2");
  const box = await canvasBox(page);
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  await page.mouse.click(cx - 15, cy - 10);
  await page.mouse.click(cx + 15, cy - 10);
  await page.mouse.click(cx, cy + 12);
  await page.keyboard.press("Escape");
  expect(await paintedPixelCount(page)).toBe(0);
  await page.mouse.click(cx - 15, cy - 10);
  await page.mouse.click(cx + 15, cy - 10);
  await page.mouse.click(cx, cy + 12);
  await page.keyboard.press("Enter");
  expect(await paintedPixelCount(page)).toBeGreaterThan(0);
  await page.keyboard.press("Control+z");
  expect(await paintedPixelCount(page)).toBe(0);
});

test("gradient tool fades paint to transparent and undoes @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await setBrushColor(page, "#ff0000");
  await page.keyboard.press("k");
  await expect(page.locator("gnumarus-shell")).toContainText("gradient");
  const box = await canvasBox(page);
  await dragCanvas(page, 0, box.height / 2, box.width, box.height / 2);
  const painted = await paintedPixelCount(page);
  expect(painted).toBeGreaterThan(0);
  // Axis runs left→right past both canvas edges, so the left corner is
  // always more opaque than the right corner regardless of pan/zoom.
  const left = await readPixel(page, 0, 32);
  const right = await readPixel(page, 63, 32);
  expect(left === null || right === null).toBe(false);
  expect((left as { a: number }).a).toBeGreaterThan((right as { a: number }).a);
  await page.keyboard.press("Control+z");
  expect(await paintedPixelCount(page)).toBe(0);
});

test("shading tool lightens pixels and undoes @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await setBrushColor(page, "#808080");
  // Texel-centered click: the snapped view shifts the canvas midpoint by
  // half a texel, so a raw midpoint click would miss the asserted pixel.
  await clickLayerPoint(page, 32, 32);
  expect(await readPixel(page, 32, 32)).toEqual({ r: 128, g: 128, b: 128, a: 255 });
  await page.keyboard.press("s");
  await expect(page.locator("gnumarus-shell")).toContainText("shading");
  await page.locator('gnumarus-shell [data-testid="tool-options"] #brushPreset').selectOption("Pixel Hard");
  await page.locator("gnumarus-shell input#shadeAmount").fill("100");
  await clickLayerPoint(page, 32, 32);
  expect(await readPixel(page, 32, 32)).toEqual({ r: 255, g: 255, b: 255, a: 255 });
  await page.keyboard.press("Control+z");
  expect(await readPixel(page, 32, 32)).toEqual({ r: 128, g: 128, b: 128, a: 255 });
});

test("blur tool softens a hard dot @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await page.locator('gnumarus-shell [aria-label="Brush options"] select#brushPreset').selectOption("Pixel Hard");
  await setBrushColor(page, "#000000");
  await clickLayerPoint(page, 32, 32);
  await page.keyboard.press("i");
  await expect(page.locator("gnumarus-shell")).toContainText("blur");
  await page.locator('gnumarus-shell [data-testid="tool-options"] #brushSize').fill("8");
  await clickLayerPoint(page, 32, 32);
  const center = await readPixel(page, 32, 32);
  expect(center === null || center.a < 255).toBe(true);
  expect(await paintedPixelCount(page)).toBeGreaterThan(1);
  await page.keyboard.press("Control+z");
  expect(await readPixel(page, 32, 32)).toEqual({ r: 0, g: 0, b: 0, a: 255 });
});

test("clone tool stamps from the alt-clicked source @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await setBrushColor(page, "#ff0000");
  await page.locator('gnumarus-shell [aria-label="Brush options"] select#brushPreset').selectOption("Pixel Hard");
  await page.locator('gnumarus-shell [aria-label="Brush options"] input#brushSize').fill("8");
  const box = await canvasBox(page);
  const cx = box.width / 2;
  const cy = box.height / 2;
  await mouseDot(page, cx - 10, cy);
  // Locate the painted dot in layer space (screen mapping depends on zoom/pan).
  const source = await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { engine?: { readPixel(x: number, y: number): unknown } } };
    const engine = root.__gnumarus?.engine;
    if (engine === undefined) {
      return null;
    }
    for (let y = 0; y < 64; y += 1) {
      for (let x = 0; x < 64; x += 1) {
        const pixel = engine.readPixel(x, y) as { r: number; g: number; b: number; a: number } | null;
        if (pixel !== null && pixel.r === 255 && pixel.g === 0 && pixel.b === 0 && pixel.a === 255) {
          return { x, y };
        }
      }
    }
    return null;
  });
  expect(source).not.toBeNull();
  const zoom = await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { engine?: { getViewState(): { zoom: number } } } };
    return root.__gnumarus?.engine?.getViewState().zoom ?? 1;
  });
  await page.keyboard.press("a");
  await expect(page.locator("gnumarus-shell")).toContainText("clone");
  await page.locator('gnumarus-shell [data-testid="tool-options"] #brushPreset').selectOption("Pixel Hard");
  await page.locator('gnumarus-shell [data-testid="tool-options"] #brushSize').fill("8");
  await page.keyboard.down("Alt");
  await page.mouse.click(box.x + cx - 10, box.y + cy);
  await page.keyboard.up("Alt");
  await expect(page.locator('gnumarus-shell [data-testid="clone-source"]')).toBeVisible();
  // Stamp 20 layer pixels to the right of the source dot.
  await page.mouse.click(box.x + cx - 10 + 20 * zoom, box.y + cy);
  const target = await page.evaluate(([tx, ty]: number[]) => {
    const root = window as unknown as { __gnumarus?: { engine?: { readPixel(x: number, y: number): unknown } } };
    return (root.__gnumarus?.engine?.readPixel(tx, ty) ?? null) as unknown as {
      r: number;
      g: number;
      b: number;
      a: number;
    } | null;
  }, [(source as { x: number }).x + 20, (source as { y: number }).y]);
  expect(target).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  await page.keyboard.press("Control+z");
  const undone = await page.evaluate(([tx, ty]: number[]) => {
    const root = window as unknown as { __gnumarus?: { engine?: { readPixel(x: number, y: number): unknown } } };
    return (root.__gnumarus?.engine?.readPixel(tx, ty) ?? null) as unknown;
  }, [(source as { x: number }).x + 20, (source as { y: number }).y]);
  expect(undone).not.toEqual({ r: 255, g: 0, b: 0, a: 255 });
});

test("recolor tool shifts similar hues toward the paint color @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await page.locator('gnumarus-shell [aria-label="Brush options"] select#brushPreset').selectOption("Pixel Hard");
  await page.locator('gnumarus-shell [aria-label="Brush options"] input#brushSize').fill("8");
  await setBrushColor(page, "#0000ff");
  const box = await canvasBox(page);
  await mouseDot(page, box.width / 2, box.height / 2);
  await setBrushColor(page, "#ff0000");
  await page.keyboard.press("q");
  await expect(page.locator("gnumarus-shell")).toContainText("recolor");
  await page.locator('gnumarus-shell [data-testid="tool-options"] #brushPreset').selectOption("Pixel Hard");
  await page.locator('gnumarus-shell [data-testid="tool-options"] #brushSize').fill("8");
  await page.locator("gnumarus-shell input#recolorTolerance").fill("100");
  await mouseDot(page, box.width / 2, box.height / 2);
  expect(await readPixel(page, 32, 32)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  await page.keyboard.press("Control+z");
  expect(await readPixel(page, 32, 32)).toEqual({ r: 0, g: 0, b: 255, a: 255 });
});

test("jumble tool displaces pixels @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await page.locator('gnumarus-shell [aria-label="Brush options"] select#brushPreset').selectOption("Pixel Hard");
  await page.locator('gnumarus-shell [aria-label="Brush options"] input#brushSize').fill("2");
  await setBrushColor(page, "#ff0000");
  const box = await canvasBox(page);
  const cx = box.width / 2;
  const cy = box.height / 2;
  await mouseDot(page, cx - 2, cy);
  await setBrushColor(page, "#0000ff");
  await mouseDot(page, cx + 2, cy);
  const before = await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { engine?: { readPixel(x: number, y: number): unknown } } };
    const engine = root.__gnumarus?.engine;
    if (engine === undefined) {
      return [];
    }
    const out: unknown[] = [];
    for (let y = 28; y <= 36; y += 1) {
      for (let x = 28; x <= 36; x += 1) {
        out.push(engine.readPixel(x, y));
      }
    }
    return out;
  });
  await selectTool(page, "Jumble");
  await expect(page.locator("gnumarus-shell")).toContainText("jumble");
  await page.locator('gnumarus-shell [data-testid="tool-options"] #brushPreset').selectOption("Pixel Hard");
  await page.locator('gnumarus-shell [data-testid="tool-options"] #brushSize').fill("8");
  await page.mouse.move(box.x + cx - 4, box.y + cy);
  await page.mouse.down();
  await page.mouse.move(box.x + cx + 4, box.y + cy, { steps: 4 });
  await page.mouse.up();
  const after = await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { engine?: { readPixel(x: number, y: number): unknown } } };
    const engine = root.__gnumarus?.engine;
    if (engine === undefined) {
      return [];
    }
    const out: unknown[] = [];
    for (let y = 28; y <= 36; y += 1) {
      for (let x = 28; x <= 36; x += 1) {
        out.push(engine.readPixel(x, y));
      }
    }
    return out;
  });
  expect(JSON.stringify(after)).not.toBe(JSON.stringify(before));
  await page.keyboard.press("Control+z");
  const undone = await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { engine?: { readPixel(x: number, y: number): unknown } } };
    const engine = root.__gnumarus?.engine;
    if (engine === undefined) {
      return [];
    }
    const out: unknown[] = [];
    for (let y = 28; y <= 36; y += 1) {
      for (let x = 28; x <= 36; x += 1) {
        out.push(engine.readPixel(x, y));
      }
    }
    return out;
  });
  expect(JSON.stringify(undone)).toBe(JSON.stringify(before));
});

test("crop tool crops the cell texture to the dragged box @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await setBrushColor(page, "#ff0000");
  await paintCenter(page);
  expect(await textureDims(page)).toEqual({ width: 64, height: 64 });
  await selectTool(page, "Crop");
  await expect(page.locator("gnumarus-shell")).toContainText("crop");
  const box = await canvasBox(page);
  // Drag a small centered box (well inside the layer in any zoom/pan).
  await dragCanvas(page, (box.width * 3) / 8, (box.height * 3) / 8, (box.width * 5) / 8, (box.height * 5) / 8);
  const dims = await textureDims(page);
  expect(dims.width).toBeLessThan(64);
  expect(dims.height).toBeLessThan(64);
  await expect(page.locator("gnumarus-shell")).toContainText(`Texture cropped to ${dims.width} x ${dims.height}`);
  await page.keyboard.press("Control+z");
  expect(await textureDims(page)).toEqual({ width: 64, height: 64 });
});

test("crop tool refuses an empty cell @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await selectTool(page, "Crop");
  const box = await canvasBox(page);
  await dragCanvas(page, box.width / 4, box.height / 4, (box.width * 3) / 4, (box.height * 3) / 4);
  await expect(page.locator("gnumarus-shell")).toContainText("no texture");
  expect(await textureDims(page)).toEqual({ width: -1, height: -1 });
});

test("rectangle outline follows the brush size @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await page.keyboard.press("d");
  const box = page.locator('gnumarus-shell [data-testid="tool-options"]');
  await box.locator("#brushPreset").selectOption("Pixel Hard");
  // Wide brush: 3px inside the top edge is fully painted.
  await box.locator("#brushSize").fill("8");
  const a = await layerScreenTarget(page, 20, 20);
  const b = await layerScreenTarget(page, 44, 32);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 8 });
  await page.mouse.up();
  expect(await readPixel(page, 32, 20)).toEqual({ r: 0, g: 0, b: 0, a: 255 });
  expect(await readPixel(page, 32, 23)).toEqual({ r: 0, g: 0, b: 0, a: 255 });
  await page.keyboard.press("Control+z");
  expect(await paintedPixelCount(page)).toBe(0);
  // Narrow brush: the same near-edge pixel stays empty, the edge paints.
  await box.locator("#brushSize").fill("1");
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 8 });
  await page.mouse.up();
  expect(await readPixel(page, 32, 20)).toEqual({ r: 0, g: 0, b: 0, a: 255 });
  expect(await readPixel(page, 32, 23)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  await page.keyboard.press("Control+z");
  expect(await paintedPixelCount(page)).toBe(0);
});

test("rectangle outline feathers with a soft tip @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await page.keyboard.press("d");
  const box = page.locator('gnumarus-shell [data-testid="tool-options"]');
  await box.locator("#brushPreset").selectOption("Soft Round");
  await box.locator("#brushSize").fill("16");
  const a = await layerScreenTarget(page, 20, 20);
  const b = await layerScreenTarget(page, 44, 32);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 8 });
  await page.mouse.up();
  // Soft falloff leaves partially covered pixels in the band fringe.
  let feathered = 0;
  for (let y = 12; y <= 18; y += 1) {
    for (let x = 22; x <= 42; x += 1) {
      const pixel = await readPixel(page, x, y);
      if (pixel !== null && pixel.a > 0 && pixel.a < 255) {
        feathered += 1;
      }
    }
  }
  expect(feathered).toBeGreaterThan(0);
  await page.keyboard.press("Control+z");
  // Pixel Hard stays binary in the same box.
  await box.locator("#brushPreset").selectOption("Pixel Hard");
  await box.locator("#brushSize").fill("8");
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 8 });
  await page.mouse.up();
  for (let y = 12; y <= 18; y += 1) {
    for (let x = 22; x <= 42; x += 1) {
      const pixel = await readPixel(page, x, y);
      if (pixel !== null) {
        expect(pixel.a === 0 || pixel.a === 255).toBe(true);
      }
    }
  }
  await page.keyboard.press("Control+z");
  expect(await paintedPixelCount(page)).toBe(0);
});

test("shape options mirror the brush without width @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await page.keyboard.press("d");
  const box = page.locator('gnumarus-shell [data-testid="tool-options"]');
  // Fill toggle first, then the brush rows; no width/AA inputs, no stabilizer.
  await expect(box.locator("#shapeFilled")).toBeVisible();
  await expect(box.locator("#brushPreset")).toBeVisible();
  await expect(box.locator("#brushSize")).toBeVisible();
  await expect(box.locator("#brushTipKind")).toBeVisible();
  await expect(box.locator("#shapeWidth")).toHaveCount(0);
  await expect(box.locator("#shapeAntialias")).toHaveCount(0);
  await expect(box.locator("#stabilizerMode")).toHaveCount(0);
  // Blend still applies to shapes, so it stays.
  await expect(box.locator("#blendMode")).toBeVisible();
  const order = await box.evaluate((el) => {
    const ids: string[] = [];
    el.querySelectorAll("select, input").forEach((node) => {
      const id = (node as HTMLElement).id;
      if (id === "shapeFilled" || id === "brushPreset" || id === "brushSize") {
        ids.push(id);
      }
    });
    return ids;
  });
  expect(order.indexOf("shapeFilled")).toBeLessThan(order.indexOf("brushPreset"));
  expect(order.indexOf("shapeFilled")).toBeLessThan(order.indexOf("brushSize"));
});

test("filled rectangle paints the fill plus the brush outline @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await page.keyboard.press("d");
  const box = page.locator('gnumarus-shell [data-testid="tool-options"]');
  await box.locator("#brushPreset").selectOption("Soft Round");
  await box.locator("#brushSize").fill("16");
  await box.locator("#shapeFilled").check();
  const a = await layerScreenTarget(page, 20, 20);
  const b = await layerScreenTarget(page, 44, 32);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 8 });
  await page.mouse.up();
  // Interior is solidly filled.
  expect(await readPixel(page, 32, 26)).toEqual({ r: 0, g: 0, b: 0, a: 255 });
  // Soft brush outline feathers past the edge (fill alone would leave it empty).
  const outside = await readPixel(page, 32, 14);
  expect(outside).not.toBeNull();
  expect(outside!.a).toBeGreaterThan(0);
  expect(outside!.a).toBeLessThan(255);
  // One undo step removes fill and outline together.
  await page.keyboard.press("Control+z");
  expect(await paintedPixelCount(page)).toBe(0);
});
