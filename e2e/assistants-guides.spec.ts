import { expect, test } from "@playwright/test";
import {
  createEllipseAssistant,
  dragRect,
  layerScreenTarget,
  loadBlankProject,
  paintDot,
  readPixel,
  selectTool,
  setAssistantSnapDistance,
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

test("parallel ruler snaps to the temporary through the stroke start, never the base @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await page.locator('gnumarus-shell [aria-label="Brush options"] select#brushPreset').selectOption("Pixel Hard");
  await selectTool(page, "Assistants");
  await selectAssistantKind(page, "parallel-ruler");
  await dragRect(page, 12, 32, 52, 32);
  expect(await assistantTypes(page)).toEqual(["parallel-ruler"]);
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { engine?: { setZoom(zoom: number): void } } };
    root.__gnumarus?.engine?.setZoom(8);
  });
  await runAction(page, "tool-brush");
  await setBrushColor(page, "#ff0000");
  // Start 3px below the horizontal base and drag parallel to it: the stroke
  // must stay on the temporary y=35, never snap down to the base y=32.
  await dragRect(page, 20, 35, 48, 35);
  expect(await readPixel(page, 30, 35)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await readPixel(page, 30, 32)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  expect(await readPixel(page, 30, 36)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
});

test("parallel ruler temporary restarts every stroke @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await page.locator('gnumarus-shell [aria-label="Brush options"] select#brushPreset').selectOption("Pixel Hard");
  await selectTool(page, "Assistants");
  await selectAssistantKind(page, "parallel-ruler");
  await dragRect(page, 12, 32, 52, 32);
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { engine?: { setZoom(zoom: number): void } } };
    root.__gnumarus?.engine?.setZoom(8);
  });
  await runAction(page, "tool-brush");
  await setBrushColor(page, "#ff0000");
  await dragRect(page, 20, 35, 48, 35);
  expect(await readPixel(page, 30, 35)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  // A new stroke elsewhere pins a new temporary: y=40, not the old y=35.
  await dragRect(page, 20, 40, 48, 40);
  expect(await readPixel(page, 30, 40)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await readPixel(page, 30, 35)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
});

test("parallel ruler locks drift beyond the magnet cutoff @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await page.locator('gnumarus-shell [aria-label="Brush options"] select#brushPreset').selectOption("Pixel Hard");
  await selectTool(page, "Assistants");
  await selectAssistantKind(page, "parallel-ruler");
  await dragRect(page, 12, 32, 52, 32);
  await selectTool(page, "Assistants");
  await setAssistantSnapDistance(page, 12);
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { engine?: { setZoom(zoom: number): void } } };
    root.__gnumarus?.engine?.setZoom(8);
  });
  await runAction(page, "tool-brush");
  await setBrushColor(page, "#ff0000");
  // 3px drift over the run: the tight 12px magnet (1.5px at zoom 8) would
  // let this go free; the temporary lock must pull it back to y=35.
  await dragRect(page, 20, 35, 48, 38);
  expect(await readPixel(page, 48, 35)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await readPixel(page, 48, 38)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
});

test("parallel ruler shows its temporary while stroking @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await page.locator('gnumarus-shell [aria-label="Brush options"] select#brushPreset').selectOption("Pixel Hard");
  await selectTool(page, "Assistants");
  await selectAssistantKind(page, "parallel-ruler");
  await dragRect(page, 12, 32, 52, 32);
  await runAction(page, "tool-brush");
  const from = await layerScreenTarget(page, 20, 35);
  const to = await layerScreenTarget(page, 48, 35);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 5 });
  const dynamic = page.locator('gnumarus-shell [data-testid="assistant-dynamic"]');
  await expect.poll(async () => dynamic.count()).toBeGreaterThan(0);
  await page.mouse.up();
  // The temporary vanishes with the stroke (hidden, kept pooled in the DOM).
  await expect
    .poll(async () =>
      page.evaluate(() => {
        const root = document.querySelector("gnumarus-shell")?.shadowRoot;
        const paths = root?.querySelectorAll('[data-testid="assistant-dynamic"]') ?? [];
        let visible = 0;
        paths.forEach((path) => {
          if ((path as SVGPathElement).style.display !== "none") {
            visible += 1;
          }
        });
        return visible;
      }),
    )
    .toBe(0);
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
  await createEllipseAssistant(page, 12, 32, 52, 32, 32, 42);
  expect(await assistantTypes(page)).toEqual(["ellipse"]);
  await runAction(page, "tool-brush");
  // Just outside the rightmost curve point: snapped back onto it.
  await paintDot(page, "#ff0000", 53, 32);
  expect(await readPixel(page, 52, 32)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await readPixel(page, 53, 32)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
});

test("ellipse snaps strokes to a rotated curve @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await page.locator('gnumarus-shell [aria-label="Brush options"] select#brushPreset').selectOption("Pixel Hard");
  await selectTool(page, "Assistants");
  await selectAssistantKind(page, "ellipse");
  // Diagonal diameter p1-p2 with an off-axis rim point: rotated ellipse.
  await createEllipseAssistant(page, 20, 20, 44, 44, 20, 44);
  expect(await assistantTypes(page)).toEqual(["ellipse"]);
  const handles = await page.evaluate(() => {
    const root = window as unknown as {
      __gnumarus?: { engine?: { getAssistants(): Array<{ handles: Array<{ x: number; y: number }> }> } };
    };
    return root.__gnumarus?.engine?.getAssistants()?.[0]?.handles ?? [];
  });
  expect(handles).toHaveLength(3);
  await runAction(page, "tool-brush");
  // The third click lies on the ellipse by construction: a dot there stays.
  await paintDot(page, "#ff0000", 20, 44);
  expect(await readPixel(page, 20, 44)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
});

test("ellipse 3-click build cancels on Esc @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await selectTool(page, "Assistants");
  await selectAssistantKind(page, "ellipse");
  const p1 = await layerScreenTarget(page, 20, 20);
  const p2 = await layerScreenTarget(page, 44, 44);
  await page.mouse.click(p1.x, p1.y);
  await page.mouse.click(p2.x, p2.y);
  await page.keyboard.press("Escape");
  expect(await assistantTypes(page)).toEqual([]);
});

test("ellipse stroke through the middle breaks instead of jumping @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await page.locator('gnumarus-shell [aria-label="Brush options"] select#brushPreset').selectOption("Pixel Hard");
  await selectTool(page, "Assistants");
  await selectAssistantKind(page, "ellipse");
  await createEllipseAssistant(page, 12, 32, 52, 32, 32, 52);
  expect(await assistantTypes(page)).toEqual(["ellipse"]);
  await runAction(page, "tool-brush");
  await setBrushColor(page, "#ff0000");
  // Straight diameter right-to-left through the center: the snap would jump
  // from the rightmost to the leftmost in one input pixel; the break must
  // leave the middle empty instead of painting the chord.
  await dragRect(page, 52, 32, 12, 32);
  expect(await readPixel(page, 52, 32)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await readPixel(page, 12, 32)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await readPixel(page, 32, 32)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
});

test("scribbling across the magnet edge breaks long ticks @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 128);
  await page.locator('gnumarus-shell [aria-label="Brush options"] select#brushPreset').selectOption("Pixel Hard");
  await selectTool(page, "Assistants");
  await selectAssistantKind(page, "ellipse");
  await createEllipseAssistant(page, 40, 64, 88, 64, 64, 88);
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { engine?: { setZoom(zoom: number): void } } };
    root.__gnumarus?.engine?.setZoom(8);
  });
  await runAction(page, "tool-brush");
  await setBrushColor(page, "#ff0000");
  // Rightmost (88,64), 25px reach at zoom 8: just inside (112,64, 24px) to
  // just outside (114,64, 26px): a 2px mouse step would otherwise paint a
  // 26px tick back to the guide.
  await dragRect(page, 112, 64, 114, 64);
  expect(await readPixel(page, 114, 64)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await readPixel(page, 100, 64)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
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

test("concentric ellipse never snaps to the base, only its temporary @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await page.locator('gnumarus-shell [aria-label="Brush options"] select#brushPreset').selectOption("Pixel Hard");
  await selectTool(page, "Assistants");
  await selectAssistantKind(page, "concentric-ellipse");
  await createEllipseAssistant(page, 12, 32, 52, 32, 32, 52);
  expect(await assistantTypes(page)).toEqual(["concentric-ellipse"]);
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { engine?: { setZoom(zoom: number): void } } };
    root.__gnumarus?.engine?.setZoom(8);
  });
  await runAction(page, "tool-brush");
  await setBrushColor(page, "#ff0000");
  // Base circle center (32,32) radius 20. A dot 8px east of the center
  // defines its own temporary radius 8 and must stay (old rings would
  // pull it back to the 6.6px inner ring at x=38).
  await paintDot(page, "#ff0000", 40, 32);
  expect(await readPixel(page, 40, 32)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await readPixel(page, 38, 32)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
});

test("concentric temporary restarts every stroke @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await page.locator('gnumarus-shell [aria-label="Brush options"] select#brushPreset').selectOption("Pixel Hard");
  await selectTool(page, "Assistants");
  await selectAssistantKind(page, "concentric-ellipse");
  await createEllipseAssistant(page, 12, 32, 52, 32, 32, 52);
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { engine?: { setZoom(zoom: number): void } } };
    root.__gnumarus?.engine?.setZoom(8);
  });
  await runAction(page, "tool-brush");
  await setBrushColor(page, "#ff0000");
  await paintDot(page, "#ff0000", 40, 32);
  expect(await readPixel(page, 40, 32)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  // A new dot further east pins a new temporary (radius 13), not the old one.
  await paintDot(page, "#ff0000", 45, 32);
  expect(await readPixel(page, 45, 32)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await readPixel(page, 40, 32)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
});

test("concentric locks drift beyond the magnet cutoff @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await page.locator('gnumarus-shell [aria-label="Brush options"] select#brushPreset').selectOption("Pixel Hard");
  await selectTool(page, "Assistants");
  await selectAssistantKind(page, "concentric-ellipse");
  await createEllipseAssistant(page, 12, 32, 52, 32, 32, 52);
  await selectTool(page, "Assistants");
  await setAssistantSnapDistance(page, 12);
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { engine?: { setZoom(zoom: number): void } } };
    root.__gnumarus?.engine?.setZoom(8);
  });
  await runAction(page, "tool-brush");
  await setBrushColor(page, "#ff0000");
  // Start on the temporary east (40,32, radius 8) and drift 3px south:
  // the tight 12px magnet (1.5px at zoom 8) would let this go free (painting
  // the vertical x=40 line), but the temporary lock must pull it back, so
  // the free endpoint stays empty.
  await dragRect(page, 40, 32, 40, 35);
  expect(await readPixel(page, 40, 32)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await readPixel(page, 40, 35)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
});

test("concentric shows its temporary while stroking @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await page.locator('gnumarus-shell [aria-label="Brush options"] select#brushPreset').selectOption("Pixel Hard");
  await selectTool(page, "Assistants");
  await selectAssistantKind(page, "concentric-ellipse");
  await createEllipseAssistant(page, 12, 32, 52, 32, 32, 52);
  await runAction(page, "tool-brush");
  const from = await layerScreenTarget(page, 40, 32);
  const to = await layerScreenTarget(page, 40, 40);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 5 });
  const dynamic = page.locator('gnumarus-shell [data-testid="assistant-dynamic"]');
  await expect.poll(async () => dynamic.count()).toBeGreaterThan(0);
  await page.mouse.up();
  await expect
    .poll(async () =>
      page.evaluate(() => {
        const root = document.querySelector("gnumarus-shell")?.shadowRoot;
        const paths = root?.querySelectorAll('[data-testid="assistant-dynamic"]') ?? [];
        let visible = 0;
        paths.forEach((path) => {
          if ((path as SVGPathElement).style.display !== "none") {
            visible += 1;
          }
        });
        return visible;
      }),
    )
    .toBe(0);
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

test("perspective illegal quad draws triangle and spokes, no snap @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await selectTool(page, "Assistants");
  await selectAssistantKind(page, "perspective");
  await dragRect(page, 12, 12, 50, 52);
  expect(await assistantTypes(page)).toEqual(["perspective"]);
  const box = await page.locator("gnumarus-shell canvas").boundingBox();
  if (box === null) {
    throw new Error("canvas has no bounding box");
  }
  const handles = await page.evaluate(() => {
    const root = window as unknown as {
      __gnumarus?: { engine?: { getAssistantsOverlayState(): Array<{ handles: Array<{ x: number; y: number }> }> } };
    };
    return root.__gnumarus?.engine?.getAssistantsOverlayState()?.[0]?.handles ?? [];
  });
  const target = handles[1];
  if (target === undefined) {
    throw new Error("perspective quad has no second handle");
  }
  const inside = await layerScreenTarget(page, 16, 48);
  await page.mouse.move(box.x + target.x, box.y + target.y);
  await page.mouse.down();
  await page.mouse.move(inside.x, inside.y, { steps: 5 });
  await page.mouse.up();
  const polylines = await page.evaluate(() => {
    const root = window as unknown as {
      __gnumarus?: { engine?: { getAssistantsOverlayState(): Array<{ polylines: Array<Array<unknown>> }> } };
    };
    return root.__gnumarus?.engine?.getAssistantsOverlayState()?.[0]?.polylines.length ?? 0;
  });
  expect(polylines).toBe(4);
  await runAction(page, "tool-brush");
  await setBrushColor(page, "#ff0000");
  await paintDot(page, "#ff0000", 32, 32);
  expect(await readPixel(page, 32, 32)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
});

test("two-point locks strokes to the chosen ray @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await page.locator('gnumarus-shell [aria-label="Brush options"] select#brushPreset').selectOption("Pixel Hard");
  await selectTool(page, "Assistants");
  await selectAssistantKind(page, "two-point");
  await createEllipseAssistant(page, 30, 20, 30, 44, 30, 32);
  expect(await assistantTypes(page)).toEqual(["two-point"]);
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { engine?: { setZoom(zoom: number): void } } };
    root.__gnumarus?.engine?.setZoom(8);
  });
  await runAction(page, "tool-brush");
  await setBrushColor(page, "#ff0000");
  // Start on the VP1 rail (diagonal up-left), then bend toward the VP2 side.
  // The per-stroke lock holds VP1 instead of jumping rails mid-stroke.
  const p0 = await layerScreenTarget(page, 40, 32);
  const p1 = await layerScreenTarget(page, 36, 27);
  const p2 = await layerScreenTarget(page, 44, 28);
  await page.mouse.move(p0.x, p0.y);
  await page.mouse.down();
  await page.mouse.move(p1.x, p1.y, { steps: 5 });
  await page.mouse.move(p2.x, p2.y, { steps: 5 });
  await page.mouse.up();
  // Locked to VP1: paints near the VP1 rail, not the VP2 rail point (44,27).
  expect(await readPixel(page, 39, 31)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await readPixel(page, 44, 27)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
});

test("two-point shows pending handles while building @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await selectTool(page, "Assistants");
  await selectAssistantKind(page, "two-point");
  const p1 = await layerScreenTarget(page, 30, 20);
  await page.mouse.click(p1.x, p1.y);
  await expect(page.locator('gnumarus-shell [data-testid="assistant-handle"]')).toHaveCount(1);
  const p2 = await layerScreenTarget(page, 30, 44);
  await page.mouse.click(p2.x, p2.y);
  await expect(page.locator('gnumarus-shell [data-testid="assistant-handle"]')).toHaveCount(2);
  expect(await assistantTypes(page)).toEqual([]);
});

test("two-point vertical rail through the stroke start @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await page.locator('gnumarus-shell [aria-label="Brush options"] select#brushPreset').selectOption("Pixel Hard");
  await selectTool(page, "Assistants");
  await selectAssistantKind(page, "two-point");
  await createEllipseAssistant(page, 30, 20, 30, 44, 30, 32);
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { engine?: { setZoom(zoom: number): void } } };
    root.__gnumarus?.engine?.setZoom(8);
  });
  await runAction(page, "tool-brush");
  await setBrushColor(page, "#ff0000");
  // Horizontal drag locks the vertical rail (perpendicular to the horizon).
  await dragRect(page, 40, 32, 48, 32);
  expect(await readPixel(page, 48, 32)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await readPixel(page, 48, 33)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
});

test("fisheye snaps to temporaries sharing the base diameter @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await page.locator('gnumarus-shell [aria-label="Brush options"] select#brushPreset').selectOption("Pixel Hard");
  await selectTool(page, "Assistants");
  await selectAssistantKind(page, "fisheye-point");
  await createEllipseAssistant(page, 12, 32, 52, 32, 32, 42);
  expect(await assistantTypes(page)).toEqual(["fisheye-point"]);
  const handles = await page.evaluate(() => {
    const root = window as unknown as {
      __gnumarus?: { engine?: { getAssistants(): Array<{ handles: Array<{ x: number; y: number }> }> } };
    };
    return root.__gnumarus?.engine?.getAssistants()?.[0]?.handles ?? [];
  });
  expect(handles).toHaveLength(3);
  await runAction(page, "tool-brush");
  // Central strip: dot on the temporary stays, not pulled to the base rim.
  await paintDot(page, "#ff0000", 32, 37);
  expect(await readPixel(page, 32, 37)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  // Neighboring strip right of h1: same diameter, second diameter from the origin.
  await paintDot(page, "#00ff00", 62, 37);
  expect(await readPixel(page, 62, 37)).toEqual({ r: 0, g: 255, b: 0, a: 255 });
  // On the diameter axis: no temporary, free painting stays.
  await paintDot(page, "#0000ff", 40, 32);
  expect(await readPixel(page, 40, 32)).toEqual({ r: 0, g: 0, b: 255, a: 255 });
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
  // Inscribed ellipse touches the right side at (50,32): one pixel outside
  // snaps back onto the touch point.
  await paintDot(page, "#ff0000", 51, 32);
  expect(await readPixel(page, 50, 32)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await readPixel(page, 51, 32)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
});

test("perspective ellipse illegal quad draws triangle and spokes, no snap @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await selectTool(page, "Assistants");
  await selectAssistantKind(page, "perspective-ellipse");
  await dragRect(page, 12, 12, 50, 52);
  expect(await assistantTypes(page)).toEqual(["perspective-ellipse"]);
  // Drag the top-right corner inside the triangle of the other three
  // (near the bottom-left corner, strictly inside, not on the diagonal).
  const box = await page.locator("gnumarus-shell canvas").boundingBox();
  if (box === null) {
    throw new Error("canvas has no bounding box");
  }
  const handles = await page.evaluate(() => {
    const root = window as unknown as {
      __gnumarus?: { engine?: { getAssistantsOverlayState(): Array<{ handles: Array<{ x: number; y: number }> }> } };
    };
    return root.__gnumarus?.engine?.getAssistantsOverlayState()?.[0]?.handles ?? [];
  });
  // Handles are [TL,TR,BR,BL] in container px: move TR (index 1).
  const target = handles[1];
  if (target === undefined) {
    throw new Error("perspective quad has no second handle");
  }
  const inside = await layerScreenTarget(page, 16, 48);
  await page.mouse.move(box.x + target.x, box.y + target.y);
  await page.mouse.down();
  await page.mouse.move(inside.x, inside.y, { steps: 5 });
  await page.mouse.up();
  const polylines = await page.evaluate(() => {
    const root = window as unknown as {
      __gnumarus?: { engine?: { getAssistantsOverlayState(): Array<{ polylines: Array<Array<unknown>> }> } };
    };
    return root.__gnumarus?.engine?.getAssistantsOverlayState()?.[0]?.polylines.length ?? 0;
  });
  // Triangle plus 3 spokes, no ellipse.
  expect(polylines).toBe(4);
  await runAction(page, "tool-brush");
  await setBrushColor(page, "#ff0000");
  // Illegal quad snaps nowhere: a dot stays where painted (free).
  await paintDot(page, "#ff0000", 32, 32);
  expect(await readPixel(page, 32, 32)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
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
  await createEllipseAssistant(page, 8, 56, 24, 56, 16, 64);
  await selectAssistantKind(page, "vanishing-point");
  const vp = await layerScreenTarget(page, 112, 112);
  await page.mouse.click(vp.x, vp.y);
  await selectAssistantKind(page, "infinite-ruler");
  await dragRect(page, 8, 98, 56, 98);
  await selectAssistantKind(page, "concentric-ellipse");
  await createEllipseAssistant(page, 72, 16, 88, 16, 80, 24);
  await selectAssistantKind(page, "spline");
  await dragRect(page, 72, 86, 104, 102);
  await selectAssistantKind(page, "perspective");
  await dragRect(page, 8, 76, 40, 108);
  await selectAssistantKind(page, "two-point");
  await createEllipseAssistant(page, 64, 56, 64, 60, 64, 58);
  await selectAssistantKind(page, "perspective-ellipse");
  await dragRect(page, 64, 72, 96, 104);
  await selectAssistantKind(page, "fisheye-point");
  await createEllipseAssistant(page, 96, 64, 112, 64, 104, 72);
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


type VpAssistant = { id: string; name: string; handles: Array<{ x: number; y: number }> };

async function vpAssistants(page: import("@playwright/test").Page): Promise<VpAssistant[]> {
  return page.evaluate(() => {
    const root = window as unknown as {
      __gnumarus?: { engine?: { getAssistants(): Array<{ id: string; name: string; handles: Array<{ x: number; y: number }> }> } };
    };
    return (root.__gnumarus?.engine?.getAssistants() ?? []).map((entry) => ({ id: entry.id, name: entry.name, handles: entry.handles }));
  });
}

async function plantVp(page: import("@playwright/test").Page): Promise<VpAssistant> {
  await selectAssistantKind(page, "vanishing-point");
  const center = await layerScreenTarget(page, 128, 128);
  await page.mouse.click(center.x, center.y);
  const assistants = await vpAssistants(page);
  if (assistants.length !== 1 || assistants[0] === undefined) {
    throw new Error("vanishing point was not created");
  }
  return assistants[0];
}

async function dragProject(page: import("@playwright/test").Page, from: { x: number; y: number }, to: { x: number; y: number }): Promise<void> {
  // Project coords map to image pixels 1:1 on the identity layer (256px canvas: image = project + 128).
  const fromScreen = await layerScreenTarget(page, from.x + 128, from.y + 128);
  const toScreen = await layerScreenTarget(page, to.x + 128, to.y + 128);
  await page.mouse.move(fromScreen.x, fromScreen.y);
  await page.mouse.down();
  await page.mouse.move(toScreen.x, toScreen.y, { steps: 5 });
  await page.mouse.up();
}


function expectNear(actual: number | undefined, expected: number, tolerance = 1): void {
  expect(Math.abs((actual ?? Number.NaN) - expected)).toBeLessThan(tolerance);
}

function closeHandles(handles: Array<{ x: number; y: number }> | undefined, expected: Array<{ x: number; y: number }>): void {
  expect(handles).toHaveLength(expected.length);
  for (let index = 0; index < expected.length; index += 1) {
    expect(handles?.[index]?.x ?? Number.NaN).toBeCloseTo(expected[index]?.x ?? Number.NaN, 0);
    expect(handles?.[index]?.y ?? Number.NaN).toBeCloseTo(expected[index]?.y ?? Number.NaN, 0);
  }
}

test("vanishing point plants a 5-handle rig named after its kind @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 256);
  await selectTool(page, "Assistants");
  const created = await plantVp(page);
  expect(created.name).toBe("Vanishing point 1");
  const center = created.handles[0] as { x: number; y: number };
  closeHandles(created.handles, [
    center,
    { x: center.x - 32, y: center.y },
    { x: center.x - 64, y: center.y },
    { x: center.x + 32, y: center.y },
    { x: center.x + 64, y: center.y },
  ]);
});

test("vanishing point middle drag rotates the arm around the center @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 256);
  await selectTool(page, "Assistants");
  const created = await plantVp(page);
  const middle = created.handles[1] as { x: number; y: number };
  const center = created.handles[0] as { x: number; y: number };
  await dragProject(page, middle, { x: middle.x, y: middle.y + 32 });
  const assistants = await vpAssistants(page);
  const handles = assistants[0]?.handles;
  // Center stays, middle follows the cursor.
  expect(handles?.[0]?.x).toBeCloseTo(center.x, 0);
  expect(handles?.[0]?.y).toBeCloseTo(center.y, 0);
  expectNear(handles?.[1]?.x, middle.x);
  expectNear(handles?.[1]?.y, middle.y + 32);
  // Old middle->tip length 32 preserved along the new ray (ray + 32).
  const tip = handles?.[2] as { x: number; y: number } | undefined;
  const movedMiddle = handles?.[1] as { x: number; y: number } | undefined;
  expect(tip).toBeDefined();
  expect(movedMiddle).toBeDefined();
  if (tip !== undefined && movedMiddle !== undefined) {
    const ray = Math.hypot(movedMiddle.x - center.x, movedMiddle.y - center.y);
    expect(Math.hypot(tip.x - center.x, tip.y - center.y)).toBeCloseTo(ray + 32, 0);
    // Collinear with center and the actual middle.
    const cross = (tip.x - center.x) * (movedMiddle.y - center.y) - (tip.y - center.y) * (movedMiddle.x - center.x);
    expect(Math.abs(cross) / (ray + 32)).toBeLessThan(0.05);
  }
  // The other arm is untouched.
  const otherMiddle = created.handles[3] as { x: number; y: number };
  const otherTip = created.handles[4] as { x: number; y: number };
  expect(handles?.[3]?.x).toBeCloseTo(otherMiddle.x, 0);
  expect(handles?.[3]?.y).toBeCloseTo(otherMiddle.y, 0);
  expect(handles?.[4]?.x).toBeCloseTo(otherTip.x, 0);
  expect(handles?.[4]?.y).toBeCloseTo(otherTip.y, 0);
});

test("vanishing point tip drag levers the center to the arm crossing @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 256);
  await selectTool(page, "Assistants");
  const created = await plantVp(page);
  const tip = created.handles[2] as { x: number; y: number };
  const middle = created.handles[1] as { x: number; y: number };
  const center = created.handles[0] as { x: number; y: number };
  await dragProject(page, tip, { x: tip.x, y: tip.y + 32 });
  const assistants = await vpAssistants(page);
  const handles = assistants[0]?.handles;
  // Arm A through middle->dragged tip meets arm B (horizontal) at the middle's x.
  expect(handles?.[0]?.x).toBeCloseTo(middle.x, 0);
  expect(handles?.[0]?.y).toBeCloseTo(center.y, 0);
  expect(handles?.[1]?.x).toBeCloseTo(middle.x, 0);
  expect(handles?.[1]?.y).toBeCloseTo(middle.y, 0);
  expectNear(handles?.[2]?.x, tip.x);
  expectNear(handles?.[2]?.y, tip.y + 32);
  const otherMiddle = created.handles[3] as { x: number; y: number };
  const otherTip = created.handles[4] as { x: number; y: number };
  expect(handles?.[3]?.x).toBeCloseTo(otherMiddle.x, 0);
  expect(handles?.[4]?.x).toBeCloseTo(otherTip.x, 0);
});

test("vanishing point center drag re-extends both tips @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 256);
  await selectTool(page, "Assistants");
  const created = await plantVp(page);
  const center = created.handles[0] as { x: number; y: number };
  const moved = { x: center.x + 10, y: center.y + 10 };
  await dragProject(page, center, moved);
  const assistants = await vpAssistants(page);
  const handles = assistants[0]?.handles;
  expectNear(handles?.[0]?.x, moved.x);
  expectNear(handles?.[0]?.y, moved.y);
  // Middles stay pinned; each tip lands on its new ray at ray + 32.
  const middleA = created.handles[1] as { x: number; y: number };
  const middleB = created.handles[3] as { x: number; y: number };
  expect(handles?.[1]?.x).toBeCloseTo(middleA.x, 0);
  expect(handles?.[1]?.y).toBeCloseTo(middleA.y, 0);
  expect(handles?.[3]?.x).toBeCloseTo(middleB.x, 0);
  expect(handles?.[3]?.y).toBeCloseTo(middleB.y, 0);
  for (const [slot, middle] of [[2, middleA], [4, middleB]] as const) {
    const tip = (handles as Array<{ x: number; y: number }>)[slot] as { x: number; y: number };
    const ray = Math.hypot(middle.x - moved.x, middle.y - moved.y);
    expect(Math.hypot(tip.x - moved.x, tip.y - moved.y)).toBeCloseTo(ray + 32, 0);
  }
});

test("vanishing point arm grab moves the whole rig rigidly @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 256);
  await selectTool(page, "Assistants");
  const created = await plantVp(page);
  const middle = created.handles[1] as { x: number; y: number };
  const tip = created.handles[2] as { x: number; y: number };
  // Grab the middle of arm A (no handle within 10px) and shift +10 x.
  await dragProject(page, { x: (middle.x + tip.x) / 2, y: (middle.y + tip.y) / 2 }, { x: (middle.x + tip.x) / 2 + 10, y: (middle.y + tip.y) / 2 });
  const assistants = await vpAssistants(page);
  closeHandles(assistants[0]?.handles, created.handles.map((handle) => ({ x: handle.x + 10, y: handle.y })));
});

test("vanishing point rig survives save and reopen @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 256);
  await selectTool(page, "Assistants");
  await plantVp(page);
  const project = await stubProjectDirectory(page);
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Save Project", exact: true }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Saved to MockProject");
  const saved = await project.writtenProject();
  expect(saved).not.toBeNull();
  const meta = JSON.parse(saved as string) as { assistants?: Array<{ type: string; handles: Array<{ x: number; y: number }> }> };
  expect(meta.assistants?.[0]?.type).toBe("vanishing-point");
  expect(meta.assistants?.[0]?.handles).toHaveLength(5);
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Open Project", exact: true }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Opened MockProject");
  const assistants = await vpAssistants(page);
  expect(assistants).toHaveLength(1);
  expect(assistants[0]?.handles).toHaveLength(5);
});
