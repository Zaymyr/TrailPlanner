import { describe, expect, it } from 'vitest';

import { bladeChevronColor } from './bladeChevron';

describe('bladeChevronColor', () => {
  it('uses white on the default forest blade', () => {
    expect(bladeChevronColor(undefined)).toBe('#FFFFFF');
    expect(bladeChevronColor('#2F4A1E')).toBe('#FFFFFF');
  });

  it('uses a dark chevron on light blades', () => {
    expect(bladeChevronColor('#FFFFFF')).toBe('#1F2410');
    expect(bladeChevronColor('#F5F0E1')).toBe('#1F2410');
    expect(bladeChevronColor('#fff')).toBe('#1F2410');
  });

  it('falls back to white for non-hex fills', () => {
    expect(bladeChevronColor('rgb(0,0,0)')).toBe('#FFFFFF');
  });
});
