import { describe, expect, it } from "vitest";
import {
  buildLocaleTranslations,
  createLocaleRegistry,
  formatDistance,
  formatElevation,
  getLocaleDefinition,
  isLocale,
  LOCALE_DEFINITIONS,
  LOCALE_OPTIONS,
  localeRegistry,
  matchLocale,
  mergeDictionary,
  SUPPORTED_LOCALES,
  type LocaleDefinition,
  type PartialDictionary,
} from "@trailplanner/shared";

import { en } from "../locales/en";
import { fr } from "../locales/fr";
import { translations } from "../locales";
import type { Translations } from "../locales/types";

describe("language registry", () => {
  it("lists every language once, the reference first", () => {
    expect(SUPPORTED_LOCALES).toEqual(Object.keys(LOCALE_DEFINITIONS));
    expect(LOCALE_OPTIONS.map((option) => option.code)).toEqual(SUPPORTED_LOCALES);
    expect(localeRegistry.referenceLocale).toBe("fr");
    expect(isLocale("fr")).toBe(true);
    expect(isLocale("de")).toBe(false);
    expect(isLocale(null)).toBe(false);
  });

  it("matches a device or browser tag to a supported language", () => {
    expect(matchLocale("fr-CA")).toBe("fr");
    expect(matchLocale("en_US")).toBe("en");
    expect(matchLocale("EN")).toBe("en");
    expect(matchLocale("de-DE")).toBeUndefined();
    expect(matchLocale(undefined)).toBeUndefined();
    expect(localeRegistry.resolve([null, "de", "en-GB"], "fr")).toBe("en");
    expect(localeRegistry.resolve(["de"], "fr")).toBe("fr");
  });

  it("keeps the existing French and English dictionaries unchanged", () => {
    expect(translations.fr).toEqual(fr);
    expect(translations.en).toEqual(en);
  });
});

describe("adding a third language", () => {
  // A throwaway language with two translated texts: nothing else in the app has
  // to change for it to be offered, displayed and formatted.
  type Code = "fr" | "en" | "es";

  const definitions: Record<Code, LocaleDefinition> = {
    ...LOCALE_DEFINITIONS,
    es: { label: "Español", shortLabel: "ES", intlTag: "es-ES", languageTag: "es-ES", ogLocale: "es_ES" },
  };
  const registry = createLocaleRegistry<Code>(definitions, { referenceLocale: "fr", fallbackLocale: "en" });

  const es: PartialDictionary<Translations> = {
    navigation: { account: "Cuenta", language: "Idioma" },
  };
  const resolved = buildLocaleTranslations<Code, Translations>(registry, { fr, en, es });

  it("appears in the language picker under its own name", () => {
    expect(registry.options.map((option) => `${option.shortLabel} ${option.label}`)).toEqual([
      "FR Français",
      "EN English",
      "ES Español",
    ]);
    expect(registry.isLocale("es")).toBe(true);
    expect(registry.match("es-MX")).toBe("es");
  });

  it("shows its own texts and falls back to English for the rest", () => {
    expect(registry.fallbackChain("es")).toEqual(["es", "en", "fr"]);
    expect(resolved.es.navigation.account).toBe("Cuenta");
    expect(resolved.es.navigation.language).toBe("Idioma");
    expect(resolved.es.navigation.profile).toBe(en.navigation.profile);
    expect(resolved.es.auth).toEqual(en.auth);
  });

  it("falls back to French when English misses a text too", () => {
    const partialEnglish: PartialDictionary<Translations> = { navigation: { account: "Account" } };
    const withGaps = buildLocaleTranslations<Code, Translations>(registry, { fr, en: partialEnglish, es });

    expect(withGaps.es.navigation.account).toBe("Cuenta");
    expect(withGaps.en.navigation.account).toBe("Account");
    expect(withGaps.en.navigation.profile).toBe(fr.navigation.profile);
    expect(withGaps.es.navigation.profile).toBe(fr.navigation.profile);
  });

  it("formats numbers with its own conventions through the registry", () => {
    expect(formatDistance(24.84, { intlTag: registry.definition("es").intlTag })).toBe("24,8 km");
    expect(formatDistance(24.84, { intlTag: getLocaleDefinition("en").intlTag })).toBe("24.8 km");
  });
});

describe("dictionary fallback", () => {
  it("replaces lists as a whole instead of mixing two languages", () => {
    const base = { title: "Titre", items: ["un", "deux", "trois"], nested: { a: "A", b: "B" } };

    expect(mergeDictionary(base, { items: ["one"], nested: { b: "Bee" } })).toEqual({
      title: "Titre",
      items: ["one"],
      nested: { a: "A", b: "Bee" },
    });
    expect(mergeDictionary(base, undefined)).toBe(base);
    expect(base.items).toEqual(["un", "deux", "trois"]);
  });
});

describe("display units", () => {
  const frTag = { intlTag: getLocaleDefinition("fr").intlTag };
  const enTag = { intlTag: getLocaleDefinition("en").intlTag };

  it("keeps kilometres and metres by default", () => {
    expect(formatDistance(42.195, frTag)).toBe("42,2 km");
    expect(formatElevation(1250, enTag)).toBe("1,250 m");
  });

  it("converts for an account set to miles", () => {
    expect(formatDistance(42.195, { ...enTag, unitSystem: "imperial" })).toBe("26.2 mi");
    expect(formatElevation(1000, { ...enTag, unitSystem: "imperial" })).toBe("3,281 ft");
  });
});
