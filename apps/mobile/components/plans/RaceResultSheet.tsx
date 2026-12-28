import { colors, radius, spacing } from '@pace-yourself/design-system';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { formatDistance, formatDistanceValue, formatElevation } from '../../lib/displayFormat';
import { formatDuration } from '../../lib/planSummary';
import { captureAnalyticsEvent } from '../../lib/posthog';
import { compareRaceResult, formatFlatPace, type RaceResult } from '../../lib/raceResult';
import {
  fetchNearbyRaces,
  fetchProfileFlatPace,
  saveProfileFlatPace,
  type NearbyRace,
} from '../../lib/raceResultApi';
import { buildTimeRange, estimateRaceMovingMinutes, isPaceChangeMeaningful } from '../../lib/raceResultShared';
import type { MobileTranslations } from '../../locales/types';
import { DEFAULT_PLAN_VALUES } from '../plan-form/contracts';
import { Button } from '../themed/Button';
import { DetailSheet } from '../themed/DetailSheet';
import { Heading } from '../themed/Heading';
import { MetricTile } from '../themed/MetricTile';
import { Text } from '../themed/Text';
import { formatEventDate, getRacePickerLabel } from './plansHelpers';
import type { PlanRow } from './types';

/** Under this gap the race went as planned. */
const ON_TIME_MINUTES = 5;
const DEFAULT_FLAT_PACE = DEFAULT_PLAN_VALUES.paceMinutes + DEFAULT_PLAN_VALUES.paceSeconds / 60;

type Props = {
  plan: PlanRow;
  raceName: string;
  result: RaceResult;
  userId: string;
  visible: boolean;
  locale: 'fr' | 'en';
  t: MobileTranslations;
  onClose: () => void;
  onEdit: () => void;
  onPrepareRace: (raceId: string, flatPaceMinPerKm: number) => void;
  onBrowseRaces: () => void;
};

type Loadable<T> = { status: 'loading' } | { status: 'failed' } | { status: 'ready'; value: T };

export function RaceResultSheet({
  plan,
  raceName,
  result,
  userId,
  visible,
  locale,
  t,
  onClose,
  onEdit,
  onPrepareRace,
  onBrowseRaces,
}: Props) {
  const copy = t.raceResult;
  /** Pace the next plans start from, as plan creation reads it. */
  const [currentPace, setCurrentPace] = useState<Loadable<number>>({ status: 'loading' });
  const [nearby, setNearby] = useState<Loadable<NearbyRace[]>>({ status: 'loading' });
  const [paceSaving, setPaceSaving] = useState(false);
  const [paceError, setPaceError] = useState(false);
  const [paceAccepted, setPaceAccepted] = useState(false);

  const { finishMinutes, stopMinutes } = result;
  const comparison = useMemo(
    () => (finishMinutes == null ? null : compareRaceResult(plan, finishMinutes, stopMinutes ?? 0)),
    [finishMinutes, plan, stopMinutes],
  );
  const realPace = comparison?.realPaceMinPerKm ?? null;
  const profilePace = currentPace.status === 'ready' ? currentPace.value : null;
  const projectionPace = realPace ?? profilePace;

  const loadPace = useCallback(async () => {
    setCurrentPace({ status: 'loading' });
    try {
      setCurrentPace({ status: 'ready', value: (await fetchProfileFlatPace(userId)) ?? DEFAULT_FLAT_PACE });
    } catch (error) {
      console.warn('Unable to load the runner pace.', error);
      setCurrentPace({ status: 'failed' });
    }
  }, [userId]);

  const loadNearby = useCallback(async () => {
    setNearby({ status: 'loading' });
    try {
      const races = await fetchNearbyRaces(plan);
      setNearby({ status: 'ready', value: races });
      captureAnalyticsEvent('race result nearby races viewed', {
        race_id: result.raceId,
        nearby_race_count: races.length,
      });
    } catch (error) {
      console.warn('Unable to load nearby races.', error);
      setNearby({ status: 'failed' });
    }
  }, [plan, result.raceId]);

  useEffect(() => {
    if (!visible) return;
    setPaceAccepted(false);
    setPaceError(false);
    void loadPace();
    void loadNearby();
  }, [loadNearby, loadPace, visible]);

  const acceptPace = async (pace: number) => {
    setPaceSaving(true);
    setPaceError(false);
    try {
      await saveProfileFlatPace(userId, pace);
      captureAnalyticsEvent('race result pace accepted', {
        race_id: result.raceId,
        previous_pace_seconds_per_km: profilePace == null ? undefined : Math.round(profilePace * 60),
        new_pace_seconds_per_km: Math.round(pace * 60),
      });
      setPaceAccepted(true);
    } catch (error) {
      console.warn('Unable to save the runner pace.', error);
      setPaceError(true);
    } finally {
      setPaceSaving(false);
    }
  };

  const renderGap = (gapMinutes: number) => {
    if (Math.abs(gapMinutes) <= ON_TIME_MINUTES) return copy.gapNone;
    const template = gapMinutes > 0 ? copy.gapSlower : copy.gapFaster;
    return template.replace('{gap}', formatDuration(Math.abs(gapMinutes)));
  };

  const renderPace = () => {
    if (realPace == null) return <Text lineHeight="normal" size="sm">{copy.paceUnknown}</Text>;
    const next = formatFlatPace(realPace);
    if (paceAccepted) {
      return (
        <Text accessibilityLiveRegion="polite" lineHeight="normal" size="sm" tone="brand" weight="semibold">
          {copy.paceAccepted.replace('{next}', next)}
        </Text>
      );
    }
    if (currentPace.status === 'loading') return <ActivityIndicator color={colors.brand.forest} />;
    if (profilePace == null) {
      return (
        <View style={styles.block}>
          <Text lineHeight="normal" size="sm">{t.common.error}</Text>
          <Button onPress={() => void loadPace()} size="sm" style={styles.action} variant="outline">{t.common.retry}</Button>
        </View>
      );
    }
    const current = formatFlatPace(profilePace);
    if (!isPaceChangeMeaningful(profilePace, realPace)) {
      return <Text lineHeight="normal" size="sm">{copy.paceSame.replace('{current}', current)}</Text>;
    }
    return (
      <View style={styles.block}>
        <Text lineHeight="normal" size="sm">
          {copy.paceChange.replace('{current}', current).replace('{next}', next)}
        </Text>
        <Text lineHeight="normal" size="sm" tone="secondary">{copy.paceHint}</Text>
        {paceError ? (
          <Text accessibilityLiveRegion="polite" size="sm" style={styles.error} weight="semibold">{copy.paceFailed}</Text>
        ) : null}
        <Button
          fullWidth
          isLoading={paceSaving}
          onPress={() => void acceptPace(realPace)}
          testID="race-result-accept-pace"
        >
          {copy.paceAccept.replace('{next}', next)}
        </Button>
      </View>
    );
  };

  const renderNearby = () => {
    if (nearby.status === 'failed' || (projectionPace == null && currentPace.status === 'failed')) {
      return (
        <View style={styles.block}>
          <Text lineHeight="normal" size="sm">{copy.nearbyFailed}</Text>
          <Button
            onPress={() => {
              void loadNearby();
              if (profilePace == null) void loadPace();
            }}
            size="sm"
            style={styles.action}
            variant="outline"
          >
            {t.common.retry}
          </Button>
        </View>
      );
    }
    if (nearby.status === 'loading' || projectionPace == null) {
      return <ActivityIndicator color={colors.brand.forest} />;
    }
    if (nearby.value.length === 0) {
      return <Text lineHeight="normal" size="sm">{copy.nearbyEmpty}</Text>;
    }
    return (
      <View style={styles.block}>
        <Text lineHeight="normal" size="sm" tone="secondary">
          {copy.nearbyHint.replace('{race}', raceName).replace('{pace}', formatFlatPace(projectionPace))}
        </Text>
        {nearby.value.map((race, index) => {
          const range = buildTimeRange(estimateRaceMovingMinutes(race, projectionPace));
          const formatName = getRacePickerLabel(race.raceName, race.eventName);
          const sameName = formatName.trim().toLowerCase() === race.eventName.trim().toLowerCase();
          // Many formats already carry their distance in their name ("La Traversée — 30 km").
          const nameHasDistance = /\d\s*km\b/i.test(formatName);
          return (
            <View key={race.raceId} style={styles.race} testID={`race-result-nearby-${index}`}>
              <View style={styles.raceCopy}>
                <Text size="base" weight="bold">{race.eventName}</Text>
                <Text size="sm">
                  {[
                    sameName ? null : formatName,
                    nameHasDistance ? null : formatDistance(race.distanceKm, locale),
                    `${formatElevation(race.elevationGainM, locale)} D+`,
                  ].filter(Boolean).join(' · ')}
                </Text>
                <Text size="sm" tone="secondary">
                  {copy.nearbyMeta
                    .replace('{date}', formatEventDate(race.raceDate, locale) ?? '')
                    .replace('{distance}', formatDistanceValue(Math.max(1, Math.round(race.awayKm)), locale))}
                </Text>
                <Text size="sm" tone="brand" weight="bold">
                  {copy.nearbyTime
                    .replace('{low}', formatDuration(range.lowMinutes))
                    .replace('{high}', formatDuration(range.highMinutes))}
                </Text>
              </View>
              <Button
                accessibilityLabel={`${copy.nearbyCta} : ${race.eventName}`}
                onPress={() => {
                  captureAnalyticsEvent('race result next race clicked', {
                    race_id: result.raceId,
                    next_race_id: race.raceId,
                    position: index + 1,
                    away_km: Math.round(race.awayKm),
                  });
                  onPrepareRace(race.raceId, projectionPace);
                }}
                size="sm"
                style={styles.action}
                variant="outline"
              >
                {copy.nearbyCta}
              </Button>
            </View>
          );
        })}
      </View>
    );
  };

  return (
    <DetailSheet
      onClose={onClose}
      subtitle={formatEventDate(plan.races?.race_date ?? null, locale)}
      testID="race-result-sheet"
      title={raceName}
      visible={visible}
    >
      {comparison && finishMinutes != null ? (
        <>
          <View style={styles.metrics}>
            <MetricTile label={copy.planned} style={styles.metric} value={formatDuration(comparison.plannedMinutes)} />
            <MetricTile label={copy.real} style={styles.metric} tone="brand" value={formatDuration(finishMinutes)} />
          </View>
          <Text size="base" weight="semibold">{renderGap(comparison.gapMinutes)}</Text>
          <Heading variant="h3">{copy.paceTitle}</Heading>
          {renderPace()}
        </>
      ) : (
        <Text lineHeight="normal" size="base">{copy.dnfBody}</Text>
      )}
      <Heading variant="h3">{copy.nearbyTitle}</Heading>
      {renderNearby()}
      <View style={styles.links}>
        <Button onPress={onBrowseRaces} size="sm" variant="ghost">{copy.browse}</Button>
        <Button arrowDirection="back" onPress={onEdit} size="sm" testID="race-result-edit" variant="ghost">
          {copy.edit}
        </Button>
      </View>
    </DetailSheet>
  );
}

const styles = StyleSheet.create({
  metrics: { flexDirection: 'row', gap: spacing[3] },
  metric: { flex: 1 },
  block: { gap: spacing[3] },
  action: { alignSelf: 'flex-start' },
  race: {
    gap: spacing[3],
    padding: spacing[3],
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    backgroundColor: colors.surface.white,
  },
  raceCopy: { gap: 2 },
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] },
  error: { color: colors.semantic.danger },
});
