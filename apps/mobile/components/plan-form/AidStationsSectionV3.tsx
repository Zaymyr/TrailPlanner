import Ionicons from '@expo/vector-icons/Ionicons';
import {
  forwardRef,
  useImperativeHandle,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactElement,
  type ReactNode
} from 'react';
import {
  LayoutChangeEvent,
  type LayoutRectangle,
  Platform,
  Pressable,
  StyleSheet,
  TouchableOpacity,
  View,
  type ViewStyle
} from 'react-native';
import {
  AidStationIcon,
  colors,
  mobileComponents,
  radius,
  shadows,
  spacing
} from '@pace-yourself/design-system';
import { TutorialTarget, type TutorialMeasurableTarget } from '../help/SpotlightTutorial';
import { ActionButton } from '../themed/ActionButton';
import { DataText } from '../themed/DataText';
import { Heading } from '../themed/Heading';
import { Text, Text as ThemedText } from '../themed/Text';
import { TrailBlaze, type TrailBlazeTone } from '../themed/TrailBlaze';
import { TrailTabs } from '../themed/TrailTabs';
import type { GaugeMetric } from './GaugeArc';
import { GaugesRow } from './GaugesRow';
import { AidStationCoveragePanel } from './AidStationCoveragePanel';
import { AidStationProfileSegmentCard } from './AidStationProfileSegmentCard';
import { PROFILE_MINI_CHART_INSETS, ProfileMiniChart } from './ProfileMiniChart';
import { CourseTerrainSectionSplit, CourseTerrainSegmentsNote } from '../course-terrain/CourseTerrainSummary';
import { CourseWeatherSky } from '../course-weather/CourseWeatherSky';
import type { CourseTerrainSegment } from '../../lib/courseTerrainShared';
import type { CourseWeatherInlineLine } from '../../lib/courseWeather';
import { SuppliesList } from './SuppliesList';
import type { EditingStation } from './EditStationModal';
import type {
  IntakeTimelineItem,
  PlanFormValues,
  PlanProduct,
  PlanTarget,
  SectionSummary,
  SectionTarget
} from './contracts';
import { adjustedPaceMinutesPerKm, getElevationSlice } from './profile-utils';
import {
  formatPace,
  formatSectionDuration,
  formatSectionTarget,
  formatTimelineMinute,
  getSegmentCardTitle,
  parsePaceInput,
} from './aidStationPresentationHelpers';
import { styles } from './styles';
import type { PlanEditTutorialTargetKey } from '../../hooks/usePlanEditTutorial';
import { findPlanViewAnchorAtFocus, getPlanViewScrollTarget } from '../../lib/planWorkspace';
import { compactPlanTimeline } from '../../lib/planTimelinePresentation';
import {
  getPreviewBoundaryTop,
  resolvePlanPreviewBoundary,
  type PreviewLimitReason,
} from '../../lib/planPreviewBoundary';
import { useI18n } from '../../lib/i18n';
import { formatDistance, formatDistanceRange, formatDistanceValue } from '../../lib/displayFormat';
import { resolveAidStationCardState, type CoverageSeverity } from '../../lib/aidStationCoverage';
import type { PremiumPaywallPlacement } from '../premium/PremiumUpsellModal';

/**
 * Planned passages of the Ravitos cards (display-only): the passage time of each aid station by
 * its index in `values.aidStations`, and the course weather at that passage when the plan is
 * linked to a catalog race with a forecast.
 */
export type PlanStationPassages = {
  byIndex: ReadonlyMap<number, {
    /** « 08:42 · +2h42 », « +2h42 » without a known start, the start clock for the start card. */
    timeLabel: string;
    weather?: CourseWeatherInlineLine;
  }>;
  weather: {
    timeZone: string;
    /** True once one passage has weather: every card then keeps its sky band (quiet when its own hour is missing). */
    showBands: boolean;
    emptyLabel: string;
    /** Status, fetch time and MET Norway attribution, once under the list. */
    note?: ReactNode;
  } | null;
};

type Props = {
  values: Pick<PlanFormValues, 'sectionSegments' | 'aidStations' | 'fatigueLevel' | 'startSupplies'>;
  basePaceMinutesPerKm: number;
  departId: string;
  arriveeId: string;
  expandedStations: Set<string>;
  toggleStation: (stationKey: string) => void;
  setEditingStation: (value: EditingStation) => void;
  removeAidStation: (index: number) => void;
  isLinkedRace?: boolean;
  /** Course terrain of the linked catalog race, already on the plan km axis (display-only). */
  courseTerrainSegments?: CourseTerrainSegment[] | null;
  /** Planned passage time and weather of each station card (Ravitos view). */
  passages?: PlanStationPassages | null;
  fillSuppliesAuto: () => void;
  isAutoFilling: boolean;
  autoFillLoadingMessage: string;
  nutritionNeedsChanged?: boolean;
  intermediateCount: number;
  getSupplies: (target: PlanTarget) => { productId: string; quantity: number }[];
  openPicker: (target: PlanTarget) => void;
  increaseQty: (target: PlanTarget, productId: string) => void;
  decreaseQty: (target: PlanTarget, productId: string) => void;
  removeSupply: (target: PlanTarget, productId: string) => void;
  productMap: Record<string, PlanProduct>;
  fuelLabels: Record<string, string>;
  getGaugeMetrics: (target: PlanTarget, sectionTarget?: SectionTarget) => GaugeMetric[];
  getGaugeColor: (key: GaugeMetric['key'], ratio: number) => string;
  formatGaugeValue: (metric: GaugeMetric, value: number) => string;
  getSectionSummary: (target: PlanTarget) => SectionSummary | null;
  getSectionIntakeTimeline: (
    target: PlanTarget,
    sectionDurationMin: number,
    sectionTarget?: SectionTarget,
  ) => IntakeTimelineItem[];
  getGaugeAnimateSignal: (target: PlanTarget) => number;
  getSectionSegmentControls: (
    target: PlanTarget,
  ) => {
    canSplit: boolean;
    canRemove: boolean;
  }[];
  onSplitSectionSegment: (target: PlanTarget, segmentIndex: number) => void;
  onRemoveSectionSegment: (target: PlanTarget, segmentIndex: number) => void;
  onUpdateSectionSegmentPaceAdjustment: (
    target: PlanTarget,
    segmentIndex: number,
    paceAdjustmentMinutesPerKm: number | undefined,
  ) => void;
  getParentScrollY: () => number;
  getSectionTop: () => number;
  parentFocusOffset: number;
  scrollParentTo: (y: number) => void;
  onViewModeChange?: (mode: PlanViewMode) => void;
  onToolbarLayout?: (top: number, height: number) => void;
  toolbarHidden?: boolean;
  previewMode?: boolean;
  previewUnlockStickyVisible?: boolean;
  onPreviewBoundaryLayout?: (top: number | null, height: number) => void;
  onPreviewLimitReached?: (reason: PreviewLimitReason, placement?: PremiumPaywallPlacement) => void;
  /** Locked plan of a runner without favorites: choosing products comes before unlocking. */
  onChooseProducts?: () => void;
  tutorial?: {
    onTargetMeasure: (targetKey: PlanEditTutorialTargetKey, layout: LayoutRectangle) => void;
    onTargetRegisterRef: (targetKey: PlanEditTutorialTargetKey, ref: TutorialMeasurableTarget) => void;
  };
};

export type PlanViewMode = 'stations' | 'sections' | 'profile';

/** How long after a station jump late-loading passage rows may still re-align it. */
const FOCUS_JUMP_REALIGN_MS = 6000;

/** Leading-edge blaze of a prepared station card, matching its wristband. */
const STATION_BLAZE_TONES: Record<CoverageSeverity, TrailBlazeTone> = {
  ok: 'brand',
  warning: 'warning',
  danger: 'danger',
};

type PreviewUnlockCtaProps = {
  compact?: boolean;
  /** Aid stations left to unlock once the products are spread; omitted before that. */
  hiddenAidStationCount?: number;
  hidden?: boolean;
  locale: string;
  onLayout?: (event: LayoutChangeEvent) => void;
  onPress: () => void;
};

export function PreviewUnlockCta({
  compact = false,
  hiddenAidStationCount = 0,
  hidden = false,
  locale,
  onLayout,
  onPress,
}: PreviewUnlockCtaProps) {
  const copy = useI18n().t.planWorkspace;
  const sampleTitle = hiddenAidStationCount > 1
    ? copy.previewHiddenAidStations.replace('{count}', String(hiddenAidStationCount))
    : hiddenAidStationCount === 1 ? copy.previewHiddenAidStation : null;
  return (
    <View
      accessibilityRole="summary"
      accessibilityElementsHidden={hidden}
      importantForAccessibility={hidden ? 'no-hide-descendants' : 'auto'}
      pointerEvents={hidden ? 'none' : 'auto'}
      onLayout={onLayout}
      style={[planDetailStyles.previewBoundary, compact && planDetailStyles.previewBoundaryCompact, hidden && { opacity: 0 }]}
    >
      {!compact ? (
        <>
          <Heading variant="h3" style={planDetailStyles.previewBoundaryTitle}>
            {sampleTitle ?? (locale === 'fr' ? 'Ton plan complet est juste en dessous' : 'Your complete plan is just below')}
          </Heading>
          <ThemedText tone="secondary" size="sm" style={planDetailStyles.previewBoundaryBody}>
            {sampleTitle ? copy.previewHiddenBody : locale === 'fr'
              ? 'Débloque les ravitos, les allures détaillées et toute ta stratégie nutrition.'
              : 'Unlock every aid station, detailed pacing, and your complete nutrition strategy.'}
          </ThemedText>
        </>
      ) : null}
      {/* Preview mode's main action: the screen's enamel plate. */}
      <ActionButton onPress={onPress}>
        {locale === 'fr' ? 'Débloquer mon plan' : 'Unlock my plan'}
      </ActionButton>
    </View>
  );
}

export type AidStationsSectionHandle = {
  focusAidStation: (stationId: string) => boolean;
  selectViewMode: (mode: PlanViewMode) => void;
  updateParentScroll: (scrollY: number) => void;
};

type ToolbarProps = {
  mode: PlanViewMode;
  onSelectMode: (mode: PlanViewMode) => void;
  compact?: boolean;
  tutorial?: Props['tutorial'];
};

export function AidStationsToolbar({
  mode,
  onSelectMode,
  compact = false,
  tutorial,
}: ToolbarProps) {
  return (
    <View style={[planDetailStyles.toolbar, compact && planDetailStyles.toolbarCompact]}>
      <TutorialTarget
        onMeasure={tutorial?.onTargetMeasure ?? (() => undefined)}
        onRegisterRef={tutorial?.onTargetRegisterRef}
        style={compact ? planDetailStyles.toolbarTabsTargetCompact : undefined}
        targetKey="views"
      >
        <TrailTabs
          activeKey={mode}
          onChange={onSelectMode}
          stretch
          tabs={[
            { key: 'stations', label: 'Ravitos' },
            { key: 'profile', label: 'Allures' },
            { key: 'sections', label: 'Chronologie' },
          ]}
        />
      </TutorialTarget>
    </View>
  );
}

export const AidStationsSectionV3 = forwardRef<AidStationsSectionHandle, Props>(function AidStationsSectionV3({
  values,
  basePaceMinutesPerKm,
  departId,
  arriveeId,
  expandedStations,
  toggleStation,
  setEditingStation,
  removeAidStation,
  isLinkedRace = false,
  courseTerrainSegments = null,
  passages = null,
  fillSuppliesAuto,
  isAutoFilling,
  autoFillLoadingMessage,
  nutritionNeedsChanged = false,
  intermediateCount,
  getSupplies,
  openPicker,
  increaseQty,
  decreaseQty,
  removeSupply,
  productMap,
  fuelLabels,
  getGaugeMetrics,
  getGaugeColor,
  formatGaugeValue,
  getSectionSummary,
  getSectionIntakeTimeline,
  getGaugeAnimateSignal,
  getSectionSegmentControls,
  onSplitSectionSegment,
  onRemoveSectionSegment,
  onUpdateSectionSegmentPaceAdjustment,
  getParentScrollY,
  getSectionTop,
  parentFocusOffset,
  scrollParentTo,
  onViewModeChange,
  onToolbarLayout,
  toolbarHidden = false,
  previewMode = false,
  previewUnlockStickyVisible = false,
  onPreviewBoundaryLayout,
  onPreviewLimitReached,
  onChooseProducts,
  tutorial,
}: Props, ref) {
  const { locale, t } = useI18n();
  const pendingSyncRef = useRef<null | { mode: PlanViewMode; stationId: string | null }>(null);
  const activeViewTopRef = useRef(0);
  const previewBoundaryLocalRef = useRef<{ top: number; height: number } | null>(null);
  const focusedAidStationIdRef = useRef<string | null>(values.aidStations[0]?.id ?? null);
  /** Last « open the plan at this station » jump, kept briefly so late card growth can re-align it. */
  const focusJumpRef = useRef<{ stationId: string; at: number } | null>(null);
  const previewBoundary = useMemo(
    () => resolvePlanPreviewBoundary(values.aidStations, departId, {
      arriveeId,
      productsDistributed: (values.startSupplies?.length ?? 0) > 0
        || values.aidStations.some((station) => (station.supplies?.length ?? 0) > 0),
    }),
    [arriveeId, departId, values.aidStations, values.startSupplies],
  );
  const reportPreviewBoundaryLayout = useCallback(() => {
    const local = previewBoundaryLocalRef.current;
    if (!local) return;
    onPreviewBoundaryLayout?.(
      getPreviewBoundaryTop(activeViewTopRef.current, local.top),
      local.height,
    );
  }, [onPreviewBoundaryLayout]);
  useEffect(() => {
    if (previewMode) return;
    previewBoundaryLocalRef.current = null;
    onPreviewBoundaryLayout?.(null, 0);
  }, [onPreviewBoundaryLayout, previewMode]);
  const viewAnchorsRef = useRef<
    Record<
      PlanViewMode,
      Record<
        number,
        {
          top: number;
          bottom: number;
        }
      >
    >
  >({
    stations: {},
    sections: {},
    profile: {},
  });
  const [selectedViewMode, setSelectedViewMode] = useState<PlanViewMode>('stations');
  const [focusedAidStationId, setFocusedAidStationId] = useState<string | null>(values.aidStations[0]?.id ?? null);
  const [paceDrafts, setPaceDrafts] = useState<Record<string, string>>({});
  const hasAnyDistributedProducts = (values.startSupplies?.length ?? 0) > 0
    || values.aidStations.some((station) => (station.supplies?.length ?? 0) > 0);
  const [anchorsVersion, setAnchorsVersion] = useState(0);
  const aidStationsMetaKey = useMemo(
    () =>
      values.aidStations
        .map(
          (station) =>
            `${station.id ?? ''}|${station.distanceKm}|${station.pauseMinutes ?? 0}|${station.name}|${station.waterRefill !== false}|${station.solidRefill !== false}|${station.assistanceAllowed !== false}`,
        )
        .join(';'),
    [values.aidStations],
  );
  const paceStepMinutes = 5 / 60;

  function getStationBadge(index: number, stationId: string | undefined) {
    if (stationId === departId) return 'D';
    if (stationId === arriveeId) return 'A';
    return `R${index}`;
  }

  function renderStationBadge(label: string, compact = false) {
    return (
      <View style={[compact ? styles.stationBadgeMini : styles.stationBadge, planDetailStyles.stationBadge]}>
        <AidStationIcon
          color={colors.brand.forest}
          size={compact ? 13 : 15}
          strokeWidth={2.1}
        />
        <DataText
          tone="brand"
          size="xs"
          weight="semibold"
          style={compact ? planDetailStyles.stationBadgeMiniText : planDetailStyles.stationBadgeText}
        >
          {label}
        </DataText>
      </View>
    );
  }

  /** Expand / collapse affordance of a station card (decorative: the card carries the label). */
  function renderExpandChevron(isExpanded: boolean) {
    return (
      <Ionicons
        accessibilityElementsHidden
        color={colors.brand.forest}
        importantForAccessibility="no"
        name={isExpanded ? 'chevron-up' : 'chevron-down'}
        size={18}
        style={styles.chevronIcon}
      />
    );
  }

  function renderPauseBadge(pauseMinutes: number | undefined) {
    const safePause = Math.max(0, Math.round(pauseMinutes ?? 0));
    if (safePause <= 0) return null;

    return (
      <View style={styles.stationPauseBadge}>
        <Text style={styles.stationPauseText}>+{safePause} min</Text>
      </View>
    );
  }

  /** Sky band of a station card: the weather at the planned passage, quiet when outside the forecast. */
  function renderStationSky(index: number) {
    if (!passages?.weather?.showBands || !passages.byIndex.has(index)) return null;
    return (
      <CourseWeatherSky
        emptyLabel={passages.weather.emptyLabel}
        line={passages.byIndex.get(index)?.weather}
        style={planDetailStyles.stationSky}
        timeZone={passages.weather.timeZone}
      />
    );
  }

  /** Planned passage time of a station card (the runner's start for the start card). */
  function renderPassageRow(index: number, isDepart: boolean) {
    const passage = passages?.byIndex.get(index);
    if (!passage) return null;
    return (
      <View style={planDetailStyles.passageRow}>
        <Ionicons accessible={false} color={colors.brand.forest} name="time-outline" size={14} />
        <ThemedText size="xs" tone="secondary" weight="semibold">
          {isDepart ? t.planWorkspace.plannedDeparture : t.planWorkspace.plannedPassage}
        </ThemedText>
        <DataText size="sm" tone="brand" weight="bold">{passage.timeLabel}</DataText>
      </View>
    );
  }

  function getServiceLabel(waterRefill: boolean, solidRefill: boolean) {
    if (waterRefill && solidRefill) return 'Eau + solide';
    if (waterRefill) return 'Eau seulement';
    if (solidRefill) return 'Solide seulement';
    return 'Aucun service';
  }

  function renderServiceChips(station: PlanFormValues['aidStations'][number], isDepart: boolean, isArrivee: boolean) {
    if (isArrivee) return null;

    const waterRefill = isDepart || station.waterRefill !== false;
    const solidRefill = isDepart || station.solidRefill !== false;
    const assistanceAllowed = isDepart || station.assistanceAllowed !== false;
    const serviceLabel = isDepart ? 'Stock initial' : getServiceLabel(waterRefill, solidRefill);
    const active = waterRefill || solidRefill;

    return (
      <View style={styles.stationServiceChipRow}>
        <View style={[styles.stationServiceChip, active && styles.stationServiceChipActive]}>
          <Ionicons
            name={waterRefill && solidRefill ? 'restaurant-outline' : waterRefill ? 'water-outline' : solidRefill ? 'nutrition-outline' : 'remove-circle-outline'}
            size={13}
            color={active ? colors.brand.forest : colors.text.tertiary}
          />
          <Text style={[styles.stationServiceChipText, active && styles.stationServiceChipTextActive]}>
            {serviceLabel}
          </Text>
        </View>
        {!isDepart ? (
          <View style={[styles.stationServiceChip, assistanceAllowed && styles.stationServiceChipActive]}>
            <Ionicons
              name={assistanceAllowed ? 'people-outline' : 'walk-outline'}
              size={13}
              color={assistanceAllowed ? colors.brand.forest : colors.text.tertiary}
            />
            <Text style={[styles.stationServiceChipText, assistanceAllowed && styles.stationServiceChipTextActive]}>
              {assistanceAllowed ? 'Assistance' : 'Sans assistance'}
            </Text>
          </View>
        ) : null}
      </View>
    );
  }

  function setPaceDraft(key: string, value: string) {
    setPaceDrafts((prev) => ({ ...prev, [key]: value }));
  }

  function clearPaceDraft(key: string) {
    setPaceDrafts((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  function applyAbsolutePace(
    target: 'start' | number,
    segmentIndex: number,
    paceMinutesPerKm: number | undefined,
    referencePaceMinutesPerKm: number,
    draftKey?: string,
  ) {
    if (paceMinutesPerKm === undefined) {
      onUpdateSectionSegmentPaceAdjustment(target, segmentIndex, undefined);
      if (draftKey) clearPaceDraft(draftKey);
      return;
    }

    const nextPace = Math.max(0.01, paceMinutesPerKm);
    onUpdateSectionSegmentPaceAdjustment(target, segmentIndex, nextPace - referencePaceMinutesPerKm);
    if (draftKey) {
      setPaceDraft(draftKey, formatPace(nextPace));
    }
  }

  function getStationIdentity(index: number) {
    const station = values.aidStations[index];
    if (!station) return null;
    return station.id ?? `__station_index_${index}`;
  }

  function getStationIdAtIndex(index: number) {
    return getStationIdentity(index);
  }

  function getStationIndexById(stationId: string | null | undefined, fallbackIndex = 0) {
    if (!stationId) return fallbackIndex;
    const resolvedIndex = values.aidStations.findIndex((_, index) => getStationIdentity(index) === stationId);
    return resolvedIndex >= 0 ? resolvedIndex : fallbackIndex;
  }

  function commitFocusedAidStation(index: number) {
    const nextStationId = getStationIdAtIndex(index);
    focusedAidStationIdRef.current = nextStationId;
    setFocusedAidStationId((prev) => (prev === nextStationId ? prev : nextStationId));
    return nextStationId;
  }

  const contextAnchorIndex = useMemo(() => {
    return getStationIndexById(focusedAidStationId, 0);
  }, [focusedAidStationId, values.aidStations]);

  useEffect(() => {
    const nextIndex = getStationIndexById(focusedAidStationIdRef.current, -1);
    if (nextIndex >= 0) {
      setFocusedAidStationId((prev) => (prev === focusedAidStationIdRef.current ? prev : focusedAidStationIdRef.current));
      return;
    }

    const fallbackStationId = values.aidStations[0]?.id ?? null;
    focusedAidStationIdRef.current = fallbackStationId;
    setFocusedAidStationId((prev) => (prev === fallbackStationId ? prev : fallbackStationId));
  }, [values.aidStations]);

  const registerAnchor = useCallback((mode: PlanViewMode, index: number, event: LayoutChangeEvent) => {
    const { y, height } = event.nativeEvent.layout;
    const nextTop = Math.round(y);
    const nextBottom = Math.round(y + height);
    const prev = viewAnchorsRef.current[mode][index];
    if (prev?.top === nextTop && prev?.bottom === nextBottom) return;
    viewAnchorsRef.current[mode][index] = { top: nextTop, bottom: nextBottom };
    setAnchorsVersion((prevVersion) => prevVersion + 1);
  }, []);

  function getTopVisibleAnchor(mode: PlanViewMode, parentScrollY = getParentScrollY()) {
    // Ghost cards are a visual teaser, not navigation targets or editable context.
    if (previewMode) {
      return {
        index: previewBoundary.departureIndex,
        stationId: getStationIdAtIndex(previewBoundary.departureIndex),
      };
    }
    const focusLineY = parentScrollY + parentFocusOffset - getSectionTop() - activeViewTopRef.current;

    const anchors = Object.entries(viewAnchorsRef.current[mode])
      .map(([index, anchor]) => ({ index: Number(index), top: anchor.top, bottom: anchor.bottom }))
      .sort((a, b) => a.top - b.top);

    if (anchors.length === 0) {
      return { index: 0, stationId: getStationIdAtIndex(0) };
    }

    const chosen = findPlanViewAnchorAtFocus(anchors, focusLineY) ?? anchors[0];
    return {
      index: chosen.index,
      stationId: getStationIdAtIndex(chosen.index),
    };
  }

  function getAnchorTopForStation(mode: PlanViewMode, stationId: string | null | undefined) {
    const anchorIndex = getStationIndexById(stationId, 0);
    const anchor = viewAnchorsRef.current[mode][anchorIndex];
    if (!anchor) return null;
    return { anchorIndex, top: anchor.top };
  }

  function alignParentScroll(
    nextMode: PlanViewMode,
    stationId = focusedAidStationIdRef.current,
  ) {
    const targetAnchor = getAnchorTopForStation(nextMode, stationId);
    if (!targetAnchor) return false;
    const nextParentScrollY = getPlanViewScrollTarget(
      getSectionTop(),
      activeViewTopRef.current,
      targetAnchor.top,
      parentFocusOffset,
    );
    scrollParentTo(nextParentScrollY);
    return true;
  }

  function captureFocusedStation(mode: PlanViewMode, parentScrollY = getParentScrollY()) {
    const anchor = getTopVisibleAnchor(mode, parentScrollY);
    commitFocusedAidStation(anchor.index);
    return anchor;
  }

  function switchViewMode(nextMode: PlanViewMode) {
    if (nextMode === selectedViewMode) return;
    const capturedFocus = captureFocusedStation(selectedViewMode);
    pendingSyncRef.current = { mode: nextMode, stationId: capturedFocus.stationId };
    viewAnchorsRef.current[nextMode] = {};
    setSelectedViewMode(nextMode);
    onViewModeChange?.(nextMode);
  }

  useEffect(() => {
    const pendingSync = pendingSyncRef.current;
    if (!pendingSync) return;
    if (alignParentScroll(pendingSync.mode, pendingSync.stationId)) {
      pendingSyncRef.current = null;
    }
  }, [aidStationsMetaKey, anchorsVersion, selectedViewMode]);

  // Passage rows and sky bands load after the first layout (departure, then forecast) and make the
  // cards above a jump target taller: re-arm the one-shot alignment while the jump is still fresh,
  // so the next anchor update puts the target back under the header.
  useEffect(() => {
    const jump = focusJumpRef.current;
    if (!passages || !jump || selectedViewMode !== 'stations') return;
    if (Date.now() - jump.at > FOCUS_JUMP_REALIGN_MS) {
      focusJumpRef.current = null;
      return;
    }
    pendingSyncRef.current = { mode: 'stations', stationId: jump.stationId };
  }, [passages, selectedViewMode]);

  useImperativeHandle(ref, () => ({
    focusAidStation: (stationId: string) => {
      const index = getStationIndexById(stationId, -1);
      if (index < 0) return false;
      commitFocusedAidStation(index);
      focusJumpRef.current = { stationId, at: Date.now() };
      pendingSyncRef.current = { mode: 'stations', stationId };
      if (selectedViewMode !== 'stations') {
        viewAnchorsRef.current.stations = {};
        setSelectedViewMode('stations');
        onViewModeChange?.('stations');
      } else {
        requestAnimationFrame(() => { alignParentScroll('stations', stationId); });
      }
      return true;
    },
    selectViewMode: switchViewMode,
    updateParentScroll: (scrollY: number) => {
      const anchor = getTopVisibleAnchor(selectedViewMode, scrollY);
      if (anchor.stationId !== focusedAidStationIdRef.current) {
        commitFocusedAidStation(anchor.index);
      }
    },
  }));

  function renderCoveragePanel(target: PlanTarget, summary: SectionSummary | null, compact = false) {
    return (
      <AidStationCoveragePanel
        target={target}
        summary={summary}
        compact={compact}
        getGaugeMetrics={getGaugeMetrics}
        prepared={hasAnyDistributedProducts}
      />
    );
  }

  /**
   * Station cards stay white: the wristband and title tell the state, this
   * leading-edge blaze (TopoCard geometry, anchored to the header row so a sky
   * band above it does not move it) reinforces it, and each collapsed
   * ring is named with the off-target name emphasized. Before any
   * distribution the card stays neutral: no blaze, track-only rings.
   */
  function renderStationBlaze(metrics: GaugeMetric[]) {
    const { status } = resolveAidStationCardState(metrics, hasAnyDistributedProducts);
    if (status === 'unprepared') return null;
    return (
      <TrailBlaze
        geometry={mobileComponents.topoCard.edgeBlaze}
        style={planDetailStyles.stationBlaze}
        tone={STATION_BLAZE_TONES[status]}
      />
    );
  }

  function renderCollapsedCoverage(target: PlanTarget, summary: SectionSummary | null, metrics: GaugeMetric[]) {
    const cardState = resolveAidStationCardState(metrics, hasAnyDistributedProducts);
    return (
      <>
        {renderCoveragePanel(target, summary, true)}
        <View style={styles.collapsedGaugeRow}>
          <GaugesRow
            metrics={metrics}
            formatGaugeValue={formatGaugeValue}
            getGaugeColor={getGaugeColor}
            compact
            neutral={cardState.status === 'unprepared'}
            labelTones={cardState.metricTones}
          />
        </View>
      </>
    );
  }

  function renderStationsView() {
    // Short visible label so the plate stays on one line; screen readers keep the full sentence.
    const autoFillLabel = t.planWorkspace.distributeProductsAccessibility;
    // Locked plan: a first distribution is already shown, so there is nothing left to press here.
    const sampleShown = previewMode && hasAnyDistributedProducts;
    const chooseProducts = previewMode && !sampleShown ? onChooseProducts : undefined;
    const clearElements: ReactElement[] = [
      <View key="nutrition-preparation" style={planDetailStyles.nutritionPreparation}>
        <Heading variant="h3" style={planDetailStyles.nutritionPreparationTitle}>
          {sampleShown
            ? t.planWorkspace.sampleTitle
            : locale === 'fr' ? 'Préparer ma nutrition' : 'Prepare my nutrition'}
        </Heading>
        <ThemedText tone="secondary" size="sm">
          {sampleShown ? t.planWorkspace.sampleBody : chooseProducts ? t.planWorkspace.sampleNeedsFavorites : locale === 'fr'
            ? 'Répartis tes produits favoris selon tes besoins et les caractéristiques du parcours.'
            : 'Distribute your favorite products according to your needs and the course profile.'}
        </ThemedText>
        {nutritionNeedsChanged ? (
          <TouchableOpacity accessibilityRole="button" onPress={fillSuppliesAuto} style={styles.autoFillPreviewChange}>
            <Ionicons name="refresh" size={18} color={colors.brand.forest} />
            <Text style={styles.autoFillPreviewChangeText}>
              {locale === 'fr' ? 'Tes besoins ont changé — Répartir à nouveau' : 'Your needs changed — Distribute again'}
            </Text>
          </TouchableOpacity>
        ) : null}
        {sampleShown ? null : <TutorialTarget
          onMeasure={tutorial?.onTargetMeasure ?? (() => undefined)}
          onRegisterRef={tutorial?.onTargetRegisterRef}
          targetKey="autoFill"
        >
          {/*
            Main action of the Ravitos view: the screen's one enamel plate.
            In preview mode "Débloquer mon plan" holds the plate, so the
            premium-gated variant is a ticket with the lock in its stub.
          */}
          <ActionButton
            accessibilityLabel={chooseProducts ? t.nutrition.chooseProducts : autoFillLabel}
            fullWidth
            isLoading={isAutoFilling}
            leading={(
              <Ionicons
                color={previewMode ? colors.trail.ticketInk : colors.text.inverse}
                name={chooseProducts ? 'heart-outline' : previewMode ? 'lock-closed' : 'sparkles'}
                size={16}
              />
            )}
            onPress={chooseProducts ?? fillSuppliesAuto}
            textStyle={planDetailStyles.nutritionPreparationButtonText}
            variant={previewMode ? 'secondary' : 'primary'}
          >
            {chooseProducts ? t.nutrition.chooseProducts : previewMode ? t.planWorkspace.distributeProductsPremium : t.planWorkspace.distributeProducts}
          </ActionButton>
          {isAutoFilling ? (
            <ThemedText
              accessibilityLiveRegion="polite"
              size="sm"
              style={planDetailStyles.nutritionPreparationLoading}
              tone="secondary"
            >
              {autoFillLoadingMessage}
            </ThemedText>
          ) : null}
        </TutorialTarget>}
      </View>,
    ];
    const ghostElements: ReactElement[] = [];

    values.aidStations.forEach((station, index) => {
      const isClear = !previewMode
        || index === previewBoundary.departureIndex
        || index === previewBoundary.clearAidStationIndex;
      const targetElements = !isClear
        ? ghostElements
        : clearElements;
      const isDepart = station.id === departId;
      const isArrivee = station.id === arriveeId;
      const stationKey = station.id ?? String(index);
      const isExpanded = expandedStations.has(stationKey);
      const isFocused = index === contextAnchorIndex;
      const targetKey: PlanTarget = isDepart ? 'start' : index;
      const summary = !isArrivee ? getSectionSummary(targetKey) : null;
      const sectionTarget = formatSectionTarget(summary);
      const metrics = isArrivee ? [] : getGaugeMetrics(targetKey, sectionTarget);
      const animateSignal = isArrivee ? 0 : getGaugeAnimateSignal(targetKey);
      // Passage times and weather are plan details: in preview mode only the clear (start) card
      // shows them, never the ghost teaser cards.
      const showConditions = targetElements === clearElements;
      const stationSky = showConditions ? renderStationSky(index) : null;
      const passageRow = showConditions ? renderPassageRow(index, isDepart) : null;

      let card: ReactElement;

      if (isDepart) {
        card = (
          <Pressable
            key={stationKey}
            accessibilityLabel={`${station.name}, ${formatDistance(station.distanceKm, locale)}, ${isExpanded ? 'réduire' : 'développer'}`}
            accessibilityRole="button"
            onPress={() => toggleStation(stationKey)}
            style={[
              styles.stationCard,
              planDetailStyles.stationCard,
              planDetailStyles.cardWhite,
              isFocused && styles.stationCardFocused,
              isFocused && planDetailStyles.stationCardFocused,
            ]}
            onLayout={(event) => registerAnchor('stations', index, event)}
          >
            {stationSky}
            <View style={styles.stationHeaderRow}>
              {renderStationBlaze(metrics)}
              {renderStationBadge(getStationBadge(index, station.id))}
              <Heading variant="h3" numberOfLines={1} style={planDetailStyles.stationName}>
                {station.name}
              </Heading>
              {renderPauseBadge(station.pauseMinutes)}
              <DataText tone="secondary" size="xs" weight="medium" style={planDetailStyles.stationKm}>
                {formatDistance(station.distanceKm, locale)}
              </DataText>
              {renderExpandChevron(isExpanded)}
            </View>
            {passageRow}
            {renderServiceChips(station, isDepart, isArrivee)}
            {isExpanded && (
              <>
                <View style={styles.cardDivider} />
                {renderCoveragePanel('start', summary)}
                <GaugesRow
                  metrics={metrics}
                  formatGaugeValue={formatGaugeValue}
                  getGaugeColor={getGaugeColor}
                  animateSignal={animateSignal}
                  neutral={!hasAnyDistributedProducts}
                />
                <SuppliesList
                  supplies={getSupplies('start')}
                  productMap={productMap}
                  fuelLabels={fuelLabels}
                  onOpenPicker={() => openPicker('start')}
                  onIncreaseQty={(productId) => increaseQty('start', productId)}
                  onDecreaseQty={(productId) => decreaseQty('start', productId)}
                  onRemoveSupply={(productId) => removeSupply('start', productId)}
                  previewIntent={previewMode ? () => onPreviewLimitReached?.('press', 'nutrition') : undefined}
                />
              </>
            )}
            {!isExpanded && renderCollapsedCoverage('start', summary, metrics)}
          </Pressable>
        );
      } else if (isArrivee) {
        card = (
          <View
            key={stationKey}
            style={[
              styles.stationCard,
              planDetailStyles.stationCard,
              planDetailStyles.cardWhite,
              isFocused && styles.stationCardFocused,
              isFocused && planDetailStyles.stationCardFocused,
            ]}
            onLayout={(event) => registerAnchor('stations', index, event)}
          >
            {stationSky}
            <View style={styles.stationHeaderRow}>
              {renderStationBadge(getStationBadge(index, station.id))}
              <Heading variant="h3" numberOfLines={1} style={planDetailStyles.stationName}>
                {station.name}
              </Heading>
              {renderPauseBadge(station.pauseMinutes)}
              <DataText tone="secondary" size="xs" weight="medium" style={planDetailStyles.stationKm}>
                {formatDistance(station.distanceKm, locale)}
              </DataText>
            </View>
            {passageRow}
            {renderServiceChips(station, isDepart, isArrivee)}
          </View>
        );
      } else {
        card = (
          <Pressable
            key={stationKey}
            {...(isClear ? { onPress: () => toggleStation(stationKey) } : {})}
            style={[
              styles.stationCard,
              planDetailStyles.stationCard,
              planDetailStyles.cardWhite,
              isFocused && styles.stationCardFocused,
              isFocused && planDetailStyles.stationCardFocused,
            ]}
            onLayout={(event) => registerAnchor('stations', index, event)}
          >
            {stationSky}
            <View style={styles.stationHeaderRow}>
              {renderStationBlaze(metrics)}
              {renderStationBadge(getStationBadge(index, station.id))}
              <Heading variant="h3" style={planDetailStyles.stationName} numberOfLines={1}>
                {station.name}
              </Heading>
              {renderPauseBadge(station.pauseMinutes)}
              {!previewMode ? <>
              <TouchableOpacity
                accessibilityLabel={`Modifier ${station.name}`}
                accessibilityRole="button"
                style={styles.headerIconBtn}
                onPress={() =>
                  setEditingStation({
                    mode: 'edit',
                    index,
                    name: station.name,
                    km: formatDistanceValue(station.distanceKm, locale),
                    pauseMinutes: String(station.pauseMinutes ?? 0),
                    maxStopMinutes: station.maxStopMinutes,
                    waterRefill: station.waterRefill !== false,
                    solidRefill: station.solidRefill !== false,
                    assistanceAllowed: station.assistanceAllowed !== false,
                  })
                }
                hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
              >
                <Ionicons name="create-outline" size={16} color={colors.text.secondary} />
              </TouchableOpacity>
              {!isLinkedRace ? <TouchableOpacity
                accessibilityLabel={`Supprimer ${station.name}`}
                accessibilityRole="button"
                style={styles.headerIconBtn}
                onPress={() => removeAidStation(index)}
                hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
              >
                <Ionicons name="trash-outline" size={16} color={colors.text.secondary} />
              </TouchableOpacity> : null}
              </> : isClear ? null : (
                <View style={styles.headerIconBtn}>
                  <Ionicons name="create-outline" size={16} color={colors.text.secondary} />
                  {!isLinkedRace ? <Ionicons name="trash-outline" size={16} color={colors.text.secondary} /> : null}
                </View>
              )}
              <DataText tone="secondary" size="xs" weight="medium" style={planDetailStyles.stationKm}>
                {formatDistance(station.distanceKm, locale)}
              </DataText>
              {renderExpandChevron(isExpanded)}
            </View>
            {passageRow}
            {renderServiceChips(station, isDepart, isArrivee)}
            {isExpanded && (
              <>
                <View style={styles.cardDivider} />
                {renderCoveragePanel(index, summary)}
                <GaugesRow
                  metrics={metrics}
                  formatGaugeValue={formatGaugeValue}
                  getGaugeColor={getGaugeColor}
                  animateSignal={animateSignal}
                  neutral={!hasAnyDistributedProducts}
                />
                {station.assistanceAllowed === false ? (
                  <View style={styles.suppliesDisabledBox}>
                    <Text style={styles.suppliesDisabledText}>
                      Pas d'assistance : tes produits favoris doivent etre pris au point assistance precedent.
                    </Text>
                  </View>
                ) : (
                  <SuppliesList
                    supplies={getSupplies(index)}
                    productMap={productMap}
                    fuelLabels={fuelLabels}
                    onOpenPicker={() => openPicker(index)}
                    onIncreaseQty={(productId) => increaseQty(index, productId)}
                    onDecreaseQty={(productId) => decreaseQty(index, productId)}
                    onRemoveSupply={(productId) => removeSupply(index, productId)}
                    readOnly={previewMode}
                  />
                )}
              </>
            )}
            {!isExpanded && renderCollapsedCoverage(index, summary, metrics)}
          </Pressable>
        );
      }

      targetElements.push(card);

      if (index < values.aidStations.length - 1 && summary) {
        targetElements.push(
          <View key={`sep-${index}`} style={styles.separator}>
            <View style={styles.separatorLine} />
            <DataText tone="tertiary" size="xs" weight="medium" style={planDetailStyles.separatorText}>
              {formatDistance(summary.distanceKm, locale)} · {formatSectionDuration(summary.durationMin)}
            </DataText>
            <View style={styles.separatorLine} />
          </View>,
        );
      }
    });

    if (passages?.weather?.note) {
      clearElements.push(
        <View key="course-weather-note" style={planDetailStyles.listNote}>{passages.weather.note}</View>,
      );
    }

    return renderPreviewComposition('stations', clearElements, ghostElements);
  }

  function renderSectionsView() {
    const clearElements: ReactElement[] = [];
    const ghostElements: ReactElement[] = [];

    values.aidStations.forEach((station, index) => {
      const targetElements = previewMode && index !== previewBoundary.firstSectionStartIndex
        ? ghostElements
        : clearElements;
      const isDepart = station.id === departId;
      const isArrivee = station.id === arriveeId;
      const nextStation = index < values.aidStations.length - 1 ? values.aidStations[index + 1] : null;
      const targetKey: PlanTarget = isDepart ? 'start' : index;
      const summary = !isArrivee ? getSectionSummary(targetKey) : null;

      targetElements.push(
        <View
          key={`station-line-${station.id ?? index}`}
          style={[styles.sectionStationRow, index === contextAnchorIndex && styles.sectionStationRowFocused]}
          onLayout={(event) => registerAnchor('sections', index, event)}
        >
          <View style={styles.sectionStationLine} />
          {renderStationBadge(getStationBadge(index, station.id), true)}
          <Heading variant="h3" style={planDetailStyles.sectionStationLabel} numberOfLines={1}>
            {station.name}
          </Heading>
          <DataText tone="tertiary" size="xs" weight="medium" style={planDetailStyles.sectionStationKm}>
            {formatDistance(station.distanceKm, locale)}
          </DataText>
          <View style={styles.sectionStationLine} />
        </View>,
      );

      if (!nextStation || isArrivee || !summary) return;

      const sectionTimeline = compactPlanTimeline(getSectionIntakeTimeline(targetKey, Math.max(0, summary.durationMin), formatSectionTarget(summary)));
      const sectionDPlus = summary.segmentStats.reduce((sum, segmentStat) => sum + Math.max(0, segmentStat.dPlus), 0);
      const sectionDMinus = summary.segmentStats.reduce((sum, segmentStat) => sum + Math.max(0, segmentStat.dMinus), 0);

      targetElements.push(
        <View
          key={`section-card-${station.id ?? index}`}
          style={[
            styles.sectionViewCard,
            planDetailStyles.sectionCard,
            index % 2 === 0 ? planDetailStyles.cardWhite : planDetailStyles.cardCream,
          ]}
        >
          <View style={styles.sectionViewHeader}>
            <Heading variant="h3" style={planDetailStyles.sectionViewTitle} numberOfLines={1}>
              {station.name} vers {nextStation.name}
            </Heading>
            <DataText tone="secondary" size="xs" weight="medium" style={planDetailStyles.sectionViewMeta}>
              {formatDistance(summary.distanceKm, locale)} · {formatSectionDuration(summary.durationMin)}
            </DataText>
          </View>
          {summary.profilePoints.length > 1 ? (
            <ProfileMiniChart points={summary.profilePoints} />
          ) : (
            <Text style={styles.profileEmptyText}>Profil indisponible pour cette section.</Text>
          )}
          {courseTerrainSegments ? (
            summary.profilePoints.length > 1 ? (
              // Same km range and insets as the mini profile above, so the band lines up with the curve.
              <CourseTerrainSectionSplit
                segments={courseTerrainSegments}
                fromKm={summary.profilePoints[0].distanceKm}
                toKm={summary.profilePoints[summary.profilePoints.length - 1].distanceKm}
                leftInset={PROFILE_MINI_CHART_INSETS.left}
                rightInset={PROFILE_MINI_CHART_INSETS.right}
              />
            ) : (
              <CourseTerrainSectionSplit segments={courseTerrainSegments} fromKm={station.distanceKm} toKm={nextStation.distanceKm} />
            )
          ) : null}
          <View style={styles.profileMetricsRow}>
            <View style={styles.profileMetricPill}>
              <DataText tone="secondary" size="xs" weight="semibold">
                {formatDistance(summary.distanceKm, locale)}
              </DataText>
            </View>
            <View style={styles.profileMetricPill}>
              <View style={planDetailStyles.metricCopy}><Text tone="secondary" size="xs" weight="semibold">D+</Text><DataText tone="secondary" size="xs" weight="semibold">{Math.round(sectionDPlus)} m</DataText></View>
            </View>
            <View style={styles.profileMetricPill}>
              <View style={planDetailStyles.metricCopy}><Text tone="secondary" size="xs" weight="semibold">D−</Text><DataText tone="secondary" size="xs" weight="semibold">{Math.round(sectionDMinus)} m</DataText></View>
            </View>
          </View>
          {sectionTimeline.length === 0 ? (
            <Text style={styles.sectionTimelineEmpty}>Aucune prise prévue</Text>
          ) : (
            sectionTimeline.map((item, timelineIndex) => (
              <View
                key={`timeline-${station.id ?? index}-${item.minute}-${item.label}-${timelineIndex}`}
                style={[
                  styles.sectionTimelineRow,
                  timelineIndex === sectionTimeline.length - 1 ? styles.sectionTimelineRowLast : null,
                ]}
              >
                <DataText tone="secondary" size="xs" weight="medium" style={planDetailStyles.sectionTimelineTime}>
                  {formatTimelineMinute(item.minute)}
                </DataText>
                <View style={styles.sectionTimelineInfo}>
                  <ThemedText tone="primary" size="sm" weight="semibold">
                    {item.label}
                  </ThemedText>
                  <ThemedText tone="secondary" size="xs" style={planDetailStyles.sectionTimelineDetail}>
                    {item.detail}
                  </ThemedText>
                </View>
              </View>
            ))
          )}
        </View>,
      );
    });

    return renderPreviewComposition('sections', clearElements, ghostElements);
  }

  function renderProfileView() {
    const clearElements: ReactElement[] = [];
    const ghostElements: ReactElement[] = [];

    values.aidStations.forEach((station, index) => {
      const isClearPreviewSection = index === previewBoundary.firstSectionStartIndex;
      const targetElements = previewMode && !isClearPreviewSection ? ghostElements : clearElements;
      const isDepart = station.id === departId;
      const isArrivee = station.id === arriveeId;
      const nextStation = index < values.aidStations.length - 1 ? values.aidStations[index + 1] : null;
      const targetKey: PlanTarget = isDepart ? 'start' : index;
      const summary = !isArrivee ? getSectionSummary(targetKey) : null;

      targetElements.push(
        <View
          key={`profile-station-line-${station.id ?? index}`}
          style={[styles.sectionStationRow, index === contextAnchorIndex && styles.sectionStationRowFocused]}
          onLayout={(event) => registerAnchor('profile', index, event)}
        >
          <View style={styles.sectionStationLine} />
          {renderStationBadge(getStationBadge(index, station.id), true)}
          <Heading variant="h3" style={planDetailStyles.sectionStationLabel} numberOfLines={1}>
            {station.name}
          </Heading>
          <DataText tone="tertiary" size="xs" weight="medium" style={planDetailStyles.sectionStationKm}>
            {formatDistance(station.distanceKm, locale)}
          </DataText>
          <View style={styles.sectionStationLine} />
        </View>,
      );

      if (!nextStation || isArrivee || !summary) return;
      const segmentControls = getSectionSegmentControls(targetKey);

      targetElements.push(
        <View key={`profile-section-${station.id ?? index}`} style={styles.profileSectionBlock}>
          <View style={styles.profileSectionHeader}>
            <Heading variant="h3" style={planDetailStyles.profileTitle} numberOfLines={1}>
              {station.name} vers {nextStation.name}
            </Heading>
            <DataText tone="secondary" size="xs" weight="medium" style={planDetailStyles.profileMeta}>
              {formatDistance(summary.distanceKm, locale)} · {formatSectionDuration(summary.durationMin)}
            </DataText>
          </View>

          {summary.segmentStats.length === 0 ? (
            <Text style={styles.profileEmptyText}>Aucun découpage disponible pour cette section.</Text>
          ) : (
            <View style={styles.profileSegmentsList}>
              {summary.segmentStats.map((segmentStat, segmentIndex) => {
                const segment = summary.segments[segmentIndex];
                if (!segment) return null;

                const baseAdjustedPaceMinutes =
                  adjustedPaceMinutesPerKm(basePaceMinutesPerKm, {
                    distKm: segmentStat.distKm,
                    dPlus: segmentStat.dPlus,
                    dMinus: segmentStat.dMinus,
                    elapsedBeforeSeconds: segmentStat.elapsedStartSeconds,
                    fatigueLevel: values.fatigueLevel,
                  }) ?? basePaceMinutesPerKm;
                const currentPaceMinutes =
                  Math.max(
                    0.01,
                    baseAdjustedPaceMinutes +
                      (typeof segment.paceAdjustmentMinutesPerKm === 'number' && Number.isFinite(segment.paceAdjustmentMinutesPerKm)
                        ? segment.paceAdjustmentMinutesPerKm
                        : 0),
                  );
                const paceDraftKey = `${summary.sectionIndex}-${segmentIndex}`;
                const adjustmentValue = paceDrafts[paceDraftKey] ?? formatPace(currentPaceMinutes);
                const segmentProfile = getElevationSlice(
                  summary.profilePoints,
                  segmentStat.startDistanceKm,
                  segmentStat.endDistanceKm,
                );
                const controls = segmentControls[segmentIndex] ?? { canSplit: false, canRemove: false };
                const canSplit = controls.canSplit;
                const canRemove = controls.canRemove;

                return (
                  <AidStationProfileSegmentCard
                    key={`sub-segment-${summary.sectionIndex}-${segmentIndex}`}
                    title={getSegmentCardTitle(segment.label, segmentIndex)}
                    accessibilityContext={`${station.name} vers ${nextStation.name}`}
                    durationLabel={formatSectionDuration(segmentStat.etaSeconds / 60)}
                    paceValue={adjustmentValue}
                    profilePoints={segmentProfile}
                    stats={segmentStat}
                    alternateBackground={segmentIndex % 2 !== 0}
                    canSplit={canSplit}
                    canRemove={canRemove}
                    onDecreasePace={() =>
                      applyAbsolutePace(
                        targetKey,
                        segmentIndex,
                        currentPaceMinutes - paceStepMinutes,
                        baseAdjustedPaceMinutes,
                        paceDraftKey,
                      )
                    }
                    onIncreasePace={() =>
                      applyAbsolutePace(
                        targetKey,
                        segmentIndex,
                        currentPaceMinutes + paceStepMinutes,
                        baseAdjustedPaceMinutes,
                        paceDraftKey,
                      )
                    }
                    onPaceChange={(text) => {
                      setPaceDraft(paceDraftKey, text);
                      const parsed = parsePaceInput(text);
                      if (parsed === undefined) {
                        onUpdateSectionSegmentPaceAdjustment(targetKey, segmentIndex, undefined);
                        return;
                      }
                      if (parsed !== null) {
                        applyAbsolutePace(targetKey, segmentIndex, parsed, baseAdjustedPaceMinutes);
                      }
                    }}
                    onPaceBlur={() => {
                      const draft = paceDrafts[paceDraftKey];
                      const parsed = parsePaceInput(draft ?? adjustmentValue);
                      if (parsed === undefined) {
                        onUpdateSectionSegmentPaceAdjustment(targetKey, segmentIndex, undefined);
                      } else if (parsed !== null) {
                        applyAbsolutePace(targetKey, segmentIndex, parsed, baseAdjustedPaceMinutes);
                      }
                      clearPaceDraft(paceDraftKey);
                    }}
                    onSplit={() => onSplitSectionSegment(targetKey, segmentIndex)}
                    onRemove={() => onRemoveSectionSegment(targetKey, segmentIndex)}
                    readOnly={previewMode && !isClearPreviewSection}
                    previewIntent={previewMode && isClearPreviewSection
                      ? () => onPreviewLimitReached?.('press', 'pace')
                      : undefined}
                    courseTerrainSegments={courseTerrainSegments}
                  />
                );
              })}
            </View>
          )}
        </View>,
      );
    });

    if (courseTerrainSegments) {
      // One OpenStreetMap attribution for the whole view (the cards only show the split).
      clearElements.push(
        <View key="course-terrain-note" style={planDetailStyles.listNote}>
          <CourseTerrainSegmentsNote segments={courseTerrainSegments} />
        </View>,
      );
    }

    return renderPreviewComposition('profile', clearElements, ghostElements);
  }

  function renderPreviewComposition(
    mode: PlanViewMode,
    clearElements: ReactElement[],
    ghostElements: ReactElement[],
  ) {
    if (!previewMode) return clearElements;
    return [
      ...clearElements,
      renderPreviewBoundary(mode),
      ghostElements.length > 0 ? (
        <View
          key={`preview-ghost-${mode}`}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          pointerEvents="none"
          style={planDetailStyles.previewGhost}
        >
          {ghostElements.map((element, index) => (
            <View key={element.key ?? index} style={planDetailStyles.previewGhostBody}>{element}</View>
          ))}
          <View pointerEvents="none" style={planDetailStyles.previewGhostVeil} />
        </View>
      ) : null,
    ].filter((element): element is ReactElement => element !== null);
  }

  function renderPreviewBoundary(mode: PlanViewMode) {
    return (
      <PreviewUnlockCta
        key={`preview-boundary-${mode}`}
        hidden={previewUnlockStickyVisible}
        hiddenAidStationCount={hasAnyDistributedProducts ? previewBoundary.hiddenAidStationCount : 0}
        onLayout={(event) => {
          previewBoundaryLocalRef.current = {
            top: event.nativeEvent.layout.y,
            height: event.nativeEvent.layout.height,
          };
          reportPreviewBoundaryLayout();
        }}
        locale={locale}
        onPress={() => onPreviewLimitReached?.('press', mode === 'sections' || mode === 'profile' ? 'pace' : 'nutrition')}
      />
    );
  }

  const stationsElements = useMemo(() => renderStationsView(), [
    values.aidStations,
    departId,
    arriveeId,
    contextAnchorIndex,
    expandedStations,
    toggleStation,
    setEditingStation,
    removeAidStation,
    intermediateCount,
    getSupplies,
    openPicker,
    increaseQty,
    decreaseQty,
    removeSupply,
    productMap,
    fuelLabels,
    getGaugeMetrics,
    getGaugeColor,
    formatGaugeValue,
    getSectionSummary,
    getGaugeAnimateSignal,
    registerAnchor,
    previewMode,
    previewBoundary,
    reportPreviewBoundaryLayout,
    onPreviewBoundaryLayout,
    onPreviewLimitReached,
    onChooseProducts,
    previewUnlockStickyVisible,
    fillSuppliesAuto,
    isAutoFilling,
    autoFillLoadingMessage,
    tutorial,
    locale,
    t,
    hasAnyDistributedProducts,
    passages,
  ]);

  const sectionsElements = useMemo(() => renderSectionsView(), [
    values.aidStations,
    departId,
    arriveeId,
    contextAnchorIndex,
    getSectionSummary,
    getSectionIntakeTimeline,
    registerAnchor,
    previewMode,
    previewBoundary,
    reportPreviewBoundaryLayout,
    onPreviewBoundaryLayout,
    onPreviewLimitReached,
    previewUnlockStickyVisible,
    locale,
    courseTerrainSegments,
  ]);

  const profileElements = useMemo(() => renderProfileView(), [
    aidStationsMetaKey,
    departId,
    arriveeId,
    contextAnchorIndex,
    basePaceMinutesPerKm,
    paceDrafts,
    getSectionSummary,
    getSectionSegmentControls,
    onSplitSectionSegment,
    onRemoveSectionSegment,
    onUpdateSectionSegmentPaceAdjustment,
    registerAnchor,
    previewMode,
    previewBoundary,
    reportPreviewBoundaryLayout,
    onPreviewBoundaryLayout,
    onPreviewLimitReached,
    previewUnlockStickyVisible,
    locale,
    courseTerrainSegments,
  ]);

  function renderViewForMode(mode: PlanViewMode) {
    if (mode === 'stations') {
      return (
        <>
          {intermediateCount === 0 && (
            <Text style={styles.emptyText}>Aucun ravito intermédiaire sur ce parcours.</Text>
          )}
          {stationsElements}
        </>
      );
    }

    if (mode === 'sections') {
      return sectionsElements;
    }

    return profileElements;
  }
  const contextInfo = useMemo(() => {
    const station = values.aidStations[contextAnchorIndex];
    if (!station) {
      return { badge: 'R', label: 'Segment', meta: '' };
    }

    const badge = getStationBadge(contextAnchorIndex, station.id);
    const nextStation = values.aidStations[contextAnchorIndex + 1];
    const startKm = Number.isFinite(station.distanceKm) ? station.distanceKm : 0;
    const endKm =
      nextStation && Number.isFinite(nextStation.distanceKm) && nextStation.distanceKm > startKm
        ? nextStation.distanceKm
        : null;
    const meta = endKm !== null ? formatDistanceRange(startKm, endKm, locale) : formatDistance(startKm, locale);
    const label = nextStation && station.id !== arriveeId ? `${station.name} → ${nextStation.name}` : station.name;

    return { badge, label, meta };
  }, [arriveeId, contextAnchorIndex, locale, values.aidStations]);

  return (
    <>
      <View
        accessibilityElementsHidden={toolbarHidden}
        importantForAccessibility={toolbarHidden ? 'no-hide-descendants' : 'auto'}
        pointerEvents={toolbarHidden ? 'none' : 'auto'}
        onLayout={(event) => onToolbarLayout?.(event.nativeEvent.layout.y, event.nativeEvent.layout.height)}
        style={toolbarHidden && planDetailStyles.hiddenToolbar}
      >
        <AidStationsToolbar
          mode={selectedViewMode}
          onSelectMode={switchViewMode}
          tutorial={tutorial}
        />
      </View>

      <View style={styles.scrollContextBar}>
        {renderStationBadge(contextInfo.badge, true)}
        <Heading variant="h3" style={planDetailStyles.scrollContextLabel} numberOfLines={1}>
          {contextInfo.label}
        </Heading>
        <DataText tone="tertiary" size="xs" weight="medium">
          {contextInfo.meta}
        </DataText>
      </View>

      <TutorialTarget
        onMeasure={(targetKey, layout) => {
          activeViewTopRef.current = layout.y;
          reportPreviewBoundaryLayout();
          tutorial?.onTargetMeasure(targetKey, layout);
        }}
        onRegisterRef={tutorial?.onTargetRegisterRef}
        targetKey="aidStations"
      >
        <View style={planDetailStyles.activeView}>
          {renderViewForMode(selectedViewMode)}
        </View>
      </TutorialTarget>
    </>
  );
});

const planDetailStyles = StyleSheet.create({
  metricCopy: { flexDirection: 'row', alignItems: 'center', gap: spacing[1] },
  toolbar: {
    gap: spacing[2],
    marginBottom: spacing[3],
  },
  toolbarCompact: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
    marginBottom: 0,
  },
  hiddenToolbar: {
    opacity: 0,
  },
  toolbarTabsTargetCompact: {
    flex: 1,
    minWidth: 0,
  },
  nutritionPreparation: {
    gap: spacing[2],
    marginBottom: spacing[3],
    padding: spacing[4],
    borderWidth: 1,
    borderColor: colors.border.subtle,
    borderRadius: radius.card,
    backgroundColor: colors.surface.cream,
  },
  nutritionPreparationTitle: {
    color: colors.text.primary,
  },
  nutritionPreparationButtonText: { flexShrink: 1, textAlign: 'center' },
  nutritionPreparationLoading: { textAlign: 'center' },
  activeView: {
    paddingBottom: spacing[6],
  },
  previewBoundary: {
    marginTop: spacing[2],
    padding: spacing[4],
    gap: spacing[2],
    alignItems: 'center',
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.border.brand,
    backgroundColor: colors.surface.cream,
  },
  previewBoundaryTitle: { textAlign: 'center', color: colors.text.primary },
  previewBoundaryCompact: {
    marginTop: 0,
    paddingVertical: spacing[2],
    borderRadius: 0,
    borderWidth: 0,
  },
  previewBoundaryBody: { textAlign: 'center' },
  previewGhost: {
    position: 'relative',
    overflow: 'hidden',
  },
  previewGhostBody: {
    opacity: 0.42,
    filter: Platform.OS === 'android' ? [{ blur: 1.5 }] : undefined,
  },
  previewGhostVeil: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(250, 247, 240, 0.28)',
  },
  stationBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[1],
    borderColor: colors.border.subtle,
    backgroundColor: colors.surface.cream,
  },
  stationBadgeText: {
    fontSize: 12,
    lineHeight: 15,
  },
  stationBadgeMiniText: {
    fontSize: 10,
    lineHeight: 13,
  },
  stationCard: {
    borderRadius: radius.card,
    borderColor: colors.border.subtle,
    backgroundColor: colors.surface.white,
    shadowOpacity: 0,
    elevation: 0,
    boxShadow: shadows.sm,
  } as ViewStyle,
  // Same slender edge blaze and offset as TopoCard (mobileComponents.topoCard).
  stationBlaze: {
    position: 'absolute',
    left: 0,
    top: mobileComponents.topoCard.blazeTop,
  },
  // The card does not clip its children (edge blaze, shadow): the band rounds its own top corners.
  stationSky: {
    borderTopLeftRadius: radius.card - 1,
    borderTopRightRadius: radius.card - 1,
  },
  passageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[1.5],
    paddingHorizontal: 14,
    paddingBottom: spacing[2],
    marginTop: -spacing[1],
  },
  listNote: {
    paddingHorizontal: spacing[1],
    paddingTop: spacing[2],
    paddingBottom: spacing[3],
  },
  stationCardFocused: {
    borderColor: colors.border.brand,
    boxShadow: shadows.md,
  } as ViewStyle,
  cardWhite: {
    backgroundColor: colors.surface.white,
  },
  cardCream: {
    backgroundColor: colors.surface.cream,
  },
  stationName: {
    flex: 1,
    color: colors.text.primary,
    fontSize: 18,
    lineHeight: 22,
  },
  stationKm: {
    marginLeft: spacing[2],
  },
  separatorText: {
    marginHorizontal: spacing[3],
  },
  sectionStationLabel: {
    flexShrink: 1,
    maxWidth: '50%',
    color: colors.text.primary,
    fontSize: 16,
    lineHeight: 20,
  },
  sectionStationKm: {
    flexShrink: 0,
  },
  sectionCard: {
    borderRadius: radius.card,
    borderColor: colors.border.subtle,
    shadowOpacity: 0,
    elevation: 0,
    boxShadow: shadows.sm,
  } as ViewStyle,
  sectionViewTitle: {
    color: colors.text.primary,
    fontSize: 18,
    lineHeight: 22,
  },
  sectionViewMeta: {
    marginTop: spacing[1],
  },
  sectionTimelineTime: {
    width: 58,
  },
  sectionTimelineDetail: {
    marginTop: spacing[0.5],
  },
  profileTitle: {
    color: colors.text.primary,
    fontSize: 18,
    lineHeight: 22,
  },
  profileMeta: {
    marginTop: spacing[1],
  },
  scrollContextLabel: {
    flex: 1,
    color: colors.text.primary,
    fontSize: 15,
    lineHeight: 19,
  },
});
