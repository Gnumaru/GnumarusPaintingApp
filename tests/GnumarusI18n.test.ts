import { describe, expect, it } from "vitest";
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
  resolveLocale,
  setActiveLocale,
  tr,
  type GnumarusMessageKey,
} from "../src/i18n/GnumarusI18n";
import { GNUMARUS_FILTERS } from "../src/canvas/GnumarusFilters";
import { GNUMARUS_ASSISTANT_TYPES } from "../src/canvas/GnumarusAssistants";
import { cellTransformKinds } from "../src/history/GnumarusHistory";
import type { GnumarusLayerTransform } from "../src/canvas/GnumarusViewportMath";
import { parseFrameList, parseNamedAnimationFrames } from "../src/animation/GnumarusNamedAnimations";

describe("GnumarusI18n", () => {
  it("resolves system to the browser language with English fallback", () => {
    expect(resolveLocale("en", "pt-BR")).toBe("en");
    expect(resolveLocale("pt-BR", "en-US")).toBe("pt-BR");
    expect(resolveLocale("es", "pt-BR")).toBe("es");
    expect(resolveLocale("fr", "en-US")).toBe("fr");
    expect(resolveLocale("system", "fr-FR")).toBe("fr");
    expect(resolveLocale("system", "fr-CA")).toBe("fr");
    expect(resolveLocale("system", "fr")).toBe("fr");
    expect(resolveLocale("de", "en-US")).toBe("de");
    expect(resolveLocale("system", "de-DE")).toBe("de");
    expect(resolveLocale("system", "de-AT")).toBe("de");
    expect(resolveLocale("system", "de-CH")).toBe("de");
    expect(resolveLocale("system", "de")).toBe("de");
    expect(resolveLocale("it", "en-US")).toBe("it");
    expect(resolveLocale("system", "it-IT")).toBe("it");
    expect(resolveLocale("system", "it-CH")).toBe("it");
    expect(resolveLocale("system", "it")).toBe("it");
    expect(resolveLocale("uk", "en-US")).toBe("uk");
    expect(resolveLocale("system", "uk-UA")).toBe("uk");
    expect(resolveLocale("system", "uk")).toBe("uk");
    expect(resolveLocale("ru", "en-US")).toBe("ru");
    expect(resolveLocale("system", "ru-RU")).toBe("ru");
    expect(resolveLocale("system", "ru")).toBe("ru");
    expect(resolveLocale("zh-Hans", "en-US")).toBe("zh-Hans");
    expect(resolveLocale("system", "zh-Hans")).toBe("zh-Hans");
    expect(resolveLocale("system", "zh-Hans-CN")).toBe("zh-Hans");
    expect(resolveLocale("system", "zh-CN")).toBe("zh-Hans");
    expect(resolveLocale("system", "zh-SG")).toBe("zh-Hans");
    expect(resolveLocale("system", "zh")).toBe("zh-Hans");
    expect(resolveLocale("system", "zh-TW")).toBe("en");
    expect(resolveLocale("system", "zh-HK")).toBe("en");
    expect(resolveLocale("system", "zh-MO")).toBe("en");
    expect(resolveLocale("system", "zh-Hant")).toBe("en");
    expect(resolveLocale("ja", "en-US")).toBe("ja");
    expect(resolveLocale("system", "ja-JP")).toBe("ja");
    expect(resolveLocale("system", "ja")).toBe("ja");
    expect(resolveLocale("ko", "en-US")).toBe("ko");
    expect(resolveLocale("system", "ko-KR")).toBe("ko");
    expect(resolveLocale("system", "ko")).toBe("ko");
    expect(resolveLocale("ar", "en-US")).toBe("ar");
    expect(resolveLocale("system", "ar-SA")).toBe("ar");
    expect(resolveLocale("system", "ar-EG")).toBe("ar");
    expect(resolveLocale("system", "ar")).toBe("ar");
    expect(resolveLocale("hi", "en-US")).toBe("hi");
    expect(resolveLocale("system", "hi-IN")).toBe("hi");
    expect(resolveLocale("system", "hi")).toBe("hi");
    expect(resolveLocale("system", "pt-BR")).toBe("pt-BR");
    expect(resolveLocale("system", "pt-PT")).toBe("pt-BR");
    expect(resolveLocale("system", "pt")).toBe("pt-BR");
    expect(resolveLocale("system", "en-US")).toBe("en");
    expect(resolveLocale("system", "en")).toBe("en");
    expect(resolveLocale("system", "es-ES")).toBe("es");
    expect(resolveLocale("system", "es-MX")).toBe("es");
    expect(resolveLocale("system", "es-419")).toBe("es");
    expect(resolveLocale("system", "es")).toBe("es");
    expect(resolveLocale("system", "ta-IN")).toBe("en");
    expect(resolveLocale("system", "")).toBe("en");
  });

  it("keeps key parity across every locale", () => {
    const enKeys = Object.keys(EN_STRINGS).sort();
    const catalogs = [
      ["pt-BR", PT_BR_STRINGS],
      ["es", ES_STRINGS],
      ["fr", FR_STRINGS],
      ["de", DE_STRINGS],
      ["it", IT_STRINGS],
      ["uk", UK_STRINGS],
      ["ru", RU_STRINGS],
      ["zh-Hans", ZH_HANS_STRINGS],
      ["ja", JA_STRINGS],
      ["ko", KO_STRINGS],
      ["ar", AR_STRINGS],
      ["hi", HI_STRINGS],
    ] as const;
    expect(enKeys.length).toBeGreaterThan(0);
    for (const [name, catalog] of catalogs) {
      expect(Object.keys(catalog).sort(), name).toEqual(enKeys);
      for (const key of enKeys as GnumarusMessageKey[]) {
        expect(catalog[key].trim().length, `${name}:${key}`).toBeGreaterThan(0);
      }
    }
  });

  it("keeps Arabic strings free of bidi control characters (text direction comes from CSS)", () => {
    for (const key of Object.keys(EN_STRINGS) as GnumarusMessageKey[]) {
      expect(AR_STRINGS[key], key).not.toMatch(/[\u202A-\u202E\u2066-\u2069]/);
    }
  });

  it("keeps interpolation placeholders identical in every locale", () => {
    const placeholders = (text: string): string[] =>
      [...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();
    for (const key of Object.keys(EN_STRINGS) as GnumarusMessageKey[]) {
      expect(placeholders(PT_BR_STRINGS[key])).toEqual(placeholders(EN_STRINGS[key]));
      expect(placeholders(ES_STRINGS[key])).toEqual(placeholders(EN_STRINGS[key]));
      expect(placeholders(FR_STRINGS[key])).toEqual(placeholders(EN_STRINGS[key]));
      expect(placeholders(DE_STRINGS[key])).toEqual(placeholders(EN_STRINGS[key]));
      expect(placeholders(IT_STRINGS[key])).toEqual(placeholders(EN_STRINGS[key]));
      expect(placeholders(UK_STRINGS[key])).toEqual(placeholders(EN_STRINGS[key]));
      expect(placeholders(RU_STRINGS[key])).toEqual(placeholders(EN_STRINGS[key]));
      expect(placeholders(ZH_HANS_STRINGS[key])).toEqual(placeholders(EN_STRINGS[key]));
      expect(placeholders(JA_STRINGS[key])).toEqual(placeholders(EN_STRINGS[key]));
      expect(placeholders(KO_STRINGS[key])).toEqual(placeholders(EN_STRINGS[key]));
      expect(placeholders(AR_STRINGS[key])).toEqual(placeholders(EN_STRINGS[key]));
      expect(placeholders(HI_STRINGS[key])).toEqual(placeholders(EN_STRINGS[key]));
    }
  });

  it("provides the browser zoom warning strings with the exact English acknowledgment label", () => {
    expect(EN_STRINGS["dialog.browserZoomTitle"]).toBe("Browser zoom warning");
    expect(EN_STRINGS["status.browserZoomWarning"]).toContain("100%");
    expect(EN_STRINGS["status.browserZoomWarning"]).toContain("canvas quality");
    expect(EN_STRINGS["btn.browserZoomAck"]).toBe("I'm aware of the consequences");
    expect(PT_BR_STRINGS["btn.browserZoomAck"]).toBe("Estou ciente das consequências");
  });

  it("translates the entire browser zoom warning in every non-English catalog", () => {
    const catalogs: Array<Record<GnumarusMessageKey, string>> = [
      PT_BR_STRINGS,
      ES_STRINGS,
      FR_STRINGS,
      DE_STRINGS,
      IT_STRINGS,
      UK_STRINGS,
      RU_STRINGS,
      ZH_HANS_STRINGS,
      JA_STRINGS,
      KO_STRINGS,
      AR_STRINGS,
      HI_STRINGS,
    ];
    for (const catalog of catalogs) {
      expect(catalog["dialog.browserZoomTitle"]).not.toBe(EN_STRINGS["dialog.browserZoomTitle"]);
      expect(catalog["status.browserZoomWarning"]).not.toBe(EN_STRINGS["status.browserZoomWarning"]);
      expect(catalog["btn.browserZoomAck"]).not.toBe(EN_STRINGS["btn.browserZoomAck"]);
    }
  });

  it("translates the active locale with interpolation", () => {
    setActiveLocale("en");
    expect(tr("locale.language")).toBe("Language");
    expect(tr("locale.spanish")).toBe("Español (Latinoamérica)");
    expect(tr("locale.french")).toBe("Français");
    expect(tr("locale.german")).toBe("Deutsch");
    expect(tr("locale.italian")).toBe("Italiano");
    expect(tr("locale.ukrainian")).toBe("Українська");
    expect(tr("locale.russian")).toBe("Русский");
    expect(tr("locale.chineseSimplified")).toBe("简体中文");
    expect(tr("locale.japanese")).toBe("日本語");
    expect(tr("locale.korean")).toBe("한국어");
    expect(tr("locale.arabic")).toBe("العربية");
    expect(tr("locale.hindi")).toBe("हिन्दी");
    expect(tr("status.language", { value: "English" })).toBe("Language: English");
    setActiveLocale("pt-BR");
    expect(tr("locale.language")).toBe("Idioma");
    expect(tr("locale.spanish")).toBe("Español (Latinoamérica)");
    expect(tr("status.language", { value: "Português (Brasil)" })).toBe("Idioma: Português (Brasil)");
    setActiveLocale("es");
    expect(tr("locale.language")).toBe("Idioma");
    expect(tr("locale.system")).toBe("Sistema (navegador)");
    expect(tr("status.language", { value: "Español (Latinoamérica)" })).toBe(
      "Idioma: Español (Latinoamérica)",
    );
    setActiveLocale("fr");
    expect(tr("locale.language")).toBe("Langue");
    expect(tr("locale.system")).toBe("Système (navigateur)");
    expect(tr("locale.french")).toBe("Français");
    expect(tr("status.language", { value: "Français" })).toBe("Langue : Français");
    setActiveLocale("de");
    expect(tr("locale.language")).toBe("Sprache");
    expect(tr("locale.system")).toBe("System (Browser)");
    expect(tr("locale.german")).toBe("Deutsch");
    expect(tr("status.language", { value: "Deutsch" })).toBe("Sprache: Deutsch");
    setActiveLocale("it");
    expect(tr("locale.language")).toBe("Lingua");
    expect(tr("locale.system")).toBe("Sistema (browser)");
    expect(tr("locale.italian")).toBe("Italiano");
    expect(tr("status.language", { value: "Italiano" })).toBe("Lingua: Italiano");
    setActiveLocale("uk");
    expect(tr("locale.language")).toBe("Мова");
    expect(tr("locale.system")).toBe("Система (браузер)");
    expect(tr("locale.ukrainian")).toBe("Українська");
    expect(tr("status.language", { value: "Українська" })).toBe("Мова: Українська");
    setActiveLocale("ru");
    expect(tr("locale.language")).toBe("Язык");
    expect(tr("locale.system")).toBe("Системный (браузер)");
    expect(tr("locale.russian")).toBe("Русский");
    expect(tr("status.language", { value: "Русский" })).toBe("Язык: Русский");
    setActiveLocale("zh-Hans");
    expect(tr("locale.language")).toBe("语言");
    expect(tr("locale.system")).toBe("跟随系统（浏览器）");
    expect(tr("locale.chineseSimplified")).toBe("简体中文");
    expect(tr("status.language", { value: "简体中文" })).toBe("语言：简体中文");
    setActiveLocale("ja");
    expect(tr("locale.language")).toBe("言語");
    expect(tr("locale.system")).toBe("システム（ブラウザ）");
    expect(tr("locale.japanese")).toBe("日本語");
    expect(tr("status.language", { value: "日本語" })).toBe("言語: 日本語");
    setActiveLocale("ko");
    expect(tr("locale.language")).toBe("언어");
    expect(tr("locale.system")).toBe("시스템 (브라우저)");
    expect(tr("locale.korean")).toBe("한국어");
    expect(tr("status.language", { value: "한국어" })).toBe("언어: 한국어");
    setActiveLocale("ar");
    expect(tr("locale.language")).toBe("اللغة");
    expect(tr("locale.system")).toBe("النظام (المتصفح)");
    expect(tr("locale.arabic")).toBe("العربية");
    expect(tr("status.language", { value: "العربية" })).toBe("اللغة: العربية");
    setActiveLocale("hi");
    expect(tr("locale.language")).toBe("भाषा");
    expect(tr("locale.system")).toBe("सिस्टम (ब्राउज़र)");
    expect(tr("locale.hindi")).toBe("हिन्दी");
    expect(tr("status.language", { value: "हिन्दी" })).toBe("भाषा: हिन्दी");
    setActiveLocale("en");
  });

  it("localizes named-animation validation errors in every locale", () => {
    const messageOf = (run: () => void): string => {
      try {
        run();
      } catch (error) {
        return error instanceof Error ? error.message : String(error);
      }
      return "";
    };
    setActiveLocale("en");
    expect(messageOf(() => parseNamedAnimationFrames("1,9", 2))).toBe(
      "Frame 9 does not exist: this project has 2 frames.",
    );
    expect(messageOf(() => parseFrameList("", 2))).toBe("Frame list is empty: use 1,3-5,7.");
    setActiveLocale("pt-BR");
    expect(messageOf(() => parseNamedAnimationFrames("1,9", 2))).toBe(
      "O quadro 9 não existe: este projeto tem 2 quadros.",
    );
    expect(messageOf(() => parseNamedAnimationFrames("2", 1))).toBe(
      "O quadro 2 não existe: este projeto tem 1 quadro.",
    );
    expect(messageOf(() => parseFrameList("", 2))).toBe("A lista de quadros está vazia: use 1,3-5,7.");
    expect(messageOf(() => parseFrameList("3-1", 4))).toBe(
      "Intervalo inválido \"3-1\": o fim do intervalo vem antes do início.",
    );
    setActiveLocale("es");
    expect(messageOf(() => parseNamedAnimationFrames("1,9", 2))).toBe(
      "El fotograma 9 no existe: este proyecto tiene 2 fotogramas.",
    );
    expect(messageOf(() => parseNamedAnimationFrames("2", 1))).toBe(
      "El fotograma 2 no existe: este proyecto tiene 1 fotograma.",
    );
    expect(messageOf(() => parseFrameList("", 2))).toBe(
      "La lista de fotogramas está vacía: usa 1,3-5,7.",
    );
    expect(messageOf(() => parseFrameList("3-1", 4))).toBe(
      "Rango no válido \"3-1\": el fin del rango está antes que el inicio.",
    );
    setActiveLocale("fr");
    expect(messageOf(() => parseNamedAnimationFrames("1,9", 2))).toBe(
      "L'image 9 n'existe pas : ce projet possède 2 images.",
    );
    expect(messageOf(() => parseNamedAnimationFrames("2", 1))).toBe(
      "L'image 2 n'existe pas : ce projet possède 1 image.",
    );
    expect(messageOf(() => parseFrameList("", 2))).toBe(
      "La liste d'images est vide : utilisez 1,3-5,7.",
    );
    expect(messageOf(() => parseFrameList("3-1", 4))).toBe(
      "Plage « 3-1 » non valide : la fin de la plage précède son début.",
    );
    setActiveLocale("de");
    expect(messageOf(() => parseNamedAnimationFrames("1,9", 2))).toBe(
      "Bild 9 existiert nicht: Dieses Projekt hat 2 Bilder.",
    );
    expect(messageOf(() => parseNamedAnimationFrames("2", 1))).toBe(
      "Bild 2 existiert nicht: Dieses Projekt hat 1 Bild.",
    );
    expect(messageOf(() => parseFrameList("", 2))).toBe(
      "Die Bilderliste ist leer: Verwenden Sie 1,3-5,7.",
    );
    expect(messageOf(() => parseFrameList("3-1", 4))).toBe(
      "Ungültiger Bereich „3-1“: Das Bereichsende liegt vor dem Anfang.",
    );
    setActiveLocale("it");
    expect(messageOf(() => parseNamedAnimationFrames("1,9", 2))).toBe(
      "Il fotogramma 9 non esiste: questo progetto ha 2 fotogrammi.",
    );
    expect(messageOf(() => parseNamedAnimationFrames("2", 1))).toBe(
      "Il fotogramma 2 non esiste: questo progetto ha 1 fotogramma.",
    );
    expect(messageOf(() => parseFrameList("", 2))).toBe(
      "L'elenco dei fotogrammi è vuoto: usa 1,3-5,7.",
    );
    expect(messageOf(() => parseFrameList("3-1", 4))).toBe(
      "Intervallo non valido \"3-1\": la fine dell'intervallo precede l'inizio.",
    );
    setActiveLocale("uk");
    expect(messageOf(() => parseNamedAnimationFrames("1,9", 2))).toBe(
      "Кадру 9 не існує: у цьому проєкті 2 кадрів.",
    );
    expect(messageOf(() => parseNamedAnimationFrames("2", 1))).toBe(
      "Кадру 2 не існує: у цьому проєкті 1 кадр.",
    );
    expect(messageOf(() => parseFrameList("", 2))).toBe(
      "Список кадрів порожній: використайте 1,3-5,7.",
    );
    expect(messageOf(() => parseFrameList("3-1", 4))).toBe(
      "Неприпустимий діапазон «3-1»: кінець діапазону стоїть перед його початком.",
    );
    setActiveLocale("ru");
    expect(messageOf(() => parseNamedAnimationFrames("1,9", 2))).toBe(
      "Кадр 9 не существует: в этом проекте всего 2 кадров.",
    );
    expect(messageOf(() => parseNamedAnimationFrames("2", 1))).toBe(
      "Кадр 2 не существует: в этом проекте всего 1 кадр.",
    );
    expect(messageOf(() => parseFrameList("", 2))).toBe(
      "Список кадров пуст: используйте 1,3-5,7.",
    );
    expect(messageOf(() => parseFrameList("3-1", 4))).toBe(
      "Неверный диапазон «3-1»: конец диапазона стоит перед началом.",
    );
    setActiveLocale("zh-Hans");
    expect(messageOf(() => parseNamedAnimationFrames("1,9", 2))).toBe(
      "帧 9 不存在：此项目只有 2 帧。",
    );
    expect(messageOf(() => parseNamedAnimationFrames("2", 1))).toBe(
      "帧 2 不存在：此项目只有 1 帧。",
    );
    expect(messageOf(() => parseFrameList("", 2))).toBe(
      "帧列表为空：请使用 1,3-5,7。",
    );
    expect(messageOf(() => parseFrameList("3-1", 4))).toBe(
      "无效的范围“3-1”：范围结束早于开始。",
    );
    setActiveLocale("ja");
    expect(messageOf(() => parseNamedAnimationFrames("1,9", 2))).toBe(
      "フレーム 9 は存在しません：このプロジェクトのフレーム数は 2 です。",
    );
    expect(messageOf(() => parseNamedAnimationFrames("2", 1))).toBe(
      "フレーム 2 は存在しません：このプロジェクトのフレーム数は 1 です。",
    );
    expect(messageOf(() => parseFrameList("", 2))).toBe(
      "フレームリストが空です：「1,3-5,7」を使用してください。",
    );
    expect(messageOf(() => parseFrameList("3-1", 4))).toBe(
      "範囲「3-1」が無効です：範囲の終了が開始より前になっています。",
    );
    setActiveLocale("ko");
    expect(messageOf(() => parseNamedAnimationFrames("1,9", 2))).toBe(
      "프레임 9이(가) 없습니다: 이 프로젝트에는 프레임이 2개 있습니다.",
    );
    expect(messageOf(() => parseNamedAnimationFrames("2", 1))).toBe(
      "프레임 2이(가) 없습니다: 이 프로젝트에는 프레임이 1개 있습니다.",
    );
    expect(messageOf(() => parseFrameList("", 2))).toBe(
      "프레임 목록이 비어 있습니다: 1,3-5,7 형식을 사용하세요.",
    );
    expect(messageOf(() => parseFrameList("3-1", 4))).toBe(
      "잘못된 범위 \"3-1\": 범위 끝이 시작보다 앞에 있습니다.",
    );
    setActiveLocale("ar");
    expect(messageOf(() => parseNamedAnimationFrames("1,9", 2))).toBe(
      "الإطار 9 غير موجود: هذا المشروع يحتوي على 2 من الإطارات.",
    );
    expect(messageOf(() => parseNamedAnimationFrames("2", 1))).toBe(
      "الإطار 2 غير موجود: هذا المشروع يحتوي على 1 إطار.",
    );
    expect(messageOf(() => parseFrameList("", 2))).toBe(
      "قائمة الإطارات فارغة: استخدم 1,3-5,7.",
    );
    expect(messageOf(() => parseFrameList("3-1", 4))).toBe(
      "نطاق غير صالح \"3-1\": نهاية النطاق تأتي قبل بدايته.",
    );
    setActiveLocale("hi");
    expect(messageOf(() => parseNamedAnimationFrames("1,9", 2))).toBe(
      "फ़्रेम 9 मौजूद नहीं है: इस प्रोजेक्ट में 2 फ़्रेम हैं।",
    );
    expect(messageOf(() => parseNamedAnimationFrames("2", 1))).toBe(
      "फ़्रेम 2 मौजूद नहीं है: इस प्रोजेक्ट में 1 फ़्रेम है।",
    );
    expect(messageOf(() => parseFrameList("", 2))).toBe(
      "फ़्रेम सूची खाली है: 1,3-5,7 का उपयोग करें।",
    );
    expect(messageOf(() => parseFrameList("3-1", 4))).toBe(
      "अमान्य श्रेणी \"3-1\": श्रेणी का अंत उसके आरंभ से पहले है।",
    );
    setActiveLocale("en");
  });

  it("covers every dynamically built filter, assistant and transform key", () => {
    const covered = (key: string): void => {
      expect(key in EN_STRINGS).toBe(true);
      expect(key in PT_BR_STRINGS).toBe(true);
      expect(key in ES_STRINGS).toBe(true);
      expect(key in FR_STRINGS).toBe(true);
      expect(key in DE_STRINGS).toBe(true);
      expect(key in IT_STRINGS).toBe(true);
      expect(key in UK_STRINGS).toBe(true);
      expect(key in RU_STRINGS).toBe(true);
      expect(key in ZH_HANS_STRINGS).toBe(true);
      expect(key in JA_STRINGS).toBe(true);
      expect(key in KO_STRINGS).toBe(true);
      expect(key in AR_STRINGS).toBe(true);
      expect(key in HI_STRINGS).toBe(true);
    };
    for (const def of GNUMARUS_FILTERS) {
      covered(`filter.${def.id}`);
      covered(`filter.${def.id}Hint`);
      covered(`filter.theme.${def.theme}`);
      for (const param of def.params) {
        covered(`filter.${def.id}.${param.key}`);
        covered(`filter.${def.id}.${param.key}Hint`);
        for (const option of param.options ?? []) {
          covered(`filter.opt.${option.value}`);
        }
      }
    }
    for (const type of GNUMARUS_ASSISTANT_TYPES) {
      covered(`tool.assistantKind.${type}`);
    }
    // One-aspect diffs surface every transform kind the history names.
    const base: GnumarusLayerTransform = {
      x: 0, y: 0, rotation: 0, flipX: false, flipY: false,
      scaleX: 1, scaleY: 1, skewX: 0, skewY: 0, rotationX: 0, rotationY: 0,
    };
    const variants: GnumarusLayerTransform[] = [
      { ...base, x: 1 },
      { ...base, rotation: 1 },
      { ...base, flipX: true },
      { ...base, flipY: true },
      { ...base, scaleX: 2 },
      { ...base, skewX: 1 },
      { ...base, skewY: 1 },
      { ...base, rotationX: 1 },
      { ...base, rotationY: 1 },
    ];
    const kinds = new Set<string>();
    for (const variant of variants) {
      for (const kind of cellTransformKinds(base, variant)) {
        kinds.add(kind);
      }
    }
    expect(kinds.size).toBeGreaterThan(0);
    for (const kind of kinds) {
      covered(`history.cellTransformKind.${kind}`);
    }
  });
});
