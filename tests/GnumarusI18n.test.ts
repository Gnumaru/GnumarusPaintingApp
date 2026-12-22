import { describe, expect, it } from "vitest";
import {
  DE_STRINGS,
  EN_STRINGS,
  ES_STRINGS,
  FR_STRINGS,
  IT_STRINGS,
  PT_BR_STRINGS,
  RU_STRINGS,
  UK_STRINGS,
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
    expect(resolveLocale("system", "pt-BR")).toBe("pt-BR");
    expect(resolveLocale("system", "pt-PT")).toBe("pt-BR");
    expect(resolveLocale("system", "pt")).toBe("pt-BR");
    expect(resolveLocale("system", "en-US")).toBe("en");
    expect(resolveLocale("system", "en")).toBe("en");
    expect(resolveLocale("system", "es-ES")).toBe("es");
    expect(resolveLocale("system", "es-MX")).toBe("es");
    expect(resolveLocale("system", "es-419")).toBe("es");
    expect(resolveLocale("system", "es")).toBe("es");
    expect(resolveLocale("system", "ja-JP")).toBe("en");
    expect(resolveLocale("system", "")).toBe("en");
  });

  it("keeps key parity between English, Brazilian Portuguese, Spanish, French, German, Italian, Ukrainian and Russian", () => {
    const enKeys = Object.keys(EN_STRINGS).sort();
    const ptKeys = Object.keys(PT_BR_STRINGS).sort();
    const esKeys = Object.keys(ES_STRINGS).sort();
    const frKeys = Object.keys(FR_STRINGS).sort();
    const deKeys = Object.keys(DE_STRINGS).sort();
    const itKeys = Object.keys(IT_STRINGS).sort();
    const ukKeys = Object.keys(UK_STRINGS).sort();
    const ruKeys = Object.keys(RU_STRINGS).sort();
    expect(ptKeys).toEqual(enKeys);
    expect(esKeys).toEqual(enKeys);
    expect(frKeys).toEqual(enKeys);
    expect(deKeys).toEqual(enKeys);
    expect(itKeys).toEqual(enKeys);
    expect(ukKeys).toEqual(enKeys);
    expect(ruKeys).toEqual(enKeys);
    expect(enKeys.length).toBeGreaterThan(0);
    for (const key of enKeys as GnumarusMessageKey[]) {
      expect(PT_BR_STRINGS[key].trim().length).toBeGreaterThan(0);
      expect(ES_STRINGS[key].trim().length).toBeGreaterThan(0);
      expect(FR_STRINGS[key].trim().length).toBeGreaterThan(0);
      expect(DE_STRINGS[key].trim().length).toBeGreaterThan(0);
      expect(IT_STRINGS[key].trim().length).toBeGreaterThan(0);
      expect(UK_STRINGS[key].trim().length).toBeGreaterThan(0);
      expect(RU_STRINGS[key].trim().length).toBeGreaterThan(0);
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
