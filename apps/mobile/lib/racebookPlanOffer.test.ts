import { describe, expect, it } from 'vitest';

import { PLAN_OFFER_SNOOZE_MS, shouldShowPlanOffer } from './racebookPlanOffer';

const NOW = 1_800_000_000_000;
const base = { openCount: 2, tourShownThisSession: false, dismissedAt: null, now: NOW };

describe('shouldShowPlanOffer', () => {
  it('never shows on the first opening of a livret', () => {
    expect(shouldShowPlanOffer({ ...base, openCount: 0 })).toBe(false);
    expect(shouldShowPlanOffer({ ...base, openCount: 1 })).toBe(false);
  });

  it('shows from the second opening', () => {
    expect(shouldShowPlanOffer(base)).toBe(true);
  });

  it('never shows in a session where the guide was displayed', () => {
    expect(shouldShowPlanOffer({ ...base, openCount: 5, tourShownThisSession: true })).toBe(false);
  });

  it('is hidden for 7 days after "Plus tard", then returns', () => {
    expect(shouldShowPlanOffer({ ...base, dismissedAt: NOW - 1000 })).toBe(false);
    expect(shouldShowPlanOffer({ ...base, dismissedAt: NOW - PLAN_OFFER_SNOOZE_MS + 1 })).toBe(false);
    expect(shouldShowPlanOffer({ ...base, dismissedAt: NOW - PLAN_OFFER_SNOOZE_MS })).toBe(true);
  });
});
