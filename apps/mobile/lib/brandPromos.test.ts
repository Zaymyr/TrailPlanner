import { describe, expect, it } from 'vitest';

import { findBrandPromo, indexBrandPromos, normalizeBrandPromos } from './brandPromos';

describe('brand promos', () => {
  it('keeps only valid HTTPS promos, once per brand', () => {
    const promos = normalizeBrandPromos({
      promos: [
        { brand: '1DEFY', code: 'PACE15', discountLabel: '-15 %', description: '', url: 'https://1defy.fr/' },
        { brand: '1defy', code: 'DUPLICATE', url: 'https://1defy.fr/' },
        { brand: 'Broken', code: 'X1', url: 'http://broken.example/' },
        { brand: 'NoCode', url: 'https://nocode.example/' },
        null,
      ],
    });
    expect(promos).toEqual([
      { brand: '1DEFY', code: 'PACE15', discountLabel: '-15 %', description: null, url: 'https://1defy.fr/' },
    ]);
  });

  it('matches product brands case-insensitively', () => {
    const index = indexBrandPromos(normalizeBrandPromos({ promos: [{ brand: '1DEFY', code: 'PACE15', url: 'https://1defy.fr/' }] }));
    expect(findBrandPromo(index, ' 1defy')?.code).toBe('PACE15');
    expect(findBrandPromo(index, 'STAT')).toBeNull();
    expect(findBrandPromo(index, null)).toBeNull();
  });

  it('degrades to no promo on malformed payloads', () => {
    expect(normalizeBrandPromos(null)).toEqual([]);
    expect(normalizeBrandPromos({ promos: 'nope' })).toEqual([]);
  });
});
