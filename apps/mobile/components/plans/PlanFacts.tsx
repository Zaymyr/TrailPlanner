import { SummitIcon, colors, radius, spacing } from '@pace-yourself/design-system';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { formatDistance, formatElevation } from '../../lib/displayFormat';
import { getIntermediateAidStationCount } from '../../lib/planPersistence';
import type { PlanReadiness } from '../../lib/planReadiness';
import { asTrailProfile } from '../../lib/trailSignature';
import { Cote } from '../themed/Cote';
import { StatusPill } from '../themed/StatusPill';
import { Text } from '../themed/Text';
import { CardMiniProfile } from '../themed/trail/CardProfile';
import { estimateDuration } from './plansHelpers';
import type { PlanRow } from './types';

const READINESS_TONE = { draft: 'neutral', inProgress: 'warning', ready: 'success' } as const;

type Props = {
  plan: PlanRow;
  locale: 'fr' | 'en';
  readiness: PlanReadiness;
  readinessLabels: Record<PlanReadiness, string>;
  isActivePlan: boolean;
  liveLabel: string;
  departureLabel: string;
  countdown: string;
};

/** What a plan says at a glance: wristband, distance, D+, mini profile, then time, aid stops and start. */
export function PlanFacts({
  plan, locale, readiness, readinessLabels, isActivePlan, liveLabel, departureLabel, countdown,
}: Props) {
  // Only a real stored profile draws the skyline; never a placeholder ridge.
  const courseProfile = useMemo(() => asTrailProfile(plan.elevation_profile), [plan.elevation_profile]);
  const duration = useMemo(() => estimateDuration(plan), [plan]);
  const { raceDistanceKm, elevationGain, aidStations } = plan.planner_values ?? {};

  return (
    <>
      <View style={styles.meta}>
        {isActivePlan
          ? <StatusPill label={liveLabel} tone="warning" />
          : <StatusPill label={readinessLabels[readiness]} tone={READINESS_TONE[readiness]} />}
        {raceDistanceKm != null ? <Cote size="sm" tone="secondary" value={formatDistance(raceDistanceKm, locale)} /> : null}
        {elevationGain != null ? (
          <View style={styles.metaInline}>
            <SummitIcon color={colors.brand.forest} size={14} strokeWidth={2.1} />
            <Cote prefix="D+" size="sm" tone="secondary" value={formatElevation(elevationGain, locale)} />
          </View>
        ) : null}
        {courseProfile ? (
          <CardMiniProfile
            profile={courseProfile}
            style={styles.miniProfile}
            variant={readiness === 'ready' ? 'ready' : 'draft'}
          />
        ) : null}
      </View>
      <View style={styles.planInsights}>
        <View style={[styles.planInsight, styles.planInsightDuration]}>
          <Text tone="secondary" size="xs" weight="semibold">{locale === 'fr' ? 'Temps total' : 'Total time'}</Text>
          <Cote size="sm" tone="brand" value={duration ?? '—'} />
        </View>
        <View style={[styles.planInsight, styles.planInsightRavitos, styles.planInsightDivider]}>
          <Text tone="secondary" size="xs" weight="semibold">{locale === 'fr' ? 'Ravitos' : 'Aid stops'}</Text>
          <Cote size="sm" tone="brand" value={getIntermediateAidStationCount(aidStations)} />
        </View>
        <View style={[styles.planInsight, styles.planInsightDivider]}>
          <Text tone="secondary" size="xs" weight="semibold">{departureLabel}</Text>
          <Text numberOfLines={1} tone="brand" size="xs" weight="bold">{countdown}</Text>
        </View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  meta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: spacing[3],
    rowGap: spacing[2],
  },
  metaInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[0.5],
  },
  miniProfile: {
    marginLeft: 'auto',
  },
  planInsights: {
    flexDirection: 'row',
    borderRadius: radius.lg,
    backgroundColor: colors.surface.cream,
    overflow: 'hidden',
  },
  planInsight: {
    flex: 1,
    minWidth: 0,
    gap: spacing[0.5],
    paddingHorizontal: spacing[3],
    paddingVertical: spacing[2],
  },
  planInsightDuration: {
    flex: 0.7,
  },
  planInsightRavitos: {
    flex: 0.46,
    paddingHorizontal: spacing[2],
  },
  planInsightDivider: {
    borderLeftWidth: 1,
    borderLeftColor: colors.border.subtle,
  },
});
