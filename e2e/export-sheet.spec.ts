import { expect, test } from "@playwright/test";
import { acceptSheetNameDialog, dismissSheetNameDialog, addAnimation, addFrames, exportedFile, exportedSheetPixels, layerScreenTarget, loadBlankProject, paintCenter, paintLayerRect, selectTool, setEmptyCellHold, stubProjectDirectory, stubSaveFilePicker } from "./e2e-helpers";

async function openSheetTab(page: import("@playwright/test").Page): Promise<import("@playwright/test").Locator> {
  await page.getByRole("button", { name: "File" }).click();
  await page.locator('gnumarus-shell .menubar .dropdown').getByRole("button", { name: "Export" }).click();
  const dialog = page.locator("gnumarus-shell dialog#exportDialog");
  await expect(dialog).toBeVisible();
  await dialog.locator('[data-testid="export-tab-sheet"]').click();
  return dialog;
}

test("spritesheet animations select through a multi-select", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await setEmptyCellHold(page, false);
  await addFrames(page, 2);
  await addAnimation(page, "a,none,1,2");
  await addAnimation(page, "b,none,3");
  await page.locator('gnumarus-shell [data-testid="anim-frame"][data-frame="0"]').click();
  await paintCenter(page);
  await stubSaveFilePicker(page);
  const dialog = await openSheetTab(page);
  const select = dialog.locator("#exportSheetAnimations");
  await expect(select).toHaveJSProperty("multiple", true);
  await expect(select.locator("option")).toHaveText(["a", "b"]);
  // The old per-animation checkbox list is gone; the source dropdown picks the scope.
  await expect(dialog.locator("#exportSheetAnimations option")).toHaveCount(2);
  await expect(dialog.locator("#exportSheetSource")).toHaveValue("animations");
  await select.selectOption(["a", "b"]);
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
});

test("wide spritesheet packs round columns up, narrow packs down", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await addFrames(page, 2);
  await page.locator('gnumarus-shell [data-testid="anim-frame"][data-frame="0"]').click();
  await paintCenter(page);
  await stubSaveFilePicker(page);
  const exportPacked = async (): Promise<{ width?: number; height?: number } | null> => {
    await page.getByRole("button", { name: "File" }).click();
    await page.locator('gnumarus-shell .menubar .dropdown').getByRole("button", { name: "Export" }).click();
    const dialog = page.locator("gnumarus-shell dialog#exportDialog");
    await expect(dialog).toBeVisible();
    await dialog.locator('[data-testid="export-tab-sheet"]').click();
    await dialog.locator("#exportSheetSource").selectOption("all");
    await dialog.locator("select#exportSheetLayout").selectOption("packed");
    await dialog.getByRole("checkbox", { name: "Export animation data" }).uncheck();
    await dialog.locator("#exportSheetOk").click();
    await expect(page.locator("gnumarus-shell")).toContainText("Exported");
    return exportedFile(page);
  };
  // Wide (default): 3 frames pack into 2 columns x 2 rows.
  const wide = await exportPacked();
  expect(wide?.width).toBe(128);
  expect(wide?.height).toBe(128);
  // Let the first toast expire so the next export's completion is fresh.
  await expect(page.locator('gnumarus-shell [data-testid="toast"]')).toBeHidden();
  // Narrow: 3 frames pack into 1 column x 3 rows.
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { shell?: { setWideSpritesheetPacks(v: boolean): void } } };
    root.__gnumarus?.shell?.setWideSpritesheetPacks(false);
  });
  await exportPacked();
  // Poll the file itself: the success toast also matches hidden text,
  // so only the new blob proves the second export landed.
  await expect
    .poll(async () => (await exportedFile(page))?.width, { timeout: 15000 })
    .toBe(64);
  const narrow = await exportedFile(page);
  expect(narrow?.width).toBe(64);
  expect(narrow?.height).toBe(192);
});

test("fixed columns shrink to content unless full size is ensured", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await paintCenter(page);
  await stubSaveFilePicker(page);
  const exportFixed = async (): Promise<void> => {
    const dialog = await openSheetTab(page);
    await dialog.locator("#exportSheetSource").selectOption("all");
    await dialog.locator("select#exportSheetLayout").selectOption("fixed-cols");
    await dialog.locator("#exportSheetCount").fill("9");
  };
  // Default (unchecked): the fixed count is a maximum, so one frame stays 64x64.
  await exportFixed();
  const dialog = page.locator('gnumarus-shell dialog#exportDialog');
  await expect(dialog.getByRole("checkbox", { name: "Ensure full size" })).not.toBeChecked();
  await expect(dialog.getByRole("checkbox", { name: "Ensure full size" })).toBeVisible();
  await dialog.getByRole("checkbox", { name: "Export animation data" }).uncheck();
  await dialog.locator("#exportSheetOk").click();
  await expect(page.locator("gnumarus-shell")).toContainText("Exported");
  expect((await exportedFile(page))?.width).toBe(64);
  expect((await exportedFile(page))?.height).toBe(64);
  await expect(page.locator('gnumarus-shell [data-testid="toast"]')).toBeHidden();
  // Checked: the 9-column grid is kept, so one 64px frame exports as 576x64.
  await exportFixed();
  await page
    .locator('gnumarus-shell dialog#exportDialog')
    .getByRole("checkbox", { name: "Ensure full size" })
    .check();
  await dialog.getByRole("checkbox", { name: "Export animation data" }).uncheck();
  await page.locator('gnumarus-shell dialog#exportDialog').locator("#exportSheetOk").click();
  await expect
    .poll(async () => (await exportedFile(page))?.width, { timeout: 15000 })
    .toBe(576);
  expect((await exportedFile(page))?.height).toBe(64);
});

test("animation data defaults checked and hides for individual frames", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const dialog = await openSheetTab(page);
  const box = dialog.getByRole("checkbox", { name: "Export animation data" });
  await expect(box).toBeVisible();
  await expect(box).toBeChecked();
  await dialog.locator("select#exportSheetLayout").selectOption("individual");
  await expect(box).toBeHidden();
  await dialog.locator("select#exportSheetLayout").selectOption("line");
  await expect(box).toBeVisible();
});

test("checked animation data saves the sheet plus a JSON sidecar", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await setEmptyCellHold(page, false);
  await addFrames(page, 2);
  await addAnimation(page, "walk,none,1-3");
  await page.locator('gnumarus-shell [data-testid="anim-frame"][data-frame="0"]').click();
  await paintCenter(page);
  // Explicit duration on frame 2 (1-based) exercises the override path.
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { engine?: { setFrameDuration(f: number, s: number | null): boolean } } };
    root.__gnumarus?.engine?.setFrameDuration(1, 0.5);
  });
  const project = await stubProjectDirectory(page, "SheetDir");
  const dialog = await openSheetTab(page);
  await expect(dialog.getByRole("checkbox", { name: "Export animation data" })).toBeChecked();
  await dialog.locator("#exportSheetAnimations").selectOption(["walk"]);
  await dialog.locator("select#exportSheetLayout").selectOption("line");
  await dialog.locator("#exportSheetOk").click();
  await acceptSheetNameDialog(page, "my-sheet");
  await expect(page.locator("gnumarus-shell")).toContainText("Exported 2 files to SheetDir");
  const written = await project.writtenBlobs();
  expect(Object.keys(written).sort()).toEqual(["my-sheet.json", "my-sheet.png"]);
  const sidecar = JSON.parse(new TextDecoder().decode(new Uint8Array(written["my-sheet.json"] ?? []))) as {
    default_frame_time: number;
    texture: { w: number; h: number };
    frames: Record<string, { x: number; y: number; w: number; h: number; ox: number; oy: number; fw: number; fh: number; frame_time: number }>;
    sheet: string;
    regions: Record<string, { x: number; y: number; w: number; h: number; ox: number; oy: number; fw: number; fh: number; rotated: boolean }>;
    animations: Record<string, { name: string; loop: boolean; pingpong: boolean; reverse: boolean; frames: Array<{ frame: number; secs: number }> }>;
  };
  expect(sidecar.texture).toEqual({ w: 192, h: 64 });
  expect(sidecar.sheet).toBe("./my-sheet.png");
  expect(sidecar.default_frame_time).toBe(0.25);
  expect(sidecar.frames).toEqual({
    "1": { x: 0, y: 0, w: 64, h: 64, ox: 0, oy: 0, fw: 64, fh: 64, rotated: false, frame_time: 0.25 },
    "2": { x: 64, y: 0, w: 64, h: 64, ox: 0, oy: 0, fw: 64, fh: 64, rotated: false, frame_time: 0.5 },
    "3": { x: 128, y: 0, w: 64, h: 64, ox: 0, oy: 0, fw: 64, fh: 64, rotated: false, frame_time: 0.25 },
  });
  expect(sidecar.regions).toEqual({});
  expect(sidecar.animations.walk).toEqual({
    name: "walk",
    loop: false,
    pingpong: false,
    reverse: false,
    frames: [
      { frame: 1, secs: 0.25 },
      { frame: 2, secs: 0.5 },
      { frame: 3, secs: 0.25 },
    ],
  });
  // The PNG went to the same directory with the prompted stem.
  expect((written["my-sheet.png"] ?? []).length).toBeGreaterThan(100);
});

async function drawRegion(
  page: import("@playwright/test").Page,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  name: string,
): Promise<void> {
  // layerScreenTarget maps pixel centers, so subtract 0.5 for exact floats.
  const a = await layerScreenTarget(page, x0 - 0.5, y0 - 0.5);
  const b = await layerScreenTarget(page, x1 - 0.5, y1 - 0.5);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 8 });
  await page.mouse.up();
  const input = page.locator('gnumarus-shell [data-testid="region-name-input"]').last();
  await expect(input).toBeVisible();
  await input.fill(name);
  await input.press("Enter");
  await expect(input).toHaveValue(name);
}

test("sheet source defaults to animations and offers regions scopes", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const dialog = await openSheetTab(page);
  const source = dialog.locator("#exportSheetSource");
  await expect(source).toBeVisible();
  await expect(source).toHaveValue("animations");
  await expect(source.locator("option")).toHaveCount(4);
  expect(
    await source.evaluate((select: HTMLSelectElement) => Array.from(select.options).map((option) => option.value)),
  ).toEqual(["all", "animations", "regions", "both"]);
  // Regions-only scope swaps the animation picker for the regions one.
  await source.selectOption("regions");
  await expect(dialog.locator("#exportSheetAnimations")).toBeHidden();
  await expect(dialog.locator("#exportSheetRegions")).toBeVisible();
  await expect(dialog.locator("#exportSheetFrames")).toBeHidden();
  await source.selectOption("both");
  await expect(dialog.locator("#exportSheetAnimations")).toBeEnabled();
  await expect(dialog.locator("#exportSheetRegions")).toBeVisible();
  await expect(dialog.locator("#exportSheetFrames")).toBeVisible();
});

test("All frames source ignores retained animation selection @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await addFrames(page, 2);
  await addAnimation(page, "walk,none,1-3");
  await paintCenter(page);
  await stubSaveFilePicker(page);
  const dialog = await openSheetTab(page);
  const animations = dialog.locator("#exportSheetAnimations");
  await animations.selectOption(["walk"]);
  await dialog.locator("#exportSheetSource").selectOption("all");
  await expect(animations).toBeDisabled();
  await dialog.locator("select#exportSheetLayout").selectOption("line");
  await dialog.getByRole("checkbox", { name: "Export animation data" }).uncheck();
  await dialog.locator("#exportSheetOk").click();
  await expect(page.locator("gnumarus-shell")).toContainText("Exported");
  const sheet = await exportedFile(page);
  // Three project frames once each (not the retired animation strip + all frames).
  expect(sheet?.width).toBe(192);
  expect(sheet?.height).toBe(64);
});

test("regions scope exports only named regions with a regions section", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await paintLayerRect(page, "#ff0000", 0, 0, 63, 63);
  await selectTool(page, "Regions");
  await drawRegion(page, 10, 10, 30, 30, "Head");
  await drawRegion(page, 40, 40, 50, 50, "Body");
  const project = await stubProjectDirectory(page, "SheetDir");
  const dialog = await openSheetTab(page);
  await dialog.locator("#exportSheetSource").selectOption("regions");
  await expect(dialog.getByRole("checkbox", { name: "Export animation data" })).toBeChecked();
  // The new regions picker lists named regions by name: select both.
  await dialog.locator("#exportSheetRegions").selectOption([{ label: "Head" }, { label: "Body" }]);
  await dialog.locator("#exportSheetOk").click();
  await acceptSheetNameDialog(page, "region-sheet");
  await expect(page.locator("gnumarus-shell")).toContainText("Exported 2 files to SheetDir");
  const written = await project.writtenBlobs();
  expect(Object.keys(written).sort()).toEqual(["region-sheet.json", "region-sheet.png"]);
  const sidecar = parseSidecar(written, "region-sheet");
  // No animation frames: only the two named regions, each padded to the
  // common 20px grid cell.
  expect(sidecar.frames).toEqual({});
  expect(sidecar.animations).toEqual({});
  expect(sidecar.regions).toEqual({
    Head: { x: 0, y: 0, w: 20, h: 20, ox: 0, oy: 0, fw: 20, fh: 20, rotated: false },
    Body: { x: 20, y: 0, w: 20, h: 20, ox: 0, oy: 0, fw: 20, fh: 20, rotated: false },
  });
  expect(sidecar.texture).toEqual({ w: 40, h: 20 });
  expect(sidecar.sheet).toBe("./region-sheet.png");
});

test("animations and regions scope mixes frames with region cells", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await setEmptyCellHold(page, false);
  await addFrames(page, 2);
  await addAnimation(page, "walk,none,1-3");
  await page.locator('gnumarus-shell [data-testid="anim-frame"][data-frame="0"]').click();
  await paintCenter(page);
  await selectTool(page, "Regions");
  await drawRegion(page, 10, 10, 30, 30, "Head");
  const project = await stubProjectDirectory(page, "SheetDir");
  const dialog = await openSheetTab(page);
  await dialog.locator("#exportSheetSource").selectOption("both");
  await dialog.locator("#exportSheetAnimations").selectOption(["walk"]);
  await dialog.locator("#exportSheetRegions").selectOption([{ label: "Head" }]);
  await dialog.locator("select#exportSheetLayout").selectOption("line");
  await dialog.locator("#exportSheetOk").click();
  await acceptSheetNameDialog(page, "mixed-sheet");
  await expect(page.locator("gnumarus-shell")).toContainText("Exported 2 files to SheetDir");
  const written = await project.writtenBlobs();
  const sidecar = parseSidecar(written, "mixed-sheet");
  // Three animation frames plus the region, packed in one line.
  expect(Object.keys(sidecar.frames).sort()).toEqual(["1", "2", "3"]);
  expect(Object.keys(sidecar.regions)).toEqual(["Head"]);
  expect(sidecar.texture).toEqual({ w: 256, h: 64 });
  expect(sidecar.sheet).toBe("./mixed-sheet.png");
  // Grid exports repeat the 64px project box on every frame.
  expect(sidecar.frames["1"]).toMatchObject({ x: 0, y: 0, w: 64, h: 64, ox: 0, oy: 0, fw: 64, fh: 64, rotated: false });
  // Regions ride in padded grid cells like frames do.
  expect(sidecar.regions["Head"]).toMatchObject({ x: 192, y: 0, w: 64, h: 64, ox: 0, oy: 0, rotated: false });
  expect(sidecar.animations.walk?.frames).toHaveLength(3);
});

test("dismissing the sheet name prompt cancels without writing", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await paintCenter(page);
  const project = await stubProjectDirectory(page, "SheetDir");
  const dialog = await openSheetTab(page);
  await dialog.locator("#exportSheetSource").selectOption("all");
  await dialog.locator("#exportSheetOk").click();
  await dismissSheetNameDialog(page);
  await expect(page.locator("gnumarus-shell dialog#exportDialog")).toBeHidden();
  expect(await project.writtenBlobs()).toEqual({});
});

type SheetSidecar = {
  default_frame_time: number;
  texture: { w: number; h: number };
  sheet: string;
  frames: Record<string, { x: number; y: number; w: number; h: number; ox: number; oy: number; fw: number; fh: number; rotated: boolean; frame_time?: number }>;
  regions: Record<string, { x: number; y: number; w: number; h: number; ox: number; oy: number; fw: number; fh: number; rotated: boolean }>;
  animations: Record<string, { name: string; loop?: boolean; pingpong?: boolean; reverse?: boolean; frames: Array<{ frame: number; secs: number }> }>;
};

function parseSidecar(written: Record<string, number[]>, name: string): SheetSidecar {
  const bytes = written[`${name}.json`] ?? [];
  return JSON.parse(new TextDecoder().decode(new Uint8Array(bytes))) as SheetSidecar;
}

/** Sample alpha values at texture points from a written PNG blob. */
async function sampleSheetAlpha(
  page: import("@playwright/test").Page,
  written: Record<string, number[]>,
  name: string,
  points: Array<[number, number]>,
): Promise<number[]> {
  return page.evaluate(
    async ({ bytes, samplePoints }: { bytes: number[]; samplePoints: Array<[number, number]> }) => {
      const blob = new Blob([new Uint8Array(bytes)], { type: "image/png" });
      const bitmap = await createImageBitmap(blob);
      const canvas = document.createElement("canvas");
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const context = canvas.getContext("2d") as CanvasRenderingContext2D;
      context.drawImage(bitmap, 0, 0);
      const alphas = samplePoints.map(([x, y]) => context.getImageData(x, y, 1, 1).data[3] as number);
      bitmap.close();
      return alphas;
    },
    { bytes: written[`${name}.png`] ?? [], samplePoints: points },
  );
}

test("sheet trim defaults to none and hides for individual frames", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const dialog = await openSheetTab(page);
  const trim = dialog.locator("#exportSheetTrim");
  await expect(trim).toBeVisible();
  await expect(trim).toHaveValue("none");
  await expect(trim.locator("option")).toHaveCount(3);
  expect(
    await trim.evaluate((select: HTMLSelectElement) => Array.from(select.options).map((option) => option.value)),
  ).toEqual(["none", "uniform", "individual"]);
  await dialog.locator("select#exportSheetLayout").selectOption("individual");
  await expect(trim).toBeHidden();
  await dialog.locator("select#exportSheetLayout").selectOption("line");
  await expect(trim).toBeVisible();
});

test("uniform trim crops every frame to the common box with shared offsets", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await page.locator('gnumarus-shell [data-testid="anim-frame"][data-frame="0"]').click();
  await paintCenter(page);
  const project = await stubProjectDirectory(page, "SheetDir");
  const dialog = await openSheetTab(page);
  await dialog.locator("#exportSheetSource").selectOption("all");
  await dialog.locator("#exportSheetTrim").selectOption("uniform");
  await expect(dialog.getByRole("checkbox", { name: "Export animation data" })).toBeChecked();
  await dialog.locator("#exportSheetOk").click();
  await acceptSheetNameDialog(page, "uniform-sheet");
  await expect(page.locator("gnumarus-shell")).toContainText("Exported 2 files to SheetDir");
  const written = await project.writtenBlobs();
  expect(Object.keys(written).sort()).toEqual(["uniform-sheet.json", "uniform-sheet.png"]);
  const sidecar = parseSidecar(written, "uniform-sheet");
  const frame = sidecar.frames["1"];
  expect(frame.x).toBe(0);
  expect(frame.y).toBe(0);
  // A single center dot crops to a box much smaller than the 64px frame.
  expect(frame.w).toBeLessThan(64);
  expect(frame.h).toBeLessThan(64);
  expect(frame.ox).toBeGreaterThan(0);
  expect(frame.oy).toBeGreaterThan(0);
  expect(sidecar.texture).toEqual({ w: frame.w, h: frame.h });
  // The cropped dot lands in the texture middle: opaque center, and the
  // texture holds far fewer pixels than the full 64x64 frame.
  const [center, opaqueCount] = await page.evaluate(
    async ({ bytes, cx, cy }: { bytes: number[]; cx: number; cy: number }) => {
      const blob = new Blob([new Uint8Array(bytes)], { type: "image/png" });
      const bitmap = await createImageBitmap(blob);
      const canvas = document.createElement("canvas");
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const context = canvas.getContext("2d") as CanvasRenderingContext2D;
      context.drawImage(bitmap, 0, 0);
      const data = context.getImageData(0, 0, bitmap.width, bitmap.height).data;
      let opaque = 0;
      for (let i = 3; i < data.length; i += 4) {
        if (data[i] !== 0) {
          opaque += 1;
        }
      }
      const centerAlpha = context.getImageData(cx, cy, 1, 1).data[3] as number;
      bitmap.close();
      return [centerAlpha, opaque];
    },
    { bytes: written["uniform-sheet.png"] ?? [], cx: Math.floor(frame.w / 2), cy: Math.floor(frame.h / 2) },
  );
  expect(center).toBe(255);
  expect(opaqueCount).toBeGreaterThan(0);
  expect(opaqueCount).toBeLessThan(64 * 64);
});

test("individual trim packs each cropped frame with its own offset", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await setEmptyCellHold(page, false);
  await addFrames(page, 2);
  // Dots on frames 1 and 3 (1-based); frame 2 stays fully transparent
  // (empty-cell hold is off so it composites to nothing).
  await page.locator('gnumarus-shell [data-testid="anim-frame"][data-frame="0"]').click();
  await paintCenter(page);
  await page.locator('gnumarus-shell [data-testid="anim-frame"][data-frame="2"]').click();
  await paintCenter(page);
  const project = await stubProjectDirectory(page, "SheetDir");
  const dialog = await openSheetTab(page);
  await dialog.locator("#exportSheetSource").selectOption("all");
  await dialog.locator("#exportSheetTrim").selectOption("individual");
  await expect(dialog.getByRole("checkbox", { name: "Export animation data" })).toBeChecked();
  await dialog.locator("#exportSheetOk").click();
  await acceptSheetNameDialog(page, "packed-sheet");
  await expect(page.locator("gnumarus-shell")).toContainText("Exported 2 files to SheetDir");
  const written = await project.writtenBlobs();
  expect(Object.keys(written).sort()).toEqual(["packed-sheet.json", "packed-sheet.png"]);
  const sidecar = parseSidecar(written, "packed-sheet");
  // Every packed crop carries its pre-trim 64px frame box so importers
  // can restore the trimmed margins.
  for (const key of ["1", "2", "3"]) {
    expect(sidecar.frames[key]).toMatchObject({ fw: 64, fh: 64 });
  }
  // All three frames are listed, each with its own crop offset.
  expect(Object.keys(sidecar.frames).sort()).toEqual(["1", "2", "3"]);
  for (const key of ["1", "2", "3"]) {
    const entry = sidecar.frames[key] as { ox: number; oy: number; w: number; h: number; rotated: boolean };
    expect(Number.isInteger(entry.ox)).toBe(true);
    expect(Number.isInteger(entry.oy)).toBe(true);
    expect(entry.w).toBeGreaterThanOrEqual(1);
    expect(entry.h).toBeGreaterThanOrEqual(1);
    expect(typeof entry.rotated).toBe("boolean");
  }
  // The untouched frame collapses to a single transparent pixel.
  expect(sidecar.frames["2"]?.w).toBe(1);
  expect(sidecar.frames["2"]?.h).toBe(1);
  // Much smaller than three full 64px frames, and every entry fits the texture.
  expect(sidecar.texture.w * sidecar.texture.h).toBeLessThan(3 * 64 * 64);
  expect(sidecar.sheet).toBe("./packed-sheet.png");
  for (const entry of Object.values(sidecar.frames)) {
    expect(entry.x + entry.w).toBeLessThanOrEqual(sidecar.texture.w);
    expect(entry.y + entry.h).toBeLessThanOrEqual(sidecar.texture.h);
  }
  // Dots survive at their packed centers; the empty frame stays transparent.
  const alphas = await sampleSheetAlpha(
    page,
    written,
    "packed-sheet",
    (["1", "3"] as const).map((key) => {
      const entry = sidecar.frames[key] as { x: number; y: number; w: number; h: number };
      return [entry.x + Math.floor(entry.w / 2), entry.y + Math.floor(entry.h / 2)] as [number, number];
    }),
  );
  expect(alphas).toEqual([255, 255]);
  const empty = sidecar.frames["2"] as { x: number; y: number };
  const [emptyAlpha] = await sampleSheetAlpha(page, written, "packed-sheet", [[empty.x, empty.y]]);
  expect(emptyAlpha).toBe(0);
});

test("allow rotation defaults on and only shows for individual trim", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const dialog = await openSheetTab(page);
  const rotation = dialog.getByRole("checkbox", { name: "Allow rotation" });
  // No trim: the checkbox stays out of the way.
  await expect(rotation).toBeHidden();
  await dialog.locator("#exportSheetTrim").selectOption("uniform");
  await expect(rotation).toBeHidden();
  await dialog.locator("#exportSheetTrim").selectOption("individual");
  await expect(rotation).toBeVisible();
  await expect(rotation).toBeChecked();
  // Individual per-frame files ignore trim entirely.
  await dialog.locator("select#exportSheetLayout").selectOption("individual");
  await expect(rotation).toBeHidden();
  await dialog.locator("select#exportSheetLayout").selectOption("line");
  await expect(rotation).toBeVisible();
});

test("individual trim exports valid sheets with rotation on and off", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await setEmptyCellHold(page, false);
  await addFrames(page, 2);
  await page.locator('gnumarus-shell [data-testid="anim-frame"][data-frame="0"]').click();
  await paintCenter(page);
  await page.locator('gnumarus-shell [data-testid="anim-frame"][data-frame="2"]').click();
  await paintCenter(page);
  const project = await stubProjectDirectory(page, "SheetDir");
  // Rotation on (default): square dots pack unrotated with boolean flags.
  let dialog = await openSheetTab(page);
  await dialog.locator("#exportSheetSource").selectOption("all");
  await dialog.locator("#exportSheetTrim").selectOption("individual");
  await expect(dialog.getByRole("checkbox", { name: "Allow rotation" })).toBeChecked();
  await dialog.locator("#exportSheetOk").click();
  await acceptSheetNameDialog(page, "rot-on");
  await expect(page.locator("gnumarus-shell")).toContainText("Exported 2 files to SheetDir");
  let written = await project.writtenBlobs();
  let sidecar = parseSidecar(written, "rot-on");
  expect(Object.keys(sidecar.frames).sort()).toEqual(["1", "2", "3"]);
  for (const entry of Object.values(sidecar.frames)) {
    expect(typeof entry.rotated).toBe("boolean");
    expect(entry.x + entry.w).toBeLessThanOrEqual(sidecar.texture.w);
    expect(entry.y + entry.h).toBeLessThanOrEqual(sidecar.texture.h);
  }
  await expect(page.locator('gnumarus-shell [data-testid="toast"]')).toBeHidden();
  // Rotation off: same content still exports a valid sheet.
  dialog = await openSheetTab(page);
  await dialog.locator("#exportSheetSource").selectOption("all");
  await dialog.locator("#exportSheetTrim").selectOption("individual");
  await dialog.getByRole("checkbox", { name: "Allow rotation" }).uncheck();
  await dialog.locator("#exportSheetOk").click();
  await acceptSheetNameDialog(page, "rot-off");
  await expect
    .poll(async () => Object.keys(await project.writtenBlobs()), { timeout: 15000 })
    .toContain("rot-off.json");
  written = await project.writtenBlobs();
  sidecar = parseSidecar(written, "rot-off");
  expect(Object.keys(sidecar.frames).sort()).toEqual(["1", "2", "3"]);
  for (const entry of Object.values(sidecar.frames)) {
    expect(entry.rotated).toBe(false);
  }
});

test("regions scope shows a regions picker instead of the animations one @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await paintLayerRect(page, "#ff0000", 0, 0, 63, 63);
  await selectTool(page, "Regions");
  await drawRegion(page, 10, 10, 30, 30, "Head");
  await drawRegion(page, 40, 40, 50, 50, "Body");
  const dialog = await openSheetTab(page);
  const source = dialog.locator("#exportSheetSource");
  const anims = dialog.locator("#exportSheetAnimations");
  const regions = dialog.locator("#exportSheetRegions");
  const frames = dialog.locator("#exportSheetFrames");
  // Animations scope: animations + extra frames visible, regions hidden.
  await expect(anims).toBeVisible();
  await expect(frames).toBeVisible();
  await expect(regions).toBeHidden();
  // Regions scope: regions picker replaces the animations one.
  await source.selectOption("regions");
  await expect(regions).toBeVisible();
  await expect(anims).toBeHidden();
  await expect(frames).toBeHidden();
  await expect(regions).toHaveJSProperty("multiple", true);
  await expect(regions.locator("option")).toHaveText(["Head", "Body"]);
  // Both: animations, frames and regions all visible.
  await source.selectOption("both");
  await expect(anims).toBeVisible();
  await expect(frames).toBeVisible();
  await expect(regions).toBeVisible();
  // Subset export: only the selected region lands in the sidecar.
  await source.selectOption("regions");
  await regions.selectOption([{ label: "Head" }]);
  const project = await stubProjectDirectory(page, "RegionSubsetDir");
  await dialog.locator("#exportSheetOk").click();
  await acceptSheetNameDialog(page, "subset-sheet");
  await expect(page.locator("gnumarus-shell")).toContainText("Exported 2 files to RegionSubsetDir");
  const written = await project.writtenBlobs();
  const sidecar = parseSidecar(written, "subset-sheet");
  expect(Object.keys(sidecar.regions)).toEqual(["Head"]);
  expect(sidecar.frames).toEqual({});
});

test("debug corners paints one solid pixel per frame corner @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await paintCenter(page);
  const project = await stubProjectDirectory(page, "DebugCornersDir");
  const dialog = await openSheetTab(page);
  await expect(dialog.locator("#exportSheetDebugCorners")).not.toBeChecked();
  await dialog.locator("#exportSheetSource").selectOption("all");
  await dialog.locator("#exportSheetDebugCorners").check();
  await dialog.locator("#exportSheetOk").click();
  await acceptSheetNameDialog(page, "debug-corners");
  await expect(page.locator("gnumarus-shell")).toContainText("Exported 2 files to DebugCornersDir");
  const written = await project.writtenBlobs();
  const bytes = written["debug-corners.png"] ?? [];
  const corners = await page.evaluate(async ({ data }: { data: number[] }) => {
    const blob = new Blob([new Uint8Array(data)], { type: "image/png" });
    const bitmap = await createImageBitmap(blob);
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const context = canvas.getContext("2d");
    if (context === null) {
      throw new Error("no 2d context");
    }
    context.drawImage(bitmap, 0, 0);
    const px = (x: number, y: number): number[] => Array.from(context.getImageData(x, y, 1, 1).data);
    bitmap.close();
    return { tl: px(0, 0), tr: px(63, 0), bl: px(0, 63), br: px(63, 63) };
  }, { data: bytes });
  expect(corners.tl).toEqual([0, 0, 255, 255]);
  expect(corners.tr).toEqual([255, 0, 0, 255]);
  expect(corners.bl).toEqual([0, 255, 0, 255]);
  expect(corners.br).toEqual([255, 255, 0, 255]);
});

async function sampleSheetPoint(page: import("@playwright/test").Page, written: Record<string, number[]>, name: string, x: number, y: number): Promise<number[]> {
  const bytes = written[`${name}.png`] ?? [];
  return page.evaluate(async ({ data, px, py }: { data: number[]; px: number; py: number }) => {
    const blob = new Blob([new Uint8Array(data)], { type: "image/png" });
    const bitmap = await createImageBitmap(blob);
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const context = canvas.getContext("2d");
    if (context === null) {
      throw new Error("no 2d context");
    }
    context.drawImage(bitmap, 0, 0);
    const out = Array.from(context.getImageData(px, py, 1, 1).data);
    bitmap.close();
    return out;
  }, { data: bytes, px: x, py: y });
}

test("visible layers only skips hidden layers by default @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await paintLayerRect(page, "#ff0000", 0, 0, 63, 63);
  await page.getByRole("button", { name: "Add layer" }).click();
  await paintLayerRect(page, "#0000ff", 10, 10, 30, 30);
  await page.locator('gnumarus-shell [data-testid="matrix-layer-visibility"][data-visibility-for="layer1"]').click();
  const project = await stubProjectDirectory(page, "VisibleOnlyDir");
  const dialog = await openSheetTab(page);
  await dialog.locator("#exportSheetSource").selectOption("all");
  await expect(dialog.locator("#exportSheetVisibleLayersOnly")).toBeChecked();
  await dialog.locator("#exportSheetOk").click();
  await acceptSheetNameDialog(page, "visible-sheet");
  await expect(page.locator("gnumarus-shell")).toContainText("Exported 2 files to VisibleOnlyDir");
  const written = await project.writtenBlobs();
  // The hidden blue square stays out: frame pixel (20, 20) is red.
  expect(await sampleSheetPoint(page, written, "visible-sheet", 20, 20)).toEqual([255, 0, 0, 255]);
});

test("unchecking visible layers only exports hidden layers too @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await paintLayerRect(page, "#ff0000", 0, 0, 63, 63);
  await page.getByRole("button", { name: "Add layer" }).click();
  await paintLayerRect(page, "#0000ff", 10, 10, 30, 30);
  await page.locator('gnumarus-shell [data-testid="matrix-layer-visibility"][data-visibility-for="layer1"]').click();
  const project = await stubProjectDirectory(page, "AllLayersDir");
  const dialog = await openSheetTab(page);
  await dialog.locator("#exportSheetSource").selectOption("all");
  await dialog.locator("#exportSheetVisibleLayersOnly").uncheck();
  await dialog.locator("#exportSheetOk").click();
  await acceptSheetNameDialog(page, "all-layers-sheet");
  await expect(page.locator("gnumarus-shell")).toContainText("Exported 2 files to AllLayersDir");
  const written = await project.writtenBlobs();
  // The hidden blue square is composited anyway.
  expect(await sampleSheetPoint(page, written, "all-layers-sheet", 20, 20)).toEqual([0, 0, 255, 255]);
});

test("regions scope honors visible layers only @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await paintLayerRect(page, "#ff0000", 0, 0, 63, 63);
  await page.getByRole("button", { name: "Add layer" }).click();
  await paintLayerRect(page, "#0000ff", 10, 10, 30, 30);
  await page.locator('gnumarus-shell [data-testid="matrix-layer-visibility"][data-visibility-for="layer1"]').click();
  await selectTool(page, "Regions");
  const a = await layerScreenTarget(page, 5, 5);
  const b = await layerScreenTarget(page, 40, 40);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 8 });
  await page.mouse.up();
  const input = page.locator('gnumarus-shell [data-testid="region-name-input"]');
  await input.fill("Head");
  await input.press("Enter");
  const project = await stubProjectDirectory(page, "RegionVisibleDir");
  const dialog = await openSheetTab(page);
  await dialog.locator("#exportSheetSource").selectOption("regions");
  await dialog.locator("#exportSheetRegions").selectOption([{ label: "Head" }]);
  await expect(dialog.locator("#exportSheetVisibleLayersOnly")).toBeChecked();
  await dialog.locator("#exportSheetOk").click();
  await acceptSheetNameDialog(page, "region-visible-sheet");
  await expect(page.locator("gnumarus-shell")).toContainText("Exported 2 files to RegionVisibleDir");
  const written = await project.writtenBlobs();
  expect(await sampleSheetPoint(page, written, "region-visible-sheet", 17, 17)).toEqual([255, 0, 0, 255]);
});

test("animation name prefix and suffix rename sidecar animations @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await setEmptyCellHold(page, false);
  await addFrames(page, 2);
  await addAnimation(page, "walk,none,1-3");
  await page.locator('gnumarus-shell [data-testid="anim-frame"][data-frame="0"]').click();
  await paintCenter(page);
  const project = await stubProjectDirectory(page, "AffixDir");
  const dialog = await openSheetTab(page);
  // Both fields default to empty.
  await expect(dialog.locator("#exportSheetAnimationPrefix")).toHaveValue("");
  await expect(dialog.locator("#exportSheetAnimationSuffix")).toHaveValue("");
  await dialog.locator("#exportSheetAnimations").selectOption(["walk"]);
  await dialog.locator("select#exportSheetLayout").selectOption("line");
  await dialog.locator("#exportSheetAnimationPrefix").fill("hero_");
  await dialog.locator("#exportSheetAnimationSuffix").fill("_v2");
  await dialog.locator("#exportSheetOk").click();
  await acceptSheetNameDialog(page, "affix-sheet");
  await expect(page.locator("gnumarus-shell")).toContainText("Exported 2 files to AffixDir");
  const written = await project.writtenBlobs();
  const sidecar = parseSidecar(written, "affix-sheet");
  expect(Object.keys(sidecar.animations)).toEqual(["hero_walk_v2"]);
  expect(sidecar.animations["hero_walk_v2"]?.name).toBe("hero_walk_v2");
  expect(sidecar.animations["hero_walk_v2"]?.frames).toHaveLength(3);
});
