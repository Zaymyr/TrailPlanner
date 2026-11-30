export const PLAN_OFFER_SNOOZE_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Whether the optional "Envie d'aller plus loin ?" plan offer may appear on a
 * Livret coureur. It never competes with a guide or with the first reading:
 * - `openCount` counts the openings of this race's livret, the current one
 *   included: the first opening never shows it;
 * - a session where the guided tour was shown never shows it;
 * - "Plus tard" (`dismissedAt`, epoch ms) hides it for 7 days for that race.
 */
export function shouldShowPlanOffer(input: {
  openCount: number;
  tourShownThisSession: boolean;
  dismissedAt: number | null;
  now: number;
}): boolean {
  if (input.tourShownThisSession) return false;
  if (input.openCount < 2) return false;
  if (input.dismissedAt !== null && input.now - input.dismissedAt < PLAN_OFFER_SNOOZE_MS) return false;
  return true;
}
