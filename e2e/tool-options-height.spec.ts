import { expect, test } from "@playwright/test";
import { loadBlankProject, selectTool } from "./e2e-helpers";

test("tool options bar keeps the same height with and without options @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const bar = page.locator('gnumarus-shell [data-testid="tool-options"]');
  // The shell flags classic (space-taking) scrollbars iff the platform renders them.
  const classicProbe = await page.evaluate(() => {
    const probe = document.createElement("div");
    probe.style.cssText =
      "width:100px;height:100px;overflow:scroll;position:absolute;visibility:hidden;";
    document.body.appendChild(probe);
    const classic = probe.offsetWidth - probe.clientWidth > 0;
    probe.remove();
    return classic;
  });
  const flagged = await page.evaluate(
    () => document.querySelector("gnumarus-shell")?.classList.contains("classic-scrollbars") ?? false,
  );
  expect(flagged).toBe(classicProbe);
  const heightOf = (): Promise<number> => bar.evaluate((el) => (el as HTMLElement).offsetHeight);
  // Filled row (brush options overflow horizontally).
  const filled = await heightOf();
  // Empty rows: the Ctrl-held temporary eyedropper plus an option-less tool.
  await page.keyboard.down("Control");
  await page.waitForTimeout(300);
  const eyedropper = await heightOf();
  await page.keyboard.up("Control");
  await selectTool(page, "Loupe");
  const loupe = await heightOf();
  expect(eyedropper).toBe(filled);
  expect(loupe).toBe(filled);
  // The pinned height never clips the tallest row.
  const clipped = await bar.evaluate((el) => {
    const element = el as HTMLElement;
    return element.scrollHeight > element.clientHeight + 1;
  });
  expect(clipped).toBe(false);
});
