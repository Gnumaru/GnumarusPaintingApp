import { expect, test } from "@playwright/test";
import { getMatrix, loadBlankProject, paintCenter } from "./e2e-helpers";

test("single-cell menu duplicates the cell content with an incremented name @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await paintCenter(page);
  const matrix = page.locator('gnumarus-shell [data-testid="animation-matrix"]');
  let state = await getMatrix(page);
  const before = state.rows[0]?.cells[0];
  expect(typeof before?.contentId).toBe("string");
  const oldName = before?.contentName ?? "";
  expect(oldName.length).toBeGreaterThan(0);

  await matrix.locator('[data-testid="anim-cell"][data-matrix-frame="0"]').click({ button: "right" });
  await page.getByRole("button", { name: "Duplicate cell content", exact: true }).click();

  state = await getMatrix(page);
  const after = state.rows[0]?.cells[0];
  expect(typeof after?.contentId).toBe("string");
  expect(after?.contentId).not.toBe(before?.contentId);
  // Name keeps the previous stem with the numeric suffix incremented.
  const expectedName = oldName.replace(/\d+$/, (digits) => String(Number.parseInt(digits, 10) + 1));
  expect(after?.contentName).toBe(expectedName === oldName ? `${oldName}1` : expectedName);
  // The copy shares the source payload (shallow copy, like relink sharing).
  const oldEntry = state.contents.find((entry) => entry.id === before?.contentId);
  const newEntry = state.contents.find((entry) => entry.id === after?.contentId);
  expect(oldEntry?.textureId).not.toBeNull();
  expect(newEntry?.textureId).toBe(oldEntry?.textureId);
});

test("duplicating an empty cell shows the empty-cell toast @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const matrix = page.locator('gnumarus-shell [data-testid="animation-matrix"]');
  const state = await getMatrix(page);
  expect(state.rows[0]?.cells[0]?.contentId).toBeNull();

  await matrix.locator('[data-testid="anim-cell"][data-matrix-frame="0"]').click({ button: "right" });
  await page.getByRole("button", { name: "Duplicate cell content", exact: true }).click();

  await expect(page.locator('gnumarus-shell [data-testid="toast"]')).toContainText("Cell is already empty");
  const after = await getMatrix(page);
  expect(after.rows[0]?.cells[0]?.contentId).toBeNull();
});
