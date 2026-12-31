import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Animated, StyleSheet, View, type SectionList } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { RaceResultSection, type RaceResultView } from '../../components/plans/RaceResultSection';
import { PlansList } from '../../components/plans/PlansList';
import { FollowedPlansList } from '../../components/plans/FollowedPlansList';
import { PastRaceBib } from '../../components/season/SeasonBib';
import { SeasonSheets, type SeasonSheetView } from '../../components/season/SeasonSheets';
import { SeasonTimeline } from '../../components/season/SeasonTimeline';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Colors } from '../../constants/colors';
import {
  ROOT_HEADER_COMPACT_BODY_HEIGHT,
  ROOT_HEADER_EXPANDED_BODY_HEIGHT,
  RootCollapsibleHeader,
} from '../../components/navigation/RootCollapsibleHeader';
import { RootScreenActionMenu } from '../../components/navigation/RootScreenActionMenu';
import { AccordionHeader } from '../../components/themed/AccordionHeader';
import { ActionButton } from '../../components/themed/ActionButton';
import { Button } from '../../components/themed/Button';
import { Card } from '../../components/themed/Card';
import { ErrorState } from '../../components/themed/ErrorState';
import { LoadingState } from '../../components/themed/LoadingState';
import { Screen } from '../../components/themed/Screen';
import { Text } from '../../components/themed/Text';
import { TrailTabs } from '../../components/themed/TrailTabs';
import { TapeAlertBanner } from '../../components/racebook/TapeAlertBanner';
import { formatOfflineSavedAt } from '../../lib/offlineCacheFormat';
import { usePlansScreen } from '../../hooks/usePlansScreen';
import { useSeason } from '../../hooks/useSeason';
import { resolvePlanPrimaryAction } from '../../lib/plansListPresentation';
import type { PlanRow, RaceSection } from '../../components/plans/types';
import type { SeasonAction, SeasonItem } from '../../lib/season';
import { listRecentRaces, type RecentRace } from '../../lib/recentRaces';

/**
 * "Ma saison": the season of the runner as one dated trail (hearts, registrations, plans and results),
 * then the plans without a race. The route stays `plans`.
 */
export default function PlansScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [recentRaces, setRecentRaces] = useState<RecentRace[]>([]);
  useFocusEffect(useCallback(() => {
    let active = true;
    void listRecentRaces().then((races) => {
      if (active) setRecentRaces(races);
    });
    return () => {
      active = false;
    };
  }, []));
  const scrollY = useRef(new Animated.Value(0)).current;
  const [activeList, setActiveList] = useState<'owned' | 'following'>('owned');
  const [selectorHeight, setSelectorHeight] = useState(60);
  useFocusEffect(useCallback(() => {
    scrollY.stopAnimation();
    scrollY.setValue(0);
  }, [scrollY]));
  const {
    locale,
    t,
    loading,
    error,
    offlineSavedAt,
    refreshing,
    plans,
    userId,
    sections,
    activePlanId,
    sharingPlanId,
    isAnonymous,
    handleRetry,
    handleRefresh,
    handleDelete,
    handleSessionCreated,
    handleBrowseRaces,
    handleOpenGuestAccountUpgrade,
    handleOpenEditPlan,
    handleRenamePlan,
    handleOpenRacePlan,
    handleOpenPlanSummary,
    handleSharePlan,
  } = usePlansScreen();
  const season = useSeason({
    plans,
    userId,
    offline: offlineSavedAt !== null,
    ready: !loading && !error,
    onSessionCreated: handleSessionCreated,
  });
  const { upcoming, lastPast, olderPast } = season.season;
  const isSeasonEmpty = upcoming.length === 0 && !lastPast;
  const [sheetView, setSheetView] = useState<SeasonSheetView | null>(null);
  // « À emporter » (Ma nutrition) sends the runner here for the one answer it misses.
  const { ask, askKey } = useLocalSearchParams<{ ask?: 'estimate' | 'distance'; askKey?: string }>();
  useEffect(() => {
    if (!ask || season.loading) return;
    if (ask === 'estimate') setSheetView({ kind: 'estimate' });
    else if (askKey) setSheetView({ kind: 'distance', key: askKey });
    setActiveList('owned');
    router.setParams({ ask: undefined, askKey: undefined });
  }, [ask, askKey, router, season.loading]);
  const listRef = useRef<SectionList<PlanRow, RaceSection>>(null);
  const [openedResult, setOpenedResult] = useState<RaceResultView | null>(null);
  // iOS cannot open a sheet while the bib is still closing.
  const handleOpenResult = useCallback((view: RaceResultView) => {
    setTimeout(() => setOpenedResult({ ...view }), SHEET_CLOSE_DELAY_MS);
  }, []);
  const [pastExpanded, setPastExpanded] = useState(false);
  // Without any race, the plans are the only content: they stay open.
  const [toggledSections, setToggledSections] = useState<Record<string, boolean>>({});
  const collapsedSections = useMemo(
    () => new Set(sections.map((section) => section.sectionKey).filter((key) => !(toggledSections[key] ?? isSeasonEmpty))),
    [isSeasonEmpty, sections, toggledSections],
  );
  const hasShownTime = sections.length > 0
    || [...upcoming, ...(lastPast ? [lastPast] : [])].some((item) => 'minutes' in item.time);
  const departureCountdownCopy = useMemo(() => ({
    notSet: t.plans.departureNotSet,
    passed: t.plans.departurePassed,
    inDays: (days: number) => t.plans.departureInDays.replace('{days}', String(days)),
    inHoursAndMinutes: (hours: number, minutes: number) => t.plans.departureInHoursAndMinutes
      .replace('{hours}', String(hours))
      .replace('{minutes}', String(minutes).padStart(2, '0')),
    inMinutesAndSeconds: (minutes: number, seconds: number) => t.plans.departureInMinutesAndSeconds
      .replace('{minutes}', String(minutes).padStart(2, '0'))
      .replace('{seconds}', String(seconds).padStart(2, '0')),
  }), [t]);
  const handleOpenEvent = useCallback((eventId: string) => {
    router.push({ pathname: '/(app)/catalog', params: { eventId } });
  }, [router]);
  const handlePrepareSeasonRace = useCallback((raceId: string) => {
    router.push({ pathname: '/(app)/plan/new', params: { catalogRaceId: raceId } });
  }, [router]);
  const handleOpenBib = useCallback((item: SeasonItem) => {
    setSheetView(item.time.kind === 'missing-distance' ? { kind: 'distance', key: item.key } : { kind: 'race', key: item.key });
  }, []);
  const handleSeasonAction = useCallback((item: SeasonItem, action: Exclude<SeasonAction, null>) => {
    if (action === 'choose-distance') setSheetView({ kind: 'distance', key: item.key });
    else if (action === 'estimate') setSheetView({ kind: 'estimate' });
    else if (action === 'prepare') {
      if (item.raceId) handlePrepareSeasonRace(item.raceId);
    } else if (item.plan) {
      const planAction = resolvePlanPrimaryAction(item.plan, Date.now(), activePlanId);
      if (planAction === 'start') handleOpenRacePlan(item.plan.id);
      else if (planAction === 'recap') handleOpenPlanSummary(item.plan.id);
      else handleOpenEditPlan(item.plan.id);
    }
  }, [activePlanId, handleOpenEditPlan, handleOpenPlanSummary, handleOpenRacePlan, handlePrepareSeasonRace]);
  const handleOpenRacebook = useCallback((raceId: string) => {
    router.push({ pathname: '/(app)/race/[id]/racebook', params: { id: raceId, returnTo: 'plans' } });
  }, [router]);
  // The plan starts at the pace of the race just run, which is the one behind the time shown.
  const handlePrepareRace = useCallback((raceId: string, flatPaceMinPerKm: number) => {
    router.push({
      pathname: '/(app)/plan/new',
      params: { catalogRaceId: raceId, flatPace: String(flatPaceMinPerKm) },
    });
  }, [router]);
  const rootHelpAction = (
    <RootScreenActionMenu
      contextLabel={t.plans.title}
      help={{
        type: 'message',
        title: t.rootActionMenu.plansHelpTitle,
        body: t.rootActionMenu.plansHelpBody,
      }}
      topInset={insets.top}
    />
  );
  // The tabs follow the header while it contracts (76 → 60 pt) and reach up
  // behind its rounded lower corners, so no gap lets the list show through.
  const selectorTop = scrollY.interpolate({
    inputRange: [0, ROOT_HEADER_EXPANDED_BODY_HEIGHT - ROOT_HEADER_COMPACT_BODY_HEIGHT],
    outputRange: [
      insets.top + ROOT_HEADER_EXPANDED_BODY_HEIGHT - SELECTOR_HEADER_OVERLAP,
      insets.top + ROOT_HEADER_COMPACT_BODY_HEIGHT - SELECTOR_HEADER_OVERLAP,
    ],
    extrapolate: 'clamp',
  });
  // Same in-page tabs as RaceBook › Course (TrailTabs planks); the list starts right below them.
  const listSelector = (
    <Animated.View
      onLayout={(event) => {
        const height = Math.round(event.nativeEvent.layout.height);
        setSelectorHeight((current) => (current === height ? current : height));
      }}
      style={[styles.selector, { top: selectorTop }]}
    >
      <TrailTabs
        activeKey={activeList}
        onChange={(value) => { setActiveList(value); scrollY.setValue(0); }}
        stretch
        tabs={[
          { key: 'owned' as const, label: t.season.tab },
          { key: 'following' as const, label: t.planFollow.supportingTab },
        ]}
      />
    </Animated.View>
  );
  const listTopInset = insets.top + ROOT_HEADER_EXPANDED_BODY_HEIGHT + Math.max(0, selectorHeight - SELECTOR_HEADER_OVERLAP);
  if (loading) {
    return (
      <Screen style={styles.screen}>
        <LoadingState
          label={t.planLoading.listTitle}
          style={[styles.screen, { paddingTop: insets.top + ROOT_HEADER_EXPANDED_BODY_HEIGHT }]}
        />
        <RootCollapsibleHeader
          helpAction={rootHelpAction}
          icon="map-outline"
          scrollY={scrollY}
          title={t.plans.title}
          topInset={insets.top}
        />
      </Screen>
    );
  }

  if (error) {
    return (
      <Screen style={styles.screen}>
        <ErrorState
          title={t.common.error}
          retryLabel={t.common.retry}
          onRetry={handleRetry}
          style={[styles.screen, { paddingTop: insets.top + ROOT_HEADER_EXPANDED_BODY_HEIGHT }]}
        />
        <RootCollapsibleHeader
          helpAction={rootHelpAction}
          icon="map-outline"
          scrollY={scrollY}
          title={t.plans.title}
          topInset={insets.top}
        />
      </Screen>
    );
  }

  return (
    <Screen style={styles.screen}>
      {activeList === 'following' ? (
        <FollowedPlansList
          contentTopInset={listTopInset}
          onScroll={(event) => scrollY.setValue(event.nativeEvent.contentOffset.y)}
          t={t}
        />
      ) : <PlansList
        contentTopInset={listTopInset}
        listRef={listRef}
        activePlanId={activePlanId}
        collapsedSections={collapsedSections}
        browseRacesLabel={t.plans.browseRaces}
        departureCountdownCopy={departureCountdownCopy}
        departureLabel={t.plans.departureLabel}
        emptySubtitle={t.plans.emptyFavoritesSubtitle}
        emptyTitle={t.plans.empty}
        showEmptyState={isSeasonEmpty && !season.loading}
        inProgressLabel={t.plans.inProgress}
        liveLabel={t.plans.live}
        locale={locale}
        noRaceWarningLabel={t.plans.noRaceWarning}
        noRaceWarningPluralLabel={t.plans.noRaceWarningPlural}
        manageLabel={t.plans.manageTitle}
        renameLabel={t.plans.renameAction}
        draftLabel={t.plans.readinessDraft}
        inProgressStatusLabel={t.plans.readinessInProgress}
        readyLabel={t.plans.readinessReady}
        onBrowseRaces={handleBrowseRaces}
        onScroll={(event) => scrollY.setValue(event.nativeEvent.contentOffset.y)}
        onDeletePlan={handleDelete}
        onRenamePlan={handleRenamePlan}
        onOpenEditPlan={handleOpenEditPlan}
        onOpenRacebook={handleOpenRacebook}
        racebookButtonLabel={t.catalog.racebookCta}
        onOpenRacePlan={handleOpenRacePlan}
        onOpenSummary={handleOpenPlanSummary}
        onSharePlan={handleSharePlan}
        onRefresh={handleRefresh}
        onToggleSection={(key) => setToggledSections((current) => ({ ...current, [key]: !(current[key] ?? isSeasonEmpty) }))}
        refreshing={refreshing}
        sharingPlanId={sharingPlanId}
        sections={sections}
        listHeaderComponent={
          <>
            {offlineSavedAt ? (
              <TapeAlertBanner
                icon="cloud-offline-outline"
                message={t.common.offlineCopy.replace('{time}', formatOfflineSavedAt(offlineSavedAt, locale))}
                title={t.common.offlineTitle}
                variationKey="plans-offline"
              />
            ) : null}
            {/* A result needs the network: nothing is asked over the offline copy. */}
            {offlineSavedAt || !userId ? null : (
              <RaceResultSection
                locale={locale}
                onBrowseRaces={handleBrowseRaces}
                onClosed={season.reload}
                onEdit={() => listRef.current?.getScrollResponder()?.scrollTo({ y: 0, animated: true })}
                onPrepareRace={handlePrepareRace}
                onSaved={season.applyResult}
                opened={openedResult}
                plans={plans}
                t={t}
                userId={userId}
              />
            )}

            {season.failed ? (
              <View style={styles.notice}>
                <Text accessibilityLiveRegion="polite" size="sm" style={styles.noticeCopy} tone="secondary">{t.season.loadFailed}</Text>
                <ActionButton onPress={() => void season.reload()} size="sm" variant="outline">{t.common.retry}</ActionButton>
              </View>
            ) : null}
            {isSeasonEmpty ? null : (
              <SeasonTimeline
                activePlanId={activePlanId}
                locale={locale}
                onAction={handleSeasonAction}
                onAddRace={() => setSheetView({ kind: 'add' })}
                onOpen={handleOpenBib}
                onOpenRacebook={handleOpenRacebook}
                season={season.season}
                t={t}
              />
            )}
            {offlineSavedAt || (isSeasonEmpty && season.loading) ? null : (
              <ActionButton
                fullWidth
                leading={<Ionicons color={Colors.brandPrimary} name="add" size={18} />}
                onPress={() => setSheetView({ kind: 'add' })}
                testID="season-add"
                variant="outline"
              >
                {t.season.addRace}
              </ActionButton>
            )}

            {isAnonymous && hasShownTime ? (
              <Card surface="cream" style={styles.guestBanner}>
                <View style={styles.guestBannerCopy}>
                  <Text tone="brand" size="base" weight="bold">
                    {t.plans.guestRacesBannerTitle}
                  </Text>
                  <Text tone="secondary" size="sm" lineHeight="normal">
                    {t.plans.guestRacesBannerBody}
                  </Text>
                </View>
                <Button onPress={handleOpenGuestAccountUpgrade} style={styles.guestBannerButton}>
                  {t.plans.guestModeBannerCta}
                </Button>
              </Card>
            ) : null}

            {olderPast.length > 0 ? (
              <View style={styles.past}>
                <AccordionHeader
                  count={olderPast.length}
                  expanded={pastExpanded}
                  onToggle={() => setPastExpanded((current) => !current)}
                  title={t.plans.pastRaces}
                />
                {pastExpanded ? olderPast.map((item) => (
                  <PastRaceBib item={item} key={item.key} locale={locale} onOpen={handleOpenBib} showDate t={t} />
                )) : null}
              </View>
            ) : null}
          </>
        }
        startButtonLabel={t.plans.startButton}
        editButtonLabel={t.plans.editButton}
        recapButtonLabel={t.planSummary.openRecap}
        shareButtonLabel={t.planSummary.share}
        saveButtonLabel={t.common.save}
        savingLabel={t.common.saving}
        deleteButtonLabel={t.common.delete}
      />}

      <RootCollapsibleHeader
        helpAction={rootHelpAction}
        icon="map-outline"
        scrollY={scrollY}
        title={t.plans.title}
        topInset={insets.top}
      />
      {listSelector}
      <SeasonSheets
        activePlanId={activePlanId}
        countdownCopy={departureCountdownCopy}
        locale={locale}
        onBrowse={handleBrowseRaces}
        onChangeView={setSheetView}
        onDeletePlan={handleDelete}
        onOpenPlan={handleOpenEditPlan}
        onOpenRacebook={handleOpenRacebook}
        onOpenRecap={handleOpenPlanSummary}
        onOpenResult={handleOpenResult}
        onPrepare={handlePrepareSeasonRace}
        onRenamePlan={handleRenamePlan}
        onSharePlan={handleSharePlan}
        onStartPlan={handleOpenRacePlan}
        onViewRace={handleOpenEvent}
        readOnly={offlineSavedAt !== null}
        recentRaces={recentRaces}
        season={season}
        t={t}
        view={sheetView}
      />

    </Screen>
  );
}

const SHEET_CLOSE_DELAY_MS = 350;
/** Matches the root header's 22 pt lower radius: the selector background fills behind the corners. */
const SELECTOR_HEADER_OVERLAP = 22;

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  noticeCopy: {
    flex: 1,
  },
  past: {
    gap: 10,
  },
  guestBanner: {
    gap: 14,
  },
  guestBannerCopy: {
    gap: 6,
  },
  guestBannerButton: {
    alignSelf: 'flex-start',
  },
  selector: {
    position: 'absolute',
    left: 0,
    right: 0,
    zIndex: 12,
    paddingHorizontal: 16,
    paddingTop: 8 + SELECTOR_HEADER_OVERLAP,
    paddingBottom: 4,
    backgroundColor: Colors.background,
  },
});
