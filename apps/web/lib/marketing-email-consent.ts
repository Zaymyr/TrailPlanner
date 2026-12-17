import { z } from "zod";

/**
 * Opt-in consent to marketing e-mails (product updates, new partnerships), stored on
 * `user_profiles` (migration 20261217140000). The database stamps the dates and journals every
 * change in `user_marketing_email_consent_events`; clients only send the boolean and its source.
 */
export const marketingEmailConsentSourceSchema = z.enum(["web_settings", "mobile_settings", "web_prompt", "mobile_prompt"]);
export type MarketingEmailConsentSource = z.infer<typeof marketingEmailConsentSourceSchema>;

export const marketingEmailConsentUpdateSchema = z.object({
  optedIn: z.boolean(),
  source: marketingEmailConsentSourceSchema,
});

export type MarketingEmailConsent = {
  optedIn: boolean;
  optedInAt: string | null;
  optedOutAt: string | null;
  /** The question was already asked (sign-up checkbox, popup or settings): no popup to show. */
  prompted: boolean;
};

const consentRowSchema = z.object({
  marketing_email_opt_in: z.boolean().nullable().optional(),
  marketing_email_opt_in_at: z.string().nullable().optional(),
  marketing_email_opt_out_at: z.string().nullable().optional(),
  marketing_email_prompted_at: z.string().nullable().optional(),
});

const CONSENT_COLUMNS =
  "marketing_email_opt_in,marketing_email_opt_in_at,marketing_email_opt_out_at,marketing_email_prompted_at";

/** Anonymous callers and missing profiles: no consent, and never prompted (guests are not asked). */
export const NO_MARKETING_EMAIL_CONSENT: MarketingEmailConsent = {
  optedIn: false,
  optedInAt: null,
  optedOutAt: null,
  prompted: true,
};

const mapConsentRow = (payload: unknown): MarketingEmailConsent | null => {
  const rows = z.array(consentRowSchema).safeParse(payload);
  if (!rows.success) return null;
  const row = rows.data[0];
  if (!row) return NO_MARKETING_EMAIL_CONSENT;
  const optedIn = row.marketing_email_opt_in === true;
  return {
    optedIn,
    optedInAt: row.marketing_email_opt_in_at ?? null,
    optedOutAt: row.marketing_email_opt_out_at ?? null,
    prompted: optedIn || Boolean(row.marketing_email_prompted_at),
  };
};

type SupabaseRestAccess = { supabaseUrl: string; supabaseKey: string; accessToken: string };

const restHeaders = ({ supabaseKey, accessToken }: SupabaseRestAccess) => ({
  apikey: supabaseKey,
  Authorization: `Bearer ${accessToken}`,
});

/** Reads the caller's consent under RLS. Null when the profile cannot be read (treat as no consent). */
export const fetchMarketingEmailConsent = async (
  access: SupabaseRestAccess & { userId: string }
): Promise<MarketingEmailConsent | null> => {
  const response = await fetch(
    `${access.supabaseUrl}/rest/v1/user_profiles?user_id=eq.${encodeURIComponent(access.userId)}&select=${CONSENT_COLUMNS}&limit=1`,
    { headers: restHeaders(access), cache: "no-store" }
  );
  if (!response.ok) return null;
  return mapConsentRow(await response.json().catch(() => null));
};

/** Writes the caller's consent under RLS (upsert: the profile row may not exist yet). */
export const saveMarketingEmailConsent = async (
  access: SupabaseRestAccess & { userId: string },
  update: z.infer<typeof marketingEmailConsentUpdateSchema>
): Promise<MarketingEmailConsent | null> => {
  const response = await fetch(
    `${access.supabaseUrl}/rest/v1/user_profiles?on_conflict=user_id&select=${CONSENT_COLUMNS}`,
    {
      method: "POST",
      headers: {
        ...restHeaders(access),
        "Content-Type": "application/json",
        Prefer: "resolution=merge-duplicates,return=representation",
      },
      body: JSON.stringify({
        user_id: access.userId,
        marketing_email_opt_in: update.optedIn,
        marketing_email_consent_source: update.source,
        // Any answer (popup "Non merci" included) closes the one-time popup.
        marketing_email_prompted_at: new Date().toISOString(),
      }),
      cache: "no-store",
    }
  );
  if (!response.ok) {
    console.error("Unable to save marketing e-mail consent", response.status, await response.text().catch(() => ""));
    return null;
  }
  return mapConsentRow(await response.json().catch(() => null));
};
