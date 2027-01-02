import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState
} from 'react';
import {
  Animated,
  BackHandler,
  Pressable,
  View,
  StyleSheet,
  Alert,
  AppState,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { SummitCelebration } from '../../../../components/themed/SummitCelebration';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Text } from '../../../../components/themed/Text';
import { useFocusEffect, useLocalSearchParams, useNavigation, useRouter, Stack } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { supabase } from '../../../../lib/supabase';
import PlanForm, { PlanFormValues, Supply, type ElevationPoint } from '../../../../components/PlanForm';
import type { PlanProduct } from '../../../../components/plan-form/contracts';
import { SpotlightTutorial } from '../../../../components/help/SpotlightTutorial';
import { PlanLoadingScreen } from '../../../../components/PlanLoadingScreen';
import { Colors } from '../../../../constants/colors';
import { PlanRecapContent } from '../../../../components/plan-workspace/PlanRecapContent';
import {
  PlanWorkspaceHeader,
  PLAN_WORKSPACE_HEADER_BODY_HEIGHT,
  PLAN_WORKSPACE_HEADER_COMPACT_BODY_HEIGHT,
} from '../../../../components/plan-workspace/PlanWorkspaceHeader';
import { PlanWorkspaceTabBar } from '../../../../components/plan-workspace/PlanWorkspaceTabBar';
import {
  RACE_WORKSPACE_SWITCH_HEIGHT,
  RaceWorkspaceSwitch,
} from '../../../../components/race-workspace/RaceWorkspaceSwitch';
import { LockedPlanContent } from '../../../../components/plan-workspace/LockedPlanContent';
import { type PlanEditTutorialTargetKey, usePlanEditTutorial } from '../../../../hooks/usePlanEditTutorial';
import { readOrganizerFinishCutoffTime, readOrganizerStartTime, normalizePlanClock, resolveMaximumRaceMinutes } from '../../../../lib/planDeparture';
import { fetchRaceElevationProfile, pickBestElevationProfile } from '../../../../lib/raceProfile';
import { type TutorialStep } from '../../../../lib/helpTutorial';
import { PremiumUpsellModal, type PremiumPaywallPlacement } from '../../../../components/premium/PremiumUpsellModal';
import { WEB_API_BASE_URL } from '../../../../lib/webApi';
import {
  cacheRunnerPlanCapabilities,
  readCachedRunnerPlanCapabilities,
  resolveRunnerPlanAccess,
  resolveRunnerPlanUnlockBadge,
  type RunnerPlanCapabilities,
  type RunnerPlanUnlockBadge,
} from '../../../../lib/runnerPlanAccess';
import { noteReviewPlanSaved } from '../../../../lib/appReview';
import { isAnonymousSession } from '../../../../lib/appSession';
import { useI18n } from '../../../../lib/i18n';
import { captureAnalyticsEvent } from '../../../../lib/posthog';
import { clearUnfinishedPlanReminder, syncUnfinishedPlanReminder } from '../../../../lib/reminderNotifications';
import { loadPlanProductsBootstrap, type PlanProductsBootstrap } from '../../../../components/plan-form/usePlanProducts';
import {
  clearActivePlanEditSession,
  clearPlanEditDraft,
  clearPendingPlanEditHelp,
  clearPlanEditProductsBootstrap,
  consumePlanWorkspaceWarmStart,
  getPendingPlanEditHelp,
  getPlanEditDraft,
  getPlanEditProductsBootstrap,
  setActivePlanEditSession,
  setPlanEditDraft,
  stagePlanWorkspaceWarmStart,
} from '../../../../lib/planEditSession';
import { clearPendingOnboardingTransition } from '../../../../lib/onboardingTransition';
import {
  buildPlanSummary,
  buildProductMap as buildSummaryProductMap,
  buildStoredRacePlanFromValues,
  collectPlanProductIdsFromValues,
  formatDuration,
  getPlanSummaryDepartureTimeStorageKey,
  applyStoredDepartureTime,
} from '../../../../lib/planSummary';
import { readOfflineCache, readStoredAuthSession, writeOfflineCache } from '../../../../lib/offlineCache';
import {
  buildUserScopedOfflineKey,
  formatOfflineSavedAt,
  isPostgrestNetworkFailure,
  type OfflineCacheEntry,
} from '../../../../lib/offlineCacheFormat';
import { BriefToast } from '../../../../components/themed/BriefToast';
import { ErrorState } from '../../../../components/themed/ErrorState';
import { PlanRevisionNotice } from '../../../../components/racebook/RacebookPersonalPlanCard';
import { StatusBar } from 'expo-status-bar';
import { synchronizePlanShareIfFollowed } from '../../../../lib/planShareLinks';
import { formatAveragePace, normalizePlanWorkspaceTab, resolvePlanElevationLoss, type PlanWorkspaceTab } from '../../../../lib/planWorkspace';
import { formatDistance, formatElevation } from '../../../../lib/displayFormat';
import { fetchWithTimeout } from '../../../../lib/fetchWithTimeout';
import { distributeFavoriteProducts, hasDistributedSupplies } from '../../../../lib/distributeProducts';
import { buildInitialPlanValues } from '../../../../components/plan-form/helpers';
import { isPlanSourceRevisionPending } from '../../../../lib/planSourceRevision';
import {
  buildPersistedPlannerValues,
  createPlanPersistenceSnapshot,
  getIntermediateAidStationCount,
  normalizePlanValuesForPersistence,
} from '../../../../lib/planPersistence';

type RacePlanRow = {
  id: string;
  name: string;
  race_id?: string | null;
  elevation_profile?: ElevationPoint[];
  planner_values: {
    raceDistanceKm?: number;
    elevationGain?: number;
    fatigueLevel?: number;
    paceType?: 'pace' | 'speed';
    paceMinutes?: number;
    paceSeconds?: number;
    speedKph?: number;
    targetIntakePerHour?: number;
    waterIntakePerHour?: number;
    sodiumIntakePerHour?: number;
    waterBagLiters?: number;
    startSupplies?: { productId: string; quantity: number }[];
    segments?: Record<string, any[]>;
    sectionSegments?: Record<string, any[]>;
    aidStations?: {
      sourceAidStationId?: string;
      name: string;
      distanceKm: number;
      waterRefill: boolean;
      solidRefill?: boolean;
      assistanceAllowed?: boolean;
      pauseMinutes?: number;
      supplies?: { productId: string; quantity: number }[];
    }[];
  };
};

/** Device copy of a plan, read when the network is unreachable (docs/03-business-rules/mobile-offline-access.md). */
type OfflinePlanCopy = {
  plan: RacePlanRow;
  elevationProfile: ElevationPoint[];
  /** Only the products the plan references, so the summary keeps their names offline. */
  products: PlanProduct[];
};

function pickPlanProducts(products: readonly PlanProduct[], values: PlanFormValues): PlanProduct[] {
  const ids = new Set(collectPlanProductIdsFromValues(values));
  return products.filter((product) => ids.has(product.id));
}

function planRowToFormValues(plan: RacePlanRow): PlanFormValues {
  const pv = plan.planner_values ?? {};
  return {
    name: plan.name,
    raceDistanceKm: pv.raceDistanceKm ?? 0,
    elevationGain: pv.elevationGain ?? 0,
    fatigueLevel:
      typeof pv.fatigueLevel === 'number' && Number.isFinite(pv.fatigueLevel)
        ? Math.min(1, Math.max(0, pv.fatigueLevel))
        : 0.5,
    paceType: pv.paceType ?? 'pace',
    paceMinutes: pv.paceMinutes ?? 6,
    paceSeconds: pv.paceSeconds ?? 0,
    speedKph: pv.speedKph ?? 10,
    targetIntakePerHour: pv.targetIntakePerHour ?? 70,
    waterIntakePerHour: pv.waterIntakePerHour ?? 500,
    sodiumIntakePerHour: pv.sodiumIntakePerHour ?? 600,
    waterBagLiters: pv.waterBagLiters ?? 1.5,
    startSupplies: (pv.startSupplies ?? []).map((s): Supply => ({ productId: s.productId, quantity: s.quantity ?? 1 })),
    sectionSegments: (pv.sectionSegments ?? pv.segments) as PlanFormValues['sectionSegments'],
    aidStations: (pv.aidStations ?? []).map((s) => ({
      ...(s.sourceAidStationId ? { sourceAidStationId: s.sourceAidStationId } : {}),
      name: s.name,
      distanceKm: s.distanceKm,
      waterRefill: s.waterRefill !== false,
      solidRefill: s.solidRefill !== false,
      assistanceAllowed: s.assistanceAllowed !== false,
      pauseMinutes: s.pauseMinutes ?? 0,
      supplies:
        s.assistanceAllowed === false
          ? []
          : (s.supplies ?? []).map((sup): Supply => ({ productId: sup.productId, quantity: sup.quantity ?? 1 })),
    })),
  };
}

function serializePlanValues(values: PlanFormValues, elevationProfile: readonly ElevationPoint[]): string {
  return createPlanPersistenceSnapshot(values, elevationProfile);
}

function getUnsavedPlanEditDraft(planId: string) {
  const draft = getPlanEditDraft(planId);
  if (!draft) return null;

  return serializePlanValues(draft.values, draft.elevationProfile) === draft.lastSavedSnapshot
    ? null
    : draft;
}

const PLAN_AUTOSAVE_DELAY_MS = 1600;
const PLAN_LOAD_TIMEOUT_MS = 20_000;
// Beyond this, the cached capabilities (if any) are used instead of waiting.
const PLAN_ACCESS_TIMEOUT_MS = 6_000;

export default function EditPlanScreen() {
  const { id, showHelp, created, tab, share, racebookTab, racebookCourseTab, targetAidStationId, planWarmStartToken, distribute } = useLocalSearchParams<{
    id: string;
    showHelp?: string;
    created?: string;
    tab?: string;
    share?: string;
    racebookTab?: string;
    racebookCourseTab?: string;
    targetAidStationId?: string;
    planWarmStartToken?: string;
    /** Opened from « À emporter »: an empty plan gets its first distribution at once. */
    distribute?: string;
  }>();
  const { locale, t } = useI18n();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const scrollY = useRef(new Animated.Value(0)).current;
  const [activeTab, setActiveTab] = useState<PlanWorkspaceTab>(() => normalizePlanWorkspaceTab(tab));
  const workspaceWarmStartRef = useRef<{
    routeKey: string;
    value: ReturnType<typeof consumePlanWorkspaceWarmStart>;
  } | null>(null);
  const workspaceWarmStartRouteKey = `${id ?? ''}:${planWarmStartToken ?? ''}`;
  if (workspaceWarmStartRef.current?.routeKey !== workspaceWarmStartRouteKey) {
    workspaceWarmStartRef.current = {
      routeKey: workspaceWarmStartRouteKey,
      value: id ? consumePlanWorkspaceWarmStart(id, planWarmStartToken) : null,
    };
  }
  const routeWorkspaceWarmStart = workspaceWarmStartRef.current.value?.planId === id
    ? workspaceWarmStartRef.current.value
    : null;
  const initialWarmStartDraft = routeWorkspaceWarmStart?.draft
    ?? (id ? getUnsavedPlanEditDraft(id) : null);
  const initialWarmStartProductData = routeWorkspaceWarmStart?.products
    ?? (id ? getPlanEditProductsBootstrap(id) : null);
  const hasInitialWarmStart = Boolean(initialWarmStartDraft && initialWarmStartProductData);
  const tutorialSteps = useMemo<TutorialStep<PlanEditTutorialTargetKey>[]>(
    () => [
      {
        screenKey: 'planEdit',
        targetKey: 'basics',
        title: t.helpTutorial.planEdit.basicsTitle,
        body: t.helpTutorial.planEdit.basicsBody,
        highlightPadding: 8,
        highlightRadius: 16,
        placement: 'bottom',
      },
      {
        screenKey: 'planEdit',
        targetKey: 'views',
        title: t.helpTutorial.planEdit.viewsTitle,
        body: t.helpTutorial.planEdit.viewsBody,
        highlightPadding: 8,
        highlightRadius: 16,
      },
      {
        screenKey: 'planEdit',
        targetKey: 'autoFill',
        title: t.helpTutorial.planEdit.autoFillTitle,
        body: t.helpTutorial.planEdit.autoFillBody,
        highlightPadding: 8,
        highlightRadius: 18,
      },
      {
        screenKey: 'planEdit',
        targetKey: 'aidStations',
        title: t.helpTutorial.planEdit.aidStationsTitle,
        body: t.helpTutorial.planEdit.aidStationsBody,
        highlightPadding: 8,
        highlightRadius: 18,
        placement: 'top',
      },
    ],
    [t.helpTutorial],
  );
  const [initialValues, setInitialValues] = useState<PlanFormValues | null>(
    () => initialWarmStartDraft?.values ?? null,
  );
  const [liveValues, setLiveValues] = useState<PlanFormValues | null>(
    () => initialWarmStartDraft?.values ?? null,
  );
  const [planName, setPlanName] = useState(() => initialWarmStartDraft?.planName ?? '');
  const [loadedPlanId, setLoadedPlanId] = useState<string | null>(() =>
    hasInitialWarmStart ? (id ?? null) : null,
  );
  const [loadingPlanName, setLoadingPlanName] = useState<string | null>(
    () => initialWarmStartDraft?.planName ?? null,
  );
  const [loadingPlanNameId, setLoadingPlanNameId] = useState<string | null>(() =>
    hasInitialWarmStart ? (id ?? null) : null,
  );
  const [loadingProgress, setLoadingProgress] = useState(() => (hasInitialWarmStart ? 1 : 0.08));
  const [loading, setLoading] = useState(() => !hasInitialWarmStart);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [linkedRaceId, setLinkedRaceId] = useState<string | null>(null);
  const [linkedRaceEventName, setLinkedRaceEventName] = useState<string | null>(null);
  const [racebookAvailable, setRacebookAvailable] = useState(false);
  const [sourceRevisionAtLastReview, setSourceRevisionAtLastReview] = useState<string | null>(null);
  const [currentSourceRevision, setCurrentSourceRevision] = useState<string | null>(null);
  const [draftSnapshot, setDraftSnapshot] = useState<string | null>(() =>
    initialWarmStartDraft
      ? serializePlanValues(initialWarmStartDraft.values, initialWarmStartDraft.elevationProfile)
      : null,
  );
  const [planProductData, setPlanProductData] = useState<PlanProductsBootstrap | null>(
    () => initialWarmStartProductData ?? null,
  );
  const [elevationProfile, setElevationProfile] = useState<ElevationPoint[]>(
    () => initialWarmStartDraft?.elevationProfile ?? [],
  );
  const [officialStartTime, setOfficialStartTime] = useState<string | null>(null);
  const [officialFinishCutoffTime, setOfficialFinishCutoffTime] = useState<string | null>(null);
  const [officialRaceDate, setOfficialRaceDate] = useState<string | null>(null);
  const [officialRaceLocation, setOfficialRaceLocation] = useState<string | null>(null);
  const [planHeaderBodyHeight, setPlanHeaderBodyHeight] = useState(PLAN_WORKSPACE_HEADER_BODY_HEIGHT);
  // The header reports its measured content height; the switch, banners and content offset follow it.
  const handlePlanHeaderBodyHeightChange = useCallback((measuredHeight: number) => {
    if (!Number.isFinite(measuredHeight) || measuredHeight <= 0) return;
    setPlanHeaderBodyHeight((current) => Math.abs(current - measuredHeight) < 1 ? current : measuredHeight);
  }, []);
  const [officialElevationLossM, setOfficialElevationLossM] = useState<number | null>(null);
  const [planCanEdit, setPlanCanEdit] = useState(false);
  const [planCanViewDetails, setPlanCanViewDetails] = useState(false);
  const [runnerAccessMode, setRunnerAccessMode] = useState<'real' | 'free' | 'premium'>('real');
  const [planAccessState, setPlanAccessState] = useState<'unknown' | 'granted' | 'denied'>('unknown');
  // Plan id whose access has been resolved by the server (or by the cached
  // fallback after a network failure). The workspace stays on the loading
  // screen until then, so it never renders with stale or default rights.
  const [accessCheckedPlanId, setAccessCheckedPlanId] = useState<string | null>(null);
  const [planUnlockBadge, setPlanUnlockBadge] = useState<RunnerPlanUnlockBadge | null>(null);
  const [runnerAccessError, setRunnerAccessError] = useState(false);
  /** Locked plan whose sample was shown in this visit: unlocking it keeps those products. */
  const [sampledPlanId, setSampledPlanId] = useState<string | null>(null);
  const [previewPaywallVisible, setPreviewPaywallVisible] = useState(false);
  const [previewPaywallPlacement, setPreviewPaywallPlacement] = useState<PremiumPaywallPlacement>('feature_gate');
  const latestDraftRef = useRef<PlanFormValues | null>(initialWarmStartDraft?.values ?? null);
  const lastSavedSnapshotRef = useRef<string | null>(initialWarmStartDraft?.lastSavedSnapshot ?? null);
  const elevationProfileRef = useRef<ElevationPoint[]>(initialWarmStartDraft?.elevationProfile ?? []);
  const hasAutoOpenedHelpRef = useRef(false);
  const isSavingRef = useRef(false);
  const activeSavePromiseRef = useRef<Promise<boolean> | null>(null);
  const loadedPlanIdRef = useRef<string | null>(hasInitialWarmStart ? (id ?? null) : null);
  const activeRouteIdRef = useRef<string | null>(id ?? null);
  const loadRequestIdRef = useRef(0);
  // Save time of the device copy on screen while the network is unreachable.
  const [offlineSavedAt, setOfflineSavedAt] = useState<string | null>(null);
  const [offlineNoticeDismissedAt, setOfflineNoticeDismissedAt] = useState<string | null>(null);
  // Account and race of the loaded plan, used to keep its device copy in step after a save.
  const offlinePlanContextRef = useRef<{ planId: string; userId: string; raceId: string | null } | null>(null);
  const router = useRouter();
  const [summitCelebrationVisible, setSummitCelebrationVisible] = useState(() => created === '1' && showHelp !== '1');
  const handleSummitCelebrationDone = useCallback(() => {
    setSummitCelebrationVisible(false);
    router.setParams({ created: undefined });
  }, [router]);
  const {
    currentTutorialTargetKey,
    handleTutorialClose,
    handleTutorialNext,
    handleTutorialPrevious,
    handleTutorialScrollEvent,
    handleTutorialScrollSettled,
    openTutorial,
    registerTutorialTarget,
    registerTutorialTargetRef,
    rootRef,
    scrollRef,
    setTutorialContentHeight,
    setTutorialViewport,
    tutorialStepIndex,
    tutorialTargetRect,
    tutorialViewport,
    tutorialVisible,
  } = usePlanEditTutorial({ steps: tutorialSteps });

  useEffect(() => {
    setActiveTab(normalizePlanWorkspaceTab(tab));
  }, [tab]);

  useEffect(() => {
    let cancelled = false;
    setLinkedRaceId(null);
    setLinkedRaceEventName(null);
    setRacebookAvailable(false);
    setSourceRevisionAtLastReview(null);
    setCurrentSourceRevision(null);
    if (!id) return () => { cancelled = true; };

    void (async () => {
      const { data: plan } = await supabase
        .from('race_plans')
        .select('race_id,source_revision_at_last_review')
        .eq('id', id)
        .maybeSingle();
      if (cancelled || !plan?.race_id) return;

      setLinkedRaceId(plan.race_id);
      setSourceRevisionAtLastReview(plan.source_revision_at_last_review ?? null);
      const { data: race } = await supabase
        .from('races')
        .select('id,plan_source_updated_at')
        .eq('id', plan.race_id)
        .maybeSingle();
      if (!cancelled) {
        setRacebookAvailable(Boolean(race?.id));
        setCurrentSourceRevision(race?.plan_source_updated_at ?? null);
      }
    })();

    return () => { cancelled = true; };
  }, [id]);

  useEffect(() => {
    if (!tutorialVisible || !currentTutorialTargetKey) return;
    setActiveTab(currentTutorialTargetKey === 'basics' ? 'settings' : 'plan');
    scrollRef.current?.scrollTo({ y: 0, animated: false });
    scrollY.setValue(0);
  }, [currentTutorialTargetKey, scrollRef, scrollY, tutorialVisible]);

  useEffect(() => {
    elevationProfileRef.current = elevationProfile;
    const currentDraft = latestDraftRef.current;
    if (!currentDraft) return;

    const nextSnapshot = serializePlanValues(currentDraft, elevationProfile);
    setDraftSnapshot(nextSnapshot);

    if (!id) return;
    if (nextSnapshot === lastSavedSnapshotRef.current) {
      clearPlanEditDraft(id);
      return;
    }

    setPlanEditDraft(id, {
      elevationProfile,
      lastSavedSnapshot: lastSavedSnapshotRef.current,
      planName: currentDraft.name || planName,
      values: currentDraft,
    });
  }, [elevationProfile, id, planName]);

  useEffect(() => {
    let cancelled = false;
    setOfficialElevationLossM(null);
    setOfficialStartTime(null);
    setOfficialFinishCutoffTime(null);
    setOfficialRaceDate(null);
    setOfficialRaceLocation(null);
    setLinkedRaceId(null);

    if (!id) return () => { cancelled = true; };

    void supabase
      .from('race_plans')
        .select('race_id, races(elevation_loss_m, organizer_details, race_date, location_text, race_events(name,location,race_date))')
      .eq('id', id)
      .maybeSingle()
      .then(async (result: { data: unknown }) => {
        if (cancelled) return;
        const row = result.data as { race_id?: string | null; races?: { elevation_loss_m?: number | null; organizer_details?: unknown; race_date?: string | null; location_text?: string | null; race_events?: { name?: string | null; location?: string | null; race_date?: string | null } | { name?: string | null; location?: string | null; race_date?: string | null }[] | null } | null } | null;
        setLinkedRaceId(row?.race_id ?? null);
        const eventRelation = row?.races?.race_events;
        const eventName = Array.isArray(eventRelation) ? eventRelation[0]?.name : eventRelation?.name;
        const eventLocation = Array.isArray(eventRelation) ? eventRelation[0]?.location : eventRelation?.location;
        const eventRaceDate = Array.isArray(eventRelation) ? eventRelation[0]?.race_date : eventRelation?.race_date;
        setLinkedRaceEventName(typeof eventName === 'string' ? eventName : null);
        setOfficialRaceLocation(eventLocation ?? row?.races?.location_text ?? null);
        setOfficialRaceDate(row?.races?.race_date ?? eventRaceDate ?? null);
        const officialValue = row?.races?.elevation_loss_m;
        setOfficialElevationLossM(
          typeof officialValue === 'number' && Number.isFinite(officialValue) && officialValue >= 0
            ? officialValue
            : null,
        );
        let startTime = readOrganizerStartTime(row?.races?.organizer_details);
        setOfficialFinishCutoffTime(readOrganizerFinishCutoffTime(row?.races?.organizer_details));
        if (!startTime && row?.race_id) {
          const { data: wave } = await supabase.from('race_start_waves')
            .select('start_time').eq('race_id', row.race_id)
            .order('order_index', { ascending: true }).limit(1).maybeSingle();
          startTime = normalizePlanClock(wave?.start_time);
        }
        if (!cancelled) setOfficialStartTime(startTime);
      })
      .catch((caught: unknown) => {
        if (!cancelled) console.warn('Unable to load linked race header context.', caught);
      });

    return () => { cancelled = true; };
  }, [id]);

  useEffect(() => {
    const shouldAutoOpenHelp =
      showHelp === '1' || (id ? getPendingPlanEditHelp() === id : false);

    if (
      !shouldAutoOpenHelp ||
      !initialValues ||
      tutorialViewport.height <= 0 ||
      hasAutoOpenedHelpRef.current
    ) {
      return;
    }

    hasAutoOpenedHelpRef.current = true;
    const timeoutId = setTimeout(() => {
      if (id) {
        clearPendingPlanEditHelp(id);
      }
      openTutorial();
    }, 550);

    return () => {
      clearTimeout(timeoutId);
    };
  }, [id, initialValues, openTutorial, showHelp, tutorialViewport.height]);

  useEffect(() => {
    if (!id) return;
    clearPendingOnboardingTransition();
  }, [id]);

  useEffect(() => {
    if (!id) return;

    const cachedDraft = routeWorkspaceWarmStart?.draft ?? getUnsavedPlanEditDraft(id);
    const cachedProductData = routeWorkspaceWarmStart?.products ?? getPlanEditProductsBootstrap(id);
    const isNewPlan = activeRouteIdRef.current !== id;

    activeRouteIdRef.current = id;
    loadRequestIdRef.current += 1;
    latestDraftRef.current = null;
    lastSavedSnapshotRef.current = null;
    elevationProfileRef.current = [];
    isSavingRef.current = false;
    activeSavePromiseRef.current = null;
    setError(null);
    setSaving(false);
    setSaveStatus('idle');
    setRunnerAccessMode('real');
    if (isNewPlan) {
      setPlanAccessState('unknown');
      setAccessCheckedPlanId(null);
      setPlanUnlockBadge(null);
      setRunnerAccessError(false);
    }
    setActivePlanEditSession(id);

    if (cachedDraft && cachedProductData) {
      loadedPlanIdRef.current = id;
      latestDraftRef.current = cachedDraft.values;
      lastSavedSnapshotRef.current = cachedDraft.lastSavedSnapshot;
      elevationProfileRef.current = cachedDraft.elevationProfile;
      setLoadedPlanId(id);
      setInitialValues(cachedDraft.values);
      setLiveValues(cachedDraft.values);
      setPlanName(cachedDraft.planName);
      setLoadingPlanName(cachedDraft.planName);
      setLoadingPlanNameId(id);
      setLoadingProgress(1);
      setLoading(false);
      setDraftSnapshot(serializePlanValues(cachedDraft.values, cachedDraft.elevationProfile));
      setPlanProductData(cachedProductData);
      setElevationProfile(cachedDraft.elevationProfile);
      clearPlanEditProductsBootstrap(id);
      return;
    }

    loadedPlanIdRef.current = null;
    setLoadedPlanId(null);
    setInitialValues(null);
    setLiveValues(null);
    setPlanName('');
    setLoadingPlanName(null);
    setLoadingPlanNameId(id);
    setLoadingProgress(0.08);
    setLoading(true);
    setDraftSnapshot(null);
    setPlanProductData(null);
    setElevationProfile([]);
  }, [id, routeWorkspaceWarmStart]);

  const refreshRunnerAccess = useCallback(async () => {
    if (!id) return;
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    // Offline with an expired token: the persisted account still reads its cached rights.
    const uid = data.session?.user.id ?? readStoredAuthSession()?.user?.id;
    if (!uid) { setRunnerAccessError(true); return; }
    const cached = await readCachedRunnerPlanCapabilities(uid, id);
    if (activeRouteIdRef.current !== id) return;
    try {
      if (!token) throw new Error('authentication_unavailable_offline');
      const response = await fetchWithTimeout(`${WEB_API_BASE_URL}/api/plans/${encodeURIComponent(id)}/access`, { headers: { Authorization: `Bearer ${token}` } }, PLAN_ACCESS_TIMEOUT_MS);
      const payload = await response.json().catch(() => null) as { access?: RunnerPlanCapabilities } | null;
      if (activeRouteIdRef.current !== id) return;
      const resolution = resolveRunnerPlanAccess(response.ok ? payload?.access ?? null : null, cached);
      if (!resolution.capabilities) {
        setRunnerAccessError(true);
        return;
      }
      setRunnerAccessError(false);
      setPlanCanEdit(resolution.capabilities.canEdit); setPlanCanViewDetails(resolution.capabilities.canViewDetails);
      setPlanAccessState(resolution.capabilities.canEdit || resolution.capabilities.canViewDetails ? 'granted' : 'denied');
      setRunnerAccessMode(resolution.capabilities.mode ?? 'real');
      setPlanUnlockBadge(resolveRunnerPlanUnlockBadge(resolution.capabilities));
      setAccessCheckedPlanId(id);
      if (resolution.status === 'verified') void cacheRunnerPlanCapabilities(uid, id, resolution.capabilities);
    } catch {
      if (activeRouteIdRef.current !== id) return;
      const resolution = resolveRunnerPlanAccess(null, cached);
      if (!resolution.capabilities) setRunnerAccessError(true);
      else {
        setRunnerAccessError(false);
        setPlanCanEdit(resolution.capabilities.canEdit);
        setPlanCanViewDetails(resolution.capabilities.canViewDetails);
        setPlanAccessState(resolution.capabilities.canEdit || resolution.capabilities.canViewDetails ? 'granted' : 'denied');
        setRunnerAccessMode(resolution.capabilities.mode ?? 'real');
        setPlanUnlockBadge(resolveRunnerPlanUnlockBadge(resolution.capabilities));
        setAccessCheckedPlanId(id);
      }
    }
  }, [id]);
  useFocusEffect(useCallback(() => { void refreshRunnerAccess(); }, [refreshRunnerAccess]));

  const loadPlan = useCallback(async () => {
    if (!id) return;
    const loadRequestId = ++loadRequestIdRef.current;
    activeRouteIdRef.current = id;
    const isStaleLoad = () => loadRequestIdRef.current !== loadRequestId || activeRouteIdRef.current !== id;

    setLoading(true);
    setError(null);
    setLoadingProgress(0.12);
    setLoadingPlanName(null);
    setLoadingPlanNameId(id);

    setLoadingProgress(0.26);

    const cachedDraft = getUnsavedPlanEditDraft(id);
    const sessionData = await supabase.auth.getSession();
    if (isStaleLoad()) return;

    const uid = sessionData.data?.session?.user?.id ?? null;
    const accessToken = sessionData.data?.session?.access_token ?? null;
    // Offline with an expired token, getSession() reports no session: the persisted
    // account still reads its cached rights and the plan's device copy.
    const offlineUserId = uid ?? readStoredAuthSession()?.user?.id ?? null;
    let nextPlanCanEdit = false;
    let planAccessResolved = false;
    if (offlineUserId && id) {
      const accessUserId = offlineUserId;
      const cachedAccess = await readCachedRunnerPlanCapabilities(accessUserId, id);
      try {
        if (!accessToken) throw new Error('authentication_unavailable_offline');
        const accessResponse = await fetchWithTimeout(`${WEB_API_BASE_URL}/api/plans/${encodeURIComponent(id)}/access`, {
          headers: { Authorization: `Bearer ${accessToken}` },
        }, PLAN_ACCESS_TIMEOUT_MS);
        const accessPayload = (await accessResponse.json().catch(() => null)) as { access?: RunnerPlanCapabilities } | null;
        const resolution = resolveRunnerPlanAccess(accessResponse.ok ? accessPayload?.access ?? null : null, cachedAccess);
        if (resolution.capabilities) {
          nextPlanCanEdit = resolution.capabilities.canEdit;
          planAccessResolved = true;
          setPlanCanViewDetails(resolution.capabilities.canViewDetails);
          setRunnerAccessMode(resolution.capabilities.mode ?? 'real');
          setPlanUnlockBadge(resolveRunnerPlanUnlockBadge(resolution.capabilities));
          setRunnerAccessError(false);
          setPlanAccessState(resolution.capabilities.canEdit || resolution.capabilities.canViewDetails ? 'granted' : 'denied');
          if (resolution.status === 'verified') void cacheRunnerPlanCapabilities(accessUserId, id, resolution.capabilities);
        } else setRunnerAccessError(true);
      } catch (accessError) {
        console.warn('Unable to load plan access.', accessError);
        const resolution = resolveRunnerPlanAccess(null, cachedAccess);
        if (resolution.capabilities) {
          nextPlanCanEdit = resolution.capabilities.canEdit;
          planAccessResolved = true;
          setPlanCanViewDetails(resolution.capabilities.canViewDetails);
          setRunnerAccessMode(resolution.capabilities.mode ?? 'real');
          setPlanUnlockBadge(resolveRunnerPlanUnlockBadge(resolution.capabilities));
          setRunnerAccessError(false);
          setPlanAccessState(resolution.capabilities.canEdit || resolution.capabilities.canViewDetails ? 'granted' : 'denied');
        } else setRunnerAccessError(true);
      }
    }
    if (isStaleLoad()) return;
    setPlanCanEdit(nextPlanCanEdit);
    if (planAccessResolved) setAccessCheckedPlanId(id);
    // A locked plan needs them too: it shows a first distribution of the favorites.
    const productDataPromise = loadPlanProductsBootstrap(uid);
    let offlineCopy: OfflineCacheEntry<OfflinePlanCopy> | null = null;
    let onlinePlan: { plan: RacePlanRow; elevationProfile: ElevationPoint[]; values: PlanFormValues } | null = null;
    setOfflineSavedAt(null);

    if (cachedDraft) {
      setLoadingProgress(0.48);
      setLoadingPlanName(cachedDraft.planName);
      setLoadingPlanNameId(id);
      setPlanName(cachedDraft.planName);
      setInitialValues(cachedDraft.values);
      setLiveValues(cachedDraft.values);
      setElevationProfile(cachedDraft.elevationProfile);
      latestDraftRef.current = cachedDraft.values;
      lastSavedSnapshotRef.current = cachedDraft.lastSavedSnapshot;
      setDraftSnapshot(serializePlanValues(cachedDraft.values, cachedDraft.elevationProfile));
    } else {
      setLoadingProgress(0.38);
      const planResult = await supabase
        .from('race_plans')
        .select('id, name, planner_values, elevation_profile, race_id')
        .eq('id', id)
        .single();
      if (isStaleLoad()) return;

      if (planResult.error && offlineUserId && isPostgrestNetworkFailure(planResult)) {
        // No network: open the device copy of the plan, if this account saved one.
        const stored = await readOfflineCache<OfflinePlanCopy>('plan', buildUserScopedOfflineKey(offlineUserId, id));
        if (isStaleLoad()) return;
        offlineCopy = stored?.data?.plan?.id === id ? stored : null;
      }

      if (planResult.error && !offlineCopy) {
        setError(planResult.error.message);
        setInitialValues(null);
        setLiveValues(null);
        setElevationProfile([]);
        setPlanProductData(null);
        loadedPlanIdRef.current = null;
        setLoadedPlanId(null);
        setLoadingProgress(1);
        setLoading(false);
        setSaveStatus('error');
        return;
      }

      const loadedPlan = offlineCopy ? offlineCopy.data.plan : (planResult.data as RacePlanRow | null);
      if (loadedPlan) {
        const plan = loadedPlan;
        setLoadingPlanName(plan.name);
        setLoadingPlanNameId(id);
        setLoadingProgress(0.56);
        const nextValues = planRowToFormValues(plan);
        const storedPlanElevationProfile = Array.isArray(plan.elevation_profile) ? plan.elevation_profile : [];
        const fetchedRaceElevationProfile = offlineCopy
          ? offlineCopy.data.elevationProfile
          : plan.race_id ? await fetchRaceElevationProfile(plan.race_id) : [];
        const nextElevationProfile = pickBestElevationProfile(
          [storedPlanElevationProfile, fetchedRaceElevationProfile],
          nextValues.raceDistanceKm,
        );
        if (isStaleLoad()) return;
        if (offlineUserId) offlinePlanContextRef.current = { planId: id, userId: offlineUserId, raceId: plan.race_id ?? null };
        if (!offlineCopy) onlinePlan = { plan, elevationProfile: nextElevationProfile, values: nextValues };

        setLoadingProgress(0.72);

        setPlanName(plan.name);
        setInitialValues(nextValues);
        setLiveValues(nextValues);
        setElevationProfile(nextElevationProfile);
        latestDraftRef.current = nextValues;
        lastSavedSnapshotRef.current = serializePlanValues(nextValues, storedPlanElevationProfile);
        setDraftSnapshot(serializePlanValues(nextValues, nextElevationProfile));
      }
    }

    setLoadingProgress(0.86);
    let nextProductData = await productDataPromise;
    if (isStaleLoad()) return;

    if (offlineCopy) {
      // The catalog is unreachable too: use the products saved with the plan.
      if (nextProductData.allProducts.length === 0) {
        nextProductData = { ...nextProductData, allProducts: offlineCopy.data.products ?? [] };
      }
      setOfflineSavedAt(offlineCopy.savedAt);
    } else if (onlinePlan && offlineUserId) {
      void writeOfflineCache<OfflinePlanCopy>('plan', buildUserScopedOfflineKey(offlineUserId, id), {
        plan: onlinePlan.plan,
        elevationProfile: onlinePlan.elevationProfile,
        products: pickPlanProducts(nextProductData.allProducts, onlinePlan.values),
      });
    }

    setPlanProductData(nextProductData);
    loadedPlanIdRef.current = id;
    setLoadedPlanId(id);
    setLoadingProgress(1);

    setLoading(false);
    const currentDraft = latestDraftRef.current;
    setSaveStatus(
      currentDraft &&
        serializePlanValues(currentDraft, elevationProfileRef.current) === lastSavedSnapshotRef.current
        ? 'saved'
        : 'idle',
    );
  }, [id]);

  const persistPlan = useCallback(
    (values: PlanFormValues, silent = false) => {
      if (!id) return Promise.resolve(false);
      if (activeSavePromiseRef.current) return activeSavePromiseRef.current;

      isSavingRef.current = true;
      setSaveStatus('saving');
      if (!silent) setSaving(true);
      const savedSnapshot = serializePlanValues(values, elevationProfileRef.current);
      const normalizedValues = normalizePlanValuesForPersistence(values);
      const plannerValues = buildPersistedPlannerValues(normalizedValues);

      const savePromise = (async () => {
        const { data: updatedPlan, error: err } = await supabase
          .from('race_plans')
          .update({
            name: normalizedValues.name,
            planner_values: plannerValues,
            elevation_profile: elevationProfileRef.current,
            updated_at: new Date().toISOString(),
          })
          .eq('id', id)
          .select('id')
          .maybeSingle();

        if (!err && updatedPlan?.id === id) {
          lastSavedSnapshotRef.current = savedSnapshot;
          setOfflineSavedAt(null);
          const offlineContext = offlinePlanContextRef.current;
          if (offlineContext?.planId === id) {
            // Keep the device copy in step with what was just saved.
            void writeOfflineCache<OfflinePlanCopy>('plan', buildUserScopedOfflineKey(offlineContext.userId, id), {
              plan: {
                id,
                name: normalizedValues.name,
                race_id: offlineContext.raceId,
                planner_values: plannerValues as RacePlanRow['planner_values'],
                elevation_profile: elevationProfileRef.current,
              },
              elevationProfile: elevationProfileRef.current,
              products: pickPlanProducts(planProductData?.allProducts ?? [], normalizedValues),
            });
          }

          const latestDraft = latestDraftRef.current;
          const latestSnapshot = latestDraft
            ? serializePlanValues(latestDraft, elevationProfileRef.current)
            : null;

          if (latestSnapshot === savedSnapshot) {
            setPlanName(normalizedValues.name);
            clearPlanEditDraft(id);
          } else if (latestDraft) {
            setPlanEditDraft(id, {
              elevationProfile: elevationProfileRef.current,
              lastSavedSnapshot: savedSnapshot,
              planName: latestDraft.name || normalizedValues.name,
              values: latestDraft,
            });
          }

          try {
            const sessionData = await supabase.auth.getSession();
            if (isAnonymousSession(sessionData.data?.session)) {
              await syncUnfinishedPlanReminder({
                planId: id,
                plannerValues,
                title: t.reminders.unfinishedPlanTitle,
                body: t.reminders.unfinishedPlanBody.replace('{name}', normalizedValues.name),
                href: `/(app)/plan/${id}/edit`,
                requestIfNeeded: !silent,
              });
            } else {
              await clearUnfinishedPlanReminder(id);
            }
          } catch {
            // The durable plan save succeeded; reminder scheduling is best effort.
          }

          try {
            const storedDeparture = await AsyncStorage.getItem(getPlanSummaryDepartureTimeStorageKey(id));
            const shareDeparture = applyStoredDepartureTime(storedDeparture);
            if (shareDeparture && planProductData) {
              const summary = buildPlanSummary(
                buildStoredRacePlanFromValues({ id, values: normalizedValues, elevationProfile: elevationProfileRef.current }),
                buildSummaryProductMap(planProductData.allProducts),
              );
              await synchronizePlanShareIfFollowed({ summary, departureTime: shareDeparture, locale });
            }
          } catch {
            // The durable plan save succeeded; follower synchronization is best effort.
          }

          const currentSnapshot = latestDraftRef.current
            ? serializePlanValues(latestDraftRef.current, elevationProfileRef.current)
            : savedSnapshot;
          setSaveStatus(currentSnapshot === savedSnapshot ? 'saved' : 'idle');
          return true;
        }

        setSaveStatus('error');
        return false;
      })().catch(() => {
        setSaveStatus('error');
        return false;
      }).finally(() => {
        isSavingRef.current = false;
        if (!silent) setSaving(false);
        activeSavePromiseRef.current = null;
      });

      activeSavePromiseRef.current = savePromise;
      return savePromise;
    },
    [id, locale, planProductData, t.reminders.unfinishedPlanBody, t.reminders.unfinishedPlanTitle],
  );

  // First distribution of the favorites over a plan without products. A locked plan only shows it
  // (nothing is written); once unlocked, it becomes the plan's own products and is saved.
  const firstDistribution = useMemo<PlanFormValues | null>(() => {
    if (!initialValues || !planProductData || planProductData.favoriteProductIds.size === 0) return null;
    if (planCanEdit && distribute !== '1' && sampledPlanId !== id) return null;
    const values = buildInitialPlanValues(initialValues);
    if (hasDistributedSupplies(values)) return null;
    const result = distributeFavoriteProducts({
      values,
      elevationProfile,
      products: planProductData.allProducts,
      favoriteProductIds: planProductData.favoriteProductIds,
    });
    return result ? { ...values, startSupplies: result.startSupplies, aidStations: result.aidStations } : null;
  }, [distribute, elevationProfile, id, initialValues, planCanEdit, planProductData, sampledPlanId]);
  const planRightsReady = Boolean(id) && !loading && loadedPlanId === id && accessCheckedPlanId === id;
  useEffect(() => {
    if (!id || !planRightsReady) return;
    if (!planCanEdit) {
      if (firstDistribution) setSampledPlanId(id);
      return;
    }
    if (firstDistribution) {
      latestDraftRef.current = firstDistribution;
      setInitialValues(firstDistribution);
      setLiveValues(firstDistribution);
      // The autosave picks it up like any other edit.
      setDraftSnapshot(serializePlanValues(firstDistribution, elevationProfileRef.current));
    }
    // Once only: products removed later by the runner never come back on their own.
    setSampledPlanId(null);
    if (distribute) router.setParams({ distribute: undefined });
  }, [distribute, firstDistribution, id, planCanEdit, planRightsReady, router]);

  // Back from the product choice: a locked plan spreads the new favorites.
  const lockedPlanVisitedRef = useRef(false);
  useFocusEffect(useCallback(() => {
    if (!planRightsReady || planCanEdit) return undefined;
    if (!lockedPlanVisitedRef.current) {
      lockedPlanVisitedRef.current = true;
      return undefined;
    }
    let active = true;
    void (async () => {
      const { data } = await supabase.auth.getSession();
      const products = await loadPlanProductsBootstrap(data.session?.user.id);
      if (active && products.allProducts.length > 0) setPlanProductData(products);
    })().catch(() => undefined);
    return () => { active = false; };
  }, [planCanEdit, planRightsReady]));

  const saveLatestDraft = useCallback(
    async (silent = false) => {
      // Read-only previews can navigate the workspace but never persist a draft.
      if (!planCanEdit) return true;
      for (let attempt = 0; attempt < 3; attempt += 1) {
        const draft = latestDraftRef.current;
        const snapshot = draft ? serializePlanValues(draft, elevationProfileRef.current) : null;

        if (!draft || snapshot === lastSavedSnapshotRef.current) {
          return true;
        }

        const saved = await persistPlan(draft, silent && attempt === 0);
        if (!saved) {
          return false;
        }
      }

      const finalDraft = latestDraftRef.current;
      const finalSnapshot = finalDraft
        ? serializePlanValues(finalDraft, elevationProfileRef.current)
        : null;
      return finalSnapshot === lastSavedSnapshotRef.current;
    },
    [persistPlan, planCanEdit],
  );

  useEffect(() => {
    if (!id || loadedPlanIdRef.current === id) return;

    void loadPlan();
  }, [id, loadPlan]);

  useEffect(() => {
    if (!loading || error) return undefined;

    const timeoutId = setTimeout(() => {
      loadRequestIdRef.current += 1;
      setLoading(false);
      setError(t.planLoading.timeoutMessage);
      setSaveStatus('error');
    }, PLAN_LOAD_TIMEOUT_MS);

    return () => clearTimeout(timeoutId);
  }, [error, loading, t.planLoading.timeoutMessage]);

  useEffect(() => {
    if (!id || loading || loadedPlanId !== id || !draftSnapshot) return;
    if (draftSnapshot === lastSavedSnapshotRef.current) return;

    const autosaveTimer = setTimeout(() => {
      void saveLatestDraft(true);
    }, PLAN_AUTOSAVE_DELAY_MS);

    return () => clearTimeout(autosaveTimer);
  }, [draftSnapshot, id, loadedPlanId, loading, saveLatestDraft]);

  useEffect(() => {
    if (!id) return undefined;

    const appStateSubscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'inactive' || nextState === 'background') {
        void saveLatestDraft(true);
      }
    });

    return () => {
      appStateSubscription.remove();
    };
  }, [id, saveLatestDraft]);

  const leaveToPlans = useCallback(() => {
    clearActivePlanEditSession(id);
    if (id) {
      clearPlanEditDraft(id);
    }
    router.replace('/(app)/plans');
  }, [id, router]);

  const hasUnsavedChanges = useCallback(() => {
    const draft = latestDraftRef.current;
    const currentSnapshot = draft
      ? serializePlanValues(draft, elevationProfileRef.current)
      : null;

    return (
      Boolean(draft) &&
      currentSnapshot !== null &&
      currentSnapshot !== lastSavedSnapshotRef.current
    );
  }, []);

  const saveAndLeaveToPlans = useCallback(async () => {
    const draft = latestDraftRef.current;

    if (!draft) {
      leaveToPlans();
      return;
    }

    const saved = await saveLatestDraft(false);

    if (saved) {
      if (planCanEdit) {
        await noteReviewPlanSaved();
        captureAnalyticsEvent('plan saved', {
          aid_station_count: getIntermediateAidStationCount(draft.aidStations),
          segment_count: draft.sectionSegments?.length ?? 0,
        });
      }
      clearActivePlanEditSession(id);
      router.replace('/(app)/plans');
      return;
    }

    Alert.alert(t.common.error, t.profile.saveFailed);
  }, [id, leaveToPlans, planCanEdit, router, saveLatestDraft, t.common.error, t.profile.saveFailed]);

  const promptUnsavedChanges = useCallback(() => {
    Alert.alert(t.plans.editUnsavedTitle, t.plans.editUnsavedMessage, [
      { text: t.common.cancel, style: 'cancel' },
      {
        text: t.plans.editUnsavedDiscard,
        style: 'destructive',
        onPress: leaveToPlans,
      },
      {
        text: t.plans.editUnsavedSaveAndLeave,
        onPress: () => {
          void saveAndLeaveToPlans();
        },
      },
    ]);
  }, [
    leaveToPlans,
    saveAndLeaveToPlans,
    t.common.cancel,
    t.plans.editUnsavedDiscard,
    t.plans.editUnsavedMessage,
    t.plans.editUnsavedSaveAndLeave,
    t.plans.editUnsavedTitle,
  ]);

  const handleBackToPlans = useCallback(() => {
    if (!hasUnsavedChanges()) {
      leaveToPlans();
      return;
    }

    void (async () => {
      const saved = await saveLatestDraft(true);
      if (saved || !hasUnsavedChanges()) {
        leaveToPlans();
        return;
      }

      promptUnsavedChanges();
    })();
  }, [hasUnsavedChanges, leaveToPlans, promptUnsavedChanges, saveLatestDraft]);

  async function handleSave(values: PlanFormValues) {
    const normalizedValues = normalizePlanValuesForPersistence(values);
    latestDraftRef.current = normalizedValues;
    setDraftSnapshot(serializePlanValues(normalizedValues, elevationProfileRef.current));
    await saveAndLeaveToPlans();
  }

  const handleMissingFavoriteProducts = useCallback(() => {
    Alert.alert(
      'Favoris nutrition requis',
      "Choisis au moins un produit favori dans l'onglet Nutrition pour utiliser le remplissage automatique.",
      [
        { text: t.common.cancel, style: 'cancel' },
        {
          text: 'Ajouter des favoris',
          onPress: () => router.push('/(app)/nutrition?from=plan'),
        },
      ],
    );
  }, [router, t.common.cancel]);

  const summaryProductMap = useMemo(
    () => buildSummaryProductMap((planProductData?.allProducts ?? []) as PlanProduct[]),
    [planProductData],
  );
  const workspaceSummary = useMemo(() => {
    if (!id || !liveValues) return null;
    return buildPlanSummary(
      buildStoredRacePlanFromValues({ id, values: liveValues, elevationProfile }),
      summaryProductMap,
    );
  }, [elevationProfile, id, liveValues, summaryProductMap]);
  const elevationLoss = useMemo(
    () => resolvePlanElevationLoss(officialElevationLossM, elevationProfile),
    [elevationProfile, officialElevationLossM],
  );
  const officialRevisionPending = Boolean(linkedRaceId) && isPlanSourceRevisionPending(
    currentSourceRevision,
    sourceRevisionAtLastReview,
  );
  const averagePace = workspaceSummary
    ? formatAveragePace(workspaceSummary.totalDurationMin, workspaceSummary.distanceKm)
    : '—';
  const maximumRaceMinutes = resolveMaximumRaceMinutes(officialStartTime, officialFinishCutoffTime);
  const maximumRaceLabel = maximumRaceMinutes === null ? null : formatDuration(maximumRaceMinutes);
  const planBeyondCutoff = Boolean(workspaceSummary && maximumRaceMinutes !== null && workspaceSummary.totalDurationMin > maximumRaceMinutes);
  const workspaceSwitchHeight = linkedRaceId ? RACE_WORKSPACE_SWITCH_HEIGHT : 0;
  const headerTopInset = insets.top + planHeaderBodyHeight + workspaceSwitchHeight + 16;

  const acknowledgeOfficialRevision = useCallback(async () => {
    if (!id || !linkedRaceId) return;
    const saved = await saveLatestDraft(false);
    if (!saved) {
      Alert.alert(t.common.error, t.profile.saveFailed);
      return;
    }
    const { data: acknowledgedRevision, error: reviewError } = await supabase
      .rpc('acknowledge_race_plan_source_revision', { p_plan_id: id });
    const revisionToAcknowledge = typeof acknowledgedRevision === 'string'
      ? acknowledgedRevision
      : null;
    if (reviewError || !revisionToAcknowledge) {
      Alert.alert(t.common.error, t.profile.saveFailed);
      return;
    }
    setCurrentSourceRevision(revisionToAcknowledge);
    setSourceRevisionAtLastReview(revisionToAcknowledge);
    captureAnalyticsEvent('official plan revision acknowledged', { race_id: linkedRaceId });
  }, [id, linkedRaceId, saveLatestDraft, t.common.error, t.profile.saveFailed]);

  // In the scroll flow at the top of every plan view, so it scrolls away
  // instead of staying pinned over the content.
  const officialRevisionNotice = officialRevisionPending ? (
    <PlanRevisionNotice
      actionLabel={locale === 'fr' ? 'J’ai vérifié mon plan' : 'I reviewed my plan'}
      message={locale === 'fr'
        ? 'Les informations officielles ont changé. Vérifie ton plan : aucun choix personnel ne sera modifié automatiquement.'
        : 'Official race information changed. Review your plan: no personal choice will be changed automatically.'}
      onAction={() => { void acknowledgeOfficialRevision(); }}
    />
  ) : null;

  const openLinkedRacebook = useCallback(async () => {
    if (!linkedRaceId) return;
    if (!racebookAvailable) {
      Alert.alert(t.common.error, t.planWorkspace.racebookUnavailable);
      return;
    }
    const saved = await saveLatestDraft(true);
    if (!saved) {
      Alert.alert(t.common.error, t.profile.saveFailed);
      return;
    }
    const params = new URLSearchParams();
    const latestDraft = latestDraftRef.current;
    if (id && latestDraft && planProductData) {
      const planWarmStartToken = stagePlanWorkspaceWarmStart(id, {
        draft: {
          elevationProfile: elevationProfileRef.current,
          lastSavedSnapshot: lastSavedSnapshotRef.current,
          planName: latestDraft.name || planName,
          values: latestDraft,
        },
        products: planProductData,
      });
      params.set('planWarmStartToken', planWarmStartToken);
    }
    captureAnalyticsEvent('race workspace switched', { direction: 'plan_to_racebook' });
    if (racebookTab) params.set('tab', racebookTab);
    if (racebookCourseTab) params.set('courseTab', racebookCourseTab);
    if (targetAidStationId) params.set('targetAidStationId', targetAidStationId);
    if (id) params.set('planId', id);
    params.set('returnTo', 'plans');
    const query = params.toString();
    router.replace(`/(app)/race/${linkedRaceId}/racebook${query ? `?${query}` : ''}`);
  }, [id, linkedRaceId, planName, planProductData, racebookAvailable, racebookCourseTab, racebookTab, router, saveLatestDraft, t.common.error, t.planWorkspace.racebookUnavailable, t.profile.saveFailed, targetAidStationId]);

  const handleWorkspaceScroll = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    scrollY.setValue(event.nativeEvent.contentOffset.y);
  }, [scrollY]);

  // Nutrition is a pushed screen with its own back action; save the draft first
  // so favourites added there can be used by the plan on return.
  const handleOpenNutrition = useCallback(async () => {
    await saveLatestDraft(true);
    // `from=plan`: Nutrition hides the root tab bar, whose items would all be
    // unselected there; its back action returns to this plan.
    router.push('/(app)/nutrition?from=plan');
  }, [router, saveLatestDraft]);

  const handleTabSelect = useCallback(async (nextTab: PlanWorkspaceTab) => {
    if (nextTab === activeTab) return;
    if (nextTab === 'recap') {
      const saved = await saveLatestDraft(true);
      if (!saved) {
        Alert.alert(t.common.error, t.profile.saveFailed);
        return;
      }
      captureAnalyticsEvent('plan recap viewed', {
        aid_station_count: getIntermediateAidStationCount(latestDraftRef.current?.aidStations ?? []),
      });
    }
    if (activeTab === 'recap' && liveValues) {
      setInitialValues(liveValues);
    }
    setActiveTab(nextTab);
    router.setParams({ tab: nextTab });
    scrollRef.current?.scrollTo({ y: 0, animated: false });
    scrollY.setValue(0);
  }, [activeTab, liveValues, router, saveLatestDraft, scrollRef, scrollY, t.common.error, t.profile.saveFailed]);

  useFocusEffect(useCallback(() => {
    const tabsNavigation = navigation.getParent();
    tabsNavigation?.setOptions({ tabBarStyle: { display: 'none' } });
    const backSubscription = BackHandler.addEventListener('hardwareBackPress', () => {
      handleBackToPlans();
      return true;
    });
    return () => {
      backSubscription.remove();
      tabsNavigation?.setOptions({ tabBarStyle: undefined });
    };
  }, [handleBackToPlans, navigation]));

  const waitingForAccess = !runnerAccessError && accessCheckedPlanId !== id;
  if (loading || waitingForAccess || (!error && (loadedPlanId !== id || (initialValues && !planProductData)))) {
    const currentLoadingPlanName = loadingPlanNameId === id ? loadingPlanName : null;
    const visiblePlanName =
      currentLoadingPlanName ?? (loadedPlanId === id ? planName || initialValues?.name || null : null);
    return (
      <>
        <Stack.Screen options={{ headerShown: false, gestureEnabled: false }} />
        <PlanLoadingScreen
          planName={visiblePlanName}
          progress={loadingProgress}
          variant="edit"
          cancelLabel={t.planLoading.cancelAction}
          onCancel={handleBackToPlans}
        />
      </>
    );
  }

  if (error || !initialValues) {
    return (
      <View style={[styles.center, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }]}>
        <Stack.Screen options={{ headerShown: false, gestureEnabled: false }} />
        {/* Cream background, no brand header: dark status-bar icons. */}
        <StatusBar style="dark" />
        <ErrorState
          title={t.planLoading.errorTitle}
          description={error ?? t.planLoading.notFoundMessage}
          retryLabel={t.common.retry}
          onRetry={() => { void loadPlan(); }}
          retryVariant="primary"
          exitLabel={t.planWorkspace.backToPlans}
          onExit={handleBackToPlans}
          style={styles.errorState}
          testID="plan-edit-error"
        />
      </View>
    );
  }

  if (planAccessState === 'unknown' || accessCheckedPlanId !== id) {
    return (
      <View style={styles.center}>
        <Stack.Screen options={{ headerShown: false, gestureEnabled: false }} />
        <StatusBar style="dark" />
        <Text style={styles.errorText}>{runnerAccessError ? t.planWorkspace.accessError : t.planWorkspace.accessChecking}</Text>
        {runnerAccessError ? <Pressable accessibilityRole="button" onPress={() => { setRunnerAccessError(false); void refreshRunnerAccess(); }} style={styles.errorBackButton}>
          <Text style={styles.errorBackButtonText}>{t.common.retry}</Text>
        </Pressable> : null}
      </View>
    );
  }


  return (
    <View
      ref={rootRef}
      collapsable={false}
      onLayout={(event) =>
        setTutorialViewport({
          width: event.nativeEvent.layout.width,
          height: event.nativeEvent.layout.height,
        })
      }
      style={styles.screen}
    >
      <Stack.Screen options={{ headerShown: false, gestureEnabled: false }} />
      {!planCanEdit && activeTab !== 'plan' && workspaceSummary && (!planCanViewDetails || activeTab !== 'recap') ? (
        <LockedPlanContent
          summary={workspaceSummary}
          tab={activeTab}
          contentTopInset={headerTopInset}
          topNotice={officialRevisionNotice}
          onScroll={handleWorkspaceScroll}
          onUnlock={(placement) => { setPreviewPaywallPlacement(placement); setPreviewPaywallVisible(true); }}
          simulation={runnerAccessMode}
        />
      ) : activeTab === 'recap' && workspaceSummary ? (
        <PlanRecapContent
          contentTopInset={headerTopInset}
          topNotice={officialRevisionNotice}
          id={id}
          onScroll={handleWorkspaceScroll}
          stickyRevealOffset={planHeaderBodyHeight - PLAN_WORKSPACE_HEADER_COMPACT_BODY_HEIGHT + 16}
          stickyTopInset={insets.top + PLAN_WORKSPACE_HEADER_COMPACT_BODY_HEIGHT + workspaceSwitchHeight}
          onShareIntentConsumed={() => router.setParams({ share: undefined })}
          shareOnMount={share === '1'}
          summary={workspaceSummary}
        />
      ) : (
        <PlanForm
          key={id}
          initialValues={firstDistribution ?? initialValues}
          elevationProfile={elevationProfile}
          onSave={handleSave}
          isPremium={planCanEdit}
          planId={id}
          previewMode={!planCanEdit}
          onPreviewLimitReached={(_, placement = 'feature_gate') => { setPreviewPaywallPlacement(placement); setPreviewPaywallVisible(true); }}
          onValuesChange={(values) => {
            if (!planCanEdit) return;
            latestDraftRef.current = values;
            setLiveValues(values);
            const nextSnapshot = serializePlanValues(values, elevationProfileRef.current);
            setDraftSnapshot(nextSnapshot);
            if (nextSnapshot !== lastSavedSnapshotRef.current) setSaveStatus('idle');
            if (id) {
              if (nextSnapshot === lastSavedSnapshotRef.current) {
                clearPlanEditDraft(id);
                return;
              }
              setPlanEditDraft(id, {
                elevationProfile: elevationProfileRef.current,
                lastSavedSnapshot: lastSavedSnapshotRef.current,
                planName: values.name || planName,
                values,
              });
            }
          }}
          loading={saving}
          productData={planProductData}
          compactBasicsByDefault
          contentTopInset={headerTopInset}
          topNotice={officialRevisionNotice}
          stickyRevealOffset={planHeaderBodyHeight - PLAN_WORKSPACE_HEADER_COMPACT_BODY_HEIGHT}
          stickyTopInset={insets.top + PLAN_WORKSPACE_HEADER_COMPACT_BODY_HEIGHT + workspaceSwitchHeight}
          onMissingFavoriteProducts={handleMissingFavoriteProducts}
          onChooseProducts={handleOpenNutrition}
          onWorkspaceScroll={handleWorkspaceScroll}
          showActions={false}
          targetAidStationId={targetAidStationId}
          isLinkedRace={Boolean(linkedRaceId)}
          catalogRaceId={linkedRaceId}
          passageSummary={workspaceSummary}
          surface={activeTab === 'settings' ? 'settings' : 'plan'}
          tutorial={{
            scrollRef,
            onContentSizeChange: setTutorialContentHeight,
            onScroll: handleTutorialScrollEvent,
            onScrollSettled: handleTutorialScrollSettled,
            onTargetMeasure: registerTutorialTarget,
            onTargetRegisterRef: registerTutorialTargetRef,
          }}
        />
      )}
      <PlanWorkspaceHeader
        startTime={officialStartTime}
        dateLabel={officialRaceDate ? new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${officialRaceDate}T12:00:00Z`)) : null}
        locationLabel={officialRaceLocation}
        maxTime={maximumRaceLabel}
        metrics={[
          { label: t.planWorkspace.distance, value: formatDistance(liveValues?.raceDistanceKm ?? 0, locale) },
          { label: t.planWorkspace.elevationGain, value: formatElevation(liveValues?.elevationGain ?? 0, locale) },
          { label: t.planWorkspace.elevationLoss, value: elevationLoss === null ? '—' : formatElevation(elevationLoss, locale) },
          { label: t.planWorkspace.estimatedTime, value: workspaceSummary ? `${formatDuration(workspaceSummary.totalDurationMin)}${planBeyondCutoff ? ` · ${t.planWorkspace.beyondCutoff}` : ''}` : '—' },
          { label: t.planWorkspace.averagePace, value: averagePace === '—' ? '—' : `${averagePace}/km` },
        ]}
        expandedBodyHeight={planHeaderBodyHeight}
        onBack={handleBackToPlans}
        onExpandedBodyHeightChange={handlePlanHeaderBodyHeightChange}
        attachedBelow={Boolean(linkedRaceId)}
        unlockBadge={planUnlockBadge}
        saveStatus={saveStatus}
        scrollY={scrollY}
        title={liveValues?.name || planName}
        subtitle={linkedRaceEventName}
        topInset={insets.top}
      />
      {linkedRaceId ? (
        <RaceWorkspaceSwitch
          active="plan"
          backgroundColor={Colors.brandPrimary}
          foregroundColor={Colors.textOnBrand}
          compactHeaderHeight={PLAN_WORKSPACE_HEADER_COMPACT_BODY_HEIGHT}
          expandedHeaderHeight={planHeaderBodyHeight}
          planExists
          onOpenPlan={() => undefined}
          onOpenRacebook={() => { void openLinkedRacebook(); }}
          racebookDisabled={!racebookAvailable}
          scrollY={scrollY}
          topInset={insets.top}
        />
      ) : null}
      <PlanWorkspaceTabBar
        activeTab={activeTab}
        onSelectTab={(nextTab) => { void handleTabSelect(nextTab); }}
        onOpenNutrition={handleOpenNutrition}
      />
      <PremiumUpsellModal
        visible={previewPaywallVisible}
        title={locale === 'fr' ? 'Débloque ton plan' : 'Unlock your plan'}
        message={locale === 'fr' ? 'Adapte ton allure section par section et construis ta nutrition ravito par ravito.' : 'Fine-tune each section and plan your nutrition at every aid station.'}
        planId={id}
        placement={previewPaywallPlacement}
        onClose={() => { setPreviewPaywallVisible(false); void refreshRunnerAccess(); }}
      />
      <SpotlightTutorial
        activeStepIndex={tutorialStepIndex}
        closeLabel={t.helpTutorial.close}
        doneLabel={t.helpTutorial.done}
        loadingLabel={t.helpTutorial.loadingTarget}
        nextLabel={t.helpTutorial.next}
        onClose={handleTutorialClose}
        onNext={handleTutorialNext}
        onPrevious={handleTutorialPrevious}
        previousLabel={t.helpTutorial.previous}
        steps={tutorialSteps}
        targetRect={tutorialTargetRect}
        viewportHeight={tutorialViewport.height}
        viewportWidth={tutorialViewport.width}
        visible={tutorialVisible && planCanEdit}
      />
      <SummitCelebration
        dismissLabel={t.planWorkspace.summitDismiss}
        onDone={handleSummitCelebrationDone}
        profile={elevationProfile}
        subtitle={t.planWorkspace.summitSubtitle}
        title={t.planWorkspace.summitTitle}
        visible={summitCelebrationVisible}
      />
      {offlineSavedAt && offlineNoticeDismissedAt !== offlineSavedAt ? (
        <BriefToast
          bottom={insets.bottom + 24}
          durationMs={6_000}
          message={t.common.offlineToast.replace('{time}', formatOfflineSavedAt(offlineSavedAt, locale))}
          onDismiss={() => setOfflineNoticeDismissedAt(offlineSavedAt)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.background,
    padding: 24,
  },
  errorText: {
    color: Colors.danger,
    fontSize: 15,
    textAlign: 'center',
  },
  errorBackButton: {
    minHeight: 46,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 23,
    backgroundColor: Colors.brandPrimary,
    paddingHorizontal: 20,
  },
  errorBackButtonText: {
    color: Colors.textOnBrand,
    fontWeight: '700',
  },
  errorState: {
    alignSelf: 'stretch',
  },
  headerBackButton: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  headerTitleWrap: {
    minWidth: 0,
  },
  saveStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  saveStatusText: {
    color: Colors.textSecondary,
    fontSize: 11,
    lineHeight: 13,
  },
  saveStatusError: {
    color: Colors.danger,
  },
});
