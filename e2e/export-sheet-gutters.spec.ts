import { expect, test } from "@playwright/test";
import {
  acceptSheetNameDialog,
  addFrames,
  loadBlankProject,
  paintLayerRect,
  setEmptyCellHold,
  stubProjectDirectory,
} from "./e2e-helpers";

type Rgba = [number, number, number, number];

/** Sample full RGBA values at texture points from a written PNG blob. */
async function sampleSheetRgba(
  page: import("@playwright/test").Page,
  written: Record<string, number[]>,
  name: string,
  points: Array<[number, number]>,
): Promise<Rgba[]> {
  return page.evaluate(
    async ({ bytes, samplePoints }: { bytes: number[]; samplePoints: Array<[number, number]> }) => {
      const blob = new Blob([new Uint8Array(bytes)], { type: "image/png" });
      const bitmap = await createImageBitmap(blob);
      const canvas = document.createElement("canvas");
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const context = canvas.getContext("2d") as CanvasRenderingContext2D;
      context.drawImage(bitmap, 0, 0);
      const out = samplePoints.map(([x, y]) => {
        const data = context.getImageData(x, y, 1, 1).data;
        return [data[0], data[1], data[2], data[3]] as Rgba;
      });
      bitmap.close();
      return out;
    },
    { bytes: written[`${name}.png`] ?? [], samplePoints: points },
  );
}

const RED: Rgba = [255, 0, 0, 255];
const CLEAR: Rgba = [0, 0, 0, 0];

test("extrude, padding and border expand the grid sheet with exact geometry @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await setEmptyCellHold(page, false);
  await addFrames(page, 1);
  // Solid red frames so edge duplication is observable (transparent
  // content would make extrude invisible).
  await page.locator('gnumarus-shell [data-testid="anim-frame"][data-frame="0"]').click();
  await paintLayerRect(page, "#ff0000", 0, 0, 63, 63);
  await page.locator('gnumarus-shell [data-testid="anim-frame"][data-frame="1"]').click();
  await paintLayerRect(page, "#ff0000", 0, 0, 63, 63);
  const project = await stubProjectDirectory(page, "SheetDir");
  await page.getByRole("button", { name: "File" }).click();
  await page.locator('gnumarus-shell .menubar .dropdown').getByRole("button", { name: "Export" }).click();
  const dialog = page.locator("gnumarus-shell dialog#exportDialog");
  await expect(dialog).toBeVisible();
  await dialog.locator('[data-testid="export-tab-sheet"]').click();
  await dialog.locator("#exportSheetSource").selectOption("all");
  await expect(dialog.locator('[data-testid="export-sheet-extrude"]')).toBeVisible();
  await dialog.locator("#exportSheetExtrude").check();
  await dialog.locator("#exportSheetBorder").check();
  await dialog.locator("#exportSheetPadding").check();
  await dialog.locator("#exportSheetOk").click();
  await acceptSheetNameDialog(page, "gutter-sheet");
  await expect(page.locator("gnumarus-shell")).toContainText("Exported 2 files to SheetDir");
  const written = await project.writtenBlobs();
  const sidecar = JSON.parse(new TextDecoder().decode(new Uint8Array(written["gutter-sheet.json"] ?? []))) as {
    texture: { w: number; h: number };
    frames: Record<string, { x: number; y: number; w: number; h: number }>;
  };
  // 64px content + 1px extrude each side + 1px pad between + 1px border.
  expect(sidecar.texture).toEqual({ w: 135, h: 68 });
  expect(sidecar.frames["1"]).toMatchObject({ x: 2, y: 2, w: 64, h: 64 });
  expect(sidecar.frames["2"]).toMatchObject({ x: 69, y: 2, w: 64, h: 64 });
  const points: Array<[number, number]> = [
    [0, 30], [1, 30], [2, 30], [66, 30], [67, 30], [68, 30], [69, 30], [134, 30],
    [30, 0], [30, 1], [30, 2], [30, 66], [30, 67],
  ];
  expect(await sampleSheetRgba(page, written, "gutter-sheet", points)).toEqual([
    CLEAR, RED, RED, RED, CLEAR, RED, RED, CLEAR,
    CLEAR, RED, RED, RED, CLEAR,
  ]);
});

test("packed trimmed sheet supports extrude, padding and border @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await setEmptyCellHold(page, false);
  await addFrames(page, 1);
  // Wide bar on frame 0, tall bar on frame 1: non-square crops exercise
  // the packed layout with gutters on every side.
  await page.locator('gnumarus-shell [data-testid="anim-frame"][data-frame="0"]').click();
  await paintLayerRect(page, "#ff0000", 4, 28, 59, 35);
  await page.locator('gnumarus-shell [data-testid="anim-frame"][data-frame="1"]').click();
  await paintLayerRect(page, "#0000ff", 28, 4, 35, 59);
  const project = await stubProjectDirectory(page, "SheetDir");
  await page.getByRole("button", { name: "File" }).click();
  await page.locator('gnumarus-shell .menubar .dropdown').getByRole("button", { name: "Export" }).click();
  const dialog = page.locator("gnumarus-shell dialog#exportDialog");
  await expect(dialog).toBeVisible();
  await dialog.locator('[data-testid="export-tab-sheet"]').click();
  await dialog.locator("#exportSheetSource").selectOption("all");
  await dialog.locator("#exportSheetLayout").selectOption("packed");
  await dialog.locator("#exportSheetTrim").selectOption("individual");
  await dialog.locator("#exportSheetExtrude").check();
  await dialog.locator("#exportSheetBorder").check();
  await dialog.locator("#exportSheetPadding").check();
  await dialog.locator("#exportSheetOk").click();
  await acceptSheetNameDialog(page, "gutter-packed");
  await expect(page.locator("gnumarus-shell")).toContainText("Exported 2 files to SheetDir");
  const written = await project.writtenBlobs();
  expect(Object.keys(written).sort()).toEqual(["gutter-packed.json", "gutter-packed.png"]);
  const sidecar = JSON.parse(new TextDecoder().decode(new Uint8Array(written["gutter-packed.json"] ?? []))) as {
    texture: { w: number; h: number };
    fw: number;
    fh: number;
    frames: Record<string, { x: number; y: number; w: number; h: number; ox: number; oy: number; fw: number; fh: number }>;
  };
  // Crops keep their content size (post-rotation dims); offsets still anchor to the full frame.
  // (The filled bars carry the active brush outline, so the crops are
  // larger than the drag boxes: 64x25 content boxes here.)
  expect(sidecar.frames["1"]).toMatchObject({ w: 64, h: 25, fw: 64, fh: 64, rotated: false });
  expect(sidecar.frames["2"]).toMatchObject({ w: 64, h: 25, fw: 64, fh: 64, rotated: true });
  // Each frame's rect center carries its own paint color.
  const centers = (["1", "2"] as const).map((key) => {
    const entry = sidecar.frames[key] as { x: number; y: number; w: number; h: number };
    return [entry.x + Math.floor(entry.w / 2), entry.y + Math.floor(entry.h / 2)] as [number, number];
  });
  expect(await sampleSheetRgba(page, written, "gutter-packed", centers)).toEqual([
    [255, 0, 0, 255],
    [0, 0, 255, 255],
  ]);
  // Border ring is transparent; content survives somewhere inside.
  const [corner] = await sampleSheetRgba(page, written, "gutter-packed", [[0, 0]]);
  expect(corner).toEqual(CLEAR);
});

test("inner padding counts as part of the fragment @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await setEmptyCellHold(page, false);
  await addFrames(page, 1);
  await page.locator('gnumarus-shell [data-testid="anim-frame"][data-frame="0"]').click();
  await paintLayerRect(page, "#ff0000", 0, 0, 63, 63);
  await page.locator('gnumarus-shell [data-testid="anim-frame"][data-frame="1"]').click();
  await paintLayerRect(page, "#ff0000", 0, 0, 63, 63);
  const project = await stubProjectDirectory(page, "SheetDir");
  await page.getByRole("button", { name: "File" }).click();
  await page.locator('gnumarus-shell .menubar .dropdown').getByRole("button", { name: "Export" }).click();
  const dialog = page.locator("gnumarus-shell dialog#exportDialog");
  await expect(dialog).toBeVisible();
  await dialog.locator('[data-testid="export-tab-sheet"]').click();
  await dialog.locator("#exportSheetSource").selectOption("all");
  await dialog.locator("#exportSheetInnerPadding").check();
  await dialog.locator("#exportSheetOk").click();
  await acceptSheetNameDialog(page, "inner-sheet");
  await expect(page.locator("gnumarus-shell")).toContainText("Exported 2 files to SheetDir");
  const written = await project.writtenBlobs();
  const sidecar = JSON.parse(new TextDecoder().decode(new Uint8Array(written["inner-sheet.json"] ?? []))) as {
    texture: { w: number; h: number };
    frames: Record<string, { x: number; y: number; w: number; h: number; ox: number; oy: number }>;
  };
  // A 64px fragment becomes 66px; the transparent ring shifts the origin out by one.
  expect(sidecar.texture).toEqual({ w: 132, h: 66 });
  expect(sidecar.frames["1"]).toMatchObject({ x: 0, y: 0, w: 66, h: 66, ox: -1, oy: -1 });
  expect(sidecar.frames["2"]).toMatchObject({ x: 66, y: 0, w: 66, h: 66, ox: -1, oy: -1 });
  const points: Array<[number, number]> = [[0, 30], [1, 30], [65, 30], [66, 30], [67, 30]];
  expect(await sampleSheetRgba(page, written, "inner-sheet", points)).toEqual([
    CLEAR, RED, CLEAR, CLEAR, RED,
  ]);
});
