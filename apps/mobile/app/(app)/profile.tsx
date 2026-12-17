import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Keyboard,
  Platform,
  ScrollView,
  StyleSheet,
  View
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Text } from '../../components/themed/Text';
import { Button } from '../../components/themed/Button';
import { StatusPill } from '../../components/themed/StatusPill';
import { TrailTabs, type TrailTab } from '../../components/themed/TrailTabs';
import { RunnerLaunchAnnouncement } from '../../components/announcements/RunnerLaunchAnnouncement';
import { ErrorState } from '../../components/themed/ErrorState';
import { LoadingState } from '../../components/themed/LoadingState';
import { Colors } from '../../constants/colors';
import { SpotlightTutorial, TutorialTarget } from '../../components/help/SpotlightTutorial';
import { RootScreenActionMenu } from '../../components/navigation/RootScreenActionMenu';
import {
  ROOT_HEADER_EXPANDED_BODY_HEIGHT,
  RootCollapsibleHeader,
} from '../../components/navigation/RootCollapsibleHeader';
import { ProfileAccountSection } from '../../components/profile/ProfileAccountSection';
import { ProfileCollapsibleGroup } from '../../components/profile/ProfileCollapsibleGroup';
import { ProfileChangelogModal } from '../../components/profile/ProfileChangelogModal';
import { ProfileEstimatorModal } from '../../components/profile/ProfileEstimatorModal';
import { ProfileEmailConsentSection } from '../../components/profile/ProfileEmailConsentSection';
import { ProfileLanguageSection } from '../../components/profile/ProfileLanguageSection';
import { ProfilePerformanceSection } from '../../components/profile/ProfilePerformanceSection';
import { ProfilePlanToolsSection } from '../../components/profile/ProfilePlanToolsSection';
import { ProfilePersonalSection } from '../../components/profile/ProfilePersonalSection';
import { ProfileOnboardingSection } from '../../components/profile/ProfileOnboardingSection';
import { ProfileNotificationsSection } from '../../components/profile/ProfileNotificationsSection';
import { ProfilePremiumSection } from '../../components/profile/ProfilePremiumSection';
import { ProfileSaveButton } from '../../components/profile/ProfileSaveButton';
import { ProfileTabs } from '../../components/profile/ProfileTabs';
import { ProfileUpdatesSection } from '../../components/profile/ProfileUpdatesSection';
import {
  birthDateInputToDate,
  formatBirthDateFromDate,
  WATER_BAG_OPTIONS,
} from '../../components/profile/profileHelpers';
import { type ProfileTutorialTargetKey, useProfileTutorial } from '../../hooks/useProfileTutorial';
import { useProfileScreen } from '../../hooks/useProfileScreen';
import { useRunnerLaunchInfo } from '../../hooks/useRunnerLaunchInfo';
import { useUnreadNotificationCount } from '../../hooks/useUnreadNotificationCount';
import { type TutorialStep } from '../../lib/helpTutorial';
import { resolveTermsOfUseLabel } from '../../lib/premiumPurchaseFlow';
import { shouldOpenNotificationsTab } from '../../lib/userNotifications';
import {
  addOnboardingStatusListener,
  DEFAULT_ONBOARDING_STATUSES,
  hasPendingOnboarding,
  loadOnboardingStatuses,
  startOnboarding,
  type OnboardingKind,
  type OnboardingStatuses,
} from '../../lib/onboardingStatus';

const ADMIN_ACCESS_MODE_TABS: TrailTab<'real' | 'free' | 'premium'>[] = [
  { key: 'real', label: 'Real' },
  { key: 'free', label: 'Free' },
  { key: 'premium', label: 'Premium' },
];

export default function ProfileScreen() {
  const [showLaunchPreview, setShowLaunchPreview] = useState(false);
  const router = useRouter();
  const { notificationId, tab } = useLocalSearchParams<{
    notificationId?: string;
    tab?: string;
  }>();
  const insets = useSafeAreaInsets();
  const scrollY = useRef(new Animated.Value(0)).current;
  const [onboardingStatuses, setOnboardingStatuses] = useState<OnboardingStatuses>(DEFAULT_ONBOARDING_STATUSES);
  // Defaults read as pending: only mark Réglages once real statuses arrived, so the dot never flashes.
  const [onboardingStatusesKnown, setOnboardingStatusesKnown] = useState(false);
  const applyOnboardingStatuses = useCallback((statuses: OnboardingStatuses) => {
    setOnboardingStatuses(statuses);
    setOnboardingStatusesKnown(true);
  }, []);
  const [keyboardInset, setKeyboardInset] = useState(0);
  const [planSettingsExpanded, setPlanSettingsExpanded] = useState(false);
  const {
    userId,
    locale,
    setLocale,
    t,
    isAnonymousAccount,
    isAdminFromAuth,
    runnerAccessMode,
    runnerAccessModeSaving,
    updateRunnerAccessMode,
    loading,
    loadError,
    saving,
    error,
    fieldErrors,
    saved,
    activeProfileTab,
    setActiveProfileTab,
    fullName,
    setFullName,
    birthDateInput,
    weightKg,
    heightCm,
    waterBagLiters,
    setWaterBagLiters,
    utmbIndex,
    comfortableFlatPaceMinutes,
    comfortableFlatPaceSeconds,
    defaultCarbsPerHour,
    defaultWaterPerHour,
    defaultSodiumPerHour,
    showEstimatorModal,
    estimatorWeightKg,
    estimatorHeightCm,
    estimatorCarbLevel,
    estimatorHydrationLevel,
    estimatorSodiumLevel,
    setEstimatorCarbLevel,
    setEstimatorHydrationLevel,
    setEstimatorSodiumLevel,
    estimatedTargets,
    showChangelog,
    changelogLoading,
    changelogError,
    changelogEntries,
    checkingUpdates,
    updateCheckMessage,
    deletingAccount,
    profileTabs,
    birthDateHelpText,
    saveButtonLabel,
    isProfileDirty,
    carbEstimatorOptions,
    hydrationEstimatorOptions,
    sodiumEstimatorOptions,
    premiumBadges,
    premiumInfoCards,
    premiumBenefits,
    showUpgradeAction,
    upgradeLabel,
    subscriptionOfferTitle,
    subscriptionOfferDuration,
    subscriptionOfferPrice,
    premiumCourseHint,
    premiumRenewalDisclosure,
    purchaseNotice,
    billingActionBusy,
    isPurchasing,
    subscriptionHint,
    canManagePaidSubscription,
    showRestorePurchases,
    isRestoring,
    appVersion,
    appBuild,
    updatesAdminRows,
    updatesRows,
    emergencyLaunchMessage,
    handleRetryLoad,
    handleChangeBirthDate,
    handleChangeWeightKg,
    handleChangeHeightCm,
    handleChangeUtmbIndex,
    handleChangePaceMinutes,
    handleChangePaceSeconds,
    handleChangeDefaultCarbs,
    handleChangeDefaultWater,
    handleChangeDefaultSodium,
    handleChangeEstimatorWeightKg,
    handleChangeEstimatorHeightCm,
    handleOpenEstimator,
    handleCloseEstimator,
    handleApplyEstimator,
    handleSave,
    handleLogout,
    handleOpenCreateAccount,
    handleOpenExistingAccountLogin,
    handleUpgrade,
    handleManageSubscription,
    handleRestorePurchases,
    handleOpenPrivacyPolicy,
    handleOpenTermsOfUse,
    handleDeleteAccount,
    handleCheckForUpdates,
    handleOpenChangelog,
    handleCloseChangelog,
    resolveChangelogDetail,
    formatChangelogVersionMeta,
  } = useProfileScreen();
  const launchInfo = useRunnerLaunchInfo(isAnonymousAccount ? null : userId);
  const unreadNotifications = useUnreadNotificationCount();
  const refreshUnreadNotifications = unreadNotifications.refresh;

  // Same rule as the Profil tab-bar dot: pending guided tours live in Réglages, unread messages in Notifications.
  const hasPendingGuidedTours = onboardingStatusesKnown && hasPendingOnboarding(onboardingStatuses);
  const profileTabsWithNotifications = useMemo(
    () => [
      ...profileTabs.filter((profileTab) => profileTab.key !== 'settings'),
      {
        key: 'notifications' as const,
        label: t.profile.notificationsTabLabel,
        hasUnread: unreadNotifications.hasUnread,
        accessibilityLabel: unreadNotifications.hasUnread
          ? `${t.profile.notificationsTabLabel}. ${t.profile.notificationsUnreadLabel}`
          : t.profile.notificationsTabLabel,
      },
      ...profileTabs
        .filter((profileTab) => profileTab.key === 'settings')
        .map((profileTab) => ({
          ...profileTab,
          hasUnread: hasPendingGuidedTours,
          accessibilityLabel: hasPendingGuidedTours
            ? `${profileTab.label}. ${t.onboarding.tours.profileDotLabel}`
            : profileTab.label,
        })),
    ],
    [
      hasPendingGuidedTours,
      profileTabs,
      t.onboarding.tours.profileDotLabel,
      t.profile.notificationsTabLabel,
      t.profile.notificationsUnreadLabel,
      unreadNotifications.hasUnread,
    ],
  );

  useEffect(() => {
    if (shouldOpenNotificationsTab(tab, notificationId)) {
      setActiveProfileTab('notifications');
    } else if (tab === 'settings') {
      // Deep link used to resume a Premium purchase after account creation.
      setActiveProfileTab('settings');
    }
  }, [notificationId, setActiveProfileTab, tab]);

  const refreshOnboardingStatuses = useCallback(() => {
    void loadOnboardingStatuses().then(applyOnboardingStatuses).catch((caught) => {
      console.error('Unable to load profile onboarding statuses:', caught);
    });
  }, [applyOnboardingStatuses]);

  useFocusEffect(refreshOnboardingStatuses);
  useFocusEffect(useCallback(() => {
    void refreshUnreadNotifications();
  }, [refreshUnreadNotifications]));
  useEffect(() => addOnboardingStatusListener(applyOnboardingStatuses), [applyOnboardingStatuses]);
  useEffect(() => {
    if (Platform.OS !== 'ios') return undefined;
    const showSubscription = Keyboard.addListener('keyboardWillShow', (event) => {
      setKeyboardInset(event.endCoordinates.height);
    });
    const hideSubscription = Keyboard.addListener('keyboardWillHide', () => setKeyboardInset(0));
    return () => {
      showSubscription.remove();
      hideSubscription.remove();
    };
  }, []);

  const launchOnboarding = useCallback(async (kind: OnboardingKind) => {
    const replay = onboardingStatuses[kind] === 'completed';
    await startOnboarding(kind, replay);
    router.push(
      kind === 'plan'
        ? '/(app)/onboarding?flow=plan'
        : `/(app)/catalog?onboarding=${kind}`,
    );
  }, [onboardingStatuses, router]);

  const tutorialSteps = useMemo<TutorialStep<ProfileTutorialTargetKey>[]>(
    () => [
      {
        screenKey: 'profile',
        targetKey: 'personal',
        title: t.helpTutorial.profile.personalTitle,
        body: t.helpTutorial.profile.personalBody,
        highlightPadding: 8,
        highlightRadius: 16,
        placement: 'bottom',
      },
      {
        screenKey: 'profile',
        targetKey: 'settings',
        title: t.helpTutorial.profile.settingsTitle,
        body: t.helpTutorial.profile.settingsBody,
        highlightPadding: 8,
        highlightRadius: 16,
      },
      {
        screenKey: 'profile',
        targetKey: 'personal',
        title: t.helpTutorial.profile.saveTitle,
        body: t.helpTutorial.profile.saveBody,
        highlightPadding: 6,
        highlightRadius: 16,
      },
      {
        screenKey: 'profile',
        targetKey: 'premium',
        title: t.helpTutorial.profile.premiumTitle,
        body: t.helpTutorial.profile.premiumBody,
        highlightPadding: 10,
        highlightRadius: 22,
      },
      {
        screenKey: 'profile',
        targetKey: 'language',
        title: t.helpTutorial.profile.languageTitle,
        body: t.helpTutorial.profile.languageBody,
        highlightPadding: 8,
        highlightRadius: 16,
      },
    ],
    [t.helpTutorial],
  );
  const examplePlaceholder = useCallback(
    (value: string) => t.profile.examplePlaceholder.replace('{value}', value),
    [t.profile.examplePlaceholder],
  );
  const showSaveAction =
    (activeProfileTab === 'personal' || activeProfileTab === 'performance') &&
    (isProfileDirty || saving);
  const saveDockBottom = keyboardInset > 0
    ? keyboardInset + 12
    : 72 + Math.max(8, insets.bottom);
  const contentStyle = useMemo(
    () => [
      styles.content,
      {
        paddingBottom: showSaveAction ? 120 : 48,
        paddingTop: insets.top + ROOT_HEADER_EXPANDED_BODY_HEIGHT + 16,
      },
    ],
    [insets.top, showSaveAction],
  );

  const {
    handleProfileTabChange,
    handleTutorialClose,
    handleTutorialNext,
    handleTutorialPrevious,
    handleTutorialScrollEvent,
    handleTutorialScrollSettled,
    registerTutorialTarget,
    scrollRef,
    setTutorialContentHeight,
    setTutorialViewport,
    tutorialStepIndex,
    tutorialTargetRect,
    tutorialViewport,
    tutorialVisible,
  } = useProfileTutorial({
    activeTab: activeProfileTab,
    minTargetTop: insets.top + 72,
    onActiveTabChange: setActiveProfileTab,
    steps: tutorialSteps,
  });
  const planSettingsContent = (
    <>
      <ProfilePlanToolsSection
        title={t.profile.planToolsTitle}
        subtitle={t.profile.planToolsSubtitle}
        rows={[
          {
            key: 'training',
            icon: 'walk-outline',
            label: t.profile.planToolsTraining,
            hint: t.profile.planToolsTrainingHint,
            onPress: () => router.push('/(app)/training-live' as never),
          },
        ]}
      />
      <TutorialTarget onMeasure={registerTutorialTarget} targetKey="settings">
        <ProfilePerformanceSection
          title={t.profile.performanceSectionTitle}
          subtitle={t.profile.performanceSectionSubtitle}
          effortTitle={t.profile.performanceEffortSectionTitle}
          effortHint={t.profile.performanceEffortSectionSubtitle}
          waterBagLabel={t.profile.waterBagLabel}
          utmbIndexLabel={t.profile.utmbIndexLabel}
          comfortableFlatPaceLabel={t.profile.comfortableFlatPaceLabel}
          paceMinutesLabel={t.profile.comfortableFlatPaceMinutesLabel}
          paceSecondsLabel={t.profile.comfortableFlatPaceSecondsLabel}
          planDefaultsTitle={t.profile.planDefaultsSectionTitle}
          planDefaultsHint={t.profile.planDefaultsSectionSubtitle}
          estimatorInlineHint={t.profile.estimatorInlineHint}
          estimatorButtonLabel={t.profile.estimatorButton}
          defaultCarbsLabel={t.profile.defaultCarbsPerHourLabel}
          defaultWaterLabel={t.profile.defaultWaterPerHourLabel}
          defaultSodiumLabel={t.profile.defaultSodiumPerHourLabel}
          waterBagOptions={WATER_BAG_OPTIONS}
          waterBagLiters={waterBagLiters}
          utmbIndex={utmbIndex}
          paceMinutes={comfortableFlatPaceMinutes}
          paceSeconds={comfortableFlatPaceSeconds}
          defaultCarbsPerHour={defaultCarbsPerHour}
          defaultWaterPerHour={defaultWaterPerHour}
          defaultSodiumPerHour={defaultSodiumPerHour}
          onSelectWaterBag={setWaterBagLiters}
          onChangeUtmbIndex={handleChangeUtmbIndex}
          onChangePaceMinutes={handleChangePaceMinutes}
          onChangePaceSeconds={handleChangePaceSeconds}
          onChangeDefaultCarbs={handleChangeDefaultCarbs}
          onChangeDefaultWater={handleChangeDefaultWater}
          onChangeDefaultSodium={handleChangeDefaultSodium}
          onOpenEstimator={handleOpenEstimator}
          examplePlaceholderTemplate={t.profile.examplePlaceholder}
        />
      </TutorialTarget>
    </>
  );

  if (loading) {
    return (
      <View style={styles.screen}>
        <LoadingState
          label={t.common.loading}
          style={[styles.screen, { paddingTop: insets.top + ROOT_HEADER_EXPANDED_BODY_HEIGHT }]}
        />
        <RootCollapsibleHeader
          helpAction={(
            <RootScreenActionMenu
              contextLabel={t.profile.title}
              help={{ type: 'tutorial', screenKey: 'profile' }}
              topInset={insets.top}
            />
          )}
          icon="person-outline"
          scrollY={scrollY}
          title={t.profile.title}
          topInset={insets.top}
        />
      </View>
    );
  }

  if (loadError) {
    return (
      <View style={styles.screen}>
        <ErrorState
          title={t.common.error}
          retryLabel={t.common.retry}
          onRetry={handleRetryLoad}
          style={[styles.screen, { paddingTop: insets.top + ROOT_HEADER_EXPANDED_BODY_HEIGHT }]}
        />
        <RootCollapsibleHeader
          helpAction={(
            <RootScreenActionMenu
              contextLabel={t.profile.title}
              help={{ type: 'tutorial', screenKey: 'profile' }}
              topInset={insets.top}
            />
          )}
          icon="person-outline"
          scrollY={scrollY}
          title={t.profile.title}
          topInset={insets.top}
        />
      </View>
    );
  }

  return (
    <View
      onLayout={(event) =>
        setTutorialViewport({
          width: event.nativeEvent.layout.width,
          height: event.nativeEvent.layout.height,
        })
      }
      style={styles.screen}
    >
      <ScrollView
        contentContainerStyle={contentStyle}
        onContentSizeChange={(_, height) => setTutorialContentHeight(height)}
        onMomentumScrollEnd={handleTutorialScrollSettled}
        onScroll={(event) => {
          scrollY.setValue(event.nativeEvent.contentOffset.y);
          handleTutorialScrollEvent(event);
        }}
        onScrollEndDrag={handleTutorialScrollSettled}
        ref={scrollRef}
        scrollEventThrottle={16}
        style={styles.container}
      >
        <ProfileTabs
          activeTab={activeProfileTab}
          tabs={profileTabsWithNotifications}
          onChange={handleProfileTabChange}
        />
        {launchInfo.earlySupporter ? (
          <StatusPill
            label={locale === 'fr' ? '💚 Soutien de la première heure' : '💚 Early supporter'}
            style={styles.earlySupporterBadge}
            tone="brand"
          />
        ) : null}
        {isAdminFromAuth ? (
          <View style={styles.adminModeCard}>
            <Text style={styles.adminModeTitle}>Mode de test des droits</Text>
            <Text style={styles.adminModeBadge}>Simulation : {runnerAccessMode}</Text>
            <TrailTabs
              activeKey={runnerAccessMode}
              onChange={(mode) => {
                if (!runnerAccessModeSaving) void updateRunnerAccessMode(mode);
              }}
              stretch
              tabs={ADMIN_ACCESS_MODE_TABS}
            />
            <Button variant="secondary" onPress={() => setShowLaunchPreview(true)}>
              {locale === 'fr' ? 'Prévisualiser l’annonce 1.0' : 'Preview the 1.0 announcement'}
            </Button>
          </View>
        ) : null}

        {activeProfileTab === 'personal' && isAnonymousAccount ? (
          <ProfileAccountSection
            title={t.profile.guestAccountCardTitle}
            body={t.profile.guestAccountCardBody}
            primaryLabel={t.profile.guestCreateAccountCta}
            primaryTone="brand"
            onPrimaryPress={handleOpenCreateAccount}
            secondaryLabel={t.profile.guestExistingAccountCta}
            onSecondaryPress={handleOpenExistingAccountLogin}
          />
        ) : null}

        {activeProfileTab === 'personal' ? (
          <TutorialTarget onMeasure={registerTutorialTarget} targetKey="personal">
            <ProfilePersonalSection
              title={t.profile.personalSectionTitle}
              subtitle={t.profile.personalSectionSubtitle}
              firstNameLabel={t.profile.firstNameLabel}
              firstNamePlaceholder={t.profile.namePlaceholder}
              birthDateLabel={t.profile.birthDateLabel}
              birthDatePlaceholder={t.profile.birthDatePlaceholder}
              birthDateHelpText={birthDateHelpText}
              birthDateClearLabel={t.profile.birthDateClear}
              birthDateError={fieldErrors.birthDate}
              weightLabel={t.profile.weightLabel}
              weightPlaceholder={examplePlaceholder(t.profile.weightPlaceholder)}
              heightLabel={t.profile.heightLabel}
              heightPlaceholder={examplePlaceholder(t.profile.heightPlaceholder)}
              heightError={fieldErrors.height}
              locale={locale}
              datePickerUnavailableMessage={t.common.datePickerUnavailable}
              fullName={fullName}
              birthDateInput={birthDateInputToDate(birthDateInput)}
              weightKg={weightKg}
              weightError={fieldErrors.weight}
              heightCm={heightCm}
              onChangeFullName={setFullName}
              onChangeBirthDate={(value) => handleChangeBirthDate(formatBirthDateFromDate(value))}
              onClearBirthDate={() => handleChangeBirthDate('')}
              onChangeWeightKg={handleChangeWeightKg}
              onChangeHeightCm={handleChangeHeightCm}
            />
          </TutorialTarget>
        ) : null}

        {activeProfileTab === 'personal' ? (
          // Nutrition stays reachable without creating or opening a plan.
          <ProfilePlanToolsSection
            title={t.profile.nutritionShortcutTitle}
            subtitle={t.profile.nutritionShortcutSubtitle}
            rows={[
              {
                key: 'products',
                icon: 'nutrition-outline',
                label: t.profile.nutritionShortcutProducts,
                hint: t.profile.nutritionShortcutProductsHint,
                onPress: () => router.push('/(app)/nutrition'),
              },
            ]}
          />
        ) : null}

        {activeProfileTab === 'performance' && !isAnonymousAccount ? planSettingsContent : null}

        {activeProfileTab === 'performance' && isAnonymousAccount ? (
          // Guests cannot create a plan: plan settings stay folded (and open for the guided tour).
          <ProfileCollapsibleGroup
            title={t.profile.planSettingsOptionalTitle}
            subtitle={t.profile.planToolsSubtitle}
            expanded={planSettingsExpanded || tutorialVisible}
            onToggle={() => setPlanSettingsExpanded((current) => !current)}
          >
            {planSettingsContent}
          </ProfileCollapsibleGroup>
        ) : null}

        {activeProfileTab === 'notifications' ? (
          <ProfileNotificationsSection
            copy={{
              title: t.profile.notificationsTitle,
              subtitle: t.profile.notificationsSubtitle,
              emptyTitle: t.profile.messagesEmptyTitle,
              emptyBody: t.profile.messagesEmptyBody,
              loadFailed: t.profile.messagesLoadFailed,
              refresh: t.common.retry,
              markAllRead: t.profile.notificationsMarkAllRead,
              markingAllRead: t.profile.notificationsMarkingAllRead,
              loadMore: t.profile.notificationsLoadMore,
              loadingMore: t.profile.notificationsLoadingMore,
              unreadLabel: t.profile.notificationsUnreadLabel,
              raceRequestLabel: t.profile.notificationsRaceRequestLabel,
              adminMessageLabel: t.profile.notificationsAdminMessageLabel,
              expand: t.profile.notificationsExpand,
              collapse: t.profile.notificationsCollapse,
              contactTitle: t.profile.notificationsContactTitle,
              contactBody: t.profile.notificationsContactBody,
              reportBug: t.profile.notificationsReportBug,
              sendFeedback: t.profile.notificationsSendFeedback,
              requestRace: t.profile.notificationsRequestRace,
              feedbackReplyLabel: t.profile.notificationsFeedbackReplyLabel,
              surveyLabel: t.profile.notificationsSurveyLabel,
              delete: t.profile.notificationsDelete,
              deleteTitle: t.profile.notificationsDeleteTitle,
              deleteBody: t.profile.notificationsDeleteBody,
              deleteFailed: t.profile.notificationsDeleteFailed,
              cancel: t.common.cancel,
            }}
            locale={locale}
            onUnreadChanged={unreadNotifications.refresh}
            targetNotificationId={notificationId ?? null}
            userId={userId}
          />
        ) : null}

        {activeProfileTab === 'settings' ? (
          <>
            <ProfileOnboardingSection
              copy={t.onboarding.tours}
              statuses={onboardingStatuses}
              onLaunch={(kind) => void launchOnboarding(kind)}
            />

            <TutorialTarget onMeasure={registerTutorialTarget} targetKey="premium">
              <ProfilePremiumSection
                subscriptionLabel={t.profile.subscriptionLabel}
                badges={premiumBadges}
                infoCards={premiumInfoCards}
                premiumBenefitsTitle={t.profile.premiumBenefitsTitle}
                premiumBenefits={premiumBenefits}
                showPremiumBenefits={showUpgradeAction}
                showUpgradeAction={showUpgradeAction}
                upgradeLabel={upgradeLabel}
                courseHint={premiumCourseHint}
                renewalDisclosure={premiumRenewalDisclosure}
                purchaseNotice={purchaseNotice}
                offerTitle={subscriptionOfferTitle}
                offerDuration={subscriptionOfferDuration}
                offerPrice={subscriptionOfferPrice}
                billingActionBusy={billingActionBusy}
                isPurchasing={isPurchasing}
                onUpgrade={() => void handleUpgrade()}
                privacyPolicyLabel={t.profile.privacyPolicyButton}
                onOpenPrivacyPolicy={() => void handleOpenPrivacyPolicy()}
                termsOfUseLabel={resolveTermsOfUseLabel(Platform.OS, { terms: t.profile.termsOfUseButton, eula: t.profile.termsOfUseEulaButton })}
                onOpenTermsOfUse={() => void handleOpenTermsOfUse()}
                subscriptionHint={subscriptionHint}
                canManageSubscription={canManagePaidSubscription}
                manageSubscriptionLabel={t.profile.manageSubscription}
                onManageSubscription={() => void handleManageSubscription()}
                showRestorePurchases={showRestorePurchases}
                restorePurchasesLabel={t.profile.restorePurchases}
                isRestoring={isRestoring}
                onRestorePurchases={() => void handleRestorePurchases()}
              />
            </TutorialTarget>

            <TutorialTarget onMeasure={registerTutorialTarget} targetKey="language">
              <ProfileLanguageSection
                title={t.profile.languageLabel}
                selectedLocale={locale}
                languageFrLabel={t.profile.languageFr}
                languageEnLabel={t.profile.languageEn}
                onSelectLocale={setLocale}
              />
            </TutorialTarget>

            {isAnonymousAccount ? null : (
              <ProfileEmailConsentSection
                copy={{
                  title: t.profile.emailConsentTitle,
                  label: t.profile.emailConsentLabel,
                  body: t.profile.emailConsentBody,
                  since: t.profile.emailConsentSince,
                  error: t.profile.emailConsentError,
                }}
                locale={locale}
              />
            )}

            <TutorialTarget onMeasure={registerTutorialTarget} targetKey="updates">
              <ProfileUpdatesSection
                title={t.profile.updatesSectionTitle}
                versionText={t.profile.versionLabel.replace(
                  '{version}',
                  updatesAdminRows.length ? `${appVersion} (${appBuild})` : appVersion,
                )}
                adminRows={updatesAdminRows}
                rows={updatesRows}
                emergencyLaunchMessage={emergencyLaunchMessage}
                updateCheckButtonLabel={t.profile.updateCheckButton}
                checkingUpdates={checkingUpdates}
                updateCheckMessage={updateCheckMessage}
                changelogButtonLabel={t.profile.changelogButton}
                onCheckForUpdates={() => void handleCheckForUpdates()}
                onOpenChangelog={handleOpenChangelog}
              />
            </TutorialTarget>

            <ProfileAccountSection
              title={
                isAnonymousAccount ? t.profile.guestAccountSectionTitle : t.profile.accountSectionTitle
              }
              body={isAnonymousAccount ? t.profile.guestAccountSectionBody : undefined}
              primaryLabel={
                isAnonymousAccount ? t.profile.guestCreateAccountCta : t.profile.logoutCta
              }
              primaryTone={isAnonymousAccount ? 'brand' : 'neutral'}
              onPrimaryPress={isAnonymousAccount ? handleOpenCreateAccount : handleLogout}
              secondaryLabel={
                isAnonymousAccount ? t.profile.guestExistingAccountCta : undefined
              }
              onSecondaryPress={
                isAnonymousAccount ? handleOpenExistingAccountLogin : undefined
              }
              dangerLabel={isAnonymousAccount ? undefined : t.profile.deleteAccountButton}
              dangerLoading={deletingAccount}
              onDangerPress={isAnonymousAccount ? undefined : handleDeleteAccount}
            />
          </>
        ) : null}

        {error ? <Text style={styles.errorText}>{error}</Text> : null}
      </ScrollView>

      {showSaveAction ? (
        <TutorialTarget onMeasure={registerTutorialTarget} targetKey="save">
          <View
            style={[
              styles.saveDock,
              { bottom: saveDockBottom },
            ]}
          >
          <ProfileSaveButton
            label={saveButtonLabel}
            loading={saving}
            onPress={handleSave}
          />
          </View>
        </TutorialTarget>
      ) : null}

      {saved ? (
        <View
          accessibilityLiveRegion="polite"
          style={[styles.savedToast, { bottom: saveDockBottom }]}
        >
          <Text style={styles.savedToastText}>{t.profile.saved}</Text>
        </View>
      ) : null}

      {isAdminFromAuth && showLaunchPreview ? (
        <RunnerLaunchAnnouncement
          preview
          onClose={() => setShowLaunchPreview(false)}
        />
      ) : null}

      <RootCollapsibleHeader
        helpAction={(
          <RootScreenActionMenu
            contextLabel={t.profile.title}
            help={{ type: 'tutorial', screenKey: 'profile' }}
            topInset={insets.top}
          />
        )}
        icon="person-outline"
        scrollY={scrollY}
        title={t.profile.title}
        topInset={insets.top}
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
        visible={tutorialVisible}
      />

      <ProfileEstimatorModal
        visible={showEstimatorModal}
        closeLabel={t.common.close}
        title={t.profile.estimatorTitle}
        subtitle={t.profile.estimatorSubtitle}
        bodyMetricsTitle={t.profile.estimatorBodyMetricsTitle}
        weightLabel={t.profile.weightLabel}
        weightPlaceholder={examplePlaceholder(t.profile.weightPlaceholder)}
        heightLabel={t.profile.heightLabel}
        heightPlaceholder={examplePlaceholder(t.profile.heightPlaceholder)}
        carbQuestion={t.profile.estimatorCarbQuestion}
        hydrationQuestion={t.profile.estimatorHydrationQuestion}
        sodiumQuestion={t.profile.estimatorSodiumQuestion}
        carbOptions={carbEstimatorOptions}
        hydrationOptions={hydrationEstimatorOptions}
        sodiumOptions={sodiumEstimatorOptions}
        selectedCarbLevel={estimatorCarbLevel}
        selectedHydrationLevel={estimatorHydrationLevel}
        selectedSodiumLevel={estimatorSodiumLevel}
        estimatorWeightKg={estimatorWeightKg}
        estimatorHeightCm={estimatorHeightCm}
        onChangeEstimatorWeightKg={handleChangeEstimatorWeightKg}
        onChangeEstimatorHeightCm={handleChangeEstimatorHeightCm}
        onSelectCarbLevel={setEstimatorCarbLevel}
        onSelectHydrationLevel={setEstimatorHydrationLevel}
        onSelectSodiumLevel={setEstimatorSodiumLevel}
        resultTitle={t.profile.estimatorResultTitle}
        carbsLabel={t.profile.defaultCarbsPerHourLabel}
        waterLabel={t.profile.defaultWaterPerHourLabel}
        sodiumLabel={t.profile.defaultSodiumPerHourLabel}
        estimatedTargets={estimatedTargets}
        missingBodyMetricsLabel={t.profile.estimatorMissingBodyMetrics}
        disclaimer={t.profile.estimatorDisclaimer}
        applyLabel={t.profile.estimatorApply}
        onApply={handleApplyEstimator}
        onClose={handleCloseEstimator}
      />

      <ProfileChangelogModal
        visible={showChangelog}
        title={t.profile.changelogTitle}
        subtitle={t.profile.changelogSubtitle}
        closeLabel={t.common.close}
        loading={changelogLoading}
        errorMessage={changelogError || null}
        entries={changelogEntries}
        emptyLabel={t.profile.changelogEmpty}
        resolveDetail={resolveChangelogDetail}
        versionMetaFormatter={formatChangelogVersionMeta}
        onClose={handleCloseChangelog}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    paddingHorizontal: 16,
    paddingBottom: 48,
    gap: 16,
  },
  errorText: {
    color: Colors.danger,
    fontSize: 14,
    marginTop: 8,
    textAlign: 'center',
  },
  saveDock: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 20,
  },
  savedToast: {
    position: 'absolute',
    alignSelf: 'center',
    zIndex: 20,
    borderRadius: 999,
    backgroundColor: Colors.brandPrimary,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  savedToastText: {
    color: Colors.textOnBrand,
    fontSize: 14,
    fontWeight: '700',
  },
  earlySupporterBadge: { marginVertical: 10 },
  adminModeCard: { borderWidth: 1, borderColor: Colors.warning, borderRadius: 14, padding: 14, gap: 8, backgroundColor: Colors.warningSurface },
  adminModeTitle: { color: Colors.textPrimary, fontWeight: '800' },
  adminModeBadge: { color: Colors.warning, fontSize: 13 },
});
