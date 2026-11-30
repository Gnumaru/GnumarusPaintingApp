import { expect, test } from "@playwright/test";

test("final preview keeps its resized dimensions while dragging @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await page.getByRole("button", { name: "Final preview" }).click();
  const preview = page.locator('gnumarus-shell [data-testid="final-preview"]');
  await expect(preview).toBeVisible();
  // A user resize writes inline dimensions on the inner window node.
  await preview.evaluate((element) => {
    (element as HTMLElement).style.width = "420px";
    (element as HTMLElement).style.height = "360px";
  });
  const boxBefore = await preview.boundingBox();
  const header = preview.locator(".preview-header");
  const headerBox = await header.boundingBox();
  if (boxBefore === null || headerBox === null) {
    throw new Error("final preview has no bounding box");
  }
  await page.mouse.move(headerBox.x + headerBox.width / 2, headerBox.y + headerBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(headerBox.x + headerBox.width / 2 + 60, headerBox.y + headerBox.height / 2 + 40, { steps: 5 });
  await page.mouse.up();
  const boxAfter = await preview.boundingBox();
  if (boxAfter === null) {
    throw new Error("final preview lost its bounding box");
  }
  // The window followed the drag…
  expect(Math.round(boxAfter.x - boxBefore.x)).toBe(60);
  expect(Math.round(boxAfter.y - boxBefore.y)).toBe(40);
  // …without resetting the user-resized dimensions.
  expect(await preview.evaluate((element) => (element as HTMLElement).style.width)).toBe("420px");
  expect(await preview.evaluate((element) => (element as HTMLElement).style.height)).toBe("360px");
  expect(boxAfter.width).toBeCloseTo(boxBefore.width, 0);
  expect(boxAfter.height).toBeCloseTo(boxBefore.height, 0);
  // A later re-render (zoom control) must not reset them either.
  await preview.getByRole("button", { name: "Zoom in preview" }).click();
  expect(await preview.evaluate((element) => (element as HTMLElement).style.width)).toBe("420px");
  expect(await preview.evaluate((element) => (element as HTMLElement).style.height)).toBe("360px");
});

test("final preview drags above the canvas over the toolbar and menus @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await page.getByRole("button", { name: "Final preview" }).click();
  const preview = page.locator('gnumarus-shell [data-testid="final-preview"]');
  await expect(preview).toBeVisible();
  const canvasBox = await page.locator("gnumarus-shell #canvasHost > canvas").boundingBox();
  if (canvasBox === null) {
    throw new Error("main canvas has no bounding box");
  }
  const header = preview.locator(".preview-header");
  const headerBox = await header.boundingBox();
  if (headerBox === null) {
    throw new Error("final preview header has no bounding box");
  }
  // Drag far above the canvas top edge: shell-relative coordinates allow
  // the window to sit over the toolbar and menu bars.
  await page.mouse.move(headerBox.x + headerBox.width / 2, headerBox.y + headerBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(headerBox.x + headerBox.width / 2, headerBox.y - 400, { steps: 5 });
  await page.mouse.up();
  const boxAfter = await preview.boundingBox();
  if (boxAfter === null) {
    throw new Error("final preview lost its bounding box");
  }
  expect(boxAfter.y).toBeLessThan(canvasBox.y);
});
