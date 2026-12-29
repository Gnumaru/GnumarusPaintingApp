import { expect, test } from "@playwright/test";
import { getMatrix, loadBlankProject, loadRedProject, paintCenter, setBrushColor } from "./e2e-helpers";

async function openManager(page: import("@playwright/test").Page) {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await setBrushColor(page, "#ff0000");
  await page.getByRole("button", { name: "Bucket fill" }).click();
  await paintCenter(page);
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Content manager" }).click();
  const dialog = page.locator('gnumarus-shell dialog#contentManagerDialog');
  await expect(dialog).toBeVisible();
  return dialog;
}

function actionsMenu(page: import("@playwright/test").Page) {
  return page.locator('[data-testid="content-manager-actions-menu"]');
}

async function openManagerTab(dialog: import("@playwright/test").Locator, kind: string): Promise<void> {
  await dialog.locator(`[data-testid="content-manager-tab"][data-kind="${kind}"]`).click();
  await expect(dialog.locator(`[data-testid="content-manager-tab"][data-kind="${kind}"]`)).toHaveAttribute(
    "aria-pressed",
    "true",
  );
}

test("tabs show one kind at a time with live counts @recent", async ({ page }) => {
  const dialog = await openManager(page);
  const tabs = dialog.locator('[data-testid="content-manager-tab"]');
  await expect(tabs).toHaveText([
    "Layers (1)",
    "Frames (1)",
    "Textures (1)",
    "Cell contents (1)",
    "Texts (0)",
    "Vectors (0)",
    "3D models (0)",
    "HDRIs (0)",
    "Tilemaps (0)",
    "Texture atlases (0)",
    "Comic panels (0)",
  ]);
  // The dialog opens on Cell contents.
  await expect(dialog.locator('[data-testid="content-manager-tab"][data-kind="content"]')).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(dialog.locator('[data-testid="content-manager-item"]')).toHaveCount(1);
  await openManagerTab(dialog, "texture");
  await expect(dialog.locator('[data-testid="content-manager-item"]')).toHaveCount(1);
  await expect(dialog.locator('[data-testid="content-manager-section"]')).toHaveText(["Textures (1)"]);
  await openManagerTab(dialog, "model3d");
  await expect(dialog.locator('[data-testid="content-manager-empty"]')).toBeVisible();
  await expect(dialog.locator('[data-testid="content-manager-item"]')).toHaveCount(0);
});

async function thumbBuilds(page: import("@playwright/test").Page): Promise<number> {
  return page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { shell?: Record<string, unknown> } };
    const builds = root.__gnumarus?.shell?.["managerThumbBuilds"];
    return typeof builds === "number" ? builds : -1;
  });
}

test("manager grid fills the dialog width @recent", async ({ page }) => {
  const dialog = await openManager(page);
  await dialog.getByRole("button", { name: "Close" }).click();
  await expect(dialog).toBeHidden();
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { engine?: Record<string, unknown> } };
    const engine = root.__gnumarus?.engine as unknown as {
      registerTexturePixels(name: string, width: number, height: number, buffer: Uint8ClampedArray): string | null;
    };
    for (let i = 0; i < 8; i += 1) {
      const buffer = new Uint8ClampedArray(16 * 16 * 4);
      buffer.fill((i * 37) % 256);
      for (let p = 3; p < buffer.length; p += 4) {
        buffer[p] = 255;
      }
      engine.registerTexturePixels(`fill${i}`, 16, 16, buffer);
    }
  });
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Content manager" }).click();
  await expect(dialog).toBeVisible();
  await openManagerTab(dialog, "texture");
  const layout = await page.evaluate(() => {
    const root = document.querySelector("gnumarus-shell")?.shadowRoot;
    const dialogElement = root?.getElementById("contentManagerDialog") as HTMLElement | null;
    const grid = root?.querySelector('[data-testid="content-manager-grid"][data-kind="texture"]') as HTMLElement | null;
    if (dialogElement === null || grid === null) {
      return null;
    }
    const firstTop = grid.querySelector('[data-testid="content-manager-item"]')?.getBoundingClientRect().top ?? 0;
    const columns = [...grid.querySelectorAll('[data-testid="content-manager-item"]')].filter(
      (item) => Math.abs(item.getBoundingClientRect().top - firstTop) < 1,
    ).length;
    return {
      dialogWidth: dialogElement.getBoundingClientRect().width,
      gridWidth: grid.getBoundingClientRect().width,
      columns,
    };
  });
  expect(layout).not.toBeNull();
  expect(layout?.dialogWidth ?? 0).toBeGreaterThan(750);
  expect((layout?.gridWidth ?? 0) - (layout?.dialogWidth ?? 0)).toBeGreaterThan(-60);
  expect(layout?.columns ?? 0).toBeGreaterThanOrEqual(5);
});

test("switching tabs and searching reuses cached thumbnails @recent", async ({ page }) => {
  const dialog = await openManager(page);
  // Opening builds only the active (Cell contents) tab rows.
  const afterOpen = await thumbBuilds(page);
  expect(afterOpen).toBeGreaterThan(0);
  // Switching tabs builds just the newly shown rows.
  await openManagerTab(dialog, "texture");
  const afterTextures = await thumbBuilds(page);
  expect(afterTextures).toBeGreaterThan(afterOpen);
  await openManagerTab(dialog, "content");
  expect(await thumbBuilds(page)).toBe(afterTextures);
  // Searching filters without rebuilding thumbnails.
  await dialog.locator('[data-testid="content-manager-search"]').fill("zzz-nothing-matches");
  await expect(dialog.locator('[data-testid="content-manager-empty"]')).toBeVisible();
  expect(await thumbBuilds(page)).toBe(afterTextures);
  await dialog.locator('[data-testid="content-manager-search"]').fill("");
  await expect(dialog.locator('[data-testid="content-manager-item"]')).toHaveCount(1);
  expect(await thumbBuilds(page)).toBe(afterTextures);
  // Thumbnails still render correctly from the cache.
  await openManagerTab(dialog, "texture");
  const images = dialog.locator('[data-testid="content-manager-grid"][data-kind="texture"] img');
  await expect(images).toHaveCount(1);
  await expect(images.first()).toBeVisible();
});

test("actions menu offers rename, delete and duplicate @recent", async ({ page }) => {
  const dialog = await openManager(page);
  await openManagerTab(dialog, "texture");
  await dialog.locator('[data-testid="content-manager-actions"][data-kind="texture"]').click();
  const menu = actionsMenu(page);
  await expect(menu.getByRole("button", { name: "Rename", exact: true })).toBeVisible();
  await expect(menu.getByRole("button", { name: "Delete", exact: true })).toBeVisible();
  await expect(menu.getByRole("button", { name: "Duplicate", exact: true })).toBeVisible();
  // Dismiss the menu, then layers and frames keep the direct rename button (no Actions menu).
  await page.locator('[data-testid="content-manager-actions-blocker"]').click();
  await openManagerTab(dialog, "layer");
  await expect(dialog.locator('[data-testid="content-manager-rename"][data-kind="layer"]')).toBeVisible();
  await expect(dialog.locator('[data-testid="content-manager-actions"][data-kind="layer"]')).toHaveCount(0);
  await openManagerTab(dialog, "frame");
  await expect(dialog.locator('[data-testid="content-manager-actions"][data-kind="frame"]')).toHaveCount(0);
});

test("duplicate prefills an incremented name and validates it @recent", async ({ page }) => {
  const dialog = await openManager(page);
  await openManagerTab(dialog, "texture");
  await dialog.locator('[data-testid="content-manager-actions"][data-kind="texture"]').click();
  await actionsMenu(page).getByRole("button", { name: "Duplicate", exact: true }).click();
  const duplicateDialog = page.locator('gnumarus-shell dialog#managerDuplicateDialog');
  await expect(duplicateDialog).toBeVisible();
  const input = duplicateDialog.locator("#managerDuplicate");
  await expect(input).not.toHaveValue("");
  const prefilled = await input.inputValue();
  // First texture is t1, so the prefill must already carry the suffix increment.
  expect(prefilled).toBe("t2");
  const confirm = duplicateDialog.locator('[data-testid="content-manager-duplicate-confirm"]');
  await expect(confirm).toBeEnabled();
  // Blank names disable OK.
  await input.fill("");
  await expect(confirm).toBeDisabled();
  // Taken names disable OK.
  await input.fill("t1");
  await expect(confirm).toBeDisabled();
  await input.fill("RedCopy");
  await expect(confirm).toBeEnabled();
  await confirm.click();
  await expect(duplicateDialog).toBeHidden();
  await expect(page.locator("gnumarus-shell")).toContainText('Duplicated as "RedCopy"');
  const textureGrid = dialog.locator('[data-testid="content-manager-grid"][data-kind="texture"]');
  await expect(textureGrid.locator('[data-testid="content-manager-item"]')).toHaveCount(2);
  await expect(textureGrid).toContainText("t1");
  await expect(textureGrid).toContainText("RedCopy");
});

test("deleting a used texture asks for confirmation and dissociates contents @recent", async ({ page }) => {
  const dialog = await openManager(page);
  await openManagerTab(dialog, "texture");
  await dialog.locator('[data-testid="content-manager-actions"][data-kind="texture"]').click();
  await actionsMenu(page).getByRole("button", { name: "Delete", exact: true }).click();
  const deleteDialog = page.locator('gnumarus-shell dialog#managerDeleteDialog');
  await expect(deleteDialog).toBeVisible();
  await expect(deleteDialog).toContainText("used by 1 other resource");
  await deleteDialog.locator('[data-testid="content-manager-delete-confirm"]').click();
  await expect(deleteDialog).toBeHidden();
  await expect(dialog.locator('[data-testid="content-manager-item"][data-kind="texture"]')).toHaveCount(0);
  // The content survives without its payload; the cell keeps pointing at it.
  const state = await getMatrix(page);
  expect(state.contents).toHaveLength(1);
  expect(state.contents[0]?.textureId).toBeNull();
  expect(state.rows[0]?.cells[0]?.contentId).toBe(state.contents[0]?.id);
});

test("deleting a layer-owned texture is refused @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadRedProject(page, 64, 64, 0, 0);
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Content manager" }).click();
  const dialog = page.locator('gnumarus-shell dialog#contentManagerDialog');
  await expect(dialog).toBeVisible();
  await openManagerTab(dialog, "texture");
  // Imported layers back their pixels with a layer-owned texture row.
  await expect(dialog.locator('[data-testid="content-manager-item"][data-kind="texture"]')).toHaveCount(1);
  await dialog.locator('[data-testid="content-manager-actions"][data-kind="texture"]').click();
  await actionsMenu(page).getByRole("button", { name: "Delete", exact: true }).click();
  const deleteDialog = page.locator('gnumarus-shell dialog#managerDeleteDialog');
  await expect(deleteDialog).toBeVisible();
  await deleteDialog.locator('[data-testid="content-manager-delete-confirm"]').click();
  await expect(deleteDialog).toBeHidden();
  await expect(page.locator("gnumarus-shell")).toContainText("can't be deleted here");
  await expect(dialog.locator('[data-testid="content-manager-item"][data-kind="texture"]')).toHaveCount(1);
});

test("deleting an unused texture reports zero users @recent", async ({ page }) => {
  const dialog = await openManager(page);
  await openManagerTab(dialog, "texture");
  // Create an unused texture by duplicating the painted one, then delete the copy.
  await dialog.locator('[data-testid="content-manager-actions"][data-kind="texture"]').click();
  await actionsMenu(page).getByRole("button", { name: "Duplicate", exact: true }).click();
  const duplicateDialog = page.locator('gnumarus-shell dialog#managerDuplicateDialog');
  await expect(duplicateDialog).toBeVisible();
  await duplicateDialog.locator('[data-testid="content-manager-duplicate-confirm"]').click();
  await expect(duplicateDialog).toBeHidden();
  await dialog.locator('[data-testid="content-manager-actions"][data-kind="texture"]').nth(1).click();
  await actionsMenu(page).getByRole("button", { name: "Delete", exact: true }).click();
  const deleteDialog = page.locator('gnumarus-shell dialog#managerDeleteDialog');
  await expect(deleteDialog).toBeVisible();
  await expect(deleteDialog).toContainText("used by 0 other resources");
  await deleteDialog.locator('[data-testid="content-manager-delete-confirm"]').click();
  await expect(deleteDialog).toBeHidden();
  await expect(dialog.locator('[data-testid="content-manager-item"][data-kind="texture"]')).toHaveCount(1);
});
