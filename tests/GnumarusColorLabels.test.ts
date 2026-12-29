import { describe, expect, it } from "vitest";
import { GNUMARUS_COLOR_MODELS } from "../src/color/GnumarusColorModels";
import { COLOR_AXIS_KEYS } from "../src/color/GnumarusColorPicker";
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

describe("color picker labels", () => {
  it("maps every model axis label to a catalog key", () => {
    const labels = new Set<string>();
    for (const model of GNUMARUS_COLOR_MODELS) {
      for (const axis of model.axes) {
        labels.add(axis.label);
      }
    }
    expect(labels.size).toBeGreaterThan(0);
    for (const label of labels) {
      const key = COLOR_AXIS_KEYS[label];
      expect(key, `axis label "${label}"`).toBeDefined();
      if (key !== undefined) {
        expect(PT_BR_STRINGS[key].trim().length).toBeGreaterThan(0);
      }
    }
  });

  it("localizes sampler labels with full text in every catalog", () => {
    expect(EN_STRINGS["color.samplerRybDisc"]).toBe("RYB circle + value bar");
    expect(PT_BR_STRINGS["color.samplerRybDisc"]).toBe("Círculo RYB + barra de valor");
    const catalogs = {
      "pt-BR": PT_BR_STRINGS,
      es: ES_STRINGS,
      fr: FR_STRINGS,
      de: DE_STRINGS,
      it: IT_STRINGS,
      uk: UK_STRINGS,
      ru: RU_STRINGS,
      "zh-Hans": ZH_HANS_STRINGS,
      ja: JA_STRINGS,
      ko: KO_STRINGS,
      ar: AR_STRINGS,
      hi: HI_STRINGS,
    } as const;
    for (const [name, catalog] of Object.entries(catalogs)) {
      expect(catalog["color.samplerHsvRect"].trim().length, `${name}:samplerHsvRect`).toBeGreaterThan(8);
      expect(catalog["color.samplerRybDisc"].trim().length, `${name}:samplerRybDisc`).toBeGreaterThan(8);
      expect(catalog["color.hsvRect"].trim().length, `${name}:hsvRect`).toBeGreaterThan(5);
    }
  });

  it("localizes harmony labels in every catalog", () => {
    expect(EN_STRINGS["color.harmony"]).toBe("Harmony");
    expect(EN_STRINGS["color.harmonySplitComplementary"]).toBe("Split complementary");
    expect(PT_BR_STRINGS["color.harmony"]).toBe("Harmonia");
    expect(PT_BR_STRINGS["color.harmonySplitComplementary"]).toBe("Complementar dividida");
    const catalogs = {
      "pt-BR": PT_BR_STRINGS,
      es: ES_STRINGS,
      fr: FR_STRINGS,
      de: DE_STRINGS,
      it: IT_STRINGS,
      uk: UK_STRINGS,
      ru: RU_STRINGS,
      "zh-Hans": ZH_HANS_STRINGS,
      ja: JA_STRINGS,
      ko: KO_STRINGS,
      ar: AR_STRINGS,
      hi: HI_STRINGS,
    } as const;
    const keys = [
      "color.harmony",
      "color.harmonyColors",
      "color.harmonyOff",
      "color.harmonyComplementary",
      "color.harmonyAnalogous",
      "color.harmonyTriadic",
      "color.harmonySplitComplementary",
      "color.harmonyTetradic",
      "color.harmonySquare",
      "color.harmonyMonochromatic",
    ] as const;
    for (const [name, catalog] of Object.entries(catalogs)) {
      for (const key of keys) {
        expect(catalog[key].trim().length, `${name}:${key}`).toBeGreaterThan(1);
      }
    }
  });
});
