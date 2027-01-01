import { expect, test } from "@playwright/test";
import { addAnimation, addFrames, decodeAvifInPage, decodeJxlInPage, decodeWebpInPage, exportedFile, exportedGifBytes, exportedJxlBytes, exportedSequence, exportedSheetPixels, loadBlankProject, paintCenter, readPixel, setEmptyCellHold, setBrushColor, stubExportDirectory, stubProjectDirectory, stubSaveFilePicker } from "./e2e-helpers";

test("File > Export saves the current frame as lossless JXL", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await paintCenter(page);
  await stubSaveFilePicker(page);
  await page.getByRole("button", { name: "File" }).click();
  await page.locator('gnumarus-shell .menubar .dropdown').getByRole("button", { name: "Export" }).click();
  const dialog = page.locator("gnumarus-shell dialog#exportDialog");
  await expect(dialog).toBeVisible();
  await dialog.locator("select#exportFormat").selectOption("image/jxl");
  await expect(dialog.locator('input#exportLossless')).toBeChecked();
  await dialog.locator("#exportOk").click();
  await expect(page.locator("gnumarus-shell")).toContainText("Exported");
  const file = await exportedJxlBytes(page);
  expect(file?.fileName).toContain("frame-1.jxl");
  expect(file?.type).toBe("image/jxl");
  expect(file?.bytes.slice(0, 2)).toEqual([0xff, 0x0a]);
  const decoded = await decodeJxlInPage(page, file?.bytes ?? []);
  expect(decoded?.width).toBe(64);
  expect(decoded?.height).toBe(64);
  expect(decoded?.frames).toBe(1);
  expect(decoded?.center).toEqual([0, 0, 0, 255]);
});

test("File > Export saves lossy JXL when lossless is off", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await paintCenter(page);
  await stubSaveFilePicker(page);
  await page.getByRole("button", { name: "File" }).click();
  await page.locator('gnumarus-shell .menubar .dropdown').getByRole("button", { name: "Export" }).click();
  const dialog = page.locator("gnumarus-shell dialog#exportDialog");
  await expect(dialog).toBeVisible();
  await dialog.locator("select#exportFormat").selectOption("image/jxl");
  await dialog.locator("#exportLossless").uncheck();
  await dialog.locator("input#exportQuality").fill("50");
  await dialog.locator("#exportOk").click();
  await expect(page.locator("gnumarus-shell")).toContainText("Exported");
  const file = await exportedJxlBytes(page);
  expect(file?.type).toBe("image/jxl");
  expect(file?.bytes.slice(0, 2)).toEqual([0xff, 0x0a]);
  const decoded = await decodeJxlInPage(page, file?.bytes ?? []);
  expect(decoded?.width).toBe(64);
  expect(decoded?.center?.[3]).toBe(255);
});

test("File > Export saves all frames as a single-file JXL animation", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await addFrames(page, 1);
  await paintCenter(page);
  await stubSaveFilePicker(page);
  await page.getByRole("button", { name: "File" }).click();
  await page.locator('gnumarus-shell .menubar .dropdown').getByRole("button", { name: "Export" }).click();
  const dialog = page.locator("gnumarus-shell dialog#exportDialog");
  await expect(dialog).toBeVisible();
  await dialog.locator('[data-testid="export-tab-animation"]').click();
  await dialog.locator("select#exportAnimatedFormat").selectOption("jxl");
  await dialog.locator("#exportAnimatedOk").click();
  await expect(page.locator("gnumarus-shell")).toContainText("Exported");
  const file = await exportedJxlBytes(page);
  expect(file?.fileName).toContain("frames.jxl");
  expect(file?.type).toBe("image/jxl");
  expect(file?.bytes.slice(0, 2)).toEqual([0xff, 0x0a]);
  const decoded = await decodeJxlInPage(page, file?.bytes ?? []);
  expect(decoded?.frames).toBe(2);
  expect(decoded?.width).toBe(64);
});

test("project textures save as lossless WebP and reopen", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await setBrushColor(page, "#ff0000");
  // Bucket-fill the whole transparent canvas so the default crop+fit import
  // cleanup keeps the 64x64 texture as is after reopening.
  await page.getByRole("button", { name: "Bucket fill" }).click();
  await paintCenter(page);
  expect(await readPixel(page, 32, 32)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  await page.getByRole("button", { name: "Edit" }).click();
  await page.getByRole("button", { name: "Settings" }).click();
  const dialog = page.locator("gnumarus-shell dialog#settingsDialog");
  await dialog.locator("select#storageFormat").selectOption("webp");
  await expect(dialog.locator("select#storageJxlMode")).toHaveValue("lossless");
  await expect(page.locator("gnumarus-shell")).toContainText("Project textures save as lossless WebP");
  const persisted = await page.evaluate(() => window.localStorage.getItem("gnumarus.settings.storage.v1"));
  expect(persisted).toContain('"format": "webp"');
  await dialog.getByRole("button", { name: "Close" }).click();
  const project = await stubProjectDirectory(page);
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Save Project", exact: true }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Saved to MockProject");
  const meta = await project.writtenProject();
  expect(meta).toContain('"textures/t1.webp"');
  const files = await project.writtenBlobs();
  expect(Object.keys(files).sort()).toEqual(["project.gpa", "textures/t1.webp"]);
  expect(files["textures/t1.webp"]?.slice(0, 4)).toEqual([0x52, 0x49, 0x46, 0x46]);
  expect(files["textures/t1.webp"]?.slice(8, 12)).toEqual([0x57, 0x45, 0x42, 0x50]);
  const decoded = await decodeWebpInPage(page, files["textures/t1.webp"] ?? []);
  expect(decoded?.width).toBe(64);
  expect(decoded?.height).toBe(64);
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Open Project" }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Opened MockProject");
  expect(await readPixel(page, 32, 32)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await readPixel(page, 0, 0)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
});

test("File > Export saves the current frame as lossless WebP", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await paintCenter(page);
  await stubSaveFilePicker(page);
  await page.getByRole("button", { name: "File" }).click();
  await page.locator('gnumarus-shell .menubar .dropdown').getByRole("button", { name: "Export" }).click();
  const dialog = page.locator("gnumarus-shell dialog#exportDialog");
  await expect(dialog).toBeVisible();
  await dialog.locator("select#exportFormat").selectOption("image/webp");
  await expect(dialog.locator('input#exportLossless')).toBeChecked();
  await dialog.locator("#exportOk").click();
  await expect(page.locator("gnumarus-shell")).toContainText("Exported");
  const file = await exportedJxlBytes(page);
  expect(file?.fileName).toContain("frame-1.webp");
  expect(file?.type).toBe("image/webp");
  expect(file?.bytes.slice(0, 4)).toEqual([0x52, 0x49, 0x46, 0x46]);
  expect(file?.bytes.slice(8, 12)).toEqual([0x57, 0x45, 0x42, 0x50]);
  const decoded = await decodeWebpInPage(page, file?.bytes ?? []);
  expect(decoded?.width).toBe(64);
  expect(decoded?.height).toBe(64);
  expect(decoded?.frames).toBe(1);
  expect(decoded?.center).toEqual([0, 0, 0, 255]);
});

test("File > Export saves lossy WebP when lossless is off", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await paintCenter(page);
  await stubSaveFilePicker(page);
  await page.getByRole("button", { name: "File" }).click();
  await page.locator('gnumarus-shell .menubar .dropdown').getByRole("button", { name: "Export" }).click();
  const dialog = page.locator("gnumarus-shell dialog#exportDialog");
  await expect(dialog).toBeVisible();
  await dialog.locator("select#exportFormat").selectOption("image/webp");
  await dialog.locator("#exportLossless").uncheck();
  await dialog.locator("input#exportQuality").fill("50");
  await dialog.locator("#exportOk").click();
  await expect(page.locator("gnumarus-shell")).toContainText("Exported");
  const file = await exportedJxlBytes(page);
  expect(file?.type).toBe("image/webp");
  expect(file?.bytes.slice(0, 4)).toEqual([0x52, 0x49, 0x46, 0x46]);
  const decoded = await decodeWebpInPage(page, file?.bytes ?? []);
  expect(decoded?.width).toBe(64);
  expect(decoded?.center?.[3]).toBe(255);
});

test("File > Export saves all frames as a single-file WebP animation", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await addFrames(page, 1);
  await paintCenter(page);
  await stubSaveFilePicker(page);
  await page.getByRole("button", { name: "File" }).click();
  await page.locator('gnumarus-shell .menubar .dropdown').getByRole("button", { name: "Export" }).click();
  const dialog = page.locator("gnumarus-shell dialog#exportDialog");
  await expect(dialog).toBeVisible();
  await dialog.locator('[data-testid="export-tab-animation"]').click();
  await dialog.locator("select#exportAnimatedFormat").selectOption("webp");
  await dialog.locator("#exportAnimatedOk").click();
  await expect(page.locator("gnumarus-shell")).toContainText("Exported");
  const file = await exportedJxlBytes(page);
  expect(file?.fileName).toContain("frames.webp");
  expect(file?.type).toBe("image/webp");
  expect(file?.bytes.slice(0, 4)).toEqual([0x52, 0x49, 0x46, 0x46]);
  const decoded = await decodeWebpInPage(page, file?.bytes ?? []);
  expect(decoded?.frames).toBe(2);
  expect(decoded?.width).toBe(64);
});

test("File > Export saves an animation as a WebP spritesheet", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await setEmptyCellHold(page, false);
  await addFrames(page, 1);
  await addAnimation(page, "go,none,1,2");
  await page.locator('gnumarus-shell [data-testid="anim-frame"][data-frame="0"]').click();
  await paintCenter(page);
  await stubSaveFilePicker(page);
  await page.getByRole("button", { name: "File" }).click();
  await page.locator('gnumarus-shell .menubar .dropdown').getByRole("button", { name: "Export" }).click();
  const dialog = page.locator("gnumarus-shell dialog#exportDialog");
  await expect(dialog).toBeVisible();
  await dialog.locator('[data-testid="export-tab-sheet"]').click();
  await dialog.locator("#exportSheetAnimations").selectOption("go");
  await expect(dialog.locator("select#exportSheetLayout")).toHaveValue("line");
  await dialog.locator("select#exportSheetFormat").selectOption("image/webp");
  await dialog.getByRole("checkbox", { name: "Export animation data" }).uncheck();
  await dialog.locator("#exportSheetOk").click();
  await expect(page.locator("gnumarus-shell")).toContainText("Exported");
  const file = await exportedJxlBytes(page);
  expect(file?.fileName).toContain("sheet.webp");
  expect(file?.type).toBe("image/webp");
  const decoded = await decodeWebpInPage(page, file?.bytes ?? []);
  expect(decoded?.width).toBe(128);
  expect(decoded?.height).toBe(64);
  const at = (x: number, y: number): number => (y * 128 + x) * 4;
  expect(decoded?.pixels.slice(at(32, 32), at(32, 32) + 4)).toEqual([0, 0, 0, 255]);
  expect(decoded?.pixels.slice(at(96, 32), at(96, 32) + 4)).toEqual([0, 0, 0, 0]);
});

test("File > Export saves an animation as a JXL spritesheet", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await setEmptyCellHold(page, false);
  await addFrames(page, 1);
  await addAnimation(page, "go,none,1,2");
  await page.locator('gnumarus-shell [data-testid="anim-frame"][data-frame="0"]').click();
  await paintCenter(page);
  await stubSaveFilePicker(page);
  await page.getByRole("button", { name: "File" }).click();
  await page.locator('gnumarus-shell .menubar .dropdown').getByRole("button", { name: "Export" }).click();
  const dialog = page.locator("gnumarus-shell dialog#exportDialog");
  await expect(dialog).toBeVisible();
  await dialog.locator('[data-testid="export-tab-sheet"]').click();
  await dialog.locator("#exportSheetAnimations").selectOption("go");
  await expect(dialog.locator("select#exportSheetLayout")).toHaveValue("line");
  await dialog.locator("select#exportSheetFormat").selectOption("image/jxl");
  await dialog.getByRole("checkbox", { name: "Export animation data" }).uncheck();
  await dialog.locator("#exportSheetOk").click();
  await expect(page.locator("gnumarus-shell")).toContainText("Exported");
  const file = await exportedJxlBytes(page);
  expect(file?.fileName).toContain("sheet.jxl");
  expect(file?.type).toBe("image/jxl");
  const decoded = await decodeJxlInPage(page, file?.bytes ?? []);
  expect(decoded?.width).toBe(128);
  expect(decoded?.height).toBe(64);
  const at = (x: number, y: number): number => (y * 128 + x) * 4;
  expect(decoded?.pixels.slice(at(32, 32), at(32, 32) + 4)).toEqual([0, 0, 0, 255]);
  expect(decoded?.pixels.slice(at(96, 32), at(96, 32) + 4)).toEqual([0, 0, 0, 0]);
});

test("File > Export saves all frames as a looping GIF", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await addFrames(page, 1);
  await paintCenter(page);
  await stubSaveFilePicker(page);
  await page.getByRole("button", { name: "File" }).click();
  await page.locator('gnumarus-shell .menubar .dropdown').getByRole("button", { name: "Export" }).click();
  const dialog = page.locator("gnumarus-shell dialog#exportDialog");
  await expect(dialog).toBeVisible();
  await dialog.locator('[data-testid="export-tab-animation"]').click();
  await expect(dialog.locator("select#exportAnimation")).toHaveValue("");
  await expect(dialog.locator("select#exportAnimatedFormat")).toHaveValue("gif");
  await dialog.locator("#exportAnimatedOk").click();
  await expect(page.locator("gnumarus-shell")).toContainText("Exported");
  const gif = await exportedGifBytes(page);
  expect(gif?.fileName).toContain("frames.gif");
  expect(gif?.type).toBe("image/gif");
  expect(gif?.header).toBe("GIF89a");
  expect(gif?.width).toBe(64);
  expect(gif?.height).toBe(64);
  expect(gif?.descriptors).toBe(2);
  expect(gif?.hasNetscape).toBe(true);
});

test("File > Export saves a play-once animation as GIF without repeat", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await addFrames(page, 1);
  await addAnimation(page, "once,none,1,2");
  await paintCenter(page);
  await stubSaveFilePicker(page);
  await page.getByRole("button", { name: "File" }).click();
  await page.locator('gnumarus-shell .menubar .dropdown').getByRole("button", { name: "Export" }).click();
  const dialog = page.locator("gnumarus-shell dialog#exportDialog");
  await expect(dialog).toBeVisible();
  await dialog.locator('[data-testid="export-tab-animation"]').click();
  await dialog.locator("select#exportAnimation").selectOption("once");
  await dialog.locator("#exportAnimatedOk").click();
  await expect(page.locator("gnumarus-shell")).toContainText("Exported");
  const gif = await exportedGifBytes(page);
  expect(gif?.fileName).toContain("once.gif");
  expect(gif?.header).toBe("GIF89a");
  expect(gif?.descriptors).toBe(2);
  expect(gif?.hasNetscape).toBe(false);
});

test("File > Export saves a named animation as a PNG sequence", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await setEmptyCellHold(page, false);
  await addFrames(page, 1);
  await addAnimation(page, "go,none,1,2");
  // Frame 1 keeps a black center dot; frame 2 stays blank.
  await page.locator('gnumarus-shell [data-testid="anim-frame"][data-frame="0"]').click();
  await paintCenter(page);
  await stubExportDirectory(page);
  await page.getByRole("button", { name: "File" }).click();
  await page.locator('gnumarus-shell .menubar .dropdown').getByRole("button", { name: "Export" }).click();
  const dialog = page.locator("gnumarus-shell dialog#exportDialog");
  await expect(dialog).toBeVisible();
  await dialog.locator('[data-testid="export-tab-animation"]').click();
  await dialog.locator("select#exportAnimation").selectOption("go");
  await dialog.locator("select#exportAnimatedFormat").selectOption("image/png");
  await dialog.locator("#exportAnimatedOk").click();
  await expect(page.locator("gnumarus-shell")).toContainText("Exported 2 files");
  const sequence = await exportedSequence(page);
  expect(sequence?.names).toEqual(["Untitled-go-001.png", "Untitled-go-002.png"]);
  expect(sequence?.firstCenter).toEqual([0, 0, 0, 255]);
  expect(sequence?.secondCenter).toEqual([0, 0, 0, 0]);
});

test("File > Export saves an animation as a single-line spritesheet", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await setEmptyCellHold(page, false);
  await addFrames(page, 1);
  await addAnimation(page, "go,none,1,2");
  // Frame 1 keeps a black center dot; frame 2 stays blank.
  await page.locator('gnumarus-shell [data-testid="anim-frame"][data-frame="0"]').click();
  await paintCenter(page);
  await stubSaveFilePicker(page);
  await page.getByRole("button", { name: "File" }).click();
  await page.locator('gnumarus-shell .menubar .dropdown').getByRole("button", { name: "Export" }).click();
  const dialog = page.locator("gnumarus-shell dialog#exportDialog");
  await expect(dialog).toBeVisible();
  await dialog.locator('[data-testid="export-tab-sheet"]').click();
  await dialog.locator("#exportSheetAnimations").selectOption("go");
  await expect(dialog.locator("select#exportSheetLayout")).toHaveValue("line");
  await dialog.getByRole("checkbox", { name: "Export animation data" }).uncheck();
  await dialog.locator("#exportSheetOk").click();
  await expect(page.locator("gnumarus-shell")).toContainText("Exported");
  const file = await exportedFile(page);
  expect(file?.fileName).toContain("sheet.png");
  expect(file?.type).toBe("image/png");
  expect(file?.width).toBe(128);
  expect(file?.height).toBe(64);
  expect(file?.center).toEqual([0, 0, 0, 255]);
  expect(file?.corner).toEqual([0, 0, 0, 0]);
});

test("File > Export saves one animation per line with ragged rows", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await setEmptyCellHold(page, false);
  await addFrames(page, 2);
  await addAnimation(page, "a,none,1,2");
  await addAnimation(page, "b,none,3");
  // Only frame 1 is painted; every other cell stays transparent.
  await page.locator('gnumarus-shell [data-testid="anim-frame"][data-frame="0"]').click();
  await paintCenter(page);
  await stubSaveFilePicker(page);
  await page.getByRole("button", { name: "File" }).click();
  await page.locator('gnumarus-shell .menubar .dropdown').getByRole("button", { name: "Export" }).click();
  const dialog = page.locator("gnumarus-shell dialog#exportDialog");
  await expect(dialog).toBeVisible();
  await dialog.locator('[data-testid="export-tab-sheet"]').click();
  await dialog.locator("#exportSheetAnimations").selectOption(["a", "b"]);
  await dialog.locator("select#exportSheetLayout").selectOption("per-line");
  await dialog.getByRole("checkbox", { name: "Export animation data" }).uncheck();
  await dialog.locator("#exportSheetOk").click();
  await expect(page.locator("gnumarus-shell")).toContainText("Exported");
  const sheet = await exportedSheetPixels(page);
  expect(sheet?.width).toBe(128);
  expect(sheet?.height).toBe(128);
  expect(sheet?.cells[0]).toEqual([0, 0, 0, 255]);
  expect(sheet?.cells[1]).toEqual([0, 0, 0, 0]);
  expect(sheet?.cells[2]).toEqual([0, 0, 0, 0]);
  expect(sheet?.cells[3]).toEqual([0, 0, 0, 0]);
});

test("File > Export saves a manual frame list as individual files", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await setEmptyCellHold(page, false);
  await addFrames(page, 1);
  await page.locator('gnumarus-shell [data-testid="anim-frame"][data-frame="0"]').click();
  await paintCenter(page);
  await stubExportDirectory(page);
  await page.getByRole("button", { name: "File" }).click();
  await page.locator('gnumarus-shell .menubar .dropdown').getByRole("button", { name: "Export" }).click();
  const dialog = page.locator("gnumarus-shell dialog#exportDialog");
  await expect(dialog).toBeVisible();
  await dialog.locator('[data-testid="export-tab-sheet"]').click();
  await dialog.locator("input#exportSheetFrames").fill("1,2");
  await dialog.locator("select#exportSheetLayout").selectOption("individual");
  await dialog.locator("#exportSheetOk").click();
  await expect(page.locator("gnumarus-shell")).toContainText("Exported 2 files");
  const sequence = await exportedSequence(page);
  expect(sequence?.names).toEqual(["Untitled-sheet-001.png", "Untitled-sheet-002.png"]);
  expect(sequence?.firstCenter).toEqual([0, 0, 0, 255]);
  expect(sequence?.secondCenter).toEqual([0, 0, 0, 0]);
});

test("File > Export spritesheet without sources fails loudly", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await page.getByRole("button", { name: "File" }).click();
  await page.locator('gnumarus-shell .menubar .dropdown').getByRole("button", { name: "Export" }).click();
  const dialog = page.locator("gnumarus-shell dialog#exportDialog");
  await expect(dialog).toBeVisible();
  await dialog.locator('[data-testid="export-tab-sheet"]').click();
  await dialog.locator("#exportSheetOk").click();
  await expect(page.locator("gnumarus-shell")).toContainText("select an animation");
});

test("sheet all frames hides extra frames and ignores its value @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await addFrames(page, 2);
  await paintCenter(page);
  await stubSaveFilePicker(page);
  await page.getByRole("button", { name: "File" }).click();
  await page.locator("gnumarus-shell .menubar .dropdown").getByRole("button", { name: "Export" }).click();
  const dialog = page.locator("gnumarus-shell dialog#exportDialog");
  await expect(dialog).toBeVisible();
  await dialog.locator('[data-testid="export-tab-sheet"]').click();
  const extraLabel = dialog.locator("#exportSheetFrames").locator("xpath=ancestor::label[1]");
  await expect(extraLabel).toBeVisible();
  await dialog.locator("#exportSheetFrames").fill("1");
  await dialog.locator("#exportSheetSource").selectOption("all");
  await expect(extraLabel).toBeHidden();
  await dialog.getByRole("checkbox", { name: "Export animation data" }).uncheck();
  await dialog.locator("#exportSheetOk").click();
  await expect(page.locator("gnumarus-shell")).toContainText("Exported");
  // All three frames made the line sheet (192px), so the "1" was ignored.
  const file = await exportedFile(page);
  expect(file?.width).toBe(192);
});

test("File > Export saves the current frame as lossless AVIF @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await paintCenter(page);
  await stubSaveFilePicker(page);
  await page.getByRole("button", { name: "File" }).click();
  await page.locator('gnumarus-shell .menubar .dropdown').getByRole("button", { name: "Export" }).click();
  const dialog = page.locator("gnumarus-shell dialog#exportDialog");
  await expect(dialog).toBeVisible();
  await dialog.locator("select#exportFormat").selectOption("image/avif");
  await expect(dialog.locator('input#exportLossless')).toBeChecked();
  await dialog.locator("#exportOk").click();
  await expect(page.locator("gnumarus-shell")).toContainText("Exported");
  const file = await exportedJxlBytes(page);
  expect(file?.fileName).toContain("frame-1.avif");
  expect(file?.type).toBe("image/avif");
  expect(file?.bytes.slice(4, 8)).toEqual([0x66, 0x74, 0x79, 0x70]);
  const decoded = await decodeAvifInPage(page, file?.bytes ?? []);
  expect(decoded?.width).toBe(64);
  expect(decoded?.height).toBe(64);
  expect(decoded?.frames).toBe(1);
  expect(decoded?.center).toEqual([0, 0, 0, 255]);
});

test("File > Export saves all frames as a single-file AVIF animation @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await addFrames(page, 1);
  await paintCenter(page);
  await stubSaveFilePicker(page);
  await page.getByRole("button", { name: "File" }).click();
  await page.locator('gnumarus-shell .menubar .dropdown').getByRole("button", { name: "Export" }).click();
  const dialog = page.locator("gnumarus-shell dialog#exportDialog");
  await expect(dialog).toBeVisible();
  await dialog.locator('[data-testid="export-tab-animation"]').click();
  await dialog.locator("select#exportAnimatedFormat").selectOption("avif");
  await dialog.locator("#exportAnimatedOk").click();
  await expect(page.locator("gnumarus-shell")).toContainText("Exported");
  const file = await exportedJxlBytes(page);
  expect(file?.fileName).toContain("frames.avif");
  expect(file?.type).toBe("image/avif");
  const decoded = await decodeAvifInPage(page, file?.bytes ?? []);
  expect(decoded?.frames).toBe(2);
  expect(decoded?.width).toBe(64);
});

test("project textures save as lossless AVIF and reopen @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await setBrushColor(page, "#ff0000");
  await page.getByRole("button", { name: "Bucket fill" }).click();
  await paintCenter(page);
  expect(await readPixel(page, 32, 32)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  await page.getByRole("button", { name: "Edit" }).click();
  await page.getByRole("button", { name: "Settings" }).click();
  const dialog = page.locator("gnumarus-shell dialog#settingsDialog");
  await dialog.locator("select#storageFormat").selectOption("avif");
  await expect(dialog.locator("select#storageJxlMode")).toHaveValue("lossless");
  await expect(page.locator("gnumarus-shell")).toContainText("Project textures save as lossless AVIF");
  const persisted = await page.evaluate(() => window.localStorage.getItem("gnumarus.settings.storage.v1"));
  expect(persisted).toContain('"format": "avif"');
  await dialog.getByRole("button", { name: "Close" }).click();
  const project = await stubProjectDirectory(page);
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Save Project", exact: true }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Saved to MockProject");
  const meta = await project.writtenProject();
  expect(meta).toContain('"textures/t1.avif"');
  const files = await project.writtenBlobs();
  expect(Object.keys(files).sort()).toEqual(["project.gpa", "textures/t1.avif"]);
  expect(files["textures/t1.avif"]?.slice(4, 8)).toEqual([0x66, 0x74, 0x79, 0x70]);
  const decoded = await decodeAvifInPage(page, files["textures/t1.avif"] ?? []);
  expect(decoded?.width).toBe(64);
  expect(decoded?.height).toBe(64);
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Open Project" }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Opened MockProject");
  expect(await readPixel(page, 32, 32)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await readPixel(page, 0, 0)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
});

test("still sequence reserves the export directory before encoding @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await addFrames(page, 1);
  await page.evaluate(() => {
    const root = window as unknown as {
      showDirectoryPicker?: () => Promise<unknown>;
      __gnumarusExportDirOrder?: {
        encodeStarted: boolean;
        pickerCalled: boolean;
        pickerBeforeEncode: boolean;
        pickerActivationActive: boolean | null;
        files: Record<string, Blob>;
      };
    };
    const order = {
      encodeStarted: false,
      pickerCalled: false,
      pickerBeforeEncode: false,
      pickerActivationActive: null as boolean | null,
      files: {} as Record<string, Blob>,
    };
    root.__gnumarusExportDirOrder = order;
    const originalToBlob = HTMLCanvasElement.prototype.toBlob;
    HTMLCanvasElement.prototype.toBlob = function (
      this: HTMLCanvasElement,
      ...args: Parameters<HTMLCanvasElement["toBlob"]>
    ): void {
      order.encodeStarted = true;
      originalToBlob.apply(this, args);
    } as typeof HTMLCanvasElement.prototype.toBlob;
    root.showDirectoryPicker = async () => {
      order.pickerCalled = true;
      order.pickerBeforeEncode = !order.encodeStarted;
      order.pickerActivationActive = navigator.userActivation?.isActive ?? null;
      if (order.pickerActivationActive === false) {
        throw new DOMException("Must be handling a user gesture to show a file picker.", "SecurityError");
      }
      return {
        name: "exports",
        getFileHandle: async (name: string) => ({
          createWritable: async () => ({
            write: async (data: string | Blob): Promise<void> => {
              order.files[name] = data instanceof Blob ? data : new Blob([data]);
            },
            close: async (): Promise<void> => {},
          }),
        }),
        getDirectoryHandle: async () => {
          throw new Error("no subdirectories in export test");
        },
      };
    };
  });
  await page.getByRole("button", { name: "File" }).click();
  await page.locator('gnumarus-shell .menubar .dropdown').getByRole("button", { name: "Export" }).click();
  const dialog = page.locator("gnumarus-shell dialog#exportDialog");
  await expect(dialog).toBeVisible();
  await dialog.locator('[data-testid="export-tab-animation"]').click();
  await dialog.locator("select#exportAnimatedFormat").selectOption("image/png");
  await dialog.locator("#exportAnimatedOk").click();
  await expect(page.locator("gnumarus-shell")).toContainText("Exported 2 files to exports");
  const order = await page.evaluate(() => {
    const root = window as unknown as {
      __gnumarusExportDirOrder?: {
        encodeStarted: boolean;
        pickerCalled: boolean;
        pickerBeforeEncode: boolean;
        pickerActivationActive: boolean | null;
        files: Record<string, Blob>;
      };
    };
    return {
      encodeStarted: root.__gnumarusExportDirOrder?.encodeStarted ?? false,
      pickerCalled: root.__gnumarusExportDirOrder?.pickerCalled ?? false,
      pickerBeforeEncode: root.__gnumarusExportDirOrder?.pickerBeforeEncode ?? false,
      pickerActivationActive: root.__gnumarusExportDirOrder?.pickerActivationActive ?? null,
      names: Object.keys(root.__gnumarusExportDirOrder?.files ?? {}).sort(),
    };
  });
  expect(order.encodeStarted).toBe(true);
  expect(order.pickerCalled).toBe(true);
  expect(order.pickerBeforeEncode).toBe(true);
  expect(order.pickerActivationActive).not.toBe(false);
  expect(order.names).toEqual(["Untitled-frames-001.png", "Untitled-frames-002.png"]);
});
