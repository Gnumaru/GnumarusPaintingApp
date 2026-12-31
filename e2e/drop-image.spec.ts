import { expect, test } from "@playwright/test";
import {
  animationFrameCount,
  getFloatingSelection,
  getFloatingTransform,
  getLayers,
  getMatrixFrame,
  layerCount,
  layerScreenTarget,
  loadBlankProject,
  paintLayerRect,
  readFloatingPixel,
  readPixel,
  solidAvifBytes,
  solidJxlBytes,
  stubProjectDirectory,
} from "./e2e-helpers";

interface FullMatrix {
  frameCount: number;
  currentFrame: number;
  activeLayerId: string;
  rows: Array<{
    layerId: string;
    cells: Array<{ layerId: string; frame: number; contentId: string | null; contentName: string | null }>;
  }>;
  contents: Array<{ id: string; name: string; textureId: string | null }>;
  textures: Array<{ id: string; name: string; width: number; height: number }>;
}

/** Drop files onto the app shell the way an OS drag-and-drop would. */
async function dropFiles(
  page: import("@playwright/test").Page,
  files: Array<{ name: string; type: string; bytes: number[] }>,
): Promise<void> {
  await page.evaluate((entries: Array<{ name: string; type: string; bytes: number[] }>) => {
    const shell = document.querySelector("gnumarus-shell");
    if (shell === null) {
      throw new Error("no shell");
    }
    const transfer = new DataTransfer();
    for (const entry of entries) {
      transfer.items.add(new File([new Uint8Array(entry.bytes)], entry.name, { type: entry.type }));
    }
    shell.dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: transfer }));
  }, files);
}

async function solidPngBytes(
  page: import("@playwright/test").Page,
  width: number,
  height: number,
  color: string,
): Promise<number[]> {
  return page.evaluate(
    async ({ width: w, height: h, color: fill }) => {
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const context = canvas.getContext("2d");
      if (context === null) {
        throw new Error("no 2d context");
      }
      context.fillStyle = fill;
      context.fillRect(0, 0, w, h);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
      if (blob === null) {
        throw new Error("png encode failed");
      }
      return Array.from(new Uint8Array(await blob.arrayBuffer()));
    },
    { width, height, color },
  );
}

async function runAction(page: import("@playwright/test").Page, id: string): Promise<boolean> {
  return page.evaluate((actionId: string) => {
    const root = window as unknown as { __gnumarus?: { shell?: { runAction(id: string): boolean } } };
    return root.__gnumarus?.shell?.runAction(actionId) ?? false;
  }, id);
}

async function selectFrame(page: import("@playwright/test").Page, frame: number): Promise<void> {
  await page.evaluate((target: number) => {
    const root = window as unknown as { __gnumarus?: { engine?: { setCurrentFrame(frame: number): boolean } } };
    root.__gnumarus?.engine?.setCurrentFrame(target);
  }, frame);
}

async function projectSize(page: import("@playwright/test").Page): Promise<{ width: number; height: number }> {
  return page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { engine?: { getProjectSize(): { width: number; height: number } } } };
    return root.__gnumarus?.engine?.getProjectSize() ?? { width: -1, height: -1 };
  });
}

async function getFullMatrix(page: import("@playwright/test").Page): Promise<FullMatrix> {
  return page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { engine?: { getAnimationMatrix(): FullMatrix } } };
    const matrix = root.__gnumarus?.engine?.getAnimationMatrix();
    if (matrix === undefined) {
      throw new Error("animation matrix is unavailable");
    }
    return matrix;
  });
}

function imageDropDialog(page: import("@playwright/test").Page): import("@playwright/test").Locator {
  return page.locator("gnumarus-shell dialog#imageDropDialog");
}

async function chooseImageDropOption(page: import("@playwright/test").Page, testId: string): Promise<void> {
  const dialog = imageDropDialog(page);
  await expect(dialog).toBeVisible();
  await dialog.locator(`[data-testid="${testId}"]`).click();
  await expect(dialog).toBeHidden();
}

async function makeTwoLayerProject(page: import("@playwright/test").Page): Promise<FullMatrix> {
  await loadBlankProject(page, 64);
  await paintLayerRect(page, "#ff0000", 0, 0, 63, 63);
  expect(await runAction(page, "insert-layer-above")).toBe(true);
  await paintLayerRect(page, "#00ff00", 0, 0, 63, 63);
  return getFullMatrix(page);
}

async function makeTwoFrameProject(page: import("@playwright/test").Page): Promise<FullMatrix> {
  await loadBlankProject(page, 64);
  await paintLayerRect(page, "#ff0000", 0, 0, 63, 63);
  expect(await runAction(page, "insert-frame-after")).toBe(true);
  await paintLayerRect(page, "#00ff00", 0, 0, 63, 63);
  await selectFrame(page, 0);
  return getFullMatrix(page);
}

test("dropping a raster image offers every option and cancel ignores it @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await paintLayerRect(page, "#ff0000", 0, 0, 63, 63);
  const before = await getFullMatrix(page);
  const bytes = await solidPngBytes(page, 8, 8, "#0000ff");

  await dropFiles(page, [{ name: "blue.png", type: "image/png", bytes }]);
  const dialog = imageDropDialog(page);
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('Choose what to do with the dropped image "blue.png".');
  const labels = await dialog.locator("button").evaluateAll((buttons) =>
    buttons.map((button) => (button.textContent ?? "").trim().replace(/\s+/g, " ")),
  );
  expect(labels).toEqual([
    "Open image as new project",
    "Insert as floating selection content",
    "Replace current cell content",
    "Insert as new layer above current",
    "Insert as new layer below current",
    "Insert as new frame before current",
    "Insert as new frame after current",
    "Cancel",
  ]);
  await dialog.locator('[data-testid="image-drop-cancel"]').click();
  await expect(dialog).toBeHidden();

  // Cancel is a strict no-op: no layers/frames/contents/textures changed and
  // the painted pixels survive.
  const after = await getFullMatrix(page);
  expect(after.rows).toEqual(before.rows);
  expect(after.contents).toEqual(before.contents);
  expect(after.textures).toEqual(before.textures);
  expect(after.frameCount).toBe(before.frameCount);
  expect(await readPixel(page, 0, 0)).toEqual({ r: 255, g: 0, b: 0, a: 255 });

  // Escape dismisses the dialog with the same strict no-op.
  await dropFiles(page, [{ name: "blue.png", type: "image/png", bytes }]);
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  const afterEscape = await getFullMatrix(page);
  expect(afterEscape.rows).toEqual(before.rows);
  expect(afterEscape.contents).toEqual(before.contents);
  expect(await readPixel(page, 0, 0)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
});

test("dropping more than one item fails with a toast and no action @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const before = await getFullMatrix(page);
  const blue = await solidPngBytes(page, 8, 8, "#0000ff");
  const green = await solidPngBytes(page, 8, 8, "#00ff00");
  await dropFiles(page, [
    { name: "blue.png", type: "image/png", bytes: blue },
    { name: "green.png", type: "image/png", bytes: green },
  ]);
  await expect(page.locator("gnumarus-shell")).toContainText(
    "Drag and drop can only be done with one item at a time",
  );
  await expect(imageDropDialog(page)).toBeHidden();
  const after = await getFullMatrix(page);
  expect(after.rows).toEqual(before.rows);
  expect(after.contents).toEqual(before.contents);
  expect(after.textures).toEqual(before.textures);
});

test("dropping a raster image shows the loading spinner immediately before the dialog @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { shell?: Record<string, unknown> } };
    if (root.__gnumarus?.shell !== undefined) {
      root.__gnumarus.shell["projectLoadingMinMs"] = 5000;
    }
  });
  const bytes = await solidPngBytes(page, 8, 8, "#0000ff");
  await dropFiles(page, [{ name: "blue.png", type: "image/png", bytes }]);
  const overlay = page.locator('[data-testid="project-loading-overlay"]');
  const dialog = imageDropDialog(page);
  // The centered spinner appears immediately while the image is read/decoded.
  await expect(overlay).toBeVisible({ timeout: 2000 });
  await expect(overlay).toContainText("Importing...");
  await expect(dialog).toBeHidden();
  // Pinned minimum keeps the overlay observable before the dialog opens.
  await page.waitForTimeout(400);
  await expect(overlay).toBeVisible();
  await expect(overlay).toBeHidden({ timeout: 10000 });
  await expect(dialog).toBeVisible();
  await dialog.locator('[data-testid="image-drop-cancel"]').click();
  await expect(dialog).toBeHidden();

  // Invalid dropped images also clear the spinner and report the failure.
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { shell?: Record<string, unknown> } };
    if (root.__gnumarus?.shell !== undefined) {
      root.__gnumarus.shell["projectLoadingMinMs"] = 0;
    }
  });
  await dropFiles(page, [{ name: "broken.png", type: "image/png", bytes: [1, 2, 3, 4] }]);
  await expect(overlay).toBeHidden();
  await expect(page.locator("gnumarus-shell")).toContainText("not a valid image");
});

test("open image as new project sizes the canvas, forces WebP lossless and fills the only cell @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await paintLayerRect(page, "#ff0000", 0, 0, 63, 63);
  expect(await runAction(page, "insert-layer-above")).toBe(true);
  expect(await runAction(page, "insert-frame-after")).toBe(true);
  const bytes = await solidPngBytes(page, 12, 8, "#0000ff");

  await dropFiles(page, [{ name: "blue.png", type: "image/png", bytes }]);
  await chooseImageDropOption(page, "image-drop-new-project");
  await expect(page.locator("gnumarus-shell")).toContainText('Opened image "blue" as a new project');
  await expect(page.locator("gnumarus-shell .statusbar")).toContainText("Untitled");

  expect(await projectSize(page)).toEqual({ width: 12, height: 8 });
  expect(await layerCount(page)).toBe(1);
  expect(await animationFrameCount(page)).toBe(1);
  expect(await getMatrixFrame(page)).toBe(0);
  const matrix = await getFullMatrix(page);
  expect(matrix.rows.map((row) => row.layerId)).toEqual(["layer0"]);
  expect(matrix.rows[0]?.cells).toHaveLength(1);
  expect(matrix.rows[0]?.cells[0]?.contentName).toBe("blue");
  expect(matrix.contents).toHaveLength(1);
  expect(matrix.contents[0]?.name).toBe("blue");
  expect(matrix.textures).toHaveLength(1);
  expect(matrix.textures[0]).toMatchObject({ width: 12, height: 8 });
  expect(await readPixel(page, 0, 0)).toEqual({ r: 0, g: 0, b: 255, a: 255 });
  expect(await getLayers(page)).toMatchObject({ layers: [{ id: "layer0", width: 12, height: 8 }], active: "layer0" });

  const storage = await page.evaluate(() => {
    const root = window as unknown as {
      __gnumarus?: { shell?: { storageFormat: string; storageLossless: boolean } };
    };
    return {
      format: root.__gnumarus?.shell?.storageFormat,
      lossless: root.__gnumarus?.shell?.storageLossless,
    };
  });
  expect(storage).toEqual({ format: "webp", lossless: true });
  const persisted = await page.evaluate(() => window.localStorage.getItem("gnumarus.settings.storage.v1"));
  expect(JSON.parse(persisted ?? "{}")).toMatchObject({ format: "webp", lossless: true });

  const project = await stubProjectDirectory(page, "DroppedImageProject");
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Save Project", exact: true }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Saved to DroppedImageProject");
  expect(Object.keys(await project.writtenBlobs()).sort()).toEqual(["project.gpa", "textures/t1.webp"]);
});

test("insert as floating selection content creates an exact-size floating selection and selects destructive selection transform @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const bytes = await solidPngBytes(page, 10, 6, "#0000ff");

  await dropFiles(page, [{ name: "blue.png", type: "image/png", bytes }]);
  await chooseImageDropOption(page, "image-drop-floating");
  await expect(page.locator("gnumarus-shell")).toContainText('Image "blue" inserted as a floating selection');
  await expect(page.locator('gnumarus-shell [data-testid="tool-options"]')).toHaveAttribute(
    "aria-label",
    "Destructive selection transform options",
  );
  await expect
    .poll(() => getFloatingSelection(page))
    .toEqual({ x: 27, y: 29, width: 10, height: 6, selected: 60 });
  expect(await readFloatingPixel(page, 0, 0)).toEqual({ r: 0, g: 0, b: 255, a: 255 });
  expect(await readFloatingPixel(page, 9, 5)).toEqual({ r: 0, g: 0, b: 255, a: 255 });

  // The automatically selected destructive selection transform tool moves it.
  const before = await getFloatingTransform(page);
  expect(before).not.toBeNull();
  const grab = await layerScreenTarget(page, 32, 32);
  const drop = await layerScreenTarget(page, 40, 32);
  await page.mouse.move(grab.x, grab.y);
  await page.mouse.down();
  await page.mouse.move(drop.x, drop.y, { steps: 5 });
  await page.mouse.up();
  const moved = await getFloatingTransform(page);
  expect((moved?.cx ?? 0) - (before?.cx ?? 0)).toBeCloseTo(8, 0);

  await page
    .locator('gnumarus-shell [data-testid="tool-options"]')
    .getByRole("button", { name: "Commit selection", exact: true })
    .click();
  await expect(page.locator("gnumarus-shell")).toContainText("Floating selection merged");
  expect(await getFloatingSelection(page)).toBeNull();
  expect(await readPixel(page, 40, 32)).toEqual({ r: 0, g: 0, b: 255, a: 255 });
  expect(await readPixel(page, 32, 32)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
});

test("insert as floating selection content keeps an image larger than the cell uncropped @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const bytes = await solidPngBytes(page, 80, 70, "#0000ff");

  await dropFiles(page, [{ name: "large.png", type: "image/png", bytes }]);
  await chooseImageDropOption(page, "image-drop-floating");
  await expect(page.locator("gnumarus-shell")).toContainText('Image "large" inserted as a floating selection');
  await expect
    .poll(() => getFloatingSelection(page))
    .toEqual({ x: -8, y: -3, width: 80, height: 70, selected: 5600 });
  expect(await readFloatingPixel(page, 0, 0)).toEqual({ r: 0, g: 0, b: 255, a: 255 });
  expect(await readFloatingPixel(page, 79, 69)).toEqual({ r: 0, g: 0, b: 255, a: 255 });
  await expect(page.locator('gnumarus-shell [data-testid="tool-options"]')).toHaveAttribute(
    "aria-label",
    "Destructive selection transform options",
  );
});

test("replace current cell content swaps the cell and keeps the old content orphaned @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await paintLayerRect(page, "#ff0000", 0, 0, 63, 63);
  const before = await getFullMatrix(page);
  const oldContentId = before.rows[0]?.cells[0]?.contentId ?? null;
  expect(oldContentId).not.toBeNull();
  const oldContent = before.contents.find((entry) => entry.id === oldContentId);
  expect(oldContent).toBeDefined();
  const bytes = await solidPngBytes(page, 8, 8, "#0000ff");

  await dropFiles(page, [{ name: "blue.png", type: "image/png", bytes }]);
  await chooseImageDropOption(page, "image-drop-replace");
  await expect(page.locator("gnumarus-shell")).toContainText('Image "blue" replaced the current cell content');

  const after = await getFullMatrix(page);
  expect(after.frameCount).toBe(1);
  expect(after.rows).toHaveLength(1);
  expect(after.rows[0]?.cells).toHaveLength(1);
  expect(after.rows[0]?.cells[0]?.contentId).not.toBe(oldContentId);
  expect(after.rows[0]?.cells[0]?.contentName).toBe("blue");
  expect(after.contents.find((entry) => entry.id === oldContentId)).toEqual(oldContent);
  expect(after.textures.find((entry) => entry.id === oldContent?.textureId)).toBeDefined();
  expect(after.contents).toHaveLength(2);
  expect(after.textures).toHaveLength(2);
  expect(after.rows.every((row) => row.cells.every((cell) => cell.contentId !== oldContentId))).toBe(true);
  expect(await layerCount(page)).toBe(1);
  expect(await getLayers(page)).toMatchObject({ layers: [{ id: "layer0", width: 8, height: 8 }] });
  expect(await readPixel(page, 0, 0)).toEqual({ r: 0, g: 0, b: 255, a: 255 });
});

test("insert as new layer above current selects it and places the image @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  const before = await makeTwoLayerProject(page);
  const redContent = before.rows.find((row) => row.layerId === "layer0")?.cells[0]?.contentId;
  const greenContent = before.rows.find((row) => row.layerId === "layer1")?.cells[0]?.contentId;
  expect(redContent).toBeTruthy();
  expect(greenContent).toBeTruthy();
  const bytes = await solidPngBytes(page, 8, 8, "#0000ff");

  await dropFiles(page, [{ name: "blue.png", type: "image/png", bytes }]);
  await chooseImageDropOption(page, "image-drop-layer-above");
  await expect(page.locator("gnumarus-shell")).toContainText(
    'Image "blue" inserted as a new layer above the current layer',
  );
  await expect(page.locator('gnumarus-shell [data-testid="tool-options"]')).toHaveAttribute(
    "aria-label",
    "non-destructive cell transform options",
  );

  const layers = await getLayers(page);
  expect(layers.layers.map((layer) => layer.id)).toEqual(["layer0", "layer1", "layer2"]);
  expect(layers.active).toBe("layer2");
  expect(layers.layers.find((layer) => layer.id === "layer2")).toMatchObject({ width: 8, height: 8 });
  const after = await getFullMatrix(page);
  expect(after.frameCount).toBe(1);
  expect(after.rows.find((row) => row.layerId === "layer0")?.cells[0]?.contentId).toBe(redContent);
  expect(after.rows.find((row) => row.layerId === "layer1")?.cells[0]?.contentId).toBe(greenContent);
  expect(after.rows.find((row) => row.layerId === "layer2")?.cells[0]?.contentName).toBe("blue");
  expect(after.rows.find((row) => row.layerId === "layer2")?.cells[0]?.contentId).not.toBeNull();
  expect(await readPixel(page, 0, 0)).toEqual({ r: 0, g: 0, b: 255, a: 255 });
});

test("insert as new layer below current selects it and places the image @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  const before = await makeTwoLayerProject(page);
  const redContent = before.rows.find((row) => row.layerId === "layer0")?.cells[0]?.contentId;
  const greenContent = before.rows.find((row) => row.layerId === "layer1")?.cells[0]?.contentId;
  const bytes = await solidPngBytes(page, 8, 8, "#0000ff");

  await dropFiles(page, [{ name: "blue.png", type: "image/png", bytes }]);
  await chooseImageDropOption(page, "image-drop-layer-below");
  await expect(page.locator("gnumarus-shell")).toContainText(
    'Image "blue" inserted as a new layer below the current layer',
  );
  await expect(page.locator('gnumarus-shell [data-testid="tool-options"]')).toHaveAttribute(
    "aria-label",
    "non-destructive cell transform options",
  );

  const layers = await getLayers(page);
  expect(layers.layers.map((layer) => layer.id)).toEqual(["layer0", "layer2", "layer1"]);
  expect(layers.active).toBe("layer2");
  expect(layers.layers.find((layer) => layer.id === "layer2")).toMatchObject({ width: 8, height: 8 });
  const after = await getFullMatrix(page);
  expect(after.rows.find((row) => row.layerId === "layer0")?.cells[0]?.contentId).toBe(redContent);
  expect(after.rows.find((row) => row.layerId === "layer1")?.cells[0]?.contentId).toBe(greenContent);
  expect(after.rows.find((row) => row.layerId === "layer2")?.cells[0]?.contentName).toBe("blue");
  expect(after.rows.find((row) => row.layerId === "layer2")?.cells[0]?.contentId).not.toBeNull();
  expect(await readPixel(page, 0, 0)).toEqual({ r: 0, g: 0, b: 255, a: 255 });
});

test("insert as new frame before current selects it and shifts existing frames @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  const before = await makeTwoFrameProject(page);
  const redContent = before.rows.find((row) => row.layerId === "layer0")?.cells[0]?.contentId;
  const greenContent = before.rows.find((row) => row.layerId === "layer0")?.cells[1]?.contentId;
  expect(before.currentFrame).toBe(0);
  const bytes = await solidPngBytes(page, 8, 8, "#0000ff");

  await dropFiles(page, [{ name: "blue.png", type: "image/png", bytes }]);
  await chooseImageDropOption(page, "image-drop-frame-before");
  await expect(page.locator("gnumarus-shell")).toContainText(
    'Image "blue" inserted as a new frame before the current frame',
  );
  await expect(page.locator('gnumarus-shell [data-testid="tool-options"]')).toHaveAttribute(
    "aria-label",
    "non-destructive cell transform options",
  );

  expect(await animationFrameCount(page)).toBe(3);
  expect(await getMatrixFrame(page)).toBe(0);
  const cells = (await getFullMatrix(page)).rows.find((row) => row.layerId === "layer0")?.cells ?? [];
  expect(cells).toHaveLength(3);
  expect(cells[0]?.contentName).toBe("blue");
  expect(cells[0]?.contentId).not.toBeNull();
  expect(cells[1]?.contentId).toBe(redContent);
  expect(cells[2]?.contentId).toBe(greenContent);
  expect(await readPixel(page, 0, 0)).toEqual({ r: 0, g: 0, b: 255, a: 255 });
});

test("insert as new frame after current selects it and shifts existing frames @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  const before = await makeTwoFrameProject(page);
  const redContent = before.rows.find((row) => row.layerId === "layer0")?.cells[0]?.contentId;
  const greenContent = before.rows.find((row) => row.layerId === "layer0")?.cells[1]?.contentId;
  expect(before.currentFrame).toBe(0);
  const bytes = await solidPngBytes(page, 8, 8, "#0000ff");

  await dropFiles(page, [{ name: "blue.png", type: "image/png", bytes }]);
  await chooseImageDropOption(page, "image-drop-frame-after");
  await expect(page.locator("gnumarus-shell")).toContainText(
    'Image "blue" inserted as a new frame after the current frame',
  );
  await expect(page.locator('gnumarus-shell [data-testid="tool-options"]')).toHaveAttribute(
    "aria-label",
    "non-destructive cell transform options",
  );

  expect(await animationFrameCount(page)).toBe(3);
  expect(await getMatrixFrame(page)).toBe(1);
  const cells = (await getFullMatrix(page)).rows.find((row) => row.layerId === "layer0")?.cells ?? [];
  expect(cells).toHaveLength(3);
  expect(cells[0]?.contentId).toBe(redContent);
  expect(cells[1]?.contentName).toBe("blue");
  expect(cells[1]?.contentId).not.toBeNull();
  expect(cells[2]?.contentId).toBe(greenContent);
  expect(await readPixel(page, 0, 0)).toEqual({ r: 0, g: 0, b: 255, a: 255 });
});

test("dropping AVIF and JPEG XL images opens the image drop dialog and imports their pixels @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const dialog = imageDropDialog(page);
  const avifBytes = await solidAvifBytes(page, 8, 8, "#0000ff");
  await dropFiles(page, [{ name: "photo.avif", type: "image/avif", bytes: avifBytes }]);
  await expect(dialog).toBeVisible({ timeout: 15000 });
  await expect(dialog).toContainText('Choose what to do with the dropped image "photo.avif".');
  await chooseImageDropOption(page, "image-drop-replace");
  await expect(page.locator("gnumarus-shell")).toContainText('Image "photo" replaced the current cell content');
  expect(await readPixel(page, 0, 0)).toEqual({ r: 0, g: 0, b: 255, a: 255 });
  expect(await getLayers(page)).toMatchObject({ layers: [{ width: 8, height: 8 }] });

  const jxlBytes = await solidJxlBytes(page, 6, 6, "#00ff00");
  await dropFiles(page, [{ name: "art.jxl", type: "image/jxl", bytes: jxlBytes }]);
  await expect(dialog).toBeVisible({ timeout: 15000 });
  await expect(dialog).toContainText('Choose what to do with the dropped image "art.jxl".');
  await chooseImageDropOption(page, "image-drop-replace");
  await expect(page.locator("gnumarus-shell")).toContainText('Image "art" replaced the current cell content');
  expect(await readPixel(page, 0, 0)).toEqual({ r: 0, g: 255, b: 0, a: 255 });
  expect(await getLayers(page)).toMatchObject({ layers: [{ width: 6, height: 6 }] });
});

test("dropping a non-image file is ignored @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const before = await getFullMatrix(page);
  const text = Array.from(new TextEncoder().encode("hello"));
  await dropFiles(page, [{ name: "notes.txt", type: "text/plain", bytes: text }]);
  await page.waitForTimeout(500);
  await expect(imageDropDialog(page)).toBeHidden();
  await expect(page.locator("gnumarus-shell")).not.toContainText("imported as layer");
  const after = await getFullMatrix(page);
  expect(after.rows).toEqual(before.rows);
  expect(after.contents).toEqual(before.contents);
});

test("dropped image still works after the OS drag payload is released @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const bytes = await solidPngBytes(page, 8, 8, "#0000ff");
  // Chromium releases OS-drag data once the drop dispatch completes, so
  // items/files read back empty afterwards; the app must snapshot them
  // synchronously. The release is queued first so it wins over any
  // post-await read, exactly like the platform behaves.
  await page.evaluate((payload: number[]) => {
    const shell = document.querySelector("gnumarus-shell");
    if (shell === null) {
      throw new Error("no shell");
    }
    const transfer = new DataTransfer();
    transfer.items.add(new File([new Uint8Array(payload)], "blue.png", { type: "image/png" }));
    let alive = true;
    const snapFiles = Array.from(transfer.files);
    const snapItems = Array.from(transfer.items);
    Object.defineProperties(transfer, {
      files: { get: () => (alive ? snapFiles : []) },
      items: { get: () => (alive ? snapItems : []) },
    });
    queueMicrotask(() => {
      alive = false;
    });
    shell.dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: transfer }));
  }, bytes);
  const dialog = imageDropDialog(page);
  await expect(dialog).toBeVisible({ timeout: 15000 });
  await dialog.locator('[data-testid="image-drop-replace"]').click();
  await expect(dialog).toBeHidden();
  await expect.poll(async () => readPixel(page, 0, 0)).toEqual({ r: 0, g: 0, b: 255, a: 255 });
});

test("dropped image dialog still opens when the file-system handle hangs @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const bytes = await solidPngBytes(page, 8, 8, "#0000ff");
  // Some platforms return a getAsFileSystemHandle that never settles for
  // plain file entries (seen with real OS file-manager drags); directory
  // detection must time out instead of bricking the whole drop.
  await page.evaluate((payload: number[]) => {
    const proto = DataTransferItem.prototype as unknown as {
      getAsFileSystemHandle?: () => Promise<unknown>;
    };
    proto.getAsFileSystemHandle = () => new Promise(() => {});
    const shell = document.querySelector("gnumarus-shell");
    if (shell === null) {
      throw new Error("no shell");
    }
    const transfer = new DataTransfer();
    transfer.items.add(new File([new Uint8Array(payload)], "blue.png", { type: "image/png" }));
    shell.dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: transfer }));
  }, bytes);
  const dialog = imageDropDialog(page);
  await expect(dialog).toBeVisible({ timeout: 15000 });
  await dialog.locator('[data-testid="image-drop-replace"]').click();
  await expect(dialog).toBeHidden();
  await expect.poll(async () => readPixel(page, 0, 0)).toEqual({ r: 0, g: 0, b: 255, a: 255 });
});
