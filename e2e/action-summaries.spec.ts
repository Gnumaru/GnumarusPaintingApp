import { expect, test } from "@playwright/test";

interface PaletteItem {
  id: string;
  name: string;
  title: string;
}

async function openPaletteItems(page: import("@playwright/test").Page): Promise<PaletteItem[]> {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await page.keyboard.press("Control+K");
  const dialog = page.locator("gnumarus-shell dialog#actionPaletteDialog");
  await expect(dialog).toBeVisible();
  return page.evaluate(() => {
    const root = document.querySelector("gnumarus-shell")?.shadowRoot ?? null;
    const items = Array.from(root?.querySelectorAll('[data-testid="action-palette-item"]') ?? []);
    return items.map((item) => ({
      id: item.getAttribute("data-action-id") ?? "",
      name: (item.textContent ?? "").trim(),
      title: item.getAttribute("title") ?? "",
    }));
  });
}

test("every run action palette item has an explanatory tooltip summary @recent", async ({ page }) => {
  const items = await openPaletteItems(page);
  expect(items.length).toBeGreaterThan(100);
  for (const item of items) {
    expect(item.id, item.name).not.toBe("");
    expect(item.title.trim(), item.id).not.toBe("");
    expect(item.title.trim(), item.id).not.toBe(item.name);
    expect(item.title, item.id).not.toMatch(/^(actionSummary|filter|tool)\./);
  }
  const byId = new Map(items.map((item) => [item.id, item.title]));
  expect(byId.get("reset-canvas-transform")).toBe(
    "Restore the canvas view to fit zoom with no rotation or flips.",
  );
  expect(byId.get("toggle-layer-visibility")).toBe(
    "Hide or show the active layer by inverting its visibility flag.",
  );
  expect(byId.get("filter-gaussian-blur")).toBe("Softens the image with a gaussian blur.");
  expect(byId.get("tool-brush")).toBe(
    "B: Brush (pixel-art solid brush, size and shape in the options bar)",
  );
});

test("run action tooltips are localized in Brazilian Portuguese @recent", async ({ page }) => {
  await page.addInitScript(() => {
    window.localStorage.setItem("gnumarus.settings.locale.v1", JSON.stringify({ locale: "pt-BR" }));
  });
  const items = await openPaletteItems(page);
  expect(items.length).toBeGreaterThan(100);
  for (const item of items) {
    expect(item.id, item.name).not.toBe("");
    expect(item.title.trim(), item.id).not.toBe("");
    expect(item.title.trim(), item.id).not.toBe(item.name);
    expect(item.title, item.id).not.toContain("actionSummary.");
  }
  const byId = new Map(items.map((item) => [item.id, item.title]));
  expect(byId.get("toggle-layer-visibility")).toBe(
    "Oculta ou exibe a camada ativa invertendo seu indicador de visibilidade.",
  );
  expect(byId.get("filter-gaussian-blur")).toBe("Suaviza a imagem com desfoque gaussiano.");
  expect(byId.get("tool-brush")).toBe(
    "B: Pincel (pincel sólido para pixel art, tamanho e forma na barra de opções)",
  );
});
