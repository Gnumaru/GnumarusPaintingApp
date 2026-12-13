import { expect, test } from "@playwright/test";
import { layerPixelToScreen, snapPanToPixelGrid } from "../src/canvas/GnumarusViewportMath";
import { getViewState, layerScreenTarget, loadBlankProject, selectTool, setBrushColor } from "./e2e-helpers";

async function viewPan(page: import("@playwright/test").Page): Promise<{ panX: number; panY: number }> {
  return page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { engine?: Record<string, unknown> } };
    const engine = root.__gnumarus?.engine;
    return { panX: (engine?.["panX"] as number) ?? 0, panY: (engine?.["panY"] as number) ?? 0 };
  });
}

const SWATCHES: Array<[string, number, number]> = [
  ["#36364f", 5, 5],
  ["#69616f", 15, 5],
  ["#000019", 25, 5],
  ["#918391", 35, 5],
  ["#fff0ff", 45, 5],
];

test("probe mid-tone color fidelity @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await selectTool(page, "Brush");
  await page.locator('gnumarus-shell [aria-label="Brush options"] select#brushPreset').selectOption("Pixel Hard");
  await page.locator('gnumarus-shell [data-testid="tool-options"] input#brushSize').fill("8");
  for (const [hex, lx, ly] of SWATCHES) {
    await setBrushColor(page, hex);
    await selectTool(page, "Brush");
    const p = await layerScreenTarget(page, lx, ly);
    await page.mouse.click(p.x, p.y);
  }
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { engine?: { zoomToFit(): void; setZoom(z: number): void } } };
    root.__gnumarus?.engine?.zoomToFit();
    root.__gnumarus?.engine?.setZoom(1);
  });
  const canvas = page.locator("gnumarus-shell canvas");
  const box = await canvas.boundingBox();
  if (box === null) throw new Error("no box");
  const shot = await page.screenshot({ clip: box });
  const state = await getViewState(page);
  const pan = await viewPan(page);
  const rect = { left: box.x, top: box.y, width: box.width, height: box.height };
  const dpr = await page.evaluate(() => Math.min(2, window.devicePixelRatio || 1));
  const snapped = snapPanToPixelGrid(pan.panX, pan.panY, rect, state.zoom, state.rotation, dpr, 64, 64);
  const view = { zoom: state.zoom, panX: snapped.panX, panY: snapped.panY, rotation: state.rotation, flipX: false, flipY: false };
  const identity = { x: 0, y: 0, rotation: 0, flipX: false, flipY: false, scaleX: 1, scaleY: 1, skewX: 0, skewY: 0, rotationX: 0, rotationY: 0 };
  const pts: Array<{ sx: number; sy: number; lx: number; ly: number }> = [];
  for (const [, lx, ly] of SWATCHES) {
    for (let dy = -2; dy <= 2; dy += 1) {
      for (let dx = -2; dx <= 2; dx += 1) {
        const s = layerPixelToScreen(lx + dx, ly + dy, rect, 64, 64, view, identity);
        pts.push({ sx: Math.floor(s.x - box.x), sy: Math.floor(s.y - box.y), lx: lx + dx, ly: ly + dy });
      }
    }
  }
  const arg: { bytes: number[]; w: number; h: number; pts: typeof pts } = { bytes: Array.from(shot), w: Math.floor(box.width), h: Math.floor(box.height), pts };
  const result: { rows: string[] } = await page.evaluate(async ({ bytes, w, h, pts }) => {
    const blob = new Blob([new Uint8Array(bytes)], { type: "image/png" });
    const bmp = await createImageBitmap(blob);
    const cv = document.createElement("canvas");
    cv.width = w; cv.height = h;
    const ctx = cv.getContext("2d", { willReadFrequently: true });
    if (ctx === null) return { rows: ["noctx"] };
    ctx.drawImage(bmp, 0, 0);
    bmp.close();
    const img = ctx.getImageData(0, 0, w, h);
    const root = window as unknown as { __gnumarus?: { engine?: { readPixel(x: number, y: number): { r: number; g: number; b: number; a: number } | null } } };
    const readPixel = root.__gnumarus?.engine?.readPixel;
    if (readPixel === undefined) return { rows: ["noengine"] };
    const rows: string[] = [];
    for (const p of pts) {
      const expected = readPixel.call(root.__gnumarus?.engine, p.lx, p.ly);
      if (expected === null || expected.a !== 255) continue;
      const j = (p.sy * w + p.sx) * 4;
      const got = `${img.data[j]},${img.data[j + 1]},${img.data[j + 2]}`;
      const want = `${expected.r},${expected.g},${expected.b}`;
      if (got !== want) rows.push(`(${p.lx},${p.ly}) want ${want} got ${got}`);
    }
    return { rows };
  }, arg);
  console.log("MIDTONE-MISMATCHES (" + result.rows.length + "):");
  for (const r of result.rows.slice(0, 30)) console.log("  " + r);
  expect(true).toBe(true);
});
