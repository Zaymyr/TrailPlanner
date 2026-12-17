import type { MarketingEmailConsent } from "../../lib/marketing-email-consent";

/** Screens where the one-time e-mail consent popup never opens (auth, internal, embedded, legal). */
export const EMAIL_CONSENT_PROMPT_HIDDEN_PATH_PREFIXES = [
  "/sign-in",
  "/sign-up",
  "/auth",
  "/forgot-password",
  "/reset-password",
  "/admin",
  "/onboarding",
  "/embed",
  "/render",
  "/legal",
] as const;

export const isEmailConsentPromptHiddenPath = (pathname: string): boolean =>
  EMAIL_CONSENT_PROMPT_HIDDEN_PATH_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));

/** "Plus tard" hides the popup for this browser session only; an answer closes it for good (server side). */
export const EMAIL_CONSENT_PROMPT_SNOOZE_KEY = "pace.emailConsentPrompt.snoozed";

/** Opens only for an identified account that has never been asked and has not consented. */
export const shouldShowEmailConsentPrompt = (input: {
  consent: MarketingEmailConsent | null | undefined;
  pathname: string;
  snoozed: boolean;
}): boolean =>
  Boolean(input.consent) &&
  input.consent?.prompted === false &&
  input.consent.optedIn === false &&
  !input.snoozed &&
  !isEmailConsentPromptHiddenPath(input.pathname);
