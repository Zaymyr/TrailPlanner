import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  buildLocaleTranslations,
  isLocale,
  localeRegistry,
  matchLocale,
  type Locale,
  type LocaleDictionaries,
  type REFERENCE_LOCALE,
} from './localeRegistry';
import { en } from '../locales/en';
import { fr } from '../locales/fr';
import type { MobileTranslations } from '../locales/types';

const LOCALE_STORAGE_KEY = 'trailplanner.locale';

/** Language used when the phone is set to a language the app does not offer. */
const DEVICE_FALLBACK_LOCALE: Locale = 'en';

// One dictionary per language of the registry (`./localeRegistry`). `fr` is
// the complete reference; any other language may be partial and falls back to
// English, then French. A language missing from this object does not compile.
const dictionaries: LocaleDictionaries<Locale, typeof REFERENCE_LOCALE, MobileTranslations> = { fr, en };

/** Every resolved dictionary, for the one screen shown before a language is chosen. */
export const translations: Record<Locale, MobileTranslations> = buildLocaleTranslations<Locale, MobileTranslations>(
  localeRegistry,
  dictionaries,
);

type I18nContextValue = {
  locale: Locale;
  /** The person picked a language on this device (first launch or profile); false while it follows the phone. */
  hasChosenLocale: boolean;
  setLocale: (locale: Locale) => void;
  t: MobileTranslations;
};

const I18nContext = createContext<I18nContextValue | undefined>(undefined);

const resolveDeviceLocale = (): Locale => {
  // Try to use Intl if available (React Native >= 0.70)
  try {
    return matchLocale(Intl.DateTimeFormat().resolvedOptions().locale) ?? DEVICE_FALLBACK_LOCALE;
  } catch {
    return DEVICE_FALLBACK_LOCALE;
  }
};

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>('fr');
  const [hasChosenLocale, setHasChosenLocale] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(LOCALE_STORAGE_KEY)
      .then((stored) => {
        setLocaleState(isLocale(stored) ? stored : resolveDeviceLocale());
        setHasChosenLocale(isLocale(stored));
      })
      .catch(() => setLocaleState(resolveDeviceLocale()))
      .finally(() => setLoaded(true));
  }, []);

  const setLocale = useCallback((newLocale: Locale) => {
    setLocaleState(newLocale);
    setHasChosenLocale(true);
    AsyncStorage.setItem(LOCALE_STORAGE_KEY, newLocale).catch(() => {});
  }, []);

  const t = useMemo(() => translations[locale], [locale]);

  const value = useMemo(
    () => ({ locale, hasChosenLocale, setLocale, t }),
    [hasChosenLocale, locale, setLocale, t],
  );

  // Don't render until locale is resolved to avoid flicker
  if (!loaded) return null;

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used within I18nProvider');
  return ctx;
}
