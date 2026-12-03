import { expect, test } from "@playwright/test";
import { getAxisOverlay, getCanvasBorder, loadBlankProject } from "./e2e-helpers";

function dist(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function expectRectangle(state: { tl: { x: number; y: number }; tr: { x: number; y: number }; br: { x: number; y: number }; bl: { x: number; y: number } }): void {
  const top = dist(state.tl, state.tr);
  const bottom = dist(state.bl, state.br);
  const left = dist(state.tl, state.bl);
  const right = dist(state.tr, state.br);
  expect(top).toBeGreaterThan(10);
  expect(left).toBeGreaterThan(10);
  expect(Math.abs(top - bottom)).toBeLessThan(1.5);
  expect(Math.abs(left - right)).toBeLessThan(1.5);
  expect(Math.abs(dist(state.tl, state.br) - dist(state.tr, state.bl))).toBeLessThan(1.5);
}

test("canvas border is visible on an empty project @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  // The cell overlay hides on empty cells, but the canvas limits stay on.
  expect((await getAxisOverlay(page)).visible).toBe(false);
  const border = await getCanvasBorder(page);
  expect(border.visible).toBe(true);
  expect(border.accentColor).not.toBe(border.neutralColor);
  expectRectangle(border);
  // Default view: canvas top-left corner sits left of and above the rest.
  expect(border.tl.x).toBeLessThan(border.tr.x);
  expect(border.tl.y).toBeLessThan(border.bl.y);
});

test("canvas border tracks the horizontal flip @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const before = await getCanvasBorder(page);
  await page.keyboard.press("m");
  const after = await getCanvasBorder(page);
  expect(after.visible).toBe(true);
  expectRectangle(after);
  // The accent corner is glued to the canvas top-left: after a horizontal
  // flip it sits where the top-right corner used to be.
  expect(dist(after.tl, before.tr)).toBeLessThan(1.5);
  expect(dist(after.tr, before.tl)).toBeLessThan(1.5);
  await page.keyboard.press("m");
  const restored = await getCanvasBorder(page);
  expect(dist(restored.tl, before.tl)).toBeLessThan(1.5);
});

test("canvas border tracks rotation @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const before = await getCanvasBorder(page);
  const beforeWidth = dist(before.tl, before.tr);
  const beforeHeight = dist(before.tl, before.bl);
  await page.keyboard.press("6");
  const after = await getCanvasBorder(page);
  expect(after.visible).toBe(true);
  expectRectangle(after);
  // Corners moved, but side lengths are preserved.
  expect(dist(after.tl, before.tl)).toBeGreaterThan(2);
  expect(Math.abs(dist(after.tl, after.tr) - beforeWidth)).toBeLessThan(1.5);
  expect(Math.abs(dist(after.tl, after.bl) - beforeHeight)).toBeLessThan(1.5);
});
