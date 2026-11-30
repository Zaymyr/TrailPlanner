import { beforeEach, describe, expect, it } from 'vitest';

import { claimGearCelebration, isGearChecklistComplete, resetGearCelebrationsForTests } from './racebookGearCompletion';

describe('isGearChecklistComplete', () => {
  it('needs every item ticked', () => {
    expect(isGearChecklistComplete(['a', 'b'], new Set(['a', 'b', 'x']))).toBe(true);
    expect(isGearChecklistComplete(['a', 'b'], new Set(['a']))).toBe(false);
  });

  it('is never complete for an empty list', () => {
    expect(isGearChecklistComplete([], new Set())).toBe(false);
  });
});

describe('claimGearCelebration', () => {
  beforeEach(resetGearCelebrationsForTests);

  it('celebrates once per race per session', () => {
    expect(claimGearCelebration('r1')).toBe(true);
    expect(claimGearCelebration('r1')).toBe(false);
    expect(claimGearCelebration('r2')).toBe(true);
  });
});
