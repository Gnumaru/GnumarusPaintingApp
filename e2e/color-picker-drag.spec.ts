import { expect, test } from "@playwright/test";

async function dragBy(
  page: import("@playwright/test").Page,
  from: { x: number; y: number },
  dx: number,
  dy: number,
): Promise<void> {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + dx, from.y + dy, { steps: 6 });
  await page.mouse.up();
}

test("color picker popup drags by its header and free areas, keeping controls intact @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  const picker = page.locator("gnumarus-shell #brushColor");
  await openPicker(page);
  const popup = picker.locator(".popup");
  await expect(popup).toBeVisible();
  const colorBefore = await page.evaluate(
    () => (window as unknown as { __gnumarus?: { shell?: { colorValue: string } } }).__gnumarus?.shell?.colorValue ?? "",
  );

  // Header/title drag moves the popup by the pointer delta without closing it.
  const titleBox = await picker.getByTestId("color-picker-title").boundingBox();
  const before = await popup.boundingBox();
  if (titleBox === null || before === null) {
    throw new Error("color picker popup or title has no bounding box");
  }
  await dragBy(page, { x: titleBox.x + titleBox.width / 2, y: titleBox.y + titleBox.height / 2 }, 60, 40);
  const moved = await popup.boundingBox();
  if (moved === null) {
    throw new Error("color picker popup has no bounding box after header drag");
  }
  expect(Math.abs(moved.x - before.x - 60)).toBeLessThanOrEqual(2);
  expect(Math.abs(moved.y - before.y - 40)).toBeLessThanOrEqual(2);
  await expect(popup).toBeVisible();
  expect(
    await page.evaluate(
      () => (window as unknown as { __gnumarus?: { shell?: { colorValue: string } } }).__gnumarus?.shell?.colorValue ?? "",
    ),
  ).toBe(colorBefore);

  // A free pad corner of the popup background drags it as well.
  await dragBy(page, { x: moved.x + 4, y: moved.y + moved.height / 2 }, 40, 30);
  const freeMoved = await popup.boundingBox();
  if (freeMoved === null) {
    throw new Error("color picker popup has no bounding box after free-area drag");
  }
  expect(Math.abs(freeMoved.x - moved.x - 40)).toBeLessThanOrEqual(2);
  expect(Math.abs(freeMoved.y - moved.y - 30)).toBeLessThanOrEqual(2);

  // Dragging on the sampler changes the color but does not move the popup.
  const triangle = picker.getByTestId("hsv-triangle");
  const triBox = await triangle.boundingBox();
  if (triBox === null) {
    throw new Error("hsv triangle has no bounding box");
  }
  await dragBy(
    page,
    { x: triBox.x + triBox.width * 0.25, y: triBox.y + triBox.height * 0.25 },
    triBox.width * 0.5,
    triBox.height * 0.4,
  );
  const afterControl = await popup.boundingBox();
  if (afterControl === null) {
    throw new Error("color picker popup has no bounding box after sampler drag");
  }
  expect(Math.abs(afterControl.x - freeMoved.x)).toBeLessThanOrEqual(1);
  expect(Math.abs(afterControl.y - freeMoved.y)).toBeLessThanOrEqual(1);
  expect(
    await page.evaluate(
      () => (window as unknown as { __gnumarus?: { shell?: { colorValue: string } } }).__gnumarus?.shell?.colorValue ?? "",
    ),
  ).not.toBe("#000000");

  // Header buttons remain clickable and do not start a popup drag.
  await picker.getByTestId("palette-toggle").click();
  await expect(picker.getByTestId("palette-panel")).toBeVisible();
  const afterToggle = await popup.boundingBox();
  if (afterToggle === null) {
    throw new Error("color picker popup has no bounding box after palette toggle");
  }
  expect(Math.abs(afterToggle.x - afterControl.x)).toBeLessThanOrEqual(1);
  expect(Math.abs(afterToggle.y - afterControl.y)).toBeLessThanOrEqual(1);
  await picker.getByTestId("color-picker-close").click();
  await expect(popup).toBeHidden();
});

test("right-click and background-well color pickers drag and stay open @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  const canvas = page.locator("gnumarus-shell canvas[data-engine]");
  const canvasRect = await canvas.boundingBox();
  if (canvasRect === null) {
    throw new Error("canvas has no bounding box");
  }
  const picker = page.locator("gnumarus-shell #brushColor");
  await page.mouse.click(canvasRect.x + canvasRect.width / 2, canvasRect.y + canvasRect.height / 2, {
    button: "right",
  });
  await expect(picker.getByRole("dialog", { name: "Color picker" })).toBeVisible();
  const popup = picker.locator(".popup");
  const beforeRight = await popup.boundingBox();
  const titleBox = await picker.getByTestId("color-picker-title").boundingBox();
  if (beforeRight === null || titleBox === null) {
    throw new Error("right-click color picker has no bounding box");
  }
  await dragBy(page, { x: titleBox.x + titleBox.width / 2, y: titleBox.y + titleBox.height / 2 }, 50, 30);
  const afterRight = await popup.boundingBox();
  if (afterRight === null) {
    throw new Error("right-click color picker has no bounding box after drag");
  }
  expect(Math.abs(afterRight.x - beforeRight.x - 50)).toBeLessThanOrEqual(2);
  expect(Math.abs(afterRight.y - beforeRight.y - 30)).toBeLessThanOrEqual(2);
  await expect(picker.getByRole("dialog", { name: "Color picker" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(popup).toBeHidden();

  // The background color well opens the same popup, which can be dragged too.
  await page.locator("gnumarus-shell [data-testid='bg-well']").click();
  await expect(picker.getByRole("dialog", { name: "Color picker" })).toBeVisible();
  const beforeBg = await popup.boundingBox();
  const bgTitle = await picker.getByTestId("color-picker-title").boundingBox();
  if (beforeBg === null || bgTitle === null) {
    throw new Error("background-well color picker has no bounding box");
  }
  await dragBy(page, { x: bgTitle.x + bgTitle.width / 2, y: bgTitle.y + bgTitle.height / 2 }, -40, 35);
  const afterBg = await popup.boundingBox();
  if (afterBg === null) {
    throw new Error("background-well color picker has no bounding box after drag");
  }
  expect(Math.abs(afterBg.x - beforeBg.x + 40)).toBeLessThanOrEqual(2);
  expect(Math.abs(afterBg.y - beforeBg.y - 35)).toBeLessThanOrEqual(2);
  await expect(picker.getByRole("dialog", { name: "Color picker" })).toBeVisible();
  await page.keyboard.press("Escape");
});


test("color picker drag follows the pointer under UI zoom @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  const editorInput = page.locator('gnumarus-shell [data-testid="editor-options"] [data-testid="editor-app-zoom"]');
  await editorInput.fill("150");
  await expect
    .poll(() => page.evaluate(() => document.documentElement.style.zoom))
    .toBe("1.5");
  await openPicker(page);
  const picker = page.locator("gnumarus-shell #brushColor");
  const popup = picker.locator(".popup");
  const before = await popup.boundingBox();
  const titleBox = await picker.getByTestId("color-picker-title").boundingBox();
  if (before === null || titleBox === null) {
    throw new Error("zoomed color picker has no bounding box");
  }
  await dragBy(page, { x: titleBox.x + titleBox.width / 2, y: titleBox.y + titleBox.height / 2 }, 60, 30);
  const after = await popup.boundingBox();
  if (after === null) {
    throw new Error("zoomed color picker has no bounding box after drag");
  }
  expect(Math.abs(after.x - before.x - 60)).toBeLessThanOrEqual(2);
  expect(Math.abs(after.y - before.y - 30)).toBeLessThanOrEqual(2);
  await page.keyboard.press("Escape");
});

async function openPicker(page: import("@playwright/test").Page): Promise<void> {
  await page.locator("gnumarus-shell [data-testid='fg-well']").click();
  const picker = page.locator("gnumarus-shell #brushColor");
  await expect(picker.getByRole("dialog", { name: "Color picker" })).toBeVisible();
}
