/** Accounts created before « Ma saison » shipped get its one-time presentation; newer ones meet it in the onboarding. */
export const SEASON_ANNOUNCEMENT_RELEASED_AT = '2026-12-31T00:00:00Z';

export function getSeasonAnnouncementStorageKey(userId: string) {
  return `paceyourself.season-announcement.v1:${userId}`;
}

export function shouldShowSeasonAnnouncement(accountCreatedAt: string | null | undefined, seen: boolean) {
  const createdAt = Date.parse(accountCreatedAt ?? '');
  return !seen && Number.isFinite(createdAt) && createdAt < Date.parse(SEASON_ANNOUNCEMENT_RELEASED_AT);
}
