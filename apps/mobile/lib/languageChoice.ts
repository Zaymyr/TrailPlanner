import type { Locale } from './localeRegistry';

type LanguageQuestionState = {
  /** A language was already picked on this device. */
  hasChosenLocale: boolean;
  /** No account nor guest session was stored on the device when the app opened. */
  launchedWithoutSession: boolean;
  /** Session read and update check finished, so no restart interrupts the choice. */
  startupFinished: boolean;
};

/**
 * The language is asked once, as the first screen of a first launch. People who already
 * use the app keep the language they see, even if they never picked it themselves.
 */
export const shouldAskLanguage = ({
  hasChosenLocale,
  launchedWithoutSession,
  startupFinished,
}: LanguageQuestionState): boolean => startupFinished && launchedWithoutSession && !hasChosenLocale;

/** The phone language first, then the others in the registry order. */
export const orderLanguageChoices = <Option extends { code: Locale }>(
  options: readonly Option[],
  suggestedLocale: Locale,
): Option[] => [
  ...options.filter((option) => option.code === suggestedLocale),
  ...options.filter((option) => option.code !== suggestedLocale),
];
