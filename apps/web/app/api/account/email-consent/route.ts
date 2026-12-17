import { NextRequest, NextResponse } from "next/server";

import { checkRateLimitAsync, withSecurityHeaders } from "../../../../lib/http";
import {
  fetchMarketingEmailConsent,
  marketingEmailConsentUpdateSchema,
  NO_MARKETING_EMAIL_CONSENT,
  saveMarketingEmailConsent,
} from "../../../../lib/marketing-email-consent";
import { syncIdentifiedUserToResendContact } from "../../../../lib/resend";
import {
  extractBearerToken,
  fetchSupabaseUser,
  getSupabaseAnonConfig,
  isAnonymousUser,
  type SupabaseUser,
} from "../../../../lib/supabase";

type AuthorizedCaller = {
  user: SupabaseUser;
  access: { supabaseUrl: string; supabaseKey: string; accessToken: string; userId: string };
};

const json = (body: unknown, status = 200) => withSecurityHeaders(NextResponse.json(body, { status }));

const authorize = async (request: NextRequest): Promise<AuthorizedCaller | NextResponse> => {
  const supabaseConfig = getSupabaseAnonConfig();
  if (!supabaseConfig) return json({ message: "Supabase configuration is missing." }, 500);

  const token = extractBearerToken(request.headers.get("authorization"));
  if (!token) return json({ message: "Missing access token." }, 401);

  const user = await fetchSupabaseUser(token, supabaseConfig);
  if (!user) return json({ message: "Invalid session." }, 401);

  return {
    user,
    access: {
      supabaseUrl: supabaseConfig.supabaseUrl,
      supabaseKey: supabaseConfig.supabaseAnonKey,
      accessToken: token,
      userId: user.id,
    },
  };
};

/** Current marketing e-mail consent of the caller. */
export async function GET(request: NextRequest) {
  const caller = await authorize(request);
  if (caller instanceof NextResponse) return caller;

  if (isAnonymousUser(caller.user)) return json(NO_MARKETING_EMAIL_CONSENT);

  const consent = await fetchMarketingEmailConsent(caller.access);
  if (!consent) return json({ message: "Unable to load e-mail preferences." }, 502);

  return json(consent);
}

/**
 * Gives or withdraws consent. The database stamps the date and journals the change; the Resend
 * contact is then aligned (re-subscribed only here, on an explicit opt-in).
 */
export async function PUT(request: NextRequest) {
  const caller = await authorize(request);
  if (caller instanceof NextResponse) return caller;

  if (isAnonymousUser(caller.user)) {
    return json({ message: "An account with an e-mail address is required." }, 403);
  }

  const parsed = marketingEmailConsentUpdateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return json({ message: "Invalid e-mail preferences." }, 400);

  const rateLimit = await checkRateLimitAsync(`email-consent:${caller.user.id}`, 10, 60_000);
  if (!rateLimit.allowed) {
    return json({ message: "Too many requests.", retryAfter: rateLimit.retryAfter }, 429);
  }

  const consent = await saveMarketingEmailConsent(caller.access, parsed.data);
  if (!consent) return json({ message: "Unable to save e-mail preferences." }, 502);

  // The consent is saved even if Resend is unreachable: the next session sync will at least
  // unsubscribe a withdrawn contact.
  const resend = await syncIdentifiedUserToResendContact(caller.user, { optedIn: consent.optedIn, explicit: true }).catch(
    (error: unknown) => ({ status: "failed" as const, message: error instanceof Error ? error.message : "Resend error" })
  );
  if (resend.status === "failed") {
    console.error("Unable to align Resend contact after consent change", { userId: caller.user.id, message: resend.message });
  }

  return json(consent);
}
