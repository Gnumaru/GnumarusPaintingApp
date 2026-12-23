import { expect, test, type Page } from "@playwright/test";

async function currentPreset(page: Page): Promise<string> {
  return page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { shell?: { brushPresetSelected(): string; tool: string } } };
    return root.__gnumarus?.shell?.brushPresetSelected() ?? "";
  });
}

async function currentTool(page: Page): Promise<string> {
  return page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { shell?: { tool: string } } };
    return root.__gnumarus?.shell?.tool ?? "";
  });
}

test("toggle last brush preset alternates current and previous presets via Z and Run action @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  const bar = page.locator('gnumarus-shell [data-testid="tool-options"]');
  const presetSelect = bar.locator("select#brushPreset");
  await expect(presetSelect).toHaveValue("Soft Round");
  expect(await currentPreset(page)).toBe("Soft Round");

  // No previous preset yet: plain Z is a no-op for the preset and does not
  // fall through to the old loupe binding.
  await page.keyboard.press("z");
  expect(await currentPreset(page)).toBe("Soft Round");
  expect(await currentTool(page)).toBe("brush");

  // Choosing a preset releases focus from the dropdown so shortcuts work
  // immediately without Tab/Shift+Tab or a canvas dab.
  await presetSelect.focus();
  const activeElementId = (): Promise<string> =>
    page.evaluate(() => document.querySelector("gnumarus-shell")?.shadowRoot?.activeElement?.id ?? "");
  expect(await activeElementId()).toBe("brushPreset");
  await presetSelect.selectOption("Airbrush");
  expect(await currentPreset(page)).toBe("Airbrush");
  expect(await activeElementId()).not.toBe("brushPreset");
  await presetSelect.focus();
  await presetSelect.selectOption("Eraser Soft");
  expect(await currentPreset(page)).toBe("Eraser Soft");
  expect(await activeElementId()).not.toBe("brushPreset");
  await expect(bar.locator("select#pressureResponse")).toHaveValue("size+opacity");

  // Z swaps current <-> previous immediately after the selection.
  await page.keyboard.press("z");
  expect(await currentPreset(page)).toBe("Airbrush");
  await expect(presetSelect).toHaveValue("Airbrush");
  await expect(bar.locator("input#brushFlow")).toHaveValue("25");
  await expect(bar.locator("select#pressureResponse")).toHaveValue("opacity");
  expect(await currentTool(page)).toBe("brush");

  await page.keyboard.press("z");
  expect(await currentPreset(page)).toBe("Eraser Soft");
  await expect(presetSelect).toHaveValue("Eraser Soft");
  await expect(bar.locator("input#brushFlow")).toHaveValue("100");
  await expect(bar.locator("select#pressureResponse")).toHaveValue("size+opacity");
  expect(await currentTool(page)).toBe("brush");

  // Even if the dropdown is focused explicitly (e.g. via Tab), plain Z
  // still toggles the preset instead of being swallowed by the field gate.
  await presetSelect.focus();
  await page.keyboard.press("z");
  expect(await currentPreset(page)).toBe("Airbrush");
  await page.keyboard.press("z");
  expect(await currentPreset(page)).toBe("Eraser Soft");

  // Real text/number inputs keep their native keys (Z does not toggle there).
  await bar.locator("input#brushSize").focus();
  await page.keyboard.press("z");
  expect(await currentPreset(page)).toBe("Eraser Soft");
  await page.evaluate(() => {
    const active = document.querySelector("gnumarus-shell")?.shadowRoot?.activeElement;
    if (active instanceof HTMLElement) {
      active.blur();
    }
  });

  // The same toggle is available from the Run action dialog.
  await page.keyboard.press("Control+K");
  const palette = page.locator("gnumarus-shell dialog#actionPaletteDialog");
  await expect(palette).toBeVisible();
  await palette.locator('[data-testid="action-palette-input"]').fill("toggle last brush preset");
  const item = palette.locator(
    '[data-testid="action-palette-item"][data-action-id="toggle-last-brush-preset"]',
  );
  await expect(item).toHaveText(["Toggle last brush preset"]);
  await item.click();
  await expect(palette).toBeHidden();
  expect(await currentPreset(page)).toBe("Airbrush");
  expect(await currentTool(page)).toBe("brush");
});

test("Shift+Z selects the loupe while plain Z toggles the last brush preset @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  const bar = page.locator('gnumarus-shell [data-testid="tool-options"]');
  await bar.locator("select#brushPreset").selectOption("Airbrush");
  await bar.locator("select#brushPreset").selectOption("Ink");
  expect(await currentPreset(page)).toBe("Ink");
  expect(await currentTool(page)).toBe("brush");

  await page.keyboard.press("Shift+z");
  expect(await currentTool(page)).toBe("loupe");
  expect(await currentPreset(page)).toBe("Ink");
  await page.keyboard.press("b");
  expect(await currentTool(page)).toBe("brush");

  await page.keyboard.press("z");
  expect(await currentPreset(page)).toBe("Airbrush");
  expect(await currentTool(page)).toBe("brush");
});

test("shortcuts editor lists Z for toggle last brush preset and Shift+Z for loupe @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByRole("button", { name: "Edit shortcuts" }).click();
  const dialog = page.locator("gnumarus-shell dialog#shortcutsDialog");
  await expect(dialog).toBeVisible();
  const search = dialog.locator('[data-testid="shortcut-search"]');
  await search.fill("toggle last brush preset");
  const toggleRow = dialog.locator(
    '[data-testid="shortcut-row"][data-shortcut-id="action-toggle-last-brush-preset"]',
  );
  await expect(toggleRow).toBeVisible();
  await expect(toggleRow).toContainText("Toggle last brush preset");
  await expect(toggleRow.locator('[data-testid="shortcut-keys"]')).toContainText("Z");
  await search.fill("loupe");
  const loupeRow = dialog.locator('[data-testid="shortcut-row"][data-shortcut-id="tool-loupe"]');
  await expect(loupeRow).toBeVisible();
  await expect(loupeRow.locator('[data-testid="shortcut-keys"]')).toContainText("shift+Z");
});
