import { consumeAuthIntent, peekAuthIntent } from './authIntent';
import { PREMIUM_RESUME_VALUE } from './premiumPurchaseFlow';

/**
 * Arriving on the profile with `resume=premium` as an identified account fulfils the
 * stored premium intent: it is cleared at once, before billing is ready (and even when
 * billing never becomes ready), so the post-auth gate cannot send every cold start back
 * to the profile, with the onboarding hidden, for the 24 h the intent lives. Relaunching
 * the purchase stays driven by the screen (`shouldResumePremiumPurchase`).
 *
 * Only a premium intent is cleared: a guest session keeps it, and a newer plan intent is
 * left for `plan/new`. Returns whether an intent was consumed.
 */
export async function consumePremiumIntentOnArrival(input: {
  resumeParam: string | string[] | undefined;
  isAnonymous: boolean;
}): Promise<boolean> {
  const resume = Array.isArray(input.resumeParam) ? input.resumeParam[0] : input.resumeParam;
  if (resume !== PREMIUM_RESUME_VALUE || input.isAnonymous) return false;
  const intent = await peekAuthIntent();
  if (intent?.kind !== 'premium') return false;
  await consumeAuthIntent();
  return true;
}
