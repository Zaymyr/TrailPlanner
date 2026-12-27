import { describe, expect, it } from 'vitest';

import { orderLanguageChoices, shouldAskLanguage } from './languageChoice';
import { LOCALE_OPTIONS } from './localeRegistry';

const firstLaunch = { hasChosenLocale: false, launchedWithoutSession: true, startupFinished: true };

describe('shouldAskLanguage', () => {
  it('asks on a first launch', () => {
    expect(shouldAskLanguage(firstLaunch)).toBe(true);
  });

  it('waits for the session read and the update check', () => {
    expect(shouldAskLanguage({ ...firstLaunch, startupFinished: false })).toBe(false);
  });

  it('never asks again once a language is chosen', () => {
    expect(shouldAskLanguage({ ...firstLaunch, hasChosenLocale: true })).toBe(false);
  });

  it('does not interrupt someone who already uses the app', () => {
    expect(shouldAskLanguage({ ...firstLaunch, launchedWithoutSession: false })).toBe(false);
  });
});

describe('orderLanguageChoices', () => {
  it('puts the phone language first and keeps every other language', () => {
    expect(orderLanguageChoices(LOCALE_OPTIONS, 'en').map((option) => option.code)).toEqual(['en', 'fr']);
    expect(orderLanguageChoices(LOCALE_OPTIONS, 'fr').map((option) => option.code)).toEqual(['fr', 'en']);
  });
});
