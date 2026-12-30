import type { PlanRow } from '../components/plans/types';

export type DepartureCountdownCopy = {
  notSet: string;
  passed: string;
  inDays: (days: number) => string;
  inHoursAndMinutes: (hours: number, minutes: number) => string;
  inMinutesAndSeconds: (minutes: number, seconds: number) => string;
};

export type PlanPrimaryAction = 'edit' | 'start' | 'recap';

export type PlanReadinessKey = 'draft' | 'inProgress' | 'ready';

/**
 * Wristband labels of the plan readiness. `inProgress` reads « À compléter »
 * (the former « En construction » read as "feature under construction").
 * Explicit labels (locale files) win over the built-in defaults.
 */
export function resolvePlanReadinessLabels(
  locale: 'fr' | 'en',
  overrides: Partial<Record<PlanReadinessKey, string | undefined>> = {},
): Record<PlanReadinessKey, string> {
  return {
    draft: overrides.draft ?? (locale === 'fr' ? 'Brouillon' : 'Draft'),
    inProgress: overrides.inProgress ?? (locale === 'fr' ? 'À compléter' : 'To complete'),
    ready: overrides.ready ?? (locale === 'fr' ? 'Prêt' : 'Ready'),
  };
}

/** "Sans course" group subtitle, agreeing with the number of plans it holds. */
export function resolveNoRaceWarning(count: number, singular: string, plural: string): string {
  return count > 1 ? plural : singular;
}

/**
 * The second plan action that used to sit in the card's watch-button column
 * and now opens from the manage sheet: the recap, or the editor when the
 * card's own primary action is already the recap.
 */
export function resolvePlanSecondaryAction(primaryAction: PlanPrimaryAction): 'recap' | 'edit' {
  return primaryAction === 'recap' ? 'edit' : 'recap';
}

export function formatDepartureCountdown(
  departureAt: string | null | undefined,
  nowMs: number,
  copy: DepartureCountdownCopy,
) {
  if (!departureAt) return copy.notSet;
  const targetMs = new Date(departureAt).getTime();
  if (!Number.isFinite(targetMs)) return copy.notSet;

  const remainingSeconds = Math.floor((targetMs - nowMs) / 1_000);
  if (remainingSeconds <= 0) return copy.passed;

  const days = Math.floor(remainingSeconds / 86_400);
  if (days >= 2) return copy.inDays(days);

  const hours = Math.floor(remainingSeconds / 3_600);
  const minutes = Math.floor((remainingSeconds % 3_600) / 60);
  if (hours >= 1) return copy.inHoursAndMinutes(hours, minutes);

  return copy.inMinutesAndSeconds(minutes, remainingSeconds % 60);
}

function localDateKey(date: Date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
}

export function resolvePlanPrimaryAction(
  plan: Pick<PlanRow, 'id' | 'departureAt' | 'races'>,
  nowMs: number,
  activePlanId: string | null,
): PlanPrimaryAction {
  if (plan.id === activePlanId) return 'start';

  const now = new Date(nowMs);
  if (!Number.isFinite(now.getTime())) return 'edit';

  const raceDate = plan.races?.race_date;
  const departure = plan.departureAt ? new Date(plan.departureAt) : null;
  const planDate = raceDate && /^\d{4}-\d{2}-\d{2}$/.test(raceDate)
    ? raceDate
    : departure && Number.isFinite(departure.getTime())
      ? localDateKey(departure)
      : null;

  if (!planDate) return 'edit';

  const today = localDateKey(now);
  if (planDate === today) return 'start';
  return planDate < today ? 'recap' : 'edit';
}
