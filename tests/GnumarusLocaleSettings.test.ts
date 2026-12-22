import { describe, expect, it } from "vitest";
import {
  DEFAULT_LOCALE_SETTINGS,
  LOCALE_SETTINGS_STORAGE_KEY,
  parseLocaleSetting,
  parseLocaleSettings,
  serializeLocaleSettings,
  GnumarusLocaleSettingsError,
} from "../src/settings/GnumarusLocaleSettings";

describe("GnumarusLocaleSettings", () => {
  it("defaults to the system language", () => {
    expect(DEFAULT_LOCALE_SETTINGS).toEqual({ locale: "system" });
    expect(LOCALE_SETTINGS_STORAGE_KEY).toBe("gnumarus.settings.locale.v1");
  });

  it("parses concrete locales with a system fallback", () => {
    expect(parseLocaleSetting("en")).toBe("en");
    expect(parseLocaleSetting("pt-BR")).toBe("pt-BR");
    expect(parseLocaleSetting("es")).toBe("es");
    expect(parseLocaleSetting("fr")).toBe("fr");
    expect(parseLocaleSetting("de")).toBe("de");
    expect(parseLocaleSetting("it")).toBe("it");
    expect(parseLocaleSetting("uk")).toBe("uk");
    expect(parseLocaleSetting("ru")).toBe("ru");
    expect(parseLocaleSetting("zh-Hans")).toBe("zh-Hans");
    expect(parseLocaleSetting("ja")).toBe("ja");
    expect(parseLocaleSetting("ko")).toBe("ko");
    expect(parseLocaleSetting("ar")).toBe("ar");
    expect(parseLocaleSetting("hi")).toBe("hi");
    expect(parseLocaleSetting("system")).toBe("system");
    expect(parseLocaleSetting("ta")).toBe("system");
    expect(parseLocaleSetting(undefined)).toBe("system");
    expect(parseLocaleSetting(42)).toBe("system");
  });

  it("round-trips settings and rejects invalid payloads", () => {
    expect(parseLocaleSettings(serializeLocaleSettings({ locale: "pt-BR" }))).toEqual({ locale: "pt-BR" });
    expect(parseLocaleSettings(serializeLocaleSettings({ locale: "es" }))).toEqual({ locale: "es" });
    expect(parseLocaleSettings(serializeLocaleSettings({ locale: "fr" }))).toEqual({ locale: "fr" });
    expect(parseLocaleSettings(serializeLocaleSettings({ locale: "de" }))).toEqual({ locale: "de" });
    expect(parseLocaleSettings(serializeLocaleSettings({ locale: "it" }))).toEqual({ locale: "it" });
    expect(parseLocaleSettings(serializeLocaleSettings({ locale: "uk" }))).toEqual({ locale: "uk" });
    expect(parseLocaleSettings(serializeLocaleSettings({ locale: "ru" }))).toEqual({ locale: "ru" });
    expect(parseLocaleSettings(serializeLocaleSettings({ locale: "zh-Hans" }))).toEqual({
      locale: "zh-Hans",
    });
    expect(parseLocaleSettings(serializeLocaleSettings({ locale: "ja" }))).toEqual({ locale: "ja" });
    expect(parseLocaleSettings(serializeLocaleSettings({ locale: "ko" }))).toEqual({ locale: "ko" });
    expect(parseLocaleSettings(serializeLocaleSettings({ locale: "ar" }))).toEqual({ locale: "ar" });
    expect(parseLocaleSettings(serializeLocaleSettings({ locale: "hi" }))).toEqual({ locale: "hi" });
    expect(parseLocaleSettings(serializeLocaleSettings(DEFAULT_LOCALE_SETTINGS))).toEqual(
      DEFAULT_LOCALE_SETTINGS,
    );
    expect(() => parseLocaleSettings("not json")).toThrow(GnumarusLocaleSettingsError);
    expect(() => parseLocaleSettings("[]")).toThrow(GnumarusLocaleSettingsError);
    expect(() => parseLocaleSettings(JSON.stringify({}))).toThrow(GnumarusLocaleSettingsError);
    expect(() => parseLocaleSettings(JSON.stringify({ locale: 7 }))).toThrow(GnumarusLocaleSettingsError);
  });
});
