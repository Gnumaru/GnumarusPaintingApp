import { expect, test } from "@playwright/test";
import {
  addFrames,
  loadBlankProject,
  namedAnimations,
  runPaletteAction,
  selectAnimation,
} from "./e2e-helpers";

async function frameMenu(
  page: import("@playwright/test").Page,
  frame: number,
  item: "Add selected frames to current animation" | "Remove selected frames from current animation",
): Promise<void> {
  // Right-click one of the selected frames so the multi-selection survives.
  await page.locator(`gnumarus-shell [data-testid="animation-matrix"] [data-testid="anim-frame"][data-frame="${frame}"]`).click({ button: "right" });
  await page.getByRole("button", { name: item, exact: true }).click();
}

/** Select exactly the given frames: right-click normalizes to a single selection, then Ctrl+click adds. */
async function selectFrames(page: import("@playwright/test").Page, frames: number[]): Promise<void> {
  const [first, ...rest] = frames;
  if (first === undefined) {
    return;
  }
  const matrix = page.locator('gnumarus-shell [data-testid="animation-matrix"]');
  await matrix.locator(`[data-testid="anim-frame"][data-frame="${first}"]`).click({ button: "right" });
  await page.keyboard.press("Escape");
  for (const frame of rest) {
    await matrix.locator(`[data-testid="anim-frame"][data-frame="${frame}"]`).click({ modifiers: ["Control"] });
  }
}

async function createAnimation(page: import("@playwright/test").Page, name: string, frames: string): Promise<void> {
  await page.locator('gnumarus-shell [data-testid="animation-matrix"] [data-testid="anim-frame"][data-frame="0"]').click({ button: "right" });
  await page.getByRole("button", { name: "New animation" }).click();
  const create = page.locator("gnumarus-shell dialog#animationCreateDialog");
  await create.locator('[data-testid="animation-create-name"]').fill(name);
  await create.locator('[data-testid="animation-create-frames"]').fill(frames);
  await create.getByRole("button", { name: "OK", exact: true }).click();
  await expect(create).toBeHidden();
}

function entry(name: string, frames: Array<{ frame: number; duration?: number | null }>, extra: object = {}): object {
  return {
    name,
    loop: true,
    pingpong: false,
    reverse: false,
    frames: frames.map((item) => ({ frame: item.frame, duration: item.duration ?? null })),
    ...extra,
  };
}

test("add selected frames to a linear animation @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await addFrames(page, 4);
  await createAnimation(page, "walk", "1,2,3");
  await selectAnimation(page, "walk");
  // Select frames 4 and 5 (0-based 3 and 4) and add them through the menu.
  await selectFrames(page, [3, 4]);
  await frameMenu(page, 4, "Add selected frames to current animation");
  await expect(page.locator("gnumarus-shell")).toContainText('Frames 4-5 added to animation "walk" successfully');
  expect(await namedAnimations(page)).toEqual([
    entry("walk", [{ frame: 0 }, { frame: 1 }, { frame: 2 }, { frame: 3 }, { frame: 4 }]),
  ]);
  // Repeats are ignored with a dedicated toast (fresh frame 6 = index 5).
  await addFrames(page, 2);
  await selectFrames(page, [4, 5]);
  await frameMenu(page, 5, "Add selected frames to current animation");
  await expect(page.locator("gnumarus-shell")).toContainText("Repeated frames in the selection were ignored");
  expect((await namedAnimations(page))[0]?.frames).toHaveLength(6);
  // All repeats: nothing added, dedicated message.
  await selectFrames(page, [0, 2]);
  await frameMenu(page, 2, "Add selected frames to current animation");
  await expect(page.locator("gnumarus-shell")).toContainText('Frames 1, 3 are already in animation "walk"');
  expect((await namedAnimations(page))[0]?.frames).toHaveLength(6);
});

test("add selected frames refuses non-linear animations @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await addFrames(page, 4);
  await createAnimation(page, "zig", "1,3,2");
  await selectAnimation(page, "zig");
  const matrix = page.locator('gnumarus-shell [data-testid="animation-matrix"]');
  await matrix.locator('[data-testid="anim-frame"][data-frame="3"]').click();
  await frameMenu(page, 3, "Add selected frames to current animation");
  await expect(page.locator("gnumarus-shell")).toContainText('Animation "zig" is not linear');
  expect((await namedAnimations(page))[0]?.frames).toEqual([{ frame: 0, duration: null }, { frame: 2, duration: null }, { frame: 1, duration: null }]);
});

test("remove selected frames from the current animation @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await addFrames(page, 4);
  await createAnimation(page, "walk", "1-5");
  await selectAnimation(page, "walk");
  await selectFrames(page, [1, 3]);
  await frameMenu(page, 3, "Remove selected frames from current animation");
  await expect(page.locator("gnumarus-shell")).toContainText('Frames 2, 4 removed from animation "walk"');
  expect((await namedAnimations(page))[0]?.frames).toEqual([
    { frame: 0, duration: null },
    { frame: 2, duration: null },
    { frame: 4, duration: null },
  ]);
  // Without a selected animation the same item reports an error.
  await page.locator('gnumarus-shell [data-testid="animation-select"]').selectOption("");
  await frameMenu(page, 3, "Remove selected frames from current animation");
  await expect(page.locator("gnumarus-shell")).toContainText("Select an animation first");
  expect((await namedAnimations(page))[0]?.frames).toEqual([
    { frame: 0, duration: null },
    { frame: 2, duration: null },
    { frame: 4, duration: null },
  ]);
  // Missing frames are reported and ignored.
  await selectAnimation(page, "walk");
  await selectFrames(page, [2, 3]);
  await frameMenu(page, 3, "Remove selected frames from current animation");
  await expect(page.locator("gnumarus-shell")).toContainText("no longer part of the animation");
  expect((await namedAnimations(page))[0]?.frames).toEqual([
    { frame: 0, duration: null },
    { frame: 4, duration: null },
  ]);
});

test("frame membership also runs from the action palette @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await addFrames(page, 2);
  await createAnimation(page, "walk", "1,2");
  await selectAnimation(page, "walk");
  await selectFrames(page, [2]);
  await runPaletteAction(page, "Add selected frames to current animation");
  await expect(page.locator("gnumarus-shell")).toContainText('Frames 3 added to animation "walk" successfully');
  expect((await namedAnimations(page))[0]?.frames).toEqual([
    { frame: 0, duration: null },
    { frame: 1, duration: null },
    { frame: 2, duration: null },
  ]);
});
