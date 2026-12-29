/** Geometry of the Courses date scrubber: pure functions, offsets in list content points. */

export type ScrubberRow = {
  /** Row height, gap above included. */
  height: number;
  /** Date shown for the row; null for undated events and for the upcoming-race banner. */
  date: Date | null;
  isMonthHeader?: boolean;
  /** Event name when the runner has it in favorites. */
  favoriteName?: string;
};

export type ScrubberLayout = {
  rows: ScrubberRow[];
  /** Top of each row in the list content. */
  offsets: number[];
  /** Bottom of the last row. */
  end: number;
};

export function buildScrubberLayout(rows: ScrubberRow[], start: number): ScrubberLayout {
  const offsets: number[] = [];
  let end = start;
  for (const row of rows) {
    offsets.push(end);
    end += row.height;
  }
  return { rows, offsets, end };
}

/** Index of the row covering a content position, clamped to the list; -1 when empty. */
export function findRowIndexAt(layout: ScrubberLayout, y: number) {
  let low = 0;
  let high = layout.offsets.length - 1;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (layout.offsets[middle] <= y) low = middle;
    else high = middle - 1;
  }
  return high;
}

export type ScrubberGeometry = {
  maxOffset: number;
  /** Screen position of the first and last reachable line: the handle track. */
  trackTop: number;
  trackBottom: number;
};

export function clampFraction(value: number) {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

/**
 * Content position facing the handle. The reading line follows the handle from
 * the top to the bottom of the track, so the date always names the row next to
 * the finger, and the very first and very last races stay reachable.
 */
export function contentYAtFraction(fraction: number, { maxOffset, trackTop, trackBottom }: ScrubberGeometry) {
  return clampFraction(fraction) * (maxOffset + trackBottom - trackTop) + trackTop;
}

export function fractionAtContentY(y: number, { maxOffset, trackTop, trackBottom }: ScrubberGeometry) {
  return clampFraction((y - trackTop) / (maxOffset + trackBottom - trackTop));
}

/** Date facing the handle: the row's own, or the next dated one for the top banner. */
export function getScrubberDate(layout: ScrubberLayout, y: number): Date | null {
  const index = findRowIndexAt(layout, y);
  if (index < 0) return null;
  const { date } = layout.rows[index];
  if (date || index > 0) return date;
  return layout.rows.find((row) => row.date)?.date ?? null;
}

export type ScrubberTick = { key: string; date: Date; fraction: number };

/**
 * One mark per month, placed where the handle must go to reach it. When two marks
 * would touch (less than `minGap` points apart), the month with more races wins.
 */
export function buildMonthTicks(layout: ScrubberLayout, geometry: ScrubberGeometry, minGap: number): ScrubberTick[] {
  const travel = geometry.trackBottom - geometry.trackTop;
  const months = layout.rows.flatMap((row, index) => (
    row.isMonthHeader && row.date ? [{ index, date: row.date, top: layout.offsets[index] }] : []
  ));
  const kept: (ScrubberTick & { length: number })[] = [];
  months.forEach(({ index, date, top }, position) => {
    const fraction = fractionAtContentY(top, geometry);
    const length = (months[position + 1]?.top ?? layout.end) - top;
    const tooClose = () => {
      const previous = kept[kept.length - 1];
      return previous && (fraction - previous.fraction) * travel < minGap ? previous : null;
    };
    for (let previous = tooClose(); previous; previous = tooClose()) {
      if (previous.length >= length) return;
      kept.pop();
    }
    kept.push({ key: `${index}`, date, fraction, length });
  });
  return kept.map(({ key, date, fraction }) => ({ key, date, fraction }));
}

export type ScrubberFavorite = { key: string; name: string; fraction: number };

/** Where the handle faces the middle of each favorite's card, top to bottom. */
export function buildFavoriteMarks(layout: ScrubberLayout, geometry: ScrubberGeometry): ScrubberFavorite[] {
  return layout.rows.flatMap((row, index) => (row.favoriteName ? [{
    key: `${index}`,
    name: row.favoriteName,
    fraction: fractionAtContentY(layout.offsets[index] + row.height / 2, geometry),
  }] : []));
}

/** Marks to draw: those that would overlap the previous one are left out. */
export function spaceFavoriteMarks(marks: ScrubberFavorite[], travel: number, minGap: number): ScrubberFavorite[] {
  const drawn: ScrubberFavorite[] = [];
  for (const mark of marks) {
    const previous = drawn[drawn.length - 1];
    if (!previous || (mark.fraction - previous.fraction) * travel >= minGap) drawn.push(mark);
  }
  return drawn;
}

/** Favorite within `reach` points of the handle, the nearest one first; the drag snaps to it. */
export function findFavoriteNear(marks: ScrubberFavorite[], fraction: number, travel: number, reach: number) {
  let nearest: ScrubberFavorite | null = null;
  let nearestDistance = reach;
  for (const mark of marks) {
    const distance = Math.abs(mark.fraction - fraction) * travel;
    if (distance <= nearestDistance) {
      nearest = mark;
      nearestDistance = distance;
    }
  }
  return nearest;
}

export function countMonths(layout: ScrubberLayout) {
  return layout.rows.filter((row) => row.isMonthHeader).length;
}

function format(date: Date, locale: 'fr' | 'en', options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat(locale === 'fr' ? 'fr-FR' : 'en-US', options).format(date);
}

/** Handle: "MARS" and "2027". */
export function formatScrubberMonth(date: Date, locale: 'fr' | 'en') {
  return {
    month: format(date, locale, { month: 'short' }).replace('.', '').toLocaleUpperCase(locale === 'fr' ? 'fr-FR' : 'en-US'),
    year: String(date.getFullYear()),
  };
}

/** Bubble shown next to the finger: "sam. 14 mars 2027". */
export function formatScrubberDay(date: Date, locale: 'fr' | 'en') {
  return format(date, locale, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' });
}
