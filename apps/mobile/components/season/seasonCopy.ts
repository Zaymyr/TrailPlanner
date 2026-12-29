import { formatDistance, formatElevation } from '../../lib/displayFormat';
import { formatDuration } from '../../lib/planSummary';
import { countDaysUntil, type SeasonGoalLevel, type SeasonItem, type SeasonStatus } from '../../lib/season';
import type { MobileTranslations } from '../../locales/types';

type Locale = 'fr' | 'en';

export function getGoalLevelLabel(level: SeasonGoalLevel, t: MobileTranslations): string {
  if (level === 'main') return t.season.goalMain;
  return level === 'secondary' ? t.season.goalSecondary : t.season.goalTraining;
}

export function getStatusLabel(status: SeasonStatus, t: MobileTranslations): string {
  return {
    interested: t.season.statusInterested,
    to_register: t.season.statusToRegister,
    registered: t.season.statusRegistered,
  }[status];
}

/** "La Traversée · 28 km · 1 260 m D+", with what is known. */
export function formatSeasonFacts(
  item: Pick<SeasonItem, 'formatName' | 'distanceKm' | 'elevationGainM'>,
  locale: Locale,
): string {
  return [
    item.formatName,
    item.distanceKm ? formatDistance(item.distanceKm, locale) : null,
    item.elevationGainM ? `${formatElevation(item.elevationGainM, locale)} D+` : null,
  ].filter(Boolean).join(' · ');
}

/** The one time shown on a bib; null when there is nothing to show yet. */
export function formatSeasonTime(item: SeasonItem): string | null {
  // A plan of a race already run is no longer its time.
  if (item.isPast && item.time.kind !== 'result') return null;
  return 'minutes' in item.time ? formatDuration(item.time.minutes) : null;
}

export function getTimeCaption(item: SeasonItem, t: MobileTranslations): string {
  if (item.time.kind === 'plan') return t.season.timePlan;
  return item.time.kind === 'estimate' ? t.season.timeEstimate : t.season.timeMissing;
}

export function formatDaysUntil(date: string | null, t: MobileTranslations, now = new Date()): string {
  const days = countDaysUntil(date, now);
  if (days == null) return t.season.undated;
  if (days <= 0) return t.season.today;
  return days === 1 ? t.season.tomorrow : t.season.inDays.replace('{days}', String(days));
}

export function describeSeasonItem(item: SeasonItem, locale: Locale, t: MobileTranslations): string {
  const day = item.date
    ? new Date(`${item.date.slice(0, 10)}T12:00:00`).toLocaleDateString(locale === 'fr' ? 'fr-FR' : 'en-GB', {
      day: 'numeric', month: 'long', year: 'numeric',
    })
    : t.season.undated;
  return [
    item.title,
    day,
    formatSeasonFacts(item, locale),
    formatSeasonTime(item),
    item.status ? getStatusLabel(item.status, t) : null,
    item.goalLevel === 'main' ? t.season.goal : item.goalLevel === 'secondary' ? t.season.secondaryGoal : null,
  ].filter(Boolean).join(', ');
}
