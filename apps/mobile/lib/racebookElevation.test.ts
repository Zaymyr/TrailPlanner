import { describe, expect, it } from 'vitest';

import { resolveElevationLossM } from './racebookElevation';

describe('resolveElevationLossM', () => {
  it('keeps a real descent', () => {
    expect(resolveElevationLossM(118, 120)).toBe(118);
  });

  it('reads an absent value as unknown', () => {
    expect(resolveElevationLossM(null, 120)).toBeNull();
  });

  it('reads the database default 0 with a positive climb as unknown', () => {
    expect(resolveElevationLossM(0, 120)).toBeNull();
  });

  it('keeps 0 on a flat course', () => {
    expect(resolveElevationLossM(0, 0)).toBe(0);
  });
});
