import { expect, test, type Page } from "@playwright/test";
import {
  clickLayerPoint,
  dragRect,
  getPendingResizeHandle,
  getSelectionHandle,
  getViewState,
  layerScreenTarget,
  loadBlankProject,
  paintDot,
  selectTool,
  setBrushColor,
} from "./e2e-helpers";

function selectionSizeSpan(page: Page) {
  return page.locator('gnumarus-shell [data-testid="status-selection-size"]');
}

async function expectSelectionSize(page: Page, width: number, height: number): Promise<void> {
  const span = selectionSizeSpan(page);
  await expect(span).toBeVisible();
  await expect(span).toHaveText(`Selection: ${width} x ${height} px`);
}

async function engineSelectionSize(page: Page): Promise<{ width: number; height: number } | null> {
  return page.evaluate(() => {
    const root = window as unknown as {
      __gnumarus?: { engine?: { getSelectionMaskSize(): { width: number; height: number } | null } };
    };
    return root.__gnumarus?.engine?.getSelectionMaskSize() ?? null;
  });
}

/** Tight bounding box of the active mask, computed independently from test pixels. */
async function maskTightSize(page: Page): Promise<{ width: number; height: number } | null> {
  return page.evaluate(() => {
    const root = window as unknown as {
      __gnumarus?: {
        engine?: {
          getFloatingSelectionMask(): {
            x: number;
            y: number;
            width: number;
            height: number;
            mask: number[];
          } | null;
        };
      };
    };
    const info = root.__gnumarus?.engine?.getFloatingSelectionMask() ?? null;
    if (info === null) {
      return null;
    }
    let minX = info.width;
    let minY = info.height;
    let maxX = -1;
    let maxY = -1;
    for (let y = 0; y < info.height; y += 1) {
      for (let x = 0; x < info.width; x += 1) {
        if ((info.mask[y * info.width + x] ?? 0) === 0) {
          continue;
        }
        minX = Math.min(minX, x);
        minY = Math.min(minY, y);
        maxX = Math.max(maxX, x);
        maxY = Math.max(maxY, y);
      }
    }
    return maxX < 0 ? null : { width: maxX - minX + 1, height: maxY - minY + 1 };
  });
}

test("rectangular selection shows its tight mask size, follows pending resize and clears on Escape @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await expect(selectionSizeSpan(page)).toBeHidden();
  await selectTool(page, "Rectangular selection");
  await dragRect(page, 10, 12, 29, 21);
  await expectSelectionSize(page, 20, 10);
  expect(await engineSelectionSize(page)).toEqual({ width: 20, height: 10 });

  // Resizing the pending selection updates the reported box live.
  const zoom = (await getViewState(page)).zoom;
  const handle = await getPendingResizeHandle(page, "se");
  await page.mouse.move(handle.x, handle.y);
  await page.mouse.down();
  await page.mouse.move(handle.x + 5 * zoom, handle.y + 3 * zoom, { steps: 6 });
  await page.mouse.up();
  await expectSelectionSize(page, 25, 13);
  expect(await engineSelectionSize(page)).toEqual({ width: 25, height: 13 });
  expect(await maskTightSize(page)).toEqual({ width: 25, height: 13 });

  await page.keyboard.press("Escape");
  await expect(selectionSizeSpan(page)).toBeHidden();
  expect(await engineSelectionSize(page)).toBeNull();
});

test("every selection tool reports its mask bounding box @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);

  // Elliptical selection: 11x11 drag box and its tight mask match.
  await selectTool(page, "Elliptical selection");
  await dragRect(page, 10, 10, 20, 20);
  await expectSelectionSize(page, 11, 11);
  await page.keyboard.press("Escape");
  await expect(selectionSizeSpan(page)).toBeHidden();

  // Freehand lasso.
  await selectTool(page, "Freehand lasso");
  const lassoCorners = [
    await layerScreenTarget(page, 10, 10),
    await layerScreenTarget(page, 30, 10),
    await layerScreenTarget(page, 10, 30),
  ];
  const first = lassoCorners[0];
  if (first === undefined) {
    throw new Error("lasso start has no screen target");
  }
  await page.mouse.move(first.x, first.y);
  await page.mouse.down();
  for (const corner of lassoCorners.slice(1)) {
    await page.mouse.move(corner.x, corner.y, { steps: 5 });
  }
  await page.mouse.move(first.x, first.y, { steps: 5 });
  await page.mouse.up();
  const lassoSize = await maskTightSize(page);
  expect(lassoSize).not.toBeNull();
  await expectSelectionSize(page, lassoSize?.width ?? 0, lassoSize?.height ?? 0);
  await page.keyboard.press("Escape");
  await expect(selectionSizeSpan(page)).toBeHidden();

  // Polygonal lasso commits with Enter.
  await selectTool(page, "Polygonal lasso");
  await clickLayerPoint(page, 10, 10);
  await clickLayerPoint(page, 32, 10);
  await clickLayerPoint(page, 10, 32);
  await page.keyboard.press("Enter");
  const polySize = await maskTightSize(page);
  expect(polySize).not.toBeNull();
  await expectSelectionSize(page, polySize?.width ?? 0, polySize?.height ?? 0);
  await page.keyboard.press("Escape");
  await expect(selectionSizeSpan(page)).toBeHidden();

  // Color selection: one pixel contiguous, then a 31x31 box spanning two dots.
  await selectTool(page, "Brush");
  await page.locator('gnumarus-shell [aria-label="Brush options"] select#brushPreset').selectOption("Pixel Hard");
  await setBrushColor(page, "#0000ff");
  await paintDot(page, "#0000ff", 10, 10);
  await paintDot(page, "#0000ff", 40, 40);
  await selectTool(page, "Color selection");
  await clickLayerPoint(page, 10, 10);
  await expectSelectionSize(page, 1, 1);
  await page.keyboard.press("Escape");
  await expect(selectionSizeSpan(page)).toBeHidden();
  await page.locator("gnumarus-shell input#colorContiguous").uncheck();
  await clickLayerPoint(page, 10, 10);
  await expectSelectionSize(page, 31, 31);
});

test("select all, invert and boolean combinations report tight mask bounds @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await selectTool(page, "Rectangular selection");
  await dragRect(page, 10, 10, 19, 19);
  await expectSelectionSize(page, 10, 10);

  // Shift-add a disjoint box: the tight box spans both shapes.
  await page.keyboard.down("Shift");
  await dragRect(page, 30, 30, 34, 34);
  await page.keyboard.up("Shift");
  await expectSelectionSize(page, 25, 25);

  // Shift+Alt subtracts the second box: the stored buffer keeps the old
  // 25x25 box, but the tight mask bounding box shrinks back to 10x10.
  await page.keyboard.down("Shift");
  await page.keyboard.down("Alt");
  await dragRect(page, 29, 29, 36, 36);
  await page.keyboard.up("Alt");
  await page.keyboard.up("Shift");
  await expectSelectionSize(page, 10, 10);
  expect(await maskTightSize(page)).toEqual({ width: 10, height: 10 });

  // Ctrl+Shift+I: complement covers the texture corners (64x64), and
  // inverting again restores the original 10x10 box.
  await page.keyboard.press("Control+Shift+I");
  await expectSelectionSize(page, 64, 64);
  await page.keyboard.press("Control+Shift+I");
  await expectSelectionSize(page, 10, 10);

  // Ctrl+A selects the whole 64x64 cell texture.
  await page.keyboard.press("Control+a");
  await expectSelectionSize(page, 64, 64);
  expect(await engineSelectionSize(page)).toEqual({ width: 64, height: 64 });

  // Enter clears a pending selection and hides the indicator.
  await page.keyboard.press("Enter");
  await expect(selectionSizeSpan(page)).toBeHidden();
  expect(await engineSelectionSize(page)).toBeNull();
});

test("selection size follows floating transforms and hides after commit @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await selectTool(page, "Rectangular selection");
  await dragRect(page, 28, 28, 32, 32);
  await expectSelectionSize(page, 5, 5);
  await selectTool(page, "Destructive selection transform");
  const zoom = (await getViewState(page)).zoom;
  const anchor = await getSelectionHandle(page, "resize-se");
  await page.mouse.move(anchor.x, anchor.y);
  await page.mouse.down();
  await page.mouse.move(anchor.x + 5 * zoom, anchor.y + 3 * zoom, { steps: 5 });
  await page.mouse.up();
  // 5x5 scaled by 2 horizontally and 1.6 vertically.
  await expectSelectionSize(page, 10, 8);
  expect(await engineSelectionSize(page)).toEqual({ width: 10, height: 8 });
  await page.keyboard.press("Enter");
  await expect(selectionSizeSpan(page)).toBeHidden();
  expect(await engineSelectionSize(page)).toBeNull();
});

test("selection size updates live while dragging, resizing and transforming @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await selectTool(page, "Rectangular selection");
  const start = await layerScreenTarget(page, 10, 12);
  const grown = await layerScreenTarget(page, 29, 21);
  const shrunk = await layerScreenTarget(page, 19, 16);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await expectSelectionSize(page, 1, 1);
  await page.mouse.move(grown.x, grown.y, { steps: 4 });
  await expectSelectionSize(page, 20, 10);
  await page.mouse.move(shrunk.x, shrunk.y, { steps: 3 });
  await expectSelectionSize(page, 10, 5);
  await page.mouse.up();
  await expectSelectionSize(page, 10, 5);

  // Pending resize handles update the dimensions before pointer release.
  const zoom = (await getViewState(page)).zoom;
  const handle = await getPendingResizeHandle(page, "se");
  await page.mouse.move(handle.x, handle.y);
  await page.mouse.down();
  await page.mouse.move(handle.x + 5 * zoom, handle.y + 3 * zoom, { steps: 4 });
  await expectSelectionSize(page, 15, 8);
  await page.mouse.up();
  await expectSelectionSize(page, 15, 8);

  await page.keyboard.press("Escape");
  await expect(selectionSizeSpan(page)).toBeHidden();

  // Destructive selection transforms update live too.
  await dragRect(page, 28, 28, 32, 32);
  await expectSelectionSize(page, 5, 5);
  await selectTool(page, "Destructive selection transform");
  const anchor = await getSelectionHandle(page, "resize-se");
  await page.mouse.move(anchor.x, anchor.y);
  await page.mouse.down();
  await page.mouse.move(anchor.x + 5 * zoom, anchor.y + 3 * zoom, { steps: 5 });
  await expectSelectionSize(page, 10, 8);
  await page.mouse.up();
  await expectSelectionSize(page, 10, 8);
  await page.keyboard.press("Enter");
  await expect(selectionSizeSpan(page)).toBeHidden();
});

test("elliptical selection tight size updates live while dragging @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await selectTool(page, "Elliptical selection");
  const start = await layerScreenTarget(page, 10, 10);
  const flat = await layerScreenTarget(page, 20, 11);
  const round = await layerScreenTarget(page, 20, 20);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await expectSelectionSize(page, 1, 1);
  await page.mouse.move(flat.x, flat.y, { steps: 3 });
  await expectSelectionSize(page, 9, 2);
  await page.mouse.move(round.x, round.y, { steps: 3 });
  await expectSelectionSize(page, 11, 11);
  await page.mouse.up();
  await expectSelectionSize(page, 11, 11);
  await page.keyboard.press("Escape");
  await expect(selectionSizeSpan(page)).toBeHidden();
});

test("lasso and polygonal lasso report live bounds before commit @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);

  await selectTool(page, "Freehand lasso");
  const first = await layerScreenTarget(page, 10, 10);
  const second = await layerScreenTarget(page, 30, 10);
  const third = await layerScreenTarget(page, 30, 30);
  await page.mouse.move(first.x, first.y);
  await page.mouse.down();
  await expectSelectionSize(page, 1, 1);
  await page.mouse.move(second.x, second.y, { steps: 5 });
  await expectSelectionSize(page, 21, 1);
  await page.mouse.move(third.x, third.y, { steps: 5 });
  await expectSelectionSize(page, 21, 21);
  await page.mouse.up();
  await expect(selectionSizeSpan(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(selectionSizeSpan(page)).toBeHidden();

  await selectTool(page, "Polygonal lasso");
  await clickLayerPoint(page, 10, 10);
  await expectSelectionSize(page, 1, 1);
  await clickLayerPoint(page, 30, 10);
  await expectSelectionSize(page, 21, 1);
  await clickLayerPoint(page, 30, 30);
  await expectSelectionSize(page, 21, 21);
  await page.keyboard.press("Enter");
  await expect(selectionSizeSpan(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(selectionSizeSpan(page)).toBeHidden();
});

test("selection size is localized in Brazilian Portuguese @recent", async ({ page }) => {
  await page.addInitScript(() => {
    window.localStorage.setItem("gnumarus.settings.locale.v1", JSON.stringify({ locale: "pt-BR" }));
  });
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await page.keyboard.press("r");
  await dragRect(page, 10, 10, 21, 16);
  const span = selectionSizeSpan(page);
  await expect(span).toBeVisible();
  await expect(span).toHaveText("Seleção: 12 x 7 px");
  expect(await engineSelectionSize(page)).toEqual({ width: 12, height: 7 });
  await page.keyboard.press("Escape");
  await expect(span).toBeHidden();
});
