import { describe, expect, it } from 'vitest';

import {
  APPLE_STANDARD_EULA_URL,
  resolvePurchaseOutcome,
  resolveTermsOfUseUrl,
  shouldResumePremiumPurchase,
} from './premiumPurchaseFlow';

describe('resolvePurchaseOutcome', () => {
  it('maps every purchase status to one reaction', () => {
    expect(resolvePurchaseOutcome('purchased')).toBe('success');
    expect(resolvePurchaseOutcome('unverified')).toBe('verification_failed');
    expect(resolvePurchaseOutcome('account_required')).toBe('account_required');
    expect(resolvePurchaseOutcome('unavailable')).toBe('unavailable_message');
    expect(resolvePurchaseOutcome('cancelled')).toBe('silent');
    expect(resolvePurchaseOutcome('pending')).toBe('pending_message');
    expect(resolvePurchaseOutcome('already_active')).toBe('success');
  });
});

describe('guest purchase proof (criterion B1, case 2)', () => {
  it('a guest never reaches a checkout: the account comes first, then the purchase resumes once', () => {
    expect(resolvePurchaseOutcome('account_required')).toBe('account_required');
    // Still a guest on return: nothing starts.
    expect(
      shouldResumePremiumPurchase({
        resumeParam: 'premium',
        billingReady: true,
        isAnonymous: true,
        alreadyResumed: false,
      }),
    ).toBe(false);
    // Account created: it starts once, never twice.
    const afterSignup = { resumeParam: 'premium', billingReady: true, isAnonymous: false, alreadyResumed: false };
    expect(shouldResumePremiumPurchase(afterSignup)).toBe(true);
    expect(shouldResumePremiumPurchase({ ...afterSignup, alreadyResumed: true })).toBe(false);
  });
});

describe('resolveTermsOfUseUrl', () => {
  it('uses the Apple EULA on iOS only', () => {
    expect(resolveTermsOfUseUrl('ios', 'https://example.test')).toBe(APPLE_STANDARD_EULA_URL);
    expect(resolveTermsOfUseUrl('android', 'https://example.test')).toBe('https://example.test/legal/cgu');
  });
});

describe('shouldResumePremiumPurchase', () => {
  const ready = { resumeParam: 'premium', billingReady: true, isAnonymous: false, alreadyResumed: false };

  it('resumes once billing is ready and the account exists', () => {
    expect(shouldResumePremiumPurchase(ready)).toBe(true);
    expect(shouldResumePremiumPurchase({ ...ready, resumeParam: ['premium'] })).toBe(true);
  });

  it('waits while the session is anonymous or billing is loading', () => {
    expect(shouldResumePremiumPurchase({ ...ready, isAnonymous: true })).toBe(false);
    expect(shouldResumePremiumPurchase({ ...ready, billingReady: false })).toBe(false);
  });

  it('never resumes twice or without the parameter', () => {
    expect(shouldResumePremiumPurchase({ ...ready, alreadyResumed: true })).toBe(false);
    expect(shouldResumePremiumPurchase({ ...ready, resumeParam: undefined })).toBe(false);
    expect(shouldResumePremiumPurchase({ ...ready, resumeParam: 'other' })).toBe(false);
  });
});
