import { expect, test } from "@playwright/test";
import { EN_STRINGS } from "../src/i18n/GnumarusI18n";
import { cellTextId, loadBlankProject, paintCenter, setBrushColor } from "./e2e-helpers";

const FILE_EXTENSIONS = new Set([
  "gpa", "json", "jxl", "webp", "png", "jpg", "jpeg", "avif",
  "svg", "svgz", "zip", "html", "htm", "stl", "obj", "glb",
  "fbx", "dae", "3mf", "amf", "blend", "gpp", "kra", "krz",
  "psd", "xcf", "ase", "aseprite", "css", "js", "md", "rst",
  "txt", "mp4", "webm", "mkv", "gif", "apng", "ico", "zip",
]);

/**
 * Collect every user-visible string in the app shell: leaf text plus
 * title/aria-label/placeholder attributes, descending into shadow roots.
 * Anything the i18n fallback emits is a full catalog key, so any match
 * means a missing translation.
 */
async function collectVisibleStrings(page: import("@playwright/test").Page): Promise<string[]> {
  return page.evaluate(() => {
    const out: string[] = [];
    const visit = (node: Element | ShadowRoot): void => {
      const elements: Element[] =
        node instanceof ShadowRoot ? [...node.children] : [...node.children];
      for (const el of elements) {
        if (el.shadowRoot !== null) {
          visit(el.shadowRoot);
        }
        for (const name of ["title", "aria-label", "placeholder", "alt"]) {
          const value = el.getAttribute(name);
          if (value !== null && value.trim() !== "") {
            out.push(value);
          }
        }
        if (el.children.length === 0) {
          const text = (el.textContent ?? "").trim().replace(/\s+/g, " ");
          if (text !== "") {
            out.push(text);
          }
        } else {
          visit(el);
        }
      }
    };
    const shell = document.querySelector("gnumarus-shell");
    if (shell !== null) {
      if (shell.shadowRoot !== null) {
        visit(shell.shadowRoot);
      } else {
        visit(shell);
      }
    }
    return out;
  });
}

function findRawKeys(strings: string[], namespaces: Set<string>): string[] {
  const hits: string[] = [];
  for (const raw of strings) {
    const scrubbed = raw.replace(/https?:\/\/\S+/g, " ");
    for (const match of scrubbed.matchAll(/\b([a-z][a-z0-9-]*)\.([A-Za-z0-9_][A-Za-z0-9_.-]*)\b/g)) {
      const [full, namespace] = match as unknown as [string, string];
      if (!namespaces.has(namespace)) {
        continue;
      }
      const ext = full.split(".").pop() ?? "";
      if (FILE_EXTENSIONS.has(ext.toLowerCase())) {
        continue;
      }
      hits.push(`${full}  (in ${JSON.stringify(raw.slice(0, 80))})`);
    }
  }
  return [...new Set(hits)].sort();
}

test("rendered desktop UI leaks no untranslated catalog keys @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const namespaces = new Set(Object.keys(EN_STRINGS).map((key) => key.split(".")[0] ?? ""));
  const seen: string[] = [];
  // Toolbar is always visible; menus open one at a time with every
  // flyout expanded so drawer, filter and theme labels all render.
  seen.push(...(await collectVisibleStrings(page)));
  const menus = page.locator("gnumarus-shell .menubar > .menu");
  await expect(menus).toHaveCount(6);
  for (let m = 0; m < 6; m += 1) {
    const container = menus.nth(m);
    await container.getByRole("button").first().click();
    const dropdown = container.locator(".dropdown");
    await expect(dropdown).toBeVisible();
    for (const row of await dropdown.locator(".submenu-row").all()) {
      await row.hover();
      seen.push(...(await collectVisibleStrings(page)));
    }
    seen.push(...(await collectVisibleStrings(page)));
    await page.keyboard.press("Escape");
  }
  // Settings dialog rows (labels, options, reset arrows).
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByRole("button", { name: "Settings" }).click();
  const settings = page.locator("gnumarus-shell dialog#settingsDialog");
  await expect(settings).toBeVisible();
  seen.push(...(await collectVisibleStrings(page)));
  await page.keyboard.press("Escape");
  expect(findRawKeys(seen, namespaces)).toEqual([]);
});

test("portuguese locale localizes the project name and default text @recent", async ({ page }) => {
  await page.addInitScript(() => {
    window.localStorage.setItem("gnumarus.settings.locale.v1", JSON.stringify({ locale: "pt-BR" }));
  });
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await expect(page.locator("gnumarus-shell .statusbar")).toContainText("Sem título");
  await expect(page.getByRole("button", { name: "Arquivo", exact: true })).toBeVisible();
  await loadBlankProject(page, 64);
  await setBrushColor(page, "#ff0000");
  await paintCenter(page);
  const matrix = page.locator('gnumarus-shell [data-testid="animation-matrix"]');
  await matrix.getByRole("button", { name: "Adicionar quadro", exact: true }).click();
  const cell = matrix.locator('[data-testid="anim-cell"][data-matrix-frame="1"]');
  await cell.click({ button: "right" });
  await page.getByRole("button", { name: "Selecionar conteúdo" }).click();
  await page.locator('gnumarus-shell [data-testid="content-picker-new-text"]').click();
  await expect(page.locator('gnumarus-shell [data-testid="text-editor-dialog"]')).toBeVisible();
  await page.locator('gnumarus-shell [data-testid="text-cancel"]').click();
  const textId = await cellTextId(page, "layer0", 1);
  expect(typeof textId).toBe("string");
  const html = await page.evaluate((id: string | null) => {
    const root = window as unknown as {
      __gnumarus?: { engine?: { getTextDocument(id: string): { html: string } | null } };
    };
    return root.__gnumarus?.engine?.getTextDocument(id ?? "")?.html ?? null;
  }, textId);
  expect(html).toContain("Texto");
  expect(html).not.toContain(">Text<");
  // Blocked run actions explain themselves in the active locale too
  // (requirement labels used to be hardcoded English).
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { shell?: { runAction(id: string): boolean } } };
    root.__gnumarus?.shell?.runAction("cut");
  });
  await expect(page.locator("gnumarus-shell")).toContainText("Não é possível");
  await expect(page.locator("gnumarus-shell")).toContainText("seleção flutuante ativa");
});
