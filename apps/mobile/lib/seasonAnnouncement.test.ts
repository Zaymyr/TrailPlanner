import { describe, expect, it } from 'vitest';

import { getSeasonAnnouncementStorageKey, shouldShowSeasonAnnouncement } from './seasonAnnouncement';

describe('season announcement', () => {
  it('is shown once, to the accounts that existed before the season', () => {
    expect(shouldShowSeasonAnnouncement('2026-10-02T08:00:00Z', false)).toBe(true);
    expect(shouldShowSeasonAnnouncement('2026-10-02T08:00:00Z', true)).toBe(false);
    expect(shouldShowSeasonAnnouncement('2027-01-02T08:00:00Z', false)).toBe(false);
    expect(shouldShowSeasonAnnouncement(null, false)).toBe(false);
  });
  it('is remembered per account', () => {
    expect(getSeasonAnnouncementStorageKey('u1')).not.toBe(getSeasonAnnouncementStorageKey('u2'));
  });
});
