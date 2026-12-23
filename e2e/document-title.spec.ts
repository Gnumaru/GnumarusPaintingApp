import { expect, test, type Page } from "@playwright/test";
import { loadBlankProject, saveEmbeddedAs, stubProjectDirectory } from "./e2e-helpers";

const BASE_TITLE = "Gnumaru's Painting and Animation App";

async function newProjectFromMenu(page: Page): Promise<void> {
  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("button", { name: "New Project", exact: true }).click();
  const dialog = page.locator("gnumarus-shell dialog#newDialog");
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Create", exact: true }).click();
  await expect(dialog).toBeHidden();
}

test("saving and Save As prefix the tab title with the folder name and New Project restores it @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  expect(await page.title()).toBe(BASE_TITLE);

  await loadBlankProject(page, 64);
  const firstDir = await stubProjectDirectory(page, "MyAwesomeDrawing");
  await page.keyboard.press("Control+s");
  await expect(page.locator("gnumarus-shell")).toContainText("Saved to MyAwesomeDrawing");
  expect(await page.title()).toBe(`MyAwesomeDrawing - ${BASE_TITLE}`);
  expect(await firstDir.writtenProject()).not.toBeNull();

  // Save As into a different folder replaces the prefix with the new folder
  // basename (never the full path).
  const secondDir = await stubProjectDirectory(page, "SecondDrawing");
  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("button", { name: "Save project as", exact: true }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Saved to SecondDrawing");
  expect(await secondDir.writtenProject()).not.toBeNull();
  expect(await page.title()).toBe(`SecondDrawing - ${BASE_TITLE}`);

  // A fresh project has no folder: the tab goes back to the bare app title.
  await newProjectFromMenu(page);
  expect(await page.title()).toBe(BASE_TITLE);
});

test("opening a project folder prefixes the tab title with its folder name @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const dir = await stubProjectDirectory(page, "MyAwesomeDrawing");
  await page.keyboard.press("Control+s");
  await expect(page.locator("gnumarus-shell")).toContainText("Saved to MyAwesomeDrawing");
  expect(await page.title()).toBe(`MyAwesomeDrawing - ${BASE_TITLE}`);
  expect(await dir.writtenProject()).not.toBeNull();

  await newProjectFromMenu(page);
  expect(await page.title()).toBe(BASE_TITLE);

  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("button", { name: "Open Project", exact: true }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Opened MyAwesomeDrawing");
  expect(await page.title()).toBe(`MyAwesomeDrawing - ${BASE_TITLE}`);
});

test("saving an embedded project prefixes the tab title with its project name @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  expect(await page.title()).toBe(BASE_TITLE);
  await loadBlankProject(page, 64);
  await saveEmbeddedAs(page, "EmbeddedDrawing");
  await expect(page.locator("gnumarus-shell")).toContainText("Saved to EmbeddedDrawing");
  expect(await page.title()).toBe(`EmbeddedDrawing - ${BASE_TITLE}`);
  await newProjectFromMenu(page);
  expect(await page.title()).toBe(BASE_TITLE);
});
