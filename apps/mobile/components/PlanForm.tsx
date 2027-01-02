import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  findNodeHandle,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
  type LayoutRectangle,
  type NativeScrollEvent,
  type NativeSyntheticEvent
} from 'react-native';
import { Colors } from '../constants/colors';
import {
  FloatingActionMenu,
  type FloatingActionMenuItem,
} from './navigation/FloatingActionMenu';
import { TutorialTarget, type TutorialMeasurableTarget } from './help/SpotlightTutorial';
import { useI18n } from '../lib/i18n';
import { parseLocalizedDecimal } from '../lib/displayFormat';
import {
  AidStationsSectionV3 as AidStationsSection,
  AidStationsToolbar,
  PreviewUnlockCta,
  type AidStationsSectionHandle,
  type PlanViewMode,
} from './plan-form/AidStationsSectionV3';
import { PlanWorkspaceStickyBar } from './plan-workspace/PlanWorkspaceStickyBar';
import { AutoFillLimitsModal } from './plan-form/AutoFillLimitsModal';
import {
  ARRIVEE_ID,
  DEPART_ID,
  DEFAULT_PLAN_VALUES,
  FUEL_LABELS,
  type AccordionSection,
  type AidStationFormItem,
  type FavProduct,
  type PlanFormValues,
  type PlanTarget,
  type SectionTarget,
  type Supply
} from './plan-form/contracts';
import { EditStationModal, type EditingStation } from './plan-form/EditStationModal';
import { buildInitialPlanValues, getEffectiveSodiumTarget } from './plan-form/helpers';
import {
  buildGaugeMetrics,
  buildPlanHighlights,
  buildSectionIntakeTimelineV2,
  formatGaugeValue,
  getGaugeColor
} from './plan-form/metrics';
import { NumberInput } from './plan-form/NumberInput';
import { PlanBasicsSection } from './plan-form/PlanBasicsSection';
import { PowderDosesControls } from './plan-form/PowderDosesControls';
import { ProductPickerModal, type PickerProduct } from './plan-form/ProductPickerModal';
import { PremiumUpsellModal, type PremiumPaywallPlacement } from './premium/PremiumUpsellModal';
import { buildCarryoverCoverages } from './plan-form/carryover';
import { styles } from './plan-form/styles';
import { type PlanProductsBootstrap, usePlanProducts } from './plan-form/usePlanProducts';
import { usePlanSections } from './plan-form/usePlanSections';
import { type AutoFillProductLimit, usePlanSupplies } from './plan-form/usePlanSupplies';
import type { GaugeMetric } from './plan-form/GaugeArc';
import type {
  ElevationPoint,
  SectionSegment,
  SectionSubSegmentStats,
  SegmentPreset
} from './plan-form/profile-utils';
import { buildContinuousIntakeTimeline, buildContinuousSections, buildSectionTimelineFromContinuous } from '../lib/continuousNutrition';
import type { PlanEditTutorialTargetKey } from '../hooks/usePlanEditTutorial';
import { Text } from './themed/Text';
import {
  buildAutoFillPreview,
  buildAutoFillUsedQuantities,
  type AutoFillPreview,
  type AutoFillResult,
} from '../lib/autoFillPreview';
import { hasDistributedSupplies } from '../lib/distributeProducts';
import { resolvePersonalAidStationTargetIndex } from '../lib/racebookPlanReflection';
import { courseTerrainSegmentsOnAxis } from '../lib/courseTerrain';
import { useCourseTerrain } from './course-terrain/useCourseTerrain';
import { usePlanStationPassages } from './plan-workspace/usePlanStationPassages';
import type { PlanSummary } from '../lib/planSummary';
import { resolveAidStationEdit } from '../lib/planRaceEditing';
import {
  getPreviewReachableContentMinHeight,
  resolveCenteredPreviewUnlockGeometry,
  resolvePlanPreviewBoundary,
  resolvePreviewUnlockPlacement,
  type PreviewLimitReason,
} from '../lib/planPreviewBoundary';

export type { Supply, AidStationFormItem, FavProduct, PlanFormValues };
export type { ElevationPoint, SectionSegment, SectionSubSegmentStats, SegmentPreset };
export { DEFAULT_PLAN_VALUES };

type Props = {
  initialValues: PlanFormValues;
  onSave: (values: PlanFormValues) => void;
  onOpenSummary?: (values: PlanFormValues) => void;
  onShare?: (values: PlanFormValues) => void;
  onValuesChange?: (values: PlanFormValues) => void;
  loading?: boolean;
  isPremium: boolean;
  planId?: string;
  previewMode?: boolean;
  onPreviewLimitReached?: (reason: PreviewLimitReason, placement?: PremiumPaywallPlacement) => void;
  saveLabel?: string;
  productData?: PlanProductsBootstrap | null;
  elevationProfile?: ElevationPoint[];
  compactBasicsByDefault?: boolean;
  onMissingFavoriteProducts?: () => void;
  /** Opens the product choice from a locked plan without favorites. */
  onChooseProducts?: () => void;
  surface?: 'plan' | 'settings';
  contentTopInset?: number;
  /** Notice rendered at the top of the scroll content (scrolls away with it). */
  topNotice?: React.ReactNode;
  stickyTopInset?: number;
  stickyRevealOffset?: number;
  showActions?: boolean;
  onWorkspaceScroll?: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
  targetAidStationId?: string;
  isLinkedRace?: boolean;
  /** Catalog race of a linked plan: its course terrain is shown in the section cards (display-only). */
  catalogRaceId?: string | null;
  /** Live summary of the plan (workspace): gives the Ravitos cards their planned passage times and weather. */
  passageSummary?: PlanSummary | null;
  tutorial?: {
    scrollRef: React.MutableRefObject<ScrollView | null>;
    onContentSizeChange: (height: number) => void;
    onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
    onScrollSettled: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
    onTargetMeasure: (targetKey: PlanEditTutorialTargetKey, layout: LayoutRectangle) => void;
    onTargetRegisterRef: (targetKey: PlanEditTutorialTargetKey, ref: TutorialMeasurableTarget) => void;
  };
};

const WATER_BAG_OPTIONS = [0.5, 1.0, 1.5, 2.0, 2.5];
const AUTO_FILL_LOADING_MESSAGE = 'Calcul en cours';

function getTargetCacheKey(target: PlanTarget) {
  return target === 'start' ? 'start' : String(target);
}

function useDebounced<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState<T>(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

export default function PlanForm({
  initialValues,
  onSave,
  onOpenSummary,
  onShare,
  onValuesChange,
  loading,
  isPremium,
  planId,
  previewMode = false,
  onPreviewLimitReached,
  saveLabel,
  productData,
  elevationProfile = [],
  compactBasicsByDefault = false,
  onMissingFavoriteProducts,
  onChooseProducts,
  tutorial,
  surface = 'plan',
  contentTopInset = 0,
  topNotice = null,
  stickyTopInset = 0,
  stickyRevealOffset = Number.POSITIVE_INFINITY,
  showActions = true,
  onWorkspaceScroll,
  targetAidStationId,
  isLinkedRace = false,
  catalogRaceId = null,
  passageSummary = null,
}: Props) {
  const { locale, t } = useI18n();
  const [values, setValues] = useState<PlanFormValues>(() => buildInitialPlanValues(initialValues));
  const debouncedValues = useDebounced(values, 300);
  const courseTerrainDisplay = useCourseTerrain(catalogRaceId);
  const courseTerrain = courseTerrainDisplay.kind === 'ready' ? courseTerrainDisplay.terrain : null;
  // Terrain is on the GPX axis: stretch it to the plan profile (station km), else to the plan distance.
  const courseTerrainAxisKm = elevationProfile[elevationProfile.length - 1]?.distanceKm ?? values.raceDistanceKm;
  const courseTerrainSegments = useMemo(
    () => (courseTerrain ? courseTerrainSegmentsOnAxis(courseTerrain, courseTerrainAxisKm) : null),
    [courseTerrain, courseTerrainAxisKm],
  );
  // Planned passage time and weather of each Ravitos card (display-only), like the recap.
  const stationPassages = usePlanStationPassages({
    planId,
    catalogRaceId,
    summary: passageSummary,
    stations: values.aidStations,
  });
  const [expandedStations, setExpandedStations] = useState<Set<string>>(new Set());
  const [expandedSections, setExpandedSections] = useState<Record<AccordionSection, boolean>>({
    course: false,
    pace: false,
    nutrition: false,
    summary: false,
  });
  const [settingsSheetVisible, setSettingsSheetVisible] = useState(false);
  const [editingStation, setEditingStation] = useState<EditingStation>(null);
  const [gaugeAnimateSignals, setGaugeAnimateSignals] = useState<Record<string, number>>({});
  const [showPremiumUpsell, setShowPremiumUpsell] = useState(false);
  const [isAutoFilling, setIsAutoFilling] = useState(false);
  const [autoFillLimitsVisible, setAutoFillLimitsVisible] = useState(false);
  const [autoFillProductLimits, setAutoFillProductLimits] = useState<AutoFillProductLimit[]>([]);
  const [autoFillResult, setAutoFillResult] = useState<AutoFillResult | null>(null);
  const [autoFillUndo, setAutoFillUndo] = useState<Pick<PlanFormValues, 'startSupplies' | 'aidStations'> | null>(null);
  const mainScrollRef = useRef<ScrollView>(null);
  const aidStationsSectionRef = useRef<AidStationsSectionHandle>(null);
  const consumedTargetAidStationRef = useRef<string | null>(null);
  const mainScrollYRef = useRef(0);
  const aidStationsSectionYRef = useRef(0);
  const [aidStationsSectionY, setAidStationsSectionY] = useState(0);
  const aidStationsToolbarYRef = useRef(Number.POSITIVE_INFINITY);
  const [aidStationsToolbarHeight, setAidStationsToolbarHeight] = useState(0);
  const [stickyToolbarHeight, setStickyToolbarHeight] = useState(0);
  const [aidStationsViewMode, setAidStationsViewMode] = useState<PlanViewMode>('stations');
  const [stickyControlsVisible, setStickyControlsVisible] = useState(false);
  const [previewUnlockStickyVisible, setPreviewUnlockStickyVisible] = useState(false);
  const [floatingPreviewUnlockHeight, setFloatingPreviewUnlockHeight] = useState(0);
  const [scrollViewportHeight, setScrollViewportHeight] = useState(0);
  const autoFillUndoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const keyboardFocusScrollTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const previewSessionKey = planId ?? 'new-plan';
  const previewBoundaryRef = useRef<{ sessionKey: string; top: number; height: number } | null>(null);
  const [previewBoundaryMeasurement, setPreviewBoundaryMeasurement] = useState<{
    sessionKey: string;
    top: number;
    height: number;
  } | null>(null);
  const hasDistributedProducts = hasDistributedSupplies(values);
  const hiddenAidStationCount = hasDistributedProducts
    ? resolvePlanPreviewBoundary(values.aidStations, DEPART_ID, { arriveeId: ARRIVEE_ID, productsDistributed: true }).hiddenAidStationCount
    : 0;
  const nutritionNeedsChanged = hasDistributedProducts && (
    values.targetIntakePerHour !== initialValues.targetIntakePerHour
    || values.waterIntakePerHour !== initialValues.waterIntakePerHour
    || values.sodiumIntakePerHour !== initialValues.sodiumIntakePerHour
  );

  useEffect(() => {
    setPreviewUnlockStickyVisible(false);
  }, [planId]);

  useEffect(() => {
    if (surface === 'plan') return;
    previewBoundaryRef.current = null;
    setPreviewBoundaryMeasurement(null);
  }, [surface]);

  useEffect(() => {
    if (surface !== 'plan') return;
    setAidStationsViewMode('stations');
    aidStationsSectionRef.current?.selectViewMode('stations');
  }, [surface]);

  const currentPreviewBoundary = previewBoundaryMeasurement?.sessionKey === previewSessionKey
    ? previewBoundaryMeasurement
    : null;
  const measuredToolbarHeight = stickyToolbarHeight || aidStationsToolbarHeight;
  const floatingPreviewUnlockGeometry = resolveCenteredPreviewUnlockGeometry(
    scrollViewportHeight,
    stickyTopInset + measuredToolbarHeight,
    floatingPreviewUnlockHeight,
    24,
  );
  const previewContentMinHeight = previewMode && surface === 'plan'
    ? getPreviewReachableContentMinHeight(
        currentPreviewBoundary ? aidStationsSectionY + currentPreviewBoundary.top : null,
        currentPreviewBoundary?.height ?? 0,
        scrollViewportHeight,
        floatingPreviewUnlockGeometry.centerY,
      )
    : undefined;

  useEffect(() => {
    const nextInitialValues = buildInitialPlanValues(initialValues);
    setValues(nextInitialValues);
    const departureIndex = nextInitialValues.aidStations.findIndex((station) => station.id === DEPART_ID);
    const { clearAidStationIndex } = resolvePlanPreviewBoundary(nextInitialValues.aidStations, DEPART_ID, {
      arriveeId: ARRIVEE_ID,
      productsDistributed: hasDistributedSupplies(nextInitialValues),
    });
    setExpandedStations(previewMode && departureIndex >= 0
      ? new Set([departureIndex, clearAidStationIndex]
          .filter((index): index is number => index !== null)
          .map((index) => nextInitialValues.aidStations[index].id ?? String(index)))
      : new Set());
    setExpandedSections({
      course: false,
      pace: false,
      nutrition: false,
      summary: false,
    });
    setSettingsSheetVisible(false);
    setEditingStation(null);
    setGaugeAnimateSignals({});
    setShowPremiumUpsell(false);
    setIsAutoFilling(false);
    setAutoFillLimitsVisible(false);
    setAutoFillProductLimits([]);
    setAutoFillResult(null);
    setAutoFillUndo(null);
    setAidStationsViewMode('stations');
    setStickyControlsVisible(false);
    setPreviewUnlockStickyVisible(false);
  }, [compactBasicsByDefault, initialValues, previewMode]);

  useEffect(() => {
    if (!targetAidStationId || consumedTargetAidStationRef.current === targetAidStationId) return;
    const targetIndex = resolvePersonalAidStationTargetIndex(values.aidStations, targetAidStationId);
    if (targetIndex < 0) return;
    const stationId = values.aidStations[targetIndex]?.id;
    const expandedStationKey = stationId ?? String(targetIndex);
    const focusedStationKey = stationId ?? `__station_index_${targetIndex}`;
    setExpandedStations((current) => new Set(current).add(expandedStationKey));
    const frame = requestAnimationFrame(() => {
      if (aidStationsSectionRef.current?.focusAidStation(focusedStationKey)) {
        consumedTargetAidStationRef.current = targetAidStationId;
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [targetAidStationId, values.aidStations]);

  useEffect(() => {
    if (surface !== 'settings') return;
    setStickyControlsVisible(false);
    setExpandedSections((current) => ({ ...current, course: true, pace: true, nutrition: true }));
  }, [surface]);

  const clearAutoFillUndoTimer = useCallback(() => {
    if (autoFillUndoTimerRef.current) {
      clearTimeout(autoFillUndoTimerRef.current);
      autoFillUndoTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearAutoFillUndoTimer();
      if (keyboardFocusScrollTimeoutRef.current) {
        clearTimeout(keyboardFocusScrollTimeoutRef.current);
      }
    };
  }, [clearAutoFillUndoTimer]);

  const handleCustomWaterBagFocus = useCallback((input: TextInput | null) => {
    if (keyboardFocusScrollTimeoutRef.current) {
      clearTimeout(keyboardFocusScrollTimeoutRef.current);
    }

    keyboardFocusScrollTimeoutRef.current = setTimeout(() => {
      const inputHandle = input ? findNodeHandle(input) : null;
      if (inputHandle) {
        mainScrollRef.current?.scrollResponderScrollNativeHandleToKeyboard(inputHandle, 24, true);
      }
      keyboardFocusScrollTimeoutRef.current = null;
    }, 250);
  }, []);

  const openPremiumUpsell = useCallback(() => {
    setShowPremiumUpsell(true);
  }, []);

  const requestPreviewUnlock = useCallback((reason: PreviewLimitReason = 'press', placement: PremiumPaywallPlacement = 'nutrition') => {
    if (onPreviewLimitReached) onPreviewLimitReached(reason, placement);
    else openPremiumUpsell();
  }, [onPreviewLimitReached, openPremiumUpsell]);

  useEffect(() => {
    onValuesChange?.(values);
  }, [onValuesChange, values]);

  const triggerGaugeAnimation = useCallback((target: PlanTarget) => {
    const key = getTargetCacheKey(target);
    setGaugeAnimateSignals((prev) => ({ ...prev, [key]: (prev[key] ?? 0) + 1 }));
  }, []);

  const update = <K extends keyof PlanFormValues>(key: K, value: PlanFormValues[K]) => {
    setValues((prev) => {
      const next = { ...prev, [key]: value };
      if (key === 'raceDistanceKm') {
        next.aidStations = next.aidStations.map((station) =>
          station.id === ARRIVEE_ID ? { ...station, distanceKm: value as number } : station,
        );
      }
      return next;
    });
  };

  const {
    baseSpeedKph,
    buildSectionSummary,
    hasSectionTimingOverrides,
    getSectionSegmentControls,
    updateSectionSegmentPaceAdjustment,
    splitSectionSegment,
    removeSectionSegment,
    resetSectionTimingOverrides,
  } = usePlanSections({ values, setValues, elevationProfile });

  const {
    productMap,
    labelProductMap,
    allProducts,
    favoriteProductIds,
    setFavoriteProductIds,
    productsLoading,
    pickerTarget,
    setPickerTarget,
    pickerSearch,
    setPickerSearch,
    pickerSort,
    setPickerSort,
    filteredAllProducts,
    pickerFavorites,
    currentSupplyIds,
    openPicker,
  } = usePlanProducts({ values, initialData: productData });

  // Powders the runner may dose: those already in the plan supplies, then favorites.
  const powderDoseCandidateIds = useMemo(
    () => [
      ...(values.startSupplies ?? []).map((supply) => supply.productId),
      ...values.aidStations.flatMap((station) => (station.supplies ?? []).map((supply) => supply.productId)),
      ...Array.from(favoriteProductIds),
    ],
    [favoriteProductIds, values.aidStations, values.startSupplies],
  );

  const {
    updateAidStation,
    getSupplies,
    increaseQty,
    decreaseQty,
    removeSupply,
    addSupplyToStation,
    createAidStation,
    fillSuppliesAuto,
    removeAidStation,
  } = usePlanSupplies({
    values,
    setValues,
    allProducts,
    favoriteProductIds,
    setFavoriteProductIds,
    isPremium,
    elevationProfile,
    onRequirePremium: openPremiumUpsell,
    onMissingFavoriteProducts,
  });
  const autoFillLimitProducts = useMemo(
    () => pickerFavorites.filter((product) => (product.carbs_g ?? 0) > 0 || (product.sodium_mg ?? 0) > 0),
    [pickerFavorites],
  );

  const basePaceMinutesPerKm = 60 / baseSpeedKph;
  const liveSectionSummaries = useMemo(
    () =>
      values.aidStations
        .slice(0, -1)
        .map((_, index) => buildSectionSummary(index === 0 ? 'start' : index))
        .filter((summary): summary is NonNullable<typeof summary> => summary !== null),
    [buildSectionSummary, values.aidStations],
  );
  const liveSectionSummaryMap = useMemo(() => {
    const map = new Map<number, (typeof liveSectionSummaries)[number]>();
    liveSectionSummaries.forEach((summary) => {
      map.set(summary.sectionIndex, summary);
    });
    return map;
  }, [liveSectionSummaries]);
  const getSectionSummaryForTarget = useCallback(
    (target: PlanTarget) => liveSectionSummaryMap.get(target === 'start' ? 0 : target) ?? null,
    [liveSectionSummaryMap],
  );
  const highlights = useMemo(
    () =>
      buildPlanHighlights({
        values: debouncedValues,
        productMap,
        buildSectionSummary: getSectionSummaryForTarget,
      }),
    [getSectionSummaryForTarget, productMap, debouncedValues],
  );
  const continuousSections = useMemo(
    () => buildContinuousSections({ values: debouncedValues, elevationProfile }),
    [elevationProfile, debouncedValues],
  );
  const continuousTimeline = useMemo(
    () => buildContinuousIntakeTimeline({ values: debouncedValues, productMap, elevationProfile }),
    [elevationProfile, productMap, debouncedValues],
  );
  const carryoverCoverageMap = useMemo(() => {
    const sections = liveSectionSummaries.map((summary) => {
      const target: PlanTarget = summary.sectionIndex === 0 ? 'start' : summary.sectionIndex;
      const allowsAssistance = target === 'start' || values.aidStations[summary.sectionIndex]?.assistanceAllowed !== false;
      return {
        sectionIndex: summary.sectionIndex,
        targetCarbsG: summary.targetCarbsG,
        targetSodiumMg: getEffectiveSodiumTarget(summary.targetSodiumMg),
        supplies: allowsAssistance ? getSupplies(target) : [],
      };
    });

    return buildCarryoverCoverages(sections, productMap);
  }, [getSupplies, liveSectionSummaries, productMap, values.aidStations]);
  const resupplyWindowTargetMap = useMemo(() => {
    const map = new Map<number, SectionTarget>();
    const summariesByIndex = new Map(liveSectionSummaries.map((summary) => [summary.sectionIndex, summary] as const));

    const shouldStopAtArrival = (sectionIndex: number, service: 'solid' | 'water') => {
      const arrivalStation = values.aidStations[sectionIndex + 1];
      if (!arrivalStation || arrivalStation.id === ARRIVEE_ID) return true;
      return service === 'solid'
        ? arrivalStation.assistanceAllowed !== false
        : arrivalStation.waterRefill !== false;
    };

    liveSectionSummaries.forEach((summary) => {
      let targetCarbsG = 0;
      let targetSodiumMg = 0;
      let targetWaterMl = 0;

      for (let sectionIndex = summary.sectionIndex; sectionIndex < values.aidStations.length - 1; sectionIndex += 1) {
        const sectionSummary = summariesByIndex.get(sectionIndex);
        if (!sectionSummary) break;

        targetCarbsG += sectionSummary.targetCarbsG;
        targetSodiumMg += getEffectiveSodiumTarget(sectionSummary.targetSodiumMg);

        if (shouldStopAtArrival(sectionIndex, 'solid')) break;
      }

      for (let sectionIndex = summary.sectionIndex; sectionIndex < values.aidStations.length - 1; sectionIndex += 1) {
        const sectionSummary = summariesByIndex.get(sectionIndex);
        if (!sectionSummary) break;

        targetWaterMl += sectionSummary.targetWaterMl;

        if (shouldStopAtArrival(sectionIndex, 'water')) break;
      }

      map.set(summary.sectionIndex, {
        targetCarbsG,
        targetSodiumMg,
        targetWaterMl,
      });
    });

    return map;
  }, [liveSectionSummaries, values.aidStations]);
  const waterAvailabilityBySection = useMemo(() => {
    const map = new Map<number, number>();
    const waterCapacityMl = Math.max(0, values.waterBagLiters * 1000);
    let availableWaterMl = waterCapacityMl;

    liveSectionSummaries.forEach((summary) => {
      map.set(summary.sectionIndex, Math.max(0, availableWaterMl));
      availableWaterMl = Math.max(0, availableWaterMl - summary.targetWaterMl);

      const arrivalStation = values.aidStations[summary.sectionIndex + 1];
      if (arrivalStation?.id !== ARRIVEE_ID && arrivalStation?.waterRefill !== false) {
        availableWaterMl = waterCapacityMl;
      }
    });

    return map;
  }, [liveSectionSummaries, values.aidStations, values.waterBagLiters]);
  const gaugeMetricsMap = useMemo(() => {
    const map = new Map<string, GaugeMetric[]>();

    liveSectionSummaries.forEach((summary) => {
      const target: PlanTarget = summary.sectionIndex === 0 ? 'start' : summary.sectionIndex;
      const resupplyWindowTarget = resupplyWindowTargetMap.get(summary.sectionIndex) ?? {
        targetCarbsG: summary.targetCarbsG,
        targetSodiumMg: getEffectiveSodiumTarget(summary.targetSodiumMg),
        targetWaterMl: summary.targetWaterMl,
      };
      map.set(
        getTargetCacheKey(target),
        buildGaugeMetrics({
          target,
          sectionTarget: resupplyWindowTarget,
          carryoverCoverage: carryoverCoverageMap.get(summary.sectionIndex) ?? null,
          getSupplies,
          productMap,
          aidStations: values.aidStations,
          waterBagLiters: values.waterBagLiters,
          availableWaterMl: waterAvailabilityBySection.get(summary.sectionIndex),
        }),
      );
    });

    return map;
  }, [
    carryoverCoverageMap,
    getSupplies,
    liveSectionSummaries,
    productMap,
    resupplyWindowTargetMap,
    values.aidStations,
    values.waterBagLiters,
    waterAvailabilityBySection,
  ]);

  const getGaugeMetricsForTarget = useCallback(
    (
      target: PlanTarget,
      sectionTarget?: { targetCarbsG: number; targetSodiumMg: number; targetWaterMl: number },
    ) => {
      const cached = gaugeMetricsMap.get(getTargetCacheKey(target));
      if (cached) return cached;

      const targetIndex = target === 'start' ? 0 : target;
      const resupplyWindowTarget = resupplyWindowTargetMap.get(targetIndex);
      const effectiveSectionTarget = resupplyWindowTarget ??
        (sectionTarget
          ? {
              ...sectionTarget,
              targetSodiumMg: getEffectiveSodiumTarget(sectionTarget.targetSodiumMg),
            }
          : undefined);

      return buildGaugeMetrics({
        target,
        sectionTarget: effectiveSectionTarget,
        carryoverCoverage: carryoverCoverageMap.get(targetIndex) ?? null,
        getSupplies,
        productMap,
        aidStations: values.aidStations,
        waterBagLiters: values.waterBagLiters,
        availableWaterMl: waterAvailabilityBySection.get(targetIndex),
      });
    },
    [carryoverCoverageMap, gaugeMetricsMap, getSupplies, productMap, resupplyWindowTargetMap, values.aidStations, values.waterBagLiters, waterAvailabilityBySection],
  );

  const sectionTimelineMap = useMemo(() => {
    const map = new Map<number, ReturnType<typeof buildSectionTimelineFromContinuous>>();
    continuousSections.forEach((section) => {
      map.set(section.sectionIndex, buildSectionTimelineFromContinuous(continuousTimeline, section));
    });
    return map;
  }, [continuousSections, continuousTimeline]);

  const getSectionIntakeTimeline = useCallback((
    target: PlanTarget,
    sectionDurationMin: number,
    sectionTarget?: { targetCarbsG: number; targetSodiumMg: number; targetWaterMl: number },
  ) => {
    const targetIndex = target === 'start' ? 0 : target;
    const sectionTimeline = sectionTimelineMap.get(targetIndex);

    if (sectionTimeline) {
      return sectionTimeline;
    }

    return buildSectionIntakeTimelineV2({
      target,
      sectionDurationMin,
      sectionTarget,
      getSupplies,
      productMap,
      aidStations: values.aidStations,
      waterBagLiters: values.waterBagLiters,
      availableWaterMl: waterAvailabilityBySection.get(target === 'start' ? 0 : target),
    });
  }, [getSupplies, productMap, sectionTimelineMap, values.aidStations, values.waterBagLiters, waterAvailabilityBySection]);

  const toggleSection = (section: AccordionSection) => {
    setExpandedSections((prev) => ({ ...prev, [section]: !prev[section] }));
  };

  const openSettingsSheet = useCallback(() => {
    setExpandedSections((prev) => ({
      ...prev,
      course: true,
      pace: true,
      nutrition: true,
    }));
    setSettingsSheetVisible(true);
  }, []);

  const closeSettingsSheet = useCallback(() => {
    setSettingsSheetVisible(false);
  }, []);

  const toggleStation = useCallback((stationKey: string) => {
    setExpandedStations((prev) => {
      const next = new Set(prev);
      if (next.has(stationKey)) next.delete(stationKey);
      else next.add(stationKey);
      return next;
    });
  }, []);

  const handleAddProductFromPicker = useCallback((product: PickerProduct) => {
    if (pickerTarget === null) return;
    addSupplyToStation(pickerTarget, product.id);
    triggerGaugeAnimation(pickerTarget);
  }, [pickerTarget, addSupplyToStation, triggerGaugeAnimation]);

  const handleIncreaseQty = useCallback((target: Parameters<typeof increaseQty>[0], productId: string) => {
    increaseQty(target, productId);
    triggerGaugeAnimation(target);
  }, [increaseQty, triggerGaugeAnimation]);

  const handleDecreaseQty = useCallback((target: Parameters<typeof decreaseQty>[0], productId: string) => {
    decreaseQty(target, productId);
    triggerGaugeAnimation(target);
  }, [decreaseQty, triggerGaugeAnimation]);

  const handleRemoveSupply = useCallback((target: Parameters<typeof removeSupply>[0], productId: string) => {
    removeSupply(target, productId);
    triggerGaugeAnimation(target);
  }, [removeSupply, triggerGaugeAnimation]);

  const getGaugeAnimateSignal = useCallback((target: PlanTarget) => {
    return gaugeAnimateSignals[getTargetCacheKey(target)] ?? 0;
  }, [gaugeAnimateSignals]);

  const handleEditSave = () => {
    if (!editingStation) return;

    const trimmedName = editingStation.name.trim();
    const km = parseLocalizedDecimal(editingStation.km);
    const pauseMinutes = parseLocalizedDecimal(editingStation.pauseMinutes);

    const nextDistanceKm = km ?? 0;
    const nextPauseMinutes = pauseMinutes === null ? 0 : Math.max(0, pauseMinutes);
    const fallbackName =
      editingStation.mode === 'create'
        ? `Ravito ${values.aidStations.filter((station) => station.id !== DEPART_ID && station.id !== ARRIVEE_ID).length + 1}`
        : values.aidStations[editingStation.index]?.name ?? 'Ravito';
    const nextName = trimmedName || fallbackName;

    if (editingStation.mode === 'create') {
      createAidStation({
        name: nextName,
        distanceKm: nextDistanceKm,
        waterRefill: editingStation.waterRefill,
        solidRefill: editingStation.solidRefill,
        assistanceAllowed: editingStation.assistanceAllowed,
        pauseMinutes: nextPauseMinutes,
        supplies: [],
      });
      setEditingStation(null);
      return;
    }

    const saveStation = () => {
      const currentStation = values.aidStations[editingStation.index];
      const nextStation = resolveAidStationEdit({
        name: currentStation?.name ?? nextName,
        distanceKm: currentStation?.distanceKm ?? nextDistanceKm,
        waterRefill: currentStation?.waterRefill !== false,
        solidRefill: currentStation?.solidRefill !== false,
        assistanceAllowed: currentStation?.assistanceAllowed !== false,
        pauseMinutes: currentStation?.pauseMinutes ?? 0,
        maxStopMinutes: currentStation?.maxStopMinutes,
      }, {
        name: nextName,
        distanceKm: nextDistanceKm,
        waterRefill: editingStation.waterRefill,
        solidRefill: editingStation.solidRefill,
        assistanceAllowed: editingStation.assistanceAllowed,
        pauseMinutes: nextPauseMinutes,
        maxStopMinutes: currentStation?.maxStopMinutes,
      }, isLinkedRace);
      updateAidStation(editingStation.index, {
        ...nextStation,
        ...(nextStation.assistanceAllowed ? {} : { supplies: [] }),
      });
      setEditingStation(null);
    };

    const currentStation = values.aidStations[editingStation.index];
    if (
      currentStation?.assistanceAllowed !== false
      && !editingStation.assistanceAllowed
      && (currentStation.supplies?.length ?? 0) > 0
    ) {
      Alert.alert('Retirer les produits ?', undefined, [
        { text: 'Annuler', style: 'cancel' },
        { text: 'Retirer', style: 'destructive', onPress: saveStation },
      ]);
      return;
    }

    saveStation();
  };

  const runFillSuppliesAuto = useCallback(async (productLimits?: AutoFillProductLimit[]) => {
    if (!isPremium) {
      return Promise.resolve(fillSuppliesAuto(productLimits));
    }

    if (isAutoFilling) return null;
    setIsAutoFilling(true);

    try {
      return await Promise.resolve(fillSuppliesAuto(productLimits));
    } finally {
      setIsAutoFilling(false);
    }
  }, [fillSuppliesAuto, isAutoFilling, isPremium]);

  const handleFillSuppliesAuto = useCallback(() => {
    if (!isPremium) {
      void runFillSuppliesAuto();
      return;
    }

    if (isAutoFilling) return;
    setAutoFillResult(null);
    setAutoFillLimitsVisible(true);
  }, [isAutoFilling, isPremium, runFillSuppliesAuto]);

  const handlePreviewAutoFill = useCallback(async (productLimits: AutoFillProductLimit[]) => {
    setAutoFillProductLimits(productLimits);
    const result = await runFillSuppliesAuto(productLimits);
    if (result) setAutoFillResult(result);
  }, [runFillSuppliesAuto]);

  const autoFillPreview = useMemo<AutoFillPreview | null>(
    () => autoFillResult
      ? buildAutoFillPreview(autoFillResult, values.startSupplies ?? [], values.aidStations)
      : null,
    [autoFillResult, values.aidStations, values.startSupplies],
  );

  const handleConfirmAutoFill = useCallback(() => {
    if (!autoFillResult) return;

    clearAutoFillUndoTimer();
    setAutoFillProductLimits(buildAutoFillUsedQuantities(autoFillResult));
    setAutoFillUndo({
      startSupplies: values.startSupplies ?? [],
      aidStations: values.aidStations,
    });
    setValues((prev) => ({
      ...prev,
      startSupplies: autoFillResult.startSupplies,
      aidStations: autoFillResult.aidStations,
    }));
    setAutoFillLimitsVisible(false);
    setAutoFillResult(null);
    autoFillUndoTimerRef.current = setTimeout(() => setAutoFillUndo(null), 8000);
  }, [autoFillResult, clearAutoFillUndoTimer, values.aidStations, values.startSupplies]);

  const handleUndoAutoFill = useCallback(() => {
    if (!autoFillUndo) return;
    clearAutoFillUndoTimer();
    setValues((prev) => ({ ...prev, ...autoFillUndo }));
    setAutoFillUndo(null);
  }, [autoFillUndo, clearAutoFillUndoTimer]);

  const buildSubmittableValues = useCallback(() => {
    if (!values.name.trim()) {
      Alert.alert('Champ requis', 'Le nom du plan est obligatoire.');
      return null;
    }
    if (!values.raceDistanceKm || values.raceDistanceKm <= 0) {
      Alert.alert('Champ requis', 'La distance doit etre superieure a 0.');
      return null;
    }

    return {
      ...values,
      aidStations: values.aidStations.filter((station) => station.id !== ARRIVEE_ID),
    };
  }, [values]);

  const handlePlanAction = useCallback(
    (action: (nextValues: PlanFormValues) => void) => {
      if (loading) return;

      const nextValues = buildSubmittableValues();
      if (!nextValues) return;

      action(nextValues);
    },
    [buildSubmittableValues, loading],
  );

  const planActions = useMemo<FloatingActionMenuItem[]>(() => {
    const actions: FloatingActionMenuItem[] = [];

    if (onOpenSummary) {
      actions.push({
        key: 'summary',
        label: t.planSummary.openRecap,
        icon: 'reader-outline',
        onPress: () => handlePlanAction(onOpenSummary),
      });
    }

    if (onShare) {
      actions.push({
        key: 'share',
        label: t.planSummary.share,
        icon: 'share-social-outline',
        onPress: () => handlePlanAction(onShare),
      });
    }

    actions.push({
      key: 'save',
      label: loading ? t.common.saving : saveLabel ?? t.planSummary.saveAndLeave,
      icon: 'checkmark-circle-outline',
      onPress: () => handlePlanAction(onSave),
    });

    return actions;
  }, [
    handlePlanAction,
    loading,
    onOpenSummary,
    onSave,
    onShare,
    saveLabel,
    t.common.saving,
    t.planSummary.openRecap,
    t.planSummary.saveAndLeave,
    t.planSummary.share,
  ]);

  const handleTutorialTargetMeasure = useCallback(
    (targetKey: PlanEditTutorialTargetKey, layout: LayoutRectangle) => {
      if (targetKey === 'aidStations' || targetKey === 'views' || targetKey === 'autoFill') {
        const normalizedLayout = {
          ...layout,
          y: layout.y + aidStationsSectionYRef.current,
        };

        tutorial?.onTargetMeasure(targetKey, normalizedLayout);
        return;
      }

      tutorial?.onTargetMeasure(targetKey, layout);
    },
    [tutorial],
  );

  const setScrollRefs = useCallback(
    (node: ScrollView | null) => {
      mainScrollRef.current = node;

      if (tutorial) {
        tutorial.scrollRef.current = node;
      }
    },
    [tutorial],
  );

  return (
    <>
      <ScrollView
        ref={setScrollRefs}
        style={styles.container}
        contentContainerStyle={[
          styles.content,
          { paddingTop: contentTopInset },
          previewContentMinHeight === undefined ? null : { minHeight: previewContentMinHeight },
        ]}
        onLayout={(event) => {
          const height = event.nativeEvent.layout.height;
          setScrollViewportHeight((current) => current === height ? current : height);
        }}
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
        scrollEventThrottle={16}
        onContentSizeChange={(_, height) => tutorial?.onContentSizeChange(height)}
        onScroll={(event) => {
          const nextScrollY = event.nativeEvent.contentOffset.y;
          mainScrollYRef.current = nextScrollY;
          aidStationsSectionRef.current?.updateParentScroll(nextScrollY);
          const toolbarRevealOffset = aidStationsSectionYRef.current + aidStationsToolbarYRef.current - stickyTopInset;
          const shouldShowStickyControls = surface === 'plan'
            && nextScrollY >= Math.max(stickyRevealOffset, toolbarRevealOffset);
          setStickyControlsVisible((current) => current === shouldShowStickyControls ? current : shouldShowStickyControls);
          tutorial?.onScroll(event);
          onWorkspaceScroll?.(event);
          const measuredBoundary = previewBoundaryRef.current;
          const previewBoundary = measuredBoundary?.sessionKey === previewSessionKey ? measuredBoundary : null;
          const shouldShowPreviewUnlock = previewMode && resolvePreviewUnlockPlacement({
            boundaryHeight: previewBoundary?.height ?? 0,
            boundaryTopInSection: previewBoundary?.top ?? null,
            scrollY: nextScrollY,
            sectionTop: aidStationsSectionYRef.current,
            targetCenterY: floatingPreviewUnlockGeometry.centerY,
            toolbarIsSticky: shouldShowStickyControls,
          }) === 'sticky';
          setPreviewUnlockStickyVisible((current) => (
            current === shouldShowPreviewUnlock ? current : shouldShowPreviewUnlock
          ));
        }}
        onMomentumScrollEnd={tutorial?.onScrollSettled}
        onScrollEndDrag={tutorial?.onScrollSettled}
      >
        <>
        {topNotice ? <View style={styles.topNotice}>{topNotice}</View> : null}
        {surface === 'settings' ? (
          <TutorialTarget
            onMeasure={handleTutorialTargetMeasure}
            onRegisterRef={tutorial?.onTargetRegisterRef}
            targetKey="basics"
          >
            <View>
              {previewMode ? (
                <View style={styles.previewCard}>
                  <Text style={styles.previewTitle}>{locale === 'fr' ? 'Tes paramètres actuels' : 'Your current settings'}</Text>
                  <Text style={styles.previewBody}>{values.raceDistanceKm.toLocaleString()} km · {values.elevationGain.toLocaleString()} m D+</Text>
                  <Text style={styles.previewBody}>{values.targetIntakePerHour} g/h · {values.waterIntakePerHour} ml/h · {values.sodiumIntakePerHour} mg/h</Text>
                  <Text style={styles.previewBody}>{locale === 'fr' ? 'Poche à eau' : 'Water bladder'} : {values.waterBagLiters} L</Text>
                  <TouchableOpacity style={styles.previewPrimary} onPress={() => requestPreviewUnlock('press', 'settings')}>
                    <Text style={styles.previewPrimaryText}>{locale === 'fr' ? 'Modifier mes paramètres' : 'Edit my settings'}</Text>
                  </TouchableOpacity>
                </View>
              ) : <PlanBasicsSection
                values={values}
                expandedSections={expandedSections}
                toggleSection={toggleSection}
                settingsVisible={settingsSheetVisible}
                onOpenSettings={openSettingsSheet}
                onCloseSettings={closeSettingsSheet}
                update={update}
                hasSectionTimingOverrides={hasSectionTimingOverrides}
                onResetSectionTimingOverrides={resetSectionTimingOverrides}
                NumberInput={NumberInput}
                waterBagOptions={WATER_BAG_OPTIONS}
                onCustomWaterBagFocus={handleCustomWaterBagFocus}
                inline
                isLinkedRace={isLinkedRace}
                powderDosesContent={
                  <PowderDosesControls
                    labelProductMap={labelProductMap}
                    candidateProductIds={powderDoseCandidateIds}
                    doses={values.powderDoses}
                    onChange={(next) => update('powderDoses', next)}
                  />
                }
              />}
            </View>
          </TutorialTarget>
        ) : (
        <View
          onLayout={(event) => {
            const sectionTop = event.nativeEvent.layout.y;
            aidStationsSectionYRef.current = sectionTop;
            setAidStationsSectionY((current) => current === sectionTop ? current : sectionTop);
            const measuredBoundary = previewBoundaryRef.current;
            const previewBoundary = measuredBoundary?.sessionKey === previewSessionKey ? measuredBoundary : null;
            setPreviewUnlockStickyVisible(previewMode && resolvePreviewUnlockPlacement({
              boundaryHeight: previewBoundary?.height ?? 0,
              boundaryTopInSection: previewBoundary?.top ?? null,
              scrollY: mainScrollYRef.current,
              sectionTop,
              targetCenterY: floatingPreviewUnlockGeometry.centerY,
              toolbarIsSticky: stickyControlsVisible,
            }) === 'sticky');
          }}
        >
          <AidStationsSection
            ref={aidStationsSectionRef}
            values={values}
            basePaceMinutesPerKm={basePaceMinutesPerKm}
            departId={DEPART_ID}
            arriveeId={ARRIVEE_ID}
            expandedStations={expandedStations}
            toggleStation={toggleStation}
            setEditingStation={setEditingStation}
            removeAidStation={removeAidStation}
            fillSuppliesAuto={previewMode ? () => requestPreviewUnlock('press', 'auto_fill') : handleFillSuppliesAuto}
            isAutoFilling={isAutoFilling}
            autoFillLoadingMessage={AUTO_FILL_LOADING_MESSAGE}
            nutritionNeedsChanged={nutritionNeedsChanged}
            intermediateCount={highlights.intermediateCount}
            getSupplies={getSupplies}
            openPicker={openPicker}
            increaseQty={handleIncreaseQty}
            decreaseQty={handleDecreaseQty}
            removeSupply={handleRemoveSupply}
            productMap={productMap}
            fuelLabels={FUEL_LABELS}
            getGaugeMetrics={getGaugeMetricsForTarget}
            getGaugeColor={getGaugeColor}
            formatGaugeValue={formatGaugeValue}
            getSectionSummary={getSectionSummaryForTarget}
            getSectionIntakeTimeline={getSectionIntakeTimeline}
            getGaugeAnimateSignal={getGaugeAnimateSignal}
            getSectionSegmentControls={getSectionSegmentControls}
            onSplitSectionSegment={splitSectionSegment}
            onRemoveSectionSegment={removeSectionSegment}
            onUpdateSectionSegmentPaceAdjustment={updateSectionSegmentPaceAdjustment}
            getParentScrollY={() => mainScrollYRef.current}
            getSectionTop={() => aidStationsSectionYRef.current}
            parentFocusOffset={stickyTopInset + (stickyToolbarHeight || aidStationsToolbarHeight) + 12}
            scrollParentTo={(y) => mainScrollRef.current?.scrollTo({ y, animated: false })}
            onViewModeChange={setAidStationsViewMode}
            onToolbarLayout={(top, height) => {
              aidStationsToolbarYRef.current = top;
              setAidStationsToolbarHeight((current) => current === height ? current : height);
            }}
            toolbarHidden={stickyControlsVisible}
            previewMode={previewMode}
            isLinkedRace={isLinkedRace}
            courseTerrainSegments={courseTerrainSegments}
            passages={stationPassages}
            previewUnlockStickyVisible={previewUnlockStickyVisible}
            onPreviewBoundaryLayout={(top, height) => {
              const nextMeasurement = top === null
                ? null
                : { sessionKey: previewSessionKey, top, height };
              previewBoundaryRef.current = nextMeasurement;
              setPreviewBoundaryMeasurement(nextMeasurement);
              setPreviewUnlockStickyVisible(previewMode && resolvePreviewUnlockPlacement({
                boundaryHeight: height,
                boundaryTopInSection: top,
                scrollY: mainScrollYRef.current,
                sectionTop: aidStationsSectionYRef.current,
                targetCenterY: floatingPreviewUnlockGeometry.centerY,
                toolbarIsSticky: stickyControlsVisible,
              }) === 'sticky');
            }}
            onPreviewLimitReached={requestPreviewUnlock}
            onChooseProducts={favoriteProductIds.size === 0 ? onChooseProducts : undefined}
            tutorial={
              tutorial
                ? {
                    onTargetMeasure: handleTutorialTargetMeasure,
                    onTargetRegisterRef: tutorial.onTargetRegisterRef,
                  }
                : undefined
            }
          />
        </View>
        )}

        <View style={styles.saveSpacer} />
        </>
      </ScrollView>

      {surface === 'plan' ? (
        <PlanWorkspaceStickyBar
          top={stickyTopInset}
          visible={stickyControlsVisible}
          testID="plan-sticky-controls"
        >
          <View
            onLayout={(event) => {
              const height = event.nativeEvent.layout.height;
              setStickyToolbarHeight((current) => current === height ? current : height);
              const measuredBoundary = previewBoundaryRef.current;
              const previewBoundary = measuredBoundary?.sessionKey === previewSessionKey ? measuredBoundary : null;
              setPreviewUnlockStickyVisible(previewMode && resolvePreviewUnlockPlacement({
                boundaryHeight: previewBoundary?.height ?? 0,
                boundaryTopInSection: previewBoundary?.top ?? null,
                scrollY: mainScrollYRef.current,
                sectionTop: aidStationsSectionYRef.current,
                targetCenterY: floatingPreviewUnlockGeometry.centerY,
                toolbarIsSticky: true,
              }) === 'sticky');
            }}
          >
            <AidStationsToolbar
              compact
              mode={aidStationsViewMode}
              onSelectMode={(mode) => aidStationsSectionRef.current?.selectViewMode(mode)}
            />
          </View>
        </PlanWorkspaceStickyBar>
      ) : null}

      {surface === 'plan' && previewMode && scrollViewportHeight > 0 ? (
        <View
          accessibilityElementsHidden={!previewUnlockStickyVisible}
          importantForAccessibility={previewUnlockStickyVisible ? 'auto' : 'no-hide-descendants'}
          onLayout={(event) => {
            const height = event.nativeEvent.layout.height;
            setFloatingPreviewUnlockHeight((current) => current === height ? current : height);
          }}
          pointerEvents="box-none"
          style={[
            previewOverlayStyles.card,
            { top: floatingPreviewUnlockGeometry.top },
            !previewUnlockStickyVisible && previewOverlayStyles.hidden,
          ]}
          testID="plan-preview-unlock-centered"
        >
          <PreviewUnlockCta
            hidden={!previewUnlockStickyVisible}
            hiddenAidStationCount={hiddenAidStationCount}
            locale={locale}
            onPress={() => requestPreviewUnlock('press')}
          />
        </View>
      ) : null}

      {autoFillUndo ? (
        <View accessibilityRole="alert" style={styles.autoFillUndoBanner}>
          <Text style={styles.autoFillUndoText}>Remplissage appliqué</Text>
          <TouchableOpacity accessibilityRole="button" onPress={handleUndoAutoFill}>
            <Text style={styles.autoFillUndoAction}>Annuler</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {showActions && !previewMode ? <FloatingActionMenu
        accessibilityLabel={t.planSummary.openActions}
        actions={planActions}
        closedIcon="ellipsis-horizontal"
        dismissAccessibilityLabel={t.planSummary.closeActions}
      /> : null}

      {!previewMode ? <ProductPickerModal
        visible={pickerTarget !== null}
        pickerSearch={pickerSearch}
        setPickerSearch={setPickerSearch}
        pickerSort={pickerSort}
        setPickerSort={setPickerSort}
        productsLoading={productsLoading}
        pickerFavorites={pickerFavorites}
        filteredAllProducts={filteredAllProducts}
        currentSupplyIds={currentSupplyIds}
        fuelLabels={FUEL_LABELS}
        onClose={() => setPickerTarget(null)}
        onAddProduct={handleAddProductFromPicker}
      /> : null}

      {!previewMode ? <AutoFillLimitsModal
        visible={autoFillLimitsVisible}
        products={autoFillLimitProducts}
        productsLoading={productsLoading}
        initialLimits={autoFillProductLimits}
        fuelLabels={FUEL_LABELS}
        preview={autoFillPreview}
        previewLoading={isAutoFilling}
        onClose={() => {
          setAutoFillLimitsVisible(false);
          setAutoFillResult(null);
        }}
        onPreview={handlePreviewAutoFill}
        onBack={() => setAutoFillResult(null)}
        onConfirm={handleConfirmAutoFill}
      /> : null}

      {!previewMode ? <EditStationModal editingStation={editingStation} setEditingStation={setEditingStation} onSave={handleEditSave} officialFieldsReadOnly={isLinkedRace} /> : null}
      {showPremiumUpsell ? (
        <PremiumUpsellModal
          visible={showPremiumUpsell}
          title={t.plans.autoFillPremiumTitle}
          message={t.plans.autoFillPremiumMessage}
          onClose={() => setShowPremiumUpsell(false)}
          planId={planId}
          placement="auto_fill"
        />
      ) : null}
    </>
  );
}

const previewOverlayStyles = StyleSheet.create({
  card: {
    position: 'absolute',
    left: 12,
    right: 12,
    zIndex: 25,
    padding: 6,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 18,
    backgroundColor: Colors.surface,
    shadowColor: '#1A1A1A',
    shadowOpacity: 0.12,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 },
    elevation: 6,
  },
  hidden: {
    opacity: 0,
  },
});
