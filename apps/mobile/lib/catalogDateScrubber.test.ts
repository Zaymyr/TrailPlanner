import { describe, expect, it } from 'vitest';

import {
  buildFavoriteMarks,
  buildMonthTicks,
  buildScrubberLayout,
  contentYAtFraction,
  countMonths,
  findFavoriteNear,
  findRowIndexAt,
  formatScrubberDay,
  formatScrubberMonth,
  fractionAtContentY,
  getScrubberDate,
  spaceFavoriteMarks,
} from './catalogDateScrubber';

const january = new Date(2027, 0, 1);
const february = new Date(2027, 1, 1);
const layout = buildScrubberLayout([
  { height: 100, date: null },
  { height: 40, date: january, isMonthHeader: true },
  { height: 1000, date: new Date(2027, 0, 16) },
  { height: 40, date: february, isMonthHeader: true },
  { height: 1000, date: new Date(2027, 1, 20) },
  { height: 120, date: null },
], 200);
const geometry = { maxOffset: 1900, trackTop: 200, trackBottom: 700 };

describe('catalog date scrubber', () => {
  it('stacks the rows below the header', () => {
    expect(layout.offsets).toEqual([200, 300, 340, 1340, 1380, 2380]);
    expect(layout.end).toBe(2500);
    expect(countMonths(layout)).toBe(2);
  });

  it('finds the row at a position, clamped at both ends', () => {
    expect(findRowIndexAt(layout, 0)).toBe(0);
    expect(findRowIndexAt(layout, 340)).toBe(2);
    expect(findRowIndexAt(layout, 1339)).toBe(2);
    expect(findRowIndexAt(layout, 9999)).toBe(5);
    expect(findRowIndexAt(buildScrubberLayout([], 0), 10)).toBe(-1);
  });

  it('names the next date on the banner and none on undated events', () => {
    expect(getScrubberDate(layout, 210)).toEqual(january);
    expect(getScrubberDate(layout, 1400)).toEqual(new Date(2027, 1, 20));
    expect(getScrubberDate(layout, 2400)).toBeNull();
    expect(getScrubberDate(buildScrubberLayout([], 0), 0)).toBeNull();
  });

  it('reaches both ends of the list and round-trips', () => {
    expect(contentYAtFraction(0, geometry)).toBe(200);
    expect(contentYAtFraction(1, geometry)).toBe(2600);
    expect(fractionAtContentY(contentYAtFraction(0.37, geometry), geometry)).toBeCloseTo(0.37);
    expect(contentYAtFraction(Number.NaN, geometry)).toBe(200);
  });

  it('places a month mark where the handle reaches that month', () => {
    const ticks = buildMonthTicks(layout, geometry, 26);
    expect(ticks.map((tick) => tick.date)).toEqual([january, february]);
    expect(getScrubberDate(layout, contentYAtFraction(ticks[1].fraction, geometry) + 0.01)).toEqual(february);
    expect(buildMonthTicks(layout, geometry, 400)).toHaveLength(1);
  });

  it('keeps the busier month when two marks collide', () => {
    const crowded = buildScrubberLayout([
      { height: 40, date: january, isMonthHeader: true },
      { height: 20, date: january },
      { height: 40, date: february, isMonthHeader: true },
      { height: 2000, date: february },
    ], 200);
    expect(buildMonthTicks(crowded, geometry, 26).map((tick) => tick.date)).toEqual([february]);
  });

  it('marks favorites, snaps to the nearest and draws no overlap', () => {
    const favorites = buildScrubberLayout([
      { height: 1000, date: january },
      { height: 100, date: january, favoriteName: 'A' },
      { height: 20, date: january, favoriteName: 'B' },
      { height: 1200, date: february },
      { height: 100, date: february, favoriteName: 'C' },
    ], 200);
    const marks = buildFavoriteMarks(favorites, geometry);
    expect(marks.map((mark) => mark.name)).toEqual(['A', 'B', 'C']);
    expect(findRowIndexAt(favorites, contentYAtFraction(marks[0].fraction, geometry))).toBe(1);
    expect(spaceFavoriteMarks(marks, 500, 14).map((mark) => mark.name)).toEqual(['A', 'C']);
    expect(findFavoriteNear(marks, marks[1].fraction, 500, 5)?.name).toBe('B');
    expect(findFavoriteNear(marks, marks[2].fraction - 0.02, 500, 5)).toBeNull();
  });

  it('formats the handle and the bubble', () => {
    expect(formatScrubberMonth(february, 'fr')).toEqual({ month: 'FÉVR', year: '2027' });
    expect(formatScrubberMonth(january, 'en')).toEqual({ month: 'JAN', year: '2027' });
    expect(formatScrubberDay(new Date(2027, 2, 14), 'fr')).toBe('dim. 14 mars 2027');
  });
});
