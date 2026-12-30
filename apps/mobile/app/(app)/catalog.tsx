import { HeartMark } from '../../components/themed/trail/HeartMark';
import { memo, useCallback, useEffect, useMemo, useRef, useState, type ComponentProps } from 'react';
import {
  Alert,
  Animated,
  BackHandler,
  FlatList,
  Image,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  useWindowDimensions,
  View
} from 'react-native';
import { Text } from '../../components/themed/Text';
import { useScrollToTop } from '@react-navigation/native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { mobileComponents } from '@pace-yourself/design-system';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { OnboardingGuideCard } from '../../components/onboarding/OnboardingGuideCard';
import { useQuickReturnHeader } from '../../hooks/useQuickReturnHeader';
import { RaceEventSummaryCard } from '../../components/race/RaceEventSummaryCard';
import {
  ROOT_HEADER_COMPACT_BODY_HEIGHT,
  ROOT_HEADER_EXPANDED_BODY_HEIGHT,
  RootCollapsibleHeader,
} from '../../components/navigation/RootCollapsibleHeader';
import { RootScreenActionMenu } from '../../components/navigation/RootScreenActionMenu';
import {
  CatalogLoadingCard,
  CatalogFiltersModal,
  CatalogRaceRow,
} from '../../components/catalog/CatalogPresentation';
import { CatalogDateScrubber } from '../../components/catalog/CatalogDateScrubber';
import { CatalogMapView } from '../../components/catalog/CatalogMapView';
import { CatalogPlaceSheet } from '../../components/catalog/CatalogPlaceSheet';
import { CatalogViewToggle, type CatalogView } from '../../components/catalog/CatalogViewToggle';
import { RacebookRequestCard } from '../../components/catalog/RacebookRequestCard';
import { EmptyState } from '../../components/themed/EmptyState';
import { ErrorState } from '../../components/themed/ErrorState';
import { BriefToast } from '../../components/themed/BriefToast';
import { Button } from '../../components/themed/Button';
import { ChoiceChip } from '../../components/themed/ChoiceChip';
import { TopoCard } from '../../components/themed/TopoCard';
import { Cote } from '../../components/themed/Cote';
import { Field } from '../../components/themed/Field';
import { IconAction } from '../../components/themed/IconAction';
import { SheetHeader } from '../../components/themed/SheetHeader';
import { FavoriteDistanceSheet, type FavoriteDistanceEvent } from '../../components/season/FavoriteDistanceSheet';
import { listOpenFormats } from '../../lib/season';
import { deleteInterestedRows, hasChosenFormat } from '../../lib/seasonApi';
import { StatusPill } from '../../components/themed/StatusPill';
import { Colors } from '../../constants/colors';
import { filterEventsAround, formatOfTown, isNearby, type CatalogPlace } from '../../lib/catalogPlace';
import { readCatalogPlace, saveCatalogPlace } from '../../lib/catalogPlaceStorage';
import { isAnonymousSession } from '../../lib/appSession';
import {
  filterCatalogRacesByEditionRetention,
  getCatalogEventEndDate,
  getCatalogEventNextStartDate,
  isCatalogEventListed,
  sortCatalogEvents,
} from '../../lib/catalogVisibility';
import { useI18n } from '../../lib/i18n';
import { lightHaptic } from '../../lib/haptics';
import { captureAnalyticsEvent } from '../../lib/posthog';
import { canShowRacebook } from '../../lib/racebook';
import { canRequestRacebook } from '../../lib/racebookRequest';
import {
  getOrganizerDemoResults,
  getRacebookOnboardingResults,
  isRacebookOnboardingSearchReady,
  mergeOrganizerCatalogEvents,
  normalizeRacebookOnboardingSearch,
} from '../../lib/racebookOnboarding';
import { prefetchRacebookSponsors } from '../../lib/racebookSponsors';
import { resolveOnboardingDemoRace } from '../../lib/onboardingDemoRace';
import { supabase } from '../../lib/supabase';
import { saveOnboardingProgress, skipOnboardingKind } from '../../lib/onboardingStatus';
import { WEB_API_BASE_URL } from '../../lib/webApi';
import { readOrganizerStartTime } from '../../lib/planDeparture';
import { formatDistanceValue } from '../../lib/displayFormat';
import {
  consumeGuestFavoriteHint,
  fetchRaceFavoriteEventIds,
  isFavoritableEventId,
  saveGuestFavoriteEventIds,
  saveRaceFavoriteEventIds,
  syncGuestFavoritesToAccount,
} from '../../lib/raceFavorites';
import {
  flattenCatalogGroups,
  formatCatalogEventDateRange,
  formatCatalogLocation,
  getCatalogFormatName,
  getEventDistanceBounds,
  getRaceShortLabel,
  groupCatalogEventsByMonth,
  type CatalogListRow,
} from '../../lib/catalogGrouping';
import { buildScrubberLayout, countMonths, type ScrubberRow } from '../../lib/catalogDateScrubber';
import {
  CATALOG_MONTH_LINE_HEIGHT,
  CATALOG_MONTH_MARGIN_TOP,
  CATALOG_ROW_GAP,
  getCatalogCardLayout,
  getCatalogMonthHeaderHeight,
} from '../../lib/catalogRowLayout';
import { isDemoRaceEventId } from '../../lib/demoRace';
import { findUpcomingRace, type UpcomingRaceCandidate } from '../../lib/upcomingRace';
import { markRacebookTourShownThisSession } from '../../lib/racebookPlanOfferStorage';

type Race = {
  id: string;
  slug?: string | null;
  name: string;
  distance_km: number;
  elevation_gain_m: number | null;
  edition_id?: string | null;
  race_date?: string | null;
  is_live: boolean | null;
  racebook_is_live?: boolean | null;
  racebook_preview_is_visible?: boolean | null;
  participation_mode?: 'solo' | 'relay' | 'solo_and_relay' | null;
  has_aid_stations: boolean | null;
  gpx_storage_path: string | null;
  thumbnail_url?: string | null;
  organizer_details?: unknown;
};

type EventGroup = {
  id: string;
  slug?: string | null;
  website_url?: string | null;
  name: string;
  location: string | null;
  location_city?: string | null;
  location_latitude?: number | null;
  location_longitude?: number | null;
  race_date: string | null;
  thumbnail_url?: string | null;
  is_live: boolean | null;
  organizer_details?: unknown;
  races: Race[];
  updatesPreview: RaceEventUpdate[];
};

type RaceEventUpdate = {
  id: string;
  event_id: string;
  race_id: string | null;
  message: string;
  created_at: string;
};

type CatalogRow = CatalogListRow<EventGroup> | { kind: 'upcoming'; id: string };

type RaceEventUpdateRef = Pick<RaceEventUpdate, 'id' | 'event_id'>;

const LIST_PADDING_TOP = ROOT_HEADER_EXPANDED_BODY_HEIGHT - ROOT_HEADER_COMPACT_BODY_HEIGHT + 16;
const LIST_PADDING_BOTTOM = 120;
const LIST_FOOTER_HEIGHT = 8;
/** Before the upcoming-race banner reports its real height. */
const UPCOMING_ROW_ESTIMATED_HEIGHT = 140;
/** The date scrubber only helps on a list worth several screens. */
const SCRUBBER_MIN_SCREENS = 3;
/** Half a handle plus a margin, so it never touches the search card or the tab bar. */
const SCRUBBER_TRACK_INSET = 60;

const ORGANIZER_UPDATES_PREVIEW_LIMIT = 3;
const SHEET_CLOSE_DELAY_MS = 450;

const EVENT_CATALOG_SELECT = `
  id,
  slug,
  website_url,
  name,
  location,
  location_city,
  location_latitude,
  location_longitude,
  race_date,
  thumbnail_url,
  is_live,
  organizer_details,
  race_event_updates (
    id,
    event_id,
    race_id,
    message,
    created_at
  ),
  races!inner (
    id,
    slug,
    name,
    distance_km,
    elevation_gain_m,
    edition_id,
    race_date,
    is_live,
    racebook_is_live,
    racebook_preview_is_visible,
    participation_mode,
    has_aid_stations,
    gpx_storage_path,
    thumbnail_url,
    organizer_details
  )
`;

function formatEventDate(isoDate: string | null, locale: 'fr' | 'en'): string | null {
  if (!isoDate) return null;

  return new Date(isoDate).toLocaleDateString(locale === 'fr' ? 'fr-FR' : 'en-US', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function getEventImageUrl(event: Pick<EventGroup, 'thumbnail_url' | 'races'>): string | null {
  return event.thumbnail_url ?? event.races.find((race) => race.thumbnail_url)?.thumbnail_url ?? null;
}

function formatDistance(distanceKm: number, locale: 'fr' | 'en') {
  // Locale-aware decimal separator (4,9 in French) shared with the event cards.
  return formatDistanceValue(distanceKm >= 100 ? Math.round(distanceKm) : distanceKm, locale);
}

function formatElevation(elevationGainM: number | null, locale: 'fr' | 'en') {
  if (elevationGainM === null) return locale === 'fr' ? 'D+ inconnu' : 'D+ unknown';
  return `D+ ${Math.round(elevationGainM)} m`;
}

function getEventDistanceRange(races: Race[], locale: 'fr' | 'en') {
  // Unknown distances (stored as 0) are ignored: no "0–15 km"; no valid distance, no range.
  const bounds = getEventDistanceBounds(races);
  if (!bounds) return null;

  const minDistance = bounds.min;
  const maxDistance = bounds.max;

  if (Math.abs(maxDistance - minDistance) < 0.05) {
    return `${formatDistance(maxDistance, locale)} km`;
  }

  return `${formatDistance(minDistance, locale)}–${formatDistance(maxDistance, locale)} km`;
}

/** "5 distances" -> cote 5 + DISTANCES, as on the race card; other labels stay whole. */
function splitCountLabel(label: string): { value: string; unit: string | null } {
  const match = /^(\d+)\s+(.+)$/u.exec(label.trim());
  return match ? { value: match[1], unit: match[2] } : { value: label, unit: null };
}

function isRacePast(race: Race, eventDate: string | null) {
  const value = race.race_date ?? eventDate;
  if (!value) return false;
  const date = new Date(value);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Number.isFinite(date.getTime()) && date.getTime() < today.getTime();
}

function parseNumberFilter(value: string): number | null {
  const trimmed = value.trim().replace(',', '.');
  if (!trimmed) return null;

  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}

function parseDateFilter(value: string): Date | null {
  const trimmed = value.trim();
  if (!trimmed) return null;

  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  const localMatch = /^(\d{2})[\/.-](\d{2})[\/.-](\d{4})$/.exec(trimmed);

  let year: string;
  let month: string;
  let day: string;

  if (isoMatch) {
    [, year, month, day] = isoMatch;
  } else if (localMatch) {
    [, day, month, year] = localMatch;
  } else {
    return null;
  }

  const parsed = new Date(`${year}-${month}-${day}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return null;

  if (
    parsed.getUTCFullYear() !== Number(year) ||
    parsed.getUTCMonth() + 1 !== Number(month) ||
    parsed.getUTCDate() !== Number(day)
  ) {
    return null;
  }

  parsed.setHours(0, 0, 0, 0);
  return parsed;
}

function matchesDistanceRange(distanceKm: number, minDistance: string, maxDistance: string) {
  const min = parseNumberFilter(minDistance);
  const max = parseNumberFilter(maxDistance);

  if (min !== null && distanceKm < min) return false;
  if (max !== null && distanceKm > max) return false;
  return true;
}

function matchesDateRange(isoDate: string | null | undefined, minDate: string, maxDate: string) {
  if (!isoDate) return true;

  const raceDate = new Date(isoDate);
  if (Number.isNaN(raceDate.getTime())) return true;
  raceDate.setHours(0, 0, 0, 0);

  const min = parseDateFilter(minDate);
  const max = parseDateFilter(maxDate);

  if (min && raceDate < min) return false;
  if (max && raceDate > max) return false;
  return true;
}

function sortRaces(races: Race[]) {
  const sortableDistance = (race: Race) =>
    Number.isFinite(race.distance_km) && race.distance_km > 0 ? race.distance_km : Number.POSITIVE_INFINITY;
  return [...races].sort((left, right) => {
    // A format without a known distance goes last instead of leading the list.
    const leftDistance = sortableDistance(left);
    const rightDistance = sortableDistance(right);
    if (leftDistance !== rightDistance) {
      return leftDistance < rightDistance ? -1 : 1;
    }

    return left.name.localeCompare(right.name);
  });
}

/** Chronological, no favorite pinning: the month headers must follow the order shown. */
function sortEvents(events: EventGroup[]) {
  return sortCatalogEvents(events);
}

/**
 * A format has a runner-visible RaceBook when the shared publication gate
 * allows it. `hasOrganizerAccess` also admits a private format for an active
 * organizer of the event (preview only, never the runner-facing badge).
 */
function isRaceRacebookAvailable(event: EventGroup, race: Race, hasOrganizerAccess = false) {
  return canShowRacebook({
    raceIsLive: race.is_live,
    racebookIsLive: race.racebook_is_live,
    racebookPreviewIsVisible: race.racebook_preview_is_visible,
    hasOrganizerAccess,
    hasAidStations: race.has_aid_stations,
    hasRelayCourse: race.participation_mode === 'relay' || race.participation_mode === 'solo_and_relay',
    eventOrganizerDetails: event.organizer_details,
    raceOrganizerDetails: race.organizer_details,
  });
}

function sortRaceEventUpdates(updates: RaceEventUpdate[] | null | undefined) {
  return [...(updates ?? [])].sort((left, right) => {
    const leftTimestamp = new Date(left.created_at).getTime();
    const rightTimestamp = new Date(right.created_at).getTime();

    if (Number.isNaN(leftTimestamp) || Number.isNaN(rightTimestamp)) {
      return right.created_at.localeCompare(left.created_at);
    }

    return rightTimestamp - leftTimestamp;
  });
}

function formatUpdateDate(value: string, locale: 'fr' | 'en') {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;

  return parsed.toLocaleDateString(locale === 'fr' ? 'fr-FR' : 'en-US', {
    day: 'numeric',
    month: 'short',
  });
}

async function fetchRaceEventUpdates(eventId: string) {
  const response = await fetch(`${WEB_API_BASE_URL}/api/race-events/${eventId}/updates`);
  const payload = (await response.json().catch(() => null)) as { updates?: RaceEventUpdate[]; message?: string } | null;

  if (!response.ok || !Array.isArray(payload?.updates)) {
    throw new Error(payload?.message ?? 'Unable to load race event updates.');
  }

  return payload.updates;
}

type QuickCatalogFilter = 'all' | 'favorites' | 'short' | 'trail' | 'ultra';

function matchesQuickDistance(distanceKm: number, filter: QuickCatalogFilter) {
  if (filter === 'short') return distanceKm < 30;
  if (filter === 'trail') return distanceKm >= 30 && distanceKm < 60;
  if (filter === 'ultra') return distanceKm >= 60;
  return true;
}

const QUICK_CATALOG_FILTERS: {
  key: Exclude<QuickCatalogFilter, 'all'>;
  fr: string;
  en: string;
}[] = [
  { key: 'favorites', fr: 'Favoris', en: 'Favorites' },
  { key: 'short', fr: '< 30 km', en: '< 30 km' },
  { key: 'trail', fr: '30–60 km', en: '30–60 km' },
  { key: 'ultra', fr: '60+ km', en: '60+ km' },
];

async function fetchReadRaceEventUpdateIds(userId: string) {
  const { data, error } = await supabase
    .from('race_event_update_reads')
    .select('update_id')
    .eq('user_id', userId);

  if (error) throw error;
  return ((data ?? []) as Array<{ update_id?: unknown }>)
    .map((row) => row.update_id)
    .filter((value): value is string => typeof value === 'string');
}

async function fetchRaceEventUpdateRefs() {
  const { data, error } = await supabase.from('race_event_updates').select('id,event_id');
  if (error) throw error;
  return (data ?? []) as RaceEventUpdateRef[];
}

async function markRaceEventUpdatesRead(userId: string, updateIds: string[]) {
  if (updateIds.length === 0) return;

  const { error } = await supabase.from('race_event_update_reads').upsert(
    updateIds.map((updateId) => ({ update_id: updateId, user_id: userId })),
    { onConflict: 'update_id,user_id', ignoreDuplicates: true },
  );
  if (error) throw error;
}

export default function CatalogScreen() {
  const router = useRouter();
  const {
    eventId: selectedEventIdParam,
    raceId: selectedRaceIdParam,
    updateId: selectedUpdateIdParam,
    raceSlug: selectedRaceSlugParam,
    onboarding: onboardingMode,
    sheet: sheetNonceParam,
  } = useLocalSearchParams<{
    sheet?: string;
    eventId?: string;
    raceId?: string;
    updateId?: string;
    raceSlug?: string;
    onboarding?: 'plan' | 'racebook' | 'supporter';
  }>();
  // Guided Livret onboarding: the runner picks a race for its Livret coureur, a
  // supporter picks their runner's race for its Livret supporter. Same list.
  const isGuidedLivretMode = onboardingMode === 'racebook' || onboardingMode === 'supporter';
  // One overlay per session: once the guided catalog card was shown, the
  // Livret « Envie d'aller plus loin ? » offer stays away until the next session.
  useEffect(() => {
    if (onboardingMode) markRacebookTourShownThisSession();
  }, [onboardingMode]);
  const insets = useSafeAreaInsets();
  const scrollY = useRef(new Animated.Value(0)).current;
  // Quick return: the header and the sticky search card leave together while the
  // runner browses down and come back on the first upward scroll. Guided
  // onboarding keeps them put (the guide points at the search).
  const quickReturn = useQuickReturnHeader({
    scrollY,
    threshold: ROOT_HEADER_EXPANDED_BODY_HEIGHT,
    enabled: !onboardingMode,
  });
  const [stickyHeaderHeight, setStickyHeaderHeight] = useState(0);
  const { width: windowWidth, fontScale } = useWindowDimensions();
  const [listViewportHeight, setListViewportHeight] = useState(0);
  const [upcomingRowHeight, setUpcomingRowHeight] = useState(UPCOMING_ROW_ESTIMATED_HEIGHT);
  const stickyHeaderTranslateY = quickReturn.hideProgress.interpolate({
    inputRange: [0, 1],
    // Slides the whole card under the status bar strip.
    outputRange: [0, -Math.max(0, stickyHeaderHeight - insets.top)],
    extrapolate: 'clamp',
  });
  const { locale, t } = useI18n();
  const { explore } = t.catalog;
  const rootHelpAction = onboardingMode ? undefined : (
    <RootScreenActionMenu
      contextLabel={locale === 'fr' ? 'Courses' : 'Races'}
      help={{
        type: 'message',
        title: t.rootActionMenu.catalogHelpTitle,
        body: t.rootActionMenu.catalogHelpBody,
      }}
      topInset={insets.top}
    />
  );
  const [eventGroups, setEventGroups] = useState<EventGroup[]>([]);
  const [favoriteEventIds, setFavoriteEventIds] = useState<string[]>([]);
  const [isAccountSession, setIsAccountSession] = useState(false);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [organizerEventIds, setOrganizerEventIds] = useState<Set<string>>(() => new Set());
  const [readUpdateIds, setReadUpdateIds] = useState<Set<string>>(() => new Set());
  const [eventUpdateRefs, setEventUpdateRefs] = useState<RaceEventUpdateRef[]>([]);
  const [ownedPlanIdsByRaceId, setOwnedPlanIdsByRaceId] = useState<Record<string, string>>({});
  const [selectedEvent, setSelectedEvent] = useState<EventGroup | null>(null);
  const [selectedEventUpdates, setSelectedEventUpdates] = useState<RaceEventUpdate[]>([]);
  const [updatesExpanded, setUpdatesExpanded] = useState(false);
  const [updatesLoadingMore, setUpdatesLoadingMore] = useState(false);
  const [updatesLoadedEventId, setUpdatesLoadedEventId] = useState<string | null>(null);
  const [nameFilter, setNameFilter] = useState('');
  const [distanceMinFilter, setDistanceMinFilter] = useState('');
  const [distanceMaxFilter, setDistanceMaxFilter] = useState('');
  const [dateMinFilter, setDateMinFilter] = useState('');
  const [dateMaxFilter, setDateMaxFilter] = useState('');
  const [quickFilter, setQuickFilter] = useState<QuickCatalogFilter>('all');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [savedPlace, setSavedPlace] = useState<CatalogPlace | null>(null);
  const [placeOpen, setPlaceOpen] = useState(false);
  const [chosenView, setChosenView] = useState<CatalogView>('list');
  // Guided onboarding shows the whole list: no place, no map.
  const place = onboardingMode ? null : savedPlace;
  const view = onboardingMode ? 'list' : chosenView;
  const [loading, setLoading] = useState(true);
  const [showLoadingSkeleton, setShowLoadingSkeleton] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [distanceEvent, setDistanceEvent] = useState<FavoriteDistanceEvent | null>(null);
  const [distanceSheetVisible, setDistanceSheetVisible] = useState(false);
  const [toast, setToast] = useState<{ message: string; retryEventId?: string; tone?: 'success' | 'error' } | null>(null);
  const openingEventFromParamRef = useRef<string | null>(null);
  const lastTrackedRacebookSearchRef = useRef<string | null>(null);
  const ownedPlansRequestRef = useRef(0);

  useEffect(() => {
    if (!loading) {
      setShowLoadingSkeleton(false);
      return undefined;
    }
    const timer = setTimeout(() => setShowLoadingSkeleton(true), 400);
    return () => clearTimeout(timer);
  }, [loading]);

  useEffect(() => {
    void readCatalogPlace().then((stored) => {
      if (stored) setSavedPlace((current) => current ?? stored);
    });
  }, []);

  // Android back leaves the map before leaving the screen.
  useFocusEffect(useCallback(() => {
    if (view !== 'map') return undefined;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      setChosenView('list');
      return true;
    });
    return () => subscription.remove();
  }, [view]));

  const loadOwnedPlans = useCallback(async () => {
    const requestId = ++ownedPlansRequestRef.current;
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const session = sessionData.session;
      const userId = session?.user.id;
      if (!userId || isAnonymousSession(session)) {
        if (ownedPlansRequestRef.current === requestId) setOwnedPlanIdsByRaceId({});
        return;
      }

      const { data: plans, error } = await supabase
        .from('race_plans')
        .select('id,race_id')
        .eq('user_id', userId)
        .not('race_id', 'is', null)
        .order('updated_at', { ascending: false });

      if (error) throw error;

      const { data: latestSessionData } = await supabase.auth.getSession();
      const latestSession = latestSessionData.session;
      if (
        ownedPlansRequestRef.current !== requestId ||
        latestSession?.user.id !== userId ||
        isAnonymousSession(latestSession)
      ) {
        return;
      }

      const planRows = (plans ?? []) as { id: string; race_id: string | null }[];
      const planIdsByRaceId: Record<string, string> = {};
      for (const plan of planRows) {
        if (plan.race_id && !planIdsByRaceId[plan.race_id]) {
          planIdsByRaceId[plan.race_id] = plan.id;
        }
      }
      setOwnedPlanIdsByRaceId(planIdsByRaceId);
    } catch (error) {
      console.warn('Unable to resolve catalog plans.', error);
      if (ownedPlansRequestRef.current === requestId) setOwnedPlanIdsByRaceId({});
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadOwnedPlans();
      return () => {
        ownedPlansRequestRef.current += 1;
      };
    }, [loadOwnedPlans]),
  );

  async function handleCreatePlan(catalogRaceId: string, confirmedPastRace = false) {
    const catalogEvent = eventGroups.find((event) => event.races.some((race) => race.id === catalogRaceId));
    const catalogRace = catalogEvent?.races.find((race) => race.id === catalogRaceId);

    let existingPlanId: string | null = null;
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const session = sessionData.session;
      const userId = session?.user.id;
      if (userId && !isAnonymousSession(session)) {
        const { data: plan, error } = await supabase
          .from('race_plans')
          .select('id')
          .eq('user_id', userId)
          .eq('race_id', catalogRaceId)
          .order('updated_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        if (error) throw error;
        existingPlanId = typeof plan?.id === 'string' ? plan.id : null;
      }
    } catch (error) {
      console.warn('Unable to resolve the catalog plan action.', error);
      Alert.alert(
        t.common.error,
        locale === 'fr'
          ? 'Impossible de vérifier ton plan pour le moment. Réessaie dans un instant.'
          : 'We could not check your plan right now. Please try again shortly.',
      );
      return;
    }

    if (!existingPlanId && !confirmedPastRace && catalogEvent?.race_date) {
      const raceDay = new Date(catalogEvent.race_date);
      const startOfToday = new Date();
      startOfToday.setHours(0, 0, 0, 0);
      if (Number.isFinite(raceDay.getTime()) && raceDay.getTime() < startOfToday.getTime()) {
        Alert.alert(
          locale === 'fr' ? 'Cette course est passée' : 'This race has passed',
          locale === 'fr'
            ? 'Tu peux quand même créer un plan pour cette course.'
            : 'You can still create a plan for this race.',
          [
            { text: t.common.cancel, style: 'cancel' },
            { text: locale === 'fr' ? 'Continuer' : 'Continue', onPress: () => { void handleCreatePlan(catalogRaceId, true); } },
          ],
        );
        return;
      }
    }

    captureAnalyticsEvent('catalog create plan clicked', {
      action: existingPlanId ? 'refine_plan' : 'create_plan',
      catalog_section: 'event_formats',
      onboarding_kind: onboardingMode,
      event_id: catalogEvent?.id,
      event_name: catalogEvent?.name,
      race_id: catalogRaceId,
      race_name: catalogRace?.name,
    });

    if (existingPlanId) {
      router.push(`/(app)/plan/${existingPlanId}/edit`);
      return;
    }

    if (onboardingMode === 'plan') {
      await saveOnboardingProgress({ kind: 'plan', stage: 'nutrition', selectedRaceId: catalogRaceId });
      router.setParams({ onboarding: undefined });
      router.replace('/(app)/nutrition?onboarding=plan');
      return;
    }
    router.push({
      pathname: '/(app)/plan/new',
      params: catalogEvent?.id ? { catalogRaceId, catalogEventId: catalogEvent.id } : { catalogRaceId },
    });
  }

  const publishedRacebookCount = useMemo(
    () => eventGroups.reduce(
      (count, event) => count + event.races.filter((race) => canShowRacebook({
        raceIsLive: race.is_live,
        racebookIsLive: race.racebook_is_live,
        racebookPreviewIsVisible: race.racebook_preview_is_visible,
        hasOrganizerAccess: false,
        hasAidStations: race.has_aid_stations,
        hasRelayCourse: race.participation_mode === 'relay' || race.participation_mode === 'solo_and_relay',
        eventOrganizerDetails: event.organizer_details,
        raceOrganizerDetails: race.organizer_details,
      })).length,
      0,
    ),
    [eventGroups],
  );

  // Runners without a race explore the guided tour on the Trail TST demo. It is
  // resolved from the unfiltered catalog so search, filters and its past date
  // never hide it.
  const onboardingDemoRace = useMemo(
    () => isGuidedLivretMode
      ? resolveOnboardingDemoRace<EventGroup>(eventGroups, (race, event) => canShowRacebook({
        raceIsLive: race.is_live,
        racebookIsLive: race.racebook_is_live,
        racebookPreviewIsVisible: race.racebook_preview_is_visible,
        hasOrganizerAccess: false,
        hasAidStations: race.has_aid_stations,
        hasRelayCourse: race.participation_mode === 'relay' || race.participation_mode === 'solo_and_relay',
        eventOrganizerDetails: event.organizer_details,
        raceOrganizerDetails: race.organizer_details,
      }))
      : null,
    [eventGroups, isGuidedLivretMode],
  );

  /** Guided Livret supporter onboarding: remembers the race, then opens the guide tour. */
  function openOnboardingSupporterGuide(event: EventGroup, race: Race, selectionMethod: string) {
    captureAnalyticsEvent('supporter onboarding guide selected', {
      onboarding_kind: 'supporter',
      event_id: event.id,
      event_name: event.name,
      race_id: race.id,
      query_length: normalizeRacebookOnboardingSearch(nameFilter).length,
      selection_method: selectionMethod,
    });
    setSelectedEvent(null);
    void saveOnboardingProgress({
      kind: 'supporter',
      stage: 'supporter',
      selectedRaceId: race.id,
    }).then(() => {
      // The coach-mark must not come back with the guided catalog when the reader returns.
      router.setParams({ onboarding: undefined });
      router.push({
        pathname: '/(app)/courses/supporter-guide/[raceId]',
        params: { raceId: race.id, onboarding: 'supporter', returnTo: 'catalog', eventId: event.id },
      } as any);
    });
  }

  /** Guided RaceBook onboarding: remembers the race, then opens its tour. */
  function openOnboardingRacebook(event: EventGroup, race: Race, selectionMethod: string) {
    captureAnalyticsEvent('racebook onboarding racebook selected', {
      onboarding_kind: 'racebook',
      event_id: event.id,
      event_name: event.name,
      race_id: race.id,
      race_name: race.name,
      query_length: normalizeRacebookOnboardingSearch(nameFilter).length,
      selection_method: selectionMethod,
    });
    setSelectedEvent(null);
    void saveOnboardingProgress({
      kind: 'racebook',
      stage: 'racebook',
      selectedRaceId: race.id,
    }).then(() => {
      // The coach-mark must not come back with the guided catalog when the reader returns.
      router.setParams({ onboarding: undefined });
      router.push({
        pathname: '/(app)/race/[id]/racebook',
        params: { id: race.id, onboarding: 'racebook' },
      });
    });
  }

  async function handleSkipGuidedCatalog() {
    if (!onboardingMode) return;
    await skipOnboardingKind(onboardingMode, 'catalog');
    router.setParams({ onboarding: undefined });
    router.replace('/(app)/catalog');
  }

  function fetchEvents() {
    let cancelled = false;

    (async () => {
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        const userId = sessionData?.session?.user?.id ?? null;
        const canUseFavorites = Boolean(sessionData?.session && !isAnonymousSession(sessionData.session));
        setIsAccountSession(canUseFavorites);
        // A guest who just created an account: move the device favorites over before reading them.
        await syncGuestFavoritesToAccount();

        const organizerMembershipsResult = userId
          ? await supabase
              .from('race_event_organizers')
              .select('event_id')
              .eq('user_id', userId)
              .is('revoked_at', null)
          : { data: [], error: null };
        if (organizerMembershipsResult.error) throw organizerMembershipsResult.error;
        const managedEventIds = (organizerMembershipsResult.data ?? []).map(
          (membership: { event_id: string }) => String(membership.event_id),
        );

        const [
          eventsResult,
          orphansResult,
          favoriteIdsResult,
          readUpdateIdsResult,
          eventUpdateRefsResult,
          organizerEventsResult,
        ] = await Promise.all([
          supabase
            .from('race_events')
            .select(EVENT_CATALOG_SELECT)
            .eq('is_live', true)
            .eq('races.racebook_preview_is_visible', true)
            .order('created_at', { referencedTable: 'race_event_updates', ascending: false })
            .limit(ORGANIZER_UPDATES_PREVIEW_LIMIT, { referencedTable: 'race_event_updates' })
            .order('name'),
          supabase
            .from('races')
            .select('id, name, distance_km, elevation_gain_m, race_date, is_live, racebook_is_live, racebook_preview_is_visible, participation_mode, has_aid_stations, gpx_storage_path, thumbnail_url')
            .eq('is_live', true)
            .is('event_id', null),
          // Account list for an identified runner, the favorites kept on the device for a guest.
          fetchRaceFavoriteEventIds(),
          canUseFavorites && userId ? fetchReadRaceEventUpdateIds(userId) : Promise.resolve([] as string[]),
          canUseFavorites ? fetchRaceEventUpdateRefs() : Promise.resolve([] as RaceEventUpdateRef[]),
          managedEventIds.length > 0
            ? supabase
                .from('race_events')
                .select(EVENT_CATALOG_SELECT)
                .in('id', managedEventIds)
                .order('created_at', { referencedTable: 'race_event_updates', ascending: false })
                .limit(ORGANIZER_UPDATES_PREVIEW_LIMIT, { referencedTable: 'race_event_updates' })
                .order('name')
            : Promise.resolve({ data: [], error: null }),
        ]);

        if (cancelled) return;
        if (eventsResult.error) throw eventsResult.error;
        if (orphansResult.error) throw orphansResult.error;
        if (organizerEventsResult.error) throw organizerEventsResult.error;

        const favoriteIds = favoriteIdsResult ?? [];
        const mapEventGroups = (rows: unknown[]) =>
          (rows as Array<
            Omit<EventGroup, 'races' | 'updatesPreview'> & {
              races?: Race[] | null;
              race_event_updates?: RaceEventUpdate[] | null;
            }
          >).map((event) => ({
            id: event.id,
            slug: event.slug,
            website_url: event.website_url,
            name: event.name,
            location: event.location,
            location_city: event.location_city,
            location_latitude: event.location_latitude,
            location_longitude: event.location_longitude,
            race_date: event.race_date,
            thumbnail_url: event.thumbnail_url,
            is_live: event.is_live,
            organizer_details: event.organizer_details,
            races: sortRaces(filterCatalogRacesByEditionRetention(
              ((event.races ?? []) as Race[]).filter(
                (race) => race.racebook_preview_is_visible !== false,
              ),
            )),
            updatesPreview: sortRaceEventUpdates(event.race_event_updates),
          }));
        const groups = sortEvents(
          mergeOrganizerCatalogEvents(
            mapEventGroups(eventsResult.data ?? []),
            mapEventGroups(organizerEventsResult.data ?? []),
          ),
        );
        const orphans = sortRaces((orphansResult.data ?? []) as Race[]);

        if (orphans.length > 0) {
          groups.push({
            id: '__orphans__',
            name: t.catalog.otherRaces,
            location: null,
            race_date: null,
            thumbnail_url: null,
            is_live: true,
            organizer_details: null,
            races: orphans,
            updatesPreview: [],
          });
        }

        setEventGroups(groups);
        setFavoriteEventIds(favoriteIds);
        setCurrentUserId(canUseFavorites ? userId : null);
        setOrganizerEventIds(new Set(managedEventIds));
        setReadUpdateIds(new Set(readUpdateIdsResult));
        setEventUpdateRefs(eventUpdateRefsResult);
        setError(null);
      } catch (err: unknown) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : t.common.error);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }

  useEffect(() => {
    return fetchEvents();
  }, [t.catalog.otherRaces, t.common.error]);

  // Back on the tab after creating an account: move the device favorites over and reload.
  useFocusEffect(useCallback(() => {
    let active = true;
    void syncGuestFavoritesToAccount().then((count) => {
      if (active && count > 0) fetchEvents();
    });
    return () => {
      active = false;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []));

  // Re-evaluated when the calendar day changes so a race that ended yesterday leaves the list.
  const todayKey = new Date().toDateString();
  const filteredEventGroups = useMemo(() => {
    const now = new Date();
    const normalizedName = nameFilter.trim().toLowerCase();

    return sortEvents(
      eventGroups
        .filter(
        (event) =>
          isCatalogEventListed(getCatalogEventEndDate(event), now) &&
          matchesDateRange(event.race_date, dateMinFilter, dateMaxFilter) &&
          (quickFilter !== 'favorites' || favoriteEventIds.includes(event.id)),
        )
        .map((event) => {
          const eventMatchesName =
            normalizedName.length === 0 ||
            event.name.toLowerCase().includes(normalizedName) ||
            (event.location ?? '').toLowerCase().includes(normalizedName);

          const races = sortRaces(
            event.races.filter((race) => {
              const raceMatchesName =
                normalizedName.length === 0 ||
                eventMatchesName ||
                race.name.toLowerCase().includes(normalizedName);

              return (
                raceMatchesName &&
                matchesQuickDistance(race.distance_km, quickFilter) &&
                matchesDistanceRange(race.distance_km, distanceMinFilter, distanceMaxFilter) &&
                matchesDateRange(race.race_date ?? event.race_date, dateMinFilter, dateMaxFilter)
              );
            })
          );

          return { ...event, races };
        })
        .filter((event) => event.races.length > 0)
    );
  }, [dateMaxFilter, dateMinFilter, distanceMaxFilter, distanceMinFilter, eventGroups, favoriteEventIds, nameFilter, quickFilter, todayKey]);

  const racebookOnboardingEventGroups = useMemo(
    () => getRacebookOnboardingResults<Race, EventGroup>(
      filteredEventGroups,
      (race, event) => canShowRacebook({
        raceIsLive: race.is_live,
        racebookIsLive: race.racebook_is_live,
        racebookPreviewIsVisible: race.racebook_preview_is_visible,
        hasOrganizerAccess: false,
        hasAidStations: race.has_aid_stations,
        hasRelayCourse:
          race.participation_mode === 'relay' || race.participation_mode === 'solo_and_relay',
        eventOrganizerDetails: event.organizer_details,
        raceOrganizerDetails: race.organizer_details,
      }),
    ),
    [filteredEventGroups, nameFilter],
  );
  const organizerDemoEventGroups = useMemo(
    () => getOrganizerDemoResults<Race, EventGroup>(
      filteredEventGroups,
      (race) => race.racebook_preview_is_visible !== false,
    ),
    [filteredEventGroups],
  );
  const around = useMemo(() => filterEventsAround(organizerDemoEventGroups, place), [organizerDemoEventGroups, place]);
  const visibleEventGroups = isGuidedLivretMode
    ? racebookOnboardingEventGroups
    : around.events;
  // Every live event, past ones included: deep links and "Mes courses" still open the
  // sheet of a finished race that the main list no longer shows (D10).
  const openableEventGroups = useMemo(
    () => getOrganizerDemoResults<Race, EventGroup>(
      eventGroups,
      (race) => race.racebook_preview_is_visible !== false,
    ),
    [eventGroups],
  );
  const upcomingRace = useMemo(() => {
    if (onboardingMode) return null;
    const favorites: UpcomingRaceCandidate[] = openableEventGroups
      .filter((event) => favoriteEventIds.includes(event.id))
      .map((event) => ({
        source: 'favorite',
        eventId: event.id,
        name: event.name,
        date: getCatalogEventNextStartDate(event),
      }));
    // Favorites only: the runner can favorite the race they take part in, whereas a
    // merely viewed race (the demo, a browsed event) says nothing about their plans.
    return findUpcomingRace(favorites);
  }, [favoriteEventIds, onboardingMode, openableEventGroups, todayKey]);
  const listRows = useMemo<CatalogRow[]>(() => {
    const rows: CatalogRow[] = isGuidedLivretMode
      ? visibleEventGroups.map((event) => ({ kind: 'event', id: event.id, event }))
      : flattenCatalogGroups(groupCatalogEventsByMonth(visibleEventGroups, locale));
    return upcomingRace ? [{ kind: 'upcoming', id: '__upcoming__' }, ...rows] : rows;
  }, [isGuidedLivretMode, locale, upcomingRace, visibleEventGroups]);
  const listRef = useRef<FlatList<CatalogRow>>(null);
  // Tapping the already active Races tab scrolls back to the top.
  useScrollToTop(listRef);

  function handleOpenUpcomingRace() {
    if (!upcomingRace) return;
    const { candidate } = upcomingRace;
    const event = candidate.eventId
      ? openableEventGroups.find((item) => item.id === candidate.eventId) ?? null
      : null;
    const raceId = event?.races.find((race) => isRaceRacebookAvailable(event, race))?.id;
    if (raceId) {
      void prefetchRacebookSponsors(raceId);
      router.push({ pathname: '/(app)/race/[id]/racebook', params: { id: raceId } });
      return;
    }
    if (event) setSelectedEvent(event);
  }
  const isRacebookSearchReady = isRacebookOnboardingSearchReady(nameFilter);
  const racebookOnboardingSelectionMethod = isRacebookSearchReady ? 'search' : 'browse';

  function captureRacebookOnboardingSearch() {
    if (!isGuidedLivretMode || !isRacebookSearchReady) return;

    const normalizedQuery = normalizeRacebookOnboardingSearch(nameFilter);
    if (lastTrackedRacebookSearchRef.current === normalizedQuery) return;

    lastTrackedRacebookSearchRef.current = normalizedQuery;
    captureAnalyticsEvent('racebook onboarding search performed', {
      onboarding_kind: onboardingMode,
      query_length: normalizedQuery.length,
      result_event_count: racebookOnboardingEventGroups.length,
      result_racebook_count: racebookOnboardingEventGroups.reduce(
        (count, event) => count + event.races.length,
        0,
      ),
    });
  }

  const eventsWithUnreadUpdates = useMemo(
    () =>
      new Set(
        eventUpdateRefs
          .filter((update) => !readUpdateIds.has(update.id))
          .map((update) => update.event_id),
      ),
    [eventUpdateRefs, readUpdateIds],
  );

  // Every row has a computed height, so the list can jump to dates it never rendered.
  const listLayout = useMemo(() => {
    const viewport = { width: windowWidth, fontScale };
    const now = new Date();
    const nameLines = new Map<string, 1 | 2>();
    let monthDate: Date | null = null;
    const rows = listRows.map((row): ScrubberRow => {
      if (row.kind === 'upcoming') return { height: upcomingRowHeight, date: null };
      if (row.kind === 'month') {
        const [year, month] = row.key.split('-').map(Number);
        monthDate = new Date(year, month - 1, 1);
        return {
          height: CATALOG_ROW_GAP + getCatalogMonthHeaderHeight(fontScale),
          date: monthDate,
          isMonthHeader: true,
        };
      }
      const { event } = row;
      const card = getCatalogCardLayout({
        name: event.name,
        badges: [
          event.races.some((race) => isRaceRacebookAvailable(event, race)) ? t.catalog.livretAvailableBadge : null,
          isDemoRaceEventId(event.id) ? t.catalog.demoBadge : null,
        ].filter((label): label is string => label !== null),
        hasNewBadge: eventsWithUnreadUpdates.has(event.id),
        hasMeta: Boolean(
          formatCatalogLocation(event.location) || event.race_date || event.races.some((race) => race.race_date),
        ),
        hasSupportLine: getCatalogFormatName(event) !== null,
      }, viewport);
      nameLines.set(event.id, card.nameLines);
      return {
        height: CATALOG_ROW_GAP + card.height,
        date: getCatalogEventNextStartDate(event, now),
        favoriteName: favoriteEventIds.includes(event.id) ? event.name : undefined,
      };
    });
    return { nameLines, scrubber: buildScrubberLayout(rows, LIST_PADDING_TOP + stickyHeaderHeight) };
  }, [eventsWithUnreadUpdates, favoriteEventIds, fontScale, listRows, stickyHeaderHeight, t.catalog.demoBadge, t.catalog.livretAvailableBadge, upcomingRowHeight, windowWidth]);
  const getItemLayout = useCallback((_data: ArrayLike<CatalogRow> | null | undefined, index: number) => ({
    index,
    length: listLayout.scrubber.rows[index]?.height ?? 0,
    offset: listLayout.scrubber.offsets[index] ?? listLayout.scrubber.end,
  }), [listLayout]);
  const scrubberGeometry = useMemo(() => ({
    maxOffset: listLayout.scrubber.end + CATALOG_ROW_GAP + LIST_FOOTER_HEIGHT + LIST_PADDING_BOTTOM - listViewportHeight,
    trackTop: stickyHeaderHeight + SCRUBBER_TRACK_INSET,
    trackBottom: listViewportHeight - SCRUBBER_TRACK_INSET,
  }), [listLayout, listViewportHeight, stickyHeaderHeight]);
  const showDateScrubber = !onboardingMode
    && listViewportHeight > 0
    && scrubberGeometry.trackBottom - scrubberGeometry.trackTop > 160
    && scrubberGeometry.maxOffset > listViewportHeight * SCRUBBER_MIN_SCREENS
    && countMonths(listLayout.scrubber) > 1;
  const handleScrubTo = useCallback((offset: number) => {
    listRef.current?.scrollToOffset({ offset, animated: false });
  }, []);
  const handleScrubEnd = useCallback((from: Date | null, to: Date | null) => {
    const toMonth = (date: Date | null) => (
      date ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}` : undefined
    );
    captureAnalyticsEvent('catalog date scrubber used', { from_month: toMonth(from), to_month: toMonth(to) });
  }, []);

  const advancedFiltersCount = useMemo(
    () =>
      [distanceMinFilter, distanceMaxFilter, dateMinFilter, dateMaxFilter].filter(
        (value) => value.trim().length > 0,
      ).length,
    [dateMaxFilter, dateMinFilter, distanceMaxFilter, distanceMinFilter],
  );
  const activeFiltersCount = advancedFiltersCount + (quickFilter === 'all' ? 0 : 1);
  const listContentStyle = useMemo(
    () => [
      styles.list,
      {
        paddingBottom: LIST_PADDING_BOTTOM,
        paddingTop: LIST_PADDING_TOP,
      },
      listRows.length === 0 && styles.listEmpty,
    ],
    [listRows.length],
  );
  // Same label as the card: the span of a multi-day event, else its single date.
  const selectedEventDate = selectedEvent
    ? formatCatalogEventDateRange(selectedEvent.races.map((race) => race.race_date), locale)
      ?? formatEventDate(selectedEvent.race_date, locale)
    : null;
  const selectedEventMeta = selectedEvent
    ? [formatCatalogLocation(selectedEvent.location), selectedEventDate].filter(Boolean).join(' • ')
    : null;
  const selectedEventImage = selectedEvent ? getEventImageUrl(selectedEvent) : null;
  const selectedEventDistanceRange = selectedEvent ? getEventDistanceRange(selectedEvent.races, locale) : null;
  const selectedFormatsLabel = selectedEvent
    ? selectedEvent.races.length === 1
      ? t.catalog.singleFormatLabel
      : t.catalog.multipleFormatsLabel.replace('{count}', String(selectedEvent.races.length))
    : null;
  // Read from the whole event: the open sheet may only hold the formats kept by a distance filter.
  const selectedCatalogEvent = selectedEvent
    ? eventGroups.find((event) => event.id === selectedEvent.id) ?? selectedEvent
    : null;
  const canRequestSelectedRacebook = selectedCatalogEvent !== null
    && !onboardingMode
    && selectedCatalogEvent.id !== '__orphans__'
    && !isDemoRaceEventId(selectedCatalogEvent.id)
    && !organizerEventIds.has(selectedCatalogEvent.id)
    && canRequestRacebook(
      selectedCatalogEvent.races,
      selectedCatalogEvent.race_date,
      (race) => isRaceRacebookAvailable(selectedCatalogEvent, race),
    );
  const selectedFormatsCote = selectedFormatsLabel ? splitCountLabel(selectedFormatsLabel) : null;

  function resetFilters() {
    setDistanceMinFilter('');
    setDistanceMaxFilter('');
    setDateMinFilter('');
    setDateMaxFilter('');
    setQuickFilter('all');
  }

  // A search or a filter is active: an empty list means "no match", not "empty catalogue".
  const hasSearchCriteria = nameFilter.trim().length > 0 || activeFiltersCount > 0 || place !== null;
  function clearSearchCriteria() {
    setNameFilter('');
    resetFilters();
    if (place) applyPlace(null);
  }

  function applyPlace(next: CatalogPlace | null) {
    setSavedPlace(next);
    setPlaceOpen(false);
    void saveCatalogPlace(next);
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
    // The radius only: the town says where the runner lives.
    if (next) captureAnalyticsEvent('catalog place selected', { radius_km: next.radiusKm });
  }

  function changeView(next: CatalogView) {
    setChosenView(next);
    quickReturn.reveal();
    if (next === 'map') {
      captureAnalyticsEvent('catalog map opened', { event_count: visibleEventGroups.length, has_place: place !== null });
    }
  }

  function getProximity(eventId: string) {
    const distanceKm = around.distanceKmById.get(eventId);
    if (distanceKm === undefined) return null;
    if (isNearby(distanceKm)) return { label: explore.distanceNearby, spoken: explore.distanceNearbyA11y };
    const label = explore.distanceAway.replace('{km}', String(Math.round(distanceKm)));
    return { label, spoken: label };
  }

  const locatedCount = place ? visibleEventGroups.length : visibleEventGroups.length - around.unlocatedCount;
  const resultCountText = place
    ? (locatedCount === 1 ? explore.aroundOne : explore.aroundMany)
      .replace('{count}', String(locatedCount))
      .replace('{km}', String(place.radiusKm))
      .replace('{ofTown}', () => formatOfTown(place.label, locale))
    : view === 'map'
      ? (locatedCount === 1 ? explore.onMapOne : explore.onMapMany).replace('{count}', String(locatedCount))
      : null;
  const unlocatedText = around.unlocatedCount > 0
    ? (around.unlocatedCount === 1 ? explore.unlocatedOne : explore.unlocatedMany)
      .replace('{count}', String(around.unlocatedCount))
    : null;

  // Stable row callbacks: the memoized catalog rows only re-render when their
  // own data changes, while presses still reach the latest handlers.
  const rowHandlersRef = useRef<{ toggle: (eventId: string) => void; open: (event: EventGroup) => void } | null>(null);
  const handleRowToggleFavorite = useCallback((eventId: string) => rowHandlersRef.current?.toggle(eventId), []);
  const handleRowOpenFormats = useCallback((event: EventGroup) => rowHandlersRef.current?.open(event), []);

  useEffect(() => {
    rowHandlersRef.current = {
      toggle: (eventId) => { void handleToggleFavorite(eventId); },
      open: (event) => {
        if (onboardingMode === 'supporter') {
          // The Livret supporter covers the whole edition: open it directly, no format sheet.
          captureRacebookOnboardingSearch();
          const guideRace = event.races.find((race) => isRaceRacebookAvailable(event, race)) ?? event.races[0];
          if (guideRace) openOnboardingSupporterGuide(event, guideRace, racebookOnboardingSelectionMethod);
          return;
        }
        if (onboardingMode === 'racebook') {
          captureRacebookOnboardingSearch();
          captureAnalyticsEvent('racebook onboarding race selected', {
            onboarding_kind: 'racebook',
            event_id: event.id,
            event_name: event.name,
            query_length: normalizeRacebookOnboardingSearch(nameFilter).length,
            racebook_count: event.races.length,
            selection_method: racebookOnboardingSelectionMethod,
          });
        }
        setSelectedEvent(event);
      },
    };
  });

  /** The heart is on the event; the season needs a format, so it is asked once, right after. */
  async function syncSeasonAfterFavorite(eventId: string, isFavorite: boolean, fromEventSheet: boolean) {
    const event = eventGroups.find((group) => group.id === eventId)
      ?? (selectedEvent?.id === eventId ? selectedEvent : null);
    if (!event || isDemoRaceEventId(eventId)) return;
    try {
      const raceIds = event.races.map((race) => race.id);
      if (!isFavorite) {
        const { data } = await supabase.auth.getSession();
        if (data.session) await deleteInterestedRows(data.session.user.id, raceIds);
        return;
      }
      const seasonEvent: FavoriteDistanceEvent = {
        id: event.id,
        name: event.name,
        location: event.location,
        race_date: event.race_date,
        races: event.races.map((race) => ({ ...race, race_date: race.race_date ?? event.race_date, elevation_loss_m: null })),
      };
      if (listOpenFormats(seasonEvent).length < 2 || (await hasChosenFormat(raceIds))) return;
      // iOS cannot open a modal while the event sheet is still closing.
      if (fromEventSheet) await new Promise((resolve) => setTimeout(resolve, SHEET_CLOSE_DELAY_MS));
      setDistanceEvent(seasonEvent);
      setDistanceSheetVisible(true);
    } catch (error) {
      console.warn('Unable to update the season after a favorite.', error);
    }
  }

  async function handleToggleFavorite(eventId: string) {
    const previousFavoriteIds = favoriteEventIds;
    const wasFavorite = favoriteEventIds.includes(eventId);
    const nextFavoriteIds = wasFavorite
      ? favoriteEventIds.filter((currentId) => currentId !== eventId)
      : [eventId, ...favoriteEventIds];
    const storage = isAccountSession ? 'account' : 'local';

    setFavoriteEventIds(nextFavoriteIds);
    void lightHaptic();

    try {
      // A guest keeps favorites on the device (synced to the account later); no account wall.
      const savedFavoriteIds = isAccountSession
        ? await saveRaceFavoriteEventIds(nextFavoriteIds)
        : await saveGuestFavoriteEventIds(nextFavoriteIds);
      setFavoriteEventIds(savedFavoriteIds);

      const isNowFavorite = savedFavoriteIds.includes(eventId);
      if (isNowFavorite !== wasFavorite) {
        const showGuestHint = storage === 'local' && isNowFavorite && (await consumeGuestFavoriteHint());
        setToast({
          message: showGuestHint
            ? t.catalog.guestFavoriteSaved
            : locale === 'fr'
              ? (isNowFavorite ? 'Course ajoutée aux favoris' : 'Course retirée des favoris')
              : (isNowFavorite ? 'Race added to favorites' : 'Race removed from favorites'),
        });
        const favoriteEvent =
          eventGroups.find((event) => event.id === eventId)
          ?? (selectedEvent?.id === eventId ? selectedEvent : null);
        captureAnalyticsEvent('race favorite updated', {
          event_id: eventId,
          event_name: favoriteEvent?.name,
          action: isNowFavorite ? 'added' : 'removed',
          favorite_count: savedFavoriteIds.length,
          storage,
        });
      }

      if (!wasFavorite && isNowFavorite) {
        setSelectedEvent((current) => (current?.id === eventId ? null : current));
      }
      void syncSeasonAfterFavorite(eventId, isNowFavorite, selectedEvent?.id === eventId);
    } catch {
      setFavoriteEventIds(previousFavoriteIds);
      setToast({
        message: locale === 'fr' ? 'Erreur réseau lors de la mise à jour du favori' : 'Network error while updating the favorite',
        retryEventId: eventId,
        tone: 'error',
      });
    }
  }

  useEffect(() => {
    if (!selectedEvent) {
      setSelectedEventUpdates([]);
      setUpdatesExpanded(false);
      setUpdatesLoadingMore(false);
      setUpdatesLoadedEventId(null);
      return;
    }

    setSelectedEventUpdates(selectedEvent.updatesPreview);
    setUpdatesExpanded(false);
    setUpdatesLoadingMore(false);
    setUpdatesLoadedEventId(
      selectedEvent.updatesPreview.length < ORGANIZER_UPDATES_PREVIEW_LIMIT ? selectedEvent.id : null
    );
  }, [selectedEvent]);

  useEffect(() => {
    const openingKey = selectedEventIdParam ? `${selectedEventIdParam}|${sheetNonceParam ?? ''}` : null;
    if (!selectedEventIdParam || openingEventFromParamRef.current === openingKey) {
      return;
    }

    const matchingEvent = openableEventGroups.find((event) => event.id === selectedEventIdParam) ?? null;
    if (!matchingEvent) {
      return;
    }

    openingEventFromParamRef.current = openingKey;
    setSelectedEvent(matchingEvent);
  }, [openableEventGroups, selectedEventIdParam, sheetNonceParam]);

  useEffect(() => {
    if (!selectedRaceSlugParam || openingEventFromParamRef.current === `slug:${selectedRaceSlugParam}`) return;
    const matchingEvent = openableEventGroups.find((event) =>
      event.races.some((race) => race.slug === selectedRaceSlugParam),
    );
    if (!matchingEvent) return;
    openingEventFromParamRef.current = `slug:${selectedRaceSlugParam}`;
    setSelectedEvent(matchingEvent);
  }, [openableEventGroups, selectedRaceSlugParam]);

  useEffect(() => {
    if (!selectedEvent || !selectedUpdateIdParam) return;
    if (selectedEventUpdates.some((update) => update.id === selectedUpdateIdParam)) return;
    if (updatesLoadedEventId === selectedEvent.id || updatesLoadingMore) return;

    void handleViewAllUpdates(false);
  }, [selectedEvent, selectedEventUpdates, selectedUpdateIdParam, updatesLoadedEventId, updatesLoadingMore]);

  useEffect(() => {
    if (!selectedEvent) return;

    const refreshedEvent = organizerDemoEventGroups.find((event) => event.id === selectedEvent.id)
      ?? openableEventGroups.find((event) => event.id === selectedEvent.id)
      ?? null;
    if (!refreshedEvent) {
      setSelectedEvent(null);
      return;
    }
    if (refreshedEvent !== selectedEvent) setSelectedEvent(refreshedEvent);
  }, [openableEventGroups, organizerDemoEventGroups, selectedEvent]);

  const visibleSelectedEventUpdates = useMemo(() => {
    const visible = updatesExpanded
      ? selectedEventUpdates
      : selectedEventUpdates.slice(0, 1);
    if (!selectedUpdateIdParam) return visible;

    const targetedUpdate = selectedEventUpdates.find((update) => update.id === selectedUpdateIdParam);
    if (!targetedUpdate) return visible;
    if (!updatesExpanded) return [targetedUpdate];
    return [targetedUpdate, ...visible.filter((update) => update.id !== targetedUpdate.id)];
  }, [selectedEventUpdates, selectedUpdateIdParam, updatesExpanded]);

  useEffect(() => {
    if (!selectedEvent || !currentUserId) return;

    const unreadIds = visibleSelectedEventUpdates
      .map((update) => update.id)
      .filter((updateId) => !readUpdateIds.has(updateId));
    if (unreadIds.length === 0) return;

    let cancelled = false;
    void markRaceEventUpdatesRead(currentUserId, unreadIds)
      .then(() => {
        if (cancelled) return;
        setReadUpdateIds((current) => new Set([...current, ...unreadIds]));
      })
      .catch((caught) => console.warn('Unable to mark race event updates as read.', caught));

    return () => {
      cancelled = true;
    };
  }, [currentUserId, readUpdateIds, selectedEvent, visibleSelectedEventUpdates]);

  const canLoadMoreUpdates =
    Boolean(selectedEvent) &&
    !updatesExpanded &&
    (selectedEventUpdates.length > 1 || updatesLoadedEventId !== selectedEvent?.id);

  async function handleViewAllUpdates(expand = true) {
    if (!selectedEvent) return;
    if (updatesLoadedEventId === selectedEvent.id) {
      setUpdatesExpanded(expand);
      return;
    }

    setUpdatesLoadingMore(true);

    try {
      const updates = await fetchRaceEventUpdates(selectedEvent.id);
      setSelectedEventUpdates(sortRaceEventUpdates(updates));
      setUpdatesExpanded(expand);
      setUpdatesLoadedEventId(selectedEvent.id);
    } catch (caught) {
      Alert.alert(
        locale === 'fr' ? 'Impossible de charger l’historique' : 'Unable to load update history',
        caught instanceof Error ? caught.message : t.common.error,
      );
    } finally {
      setUpdatesLoadingMore(false);
    }
  }

  if (loading) {
    return (
      <View style={styles.container}>
        {showLoadingSkeleton ? (
          <View
            accessibilityLabel={t.common.loading}
            accessibilityRole="progressbar"
            style={[styles.loadingSkeleton, { paddingTop: insets.top + ROOT_HEADER_EXPANDED_BODY_HEIGHT + 16 }]}
          >
            <CatalogLoadingCard />
            <CatalogLoadingCard />
          </View>
        ) : null}
        <RootCollapsibleHeader
          helpAction={rootHelpAction}
          icon="trail-sign-outline"
          scrollY={scrollY}
          title={locale === 'fr' ? 'Courses' : 'Races'}
          topInset={insets.top}
        />
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.container}>
        <ErrorState
          title={t.catalog.loadError}
          retryLabel={t.common.retry}
          onRetry={() => {
              setError(null);
              setLoading(true);
              fetchEvents();
          }}
          style={[styles.container, { paddingTop: insets.top + ROOT_HEADER_EXPANDED_BODY_HEIGHT }]}
        />
        <RootCollapsibleHeader
          helpAction={rootHelpAction}
          icon="trail-sign-outline"
          scrollY={scrollY}
          title={locale === 'fr' ? 'Courses' : 'Races'}
          topInset={insets.top}
        />
      </View>
    );
  }

  // The header above keeps the height the list scroll gave it (expanded at the top, compact below).
  const mapFiltersPaddingTop = scrollY.interpolate({
    inputRange: [0, ROOT_HEADER_EXPANDED_BODY_HEIGHT - ROOT_HEADER_COMPACT_BODY_HEIGHT],
    outputRange: [insets.top + ROOT_HEADER_EXPANDED_BODY_HEIGHT + 8, insets.top + ROOT_HEADER_COMPACT_BODY_HEIGHT + 8],
    extrapolate: 'clamp',
  });
  const handleMapOpenEvent = (event: EventGroup) => {
    captureAnalyticsEvent('catalog map event opened', { event_id: event.id, event_name: event.name });
    handleRowOpenFormats(event);
  };
  const renderMapEvent = (event: EventGroup) => (
    <CatalogEventRow
      event={event}
      variant="catalog"
      demoBadgeLabel={isDemoRaceEventId(event.id) ? t.catalog.demoBadge : null}
      locale={locale}
      viewFormatsLabel={t.catalog.viewFormats}
      singleFormatLabel={t.catalog.singleFormatLabel}
      multipleFormatsLabel={t.catalog.multipleFormatsLabel}
      chooseFormatHint={t.catalog.chooseFormatHint}
      showChooseFormatHint={false}
      favoriteLabel={locale === 'fr' ? 'Ajouter cette course aux favoris' : 'Add this race to favorites'}
      unfavoriteLabel={locale === 'fr' ? 'Retirer cette course des favoris' : 'Remove this race from favorites'}
      isFavorite={favoriteEventIds.includes(event.id)}
      allowOptimisticFavoriteToggle
      hasNewUpdate={eventsWithUnreadUpdates.has(event.id)}
      racebookAvailableLabel={
        event.races.some((race) => isRaceRacebookAvailable(event, race))
          ? t.catalog.livretAvailableBadge
          : null
      }
      onToggleFavoriteEvent={handleRowToggleFavorite}
      onOpenEvent={handleMapOpenEvent}
    />
  );
  // Shown in the sticky header of the list and above the map.
  const filtersCard = (
    <View style={styles.filtersCard}>
      <Field
        variant="search"
        compact
        accessibilityLabel={t.catalog.searchPlaceholder}
        leading={<Ionicons name="search" size={18} color={Colors.textMuted} />}
        value={nameFilter}
        onChangeText={(value) => {
          setNameFilter(value);
          lastTrackedRacebookSearchRef.current = null;
        }}
        onSubmitEditing={captureRacebookOnboardingSearch}
        placeholder={t.catalog.searchPlaceholder}
        returnKeyType="search"
        trailing={nameFilter ? (
          <TouchableOpacity
            accessibilityLabel={locale === 'fr' ? 'Effacer la recherche' : 'Clear search'}
            accessibilityRole="button"
            hitSlop={8}
            onPress={() => setNameFilter('')}
            style={styles.clearSearchButton}
          >
            <Ionicons name="close-circle" size={20} color={Colors.textMuted} />
          </TouchableOpacity>
        ) : null}
      />
      <ScrollView
        horizontal
        contentContainerStyle={styles.quickFiltersContent}
        showsHorizontalScrollIndicator={false}
      >
        {onboardingMode ? null : (
          <ChoiceChip
            variant="pill"
            accessibilityLabel={place ? `${explore.placeChipA11y} : ${place.label}, ${place.radiusKm} km` : explore.placeChipA11y}
            icon={<Ionicons name="location-outline" size={15} color={place ? Colors.textOnBrand : Colors.textSecondary} />}
            label={place ? `${place.label} · ${place.radiusKm} km` : explore.placeChip}
            onPress={() => setPlaceOpen(true)}
            selected={place !== null}
            testID="catalog-place-chip"
            trailing={place ? (
              <Pressable
                accessibilityLabel={explore.placeClear}
                accessibilityRole="button"
                hitSlop={12}
                onPress={() => applyPlace(null)}
                testID="catalog-place-clear"
              >
                <Ionicons name="close" size={16} color={Colors.textOnBrand} />
              </Pressable>
            ) : null}
          />
        )}
        <ChoiceChip
          variant="pill"
          accessibilityLabel={advancedFiltersCount > 0
            ? `${t.catalog.filters} (${advancedFiltersCount})`
            : t.catalog.filters}
          icon={(
            <Ionicons
              name="options-outline"
              size={15}
              color={advancedFiltersCount > 0 ? Colors.textOnBrand : Colors.textSecondary}
            />
          )}
          label={advancedFiltersCount > 0
            ? `${t.catalog.filters} (${advancedFiltersCount})`
            : t.catalog.filters}
          onPress={() => setFiltersOpen(true)}
          selected={advancedFiltersCount > 0}
        />
        {QUICK_CATALOG_FILTERS.map((filter) => {
          const active = quickFilter === filter.key;
          return (
            <ChoiceChip
              variant="pill"
              key={filter.key}
              kind={filter.key === 'favorites' ? 'favorite' : 'value'}
              label={locale === 'fr' ? filter.fr : filter.en}
              onPress={() => setQuickFilter(active ? 'all' : filter.key)}
              selected={active}
            />
          );
        })}
      </ScrollView>
      {resultCountText ? (
        <Text accessibilityLiveRegion="polite" style={styles.resultCount}>
          {[resultCountText, unlocatedText].filter(Boolean).join(' · ')}
        </Text>
      ) : null}
    </View>
  );

  return (
    <>
      <FlatList
        ref={listRef}
        // Kept mounted under the map: coming back finds the same scroll position.
        accessibilityElementsHidden={view === 'map'}
        importantForAccessibility={view === 'map' ? 'no-hide-descendants' : 'auto'}
        style={styles.listSurface}
        data={listRows}
        keyExtractor={(item) => item.id}
        getItemLayout={getItemLayout}
        onLayout={(event) => setListViewportHeight(event.nativeEvent.layout.height)}
        contentContainerStyle={listContentStyle}
        onScroll={quickReturn.onScroll}
        scrollEventThrottle={16}
        // The date scrubber takes the indicator's place on the right edge.
        showsVerticalScrollIndicator={!showDateScrubber}
        stickyHeaderIndices={[0]}
        refreshControl={
          <RefreshControl
            progressViewOffset={Math.max(insets.top + ROOT_HEADER_EXPANDED_BODY_HEIGHT, stickyHeaderHeight + 8)}
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              fetchEvents();
            }}
            tintColor={Colors.brandPrimary}
          />
        }
        ListHeaderComponent={
          <Animated.View
            onLayout={(event) => {
              const height = event.nativeEvent.layout.height;
              setStickyHeaderHeight((current) => (Math.abs(current - height) < 1 ? current : height));
            }}
            style={[
              styles.listHeader,
              { paddingTop: insets.top + ROOT_HEADER_COMPACT_BODY_HEIGHT },
              { transform: [{ translateY: stickyHeaderTranslateY }] },
            ]}
          >
            {filtersCard}

          </Animated.View>
        }
        ListEmptyComponent={
          <EmptyState
            description={
              isGuidedLivretMode
                ? isRacebookSearchReady
                  ? t.onboarding.tours.searchRacebookEmptyBody
                  : t.onboarding.tours.searchRacebookBody
                : hasSearchCriteria
                  ? (place ? explore.noMatchAround : t.catalog.noMatchSubtitle)
                  : t.catalog.noCatalogSubtitle
            }
            actionLabel={!isGuidedLivretMode && hasSearchCriteria ? t.catalog.noMatchReset : undefined}
            onActionPress={!isGuidedLivretMode && hasSearchCriteria ? clearSearchCriteria : undefined}
            icon={
              <Ionicons
                name={isGuidedLivretMode || hasSearchCriteria ? 'search-outline' : 'map-outline'}
                size={32}
                color={Colors.brandPrimary}
              />
            }
            style={styles.emptyState}
            title={
              isGuidedLivretMode
                ? isRacebookSearchReady
                  ? t.onboarding.tours.searchRacebookEmptyTitle
                  : t.onboarding.tours.searchRacebookTitle
                : hasSearchCriteria
                  ? t.catalog.noMatchTitle
                  : t.catalog.noCatalogTitle
            }
          />
        }
        initialNumToRender={6}
        maxToRenderPerBatch={4}
        windowSize={9}
        // Clipping hides the children of the lone empty-state box on Android: keep it for real lists only.
        removeClippedSubviews={Platform.OS === 'android' && listRows.length > 0}
        renderItem={({ item: row, index }) => {
          const rowStyle = [styles.row, { height: listLayout.scrubber.rows[index]?.height }];
          if (row.kind === 'upcoming') {
            if (!upcomingRace) return null;
            const { daysUntil, candidate } = upcomingRace;
            const title = daysUntil === 0
              ? t.catalog.upcomingRaceToday
              : daysUntil === 1
                ? t.catalog.upcomingRaceTomorrow
                : t.catalog.upcomingRaceInDays.replace('{days}', String(daysUntil));
            return (
              <View
                onLayout={(event) => setUpcomingRowHeight(event.nativeEvent.layout.height)}
                style={styles.row}
              >
                <TopoCard surface="cream" style={styles.upcomingCard} testID="catalog-upcoming-race">
                  <View style={styles.upcomingCopy}>
                    <Text style={styles.upcomingTitle}>{title}</Text>
                    <Text numberOfLines={2} style={styles.upcomingName}>{candidate.name}</Text>
                  </View>
                  <Button onPress={handleOpenUpcomingRace}>{t.catalog.openRacebook}</Button>
                </TopoCard>
              </View>
            );
          }
          if (row.kind === 'month') {
            return (
              <View style={rowStyle}>
                <Text accessibilityRole="header" numberOfLines={1} style={styles.monthHeader}>{row.label}</Text>
              </View>
            );
          }
          const event = row.event;
          return (
          <View style={rowStyle}>
          <CatalogEventRow
            event={event}
            variant="catalog"
            nameLines={listLayout.nameLines.get(event.id)}
            demoBadgeLabel={isDemoRaceEventId(event.id) ? t.catalog.demoBadge : null}
            locale={locale}
            viewFormatsLabel={t.catalog.viewFormats}
            singleFormatLabel={t.catalog.singleFormatLabel}
            multipleFormatsLabel={t.catalog.multipleFormatsLabel}
            chooseFormatHint={t.catalog.chooseFormatHint}
            showChooseFormatHint={false}
            favoriteLabel={locale === 'fr' ? 'Ajouter cette course aux favoris' : 'Add this race to favorites'}
            unfavoriteLabel={locale === 'fr' ? 'Retirer cette course des favoris' : 'Remove this race from favorites'}
            isFavorite={favoriteEventIds.includes(event.id)}
            allowOptimisticFavoriteToggle
            hasNewUpdate={eventsWithUnreadUpdates.has(event.id)}
            racebookAvailableLabel={
              event.races.some((race) => isRaceRacebookAvailable(event, race))
                ? t.catalog.livretAvailableBadge
                : null
            }
            onToggleFavoriteEvent={handleRowToggleFavorite}
            onOpenEvent={handleRowOpenFormats}
            proximityLabel={getProximity(event.id)?.label}
            proximityAccessibilityLabel={getProximity(event.id)?.spoken}
          />
          </View>
          );
        }}
        ListFooterComponent={<View style={styles.listFooterSpacing} />}
      />

      {showDateScrubber ? (
        <CatalogDateScrubber
          geometry={scrubberGeometry}
          layout={listLayout.scrubber}
          locale={locale}
          onScrollTo={handleScrubTo}
          onScrubEnd={handleScrubEnd}
          scrollY={scrollY}
          undatedLabel={locale === 'fr' ? 'Sans date' : 'No date'}
        />
      ) : null}
      {view === 'map' ? (
        <View style={styles.mapScreen}>
          <Animated.View style={[styles.mapFilters, { paddingTop: mapFiltersPaddingTop }]}>
            {filtersCard}
          </Animated.View>
          <CatalogMapView
            events={visibleEventGroups}
            favoriteEventIds={favoriteEventIds}
            onOpenMarker={(eventCount) => captureAnalyticsEvent('catalog map marker opened', { event_count: eventCount })}
            place={place}
            renderEvent={renderMapEvent}
            retryLabel={t.common.retry}
            text={explore}
          />
        </View>
      ) : null}
      {!onboardingMode ? <CatalogViewToggle onChange={changeView} text={explore} view={view} /> : null}

      <RootCollapsibleHeader
        helpAction={rootHelpAction}
        hideProgress={quickReturn.hideProgress}
        icon="trail-sign-outline"
        scrollY={scrollY}
        title={locale === 'fr' ? 'Courses' : 'Races'}
        topInset={insets.top}
      />

      {onboardingMode === 'plan' ? (
        <OnboardingGuideCard
          title={t.onboarding.tours.chooseRaceTitle}
          body={t.onboarding.tours.chooseRaceBody}
          skipLabel={t.onboarding.tours.skip}
          onSkip={() => void handleSkipGuidedCatalog()}
        />
      ) : null}
      {isGuidedLivretMode && !selectedEvent ? (
        // The race choice is required: pick a race, or use the Trail TST demo
        // when the reader has none yet. Skipping stays a soft secondary exit.
        <OnboardingGuideCard
          title={onboardingMode === 'supporter' ? t.onboarding.tours.pickSupporterRaceTitle : t.onboarding.tours.pickRaceTitle}
          body={
            publishedRacebookCount === 0
              ? t.onboarding.tours.noRacebookBody
              : onboardingDemoRace
                ? `${onboardingMode === 'supporter' ? t.onboarding.tours.pickSupporterRaceBody : t.onboarding.tours.pickRaceBody} ${t.onboarding.tours.demoRaceBody}`
                : onboardingMode === 'supporter' ? t.onboarding.tours.pickSupporterRaceBody : t.onboarding.tours.pickRaceBody
          }
          actionLabel={onboardingDemoRace ? t.onboarding.tours.demoRaceCta : undefined}
          actionKind="navigate"
          onAction={onboardingDemoRace
            ? () => (onboardingMode === 'supporter'
              ? openOnboardingSupporterGuide(onboardingDemoRace.event, onboardingDemoRace.race, 'demo_race')
              : openOnboardingRacebook(onboardingDemoRace.event, onboardingDemoRace.race, 'demo_race'))
            : undefined}
          skipLabel={t.onboarding.tours.skip}
          onSkip={() => void handleSkipGuidedCatalog()}
        />
      ) : null}

      <CatalogPlaceSheet
        onApply={applyPlace}
        onClose={() => setPlaceOpen(false)}
        place={place}
        text={explore}
        visible={placeOpen}
      />

      <CatalogFiltersModal
        visible={filtersOpen}
        text={t.catalog}
        distanceMin={distanceMinFilter}
        distanceMax={distanceMaxFilter}
        dateMin={dateMinFilter}
        dateMax={dateMaxFilter}
        onChangeDistanceMin={setDistanceMinFilter}
        onChangeDistanceMax={setDistanceMaxFilter}
        onChangeDateMin={setDateMinFilter}
        onChangeDateMax={setDateMaxFilter}
        onClose={() => setFiltersOpen(false)}
        onReset={resetFilters}
        locale={locale}
        datePickerUnavailableMessage={t.common.datePickerUnavailable}
      />

      <Modal
        visible={Boolean(selectedEvent)}
        animationType="slide"
        transparent
        onRequestClose={() => setSelectedEvent(null)}
      >
        <View style={styles.modalBackdrop}>
          <Pressable style={styles.sheetOverlay} onPress={() => setSelectedEvent(null)} />
          <SafeAreaView accessibilityViewIsModal style={styles.sheetCard}>
            <SheetHeader
              closeLabel={t.common.close}
              onClose={() => setSelectedEvent(null)}
              subtitle={selectedEventMeta}
              title={selectedEvent?.name ?? ''}
              trailing={selectedEvent ? (
                <View style={styles.sheetTrailing}>
                  {isDemoRaceEventId(selectedEvent.id) ? <StatusPill label={t.catalog.demoBadge} tone="neutral" /> : null}
                {isFavoritableEventId(selectedEvent.id) ? (
                <IconAction
                  accessibilityLabel={favoriteEventIds.includes(selectedEvent.id)
                    ? (locale === 'fr' ? 'Retirer cette course des favoris' : 'Remove this race from favorites')
                    : (locale === 'fr' ? 'Ajouter cette course aux favoris' : 'Add this race to favorites')}
                  accessibilityState={{ selected: favoriteEventIds.includes(selectedEvent.id) }}
                  icon={<HeartMark filled={favoriteEventIds.includes(selectedEvent.id)} size={22} />}
                  onPress={() => {
                    void handleToggleFavorite(selectedEvent.id);
                  }}
                  tone="brand"
                />
                ) : null}
                </View>
              ) : null}
            />

            {selectedEventImage ? (
              // Organizer images are often small logos: show them whole over a
              // blurred fill instead of stretching them into a pixelated banner.
              <View style={styles.sheetImage}>
                <Image blurRadius={18} source={{ uri: selectedEventImage }} style={StyleSheet.absoluteFill} resizeMode="cover" />
                <Image source={{ uri: selectedEventImage }} style={StyleSheet.absoluteFill} resizeMode="contain" />
              </View>
            ) : null}

            <View style={styles.eventSummaryRow}>
              {selectedFormatsCote ? (
                <Cote
                  accessibilityLabel={selectedFormatsLabel ?? undefined}
                  size="sm"
                  tone="primary"
                  unit={selectedFormatsCote.unit}
                  value={selectedFormatsCote.value}
                />
              ) : null}
              {selectedEventDistanceRange ? <Cote size="sm" tone="primary" value={selectedEventDistanceRange} /> : null}
            </View>

            {selectedEvent ? (() => {
              const guideOrganizerAccess = onboardingMode !== 'racebook' && organizerEventIds.has(selectedEvent.id);
              const guideRace = selectedEvent.races.find((race) => isRaceRacebookAvailable(selectedEvent, race))
                ?? selectedEvent.races.find((race) => isRaceRacebookAvailable(selectedEvent, race, guideOrganizerAccess));
              return guideRace ? (
                <TopoCard
                  accessibilityLabel={`${t.supporterGuide.shareTitle}. ${t.supporterGuide.shareSubtitle}`}
                  accessibilityRole="button"
                  onPress={() => {
                    const eventId = selectedEvent.id;
                    setSelectedEvent(null);
                    router.push({
                      pathname: '/(app)/courses/supporter-guide/[raceId]',
                      params: { raceId: guideRace.id, returnTo: 'catalog', eventId },
                    } as any);
                  }}
                  style={styles.supporterGuideButton}
                  variant="interactive"
                >
                  <View style={styles.supporterGuideRow}>
                    <Ionicons name="people-outline" size={20} color={Colors.brandPrimary} />
                    <View style={styles.supporterGuideCopy}>
                      <Text style={styles.supporterGuideButtonText}>{t.supporterGuide.shareTitle}</Text>
                      <Text style={styles.supporterGuideButtonHint}>{t.supporterGuide.shareSubtitle}</Text>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color={Colors.brandPrimary} />
                  </View>
                </TopoCard>
              ) : null;
            })() : null}

            {canRequestSelectedRacebook && selectedCatalogEvent ? (
              <RacebookRequestCard event={selectedCatalogEvent} />
            ) : (
              <Text style={styles.sheetHint}>{locale === 'fr' ? 'Choisis ta distance, puis ouvre son Livret coureur.' : 'Choose your distance, then open its Race Book.'}</Text>
            )}

            <ScrollView contentContainerStyle={styles.sheetContent}>
              {selectedEvent?.races.map((race) => {
                const racebookAvailable = canShowRacebook({
                  raceIsLive: race.is_live,
                  racebookIsLive: race.racebook_is_live,
                  racebookPreviewIsVisible: race.racebook_preview_is_visible,
                  hasOrganizerAccess: onboardingMode === 'racebook' ? false : organizerEventIds.has(selectedEvent.id),
                  hasAidStations: race.has_aid_stations,
                  hasRelayCourse: race.participation_mode === 'relay' || race.participation_mode === 'solo_and_relay',
                  eventOrganizerDetails: selectedEvent.organizer_details,
                  raceOrganizerDetails: race.organizer_details,
                });
                const ownedPlanId = ownedPlanIdsByRaceId[race.id];
                const racePast = isRacePast(race, selectedEvent.race_date);
                const showPlanAction = onboardingMode !== 'racebook' && race.elevation_gain_m !== null
                  && (!racePast || Boolean(ownedPlanId));
                // "Coming soon" is never promised for a finished format, nor while the
                // sheet invites the runner to ask the organizer for the RaceBook.
                const showRacebookAction = racebookAvailable || (!racePast && !canRequestSelectedRacebook);
                const startTime = readOrganizerStartTime(race.organizer_details);
                return <CatalogRaceRow
                  key={race.id}
                  title={getRaceShortLabel(race.name, selectedEvent.name)}
                  racebookActionDimmed={
                    organizerEventIds.has(selectedEvent.id) &&
                    race.racebook_is_live !== true
                  }
                  racebookActionLabel={
                    !showRacebookAction
                      ? undefined
                      : racebookAvailable ? t.catalog.racebookCta : (locale === 'fr' ? 'Bientôt disponible' : 'Coming soon')
                  }
                  racebookActionDisabled={!racebookAvailable}
                  onRacebookPressIn={() => {
                    void prefetchRacebookSponsors(race.id);
                  }}
                  onRacebookPress={() => {
                    void prefetchRacebookSponsors(race.id);
                    if (onboardingMode === 'racebook') {
                      captureRacebookOnboardingSearch();
                      openOnboardingRacebook(selectedEvent, race, racebookOnboardingSelectionMethod);
                      return;
                    }
                    setSelectedEvent(null);
                    router.push({
                      pathname: '/(app)/race/[id]/racebook',
                      params: { id: race.id },
                    });
                  }}
                  subtitle={`${formatDistance(race.distance_km, locale)} km · ${formatElevation(race.elevation_gain_m, locale)}${startTime ? ` · ${locale === 'fr' ? 'Départ' : 'Start'} ${startTime}` : ''}${race.id === selectedRaceIdParam ? (locale === 'fr' ? ' · Distance concernée' : ' · This distance') : ''}`}
                  cotes={[
                    { value: formatDistance(race.distance_km, locale), unit: 'km' },
                    race.elevation_gain_m === null
                      ? null
                      : { prefix: 'D+', value: String(Math.round(race.elevation_gain_m)), unit: 'm' },
                  ]}
                  detail={[
                    race.elevation_gain_m === null ? formatElevation(null, locale) : null,
                    startTime ? `${locale === 'fr' ? 'Départ' : 'Start'} ${startTime}` : null,
                    race.id === selectedRaceIdParam ? (locale === 'fr' ? 'Distance concernée' : 'This distance') : null,
                  ].filter(Boolean).join(' · ') || undefined}
                  planActionLabel={!showPlanAction
                    ? undefined
                    : ownedPlanId
                      ? (locale === 'fr' ? 'Voir mon plan' : 'View my plan')
                      : t.catalog.createPlan}
                  onPlanPress={!showPlanAction ? undefined : () => {
                    setSelectedEvent(null);
                    handleCreatePlan(race.id);
                  }}
                />;
              })}

              {visibleSelectedEventUpdates.length > 0 ? (
                <View style={styles.eventUpdatesSection}>
                  <View style={styles.eventUpdatesHeader}>
                    <Text style={styles.eventUpdatesTitle}>{t.catalog.organizerUpdatesTitle}</Text>
                    {canLoadMoreUpdates ? (
                      <TouchableOpacity
                        style={styles.eventUpdatesButton}
                        onPress={() => {
                          void handleViewAllUpdates();
                        }}
                        disabled={updatesLoadingMore}
                      >
                        <Text style={styles.eventUpdatesButtonText}>
                          {updatesLoadingMore ? t.catalog.organizerUpdatesLoading : t.catalog.organizerUpdatesViewAll}
                        </Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                  {visibleSelectedEventUpdates.map((update) => {
                    const raceName = update.race_id
                      ? selectedEvent?.races.find((race) => race.id === update.race_id)?.name ?? null
                      : null;
                    const isNew = !readUpdateIds.has(update.id);
                    return (
                      <View
                        key={update.id}
                        style={[
                          styles.eventUpdateCard,
                          update.id === selectedUpdateIdParam && styles.eventUpdateCardTargeted,
                        ]}
                      >
                        {raceName || isNew ? (
                          <View style={styles.eventUpdateMetaRow}>
                            {raceName ? <Text style={styles.eventUpdateScope}>{raceName}</Text> : null}
                            {isNew ? (
                              <StatusPill label="NEW" tone="brand" style={styles.newBadge} />
                            ) : null}
                          </View>
                        ) : null}
                        <Text style={styles.eventUpdateMessage}>{update.message}</Text>
                        {formatUpdateDate(update.created_at, locale) ? (
                          <Text style={styles.eventUpdateDate}>{formatUpdateDate(update.created_at, locale)}</Text>
                        ) : null}
                      </View>
                    );
                  })}
                </View>
              ) : null}

            </ScrollView>
          </SafeAreaView>
        </View>
      </Modal>
      <FavoriteDistanceSheet
        event={distanceEvent}
        locale={locale}
        onClose={() => setDistanceSheetVisible(false)}
        t={t}
        visible={distanceSheetVisible}
      />
      {toast ? (
        <BriefToast
          actionLabel={toast.retryEventId ? t.common.retry : undefined}
          bottom={Math.max(88, insets.bottom + 76)}
          message={toast.message}
          onAction={toast.retryEventId ? () => {
            const retryEventId = toast.retryEventId;
            setToast(null);
            if (retryEventId) void handleToggleFavorite(retryEventId);
          } : undefined}
          onDismiss={() => setToast(null)}
          tone={toast.tone}
        />
      ) : null}
    </>
  );
}

type CatalogEventRowProps = Omit<ComponentProps<typeof RaceEventSummaryCard<Race>>, 'event' | 'onToggleFavorite' | 'onOpenFormats'> & {
  event: EventGroup;
  onToggleFavoriteEvent: (eventId: string) => void;
  onOpenEvent: (event: EventGroup) => void;
};

/** One catalog row; memoized so scrolling and unrelated state changes skip unchanged cards. */
const CatalogEventRow = memo(function CatalogEventRow({ event, onToggleFavoriteEvent, onOpenEvent, ...cardProps }: CatalogEventRowProps) {
  const handleToggle = useCallback(() => onToggleFavoriteEvent(event.id), [event.id, onToggleFavoriteEvent]);
  const handleOpen = useCallback(() => onOpenEvent(event), [event, onOpenEvent]);
  return (
    <RaceEventSummaryCard
      {...cardProps}
      event={event}
      onToggleFavorite={isFavoritableEventId(event.id) ? handleToggle : undefined}
      onOpenFormats={handleOpen}
    />
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  loadingSkeleton: {
    flex: 1,
    gap: 12,
    paddingHorizontal: 16,
  },
  list: {
    padding: 16,
    backgroundColor: Colors.background,
  },
  // The gap lives in the row, not in the list: `getItemLayout` must account for it.
  row: {
    paddingTop: CATALOG_ROW_GAP,
  },
  listHeader: {
    gap: 16,
    backgroundColor: Colors.background,
    marginHorizontal: -16,
    paddingHorizontal: 16,
    paddingBottom: 16,
    zIndex: 2,
  },
  sheetTrailing: {
    alignItems: "center",
    flexDirection: "row",
    gap: 8,
  },
  monthHeader: {
    color: Colors.textSecondary,
    fontSize: 13,
    fontWeight: "700",
    letterSpacing: 0.4,
    lineHeight: CATALOG_MONTH_LINE_HEIGHT,
    marginTop: CATALOG_MONTH_MARGIN_TOP,
    textTransform: "uppercase",
  },
  upcomingCard: {
    gap: 12,
  },
  upcomingCopy: {
    gap: 2,
  },
  upcomingTitle: {
    color: Colors.brandPrimary,
    fontSize: 15,
    fontWeight: "700",
  },
  upcomingName: {
    color: Colors.textPrimary,
    fontSize: 14,
  },
  listFooterSpacing: {
    height: LIST_FOOTER_HEIGHT,
    marginTop: CATALOG_ROW_GAP,
  },
  filtersCard: {
    backgroundColor: Colors.background,
    gap: 8,
  },
  resultCount: {
    color: Colors.textSecondary,
    fontSize: 13,
  },
  mapScreen: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: Colors.background,
  },
  mapFilters: {
    paddingBottom: 10,
    paddingHorizontal: 16,
  },
  clearSearchButton: {
    width: 40,
    height: 40,
    marginRight: -10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  raceRequestButton: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.brandBorder,
    backgroundColor: Colors.brandSurface,
    paddingHorizontal: 11,
  },
  raceRequestButtonText: {
    color: Colors.brandPrimary,
    fontSize: 13,
    fontWeight: '700',
  },
  quickFiltersContent: {
    alignItems: 'center',
    gap: 6,
    paddingVertical: 2,
    paddingRight: 4,
  },
  // The list paints the screen background itself: a short empty state must not reveal the navigator's grey.
  listSurface: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  // Content-sized: a flex:1 chain here stretched the empty box over several screens.
  listEmpty: {
    backgroundColor: Colors.background,
  },
  emptyState: {
    marginTop: 8 + CATALOG_ROW_GAP,
  },
  eventSummaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: 14,
    rowGap: 4,
    flexWrap: 'wrap',
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(18, 24, 16, 0.24)',
  },
  sheetOverlay: {
    ...StyleSheet.absoluteFillObject,
  },
  sheetCard: {
    maxHeight: '82%',
    backgroundColor: Colors.background,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 24,
    gap: 14,
  },
  sheetImage: {
    width: '100%',
    height: 132,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surfaceSecondary,
    overflow: 'hidden',
  },
  sheetHint: {
    color: Colors.textSecondary,
    fontSize: 14,
    lineHeight: 19,
  },
  sheetContent: {
    gap: 10,
    paddingBottom: 12,
  },
  supporterGuideButton: { marginHorizontal: 20, marginBottom: 12 },
  supporterGuideRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  supporterGuideCopy: { flex: 1, gap: 2 },
  supporterGuideButtonText: { color: Colors.textPrimary, fontSize: 15, lineHeight: 20, fontWeight: '800' },
  supporterGuideButtonHint: { color: Colors.textSecondary, fontSize: 13, lineHeight: 18 },
  eventUpdatesSection: {
    gap: 10,
    marginTop: 8,
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.brandBorder,
    backgroundColor: Colors.brandSurface,
  },
  eventUpdatesHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'space-between',
  },
  eventUpdatesTitle: {
    color: Colors.textPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
  eventUpdatesButton: {
    backgroundColor: Colors.brandSurface,
    borderColor: Colors.brandBorder,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  eventUpdatesButtonText: {
    color: Colors.brandPrimary,
    fontSize: 12,
    fontWeight: '700',
  },
  eventUpdateCard: {
    gap: 6,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.brandBorder,
    backgroundColor: Colors.brandSurface,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  eventUpdateCardTargeted: {
    borderColor: Colors.brandPrimary,
    backgroundColor: Colors.brandSurface,
  },
  eventUpdateMetaRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'space-between',
  },
  eventUpdateScope: {
    color: Colors.brandPrimary,
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
  },
  formatSecondaryActionButtonDimmed: {
    borderColor: Colors.border,
    backgroundColor: Colors.surfaceSecondary,
  },
  formatSecondaryActionButtonTextDimmed: {
    color: Colors.textMuted,
  },
  newBadge: {
    alignSelf: 'center',
  },
  eventUpdateMessage: {
    color: Colors.textPrimary,
    fontSize: 14,
    lineHeight: 20,
  },
  eventUpdateDate: {
    color: Colors.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
});
