import { expect, test } from "@playwright/test";
import {
  AR_STRINGS,
  DE_STRINGS,
  EN_STRINGS,
  ES_STRINGS,
  FR_STRINGS,
  HI_STRINGS,
  IT_STRINGS,
  JA_STRINGS,
  KO_STRINGS,
  PT_BR_STRINGS,
  RU_STRINGS,
  UK_STRINGS,
  ZH_HANS_STRINGS,
} from "../src/i18n/GnumarusI18n";
import {
  cellTextId,
  layerScreenTarget,
  loadBlankProject,
  paintCenter,
  paintLayerRect,
  setBrushColor,
} from "./e2e-helpers";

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

interface LocaleCoverageSpec {
  name: string;
  value: "zh-Hans" | "ja" | "ko" | "ar" | "hi";
  optionText: string;
  browserLocale: string;
  htmlLang: string;
  strings: Record<string, string>;
  actionBlockedText: string;
  brushLabel: string;
}

function registerLocaleCoverageTests(spec: LocaleCoverageSpec): void {
  test.describe(`${spec.name} browser locale`, () => {
    test.use({ locale: spec.browserLocale });

    test(`system language follows a ${spec.name} browser locale @recent`, async ({ page }) => {
      await page.goto("/");
      await page.waitForSelector("gnumarus-shell canvas");
      await expect(page.locator("html")).toHaveAttribute("lang", spec.htmlLang);
      await expect(page.getByRole("button", { name: spec.strings["menu.file"], exact: true })).toBeVisible();
      await expect(page.getByRole("button", { name: spec.strings["menu.edit"], exact: true })).toBeVisible();
      await expect(page.locator("gnumarus-shell .statusbar")).toContainText(spec.strings["project.untitled"]);
    });
  });

  test(`${spec.name} locale translates the interface, persists and leaks no untranslated keys @recent`, async ({ page }) => {
    await page.goto("/");
    await page.waitForSelector("gnumarus-shell canvas");
    await loadBlankProject(page, 64);
    await page.getByRole("button", { name: "Edit", exact: true }).click();
    await page.getByRole("button", { name: "Settings", exact: true }).click();
    const settings = page.locator("gnumarus-shell dialog#settingsDialog");
    await expect(settings).toBeVisible();
    const localeSelect = settings.locator("select#localeSelect");
    await expect(localeSelect.locator(`option[value="${spec.value}"]`)).toHaveText(spec.optionText);
    await localeSelect.selectOption(spec.value);
    const languageStatus = spec.strings["status.language"].replace("{value}", spec.optionText);
    await expect(page.locator("gnumarus-shell .statusbar")).toContainText(languageStatus);
    const persisted = await page.evaluate(() => window.localStorage.getItem("gnumarus.settings.locale.v1"));
    expect(persisted).toContain(`"locale": "${spec.value}"`);
    await expect(page.locator("html")).toHaveAttribute("lang", spec.htmlLang);
    await expect(settings).toContainText(spec.strings["locale.language"]);
    await expect(settings.locator("input#rotationStep")).toHaveAttribute(
      "title",
      spec.strings["setting.rotationStepHint"],
    );
    await expect(settings.locator("gnumarus-color-picker#outOfCanvasColor button.swatch")).toHaveAttribute(
      "title",
      spec.strings["setting.outOfCanvasColorHint"],
    );
    await settings.getByRole("button", { name: spec.strings["btn.close"], exact: true }).click();
    await expect(settings).toBeHidden();
    await expect(page.locator('gnumarus-shell select#brushPreset option[value="Pixel Hard"]')).toHaveText(
      spec.brushLabel,
    );
    await expect(page.getByRole("button", { name: spec.strings["menu.file"], exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: spec.strings["menu.edit"], exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: spec.strings["menu.help"], exact: true })).toBeVisible();
    await page.getByRole("button", { name: spec.strings["menu.file"], exact: true }).click();
    await page.getByRole("button", { name: spec.strings["menu.newProject"], exact: true }).click();
    const newDialog = page.locator("gnumarus-shell dialog#newDialog");
    await expect(newDialog).toBeVisible();
    await expect(newDialog).toContainText(spec.strings["dialog.new"]);
    const presetOptions = await newDialog.locator("select#newPreset option").evaluateAll((nodes) =>
      nodes.map((node) => ({
        value: (node as HTMLOptionElement).value,
        text: (node.textContent ?? "").trim(),
      })),
    );
    expect(presetOptions).toContainEqual({
      value: "digital painting lossless",
      text: spec.strings["newPreset.digitalPaintingLossless"],
    });
    await newDialog.getByRole("button", { name: spec.strings["btn.cancel"], exact: true }).click();
    await expect(newDialog).toBeHidden();
    await page.evaluate(() => {
      const root = window as unknown as { __gnumarus?: { shell?: { runAction(id: string): boolean } } };
      root.__gnumarus?.shell?.runAction("cut");
    });
    await expect(page.locator("gnumarus-shell")).toContainText(spec.actionBlockedText);
    await expect(page.locator("gnumarus-shell")).toContainText(spec.strings["requirement.floatingSelection"]);
    const namespaces = new Set(Object.keys(EN_STRINGS).map((key) => key.split(".")[0] ?? ""));
    const seen: string[] = [];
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
    await page.getByRole("button", { name: spec.strings["menu.edit"], exact: true }).click();
    await page.getByRole("button", { name: spec.strings["menu.settings"], exact: true }).click();
    const settingsAgain = page.locator("gnumarus-shell dialog#settingsDialog");
    await expect(settingsAgain).toBeVisible();
    seen.push(...(await collectVisibleStrings(page)));
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: spec.strings["menu.edit"], exact: true }).click();
    await page.getByRole("button", { name: spec.strings["menu.editShortcuts"], exact: true }).click();
    const shortcuts = page.locator("gnumarus-shell dialog#shortcutsDialog");
    await expect(shortcuts).toBeVisible();
    const newRow = shortcuts.locator('[data-testid="shortcut-row"][data-shortcut-id="file-new"]');
    await expect(newRow).toContainText(spec.strings["menu.newProject"]);
    seen.push(...(await collectVisibleStrings(page)));
    await page.keyboard.press("Escape");
    expect(findRawKeys(seen, namespaces)).toEqual([]);
  });
}

registerLocaleCoverageTests({
  name: "Simplified Chinese",
  value: "zh-Hans",
  optionText: "简体中文",
  browserLocale: "zh-CN",
  htmlLang: "zh-Hans",
  strings: ZH_HANS_STRINGS,
  actionBlockedText: "无法执行",
  brushLabel: "硬像素",
});

registerLocaleCoverageTests({
  name: "Japanese",
  value: "ja",
  optionText: "日本語",
  browserLocale: "ja-JP",
  htmlLang: "ja",
  strings: JA_STRINGS,
  actionBlockedText: "を実行できません",
  brushLabel: "ハードピクセル",
});

registerLocaleCoverageTests({
  name: "Korean",
  value: "ko",
  optionText: "한국어",
  browserLocale: "ko-KR",
  htmlLang: "ko",
  strings: KO_STRINGS,
  actionBlockedText: "실행할 수 없습니다",
  brushLabel: "하드 픽셀",
});

registerLocaleCoverageTests({
  name: "Arabic",
  value: "ar",
  optionText: "العربية",
  browserLocale: "ar-SA",
  htmlLang: "ar",
  strings: AR_STRINGS,
  actionBlockedText: "لا يمكن تنفيذ",
  brushLabel: "بكسل صلب",
});

registerLocaleCoverageTests({
  name: "Hindi",
  value: "hi",
  optionText: "हिन्दी",
  browserLocale: "hi-IN",
  htmlLang: "hi",
  strings: HI_STRINGS,
  actionBlockedText: "निष्पादित नहीं किया जा सकता",
  brushLabel: "हार्ड पिक्सेल",
});

test("arabic locale keeps the layout strictly LTR and renders text with plaintext bidi @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  const dialog = page.locator("gnumarus-shell dialog#settingsDialog");
  await expect(dialog).toBeVisible();
  await dialog.locator("select#localeSelect").selectOption("ar");
  await expect(page.locator("html")).toHaveAttribute("lang", "ar");
  const layout = await page.evaluate(() => {
    const host = document.querySelector("gnumarus-shell") as HTMLElement | null;
    const root = host?.shadowRoot ?? null;
    if (host === null || root === null) {
      throw new Error("shell shadow root is missing");
    }
    const editor = root.querySelector('[data-testid="editor-options"]') as HTMLElement | null;
    const select = editor?.querySelector("select#editorLocaleSelect") as HTMLSelectElement | null;
    const firstTextLeft = (el: Element | null): number | null => {
      if (el === null) {
        return null;
      }
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      let node = walker.nextNode();
      while (node !== null) {
        if ((node.textContent ?? "").trim() !== "") {
          const range = document.createRange();
          range.selectNodeContents(node);
          const rect = range.getBoundingClientRect();
          if (rect.width > 0) {
            return rect.left;
          }
        }
        node = walker.nextNode();
      }
      return null;
    };
    const label = select?.closest("label") ?? null;
    const editorTextLeft = firstTextLeft(label);
    const dialogEl = root.getElementById("settingsDialog") as HTMLElement | null;
    const rotation = dialogEl?.querySelector("input#rotationStep") as HTMLInputElement | null;
    const rotationLabel = rotation?.closest("label") ?? null;
    const rotationTextLeft = firstTextLeft(rotationLabel);
    const picker = root.querySelector("gnumarus-color-picker#outOfCanvasColor") as HTMLElement | null;
    const swatch = picker?.shadowRoot?.querySelector("button.swatch") as HTMLElement | null;
    return {
      docDir: document.documentElement.dir,
      htmlDirection: getComputedStyle(document.documentElement).direction,
      shellDirection: getComputedStyle(host).direction,
      editorDirection: editor === null ? "" : getComputedStyle(editor).direction,
      selectDirection: select === null ? "" : getComputedStyle(select).direction,
      selectBidi: select === null ? "" : getComputedStyle(select).unicodeBidi,
      rotationBidi: rotation === null ? "" : getComputedStyle(rotation).unicodeBidi,
      editorTextLeft,
      selectLeft: select?.getBoundingClientRect().left ?? null,
      rotationTextLeft,
      rotationLeft: rotation?.getBoundingClientRect().left ?? null,
      pickerDirection: picker === null ? "" : getComputedStyle(picker).direction,
      swatchBidi: swatch === null ? "" : getComputedStyle(swatch).unicodeBidi,
      selectText: select?.options[select.selectedIndex]?.textContent ?? "",
      ariaLabel: editor?.getAttribute("aria-label") ?? "",
    };
  });
  expect(layout.docDir).toBe("ltr");
  expect(layout.htmlDirection).toBe("ltr");
  expect(layout.shellDirection).toBe("ltr");
  expect(layout.editorDirection).toBe("ltr");
  expect(layout.selectDirection).toBe("ltr");
  expect(layout.selectBidi).toBe("plaintext");
  expect(layout.rotationBidi).toBe("plaintext");
  expect(layout.editorTextLeft).not.toBeNull();
  expect(layout.selectLeft).not.toBeNull();
  expect(layout.editorTextLeft ?? 0).toBeLessThan(layout.selectLeft ?? 0);
  expect(layout.rotationTextLeft).not.toBeNull();
  expect(layout.rotationLeft).not.toBeNull();
  expect(layout.rotationTextLeft ?? 0).toBeLessThan(layout.rotationLeft ?? 0);
  expect(layout.pickerDirection).toBe("ltr");
  expect(layout.swatchBidi).toBe("plaintext");
  expect(layout.selectText).toBe("العربية");
  expect(layout.ariaLabel).toBe(AR_STRINGS["opt.editorAria"]);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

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


test("global editor bar language dropdown is first and mirrors the Settings dropdown @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  const bar = page.locator('gnumarus-shell [data-testid="editor-options"]');
  const select = bar.locator("select#editorLocaleSelect");
  await expect(select).toBeVisible();
  await expect(bar.locator(":scope > *").first().locator("select#editorLocaleSelect")).toBeVisible();
  await expect(select).toHaveValue("system");
  await expect(select).toHaveAttribute("title", EN_STRINGS["setting.localeHint"]);
  const barOptions = await select.locator("option").evaluateAll((nodes) =>
    nodes.map((node) => ({
      value: (node as HTMLOptionElement).value,
      text: (node.textContent ?? "").trim(),
    })),
  );
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  const settings = page.locator("gnumarus-shell dialog#settingsDialog");
  await expect(settings).toBeVisible();
  const settingsOptions = await settings.locator("select#localeSelect option").evaluateAll((nodes) =>
    nodes.map((node) => ({
      value: (node as HTMLOptionElement).value,
      text: (node.textContent ?? "").trim(),
    })),
  );
  expect(settingsOptions).toEqual(barOptions);
  await settings.getByRole("button", { name: "Close", exact: true }).click();
  await expect(settings).toBeHidden();

  // Changing the language from the global bar updates the whole app,
  // persists the setting and leaves the bar select in sync.
  await select.selectOption("pt-BR");
  const languageStatus = PT_BR_STRINGS["status.language"].replace("{value}", PT_BR_STRINGS["locale.portuguese"]);
  await expect(page.locator("gnumarus-shell .statusbar")).toContainText(languageStatus);
  const persisted = await page.evaluate(() => window.localStorage.getItem("gnumarus.settings.locale.v1"));
  expect(persisted).toContain('"locale": "pt-BR"');
  await expect(page.locator("html")).toHaveAttribute("lang", "pt-BR");
  await expect(select).toHaveValue("pt-BR");
  await expect(page.getByRole("button", { name: PT_BR_STRINGS["menu.file"], exact: true })).toBeVisible();

  // The Settings dropdown reflects the bar selection; resetting from
  // Settings updates the bar dropdown back to System.
  await page.getByRole("button", { name: PT_BR_STRINGS["menu.edit"], exact: true }).click();
  await page.getByRole("button", { name: PT_BR_STRINGS["menu.settings"], exact: true }).click();
  const settingsAgain = page.locator("gnumarus-shell dialog#settingsDialog");
  await expect(settingsAgain).toBeVisible();
  await expect(settingsAgain.locator("select#localeSelect")).toHaveValue("pt-BR");
  await settingsAgain.getByRole("button", { name: PT_BR_STRINGS["a11y.resetLanguage"], exact: true }).click();
  await expect(select).toHaveValue("system");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await page.keyboard.press("Escape");
  await expect(settingsAgain).toBeHidden();
});

test.describe("russian browser locale", () => {
  test.use({ locale: "ru-RU" });

  test("system language follows a Russian browser locale @recent", async ({ page }) => {
    await page.goto("/");
    await page.waitForSelector("gnumarus-shell canvas");
    await expect(page.locator("html")).toHaveAttribute("lang", "ru");
    await expect(page.getByRole("button", { name: RU_STRINGS["menu.file"], exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: RU_STRINGS["menu.edit"], exact: true })).toBeVisible();
    await expect(page.locator("gnumarus-shell .statusbar")).toContainText(RU_STRINGS["project.untitled"]);
  });
});

test("russian locale translates the interface, persists and leaks no untranslated keys @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  const settings = page.locator("gnumarus-shell dialog#settingsDialog");
  await expect(settings).toBeVisible();
  const localeSelect = settings.locator("select#localeSelect");
  await expect(localeSelect.locator('option[value="ru"]')).toHaveText("Русский");
  await localeSelect.selectOption("ru");
  const languageStatus = RU_STRINGS["status.language"].replace("{value}", RU_STRINGS["locale.russian"]);
  await expect(page.locator("gnumarus-shell .statusbar")).toContainText(languageStatus);
  const persisted = await page.evaluate(() => window.localStorage.getItem("gnumarus.settings.locale.v1"));
  expect(persisted).toContain('"locale": "ru"');
  await expect(page.locator("html")).toHaveAttribute("lang", "ru");
  await expect(settings).toContainText(RU_STRINGS["locale.language"]);
  await expect(settings.locator("input#rotationStep")).toHaveAttribute(
    "title",
    RU_STRINGS["setting.rotationStepHint"],
  );
  await expect(settings.locator("gnumarus-color-picker#outOfCanvasColor button.swatch")).toHaveAttribute(
    "title",
    RU_STRINGS["setting.outOfCanvasColorHint"],
  );
  // Russian built-in brush preset labels replace the English display names
  // while option values stay stable.
  await settings.getByRole("button", { name: RU_STRINGS["btn.close"], exact: true }).click();
  await expect(settings).toBeHidden();
  await expect(page.locator('gnumarus-shell select#brushPreset option[value="Pixel Hard"]')).toHaveText(
    "Твёрдый пиксель",
  );
  await expect(page.getByRole("button", { name: RU_STRINGS["menu.file"], exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: RU_STRINGS["menu.edit"], exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: RU_STRINGS["menu.help"], exact: true })).toBeVisible();
  // Menu labels, dialogs and empty state are localized.
  await page.getByRole("button", { name: RU_STRINGS["menu.file"], exact: true }).click();
  await page.getByRole("button", { name: RU_STRINGS["menu.newProject"], exact: true }).click();
  const newDialog = page.locator("gnumarus-shell dialog#newDialog");
  await expect(newDialog).toBeVisible();
  await expect(newDialog).toContainText(RU_STRINGS["dialog.new"]);
  const presetOptions = await newDialog.locator("select#newPreset option").evaluateAll((nodes) =>
    nodes.map((node) => ({
      value: (node as HTMLOptionElement).value,
      text: (node.textContent ?? "").trim(),
    })),
  );
  expect(presetOptions).toContainEqual({
    value: "digital painting lossless",
    text: RU_STRINGS["newPreset.digitalPaintingLossless"],
  });
  await newDialog.getByRole("button", { name: RU_STRINGS["btn.cancel"], exact: true }).click();
  await expect(newDialog).toBeHidden();
  // Blocked actions explain themselves in Russian too.
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { shell?: { runAction(id: string): boolean } } };
    root.__gnumarus?.shell?.runAction("cut");
  });
  await expect(page.locator("gnumarus-shell")).toContainText("Не удалось выполнить");
  await expect(page.locator("gnumarus-shell")).toContainText(RU_STRINGS["requirement.floatingSelection"]);
  // No rendered surface leaks a raw catalog key.
  const namespaces = new Set(Object.keys(EN_STRINGS).map((key) => key.split(".")[0] ?? ""));
  const seen: string[] = [];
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
  await page.getByRole("button", { name: RU_STRINGS["menu.edit"], exact: true }).click();
  await page.getByRole("button", { name: RU_STRINGS["menu.settings"], exact: true }).click();
  const settingsAgain = page.locator("gnumarus-shell dialog#settingsDialog");
  await expect(settingsAgain).toBeVisible();
  seen.push(...(await collectVisibleStrings(page)));
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: RU_STRINGS["menu.edit"], exact: true }).click();
  await page.getByRole("button", { name: RU_STRINGS["action.editShortcuts"], exact: true }).click();
  const shortcuts = page.locator("gnumarus-shell dialog#shortcutsDialog");
  await expect(shortcuts).toBeVisible();
  const newRow = shortcuts.locator('[data-testid="shortcut-row"][data-shortcut-id="file-new"]');
  await expect(newRow).toContainText(RU_STRINGS["menu.newProject"]);
  seen.push(...(await collectVisibleStrings(page)));
  await page.keyboard.press("Escape");
  expect(findRawKeys(seen, namespaces)).toEqual([]);
});

test.describe("ukrainian browser locale", () => {
  test.use({ locale: "uk-UA" });

  test("system language follows a Ukrainian browser locale @recent", async ({ page }) => {
    await page.goto("/");
    await page.waitForSelector("gnumarus-shell canvas");
    await expect(page.locator("html")).toHaveAttribute("lang", "uk");
    await expect(page.getByRole("button", { name: UK_STRINGS["menu.file"], exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: UK_STRINGS["menu.edit"], exact: true })).toBeVisible();
    await expect(page.locator("gnumarus-shell .statusbar")).toContainText(UK_STRINGS["project.untitled"]);
  });
});

test("ukrainian locale translates the interface, persists and leaks no untranslated keys @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  const settings = page.locator("gnumarus-shell dialog#settingsDialog");
  await expect(settings).toBeVisible();
  const localeSelect = settings.locator("select#localeSelect");
  await expect(localeSelect.locator('option[value="uk"]')).toHaveText("Українська");
  await localeSelect.selectOption("uk");
  const languageStatus = UK_STRINGS["status.language"].replace("{value}", UK_STRINGS["locale.ukrainian"]);
  await expect(page.locator("gnumarus-shell .statusbar")).toContainText(languageStatus);
  const persisted = await page.evaluate(() => window.localStorage.getItem("gnumarus.settings.locale.v1"));
  expect(persisted).toContain('"locale": "uk"');
  await expect(page.locator("html")).toHaveAttribute("lang", "uk");
  await expect(settings).toContainText(UK_STRINGS["locale.language"]);
  await expect(settings.locator("input#rotationStep")).toHaveAttribute(
    "title",
    UK_STRINGS["setting.rotationStepHint"],
  );
  await expect(settings.locator("gnumarus-color-picker#outOfCanvasColor button.swatch")).toHaveAttribute(
    "title",
    UK_STRINGS["setting.outOfCanvasColorHint"],
  );
  // Ukrainian built-in brush preset labels replace the English display names
  // while option values stay stable.
  await settings.getByRole("button", { name: UK_STRINGS["btn.close"], exact: true }).click();
  await expect(settings).toBeHidden();
  await expect(page.locator('gnumarus-shell select#brushPreset option[value="Pixel Hard"]')).toHaveText(
    "Твердий піксель",
  );
  await expect(page.getByRole("button", { name: UK_STRINGS["menu.file"], exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: UK_STRINGS["menu.edit"], exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: UK_STRINGS["menu.help"], exact: true })).toBeVisible();
  // Menu labels, dialogs and empty state are localized.
  await page.getByRole("button", { name: UK_STRINGS["menu.file"], exact: true }).click();
  await page.getByRole("button", { name: UK_STRINGS["menu.newProject"], exact: true }).click();
  const newDialog = page.locator("gnumarus-shell dialog#newDialog");
  await expect(newDialog).toBeVisible();
  await expect(newDialog).toContainText(UK_STRINGS["dialog.new"]);
  const presetOptions = await newDialog.locator("select#newPreset option").evaluateAll((nodes) =>
    nodes.map((node) => ({
      value: (node as HTMLOptionElement).value,
      text: (node.textContent ?? "").trim(),
    })),
  );
  expect(presetOptions).toContainEqual({
    value: "digital painting lossless",
    text: UK_STRINGS["newPreset.digitalPaintingLossless"],
  });
  await newDialog.getByRole("button", { name: UK_STRINGS["btn.cancel"], exact: true }).click();
  await expect(newDialog).toBeHidden();
  // Blocked actions explain themselves in Ukrainian too.
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { shell?: { runAction(id: string): boolean } } };
    root.__gnumarus?.shell?.runAction("cut");
  });
  await expect(page.locator("gnumarus-shell")).toContainText("Не вдалося виконати");
  await expect(page.locator("gnumarus-shell")).toContainText(UK_STRINGS["requirement.floatingSelection"]);
  // No rendered surface leaks a raw catalog key.
  const namespaces = new Set(Object.keys(EN_STRINGS).map((key) => key.split(".")[0] ?? ""));
  const seen: string[] = [];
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
  await page.getByRole("button", { name: UK_STRINGS["menu.edit"], exact: true }).click();
  await page.getByRole("button", { name: UK_STRINGS["menu.settings"], exact: true }).click();
  const settingsAgain = page.locator("gnumarus-shell dialog#settingsDialog");
  await expect(settingsAgain).toBeVisible();
  seen.push(...(await collectVisibleStrings(page)));
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: UK_STRINGS["menu.edit"], exact: true }).click();
  await page.getByRole("button", { name: UK_STRINGS["action.editShortcuts"], exact: true }).click();
  const shortcuts = page.locator("gnumarus-shell dialog#shortcutsDialog");
  await expect(shortcuts).toBeVisible();
  const newRow = shortcuts.locator('[data-testid="shortcut-row"][data-shortcut-id="file-new"]');
  await expect(newRow).toContainText(UK_STRINGS["menu.newProject"]);
  seen.push(...(await collectVisibleStrings(page)));
  await page.keyboard.press("Escape");
  expect(findRawKeys(seen, namespaces)).toEqual([]);
});

test.describe("italian browser locale", () => {
  test.use({ locale: "it-IT" });

  test("system language follows an Italian browser locale @recent", async ({ page }) => {
    await page.goto("/");
    await page.waitForSelector("gnumarus-shell canvas");
    await expect(page.locator("html")).toHaveAttribute("lang", "it");
    await expect(page.getByRole("button", { name: IT_STRINGS["menu.file"], exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: IT_STRINGS["menu.edit"], exact: true })).toBeVisible();
    await expect(page.locator("gnumarus-shell .statusbar")).toContainText(IT_STRINGS["project.untitled"]);
  });
});

test("italian locale translates the interface, persists and leaks no untranslated keys @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  const settings = page.locator("gnumarus-shell dialog#settingsDialog");
  await expect(settings).toBeVisible();
  const localeSelect = settings.locator("select#localeSelect");
  await expect(localeSelect.locator('option[value="it"]')).toHaveText("Italiano");
  await localeSelect.selectOption("it");
  const languageStatus = IT_STRINGS["status.language"].replace("{value}", IT_STRINGS["locale.italian"]);
  await expect(page.locator("gnumarus-shell .statusbar")).toContainText(languageStatus);
  const persisted = await page.evaluate(() => window.localStorage.getItem("gnumarus.settings.locale.v1"));
  expect(persisted).toContain('"locale": "it"');
  await expect(page.locator("html")).toHaveAttribute("lang", "it");
  await expect(settings).toContainText(IT_STRINGS["locale.language"]);
  await expect(settings.locator("input#rotationStep")).toHaveAttribute(
    "title",
    IT_STRINGS["setting.rotationStepHint"],
  );
  await expect(settings.locator("gnumarus-color-picker#outOfCanvasColor button.swatch")).toHaveAttribute(
    "title",
    IT_STRINGS["setting.outOfCanvasColorHint"],
  );
  // Italian built-in brush preset labels replace the English display names
  // while option values stay stable.
  await settings.getByRole("button", { name: IT_STRINGS["btn.close"], exact: true }).click();
  await expect(settings).toBeHidden();
  await expect(page.locator('gnumarus-shell select#brushPreset option[value="Pixel Hard"]')).toHaveText(
    "Pixel duro",
  );
  await expect(page.getByRole("button", { name: IT_STRINGS["menu.file"], exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: IT_STRINGS["menu.edit"], exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: IT_STRINGS["menu.help"], exact: true })).toBeVisible();
  // Menu labels, dialogs and empty state are localized.
  await page.getByRole("button", { name: IT_STRINGS["menu.file"], exact: true }).click();
  await page.getByRole("button", { name: IT_STRINGS["menu.newProject"], exact: true }).click();
  const newDialog = page.locator("gnumarus-shell dialog#newDialog");
  await expect(newDialog).toBeVisible();
  await expect(newDialog).toContainText(IT_STRINGS["dialog.new"]);
  const presetOptions = await newDialog.locator("select#newPreset option").evaluateAll((nodes) =>
    nodes.map((node) => ({
      value: (node as HTMLOptionElement).value,
      text: (node.textContent ?? "").trim(),
    })),
  );
  expect(presetOptions).toContainEqual({
    value: "digital painting lossless",
    text: IT_STRINGS["newPreset.digitalPaintingLossless"],
  });
  await newDialog.getByRole("button", { name: IT_STRINGS["btn.cancel"], exact: true }).click();
  await expect(newDialog).toBeHidden();
  // Blocked actions explain themselves in Italian too.
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { shell?: { runAction(id: string): boolean } } };
    root.__gnumarus?.shell?.runAction("cut");
  });
  await expect(page.locator("gnumarus-shell")).toContainText("Impossibile eseguire");
  await expect(page.locator("gnumarus-shell")).toContainText(IT_STRINGS["requirement.floatingSelection"]);
  // No rendered surface leaks a raw catalog key.
  const namespaces = new Set(Object.keys(EN_STRINGS).map((key) => key.split(".")[0] ?? ""));
  const seen: string[] = [];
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
  await page.getByRole("button", { name: IT_STRINGS["menu.edit"], exact: true }).click();
  await page.getByRole("button", { name: IT_STRINGS["menu.settings"], exact: true }).click();
  const settingsAgain = page.locator("gnumarus-shell dialog#settingsDialog");
  await expect(settingsAgain).toBeVisible();
  seen.push(...(await collectVisibleStrings(page)));
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: IT_STRINGS["menu.edit"], exact: true }).click();
  await page.getByRole("button", { name: IT_STRINGS["action.editShortcuts"], exact: true }).click();
  const shortcuts = page.locator("gnumarus-shell dialog#shortcutsDialog");
  await expect(shortcuts).toBeVisible();
  const newRow = shortcuts.locator('[data-testid="shortcut-row"][data-shortcut-id="file-new"]');
  await expect(newRow).toContainText(IT_STRINGS["menu.newProject"]);
  seen.push(...(await collectVisibleStrings(page)));
  await page.keyboard.press("Escape");
  expect(findRawKeys(seen, namespaces)).toEqual([]);
});

test.describe("german browser locale", () => {
  test.use({ locale: "de-DE" });

  test("system language follows a German browser locale @recent", async ({ page }) => {
    await page.goto("/");
    await page.waitForSelector("gnumarus-shell canvas");
    await expect(page.locator("html")).toHaveAttribute("lang", "de");
    await expect(page.getByRole("button", { name: DE_STRINGS["menu.file"], exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: DE_STRINGS["menu.edit"], exact: true })).toBeVisible();
    await expect(page.locator("gnumarus-shell .statusbar")).toContainText(DE_STRINGS["project.untitled"]);
  });
});

test("german locale translates the interface, persists and leaks no untranslated keys @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  const settings = page.locator("gnumarus-shell dialog#settingsDialog");
  await expect(settings).toBeVisible();
  const localeSelect = settings.locator("select#localeSelect");
  await expect(localeSelect.locator('option[value="de"]')).toHaveText("Deutsch");
  await localeSelect.selectOption("de");
  const languageStatus = DE_STRINGS["status.language"].replace("{value}", DE_STRINGS["locale.german"]);
  await expect(page.locator("gnumarus-shell .statusbar")).toContainText(languageStatus);
  const persisted = await page.evaluate(() => window.localStorage.getItem("gnumarus.settings.locale.v1"));
  expect(persisted).toContain('"locale": "de"');
  await expect(page.locator("html")).toHaveAttribute("lang", "de");
  await expect(settings).toContainText(DE_STRINGS["locale.language"]);
  await expect(settings.locator("input#rotationStep")).toHaveAttribute(
    "title",
    DE_STRINGS["setting.rotationStepHint"],
  );
  await expect(settings.locator("gnumarus-color-picker#outOfCanvasColor button.swatch")).toHaveAttribute(
    "title",
    DE_STRINGS["setting.outOfCanvasColorHint"],
  );
  // German built-in brush preset labels replace the English display names
  // while option values stay stable.
  await settings.getByRole("button", { name: DE_STRINGS["btn.close"], exact: true }).click();
  await expect(settings).toBeHidden();
  await expect(page.locator('gnumarus-shell select#brushPreset option[value="Pixel Hard"]')).toHaveText(
    "Harter Pixel",
  );
  await expect(page.getByRole("button", { name: DE_STRINGS["menu.file"], exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: DE_STRINGS["menu.edit"], exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: DE_STRINGS["menu.help"], exact: true })).toBeVisible();
  // Menu labels, dialogs and empty state are localized.
  await page.getByRole("button", { name: DE_STRINGS["menu.file"], exact: true }).click();
  await page.getByRole("button", { name: DE_STRINGS["menu.newProject"], exact: true }).click();
  const newDialog = page.locator("gnumarus-shell dialog#newDialog");
  await expect(newDialog).toBeVisible();
  await expect(newDialog).toContainText(DE_STRINGS["dialog.new"]);
  const presetOptions = await newDialog.locator("select#newPreset option").evaluateAll((nodes) =>
    nodes.map((node) => ({
      value: (node as HTMLOptionElement).value,
      text: (node.textContent ?? "").trim(),
    })),
  );
  expect(presetOptions).toContainEqual({
    value: "digital painting lossless",
    text: DE_STRINGS["newPreset.digitalPaintingLossless"],
  });
  await newDialog.getByRole("button", { name: DE_STRINGS["btn.cancel"], exact: true }).click();
  await expect(newDialog).toBeHidden();
  // Blocked actions explain themselves in German too.
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { shell?: { runAction(id: string): boolean } } };
    root.__gnumarus?.shell?.runAction("cut");
  });
  await expect(page.locator("gnumarus-shell")).toContainText("kann nicht ausgeführt werden");
  await expect(page.locator("gnumarus-shell")).toContainText(DE_STRINGS["requirement.floatingSelection"]);
  // No rendered surface leaks a raw catalog key.
  const namespaces = new Set(Object.keys(EN_STRINGS).map((key) => key.split(".")[0] ?? ""));
  const seen: string[] = [];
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
  await page.getByRole("button", { name: DE_STRINGS["menu.edit"], exact: true }).click();
  await page.getByRole("button", { name: DE_STRINGS["menu.settings"], exact: true }).click();
  const settingsAgain = page.locator("gnumarus-shell dialog#settingsDialog");
  await expect(settingsAgain).toBeVisible();
  seen.push(...(await collectVisibleStrings(page)));
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: DE_STRINGS["menu.edit"], exact: true }).click();
  await page.getByRole("button", { name: DE_STRINGS["action.editShortcuts"], exact: true }).click();
  const shortcuts = page.locator("gnumarus-shell dialog#shortcutsDialog");
  await expect(shortcuts).toBeVisible();
  const newRow = shortcuts.locator('[data-testid="shortcut-row"][data-shortcut-id="file-new"]');
  await expect(newRow).toContainText(DE_STRINGS["menu.newProject"]);
  seen.push(...(await collectVisibleStrings(page)));
  await page.keyboard.press("Escape");
  expect(findRawKeys(seen, namespaces)).toEqual([]);
});

test.describe("french browser locale", () => {
  test.use({ locale: "fr-FR" });

  test("system language follows a French browser locale @recent", async ({ page }) => {
    await page.goto("/");
    await page.waitForSelector("gnumarus-shell canvas");
    await expect(page.locator("html")).toHaveAttribute("lang", "fr");
    await expect(page.getByRole("button", { name: FR_STRINGS["menu.file"], exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: FR_STRINGS["menu.edit"], exact: true })).toBeVisible();
    await expect(page.locator("gnumarus-shell .statusbar")).toContainText(FR_STRINGS["project.untitled"]);
  });
});

test("french locale translates the interface, persists and leaks no untranslated keys @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  const settings = page.locator("gnumarus-shell dialog#settingsDialog");
  await expect(settings).toBeVisible();
  const localeSelect = settings.locator("select#localeSelect");
  await expect(localeSelect.locator('option[value="fr"]')).toHaveText("Français");
  await localeSelect.selectOption("fr");
  const languageStatus = FR_STRINGS["status.language"].replace("{value}", FR_STRINGS["locale.french"]);
  await expect(page.locator("gnumarus-shell .statusbar")).toContainText(languageStatus);
  const persisted = await page.evaluate(() => window.localStorage.getItem("gnumarus.settings.locale.v1"));
  expect(persisted).toContain('"locale": "fr"');
  await expect(page.locator("html")).toHaveAttribute("lang", "fr");
  await expect(settings).toContainText(FR_STRINGS["locale.language"]);
  await expect(settings.locator("input#rotationStep")).toHaveAttribute(
    "title",
    FR_STRINGS["setting.rotationStepHint"],
  );
  await expect(settings.locator("gnumarus-color-picker#outOfCanvasColor button.swatch")).toHaveAttribute(
    "title",
    FR_STRINGS["setting.outOfCanvasColorHint"],
  );
  // French built-in brush preset labels replace the English display names
  // while option values stay stable.
  await settings.getByRole("button", { name: FR_STRINGS["btn.close"], exact: true }).click();
  await expect(settings).toBeHidden();
  await expect(page.locator('gnumarus-shell select#brushPreset option[value="Pixel Hard"]')).toHaveText(
    "Pixel dur",
  );
  await expect(page.getByRole("button", { name: FR_STRINGS["menu.file"], exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: FR_STRINGS["menu.edit"], exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: FR_STRINGS["menu.help"], exact: true })).toBeVisible();
  // Menu labels, dialogs and empty state are localized.
  await page.getByRole("button", { name: FR_STRINGS["menu.file"], exact: true }).click();
  await page.getByRole("button", { name: FR_STRINGS["menu.newProject"], exact: true }).click();
  const newDialog = page.locator("gnumarus-shell dialog#newDialog");
  await expect(newDialog).toBeVisible();
  await expect(newDialog).toContainText(FR_STRINGS["dialog.new"]);
  const presetOptions = await newDialog.locator("select#newPreset option").evaluateAll((nodes) =>
    nodes.map((node) => ({
      value: (node as HTMLOptionElement).value,
      text: (node.textContent ?? "").trim(),
    })),
  );
  expect(presetOptions).toContainEqual({
    value: "digital painting lossless",
    text: FR_STRINGS["newPreset.digitalPaintingLossless"],
  });
  await newDialog.getByRole("button", { name: FR_STRINGS["btn.cancel"], exact: true }).click();
  await expect(newDialog).toBeHidden();
  // Blocked actions explain themselves in French too.
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { shell?: { runAction(id: string): boolean } } };
    root.__gnumarus?.shell?.runAction("cut");
  });
  await expect(page.locator("gnumarus-shell")).toContainText("Impossible d'exécuter");
  await expect(page.locator("gnumarus-shell")).toContainText(FR_STRINGS["requirement.floatingSelection"]);
  // No rendered surface leaks a raw catalog key.
  const namespaces = new Set(Object.keys(EN_STRINGS).map((key) => key.split(".")[0] ?? ""));
  const seen: string[] = [];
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
  await page.getByRole("button", { name: FR_STRINGS["menu.edit"], exact: true }).click();
  await page.getByRole("button", { name: FR_STRINGS["menu.settings"], exact: true }).click();
  const settingsAgain = page.locator("gnumarus-shell dialog#settingsDialog");
  await expect(settingsAgain).toBeVisible();
  seen.push(...(await collectVisibleStrings(page)));
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: FR_STRINGS["menu.edit"], exact: true }).click();
  await page.getByRole("button", { name: FR_STRINGS["action.editShortcuts"], exact: true }).click();
  const shortcuts = page.locator("gnumarus-shell dialog#shortcutsDialog");
  await expect(shortcuts).toBeVisible();
  const newRow = shortcuts.locator('[data-testid="shortcut-row"][data-shortcut-id="file-new"]');
  await expect(newRow).toContainText(FR_STRINGS["menu.newProject"]);
  seen.push(...(await collectVisibleStrings(page)));
  await page.keyboard.press("Escape");
  expect(findRawKeys(seen, namespaces)).toEqual([]);
});

test.describe("spanish browser locale", () => {
  test.use({ locale: "es-MX" });

  test("system language follows a Latin American browser locale @recent", async ({ page }) => {
    await page.goto("/");
    await page.waitForSelector("gnumarus-shell canvas");
    await expect(page.locator("html")).toHaveAttribute("lang", "es");
    await expect(page.getByRole("button", { name: ES_STRINGS["menu.file"], exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: ES_STRINGS["menu.edit"], exact: true })).toBeVisible();
    await expect(page.locator("gnumarus-shell .statusbar")).toContainText(ES_STRINGS["project.untitled"]);
  });
});

test("rendered portuguese desktop UI leaks no untranslated catalog keys @recent", async ({ page }) => {
  await page.addInitScript(() => {
    window.localStorage.setItem("gnumarus.settings.locale.v1", JSON.stringify({ locale: "pt-BR" }));
  });
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const namespaces = new Set(Object.keys(EN_STRINGS).map((key) => key.split(".")[0] ?? ""));
  const seen: string[] = [];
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
  await page.getByRole("button", { name: PT_BR_STRINGS["menu.edit"], exact: true }).click();
  await page.getByRole("button", { name: PT_BR_STRINGS["menu.settings"], exact: true }).click();
  const settings = page.locator("gnumarus-shell dialog#settingsDialog");
  await expect(settings).toBeVisible();
  seen.push(...(await collectVisibleStrings(page)));
  await page.keyboard.press("Escape");
  // Shortcut rows use registered action names/tool labels, not humanized ids.
  await page.getByRole("button", { name: PT_BR_STRINGS["menu.edit"], exact: true }).click();
  await page.getByRole("button", { name: PT_BR_STRINGS["action.editShortcuts"], exact: true }).click();
  const shortcuts = page.locator("gnumarus-shell dialog#shortcutsDialog");
  await expect(shortcuts).toBeVisible();
  const newRow = shortcuts.locator('[data-testid="shortcut-row"][data-shortcut-id="file-new"]');
  await expect(newRow).toContainText(PT_BR_STRINGS["menu.newProject"]);
  seen.push(...(await collectVisibleStrings(page)));
  await page.keyboard.press("Escape");
  expect(findRawKeys(seen, namespaces)).toEqual([]);
});

test("spanish locale translates the interface, persists and leaks no untranslated keys @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  const settings = page.locator("gnumarus-shell dialog#settingsDialog");
  await expect(settings).toBeVisible();
  const localeSelect = settings.locator("select#localeSelect");
  await expect(localeSelect.locator('option[value="es"]')).toHaveText("Español (Latinoamérica)");
  await localeSelect.selectOption("es");
  const languageStatus = ES_STRINGS["status.language"].replace("{value}", ES_STRINGS["locale.spanish"]);
  await expect(page.locator("gnumarus-shell .statusbar")).toContainText(languageStatus);
  const persisted = await page.evaluate(() => window.localStorage.getItem("gnumarus.settings.locale.v1"));
  expect(persisted).toContain('"locale": "es"');
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
  await expect(settings).toContainText(ES_STRINGS["locale.language"]);
  await expect(settings.locator("input#rotationStep")).toHaveAttribute(
    "title",
    ES_STRINGS["setting.rotationStepHint"],
  );
  await expect(settings.locator("gnumarus-color-picker#outOfCanvasColor button.swatch")).toHaveAttribute(
    "title",
    ES_STRINGS["setting.outOfCanvasColorHint"],
  );
  // Spanish built-in brush preset labels replace the English display names
  // while option values stay stable.
  await settings.getByRole("button", { name: ES_STRINGS["btn.close"], exact: true }).click();
  await expect(settings).toBeHidden();
  await expect(page.locator('gnumarus-shell select#brushPreset option[value="Pixel Hard"]')).toHaveText(
    "Píxel duro",
  );
  await expect(page.getByRole("button", { name: ES_STRINGS["menu.file"], exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: ES_STRINGS["menu.edit"], exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: ES_STRINGS["menu.help"], exact: true })).toBeVisible();
  // Menu labels, dialogs and empty state are localized.
  await page.getByRole("button", { name: ES_STRINGS["menu.file"], exact: true }).click();
  await page.getByRole("button", { name: ES_STRINGS["menu.newProject"], exact: true }).click();
  const newDialog = page.locator("gnumarus-shell dialog#newDialog");
  await expect(newDialog).toBeVisible();
  await expect(newDialog).toContainText(ES_STRINGS["dialog.new"]);
  const presetOptions = await newDialog.locator("select#newPreset option").evaluateAll((nodes) =>
    nodes.map((node) => ({
      value: (node as HTMLOptionElement).value,
      text: (node.textContent ?? "").trim(),
    })),
  );
  expect(presetOptions).toContainEqual({
    value: "digital painting lossless",
    text: ES_STRINGS["newPreset.digitalPaintingLossless"],
  });
  await newDialog.getByRole("button", { name: ES_STRINGS["btn.cancel"], exact: true }).click();
  await expect(newDialog).toBeHidden();
  // Blocked actions explain themselves in Spanish too.
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { shell?: { runAction(id: string): boolean } } };
    root.__gnumarus?.shell?.runAction("cut");
  });
  await expect(page.locator("gnumarus-shell")).toContainText("No se puede ejecutar");
  await expect(page.locator("gnumarus-shell")).toContainText(ES_STRINGS["requirement.floatingSelection"]);
  // No rendered surface leaks a raw catalog key.
  const namespaces = new Set(Object.keys(EN_STRINGS).map((key) => key.split(".")[0] ?? ""));
  const seen: string[] = [];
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
  await page.getByRole("button", { name: ES_STRINGS["menu.edit"], exact: true }).click();
  await page.getByRole("button", { name: ES_STRINGS["menu.settings"], exact: true }).click();
  const settingsAgain = page.locator("gnumarus-shell dialog#settingsDialog");
  await expect(settingsAgain).toBeVisible();
  seen.push(...(await collectVisibleStrings(page)));
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: ES_STRINGS["menu.edit"], exact: true }).click();
  await page.getByRole("button", { name: ES_STRINGS["action.editShortcuts"], exact: true }).click();
  const shortcuts = page.locator("gnumarus-shell dialog#shortcutsDialog");
  await expect(shortcuts).toBeVisible();
  const newRow = shortcuts.locator('[data-testid="shortcut-row"][data-shortcut-id="file-new"]');
  await expect(newRow).toContainText(ES_STRINGS["menu.newProject"]);
  seen.push(...(await collectVisibleStrings(page)));
  await page.keyboard.press("Escape");
  expect(findRawKeys(seen, namespaces)).toEqual([]);
});

test("previously hardcoded surfaces are localized in brazilian portuguese @recent", async ({ page }) => {
  await page.addInitScript(() => {
    window.localStorage.setItem("gnumarus.settings.locale.v1", JSON.stringify({ locale: "pt-BR" }));
  });
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  // New project built-in presets: display labels localized, option values unchanged.
  await page.getByRole("button", { name: PT_BR_STRINGS["menu.file"], exact: true }).click();
  await page.getByRole("button", { name: PT_BR_STRINGS["menu.newProject"], exact: true }).click();
  const newDialog = page.locator("gnumarus-shell dialog#newDialog");
  await expect(newDialog).toBeVisible();
  const options = await newDialog.locator("select#newPreset option").evaluateAll((nodes) =>
    nodes.map((node) => ({
      value: (node as HTMLOptionElement).value,
      text: (node.textContent ?? "").trim(),
    })),
  );
  expect(options).toContainEqual({ value: "digital painting lossless", text: "pintura digital sem perdas" });
  expect(options).toContainEqual({ value: "pixel landscape", text: "paisagem em pixel art" });
  await newDialog.getByRole("button", { name: PT_BR_STRINGS["btn.cancel"], exact: true }).click();
  await expect(newDialog).toBeHidden();
  // Background dialog status message (previously English-only).
  await page.locator('gnumarus-shell [data-testid="background-button"]').click();
  const bgWindow = page.locator('gnumarus-shell [data-testid="background-window"]');
  await expect(bgWindow).toBeVisible();
  await bgWindow.locator("select#backgroundModeBg").selectOption("solid");
  await expect(page.locator("gnumarus-shell .statusbar")).toContainText("Fundo do canvas:");
  await expect(page.locator("gnumarus-shell .statusbar")).toContainText("sólida");
  await bgWindow.getByRole("button", { name: PT_BR_STRINGS["btn.close"], exact: true }).click();
  await expect(bgWindow).toBeHidden();
  // Animation validation errors shown inline in the create dialog.
  const matrix = page.locator('gnumarus-shell [data-testid="animation-matrix"]');
  await matrix.locator('[data-testid="anim-frame"][data-frame="0"]').click({ button: "right" });
  await page.getByRole("button", { name: PT_BR_STRINGS["action.newAnimation"], exact: true }).click();
  const animDialog = page.locator("gnumarus-shell dialog#animationCreateDialog");
  await expect(animDialog).toBeVisible();
  await animDialog.locator('[data-testid="animation-create-frames"]').fill("1,99");
  const framesError = animDialog.locator('[data-testid="animation-create-frames-error"]');
  await expect(framesError).toContainText("O quadro 99 não existe");
  await expect(framesError).not.toContainText("does not exist");
  await animDialog.locator('[data-testid="animation-create-cancel"]').click();
  await expect(animDialog).toBeHidden();
  // Region overlay accessible names and tooltips.
  await paintLayerRect(page, "#ff0000", 0, 0, 63, 63);
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { shell?: { runAction(id: string): boolean } } };
    root.__gnumarus?.shell?.runAction("tool-regions");
  });
  await page.locator('gnumarus-shell [data-testid="region-overlay"]').waitFor();
  const a = await layerScreenTarget(page, 10, 10);
  const b = await layerScreenTarget(page, 30, 30);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 6 });
  await page.mouse.up();
  const regionInput = page.locator('gnumarus-shell [data-testid="region-name-input"]');
  await expect(regionInput).toHaveCount(1);
  await expect(regionInput).toHaveAttribute("aria-label", PT_BR_STRINGS["region.nameLabel"]);
  const regionDelete = page.locator('gnumarus-shell [data-testid="region-delete"]');
  await expect(regionDelete).toHaveAttribute("title", /^Excluir região/);
  await regionInput.fill("Cabeça");
  await regionInput.press("Enter");
  await expect(regionDelete).toHaveAttribute("title", "Excluir região Cabeça");
});
