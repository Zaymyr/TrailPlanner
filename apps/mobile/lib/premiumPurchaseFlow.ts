export type PremiumPurchaseStatus =
  | 'purchased'
  | 'unverified'
  | 'cancelled'
  | 'unavailable'
  | 'pending'
  | 'already_active'
  | 'account_required';

/** What the screen does once a purchase attempt has ended. */
export type PremiumPurchaseOutcome =
  | 'success'
  | 'verification_failed'
  | 'account_required'
  | 'unavailable_message'
  | 'pending_message'
  | 'silent';

/** RevenueCat purchase error codes the purchase flow tells apart from a generic failure. */
export const REVENUECAT_PRODUCT_ALREADY_PURCHASED_CODE = '6';
export const REVENUECAT_PAYMENT_PENDING_CODE = '20';

/**
 * Maps a purchase status to the single UI reaction. A purchase button never sends the user
 * to the store's subscription management: that stays the job of "Manage my subscription".
 */
export function resolvePurchaseOutcome(status: PremiumPurchaseStatus): PremiumPurchaseOutcome {
  switch (status) {
    case 'purchased':
    case 'already_active':
      // Already active: the store holds the subscription, so the account is simply Premium.
      return 'success';
    case 'unverified':
      return 'verification_failed';
    case 'account_required':
      return 'account_required';
    case 'unavailable':
      return 'unavailable_message';
    case 'pending':
      // The store confirms later and the entitlement syncs then: say so instead of staying silent.
      return 'pending_message';
    case 'cancelled':
      // The user chose it.
      return 'silent';
  }
}

/**
 * A 403 from `purchase-authorization` means "account required" only for an anonymous session. The web
 * route also answers 403 when it cannot confirm an identified account, which is a plain
 * `unavailable` (no intent is stored for it).
 */
export function resolveAuthorizationRefusal(input: {
  status: number | undefined;
  isAnonymous: boolean;
}): 'account_required' | null {
  return input.status === 403 && input.isAnonymous ? 'account_required' : null;
}

export const APPLE_STANDARD_EULA_URL = 'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/';

/** The "(EULA)" mention only makes sense where the link opens Apple's EULA, i.e. on iOS. */
export function resolveTermsOfUseLabel(platformOS: string, labels: { terms: string; eula: string }): string {
  return platformOS === 'ios' ? labels.eula : labels.terms;
}

/** Apple's standard EULA on iOS, the app's own terms everywhere else. */
export function resolveTermsOfUseUrl(platformOS: string, webApiBaseUrl: string): string {
  return platformOS === 'ios' ? APPLE_STANDARD_EULA_URL : `${webApiBaseUrl}/legal/cgu`;
}

export const PREMIUM_RESUME_PARAM = 'resume';
export const PREMIUM_RESUME_VALUE = 'premium';

/**
 * The purchase resumes once, after the account was created: the screen asked for it
 * (`resume=premium`), billing finished loading and the session is no longer anonymous.
 */
export function shouldResumePremiumPurchase(input: {
  resumeParam: string | string[] | undefined;
  billingReady: boolean;
  isAnonymous: boolean;
  alreadyResumed: boolean;
}): boolean {
  const resume = Array.isArray(input.resumeParam) ? input.resumeParam[0] : input.resumeParam;
  return (
    resume === PREMIUM_RESUME_VALUE &&
    input.billingReady &&
    !input.isAnonymous &&
    !input.alreadyResumed
  );
}
