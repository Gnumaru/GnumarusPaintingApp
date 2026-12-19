import { expect, test } from "@playwright/test";
import {
  SIMPLE_STL,
  loadBlankProject,
  paintCenter,
  setBrushColor,
  stubModelPicker,
} from "./e2e-helpers";

interface MenuSweep {
  run: string[];
  tools: string[];
  filters: string[];
  registered: string[];
}

interface PaletteEntry {
  id: string;
  name: string;
}

async function readActionPalette(page: import("@playwright/test").Page): Promise<PaletteEntry[]> {
  await page.keyboard.press("Control+K");
  const dialog = page.locator("gnumarus-shell dialog#actionPaletteDialog");
  await expect(dialog).toBeVisible();
  const entries = await dialog.locator('[data-testid="action-palette-item"]').evaluateAll((items) =>
    items.map((item) => ({
      id: item.getAttribute("data-action-id") ?? "",
      name: (item.textContent ?? "").trim(),
    })),
  );
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  return entries;
}

/**
 * Main-menu audit: every File/Edit/View/Tools/Filters/Help item must route
 * to a registered run action (menu buttons call runAction, tools route
 * through activateToolFromMenu, filters through openFilterDialog — the same
 * functions the per-tool and per-filter actions call). Record-only stubs
 * keep the sweep side-effect free (no dialogs, popups or mode switches).
 */
test("every main-menu item maps to a registered run action @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  // One dab so Undo enables (its button is disabled on a clean project).
  await setBrushColor(page, "#ff0000");
  await paintCenter(page);
  const palette = await readActionPalette(page);
  const paletteIds = new Set(palette.map((entry) => entry.id));
  expect(paletteIds.size).toBe(palette.length);
  expect(paletteIds.size).toBeGreaterThan(100);
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { shell?: Record<string, unknown> } };
    const shell = root.__gnumarus?.shell as unknown as {
      runAction(id: string): boolean;
      openFilterDialog(id: string): Promise<void>;
      activateToolFromMenu(tool: string): void;
    };
    const calls = { run: [] as string[], tools: [] as string[], filters: [] as string[] };
    (window as unknown as { __gnumarusSweep?: unknown }).__gnumarusSweep = calls;
    shell.runAction = (id: string): boolean => {
      calls.run.push(id);
      return true;
    };
    shell.openFilterDialog = (id: string): Promise<void> => {
      calls.filters.push(id);
      return Promise.resolve();
    };
    shell.activateToolFromMenu = (tool: string): void => {
      calls.tools.push(tool);
    };
  });
  const menus = page.locator("gnumarus-shell .menubar > .menu");
  await expect(menus).toHaveCount(6);
  let clickedLeaves = 0;
  for (let m = 0; m < 6; m += 1) {
    const container = menus.nth(m);
    await container.getByRole("button").first().click();
    const dropdown = container.locator(".dropdown");
    await expect(dropdown).toBeVisible();
    // Expand every flyout submenu, then click its items.
    for (const row of await dropdown.locator(".submenu-row").all()) {
      await row.hover();
      const flyout = dropdown.locator(".submenu-flyout");
      await expect(flyout).toBeVisible();
      for (const item of await flyout.locator("button:not([disabled])").all()) {
        clickedLeaves += 1;
        await item.click();
      }
    }
    // Then the direct dropdown buttons (submenu expanders toggle only).
    for (const item of await dropdown.locator(':scope > button:not([disabled])').all()) {
      clickedLeaves += 1;
      await item.click();
    }
    await page.keyboard.press("Escape");
  }
  const sweep = await page.evaluate((): MenuSweep => {
    const calls = (window as unknown as { __gnumarusSweep: MenuSweep }).__gnumarusSweep;
    const root = window as unknown as { __gnumarus?: { shell?: { listActionIds(): string[] } } };
    return { ...calls, registered: root.__gnumarus?.shell?.listActionIds() ?? [] };
  });
  // Redo stays disabled with an empty redo stack, so the sweep cannot click
  // it; its registration is asserted directly instead.
  expect(sweep.registered).toContain("redo");
  expect(paletteIds.has("redo")).toBe(true);
  // Every clicked menu leaf hit exactly one route and maps to a real action.
  expect(sweep.run.length + sweep.tools.length + sweep.filters.length).toBe(clickedLeaves);
  expect(clickedLeaves).toBeGreaterThan(100);
  for (const id of sweep.run) {
    expect(sweep.registered).toContain(id);
    expect(paletteIds.has(id), `action ${id} missing from Run action dialog`).toBe(true);
  }
  // The sweep really visited tools and filters (not just the leaf buttons).
  expect(sweep.tools.length).toBeGreaterThan(0);
  for (const tool of sweep.tools) {
    expect(sweep.registered).toContain(`tool-${tool}`);
    expect(paletteIds.has(`tool-${tool}`), `tool-${tool} missing from Run action dialog`).toBe(true);
  }
  expect(sweep.filters.length).toBeGreaterThan(0);
  for (const filter of sweep.filters) {
    expect(sweep.registered).toContain(`filter-${filter}`);
    expect(paletteIds.has(`filter-${filter}`), `filter-${filter} missing from Run action dialog`).toBe(true);
  }
  expect(sweep.run).toEqual(
    expect.arrayContaining(["new-project", "open-project", "save-project", "undo", "settings", "manual", "export"]),
  );
  expect(await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { shell?: { listActionIds(): string[] } } };
    return root.__gnumarus?.shell?.listActionIds().length ?? -1;
  })).toBe(paletteIds.size);
});

test("every toolbar tool is selectable through its run action @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  // Flycam (and the 3D model transform) refuse empty cells, so stage a
  // model first; every other tool selects unconditionally.
  await stubModelPicker(page, "tri.stl", SIMPLE_STL);
  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("button", { name: "Import 3D Model as layer" }).click();
  await expect(page.locator("gnumarus-shell")).toContainText('3D model "tri" imported');
  const palette = await readActionPalette(page);
  const paletteToolNames = new Set(
    palette.filter((entry) => entry.id.startsWith("tool-")).map((entry) => entry.name),
  );
  // Derive every tool button from the real desktop toolbar DOM (front
  // buttons plus each right-click flyout) and require a same-named action
  // in the Run action dialog.
  const drawers = page.locator("gnumarus-shell .toolbar .tool-drawer");
  expect(await drawers.count()).toBe(9);
  const toolbarToolNames = new Set<string>();
  for (let d = 0; d < await drawers.count(); d += 1) {
    const drawer = drawers.nth(d);
    const front = drawer.locator(":scope > button");
    const frontName = (await front.getAttribute("aria-label")) ?? "";
    expect(frontName, "front button aria-label").not.toBe("");
    toolbarToolNames.add(frontName);
    await front.click({ button: "right" });
    const flyout = drawer.locator(".tool-flyout");
    await expect(flyout).toBeVisible();
    const names = await flyout.locator("button").evaluateAll((buttons) =>
      buttons.map((button) => button.getAttribute("aria-label") ?? ""),
    );
    for (const name of names) {
      expect(name, "flyout tool aria-label").not.toBe("");
      toolbarToolNames.add(name);
    }
    await page.locator("gnumarus-shell .drawer-blocker").click();
    await expect(flyout).toBeHidden();
  }
  expect(toolbarToolNames.size).toBeGreaterThan(0);
  for (const name of toolbarToolNames) {
    expect(paletteToolNames.has(name), `toolbar tool "${name}" missing from Run action dialog`).toBe(true);
  }
  const tools = await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { shell?: { listMenuTools(): string[] } } };
    return root.__gnumarus?.shell?.listMenuTools() ?? [];
  });
  expect(tools.length).toBe(toolbarToolNames.size);
  expect(paletteToolNames.size).toBe(tools.length);
  expect(tools.length).toBeGreaterThan(0);
  for (const tool of tools) {
    const ok = await page.evaluate((id: string) => {
      const root = window as unknown as { __gnumarus?: { shell?: { runAction(id: string): boolean } } };
      return root.__gnumarus?.shell?.runAction(`tool-${id}`) ?? false;
    }, tool);
    expect(ok).toBe(true);
    const active = await page.evaluate(() => {
      const root = window as unknown as { __gnumarus?: { shell?: { tool: string } } };
      return root.__gnumarus?.shell?.tool ?? "";
    });
    expect(active).toBe(tool);
  }
});


test("embedded File menu items all have Run action dialog entries @recent", async ({ page }) => {
  await page.addInitScript(() => {
    const root = window as unknown as {
      showDirectoryPicker?: unknown;
      showOpenFilePicker?: unknown;
      showSaveFilePicker?: unknown;
    };
    delete root.showDirectoryPicker;
    delete root.showOpenFilePicker;
    delete root.showSaveFilePicker;
  });
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const palette = await readActionPalette(page);
  const paletteNames = new Set(palette.map((entry) => entry.name));
  const menus = page.locator("gnumarus-shell .menubar > .menu");
  await menus.nth(0).getByRole("button").first().click();
  const dropdown = menus.nth(0).locator(".dropdown");
  await expect(dropdown).toBeVisible();
  const names = await dropdown.locator(":scope > button").evaluateAll((buttons) =>
    buttons.map((button) => (button.textContent ?? "").trim()),
  );
  expect(names).toEqual(
    expect.arrayContaining([
      "Upload project",
      "Open embedded project",
      "Save embedded project",
      "Save embedded project as",
    ]),
  );
  for (const name of names) {
    expect(paletteNames.has(name), `embedded File item "${name}" missing from Run action dialog`).toBe(true);
  }
});
