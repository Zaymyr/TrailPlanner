/**
 * Single source of truth for the languages the product can be displayed in.
 *
 * Adding a language:
 *   1. add one entry to `LOCALE_DEFINITIONS` below;
 *   2. add one dictionary file per app (`apps/web/locales/<code>.ts`,
 *      `apps/mobile/locales/<code>.ts`) and register it where the app builds its
 *      dictionaries. The dictionary may be partial: missing texts fall back to
 *      `FALLBACK_LOCALE`, then to `REFERENCE_LOCALE`.
 *
 * Everything else (the `Locale` type, the language picker, stored-preference
 * validation, device-language matching) derives from this file.
 */

export type LocaleDefinition = {
  /** Native name shown in the language picker, never translated. */
  label: string;
  /** Short badge shown next to the native name. */
  shortLabel: string;
  /** BCP 47 tag used for `Intl` date and number formatting. */
  intlTag: string;
  /** BCP 47 tag advertised to search engines (`hreflang`, `Content-Language`). */
  languageTag: string;
  /** Open Graph locale (`og:locale`). */
  ogLocale: string;
};

export const LOCALE_DEFINITIONS = {
  fr: { label: 'Français', shortLabel: 'FR', intlTag: 'fr-FR', languageTag: 'fr-FR', ogLocale: 'fr_FR' },
  en: { label: 'English', shortLabel: 'EN', intlTag: 'en-GB', languageTag: 'en-US', ogLocale: 'en_US' },
} as const satisfies Record<string, LocaleDefinition>;

export type Locale = keyof typeof LOCALE_DEFINITIONS;

/** The dictionary every text is first written in; always complete. */
export const REFERENCE_LOCALE = 'fr' satisfies Locale;

/** Tried before the reference locale when a language misses a text. */
export const FALLBACK_LOCALE = 'en' satisfies Locale;

export type LocaleOption<Code extends string = Locale> = LocaleDefinition & { code: Code };

export type LocaleRegistry<Code extends string> = {
  locales: readonly Code[];
  options: ReadonlyArray<LocaleOption<Code>>;
  referenceLocale: Code;
  fallbackLocale: Code;
  isLocale: (value: unknown) => value is Code;
  definition: (locale: Code) => LocaleDefinition;
  /** Maps a BCP 47 tag (`fr-CA`, `en_US`, `EN`) to a supported language, if any. */
  match: (tag: string | null | undefined) => Code | undefined;
  /** First supported language among the candidates, else `defaultLocale`. */
  resolve: (candidates: ReadonlyArray<string | null | undefined>, defaultLocale: Code) => Code;
  /** Languages to read a text from, in order: the language itself, the fallback, the reference. */
  fallbackChain: (locale: Code) => Code[];
};

/**
 * Builds the helpers for a set of languages. The app uses the instance exported
 * below; tests build their own to prove a language can be added without touching
 * anything else.
 */
export function createLocaleRegistry<Code extends string>(
  definitions: Record<Code, LocaleDefinition>,
  config: { referenceLocale: Code; fallbackLocale: Code },
): LocaleRegistry<Code> {
  const locales = Object.keys(definitions) as Code[];
  const known = new Set<string>(locales);

  const isLocale = (value: unknown): value is Code => typeof value === 'string' && known.has(value);

  const match = (tag: string | null | undefined): Code | undefined => {
    if (!tag) return undefined;
    const normalized = tag.trim().toLowerCase().replace(/_/g, '-');
    if (isLocale(normalized)) return normalized;
    const language = normalized.split('-')[0];
    return isLocale(language) ? language : undefined;
  };

  return {
    locales,
    options: locales.map((code) => ({ code, ...definitions[code] })),
    referenceLocale: config.referenceLocale,
    fallbackLocale: config.fallbackLocale,
    isLocale,
    definition: (locale) => definitions[locale],
    match,
    resolve: (candidates, defaultLocale) => {
      for (const candidate of candidates) {
        const matched = match(candidate);
        if (matched) return matched;
      }
      return defaultLocale;
    },
    fallbackChain: (locale) => [...new Set([locale, config.fallbackLocale, config.referenceLocale])],
  };
}

export const localeRegistry = createLocaleRegistry<Locale>(LOCALE_DEFINITIONS, {
  referenceLocale: REFERENCE_LOCALE,
  fallbackLocale: FALLBACK_LOCALE,
});

export const SUPPORTED_LOCALES: readonly Locale[] = localeRegistry.locales;
export const LOCALE_OPTIONS: ReadonlyArray<LocaleOption> = localeRegistry.options;
export const isLocale = localeRegistry.isLocale;
export const matchLocale = localeRegistry.match;
export const getLocaleDefinition = localeRegistry.definition;

// ─── Dictionaries ────────────────────────────────────────────────────────────

/** A dictionary where any text may be missing. Lists are replaced as a whole. */
export type PartialDictionary<T> = T extends ReadonlyArray<unknown>
  ? T
  : T extends object
    ? { [Key in keyof T]?: PartialDictionary<T[Key]> }
    : T;

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * Returns `base` with every text present in `override` replaced. Objects merge
 * key by key; lists and texts are taken whole, so a translated list never mixes
 * with the items of another language.
 */
export function mergeDictionary<T>(base: T, override: PartialDictionary<T> | undefined): T {
  if (override === undefined || override === null) return base;
  if (!isPlainObject(base) || !isPlainObject(override)) return override as T;

  const merged: Record<string, unknown> = { ...base };
  for (const key of Object.keys(override)) {
    const value = (override as Record<string, unknown>)[key];
    if (value === undefined) continue;
    merged[key] = mergeDictionary(merged[key], value as PartialDictionary<unknown>);
  }
  return merged as T;
}

/** What an app hands over: a complete reference dictionary, the others possibly partial. */
export type LocaleDictionaries<Code extends string, Reference extends Code, T> = Record<Reference, T> &
  Record<Exclude<Code, Reference>, PartialDictionary<T>>;

/**
 * Resolves one complete dictionary per language by layering each language over
 * its fallback chain, so an incomplete language still renders every text.
 */
export function buildLocaleTranslations<Code extends string, T>(
  registry: LocaleRegistry<Code>,
  dictionaries: Record<Code, PartialDictionary<T>>,
): Record<Code, T> {
  const reference = dictionaries[registry.referenceLocale] as T;
  const resolved = {} as Record<Code, T>;

  for (const locale of registry.locales) {
    // Weakest layer first, the language itself last so its own texts always win.
    const layers = registry.fallbackChain(locale).reverse();
    resolved[locale] = layers.reduce<T>((dictionary, layer) => mergeDictionary(dictionary, dictionaries[layer]), reference);
  }

  return resolved;
}
