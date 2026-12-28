import { describe, expect, it } from 'vitest';
import appConfig from '../app.config';
import { buildLocaleTranslations, LOCALE_OPTIONS, localeRegistry, matchLocale } from './localeRegistry';
import { en } from '../locales/en';
import { fr } from '../locales/fr';
import type { MobileTranslations } from '../locales/types';

describe('mobile language registry', () => {
  it('resolves the existing dictionaries unchanged', () => {
    const translations = buildLocaleTranslations<'fr' | 'en', MobileTranslations>(localeRegistry, { fr, en });

    expect(translations.fr).toEqual(fr);
    expect(translations.en).toEqual(en);
  });

  it('fills a partial language from English, then French', () => {
    const translations = buildLocaleTranslations<'fr' | 'en', MobileTranslations>(localeRegistry, {
      fr,
      en: { common: { save: 'Save' } },
    });

    expect(translations.en.common.save).toBe('Save');
    expect(translations.en.common.cancel).toBe(fr.common.cancel);
  });

  it('keeps the profile tabs in the registry order', () => {
    expect(LOCALE_OPTIONS.map((option) => `${option.shortLabel} ${option.label}`)).toEqual(['FR Français', 'EN English']);
  });

  it('declares every app language to the App Store', () => {
    const { ios } = appConfig({ config: {} } as Parameters<typeof appConfig>[0]);

    expect(ios?.infoPlist?.CFBundleLocalizations).toEqual([...localeRegistry.locales]);
  });

  it('maps the phone language to a supported one', () => {
    expect(matchLocale('fr-BE')).toBe('fr');
    expect(matchLocale('en-AU')).toBe('en');
    expect(matchLocale('de-DE')).toBeUndefined();
  });
});
