import { describe, expect, it } from "vitest";
import {
  GNUMARUS_ATLAS_EXPORT_FORMATS,
  GNUMARUS_ATLAS_EXPORT_HTML_FILE,
  atlasTileExportFileName,
  buildAtlasExportHtml,
  sanitizeAtlasExportFolderName,
} from "../src/export/GnumarusAtlasExport";
import { setActiveLocale } from "../src/i18n/GnumarusI18n";

describe("GnumarusAtlasExport", () => {
  it("offers exactly PNG, WebP, AVIF and JPEG in that order", () => {
    expect(GNUMARUS_ATLAS_EXPORT_HTML_FILE).toBe("atlas.html");
    expect(GNUMARUS_ATLAS_EXPORT_FORMATS.map((format) => ({ mime: format.mime, ext: format.ext, label: format.label, alpha: format.alpha }))).toEqual([
      { mime: "image/png", ext: "png", label: "PNG", alpha: true },
      { mime: "image/webp", ext: "webp", label: "WebP", alpha: true },
      { mime: "image/avif", ext: "avif", label: "AVIF", alpha: true },
      { mime: "image/jpeg", ext: "jpg", label: "JPEG", alpha: false },
    ]);
  });

  it("names tile files with signed grid coordinates", () => {
    expect(atlasTileExportFileName(0, 0, "png")).toBe("tile_0_0.png");
    expect(atlasTileExportFileName(-2, 3, "avif")).toBe("tile_-2_3.avif");
    expect(atlasTileExportFileName(5, -1, "jpg")).toBe("tile_5_-1.jpg");
  });

  it("sanitizes the subdirectory name and falls back for unsafe names", () => {
    expect(sanitizeAtlasExportFolderName("  My Atlas  ")).toBe("My Atlas");
    expect(sanitizeAtlasExportFolderName("a/b\\c")).toBe("a_b_c");
    expect(sanitizeAtlasExportFolderName("bad\u0000name")).toBe("bad_name");
    expect(sanitizeAtlasExportFolderName("line\nbreak")).toBe("line_break");
    expect(sanitizeAtlasExportFolderName("")).toBe("atlas");
    expect(sanitizeAtlasExportFolderName("   ")).toBe("atlas");
    expect(sanitizeAtlasExportFolderName(".")).toBe("atlas");
    expect(sanitizeAtlasExportFolderName("..")).toBe("atlas");
    expect(sanitizeAtlasExportFolderName("  ", "My / Fallback")).toBe("My _ Fallback");
    expect(sanitizeAtlasExportFolderName("..", "bad/fallback")).toBe("bad_fallback");
    expect(sanitizeAtlasExportFolderName("..", "..")).toBe("atlas");
  });

  it("builds a standalone viewer with absolutely positioned tiles and escaped markup", () => {
    const html = buildAtlasExportHtml({
      name: 'My <Atlas> & "Co"',
      tileSize: 512,
      tiles: [
        { tx: 1, ty: 0, fileName: "tile_1_0.png" },
        { tx: 0, ty: 1, fileName: "tile_0_1.png" },
        { tx: -2, ty: 0, fileName: 'tile_-2_0"x".png' },
      ],
    });
    expect(html.startsWith("<!DOCTYPE html>")).toBe(true);
    expect(html).toContain("<title>My &lt;Atlas&gt; &amp; &quot;Co&quot; — Atlas</title>");
    // Sorted by row then column, with grid coordinates mapped to pixel offsets.
    const positions = [
      "left: -1024px; top: 0px; width: 512px; height: 512px",
      "left: 512px; top: 0px; width: 512px; height: 512px",
      "left: 0px; top: 512px; width: 512px; height: 512px",
    ];
    for (const position of positions) {
      expect(html).toContain(position);
    }
    expect(html.indexOf("tile_-2_0&quot;x&quot;.png")).toBeLessThan(html.indexOf("tile_1_0.png"));
    expect(html.indexOf("tile_1_0.png")).toBeLessThan(html.indexOf("tile_0_1.png"));
    expect(html).toContain('const bounds = {"minX":-1024,"minY":0,"maxX":1024,"maxY":1024};');
    expect(html).toContain("image-rendering: -moz-crisp-edges;");
    expect(html).toContain("image-rendering: -webkit-optimize-contrast;");
    expect(html).toContain("image-rendering: crisp-edges;");
    expect(html).toContain("image-rendering: pixelated;");
    expect(html).not.toContain("will-change: transform");
    expect(html).toContain("--out-of-tile-color: #ffffff;");
    expect(html).toContain("--tile-bg-color: #ffffff;");
    expect(html).toContain('body[data-tile-bg="checkerboard"] .tile');
    expect(html).toContain('body[data-filter="bilinear"] .tile');
    expect(html).toContain("image-rendering: auto;");
    // Viewer options button and panel defaults.
    expect(html).toContain('<body data-tile-bg="solid" data-filter="bilinear">');
    expect(html).toContain('id="menu-toggle"');
    expect(html.match(/<span><\/span>/g)?.length).toBe(3);
    expect(html).toContain('id="options-panel" hidden');
    expect(html).toContain("Out of tile color");
    expect(html).toContain('id="out-of-tile-color" value="#ffffff"');
    expect(html).toContain("In-tile bg mode");
    expect(html).toContain('<option value="solid" selected>Solid color</option>');
    expect(html).toContain('<option value="checkerboard">Checkerboard</option>');
    expect(html).toContain("In-tile bg color");
    expect(html).toContain('id="in-tile-bg-color" value="#ffffff"');
    expect(html).toContain("Texture filtering");
    expect(html).toContain('<input type="checkbox" id="texture-filtering" checked />');
    // Live option wiring.
    expect(html).toContain('menuToggle.addEventListener("click"');
    expect(html).toContain("optionsPanel.hidden = !open");
    expect(html).toContain('outOfTileColor.addEventListener("input"');
    expect(html).toContain('inTileBgMode.addEventListener("change"');
    expect(html).toContain('inTileBgColor.addEventListener("input"');
    expect(html).toContain("inTileBgColor.disabled = mode === \"checkerboard\"");
    expect(html).toContain('textureFiltering.addEventListener("change"');
    expect(html).toContain('document.querySelectorAll("img.tile")');
    expect(html).toContain('document.body.dataset.filter = bilinear ? "bilinear" : "nearest"');
    expect(html).toContain('tile.style.imageRendering = bilinear ? "auto" : "pixelated"');
    expect(html).toContain('document.body.dataset.tileBg = mode');
    expect(html).toContain('document.body.style.setProperty("--out-of-tile-color", outOfTileColor.value)');
    expect(html).toContain('document.body.style.setProperty("--tile-bg-color", inTileBgColor.value)');
    expect(html).toContain('addEventListener("wheel"');
    expect(html).toContain("{ passive: false }");
    expect(html).toContain('event.code === "NumpadAdd"');
    expect(html).toContain('event.code === "NumpadSubtract"');
    expect(html).toContain('event.code === "Minus"');
    expect(html).toContain('event.code === "Equal"');
    expect(html).toContain('event.button !== 0');
    expect(html).toContain('addEventListener("pointerdown"');
    expect(html).toContain('addEventListener("pointermove"');
    expect(html).toContain('addEventListener("pointerup"');
    expect(html).toContain("world.style.transform");
  });

  it("writes an empty viewer without images when the atlas has no tiles", () => {
    const html = buildAtlasExportHtml({ name: "Empty", tileSize: 512, tiles: [] });
    expect(html).not.toContain('<img class="tile"');
    expect(html).toContain('const bounds = {"minX":0,"minY":0,"maxX":512,"maxY":512};');
  });

  it("localizes the exported viewer and its lang attribute", () => {
    try {
      setActiveLocale("pt-BR");
      const html = buildAtlasExportHtml({
        name: "Meu Atlas",
        tileSize: 512,
        tiles: [{ tx: 0, ty: 0, fileName: "tile_0_0.png" }],
      });
      expect(html).toContain('<html lang="pt-BR">');
      expect(html).toContain("Opções do visualizador");
      expect(html).toContain("Cor fora dos tiles");
      expect(html).toContain("Modo de fundo do tile");
      expect(html).toContain("Cor sólida");
      expect(html).toContain("Quadriculado");
      expect(html).toContain("Cor de fundo do tile");
      expect(html).toContain("Filtragem de textura");
      expect(html).not.toContain("Out of tile color");
    } finally {
      setActiveLocale("en");
    }
  });

  it("localizes the exported viewer in Latin American Spanish", () => {
    try {
      setActiveLocale("es");
      const html = buildAtlasExportHtml({
        name: "Mi Atlas",
        tileSize: 512,
        tiles: [{ tx: 0, ty: 0, fileName: "tile_0_0.png" }],
      });
      expect(html).toContain('<html lang="es">');
      expect(html).toContain("Opciones del visor");
      expect(html).toContain("Color fuera de los mosaicos");
      expect(html).toContain("Modo de fondo del mosaico");
      expect(html).toContain("Color sólido");
      expect(html).toContain("Cuadros");
      expect(html).toContain("Color de fondo del mosaico");
      expect(html).toContain("Filtrado de textura");
      expect(html).toContain("filtrado bilineal");
      expect(html).not.toContain("Out of tile color");
    } finally {
      setActiveLocale("en");
    }
  });
  it("localizes the exported viewer in French", () => {
    try {
      setActiveLocale("fr");
      const html = buildAtlasExportHtml({
        name: "Mon Atlas",
        tileSize: 512,
        tiles: [{ tx: 0, ty: 0, fileName: "tile_0_0.png" }],
      });
      expect(html).toContain('<html lang="fr">');
      expect(html).toContain("Options de la visionneuse");
      expect(html).toContain("Couleur hors tuile");
      expect(html).toContain("Mode de fond dans la tuile");
      expect(html).toContain("Couleur unie");
      expect(html).toContain("Damier");
      expect(html).toContain("Couleur de fond dans la tuile");
      expect(html).toContain("Filtrage de texture");
      expect(html).toContain("filtrage bilinéaire");
      expect(html).not.toContain("Out of tile color");
    } finally {
      setActiveLocale("en");
    }
  });
  it("localizes the exported viewer in German", () => {
    try {
      setActiveLocale("de");
      const html = buildAtlasExportHtml({
        name: "Mein Atlas",
        tileSize: 512,
        tiles: [{ tx: 0, ty: 0, fileName: "tile_0_0.png" }],
      });
      expect(html).toContain('<html lang="de">');
      expect(html).toContain("Anzeigeoptionen");
      expect(html).toContain("Farbe außerhalb der Kachel");
      expect(html).toContain("Hintergrundmodus in der Kachel");
      expect(html).toContain("Einfarbig");
      expect(html).toContain("Schachbrettmuster");
      expect(html).toContain("Hintergrundfarbe in der Kachel");
      expect(html).toContain("Texturfilterung");
      expect(html).toContain("bilineare Filterung");
      expect(html).not.toContain("Out of tile color");
    } finally {
      setActiveLocale("en");
    }
  });
  it("localizes the exported viewer in Italian", () => {
    try {
      setActiveLocale("it");
      const html = buildAtlasExportHtml({
        name: "Il mio atlante",
        tileSize: 512,
        tiles: [{ tx: 0, ty: 0, fileName: "tile_0_0.png" }],
      });
      expect(html).toContain('<html lang="it">');
      expect(html).toContain("Opzioni del visualizzatore");
      expect(html).toContain("Colore fuori tassello");
      expect(html).toContain("Modalità sfondo interno al tassello");
      expect(html).toContain("Colore solido");
      expect(html).toContain("Scacchiera");
      expect(html).toContain("Colore sfondo interno al tassello");
      expect(html).toContain("Filtro texture");
      expect(html).toContain("filtro bilineare");
      expect(html).not.toContain("Out of tile color");
    } finally {
      setActiveLocale("en");
    }
  });
  it("localizes the exported viewer in Ukrainian", () => {
    try {
      setActiveLocale("uk");
      const html = buildAtlasExportHtml({
        name: "Мій атлас",
        tileSize: 512,
        tiles: [{ tx: 0, ty: 0, fileName: "tile_0_0.png" }],
      });
      expect(html).toContain('<html lang="uk">');
      expect(html).toContain("Параметри перегляду");
      expect(html).toContain("Колір поза плиткою");
      expect(html).toContain("Режим фону в плитці");
      expect(html).toContain("Суцільний колір");
      expect(html).toContain("Шахова сітка");
      expect(html).toContain("Колір фону в плитці");
      expect(html).toContain("Фільтрація текстури");
      expect(html).toContain("білінійна фільтрація");
      expect(html).not.toContain("Out of tile color");
    } finally {
      setActiveLocale("en");
    }
  });
  it("localizes the exported viewer in Russian", () => {
    try {
      setActiveLocale("ru");
      const html = buildAtlasExportHtml({
        name: "Мой атлас",
        tileSize: 512,
        tiles: [{ tx: 0, ty: 0, fileName: "tile_0_0.png" }],
      });
      expect(html).toContain('<html lang="ru">');
      expect(html).toContain("Параметры просмотра");
      expect(html).toContain("Цвет вне тайла");
      expect(html).toContain("Фон внутри тайла");
      expect(html).toContain("Сплошной цвет");
      expect(html).toContain("Шахматная сетка");
      expect(html).toContain("Цвет фона внутри тайла");
      expect(html).toContain("Фильтрация текстуры");
      expect(html).toContain("билинейная фильтрация");
      expect(html).not.toContain("Out of tile color");
    } finally {
      setActiveLocale("en");
    }
  });
  it("localizes the exported viewer in Simplified Chinese, Japanese and Korean", () => {
    try {
      setActiveLocale("zh-Hans");
      const zh = buildAtlasExportHtml({
        name: "我的图集",
        tileSize: 512,
        tiles: [{ tx: 0, ty: 0, fileName: "tile_0_0.png" }],
      });
      expect(zh).toContain('<html lang="zh-Hans">');
      expect(zh).toContain("查看器选项");
      expect(zh).toContain("图块外颜色");
      expect(zh).toContain("图块内背景模式");
      expect(zh).toContain("纯色");
      expect(zh).toContain("棋盘格");
      expect(zh).toContain("图块内背景颜色");
      expect(zh).toContain("纹理过滤");
      expect(zh).toContain("双线性过滤");

      setActiveLocale("ja");
      const ja = buildAtlasExportHtml({
        name: "マイアトラス",
        tileSize: 512,
        tiles: [{ tx: 0, ty: 0, fileName: "tile_0_0.png" }],
      });
      expect(ja).toContain('<html lang="ja">');
      expect(ja).toContain("ビューアーオプション");
      expect(ja).toContain("タイル外の色");
      expect(ja).toContain("タイル内背景モード");
      expect(ja).toContain("単色");
      expect(ja).toContain("市松模様");
      expect(ja).toContain("タイル内背景色");
      expect(ja).toContain("テクスチャフィルタリング");
      expect(ja).toContain("双線形フィルタリング");

      setActiveLocale("ko");
      const ko = buildAtlasExportHtml({
        name: "내 아틀라스",
        tileSize: 512,
        tiles: [{ tx: 0, ty: 0, fileName: "tile_0_0.png" }],
      });
      expect(ko).toContain('<html lang="ko">');
      expect(ko).toContain("뷰어 옵션");
      expect(ko).toContain("타일 외부 색상");
      expect(ko).toContain("타일 내부 배경 모드");
      expect(ko).toContain("단색");
      expect(ko).toContain("체커보드");
      expect(ko).toContain("타일 내부 배경 색상");
      expect(ko).toContain("텍스처 필터링");
      expect(ko).toContain("쌍선형 필터링");
      expect(ko).not.toContain("Out of tile color");
    } finally {
      setActiveLocale("en");
    }
  });
  it("localizes the exported viewer in Arabic with strict LTR layout and plaintext bidi", () => {
    try {
      setActiveLocale("ar");
      const html = buildAtlasExportHtml({
        name: "أطلسي",
        tileSize: 512,
        tiles: [{ tx: 0, ty: 0, fileName: "tile_0_0.png" }],
      });
      expect(html).toContain('<html lang="ar">');
      expect(html).toContain("خيارات العارض");
      expect(html).toContain("لون خارج البلاطة");
      expect(html).toContain("وضع خلفية داخل البلاطة");
      expect(html).toContain("لون ثابت");
      expect(html).toContain("رقعة الشطرنج");
      expect(html).toContain("لون خلفية داخل البلاطة");
      expect(html).toContain("تصفية الخامة");
      expect(html).toContain("تصفية ثنائية الخطية");
      expect(html).toContain("unicode-bidi: plaintext");
      expect(html).toContain("direction: ltr");
      expect(html).not.toContain("Out of tile color");
    } finally {
      setActiveLocale("en");
    }
  });
  it("localizes the exported viewer in Hindi", () => {
    try {
      setActiveLocale("hi");
      const html = buildAtlasExportHtml({
        name: "मेरा एटलस",
        tileSize: 512,
        tiles: [{ tx: 0, ty: 0, fileName: "tile_0_0.png" }],
      });
      expect(html).toContain('<html lang="hi">');
      expect(html).toContain("व्यूअर विकल्प");
      expect(html).toContain("टाइल के बाहर का रंग");
      expect(html).toContain("टाइल के अंदर पृष्ठभूमि मोड");
      expect(html).toContain("ठोस रंग");
      expect(html).toContain("चेकरबोर्ड");
      expect(html).toContain("टाइल के अंदर पृष्ठभूमि रंग");
      expect(html).toContain("टेक्सचर फ़िल्टरिंग");
      expect(html).toContain("बिलिनियर फ़िल्टरिंग");
      expect(html).not.toContain("Out of tile color");
    } finally {
      setActiveLocale("en");
    }
  });
});
