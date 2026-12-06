import {
  buildLocaleTranslations,
  localeRegistry,
  type Locale,
  type LocaleDictionaries,
  type REFERENCE_LOCALE,
} from "@trailplanner/shared";

import { en } from "./en";
import { fr } from "./fr";
import type { Translations } from "./types";

/**
 * One dictionary per language of the registry (`@trailplanner/shared`).
 * `fr` is the complete reference. Any other language may be partial: a missing
 * text is read from English, then from French, so a new language can ship
 * before it is fully translated. A language missing from this object does not
 * compile.
 */
const dictionaries: LocaleDictionaries<Locale, typeof REFERENCE_LOCALE, Translations> = {
  fr,
  en,
};

export const translations: Record<Locale, Translations> = buildLocaleTranslations<Locale, Translations>(
  localeRegistry,
  dictionaries,
);
