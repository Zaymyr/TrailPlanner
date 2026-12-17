import type { MarketingEmailConsent, MarketingEmailConsentSource } from "../../lib/marketing-email-consent";

/** Shared by the profile toggle and the popup so an answer in one updates the other. */
export const emailConsentQueryKey = (accessToken: string) => ["marketing-email-consent", accessToken] as const;

const requestConsent = async (accessToken: string, init?: RequestInit): Promise<MarketingEmailConsent> => {
  const response = await fetch("/api/account/email-consent", {
    ...init,
    headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`E-mail consent request failed (${response.status})`);
  return (await response.json()) as MarketingEmailConsent;
};

export const fetchEmailConsent = (accessToken: string) => requestConsent(accessToken);

export const saveEmailConsent = (accessToken: string, optedIn: boolean, source: MarketingEmailConsentSource) =>
  requestConsent(accessToken, { method: "PUT", body: JSON.stringify({ optedIn, source }) });
