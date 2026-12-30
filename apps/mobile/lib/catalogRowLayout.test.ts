import { describe, expect, it } from 'vitest';

import { estimateCatalogNameLines, getCatalogCardLayout, getCatalogMonthHeaderHeight } from './catalogRowLayout';

const phone = { width: 390, fontScale: 1 };
const plain = { name: 'Trail court', badges: [], hasNewBadge: false, hasMeta: true, hasSupportLine: false };

describe('catalog row layout', () => {
  it('adds up the card of an ordinary event', () => {
    // borders 2 + padding 28 + title 20 + gap 3 + meta 18 + gap 10 + figures 24
    expect(getCatalogCardLayout(plain, phone)).toEqual({ nameLines: 1, height: 105 });
  });

  it('grows with a long name, a wristband and a format name', () => {
    const long = getCatalogCardLayout({ ...plain, name: 'Grand Trail des Balcons de la Vallée' }, phone);
    expect(long).toEqual({ nameLines: 2, height: 125 });
    expect(getCatalogCardLayout({ ...plain, badges: ['LIVRET'] }, phone).height).toBe(105 + 24 + 10 + 3);
    expect(getCatalogCardLayout({ ...plain, hasSupportLine: true }, phone).height).toBe(105 + 26);
  });

  it('wraps two wide wristbands on a small phone', () => {
    const badges = ['Livret disponible', 'Démonstration'];
    const wide = getCatalogCardLayout({ ...plain, badges }, { width: 600, fontScale: 1 }).height;
    const small = getCatalogCardLayout({ ...plain, badges }, { width: 320, fontScale: 1 }).height;
    expect(small - wide).toBe(24 + 8);
  });

  it('follows the system font size', () => {
    expect(estimateCatalogNameLines('Trail des Crêtes', 200, 1)).toBe(1);
    expect(estimateCatalogNameLines('Trail des Crêtes', 200, 2)).toBe(2);
    expect(getCatalogMonthHeaderHeight(1)).toBe(22);
    expect(getCatalogMonthHeaderHeight(1.5)).toBe(31);
  });
});
