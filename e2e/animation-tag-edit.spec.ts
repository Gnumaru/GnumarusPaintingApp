import { expect, test } from "@playwright/test";
import { addAnimation, addFrames, loadBlankProject, namedAnimations } from "./e2e-helpers";

async function openEditDialog(page: import("@playwright/test").Page, name: string) {
  const panel = page.locator('gnumarus-shell [data-testid="animation-tags"]');
  await expect(panel).toBeVisible();
  await panel.locator(`[data-testid="animation-tag"][data-animation="${name}"]`).click({ button: "right" });
  const menu = page.locator('[data-testid="animation-tag-menu"]');
  await expect(menu).toBeVisible();
  await menu.getByRole("button", { name: "Edit animation", exact: true }).click();
  const dialog = page.locator("gnumarus-shell dialog#animationCreateDialog");
  await expect(dialog).toBeVisible();
  return dialog;
}

test("badge menu edits the animation through the shared dialog @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await addFrames(page, 3);
  await addAnimation(page, "walk,forward,1-3");
  const dialog = await openEditDialog(page, "walk");
  await expect(dialog.locator("h3")).toContainText("Edit animation");
  await expect(dialog.locator('[data-testid="animation-create-name"]')).toHaveValue("walk");
  await expect(dialog.locator('[data-testid="animation-create-frames"]')).toHaveValue("1-3");
  await dialog.locator('[data-testid="animation-create-name"]').fill("run");
  await dialog.locator('[data-testid="animation-create-loop"]').uncheck();
  await dialog.locator('[data-testid="animation-create-frames"]').fill("2-4");
  await dialog.locator('[data-testid="animation-create-color"]').fill("#ff0000");
  await dialog.locator('[data-testid="animation-create-ok"]').click();
  await expect(dialog).toBeHidden();
  await expect(page.locator("gnumarus-shell")).toContainText("Animation run updated");
  const panel = page.locator('gnumarus-shell [data-testid="animation-tags"]');
  await expect(panel.locator('[data-testid="animation-tag"]')).toHaveText("run");
  const animations = await namedAnimations(page);
  expect(animations.map((animation) => animation.name)).toEqual(["run"]);
  expect(animations[0]).toMatchObject({
    loop: false,
    frames: [{ frame: 1, duration: null }, { frame: 2, duration: null }, { frame: 3, duration: null }],
  });
});

test("renaming onto an existing animation is rejected @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await addFrames(page, 3);
  await addAnimation(page, "walk,forward,1-2");
  await addAnimation(page, "jump,forward,3-4");
  const dialog = await openEditDialog(page, "walk");
  await dialog.locator('[data-testid="animation-create-name"]').fill("jump");
  await dialog.locator('[data-testid="animation-create-ok"]').click();
  await expect(dialog.locator('[data-testid="animation-create-error"]')).toContainText('An animation named "jump" already exists.');
  await expect(dialog).toBeVisible();
  expect((await namedAnimations(page)).map((animation) => animation.name).sort()).toEqual(["jump", "walk"]);
});
