import { expect, test } from "@playwright/test";
import {
  dragRect,
  layerScreenTarget,
  loadBlankProject,
  paintDot,
  readPixel,
  selectTool,
  setBrushColor,
  stubProjectDirectory,
} from "./e2e-helpers";

async function runAction(page: import("@playwright/test").Page, id: string): Promise<boolean> {
  return page.evaluate((actionId: string) => {
    const root = window as unknown as { __gnumarus?: { shell?: { runAction(id: string): boolean } } };
    return root.__gnumarus?.shell?.runAction(actionId) ?? false;
  }, id);
}

async function assistantTypes(page: import("@playwright/test").Page): Promise<string[]> {
  return page.evaluate(() => {
    const root = window as unknown as {
      __gnumarus?: { engine?: { getAssistants(): Array<{ type: string }> } };
    };
    return (root.__gnumarus?.engine?.getAssistants() ?? []).map((entry) => entry.type);
  });
}

async function selectAssistantKind(page: import("@playwright/test").Page, kind: string): Promise<void> {
  await page.locator('gnumarus-shell [data-testid="tool-options"] select#assistantKind').selectOption(kind);
}

test("parallel ruler snaps strokes to its infinite line @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await page.locator('gnumarus-shell [aria-label="Brush options"] select#brushPreset').selectOption("Pixel Hard");
  await selectTool(page, "Assistants");
  await selectAssistantKind(page, "parallel-ruler");
  await dragRect(page, 12, 32, 52, 40);
  expect(await assistantTypes(page)).toEqual(["parallel-ruler"]);
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { engine?: { setZoom(zoom: number): void } } };
    root.__gnumarus?.engine?.setZoom(8);
  });
  await runAction(page, "tool-brush");
  // One pixel above the guide line: snapped down onto it.
  await paintDot(page, "#ff0000", 33, 37);
  expect(await readPixel(page, 33, 36)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await readPixel(page, 33, 37)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
});

test("vanishing point locks strokes to the ray from the stroke start @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await page.locator('gnumarus-shell [aria-label="Brush options"] select#brushPreset').selectOption("Pixel Hard");
  await selectTool(page, "Assistants");
  await selectAssistantKind(page, "vanishing-point");
  // A single click plants the vanishing point (no drag needed).
  const vpTarget = await layerScreenTarget(page, 32, 32);
  await page.mouse.click(vpTarget.x, vpTarget.y);
  expect(await assistantTypes(page)).toEqual(["vanishing-point"]);
  await runAction(page, "tool-brush");
  // A downward drift is pulled back onto the horizontal ray.
  await setBrushColor(page, "#ff0000");
  await dragRect(page, 40, 32, 48, 33);
  expect(await readPixel(page, 40, 32)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await readPixel(page, 48, 32)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await readPixel(page, 48, 33)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
});

test("ellipse snaps strokes to the nearest curve point @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await page.locator('gnumarus-shell [aria-label="Brush options"] select#brushPreset').selectOption("Pixel Hard");
  await selectTool(page, "Assistants");
  await selectAssistantKind(page, "ellipse");
  await dragRect(page, 12, 22, 52, 42);
  expect(await assistantTypes(page)).toEqual(["ellipse"]);
  await runAction(page, "tool-brush");
  // Just outside the rightmost curve point: snapped back onto it.
  await paintDot(page, "#ff0000", 53, 32);
  expect(await readPixel(page, 52, 32)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await readPixel(page, 53, 32)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
});

test("infinite ruler snaps strokes beyond the segment ends @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await page.locator('gnumarus-shell [aria-label="Brush options"] select#brushPreset').selectOption("Pixel Hard");
  await selectTool(page, "Assistants");
  await selectAssistantKind(page, "infinite-ruler");
  await dragRect(page, 12, 32, 52, 32);
  expect(await assistantTypes(page)).toEqual(["infinite-ruler"]);
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { engine?: { setZoom(zoom: number): void } } };
    root.__gnumarus?.engine?.setZoom(8);
  });
  await runAction(page, "tool-brush");
  // Past the handle: a clamped ruler would stop at x=52, the infinite one follows.
  await paintDot(page, "#ff0000", 56, 33);
  expect(await readPixel(page, 56, 32)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await readPixel(page, 56, 33)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
});

test("concentric ellipse snaps strokes to the nearest ring @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await page.locator('gnumarus-shell [aria-label="Brush options"] select#brushPreset').selectOption("Pixel Hard");
  await selectTool(page, "Assistants");
  await selectAssistantKind(page, "concentric-ellipse");
  await dragRect(page, 12, 12, 52, 52);
  expect(await assistantTypes(page)).toEqual(["concentric-ellipse"]);
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { engine?: { setZoom(zoom: number): void } } };
    root.__gnumarus?.engine?.setZoom(8);
  });
  await runAction(page, "tool-brush");
  // Center (32.5,32.5), radii 20: one pixel past the inner ring (r=20/3)
  // at x=39.16 snaps back from x=40.
  await paintDot(page, "#ff0000", 40, 32);
  expect(await readPixel(page, 39, 32)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await readPixel(page, 40, 32)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
});

test("spline snaps strokes to a dragged curve @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await page.locator('gnumarus-shell [aria-label="Brush options"] select#brushPreset').selectOption("Pixel Hard");
  await selectTool(page, "Assistants");
  await selectAssistantKind(page, "spline");
  await dragRect(page, 12, 32, 52, 32);
  expect(await assistantTypes(page)).toEqual(["spline"]);
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { engine?: { setZoom(zoom: number): void } } };
    root.__gnumarus?.engine?.setZoom(8);
  });
  // Bend the second handle up by 10 project pixels: the straight guide
  // becomes a bump (the spline runs through its control points).
  const canvasBox = await page.locator("gnumarus-shell canvas").boundingBox();
  if (canvasBox === null) {
    throw new Error("canvas has no bounding box");
  }
  const splineHandles = await page.evaluate(() => {
    const root = window as unknown as {
      __gnumarus?: { engine?: { getAssistantsOverlayState(): Array<{ handles: Array<{ x: number; y: number }> }> } };
    };
    return root.__gnumarus?.engine?.getAssistantsOverlayState()?.[0]?.handles ?? [];
  });
  const moved = splineHandles[1];
  if (moved === undefined) {
    throw new Error("spline has no second handle");
  }
  await page.mouse.move(canvasBox.x + moved.x, canvasBox.y + moved.y);
  await page.mouse.down();
  await page.mouse.move(canvasBox.x + moved.x, canvasBox.y + moved.y - 80, { steps: 5 });
  await page.mouse.up();
  await runAction(page, "tool-brush");
  // One pixel above the moved control point: pulled onto it, never left behind.
  await paintDot(page, "#ff0000", 25, 21);
  expect(await readPixel(page, 25, 22)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await readPixel(page, 25, 21)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
});

test("perspective snaps strokes to the nearer grid family @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await page.locator('gnumarus-shell [aria-label="Brush options"] select#brushPreset').selectOption("Pixel Hard");
  await selectTool(page, "Assistants");
  await selectAssistantKind(page, "perspective");
  await dragRect(page, 12, 12, 52, 52);
  expect(await assistantTypes(page)).toEqual(["perspective"]);
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { engine?: { setZoom(zoom: number): void } } };
    root.__gnumarus?.engine?.setZoom(8);
  });
  await runAction(page, "tool-brush");
  // Slight downward drift: the horizontal family through the stroke start wins.
  await setBrushColor(page, "#ff0000");
  await dragRect(page, 30, 20, 38, 21);
  expect(await readPixel(page, 36, 20)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await readPixel(page, 38, 20)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await readPixel(page, 36, 21)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  expect(await readPixel(page, 38, 21)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
});

test("two-point locks strokes to the chosen ray @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await page.locator('gnumarus-shell [aria-label="Brush options"] select#brushPreset').selectOption("Pixel Hard");
  await selectTool(page, "Assistants");
  await selectAssistantKind(page, "two-point");
  await dragRect(page, 12, 30, 12, 34);
  expect(await assistantTypes(page)).toEqual(["two-point"]);
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { engine?: { setZoom(zoom: number): void } } };
    root.__gnumarus?.engine?.setZoom(8);
  });
  await runAction(page, "tool-brush");
  // Curved stroke: starts along the VP1 rail, bends toward the VP2 side.
  // The per-stroke lock holds VP1: the end lands on its rail (y≈33)
  // instead of flicking to the VP2 rail (y≈31).
  await setBrushColor(page, "#ff0000");
  // The per-stroke lock holds VP1 instead of jumping rails mid-stroke.
  const p0 = await layerScreenTarget(page, 40, 32);
  const p1 = await layerScreenTarget(page, 44, 32.3);
  const p2 = await layerScreenTarget(page, 48, 31.6);
  await page.mouse.move(p0.x, p0.y);
  await page.mouse.down();
  await page.mouse.move(p1.x, p1.y, { steps: 5 });
  await page.mouse.move(p2.x, p2.y, { steps: 5 });
  await page.mouse.up();
  expect(await readPixel(page, 48, 33)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await readPixel(page, 48, 31)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
});

test("fisheye snaps strokes to the circle through the stroke start @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await page.locator('gnumarus-shell [aria-label="Brush options"] select#brushPreset').selectOption("Pixel Hard");
  await selectTool(page, "Assistants");
  await selectAssistantKind(page, "fisheye-point");
  await dragRect(page, 32, 32, 52, 32);
  expect(await assistantTypes(page)).toEqual(["fisheye-point"]);
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { engine?: { setZoom(zoom: number): void } } };
    root.__gnumarus?.engine?.setZoom(8);
  });
  await runAction(page, "tool-brush");
  // The circle through the stroke start sits ~1px below this row, so the
  // stroke drops a row after the begin dabs (which stay behind).
  await setBrushColor(page, "#ff0000");
  await dragRect(page, 24, 11, 36, 11);
  let dropped = 0;
  for (let x = 26; x <= 36; x += 1) {
    const pixel = await readPixel(page, x, 10);
    if (pixel !== null && pixel.r === 255 && pixel.g === 0 && pixel.b === 0 && pixel.a === 255) {
      dropped += 1;
    }
  }
  expect(dropped).toBeGreaterThanOrEqual(8);
  for (let x = 26; x <= 36; x += 1) {
    expect(await readPixel(page, x, 11)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  }
});

test("perspective ellipse snaps strokes to the mapped curve @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await page.locator('gnumarus-shell [aria-label="Brush options"] select#brushPreset').selectOption("Pixel Hard");
  await selectTool(page, "Assistants");
  await selectAssistantKind(page, "perspective-ellipse");
  await dragRect(page, 12, 12, 50, 52);
  expect(await assistantTypes(page)).toEqual(["perspective-ellipse"]);
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { engine?: { setZoom(zoom: number): void } } };
    root.__gnumarus?.engine?.setZoom(8);
  });
  await runAction(page, "tool-brush");
  // Quad corners map UV (0.75, 0.5) to project (9, 0.5): one pixel left
  // of the dot, so the dab visibly moves.
  await paintDot(page, "#ff0000", 42, 32);
  expect(await readPixel(page, 41, 32)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await readPixel(page, 42, 32)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
});

test("mixed assistants survive save and reopen @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  // Roomy canvas: creation presses must land 10+ screen px from every
  // existing guide/handle, or the press starts a move instead of a create.
  await loadBlankProject(page, 128);
  await selectTool(page, "Assistants");
  await selectAssistantKind(page, "ruler");
  await dragRect(page, 8, 16, 56, 16);
  await selectAssistantKind(page, "parallel-ruler");
  await dragRect(page, 8, 32, 56, 40);
  await selectAssistantKind(page, "ellipse");
  await dragRect(page, 8, 48, 24, 64);
  await selectAssistantKind(page, "vanishing-point");
  const vp = await layerScreenTarget(page, 112, 112);
  await page.mouse.click(vp.x, vp.y);
  await selectAssistantKind(page, "infinite-ruler");
  await dragRect(page, 8, 98, 56, 98);
  await selectAssistantKind(page, "concentric-ellipse");
  await dragRect(page, 72, 8, 88, 24);
  await selectAssistantKind(page, "spline");
  await dragRect(page, 72, 86, 104, 102);
  await selectAssistantKind(page, "perspective");
  await dragRect(page, 8, 76, 40, 108);
  await selectAssistantKind(page, "two-point");
  await dragRect(page, 64, 56, 64, 60);
  await selectAssistantKind(page, "perspective-ellipse");
  await dragRect(page, 64, 72, 96, 104);
  await selectAssistantKind(page, "fisheye-point");
  await dragRect(page, 104, 16, 120, 16);
  expect(await assistantTypes(page)).toEqual([
    "ruler",
    "parallel-ruler",
    "ellipse",
    "vanishing-point",
    "infinite-ruler",
    "concentric-ellipse",
    "spline",
    "perspective",
    "two-point",
    "perspective-ellipse",
    "fisheye-point",
  ]);
  const project = await stubProjectDirectory(page);
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Save Project", exact: true }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Saved to MockProject");
  const saved = await project.writtenProject();
  expect(saved).not.toBeNull();
  const meta = JSON.parse(saved as string) as { assistants?: Array<{ type: string }> };
  expect(meta.assistants?.map((entry) => entry.type)).toEqual([
    "ruler",
    "parallel-ruler",
    "ellipse",
    "vanishing-point",
    "infinite-ruler",
    "concentric-ellipse",
    "spline",
    "perspective",
    "two-point",
    "perspective-ellipse",
    "fisheye-point",
  ]);
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Open Project", exact: true }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Opened MockProject");
  expect(await assistantTypes(page)).toEqual([
    "ruler",
    "parallel-ruler",
    "ellipse",
    "vanishing-point",
    "infinite-ruler",
    "concentric-ellipse",
    "spline",
    "perspective",
    "two-point",
    "perspective-ellipse",
    "fisheye-point",
  ]);
});

test("vanishing point locks drifted strokes to the ray (no magnet cutoff) @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await page.locator('gnumarus-shell [aria-label="Brush options"] select#brushPreset').selectOption("Pixel Hard");
  await selectTool(page, "Assistants");
  await selectAssistantKind(page, "vanishing-point");
  const vpTarget = await layerScreenTarget(page, 32, 32);
  await page.mouse.click(vpTarget.x, vpTarget.y);
  await runAction(page, "tool-brush");
  await setBrushColor(page, "#ff0000");
  // 3px downward drift over an 8px run: the old 12px-screen magnet (1.5px at
  // zoom 8) would let this go free; the directional lock must pull it back.
  await dragRect(page, 40, 32, 48, 35);
  expect(await readPixel(page, 48, 32)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await readPixel(page, 48, 35)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
});

test("vanishing point locks strokes to the opposite side of the VP @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await page.locator('gnumarus-shell [aria-label="Brush options"] select#brushPreset').selectOption("Pixel Hard");
  await selectTool(page, "Assistants");
  await selectAssistantKind(page, "vanishing-point");
  const vpTarget = await layerScreenTarget(page, 40, 32);
  await page.mouse.click(vpTarget.x, vpTarget.y);
  await runAction(page, "tool-brush");
  await setBrushColor(page, "#ff0000");
  // Start east of the VP, end west with a 1px drift: the infinite line
  // (t negative) keeps the whole stroke on y=32.
  await dragRect(page, 48, 32, 24, 33);
  expect(await readPixel(page, 24, 32)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await readPixel(page, 24, 33)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  expect(await readPixel(page, 32, 32)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
});

test("vanishing point shows a dynamic VP-to-cursor line @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await page.locator('gnumarus-shell [aria-label="Brush options"] select#brushPreset').selectOption("Pixel Hard");
  await selectTool(page, "Assistants");
  await selectAssistantKind(page, "vanishing-point");
  const vpTarget = await layerScreenTarget(page, 32, 32);
  await page.mouse.click(vpTarget.x, vpTarget.y);
  await runAction(page, "tool-brush");
  const hover = await layerScreenTarget(page, 48, 40);
  await page.mouse.move(hover.x, hover.y);
  const dynamic = page.locator('gnumarus-shell [data-testid="assistant-dynamic"]');
  await expect.poll(async () => dynamic.count()).toBeGreaterThan(0);
  // The dynamic ray must pass through both the VP and the cursor: measure
  // each point's distance to the drawn infinite line (container pixels).
  const box = await page.locator("gnumarus-shell canvas").boundingBox();
  if (box === null) {
    throw new Error("canvas has no bounding box");
  }
  const toContainer = (client: { x: number; y: number }): [number, number] => [client.x - box.x, client.y - box.y];
  const vpContainer = toContainer(vpTarget);
  const cursorContainer = toContainer(hover);
  const line = await page.evaluate(() => {
    const root = document.querySelector("gnumarus-shell")?.shadowRoot;
    const path = root?.querySelector('[data-testid="assistant-dynamic"]') as SVGPathElement | null;
    const d = path?.getAttribute("d") ?? "";
    const nums = d.split(/[ML]/).filter((part) => part.length > 0).map((part) => part.split(",").map(Number));
    if (nums.length < 2) {
      return null;
    }
    const first = nums[0] as [number, number] | undefined;
    const last = nums[nums.length - 1] as [number, number] | undefined;
    if (first === undefined || last === undefined || first.some((v) => !Number.isFinite(v)) || last.some((v) => !Number.isFinite(v))) {
      return null;
    }
    return { first, last };
  });
  expect(line).not.toBeNull();
  if (line !== null) {
    const [ax, ay] = line.first;
    const [bx, by] = line.last;
    const length = Math.hypot(bx - ax, by - ay);
    expect(length).toBeGreaterThan(50);
    const distanceToLine = (px: number, py: number): number =>
      Math.abs((by - ay) * px - (bx - ax) * py + bx * ay - by * ax) / (length === 0 ? 1 : length);
    expect(distanceToLine(vpContainer[0], vpContainer[1])).toBeLessThan(2);
    expect(distanceToLine(cursorContainer[0], cursorContainer[1])).toBeLessThan(2);
  }
});

test("vanishing point latches a fresh ray per stroke @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await page.locator('gnumarus-shell [aria-label="Brush options"] select#brushPreset').selectOption("Pixel Hard");
  await selectTool(page, "Assistants");
  await selectAssistantKind(page, "vanishing-point");
  const vpTarget = await layerScreenTarget(page, 32, 32);
  await page.mouse.click(vpTarget.x, vpTarget.y);
  await runAction(page, "tool-brush");
  await setBrushColor(page, "#ff0000");
  // First stroke: horizontal ray east of the VP.
  await dragRect(page, 40, 32, 48, 35);
  expect(await readPixel(page, 48, 32)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  // Second stroke: vertical ray south of the VP must not reuse the first
  // stroke's origin (the old endStroke never cleared the latch).
  await dragRect(page, 32, 40, 33, 48);
  expect(await readPixel(page, 32, 48)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await readPixel(page, 33, 48)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
});
