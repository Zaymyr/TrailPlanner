import Ionicons from '@expo/vector-icons/Ionicons';
import type { ResolvedRacebookTheme } from '@pace-yourself/design-system';
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Colors } from '../../constants/colors';
import { courseTerrainSectionShares } from '../../lib/courseTerrain';
import type { CourseTerrainSegment } from '../../lib/courseTerrainShared';
import type { CourseWeatherInlineLine } from '../../lib/courseWeather';
import { useI18n } from '../../lib/i18n';
import { formatDuration } from '../../lib/planSummary';
import { CourseTerrainSectionSplit, useCourseTerrainShareText } from '../course-terrain/CourseTerrainSummary';
import { CourseWeatherSky } from '../course-weather/CourseWeatherSky';
import type { RacebookAidStation } from '../../lib/racebook';
import { resolveRacebookFinishStation } from '../../lib/racebookAidStationPresentation';
import { estimatePersonalSegmentDuration, normalizeSimpleClock } from '../../lib/racebookPlanReflection';
import { DataText } from '../themed/DataText';
import { DetailSheet, DetailSheetNote, DetailSheetRow, useDetailSheetItem } from '../themed/DetailSheet';
import { Text } from '../themed/Text';
import { TrailRail } from '../themed/TrailRail';
import { formatDistance } from '../../lib/displayFormat';

export type RacebookAidStationCopy = {
  sectionTitle: string;
  emptyMessage: string;
  aidProducts: string;
  aidWater: string;
  aidFood: string;
  aidAssistance: string;
  aidDropBag: string;
  aidDistance: string;
  aidElevationGain: string;
  aidElevationLoss: string;
  aidCutoffTime: string;
  aidFromStart: string;
  aidFromPrevious: string;
  startLabel: string;
  finishLabel: string;
  plannedDuration: string;
  cutoffExceededWarning: string;
};

export type RacebookPersonalAidStationPlan = {
  passageLabel: string;
  estimatedClock: string | null;
  arrivalMinute: number;
  pauseMinutes: number;
  cutoffDisplay?: string | null;
  isAfterCutoff: boolean;
};

type RacebookAidStationsSectionProps = {
  locale: 'fr' | 'en';
  stations: RacebookAidStation[];
  finish: {
    label: string;
    distanceKm: number;
    elevationGainM: number;
    elevationLossM: number | null;
    cutoffTime: string | null;
  };
  startTime?: string | null;
  showOfficialProducts: boolean;
  theme: ResolvedRacebookTheme;
  copy: RacebookAidStationCopy;
  /** A station with organizer details opened its detail sheet (analytics hook). */
  onOpenStation?: (station: RacebookAidStation) => void;
  personalPlanByStationId?: Record<string, RacebookPersonalAidStationPlan>;
  finishPersonalPlan?: RacebookPersonalAidStationPlan | null;
  /** Official cutoffs already resolved in course order, e.g. "J+2 · 01:00". */
  officialCutoffDisplayByStationId?: Record<string, string>;
  officialFinishCutoffDisplay?: string | null;
  onEditPersonalPlanStation?: (station: RacebookAidStation) => void;
  /**
   * Course weather (display-only) per aid station id, at the start and at the finish, drawn as the
   * sky band of each card.
   */
  weather?: {
    timeZone: string;
    byStationId: Record<string, CourseWeatherInlineLine>;
    start?: CourseWeatherInlineLine;
    finish?: CourseWeatherInlineLine;
    /**
     * True when at least one row has weather: every card then keeps its band, quiet (`emptyLabel`)
     * when its own passage is outside the forecast, so a missing forecast is never silent.
     */
    showBands: boolean;
    emptyLabel: string;
    /** Availability date or out-of-range sentence, above the list. */
    status?: ReactNode;
    /** Fetch time and MET Norway attribution, once under the list. */
    note?: ReactNode;
  } | null;
  /** Course terrain (display-only) of each tronçon card. */
  terrain?: {
    /** Segments on the official distance axis of the list (station km); `null` while not ready. */
    segments: CourseTerrainSegment[] | null;
    /** Pending line, or the off-path, organizer and OpenStreetMap notes, once under the list. */
    note?: ReactNode;
  } | null;
};

const formatStationDistance = formatDistance;

function ServiceIcon({ icon, label, theme }: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  theme: ResolvedRacebookTheme;
}) {
  return (
    <View
      accessible
      accessibilityLabel={label}
      style={[
        styles.serviceIcon,
        {
          backgroundColor: theme.primarySurfaceColor,
          borderColor: theme.primaryBorderColor,
        },
      ]}
    >
      <Ionicons color={theme.primaryColor} name={icon} size={14} />
      <Text numberOfLines={1} style={[styles.serviceLabel, { color: theme.primaryForegroundColor }]}>{label}</Text>
    </View>
  );
}

type AidStationCardCopy = Omit<RacebookAidStationCopy, 'sectionTitle' | 'emptyMessage'>;

function aidStationServiceItems(station: RacebookAidStation, copy: AidStationCardCopy, locale: 'fr' | 'en') {
  return [
    station.waterAvailable ? { icon: 'water-outline' as const, label: copy.aidWater } : null,
    station.solidAvailable ? { icon: 'restaurant-outline' as const, label: copy.aidFood } : null,
    station.assistanceAllowed ? { icon: 'people-outline' as const, label: copy.aidAssistance } : null,
    station.organizerDetails.dropBagAvailable
      ? { icon: 'briefcase-outline' as const, label: copy.aidDropBag }
      : null,
    station.organizerDetails.amenities.toilets ? { icon: 'male-female-outline' as const, label: locale === 'fr' ? 'Toilettes' : 'Toilets' } : null,
    station.organizerDetails.amenities.shelter ? { icon: 'home-outline' as const, label: locale === 'fr' ? 'Abri' : 'Shelter' } : null,
    station.organizerDetails.amenities.medical ? { icon: 'medkit-outline' as const, label: locale === 'fr' ? 'Soins' : 'Medical' } : null,
    station.organizerDetails.amenities.hotDrinks ? { icon: 'cafe-outline' as const, label: locale === 'fr' ? 'Boisson chaude' : 'Hot drinks' } : null,
    station.organizerDetails.amenities.hotFood ? { icon: 'restaurant-outline' as const, label: locale === 'fr' ? 'Repas chaud' : 'Hot food' } : null,
  ].filter((value): value is NonNullable<typeof value> => Boolean(value));
}

/** Cutoff shown for a station: the owner's plan view, the resolved official display, then the raw organizer clock. */
function resolveAidStationCutoff(
  station: RacebookAidStation,
  finishCutoffTime: string | null | undefined,
  personalPlan: RacebookPersonalAidStationPlan | undefined,
  officialCutoffDisplay: string | null | undefined,
) {
  const officialCutoffTime = finishCutoffTime ?? station.organizerDetails.cutoffTime;
  return personalPlan?.cutoffDisplay
    ?? officialCutoffDisplay
    ?? normalizeSimpleClock(officialCutoffTime)
    ?? officialCutoffTime;
}

/** The station shown in the detail sheet, with what its card already resolved. */
type AidStationDetail = {
  station: RacebookAidStation;
  position: number;
  isFinish: boolean;
  distanceKm: number;
  cutoffTime: string | null;
};

function AidStationCard({
  station,
  position,
  isFinish = false,
  finishCutoffTime,
  displayDistanceKm,
  copy,
  onOpenDetail,
  theme,
  personalPlan,
  officialCutoffDisplay,
  onEditPersonalPlan,
  locale,
  weather,
}: {
  weather?: ReactNode;
  station: RacebookAidStation;
  position: number;
  isFinish?: boolean;
  finishCutoffTime?: string | null;
  displayDistanceKm?: number;
  /** Opens the section's detail sheet; only called when the station has organizer details. */
  onOpenDetail: (detail: AidStationDetail) => void;
  theme: ResolvedRacebookTheme;
  personalPlan?: RacebookPersonalAidStationPlan;
  officialCutoffDisplay?: string | null;
  onEditPersonalPlan?: () => void;
  copy: AidStationCardCopy;
  locale: 'fr' | 'en';
}) {
  const cutoffTime = resolveAidStationCutoff(station, finishCutoffTime, personalPlan, officialCutoffDisplay);
  const distanceKm = displayDistanceKm ?? station.km;
  const serviceItems = aidStationServiceItems(station, copy, locale);

  const hasExpandedDetails = Boolean(station.organizerDetails.note || station.organizerDetails.organizerNote || station.notes || station.organizerDetails.maxStopMinutes || station.organizerDetails.supportersAccess);
  const [showCutoffWarning, setShowCutoffWarning] = useState(false);
  const personalClock = personalPlan?.estimatedClock ?? null;

  return (
    <View style={styles.aidStationCard}>
      {weather}
      <Pressable
        accessibilityRole={hasExpandedDetails ? 'button' : undefined}
        accessibilityLabel={[
          isFinish ? copy.finishLabel : `R${position}`,
          station.name,
          formatStationDistance(distanceKm, locale),
          ...serviceItems.map((item) => item.label),
          cutoffTime
            ? `${copy.aidCutoffTime} ${cutoffTime}`
            : null,
        ]
          .filter(Boolean)
          .join(', ')}
        onPress={hasExpandedDetails ? () => onOpenDetail({ station, position, isFinish, distanceKm, cutoffTime: cutoffTime ?? null }) : undefined}
        style={({ pressed }) => [
          styles.aidStationSummary,
          pressed ? { backgroundColor: theme.primarySurfaceColor } : null,
        ]}
      >
        <View style={styles.aidStationSummaryMain}>
          <View style={styles.aidStationTitleRow}>
            <Text numberOfLines={1} style={styles.aidStationName}>
              {station.name}
            </Text>
          </View>

          {serviceItems.length > 0 ? (
            <View style={styles.aidStationSummaryMeta}>
              <View style={styles.serviceRow}>
                {serviceItems.map((item) => (
                  <ServiceIcon
                    key={`${station.id}-${item.label}`}
                    icon={item.icon}
                    label={item.label}
                    theme={theme}
                  />
                ))}
              </View>
            </View>
          ) : null}
        </View>

        <View style={styles.aidStationSummaryAction}>
          <DataText style={styles.aidStationSummaryDistance}>
            {formatStationDistance(distanceKm, locale)}
          </DataText>
          {hasExpandedDetails ? (
            <Ionicons
              color={Colors.textSecondary}
              name="chevron-forward"
              size={18}
            />
          ) : null}
        </View>
      </Pressable>

      {personalClock || cutoffTime ? (
        <View style={styles.timingRows}>
          {personalPlan && personalClock ? (
            <Pressable
              accessibilityLabel={`${personalPlan.passageLabel} ${personalClock}`}
              accessibilityRole={onEditPersonalPlan ? 'button' : undefined}
              disabled={!onEditPersonalPlan}
              onPress={onEditPersonalPlan}
              style={({ pressed }) => [styles.passageSummary, pressed ? styles.timingRowPressed : null]}
            >
              <View style={styles.timingIcon}><Ionicons color={Colors.success} name="time-outline" size={14} /></View>
              <Text numberOfLines={1} style={styles.passageSummaryLabel}>{personalPlan.passageLabel}</Text>
              <DataText numberOfLines={1} style={styles.passageSummaryClock}>{personalClock}</DataText>
              {personalPlan.isAfterCutoff ? (
                <Pressable
                  accessibilityLabel={copy.cutoffExceededWarning}
                  accessibilityRole="button"
                  hitSlop={8}
                  onPress={(event) => {
                    event.stopPropagation();
                    setShowCutoffWarning((current) => !current);
                  }}
                  style={({ pressed }) => [styles.cutoffWarningAction, pressed ? styles.timingRowPressed : null]}
                >
                  <Ionicons color={Colors.danger} name="warning" size={16} />
                </Pressable>
              ) : <View style={styles.timingTrailingSpace} />}
            </Pressable>
          ) : null}
          {cutoffTime ? (
            <View style={styles.cutoffSummary}>
              <View style={styles.timingIcon}><Ionicons color={Colors.danger} name="time-outline" size={14} /></View>
              <Text numberOfLines={1} style={styles.cutoffSummaryLabel}>{copy.aidCutoffTime}</Text>
              <DataText style={styles.cutoffSummaryClock}>{cutoffTime}</DataText>
              <View style={styles.timingTrailingSpace} />
            </View>
          ) : null}
          {showCutoffWarning && personalPlan?.isAfterCutoff ? (
            <Text accessibilityLiveRegion="polite" style={styles.cutoffWarningText}>{copy.cutoffExceededWarning}</Text>
          ) : null}
        </View>
      ) : null}

    </View>
  );
}

/** Detail sheet body of a station: timing, services, then every organizer rule and note in full. */
function AidStationDetailBody({
  detail,
  copy,
  locale,
  theme,
  personalPlan,
}: {
  detail: AidStationDetail;
  copy: AidStationCardCopy;
  locale: 'fr' | 'en';
  theme: ResolvedRacebookTheme;
  personalPlan?: RacebookPersonalAidStationPlan;
}) {
  const { station } = detail;
  const { organizerDetails } = station;
  const serviceItems = aidStationServiceItems(station, copy, locale);
  const organizerNote = organizerDetails.organizerNote ?? station.notes;

  return (
    <>
      {personalPlan?.estimatedClock ? (
        <DetailSheetRow icon="time-outline" label={personalPlan.passageLabel} value={personalPlan.estimatedClock} />
      ) : null}
      {detail.cutoffTime ? <DetailSheetRow icon="flag-outline" label={copy.aidCutoffTime} value={detail.cutoffTime} /> : null}
      {serviceItems.length > 0 ? (
        <View style={styles.serviceRow}>
          {serviceItems.map((item) => (
            <ServiceIcon key={`${station.id}-detail-${item.label}`} icon={item.icon} label={item.label} theme={theme} />
          ))}
        </View>
      ) : null}
      {organizerDetails.maxStopMinutes ? (
        <DetailSheetRow
          icon="hourglass-outline"
          label={locale === 'fr' ? 'Temps d’arrêt maximum' : 'Maximum stop'}
          value={`${organizerDetails.maxStopMinutes} min`}
        />
      ) : null}
      {organizerDetails.supportersAccess ? (
        <DetailSheetRow
          icon="people-outline"
          label={locale === 'fr' ? 'Accompagnants' : 'Supporters'}
          value={locale === 'fr'
            ? { allowed: 'Autorisés', restricted: 'Zone dédiée', forbidden: 'Interdits' }[organizerDetails.supportersAccess]
            : { allowed: 'Allowed', restricted: 'Dedicated area', forbidden: 'Forbidden' }[organizerDetails.supportersAccess]}
        />
      ) : null}
      {organizerDetails.note ? <DetailSheetNote>{organizerDetails.note}</DetailSheetNote> : null}
      {organizerNote ? <DetailSheetNote>{organizerNote}</DetailSheetNote> : null}
    </>
  );
}

function EndpointCard({
  label,
  distanceKm,
  time,
  locale,
  weather,
}: {
  label: string;
  distanceKm: number;
  time?: {
    label: string;
    value: string;
    tone: 'positive' | 'critical';
  } | null;
  locale: 'fr' | 'en';
  weather?: ReactNode;
}) {
  return (
    <View style={styles.aidStationCard}>
      {weather}
      <View accessible accessibilityLabel={[label, formatStationDistance(distanceKm, locale), time ? `${time.label} ${time.value}` : null].filter(Boolean).join(', ')} style={styles.aidStationSummary}>
        <View style={styles.aidStationSummaryMain}>
          <Text numberOfLines={2} style={styles.aidStationName}>{label}</Text>
          {time ? (
            <View style={styles.endpointTimeRow}>
              <Ionicons
                color={time.tone === 'critical' ? Colors.danger : Colors.success}
                name="time-outline"
                size={14}
              />
              <Text numberOfLines={1} style={styles.endpointTimeLabel}>{time.label}</Text>
              <DataText
                numberOfLines={1}
                style={[
                  styles.endpointTimeValue,
                  time.tone === 'critical' ? styles.endpointTimeValueCritical : null,
                ]}
              >
                {time.value}
              </DataText>
            </View>
          ) : null}
        </View>
        <DataText style={styles.aidStationSummaryDistance}>{formatStationDistance(distanceKm, locale)}</DataText>
      </View>
    </View>
  );
}

function getSegmentElevation(
  currentValue: number | null,
  previousValue: number | null | undefined,
  hasPrevious: boolean,
) {
  if (currentValue === null) return null;
  if (hasPrevious && previousValue == null) return null;
  return Math.max(0, Math.round(currentValue - (previousValue ?? 0)));
}

function SegmentConnector({
  targetKm,
  targetElevationGainM,
  targetElevationLossM,
  previousStation,
  segmentLabel,
  elevationGainLabel,
  elevationLossLabel,
  theme,
  plannedDurationMinutes,
  plannedDurationLabel,
  locale,
  terrainSegments = null,
}: {
  /** Course terrain on the list's distance axis; the card shows its own km range. */
  terrainSegments?: CourseTerrainSegment[] | null;
  targetKm: number;
  targetElevationGainM: number | null;
  targetElevationLossM: number | null;
  previousStation?: RacebookAidStation;
  segmentLabel: string;
  elevationGainLabel: string;
  elevationLossLabel: string;
  theme: ResolvedRacebookTheme;
  plannedDurationMinutes?: number | null;
  plannedDurationLabel: string;
  locale: 'fr' | 'en';
}) {
  const { t } = useI18n();
  const terrainShareText = useCourseTerrainShareText();
  const fromKm = previousStation?.km ?? 0;
  const segmentDistance = Math.max(0, targetKm - fromKm);
  const terrainShares = terrainSegments ? courseTerrainSectionShares(terrainSegments, fromKm, targetKm) : [];
  const segmentGain = getSegmentElevation(
    targetElevationGainM,
    previousStation?.organizerDetails.cumulativeElevationGainM,
    Boolean(previousStation),
  );
  const segmentLoss = getSegmentElevation(
    targetElevationLossM,
    previousStation?.organizerDetails.cumulativeElevationLossM,
    Boolean(previousStation),
  );

  return (
    <View
      accessible
      accessibilityLabel={[
        segmentLabel,
        formatStationDistance(segmentDistance, locale),
        segmentGain !== null ? `${elevationGainLabel} ${segmentGain} m` : null,
        segmentLoss !== null ? `${elevationLossLabel} ${segmentLoss} m` : null,
        plannedDurationMinutes !== null && plannedDurationMinutes !== undefined
          ? `${plannedDurationLabel} ${formatDuration(plannedDurationMinutes)}`
          : null,
        terrainShares.length > 0
          ? t.courseTerrain.sectionLabel.replace('{summary}', terrainShareText(terrainShares))
          : null,
      ].filter(Boolean).join(', ')}
      style={styles.segmentRow}
    >
      <View style={styles.segmentRail}>
        <TrailRail color={theme.accentGraphicColor} style={styles.timelineRail} />
        <View
          style={[
            styles.directionMarker,
            {
              backgroundColor: theme.accentSurfaceColor,
              borderColor: theme.accentBorderColor,
            },
          ]}
        >
          <Ionicons color={theme.accentGraphicColor} name="arrow-down" size={13} />
        </View>
      </View>

      <View
        style={[
          styles.segmentSummary,
          {
            backgroundColor: theme.accentSurfaceColor,
            borderColor: theme.accentBorderColor,
          },
        ]}
      >
        <Text numberOfLines={1} style={[styles.segmentLabel, { color: theme.accentForegroundColor }]}>
          {segmentLabel}
        </Text>
        <View style={styles.segmentMetrics}>
          <View style={styles.segmentMetricItem}>
            <Ionicons color={Colors.textSecondary} name="resize-outline" size={13} />
            <DataText style={styles.segmentMetric}>{formatStationDistance(segmentDistance, locale)}</DataText>
          </View>
          {segmentGain !== null ? (
            <View style={styles.segmentMetricItem}>
              <Ionicons color={Colors.textSecondary} name="trending-up-outline" size={13} />
              <Text style={styles.segmentMetricLabel}>{elevationGainLabel}</Text>
              <DataText style={styles.segmentMetric}>{segmentGain} m</DataText>
            </View>
          ) : null}
          {segmentLoss !== null ? (
            <View style={styles.segmentMetricItem}>
              <Ionicons color={Colors.textSecondary} name="trending-down-outline" size={13} />
              <Text style={styles.segmentMetricLabel}>{elevationLossLabel.replace('-', '−')}</Text>
              <DataText style={styles.segmentMetric}>{segmentLoss} m</DataText>
            </View>
          ) : null}
          {plannedDurationMinutes !== null && plannedDurationMinutes !== undefined ? (
            <View style={styles.segmentMetricItem}>
              <Ionicons color={Colors.success} name="time-outline" size={13} />
              <Text style={[styles.segmentMetricLabel, styles.segmentPlannedMetric]}>{plannedDurationLabel}</Text>
              <DataText style={[styles.segmentMetric, styles.segmentPlannedMetric]}>{formatDuration(plannedDurationMinutes)}</DataText>
            </View>
          ) : null}
        </View>
        {terrainSegments && terrainShares.length > 0 ? (
          // The ground of the tronçon: what the runner has underfoot between the two cards.
          <CourseTerrainSectionSplit fromKm={fromKm} legend="swatches" segments={terrainSegments} toKm={targetKm} />
        ) : null}
      </View>
    </View>
  );
}

export function RacebookAidStationsSection({
  locale,
  stations,
  finish,
  startTime = null,
  theme,
  copy,
  onOpenStation,
  personalPlanByStationId = {},
  finishPersonalPlan = null,
  officialCutoffDisplayByStationId = {},
  officialFinishCutoffDisplay = null,
  onEditPersonalPlanStation,
  weather = null,
  terrain = null,
}: RacebookAidStationsSectionProps) {
  const finishStation = resolveRacebookFinishStation(stations);
  // One detail sheet for the whole list, never one Modal per card.
  const detailSheet = useDetailSheetItem<AidStationDetail>();
  const openStationDetail = (detail: AidStationDetail) => {
    onOpenStation?.(detail.station);
    detailSheet.open(detail);
  };
  const detail = detailSheet.item;
  // The sky of a card: its own weather, or the quiet band once the list has a forecast.
  const weatherRow = (line: CourseWeatherInlineLine | undefined) => (
    weather?.showBands
      ? <CourseWeatherSky emptyLabel={weather.emptyLabel} line={line} timeZone={weather.timeZone} />
      : null
  );
  const terrainSegments = terrain?.segments ?? null;
  const aidStations = finishStation ? stations.slice(0, -1) : stations;
  const previousStation = aidStations[aidStations.length - 1];
  const finishSegmentLabel = previousStation
    ? copy.aidFromPrevious.replace('{name}', previousStation.name)
    : copy.aidFromStart;

  return (
    <View style={styles.aidStationsWrap}>
      {weather?.status ? (
        <View style={styles.weatherStatus}>
          <Ionicons accessible={false} color={Colors.textSecondary} name="partly-sunny-outline" size={16} />
          <View style={styles.weatherStatusBody}>{weather.status}</View>
        </View>
      ) : null}
      <View style={styles.timelineEndpointRow}>
        <View style={styles.timelineEndpointCard}>
          <EndpointCard
            label={copy.startLabel}
            distanceKm={0}
            locale={locale}
            time={startTime ? { label: copy.startLabel, value: startTime, tone: 'positive' } : null}
            weather={weatherRow(weather?.start)}
          />
        </View>
      </View>
      {aidStations.length === 0 && !finishStation ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyText}>{copy.emptyMessage}</Text>
        </View>
      ) : null}
      {aidStations.map((station, index) => {
        const previousStation = index > 0 ? stations[index - 1] : undefined;
        const segmentLabel = previousStation
          ? copy.aidFromPrevious.replace('{name}', previousStation.name)
          : copy.aidFromStart;

        return (
          <View key={station.id}>
            <SegmentConnector
              targetKm={station.km}
              targetElevationGainM={station.organizerDetails.cumulativeElevationGainM}
              targetElevationLossM={station.organizerDetails.cumulativeElevationLossM}
              previousStation={previousStation}
              segmentLabel={segmentLabel}
              elevationGainLabel={copy.aidElevationGain}
              elevationLossLabel={copy.aidElevationLoss}
              plannedDurationLabel={copy.plannedDuration}
              plannedDurationMinutes={estimatePersonalSegmentDuration(
                personalPlanByStationId[station.id],
                previousStation ? personalPlanByStationId[previousStation.id] : null,
              )}
              locale={locale}
              theme={theme}
              terrainSegments={terrainSegments}
            />
            <View style={styles.timelineStationRow}>
              <View style={styles.stationRail}>
                <TrailRail color={theme.accentGraphicColor} style={styles.timelineRail} />
                <View
                  style={[
                    styles.stationIndex,
                    {
                      backgroundColor: theme.primarySurfaceColor,
                      borderColor: theme.primaryBorderColor,
                    },
                  ]}
                >
                  <DataText style={[styles.stationIndexText, { color: theme.primaryColor }]}>R{index + 1}</DataText>
                </View>
              </View>
              <View style={styles.timelineCard}>
                <AidStationCard
                  station={station}
                  position={index + 1}
                  onOpenDetail={openStationDetail}
                  theme={theme}
                  copy={copy}
                  locale={locale}
                  personalPlan={personalPlanByStationId[station.id]}
                  officialCutoffDisplay={officialCutoffDisplayByStationId[station.id]}
                  onEditPersonalPlan={onEditPersonalPlanStation ? () => onEditPersonalPlanStation(station) : undefined}
                  weather={weatherRow(weather?.byStationId[station.id])}
                />
              </View>
            </View>
          </View>
        );
      })}
      <SegmentConnector
        targetKm={finish.distanceKm}
        targetElevationGainM={finish.elevationGainM}
        targetElevationLossM={finish.elevationLossM}
        previousStation={previousStation}
        segmentLabel={finishSegmentLabel}
        elevationGainLabel={copy.aidElevationGain}
        elevationLossLabel={copy.aidElevationLoss}
        plannedDurationLabel={copy.plannedDuration}
        plannedDurationMinutes={estimatePersonalSegmentDuration(
          finishPersonalPlan,
          previousStation ? personalPlanByStationId[previousStation.id] : null,
        )}
        locale={locale}
        theme={theme}
        terrainSegments={terrainSegments}
      />
      <View style={styles.timelineEndpointRow}>
        <View style={styles.timelineEndpointCard}>
          {finishStation ? (
            <AidStationCard
              station={finishStation}
              position={aidStations.length + 1}
              isFinish
              finishCutoffTime={finish.cutoffTime}
              displayDistanceKm={finish.distanceKm}
              onOpenDetail={openStationDetail}
              theme={theme}
              copy={copy}
              locale={locale}
              personalPlan={personalPlanByStationId[finishStation.id]}
              officialCutoffDisplay={officialCutoffDisplayByStationId[finishStation.id] ?? officialFinishCutoffDisplay}
              onEditPersonalPlan={onEditPersonalPlanStation ? () => onEditPersonalPlanStation(finishStation) : undefined}
              weather={weatherRow(weather?.finish)}
            />
          ) : (
            <EndpointCard
              label={finish.label}
              distanceKm={finish.distanceKm}
              locale={locale}
              weather={weatherRow(weather?.finish)}
              time={finish.cutoffTime ? {
                label: copy.aidCutoffTime,
                value: officialFinishCutoffDisplay ?? normalizeSimpleClock(finish.cutoffTime) ?? finish.cutoffTime,
                tone: 'critical',
              } : null}
            />
          )}
        </View>
      </View>
      {weather?.note || terrain?.note ? (
        <View style={styles.listNotes}>
          {weather?.note}
          {terrain?.note}
        </View>
      ) : null}
      <DetailSheet
        onClose={detailSheet.close}
        subtitle={detail ? `${detail.isFinish ? copy.finishLabel : `R${detail.position}`} · ${formatStationDistance(detail.distanceKm, locale)}` : null}
        testID="racebook-aid-station-detail-sheet"
        title={detail?.station.name ?? ''}
        visible={detailSheet.visible}
      >
        {detail ? (
          <AidStationDetailBody
            copy={copy}
            detail={detail}
            locale={locale}
            personalPlan={personalPlanByStationId[detail.station.id]}
            theme={theme}
          />
        ) : null}
      </DetailSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  timingRows: { gap: 5, paddingHorizontal: 14, paddingBottom: 10 },
  weatherStatus: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, paddingBottom: 10, paddingHorizontal: 4 },
  weatherStatusBody: { flex: 1, minWidth: 0 },
  listNotes: { gap: 6, paddingTop: 10, paddingHorizontal: 4 },
  passageSummary: { minHeight: 24, flexDirection: 'row', alignItems: 'center', gap: 5 },
  timingIcon: { width: 14, alignItems: 'center', justifyContent: 'center' },
  passageSummaryLabel: { flex: 1, color: Colors.success, fontSize: 12, lineHeight: 16, fontWeight: '700' },
  passageSummaryClock: { minWidth: 44, color: Colors.success, fontSize: 13, lineHeight: 17, fontWeight: '900', textAlign: 'right' },
  cutoffWarningAction: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center', borderRadius: 14, backgroundColor: Colors.dangerSurface },
  timingTrailingSpace: { width: 0, height: 1 },
  cutoffWarningText: { marginLeft: 19, color: Colors.danger, fontSize: 11, lineHeight: 15, fontWeight: '700' },
  timingRowPressed: { opacity: 0.62 },
  emptyCard: {
    padding: 16,
    borderRadius: 16,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  emptyText: { color: Colors.textSecondary, fontSize: 14, lineHeight: 20 },
  aidStationsWrap: { gap: 0 },
  timelineStationRow: { flexDirection: 'row', alignItems: 'stretch' },
  timelineCard: { flex: 1 },
  timelineEndpointRow: { width: '100%' },
  timelineEndpointCard: { width: '100%' },
  stationRail: {
    width: 42,
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingTop: 20,
  },
  segmentRow: { flexDirection: 'row', alignItems: 'stretch', minHeight: 62 },
  segmentRail: { width: 42, alignItems: 'center', justifyContent: 'center' },
  timelineRail: { position: 'absolute', left: 20, top: 0, bottom: 0, opacity: 0.7 },
  directionMarker: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    borderWidth: 1,
  },
  aidStationCard: {
    overflow: 'hidden',
    borderRadius: 16,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  aidStationSummary: {
    minHeight: 72,
    paddingHorizontal: 14,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  aidStationSummaryMain: { flex: 1, gap: 7 },
  aidStationTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stationIndex: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 17,
    borderWidth: 2,
  },
  stationIndexText: { fontSize: 11, fontWeight: '800' },
  aidStationName: { flex: 1, color: Colors.textPrimary, fontSize: 15, fontWeight: '700' },
  aidStationSummaryMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  serviceRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 5 },
  serviceIcon: {
    minHeight: 28,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    justifyContent: 'center',
    borderRadius: 14,
    borderWidth: 1,
  },
  serviceLabel: { fontSize: 10, lineHeight: 13, fontWeight: '700' },
  cutoffSummary: { minHeight: 24, flexDirection: 'row', alignItems: 'flex-start', gap: 5 },
  cutoffSummaryLabel: { flex: 1, color: Colors.danger, fontSize: 12, lineHeight: 16, fontWeight: '700' },
  cutoffSummaryClock: { minWidth: 44, maxWidth: '55%', flexShrink: 1, color: Colors.danger, fontSize: 13, lineHeight: 17, fontWeight: '900', textAlign: 'right' },
  endpointTimeRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  endpointTimeLabel: { flexShrink: 1, color: Colors.textSecondary, fontSize: 12, fontWeight: '600' },
  endpointTimeValue: { color: Colors.success, fontSize: 12, fontWeight: '800' },
  endpointTimeValueCritical: { color: Colors.danger },
  aidStationSummaryAction: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  aidStationSummaryDistance: { color: Colors.textPrimary, fontSize: 14, fontWeight: '700' },
  segmentSummary: {
    flex: 1,
    alignSelf: 'center',
    marginLeft: 14,
    marginVertical: 8,
    gap: 8,
    padding: 11,
    borderRadius: 12,
    borderWidth: 1,
  },
  segmentLabel: { color: Colors.textSecondary, fontSize: 12, fontWeight: '700' },
  segmentMetrics: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  segmentMetricItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  segmentMetric: { color: Colors.textPrimary, fontSize: 12, fontWeight: '700' },
  segmentMetricLabel: { color: Colors.textSecondary, fontSize: 12, fontWeight: '700' },
  segmentPlannedMetric: { color: Colors.success },
});
