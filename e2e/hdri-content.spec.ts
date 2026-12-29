import { expect, test } from "@playwright/test";
import {
  cellHdriId,
  getHdriBytes,
  getHdriToneMapping,
  loadBlankProject,
  paintCenter,
  runPaletteAction,
  selectTool,
  setBrushColor,
  stubDirectoryWithFileStore,
  stubHdriPicker,
  stubProjectDirectory,
  waitForHdriRaster,
} from "./e2e-helpers";

async function fixtureBytes(page: import("@playwright/test").Page, path: string): Promise<number[]> {
  return page.evaluate(async (target: string) => {
    const response = await fetch(target);
    if (!response.ok) {
      throw new Error(`fixture ${target} failed: ${response.status}`);
    }
    return Array.from(new Uint8Array(await response.arrayBuffer()));
  }, path);
}

async function dropFiles(page: import("@playwright/test").Page, files: Array<{ name: string; bytes: number[] }>): Promise<void> {
  await page.evaluate((entries: Array<{ name: string; bytes: number[] }>) => {
    const shell = document.querySelector("gnumarus-shell");
    if (shell === null) {
      throw new Error("no shell");
    }
    const transfer = new DataTransfer();
    for (const entry of entries) {
      transfer.items.add(new File([new Uint8Array(entry.bytes)], entry.name, { type: "" }));
    }
    shell.dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: transfer }));
  }, files);
}

test("import HDRI image stores raw bytes and renders preview @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const bytes = await fixtureBytes(page, "/test-fixtures/hdri_tiny.hdr");
  await stubHdriPicker(page, "studio.hdr", bytes);
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Import HDRI image" }).click();
  await expect(page.locator("gnumarus-shell")).toContainText('HDRI "studio" imported');
  const hdriId = await cellHdriId(page, "layer0", 0);
  expect(typeof hdriId).toBe("string");
  if (typeof hdriId !== "string") {
    return;
  }
  expect(await getHdriBytes(page, hdriId)).toEqual(bytes);
  const raster = await waitForHdriRaster(page, hdriId);
  expect(raster.width).toBe(8);
  expect(raster.height).toBe(4);
  expect(raster.pixel[3]).toBe(255);
  expect(await getHdriToneMapping(page, hdriId)).toMatchObject({ operator: "linear", exposure: 0 });

  // Own content-manager section with the HDRI item and thumbnail.
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Content manager" }).click();
  const dialog = page.locator("gnumarus-shell dialog#contentManagerDialog");
  await expect(dialog).toBeVisible();
  const tab = dialog.locator('[data-testid="content-manager-tab"][data-kind="hdri"]');
  await expect(tab).toHaveText("HDRIs (1)");
  await tab.click();
  const grid = dialog.locator('[data-testid="content-manager-grid"][data-kind="hdri"]');
  await expect(grid.locator('[data-testid="content-manager-item"]')).toHaveCount(1);
  await expect(grid).toContainText("studio");
  await expect(grid).toContainText(".hdr");
  await expect.poll(async () => grid.locator("img").count()).toBeGreaterThan(0);
  await dialog.getByRole("button", { name: "Close" }).click();
});

test("HDRI import rejects wrong types, corrupt files and occupied cells @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const hdr = await fixtureBytes(page, "/test-fixtures/hdri_tiny.hdr");
  await stubHdriPicker(page, "notes.txt", hdr);
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Import HDRI image" }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("not a supported HDRI image: notes.txt");
  expect(await cellHdriId(page, "layer0", 0)).toBeNull();

  await stubHdriPicker(page, "broken.hdr", [35, 63, 10]);
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Import HDRI image" }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("not a valid HDRI image");
  expect(await cellHdriId(page, "layer0", 0)).toBeNull();

  await setBrushColor(page, "#ff0000");
  await page.getByRole("button", { name: "Bucket fill" }).click();
  await paintCenter(page);
  await stubHdriPicker(page, "studio.hdr", hdr);
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Import HDRI image" }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("current cell already has content");
  expect(await cellHdriId(page, "layer0", 0)).toBeNull();
});

test("dropping HDR/EXR files imports them into empty cells @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const hdr = await fixtureBytes(page, "/test-fixtures/hdri_tiny.hdr");
  const exr = await fixtureBytes(page, "/test-fixtures/hdri_tiny.exr");
  await dropFiles(page, [{ name: "sky.hdr", bytes: hdr }]);
  await expect(page.locator("gnumarus-shell")).toContainText('HDRI "sky" imported');
  const hdraId = await cellHdriId(page, "layer0", 0);
  expect(typeof hdraId).toBe("string");
  // Occupied cell refuses the next drop.
  await dropFiles(page, [{ name: "other.hdr", bytes: hdr }]);
  await expect(page.locator("gnumarus-shell")).toContainText("already has content");
  await page.getByRole("button", { name: "Add frame", exact: true }).click();
  await page.locator('gnumarus-shell [data-testid="anim-frame"][data-frame="1"]').click();
  await dropFiles(page, [{ name: "light.exr", bytes: exr }]);
  await expect(page.locator("gnumarus-shell")).toContainText('HDRI "light" imported');
  const exrId = await cellHdriId(page, "layer0", 1);
  expect(typeof exrId).toBe("string");
  if (typeof exrId === "string") {
    expect(await getHdriBytes(page, exrId)).toEqual(exr);
    const raster = await waitForHdriRaster(page, exrId);
    expect(raster.width).toBe(8);
    expect(raster.height).toBe(4);
  }
});

test("HDRI tone mapping window edits live, cancels and applies @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const exr = await fixtureBytes(page, "/test-fixtures/hdri_tiny.exr");
  await dropFiles(page, [{ name: "env.exr", bytes: exr }]);
  await expect(page.locator("gnumarus-shell")).toContainText('HDRI "env" imported');
  const hdriId = await cellHdriId(page, "layer0", 0);
  expect(typeof hdriId).toBe("string");
  if (typeof hdriId !== "string") {
    return;
  }
  const before = (await waitForHdriRaster(page, hdriId)).pixel;
  await runPaletteAction(page, "edit hdri tonemapping");
  const win = page.locator('[data-testid="hdri-tone-window"]');
  await expect(win).toBeVisible();
  const box = await win.boundingBox();
  if (box !== null) {
    await page.mouse.move(box.x + 40, box.y + 12);
    await page.mouse.down();
    await page.mouse.move(box.x + 120, box.y + 80, { steps: 4 });
    await page.mouse.up();
    const movedBox = await win.boundingBox();
    expect(movedBox?.x ?? 0).toBeGreaterThan(box.x + 40);
    expect(movedBox?.y ?? 0).toBeGreaterThan(box.y + 30);
  }
  // Live exposure change updates the raster preview.
  const exposure = win.locator('[data-testid="hdri-tone-exposure-num"]');
  await exposure.fill("-5");
  await expect.poll(async () => (await waitForHdriRaster(page, hdriId)).pixel[0]).not.toBe(before[0]);
  expect((await getHdriToneMapping(page, hdriId))?.exposure).toBe(-5);
  // Cancel reverts the preview and stored settings.
  await win.locator('[data-testid="hdri-tone-cancel"]').click();
  await expect(win).toHaveCount(0);
  await expect.poll(async () => (await waitForHdriRaster(page, hdriId)).pixel[0]).toBe(before[0]);
  expect((await getHdriToneMapping(page, hdriId))?.exposure).toBe(0);

  // Switching operator shows its own params; Apply/OK commit.
  await runPaletteAction(page, "edit hdri tonemapping");
  await expect(win).toBeVisible();
  const operator = win.locator('[data-testid="hdri-operator"]');
  await expect(operator.locator("option")).toHaveText([
    "Exposure (linear)",
    "Photographic (Reinhard)",
    "Gamma",
    "Logarithmic",
    "False colour",
    "ACES",
  ]);
  await operator.selectOption("reinhard");
  await expect(win.locator('[data-testid="hdri-tone-reinhardKey"]')).toBeVisible();
  await expect(win.locator('[data-testid="hdri-tone-reinhardWhite"]')).toBeVisible();
  await expect(win.locator('[data-testid="hdri-tone-exposure-num"]')).toHaveCount(0);
  await win.locator('[data-testid="hdri-tone-reinhardKey-num"]').fill("0.25");
  await win.locator('[data-testid="hdri-tone-apply"]').click();
  await expect(page.locator("gnumarus-shell")).toContainText("HDRI tone mapping applied");
  expect(await getHdriToneMapping(page, hdriId)).toMatchObject({
    operator: "reinhard",
    reinhardKey: 0.25,
  });
  await win.locator('[data-testid="hdri-tone-ok"]').click();
  await expect(win).toHaveCount(0);

  for (const [op, testId] of [
    ["gamma", "hdri-tone-gamma-num"],
    ["logarithmic", "hdri-tone-logBase-num"],
    ["falsecolour", "hdri-tone-maxLuminance-num"],
    ["aces", "hdri-tone-exposure-num"],
  ] as const) {
    await runPaletteAction(page, "edit hdri tonemapping");
    await expect(win).toBeVisible();
    await operator.selectOption(op);
    await expect(win.locator(`[data-testid="${testId}"]`)).toBeVisible();
    await win.locator('[data-testid="hdri-tone-cancel"]').click();
    await expect(win).toHaveCount(0);
  }
});

test("HDRI cells block destructive painting but allow non-destructive transform @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const hdr = await fixtureBytes(page, "/test-fixtures/hdri_tiny.hdr");
  await dropFiles(page, [{ name: "sky.hdr", bytes: hdr }]);
  await expect(page.locator("gnumarus-shell")).toContainText("imported");
  await setBrushColor(page, "#ff0000");
  await selectTool(page, "Brush");
  await paintCenter(page);
  await expect(page.locator("gnumarus-shell")).toContainText("HDRI cells cannot be painted");

  const before = await page.evaluate(() => {
    const engine = (window as unknown as { __gnumarus?: { engine?: { getAnimationMatrix(): { contents: Array<{ transform: Record<string, number> }> } } } }).__gnumarus?.engine;
    return engine?.getAnimationMatrix().contents[0]?.transform ?? null;
  });
  expect(before).not.toBeNull();
  await selectTool(page, "Non-destructive cell transform");
  const canvas = page.locator("gnumarus-shell canvas[data-engine]");
  const box = await canvas.boundingBox();
  if (box === null) {
    throw new Error("canvas has no bounding box");
  }
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 20, box.y + box.height / 2 + 10, { steps: 4 });
  await page.mouse.up();
  const after = await page.evaluate(() => {
    const engine = (window as unknown as { __gnumarus?: { engine?: { getAnimationMatrix(): { contents: Array<{ transform: Record<string, number> }> } } } }).__gnumarus?.engine;
    return engine?.getAnimationMatrix().contents[0]?.transform ?? null;
  });
  expect(after).not.toEqual(before);
});

test("HDRI raw files and tone mapping save and reopen @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const hdr = await fixtureBytes(page, "/test-fixtures/hdri_tiny.hdr");
  await dropFiles(page, [{ name: "sky.hdr", bytes: hdr }]);
  await expect(page.locator("gnumarus-shell")).toContainText('HDRI "sky" imported');
  const hdriId = await cellHdriId(page, "layer0", 0);
  expect(typeof hdriId).toBe("string");
  if (typeof hdriId !== "string") {
    return;
  }
  await runPaletteAction(page, "edit hdri tonemapping");
  const win = page.locator('[data-testid="hdri-tone-window"]');
  await win.locator('[data-testid="hdri-operator"]').selectOption("logarithmic");
  await win.locator('[data-testid="hdri-tone-logBase-num"]').fill("3");
  await win.locator('[data-testid="hdri-tone-ok"]').click();
  await expect(win).toHaveCount(0);
  const dir = await stubProjectDirectory(page, "HdriProject");
  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("button", { name: "Save Project", exact: true }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Saved to HdriProject");
  const blobs = await dir.writtenBlobs();
  expect(Object.keys(blobs).sort()).toEqual(["hdri/hdri1.hdr", "project.gpa"].sort());
  expect(blobs["hdri/hdri1.hdr"]).toEqual(hdr);
  const projectJson = await dir.writtenProject();
  expect(projectJson).toContain('"file": "hdri/hdri1.hdr"');
  expect(projectJson).toContain('"hdriId": "hdri1"');
  expect(projectJson).toContain('"operator": "logarithmic"');
  // Fresh project then reopen.
  await loadBlankProject(page, 64);
  expect(await cellHdriId(page, "layer0", 0)).toBeNull();
  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("button", { name: "Open Project" }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Opened HdriProject");
  expect(await cellHdriId(page, "layer0", 0)).toBe(hdriId);
  expect(await getHdriBytes(page, hdriId)).toEqual(hdr);
  expect(await getHdriToneMapping(page, hdriId)).toMatchObject({ operator: "logarithmic", logBase: 3 });
  const raster = await waitForHdriRaster(page, hdriId);
  expect(raster.width).toBe(8);
});

test("HDRI content can reference any imported HDR or EXR asset @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const hdr = await fixtureBytes(page, "/test-fixtures/hdri_tiny.hdr");
  const exr = await fixtureBytes(page, "/test-fixtures/hdri_tiny.exr");
  await dropFiles(page, [{ name: "sky.hdr", bytes: hdr }]);
  await expect(page.locator("gnumarus-shell")).toContainText('HDRI "sky" imported');
  const hdrId = await cellHdriId(page, "layer0", 0);
  expect(typeof hdrId).toBe("string");
  await page.getByRole("button", { name: "Add frame", exact: true }).click();
  await page.locator('gnumarus-shell [data-testid="anim-frame"][data-frame="1"]').click();
  await dropFiles(page, [{ name: "light.exr", bytes: exr }]);
  await expect(page.locator("gnumarus-shell")).toContainText('HDRI "light" imported');
  const exrId = await cellHdriId(page, "layer0", 1);
  expect(typeof exrId).toBe("string");
  if (typeof hdrId !== "string" || typeof exrId !== "string") {
    return;
  }
  // Back to frame 0, open the cell menu and switch the reference to the EXR asset.
  await page.locator('gnumarus-shell [data-testid="anim-frame"][data-frame="0"]').click();
  expect(await cellHdriId(page, "layer0", 0)).toBe(hdrId);
  const cell = page.locator('gnumarus-shell [data-testid="anim-cell"][data-matrix-layer="layer0"][data-matrix-frame="0"]');
  await cell.click({ button: "right" });
  await page.getByRole("button", { name: "Select HDRI", exact: true }).click();
  const picker = page.locator('gnumarus-shell dialog#hdriPickerDialog');
  await expect(picker).toBeVisible();
  const items = picker.locator('[data-testid="hdri-picker-item"]');
  await expect(items).toHaveCount(2);
  await picker.locator(`[data-testid="hdri-picker-item"][data-hdri-id="${exrId}"]`).click();
  await expect(picker).toBeHidden();
  await expect(page.locator("gnumarus-shell")).toContainText("HDRI assigned");
  expect(await cellHdriId(page, "layer0", 0)).toBe(exrId);
  expect(await getHdriBytes(page, exrId)).toEqual(exr);
  const raster = await waitForHdriRaster(page, exrId);
  expect(raster.width).toBe(8);
  expect(raster.height).toBe(4);
});

test("HDRI content manager rows rename, duplicate and delete @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const hdr = await fixtureBytes(page, "/test-fixtures/hdri_tiny.hdr");
  await dropFiles(page, [{ name: "sky.hdr", bytes: hdr }]);
  await expect(page.locator("gnumarus-shell")).toContainText('HDRI "sky" imported');
  const hdriId = await cellHdriId(page, "layer0", 0);
  expect(typeof hdriId).toBe("string");
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Content manager" }).click();
  const dialog = page.locator("gnumarus-shell dialog#contentManagerDialog");
  await dialog.locator('[data-testid="content-manager-tab"][data-kind="hdri"]').click();
  const row = dialog.locator('[data-testid="content-manager-item"][data-kind="hdri"]');
  await expect(row).toHaveCount(1);
  // Rename.
  await row.locator('[data-testid="content-manager-actions"]').click();
  await page.locator('[data-testid="content-manager-actions-menu"]').getByRole("button", { name: "Rename", exact: true }).click();
  const renameDialog = page.locator("gnumarus-shell dialog#managerRenameDialog");
  await renameDialog.locator("#managerRename").fill("Studio HDR");
  await renameDialog.locator('[data-testid="content-manager-rename-confirm"]').click();
  await expect(row).toContainText("Studio HDR");
  // Duplicate.
  await row.locator('[data-testid="content-manager-actions"]').click();
  await page.locator('[data-testid="content-manager-actions-menu"]').getByRole("button", { name: "Duplicate", exact: true }).click();
  const dupDialog = page.locator("gnumarus-shell dialog#managerDuplicateDialog");
  await dupDialog.locator("#managerDuplicate").fill("Studio Copy");
  await dupDialog.locator('[data-testid="content-manager-duplicate-confirm"]').click();
  await expect(row).toHaveCount(2);
  await expect(dialog.locator('[data-testid="content-manager-grid"][data-kind="hdri"]')).toContainText("Studio Copy");
  // Delete the used original: content survives without an HDRI reference.
  const original = dialog.locator('[data-testid="content-manager-item"][data-kind="hdri"]', { hasText: "Studio HDR" });
  await original.locator('[data-testid="content-manager-actions"]').click();
  await page.locator('[data-testid="content-manager-actions-menu"]').getByRole("button", { name: "Delete", exact: true }).click();
  const deleteDialog = page.locator("gnumarus-shell dialog#managerDeleteDialog");
  await deleteDialog.locator('[data-testid="content-manager-delete-confirm"]').click();
  await expect(row).toHaveCount(1);
  await dialog.getByRole("button", { name: "Close" }).click();
  expect(await cellHdriId(page, "layer0", 0)).toBeNull();
});

test("reload all contents refreshes raw HDRI files @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const hdr = await fixtureBytes(page, "/test-fixtures/hdri_tiny.hdr");
  await dropFiles(page, [{ name: "sky.hdr", bytes: hdr }]);
  await expect(page.locator("gnumarus-shell")).toContainText('HDRI "sky" imported');
  const hdriId = await cellHdriId(page, "layer0", 0);
  expect(typeof hdriId).toBe("string");
  if (typeof hdriId !== "string") {
    return;
  }
  const before = (await waitForHdriRaster(page, hdriId)).pixel;
  await stubDirectoryWithFileStore(page);
  await page.keyboard.press("Control+s");
  await expect(page.locator("gnumarus-shell")).toContainText("Saved to MockDir");
  // Replace the raw file on disk with a different valid HDR header/pixel data.
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarusDirTest?: { files: Record<string, Blob> } };
    const files = root.__gnumarusDirTest?.files;
    if (files === undefined) {
      throw new Error("mock dir is missing");
    }
    const header = new TextEncoder().encode("#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y 4 +X 8\n");
    const bytes = new Uint8Array(header.length + 8 * 4 * 4);
    bytes.set(header);
    // Same 8x4 layout but dark red top rows, keeping the raw pixels valid.
    for (let i = 0; i < 8 * 4 * 4; i += 4) {
      const top = Math.floor(i / 4) < 16;
      bytes[header.length + i] = top ? 64 : 0;
      bytes[header.length + i + 1] = 0;
      bytes[header.length + i + 2] = top ? 0 : 64;
      bytes[header.length + i + 3] = 129;
    }
    files["hdri/hdri1.hdr"] = new Blob([bytes]);
  });
  await runPaletteAction(page, "reload all contents");
  await expect(page.locator("gnumarus-shell")).toContainText("Reloaded 1 content");
  await expect.poll(async () => (await waitForHdriRaster(page, hdriId)).pixel[0]).not.toBe(before[0]);
});
