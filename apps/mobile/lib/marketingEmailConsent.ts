import { WEB_API_BASE_URL } from './webApi';

/** Marketing e-mail consent (updates, partnerships), served by the web API `/api/account/email-consent`. */
export type MarketingEmailConsent = {
  optedIn: boolean;
  optedInAt: string | null;
  optedOutAt: string | null;
  /** The question was already asked (sign-up checkbox, popup or settings): no popup to show. */
  prompted: boolean;
};

export type MarketingEmailConsentSource = 'mobile_settings' | 'mobile_prompt';

async function requestConsent(accessToken: string, init?: RequestInit): Promise<MarketingEmailConsent> {
  const response = await fetch(`${WEB_API_BASE_URL}/api/account/email-consent`, {
    ...init,
    headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
  });
  if (!response.ok) throw new Error(`E-mail consent request failed (${response.status})`);
  return (await response.json()) as MarketingEmailConsent;
}

export const fetchMarketingEmailConsent = (accessToken: string) => requestConsent(accessToken);

export const saveMarketingEmailConsent = (
  accessToken: string,
  optedIn: boolean,
  source: MarketingEmailConsentSource = 'mobile_settings',
) =>
  requestConsent(accessToken, {
    method: 'PUT',
    body: JSON.stringify({ optedIn, source }),
  });

/**
 * Auth metadata of an e-mail sign-up: `handle_new_user_profile` turns it into the profile
 * consent, dated by the database. `marketing_email_consent_shown` is always sent: the question
 * was asked by the checkbox, so the consent popup is not shown afterwards.
 */
export const signupConsentMetadata = (optedIn: boolean): Record<string, string> => ({
  marketing_email_consent_shown: 'true',
  ...(optedIn ? { marketing_email_opt_in: 'true', marketing_email_consent_source: 'mobile_signup' } : {}),
});
