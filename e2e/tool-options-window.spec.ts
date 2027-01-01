import { expect, test } from "@playwright/test";
import { loadBlankProject } from "./e2e-helpers";

test("general bar starts with the language dropdown, then Tool options and the 3D Lighting label", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  const bar = page.locator('gnumarus-shell [data-testid="editor-options"]');
  await expect(bar.getByRole("button", { name: "Tool options" })).toBeVisible();
  // The language dropdown is the leftmost control of the bar.
  const first = bar.locator(":scope > *").first();
  await expect(first.locator("select#editorLocaleSelect")).toBeVisible();
  await expect(first).toContainText("Language");
  const second = bar.locator(":scope > *").nth(1);
  expect(await second.textContent()).toContain("Tool options");
  await expect(bar).toContainText("3D Lighting");
});

test("tool options window mirrors the bar vertically and edits live", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const bar = page.locator('gnumarus-shell [data-testid="editor-options"]');
  await bar.getByRole("button", { name: "Tool options" }).click();
  const win = page.locator('gnumarus-shell [data-testid="tool-options-window"]');
  await expect(win).toBeVisible();
  // Vertical layout like the color picker side panel.
  await expect(page.locator('gnumarus-shell [data-testid="tool-options-window"]')).toHaveCSS("flex-direction", "column");
  // Same brush size control as the bar; editing in the window updates the bar.
  const winSize = win.locator("#brushSizeWindow");
  await expect(winSize).toHaveValue("16");
  await winSize.fill("7.5");
  await expect(page.locator("gnumarus-shell #brushSize")).toHaveValue("7.5");
  // Switching tools swaps the window content (run via action so the
  // floating window, which sits over the toolbar, never covers the click).
  // Line and curve paint with the brush engine, so their window shows the
  // same brush controls as the brush tool.
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { shell?: { runAction(id: string): boolean } } };
    root.__gnumarus?.shell?.runAction("tool-line");
  });
  await expect(win.locator("#brushSizeWindow")).toBeVisible();
  await win.locator("#brushSizeWindow").fill("3");
  await expect(page.locator("gnumarus-shell #brushSize")).toHaveValue("3");
});

test("tool options window drags by its header and closes", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  const bar = page.locator('gnumarus-shell [data-testid="editor-options"]');
  await bar.getByRole("button", { name: "Tool options" }).click();
  const win = page.locator('gnumarus-shell [data-testid="tool-options-float"]');
  await expect(win).toBeVisible();
  const boxBefore = await win.boundingBox();
  const header = win.locator(".preview-header");
  const headerBox = await header.boundingBox();
  if (boxBefore === null || headerBox === null) {
    throw new Error("tool options window has no bounding box");
  }
  await page.mouse.move(headerBox.x + headerBox.width / 2, headerBox.y + headerBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(headerBox.x + headerBox.width / 2 + 60, headerBox.y + headerBox.height / 2 + 40, { steps: 5 });
  await page.mouse.up();
  const boxAfter = await win.boundingBox();
  if (boxAfter === null) {
    throw new Error("tool options window lost its bounding box");
  }
  expect(Math.round(boxAfter.x - boxBefore.x)).toBe(60);
  expect(Math.round(boxAfter.y - boxBefore.y)).toBe(40);
  // A user resize survives dragging: re-renders only touch the outer
  // positioning anchor, never the inner window dimensions.
  await win.evaluate((element) => {
    (element as HTMLElement).style.width = "420px";
    (element as HTMLElement).style.height = "360px";
  });
  const headerBox2 = await header.boundingBox();
  if (headerBox2 === null) {
    throw new Error("tool options window header lost its bounding box");
  }
  await page.mouse.move(headerBox2.x + headerBox2.width / 2, headerBox2.y + headerBox2.height / 2);
  await page.mouse.down();
  await page.mouse.move(headerBox2.x + headerBox2.width / 2 + 40, headerBox2.y + headerBox2.height / 2 + 30, { steps: 5 });
  await page.mouse.up();
  const boxKept = await win.boundingBox();
  if (boxKept === null) {
    throw new Error("tool options window lost its bounding box");
  }
  expect(boxKept.width).toBeCloseTo(422, -1);
  expect(boxKept.height).toBeCloseTo(362, -1);
  await win.getByRole("button", { name: "Close" }).click();
  await expect(win).toBeHidden();
  await bar.getByRole("button", { name: "Tool options" }).click();
  await expect(win).toBeVisible();
});

test("every tool stacks its options vertically in the window, rows stay in the bar @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const runAction = (id: string): Promise<boolean> =>
    page.evaluate((actionId: string) => {
      const root = window as unknown as { __gnumarus?: { shell?: { runAction(actionId: string): boolean } } };
      return root.__gnumarus?.shell?.runAction(actionId) ?? false;
    }, id);
  // Delegated option groups (shapes, retouch, tile brush) used to lose the
  // window testid and fall back to the horizontal bar layout.
  for (const action of ["tool-rectangle", "tool-shading", "tool-blur", "tool-clone", "tool-recolor", "tool-jumble", "tool-tilebrush"]) {
    expect(await runAction(action)).toBe(true);
    await page.locator('gnumarus-shell [data-testid="tool-options-button"]').click();
    const win = page.locator('gnumarus-shell [data-testid="tool-options-window"]');
    await expect(win).toBeVisible();
    await expect(win).toHaveCSS("flex-direction", "column");
    const first = await win.locator(":scope > *").nth(0).boundingBox();
    const second = await win.locator(":scope > *").nth(1).boundingBox();
    if (first === null || second === null) {
      throw new Error(`dialog options have no boxes for ${action}`);
    }
    expect(second.y).toBeGreaterThan(first.y);
    await page.locator('gnumarus-shell [data-testid="tool-options-float"]').getByRole("button", { name: "Close" }).click();
    await expect(win).toBeHidden();
  }
  // The bar itself keeps the horizontal row layout.
  await expect(page.locator('gnumarus-shell [data-testid="tool-options"]')).toHaveCSS("flex-direction", "row");
});

test("tool options window scrolls to rows past the fold @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const bar = page.locator('gnumarus-shell [data-testid="editor-options"]');
  await bar.getByRole("button", { name: "Tool options" }).click();
  const win = page.locator('gnumarus-shell [data-testid="tool-options-window"]');
  await expect(win).toBeVisible();
  // Late rows (blend mode, accumulate) exist past the tip-dynamics rows.
  await expect(win.locator("#blendModeWindow")).toBeAttached();
  await expect(win.locator("#accumulateWindow")).toBeAttached();
  await expect(win).toHaveCSS("overflow-y", "auto");
  // Shrink below content height (mimics the native resize handle): the
  // rows must scroll instead of clipping, no matter the window size.
  const float = page.locator('gnumarus-shell [data-testid="tool-options-float"]');
  await float.evaluate((element) => {
    (element as HTMLElement).style.height = "220px";
  });
  await expect
    .poll(async () => win.evaluate((element) => element.scrollHeight > element.clientHeight + 1))
    .toBe(true);
  await win.evaluate((element) => {
    element.scrollTop = element.scrollHeight;
  });
  const winBox = await win.boundingBox();
  const rowBox = await win.locator("#accumulateWindow").boundingBox();
  if (winBox === null || rowBox === null) {
    throw new Error("tool options window lost its bounding box");
  }
  expect(rowBox.y + rowBox.height).toBeLessThanOrEqual(winBox.y + winBox.height + 1);
});

test("brush options follow the requested order and keep conditional visibility @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const bar = page.locator('gnumarus-shell [data-testid="tool-options"]');
  const orderIn = async (root: import("@playwright/test").Locator, ids: string[]): Promise<number[]> => {
    const indices: number[] = [];
    for (const id of ids) {
      const index = await root.evaluate(
        (scope: Element, wanted: string): number =>
          Array.from(scope.querySelectorAll("*")).findIndex(
            (element) => (element as HTMLElement).id === wanted,
          ),
        id,
      );
      expect(index, `missing brush option ${id}`).toBeGreaterThanOrEqual(0);
      indices.push(index);
    }
    return indices;
  };
  // Block A between the preset row and brush size, in the requested order.
  // DOM order matches visual order (plain flex rows), which also covers
  // the hidden file inputs that have no bounding box.
  const barOrder = await orderIn(bar, [
    "brushPreset",
    "stabilizerMode",
    "pressureResponse",
    "brushPixelPerfect",
    "brushDither",
    "brushAntialias",
    "accumulate",
    "blendMode",
    "brushSize",
  ]);
  expect([...barOrder].sort((a, b) => a - b)).toEqual(barOrder);
  // Block B between brush tip and pixel spray (checked with the image
  // tip kind, the only state where all four rows exist in the DOM).
  await bar.locator("#brushTipKind").selectOption("image");
  const tipBlock = await orderIn(bar, ["brushTipKind", "paintTipImport", "paintDualImport", "pixelSpray"]);
  expect([...tipBlock].sort((a, b) => a - b)).toEqual(tipBlock);
  // Conditional visibility is unchanged: soft tips show soft rows and the
  // dual tip but not the image tip; pixel tips hide all three; image tips
  // show the image tip row.
  await bar.locator("#brushTipKind").selectOption("soft");
  await expect(bar.locator("#brushHardness")).toBeVisible();
  await expect(bar.locator('label', { hasText: "Dual tip" })).toBeVisible();
  await expect(bar.locator('label', { hasText: "Image tip" })).toBeHidden();
  await bar.locator("#brushTipKind").selectOption("pixel");
  await expect(bar.locator("#brushHardness")).toBeHidden();
  await expect(bar.locator('label', { hasText: "Dual tip" })).toBeHidden();
  await expect(bar.locator('label', { hasText: "Image tip" })).toBeHidden();
  await bar.locator("#brushTipKind").selectOption("image");
  await expect(bar.locator('label', { hasText: "Image tip" })).toBeVisible();
  // Image tips stamp their own mask; the soft-edge hardness slider only
  // applies to the Soft Round tip.
  await expect(bar.locator("#brushHardness")).toBeHidden();
});
