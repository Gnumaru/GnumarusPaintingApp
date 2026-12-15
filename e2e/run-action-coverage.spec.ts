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
        await item.click();
      }
    }
    // Then the direct dropdown buttons (submenu expanders toggle only).
    for (const item of await dropdown.locator(':scope > button:not([disabled])').all()) {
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
  for (const id of sweep.run) {
    expect(sweep.registered).toContain(id);
  }
  // The sweep really visited tools and filters (not just the leaf buttons).
  expect(sweep.tools.length).toBeGreaterThan(0);
  for (const tool of sweep.tools) {
    expect(sweep.registered).toContain(`tool-${tool}`);
  }
  expect(sweep.filters.length).toBeGreaterThan(0);
  for (const filter of sweep.filters) {
    expect(sweep.registered).toContain(`filter-${filter}`);
  }
  expect(sweep.run).toEqual(
    expect.arrayContaining(["new-project", "open-project", "save-project", "undo", "settings", "manual", "export"]),
  );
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
  const tools = await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { shell?: { listMenuTools(): string[] } } };
    return root.__gnumarus?.shell?.listMenuTools() ?? [];
  });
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
