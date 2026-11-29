import { describe, expect, it } from 'vitest';

import { buildSpotlightHoleGeometry, shouldAnimateSpotlightHole } from './spotlightHole';

describe('shouldAnimateSpotlightHole', () => {
  it('jumps on the first placement', () => {
    expect(shouldAnimateSpotlightHole({ alreadyPlaced: false, reduceMotion: false })).toBe(false);
  });

  it('animates between two steps', () => {
    expect(shouldAnimateSpotlightHole({ alreadyPlaced: true, reduceMotion: false })).toBe(true);
  });

  it('jumps when reduce motion is on', () => {
    expect(shouldAnimateSpotlightHole({ alreadyPlaced: true, reduceMotion: true })).toBe(false);
  });
});

describe('buildSpotlightHoleGeometry', () => {
  it('maps a rect and a radius to hole targets', () => {
    expect(buildSpotlightHoleGeometry({ x: 1, y: 2, width: 3, height: 4 }, 18)).toEqual({
      x: 1,
      y: 2,
      width: 3,
      height: 4,
      radius: 18,
    });
  });
});
