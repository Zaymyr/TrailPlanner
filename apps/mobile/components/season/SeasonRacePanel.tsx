import { colors, spacing } from '@pace-yourself/design-system';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { computePlanReadiness, type PlanReadiness, type ReadinessProduct } from '../../lib/planReadiness';
import {
  formatDepartureCountdown,
  resolvePlanPrimaryAction,
  resolvePlanReadinessLabels,
  type DepartureCountdownCopy,
} from '../../lib/plansListPresentation';
import {
  resolveSeasonAction, SEASON_GOAL_LEVELS, SEASON_STATUSES, type SeasonGoalLevel, type SeasonItem, type SeasonStatus,
} from '../../lib/season';
import type { MobileTranslations } from '../../locales/types';
import { PlanFacts } from '../plans/PlanFacts';
import type { PlanRow } from '../plans/types';
import { DataText } from '../themed/DataText';
import { Text } from '../themed/Text';
import { SeasonActions, type SeasonBibHandlers } from './SeasonBib';
import { formatSeasonFacts, formatSeasonTime, getGoalLevelLabel, getStatusLabel, getTimeCaption } from './seasonCopy';
import { SegmentedChoice } from './SegmentedChoice';
import { SheetRow } from './SheetRow';

export type SeasonPlanHandlers = {
  onOpenPlan: (planId: string) => void;
  onStartPlan: (planId: string) => void;
  onOpenRecap: (planId: string) => void;
  onSharePlan: (planId: string) => void;
};

type Props = SeasonPlanHandlers & Pick<SeasonBibHandlers, 'onAction' | 'onOpenRacebook'> & {
  item: SeasonItem;
  /** Plan on display: the one of the chosen format, or another plan of the same race. */
  plan: PlanRow | null;
  activePlanId: string | null;
  productMap: Record<string, ReadinessProduct> | null;
  countdownCopy: DepartureCountdownCopy;
  /** Offline: the copies stay readable, nothing can be changed. */
  readOnly: boolean;
  busy: boolean;
  locale: 'fr' | 'en';
  t: MobileTranslations;
  onSetStatus: (status: SeasonStatus) => void;
  onSetGoalLevel: (level: SeasonGoalLevel) => void;
  onChangeDistance: () => void;
  onChangeEstimate: () => void;
  onSelectPlan: (planId: string) => void;
  onManagePlan: (planId: string) => void;
  onOpenResult: () => void;
  onViewRace: (eventId: string) => void;
  onRemove: () => void;
};

/** The opened bib: everything about one race, plan included. */
export function SeasonRacePanel({
  item, plan, activePlanId, productMap, countdownCopy, readOnly, busy, locale, t,
  onAction, onOpenRacebook, onOpenPlan, onStartPlan, onOpenRecap, onSharePlan,
  onSetStatus, onSetGoalLevel, onChangeDistance, onChangeEstimate, onSelectPlan, onManagePlan, onOpenResult, onViewRace, onRemove,
}: Props) {
  const copy = t.season;
  const nowMs = Date.now();
  const planAction = plan ? resolvePlanPrimaryAction(plan, nowMs, activePlanId) : 'edit';
  const readiness = useMemo<PlanReadiness>(
    () => (plan ? computePlanReadiness(plan.planner_values, plan.elevation_profile, productMap) : 'draft'),
    [plan, productMap],
  );
  const time = formatSeasonTime(item);
  const facts = formatSeasonFacts(item, locale);
  const racebookRaceId = plan?.races?.race_events ? plan.race_id : item.hasRacebook ? item.raceId : null;
  const action = plan ? 'plan' : resolveSeasonAction(item);
  const plans = [item.plan, ...item.otherPlans].filter((candidate): candidate is PlanRow => candidate !== null);
  const canDeclare = !readOnly && !item.isPast && (item.raceId !== null || item.row !== null);

  const rows = [
    // The comparison with the plan, the corrected pace and the races nearby.
    !readOnly && item.plan && item.result && item.result.status !== 'dns'
      ? { icon: 'stats-chart-outline' as const, label: copy.openResult, onPress: onOpenResult, id: 'result' }
      : null,
    !readOnly && plans.length === 0 && item.raceId && item.formats.length > 1
      ? { icon: 'swap-horizontal-outline' as const, label: copy.changeDistance, onPress: onChangeDistance, id: 'distance' }
      : null,
    !readOnly && !plan && item.time.kind === 'estimate'
      ? { icon: 'speedometer-outline' as const, label: copy.changeEstimate, onPress: onChangeEstimate, id: 'estimate' }
      : null,
    plan && planAction !== 'recap'
      ? { icon: 'document-text-outline' as const, label: t.planSummary.openRecap, onPress: () => onOpenRecap(plan.id), id: 'recap' }
      : null,
    plan && planAction !== 'edit'
      ? { icon: 'create-outline' as const, label: t.plans.editButton, onPress: () => onOpenPlan(plan.id), id: 'edit' }
      : null,
    plan && !readOnly
      ? { icon: 'share-social-outline' as const, label: t.planSummary.share, onPress: () => onSharePlan(plan.id), id: 'share' }
      : null,
    ...plans.filter((candidate) => candidate.id !== plan?.id).map((candidate) => ({
      icon: 'map-outline' as const,
      label: copy.otherPlan.replace('{name}', candidate.name),
      onPress: () => onSelectPlan(candidate.id),
      id: `plan-${candidate.id}`,
    })),
    item.eventId
      ? { icon: 'trail-sign-outline' as const, label: copy.viewRace, onPress: () => onViewRace(item.eventId!), id: 'event' }
      : null,
    plan && !readOnly
      ? { icon: 'ellipsis-horizontal' as const, label: copy.managePlan, onPress: () => onManagePlan(plan.id), id: 'manage' }
      : null,
    // A race that carries a plan leaves the season with its plan.
    !readOnly && plans.length === 0 && (item.row || item.isFavorite)
      ? { icon: 'close-circle-outline' as const, label: copy.remove, onPress: onRemove, id: 'remove' }
      : null,
  ].filter((entry) => entry !== null);

  return (
    <View style={styles.panel}>
      {item.isPast && time ? (
        <View><DataText style={styles.time} weight="bold">{time}</DataText><Text size="xs" tone="secondary">{t.raceResult.real}</Text></View>
      ) : null}
      {plan ? (
        <PlanFacts
          countdown={formatDepartureCountdown(plan.departureAt, nowMs, countdownCopy)}
          departureLabel={t.plans.departureLabel}
          isActivePlan={activePlanId === plan.id}
          liveLabel={t.plans.live}
          locale={locale}
          plan={plan}
          readiness={readiness}
          readinessLabels={resolvePlanReadinessLabels(locale, {
            draft: t.plans.readinessDraft, inProgress: t.plans.readinessInProgress, ready: t.plans.readinessReady,
          })}
        />
      ) : (
        <View style={styles.facts}>
          {facts ? <Text tone="secondary">{facts}</Text> : null}
          {time && !item.isPast ? (
            <View><DataText style={styles.time} weight="bold">{time}</DataText><Text size="xs" tone="secondary">{getTimeCaption(item, t)}</Text></View>
          ) : null}
        </View>
      )}
      <SeasonActions
        action={action}
        item={item}
        onAction={(target, next) => {
          if (next !== 'plan' || !plan) onAction(target, next);
          else if (planAction === 'start') onStartPlan(plan.id);
          else if (planAction === 'recap') onOpenRecap(plan.id);
          else onOpenPlan(plan.id);
        }}
        onOpenRacebook={racebookRaceId ? () => onOpenRacebook(racebookRaceId) : undefined}
        planAction={planAction}
        t={t}
      />
      {canDeclare ? (
        <View style={styles.registration}>
          <Text size="sm" weight="bold">{copy.registrationTitle}</Text>
          <SegmentedChoice
            accessibilityLabel={copy.registrationTitle}
            disabled={busy}
            onChange={onSetStatus}
            options={SEASON_STATUSES
              // "Favorite" is the heart of the catalog: a race outside of it has none.
              .filter((status) => status !== 'interested' || item.eventId !== null)
              .map((status) => ({ key: status, label: getStatusLabel(status, t) }))}
            testID="season-status"
            value={item.status}
          />
          <Text size="sm" style={styles.goalTitle} weight="bold">{copy.goalTitle}</Text>
          <SegmentedChoice
            accessibilityLabel={copy.goalTitle}
            disabled={busy}
            onChange={onSetGoalLevel}
            options={SEASON_GOAL_LEVELS.map((level) => ({ key: level, label: getGoalLevelLabel(level, t) }))}
            testID="season-goal"
            value={item.goalLevel}
          />
        </View>
      ) : null}
      <View>
        {rows.map((entry, index) => (
          <SheetRow
            disabled={busy}
            first={index === 0}
            icon={entry.icon}
            key={entry.id}
            label={entry.label}
            onPress={entry.onPress}
            testID={`season-row-${entry.id}`}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { gap: spacing[3] },
  facts: { gap: spacing[2] },
  time: { fontSize: 28, lineHeight: 34, color: colors.brand.forest },
  registration: { gap: spacing[2], marginTop: spacing[1] },
  goalTitle: { marginTop: spacing[2] },
});
