import { describe, expect, it } from 'vitest';

import {
  filterCatalogRacesByEditionRetention,
  getCatalogEventEndDate,
  getCatalogEventNextStartDate,
  isCatalogEventListed,
  isCatalogEventPast,
  isCatalogEventVisible,
  sortCatalogEvents,
} from './catalogVisibility';

describe('sortCatalogEvents', () => {
  const now = new Date(2026, 8, 28, 15, 30);
  const event = (id: string, race_date: string | null) => ({ id, name: id, race_date });

  it('never pins a past favorite above upcoming events', () => {
    const sorted = sortCatalogEvents(
      [event('past-fav', '2026-09-20'), event('later', '2026-10-10'), event('soon', '2026-10-01')],
      ['past-fav'],
      now,
    );
    expect(sorted.map((item) => item.id)).toEqual(['soon', 'later', 'past-fav']);
  });

  it('pins upcoming favorites first and lists past events most recent first', () => {
    const sorted = sortCatalogEvents(
      [event('soon', '2026-10-01'), event('fav', '2026-11-01'), event('old', '2026-09-15'), event('recent', '2026-09-25')],
      ['fav'],
      now,
    );
    expect(sorted.map((item) => item.id)).toEqual(['fav', 'soon', 'recent', 'old']);
  });

  it('keeps a multi-day event that started yesterday at the top while its formats are ongoing', () => {
    const ongoing = {
      id: 'ongoing',
      name: 'ongoing',
      race_date: '2026-09-27',
      races: [{ race_date: '2026-09-27' }, { race_date: '2026-09-29' }],
    };
    const sorted = sortCatalogEvents([event('later', '2026-10-10'), ongoing], [], now);
    expect(sorted.map((item) => item.id)).toEqual(['ongoing', 'later']);
    expect(getCatalogEventEndDate(ongoing)).toBe('2026-09-29');
    expect(isCatalogEventVisible(getCatalogEventEndDate(ongoing), false, now)).toBe(true);
  });

  it('orders an event by its displayed formats when the event date is a stale past edition', () => {
    const stale = {
      id: 'stale',
      name: 'stale',
      race_date: '2026-05-16',
      races: [{ race_date: '2027-05-29' }, { race_date: '2027-05-30' }],
    };
    const sorted = sortCatalogEvents([stale, event('soon', '2026-10-01'), event('next-year', '2027-03-01')], [], now);
    expect(sorted.map((item) => item.id)).toEqual(['soon', 'next-year', 'stale']);
  });

  it('flags only strictly past dates as past', () => {
    expect(isCatalogEventPast('2026-09-27', now)).toBe(true);
    expect(isCatalogEventPast('2026-09-28', now)).toBe(false);
    expect(isCatalogEventPast(null, now)).toBe(false);
  });
});

const NOW = new Date(2026, 8, 28, 15, 30);

describe('isCatalogEventVisible', () => {
  it('keeps future, current-day, undated, and malformed events visible', () => {
    expect(isCatalogEventVisible('2026-09-29', false, NOW)).toBe(true);
    expect(isCatalogEventVisible('2026-09-28', false, NOW)).toBe(true);
    expect(isCatalogEventVisible(null, false, NOW)).toBe(true);
    expect(isCatalogEventVisible('not-a-date', false, NOW)).toBe(true);
    expect(isCatalogEventVisible('2026-02-31', false, NOW)).toBe(true);
  });

  it('hides a past event when it is not a favorite', () => {
    expect(isCatalogEventVisible('2026-09-27', false, NOW)).toBe(false);
  });

  it('keeps a favorite event visible for fourteen calendar days after its date', () => {
    expect(isCatalogEventVisible('2026-09-14', true, NOW)).toBe(true);
  });

  it('hides a favorite event after the fourteen-day retention window', () => {
    expect(isCatalogEventVisible('2026-09-13', true, NOW)).toBe(false);
  });
});

describe('filterCatalogRacesByEditionRetention', () => {
  const previousEdition = [
    { id: 'old-short', edition_id: 'edition-2026', race_date: '2026-09-12' },
    { id: 'old-long', edition_id: 'edition-2026', race_date: '2026-09-14' },
  ];
  const nextEdition = [
    { id: 'new', edition_id: 'edition-2027', race_date: '2027-09-18' },
  ];

  it('keeps both online editions through the fourteenth day after the older edition ends', () => {
    expect(filterCatalogRacesByEditionRetention(
      [...previousEdition, ...nextEdition],
      NOW,
    )).toEqual([...previousEdition, ...nextEdition]);
  });

  it('keeps only the newest online edition from day fifteen onward', () => {
    expect(filterCatalogRacesByEditionRetention(
      [...previousEdition, ...nextEdition],
      new Date(2026, 8, 29, 9),
    )).toEqual(nextEdition);
  });

  it('uses the latest visible race date as the end of a multi-day edition', () => {
    expect(filterCatalogRacesByEditionRetention(
      [...previousEdition, ...nextEdition],
      new Date(2026, 8, 28, 23, 59),
    )).toEqual([...previousEdition, ...nextEdition]);
  });

  it('does not remove legacy or malformed rows whose edition date cannot be established', () => {
    const legacyRace = { id: 'legacy', edition_id: null, race_date: '2025-01-01' };
    const malformedRace = { id: 'malformed', edition_id: 'unknown', race_date: 'not-a-date' };

    expect(filterCatalogRacesByEditionRetention(
      [...previousEdition, ...nextEdition, legacyRace, malformedRace],
      new Date(2026, 8, 29),
    )).toEqual([...nextEdition, legacyRace, malformedRace]);
  });

  it('leaves a single known edition unchanged', () => {
    expect(filterCatalogRacesByEditionRetention(previousEdition, NOW)).toBe(previousEdition);
  });
});

describe('isCatalogEventListed (D10)', () => {
  const end = (event: Parameters<typeof getCatalogEventEndDate>[0]) => getCatalogEventEndDate(event);

  it('drops an event whose formats are all before today, favorite or not', () => {
    const yesterday = { race_date: '2026-09-27', races: [{ race_date: '2026-09-27' }] };
    expect(isCatalogEventListed(end(yesterday), NOW)).toBe(false);
  });

  it('keeps an event that runs today', () => {
    const today = { race_date: '2026-09-28', races: [{ race_date: '2026-09-28' }] };
    expect(isCatalogEventListed(end(today), NOW)).toBe(true);
  });

  it('keeps a multi-day event until its last format day has ended', () => {
    const multiDay = { race_date: '2026-09-26', races: [{ race_date: '2026-09-26' }, { race_date: '2026-09-28' }] };
    expect(isCatalogEventListed(end(multiDay), NOW)).toBe(true);
    expect(isCatalogEventListed(end(multiDay), new Date(2026, 8, 29, 8))).toBe(false);
  });

  it('keeps undated events listed', () => {
    expect(isCatalogEventListed(null, NOW)).toBe(true);
  });
});

describe('catalog order is stable', () => {
  const now = new Date(2026, 10, 29, 9);
  // Retained previous edition (28/11, past) next to the next edition (2027): the
  // event stays listed but must not jump to the top because of the old date.
  const retained = {
    id: 'hoka',
    name: 'HOKA Chiang Mai',
    race_date: '2026-11-28',
    races: [{ race_date: '2026-11-28' }, { race_date: '2027-11-27' }],
  };
  const soon = { id: 'soon', name: 'Soon', race_date: '2026-12-05', races: [{ race_date: '2026-12-05' }] };
  const today = { id: 'today', name: 'Today', race_date: '2026-11-29', races: [{ race_date: '2026-11-29' }] };

  it('orders an event with a retained past edition by its next upcoming format', () => {
    expect(getCatalogEventNextStartDate(retained, now)).toEqual(new Date(2027, 10, 27));
    const sorted = sortCatalogEvents([retained, soon, today], [], now);
    expect(sorted.map((item) => item.id)).toEqual(['today', 'soon', 'hoka']);
  });

  it('gives the same order whatever the input order or the favorites loaded', () => {
    const inputs = [[retained, soon, today], [today, retained, soon], [soon, today, retained]];
    const orders = inputs.map((events) => sortCatalogEvents(events, [], now).map((item) => item.id));
    expect(new Set(orders.map((order) => order.join())).size).toBe(1);
  });

  it('breaks date and name ties by id', () => {
    const a = { id: 'a', name: 'Same', race_date: '2026-12-05', races: [{ race_date: '2026-12-05' }] };
    const b = { id: 'b', name: 'Same', race_date: '2026-12-05', races: [{ race_date: '2026-12-05' }] };
    expect(sortCatalogEvents([b, a], [], now).map((item) => item.id)).toEqual(['a', 'b']);
    expect(sortCatalogEvents([a, b], [], now).map((item) => item.id)).toEqual(['a', 'b']);
  });
});
