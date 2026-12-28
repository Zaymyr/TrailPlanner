import { AppState, Text, View } from 'react-native';

// Global error handlers - must be first
const originalConsoleError = console.error;
console.error = (...args) => {
  originalConsoleError(...args);
};

if (typeof ErrorUtils !== 'undefined') {
  ErrorUtils.setGlobalHandler((error, isFatal) => {
    console.error('GLOBAL ERROR:', error?.message, error?.stack);
  });
}

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import * as Linking from 'expo-linking';
import { PostHogProvider as AnalyticsProvider } from 'posthog-react-native';
import type { AuthChangeEvent, Session } from '@supabase/supabase-js';
import * as Updates from 'expo-updates';
import Constants from 'expo-constants';
import { BricolageGrotesque_300Light } from '@expo-google-fonts/bricolage-grotesque/300Light';
import { BricolageGrotesque_400Regular } from '@expo-google-fonts/bricolage-grotesque/400Regular';
import { BricolageGrotesque_500Medium } from '@expo-google-fonts/bricolage-grotesque/500Medium';
import { BricolageGrotesque_600SemiBold } from '@expo-google-fonts/bricolage-grotesque/600SemiBold';
import { BricolageGrotesque_700Bold } from '@expo-google-fonts/bricolage-grotesque/700Bold';
import { JetBrainsMono_400Regular } from '@expo-google-fonts/jetbrains-mono/400Regular';
import { JetBrainsMono_500Medium } from '@expo-google-fonts/jetbrains-mono/500Medium';
import { JetBrainsMono_600SemiBold } from '@expo-google-fonts/jetbrains-mono/600SemiBold';
import { JetBrainsMono_700Bold } from '@expo-google-fonts/jetbrains-mono/700Bold';
import { AppLaunchScreen } from '../components/AppLaunchScreen';
import { EmailConsentPromptSheet } from '../components/account/EmailConsentPromptSheet';
import { GuestAccountSheetHost } from '../components/account/GuestAccountSheet';
import { RunnerLaunchAnnouncement } from '../components/announcements/RunnerLaunchAnnouncement';
import { useRunnerLaunchAnnouncement } from '../hooks/useRunnerLaunchAnnouncement';
import { LanguageChoiceScreen } from '../components/onboarding/LanguageChoiceScreen';
import { PlanLoadingScreen } from '../components/PlanLoadingScreen';
import { usePremium } from '../hooks/usePremium';
import { ensureAppSession, isAnonymousSession } from '../lib/appSession';
import {
  maybePromptForAppReview,
  noteReviewActiveDuration,
  noteReviewSessionStart,
} from '../lib/appReview';
import { syncPushDeviceRegistration } from '../lib/pushRegistration';
import { hasRecentRace } from '../lib/raceResult';
import {
  clearInactivityReminder,
  clearUnfinishedPlanReminder,
} from '../lib/reminderNotifications';
import { supabase, supabaseInitError } from '../lib/supabase';
import { clearOfflineCache, readStoredAuthSession } from '../lib/offlineCache';
import { isNetworkFailure } from '../lib/offlineCacheFormat';
import { resolveStartupUpdate, STARTUP_UPDATE_SKIP_DELAY_MS } from '../lib/startupUpdate';
import { respondToAlert } from '../lib/raceLiveSession';
import { I18nProvider, useI18n } from '../lib/i18n';
import { shouldAskLanguage } from '../lib/languageChoice';
import { getNotificationsModule } from '../lib/notifications';
import { getPostAuthRoute, shouldOpenOnboarding } from '../lib/onboardingGate';
import {
  addPendingOnboardingTransitionListener,
  getPendingOnboardingTransition,
} from '../lib/onboardingTransition';
import {
  buildAnalyticsScreenName,
  buildAnalyticsScreenGroup,
  buildMobileAcquisitionProperties,
  captureAnalyticsEvent,
  identifyAnalyticsUser,
  isInternalAnalyticsUser,
  posthog,
  resetAnalytics,
  trackAnalyticsScreen,
} from '../lib/posthog';
import { useSessionSideEffects } from '../hooks/useSessionSideEffects';
import { isUnsupportedDevelopmentUpdateError, shouldSkipOtaUpdateCheck } from '../lib/otaUpdatePolicy';
import { consumePendingDeepLink } from '../lib/pendingDeepLink';
import { resolveRunnerDeepLinkRoute, type RunnerDeepLinkRoute } from '../lib/runnerDeepLink';

const JS_STARTED_AT = Date.now();
const SNOOZE_OPTIONS_MINUTES = [5, 10, 15] as const;
const appVariant = Constants.expoConfig?.android?.package === 'com.paceyourself.app.dev' ? 'development' : 'production';

void SplashScreen.preventAutoHideAsync().catch(() => undefined);

// Show notifications even when the app is in the foreground
void getNotificationsModule()
  .then((Notifications) => {
    Notifications?.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
        shouldShowBanner: true,
        shouldShowList: true,
      }),
    });
  })
  .catch(() => undefined);

class ErrorBoundary extends React.Component<{children: React.ReactNode}, {error: string | null}> {
  state = { error: null };
  componentDidCatch(error: Error) {
    this.setState({ error: error.message + '\n' + error.stack });
  }
  render() {
    if (this.state.error) {
      const { ScrollView, Text } = require('react-native');
      return (
        <ScrollView style={{ flex: 1, backgroundColor: '#0f172a', padding: 20, paddingTop: 60 }}>
          <Text style={{ color: '#ef4444', fontSize: 14, fontWeight: 'bold', marginBottom: 12 }}>🔴 Crash</Text>
          <Text style={{ color: '#f1f5f9', fontSize: 11 }}>{this.state.error}</Text>
        </ScrollView>
      );
    }
    return this.props.children;
  }
}

export { ErrorBoundary };

export default function RootLayout() {
  return (
    <AnalyticsProvider client={posthog}>
      <I18nProvider>
        <RootLayoutContent />
      </I18nProvider>
    </AnalyticsProvider>
  );
}

type StartupUpdateState =
  | { status: 'checking'; detail: string | null }
  | { status: 'downloading'; detail: string | null }
  | { status: 'restarting'; detail: string | null }
  | { status: 'rollback'; detail: string | null }
  | { status: 'rollingBack'; detail: string | null }
  | { status: 'error'; detail: string | null }
  | { status: 'done'; detail: string | null };

type LaunchScreenModel = {
  title: string;
  subtitle: string;
  progress: number;
  showSpinner: boolean;
  detail: string | null;
};

type LaunchOverlayPhase = 'active' | 'completing' | 'exiting' | 'hidden';

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isInvalidRefreshTokenError(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  return message.toLowerCase().includes('invalid refresh token');
}

function RootLayoutContent() {
  const { hasChosenLocale, locale, setLocale, t } = useI18n();
  const [fontsLoaded, fontLoadError] = useFonts({
    'Bricolage Grotesque': BricolageGrotesque_400Regular,
    BricolageGrotesque_300Light,
    BricolageGrotesque_400Regular,
    BricolageGrotesque_500Medium,
    BricolageGrotesque_600SemiBold,
    BricolageGrotesque_700Bold,
    'JetBrains Mono': JetBrainsMono_400Regular,
    JetBrainsMono_400Regular,
    JetBrainsMono_500Medium,
    JetBrainsMono_600SemiBold,
    JetBrainsMono_700Bold,
  });
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  // Read once at startup: a later sign-out must not bring the language question back.
  const [launchedWithoutSession, setLaunchedWithoutSession] = useState(false);
  const [pendingDeepLinkRoute, setPendingDeepLinkRoute] = useState<RunnerDeepLinkRoute | null>(null);
  const [bootstrappingSession, setBootstrappingSession] = useState(false);
  const [mergingGuestData, setMergingGuestData] = useState(false);
  const [pendingOnboardingTransition, setPendingOnboardingTransitionState] = useState(
    () => getPendingOnboardingTransition(),
  );
  const [updateState, setUpdateState] = useState<StartupUpdateState>({ status: 'checking', detail: null });
  const premiumState = usePremium();
  const { isLoading: premiumLoading, isPremium } = premiumState;
  const segments = useSegments();
  const router = useRouter();
  const startupUpdateRunRef = useRef(false);
  const skipStartupUpdateRef = useRef<(() => void) | null>(null);
  const [canSkipStartupUpdate, setCanSkipStartupUpdate] = useState(false);
  const startupUpdateOutcomeRef = useRef<'none' | 'deferred' | 'error'>('none');
  const startupDurationMsRef = useRef<number | null>(null);
  const foregroundUpdateCheckInFlightRef = useRef(false);
  const hasShownForegroundUpdateNotificationRef = useRef(false);
  const pushRegistrationInFlightRef = useRef(false);
  const pushPermissionAutoRequestUserIdRef = useRef<string | null>(null);
  const identifiedAnalyticsUserIdRef = useRef<string | null>(null);
  const lastTrackedScreenKeyRef = useRef<string | null>(null);
  const hasTrackedAppSessionRef = useRef(false);
  const initialRedirectInFlightRef = useRef(false);
  const appStateRef = useRef(AppState.currentState);
  const activeUsageStartedAtRef = useRef<number | null>(null);
  const appReviewCheckInFlightRef = useRef(false);
  const appReviewCheckedForActiveCycleRef = useRef(false);
  const shouldHoldForPremium = Boolean(session) && premiumLoading;
  const authenticatedPushUserId =
    session && !isAnonymousSession(session) ? session.user.id : null;
  const [displayedOnboardingTransition, setDisplayedOnboardingTransition] = useState(
    () => getPendingOnboardingTransition(),
  );
  const [onboardingTransitionExiting, setOnboardingTransitionExiting] = useState(false);
  useSessionSideEffects(session, setMergingGuestData);
  const [launchOverlayPhase, setLaunchOverlayPhase] = useState<LaunchOverlayPhase>('active');
  const shouldHoldForInitialRoute = !segments[0];
  const askingLanguage = shouldAskLanguage({
    hasChosenLocale,
    launchedWithoutSession,
    startupFinished: ready && updateState.status === 'done',
  });
  const analyticsScreenName = useMemo(
    () => buildAnalyticsScreenName(segments.map((segment) => String(segment))),
    [segments],
  );
  const analyticsAuthState = session && !isAnonymousSession(session) ? 'authenticated' : 'guest';
  const activeRouteSegments = segments as readonly string[];
  const rootTabUsesBrandHeader =
    activeRouteSegments[0] === '(app)' &&
    activeRouteSegments.length === 2 &&
    ['catalog', 'plans', 'nutrition', 'profile'].includes(activeRouteSegments[1] ?? '');

  useEffect(() => {
    if (!fontsLoaded && !fontLoadError) return;

    if (fontsLoaded) {
      console.log('[design-system] Fonts loaded: Bricolage Grotesque, JetBrains Mono');
    }

    if (fontLoadError) {
      console.warn('Design system fonts failed to load:', fontLoadError);
    }

    void SplashScreen.hideAsync().catch(() => undefined);
  }, [fontLoadError, fontsLoaded]);

  const runStartupUpdateCheck = useCallback(async () => {
    if (startupUpdateRunRef.current) return;
    startupUpdateRunRef.current = true;

    if (shouldSkipOtaUpdateCheck({ isDevelopmentRuntime: __DEV__, updatesEnabled: Updates.isEnabled, appVariant })) {
      setUpdateState({ status: 'done', detail: null });
      return;
    }

    setUpdateState({ status: 'checking', detail: null });

    try {
      const emergencyLaunchDetail = Updates.isEmergencyLaunch
        ? Updates.emergencyLaunchReason ?? null
        : null;

      if (Updates.isEmergencyLaunch) {
        console.warn('expo-updates emergency launch detected:', emergencyLaunchDetail);
      }

      foregroundUpdateCheckInFlightRef.current = true;
      const resolution = await resolveStartupUpdate({
        check: () => Updates.checkForUpdateAsync(),
        download: () => Updates.fetchUpdateAsync(),
        onDownloading: () => setUpdateState({ status: 'downloading', detail: null }),
        skipped: new Promise<void>((resolve) => {
          skipStartupUpdateRef.current = resolve;
        }),
        onBackgroundSettled: (error) => {
          foregroundUpdateCheckInFlightRef.current = false;
          if (error) console.warn('Background OTA update download failed:', error);
        },
      });

      // No answer in time, or the runner chose to open the app: the update keeps
      // downloading and applies at the next cold start, never by reloading an app in use.
      if (resolution === 'deferred') {
        startupUpdateOutcomeRef.current = 'deferred';
        setUpdateState({ status: 'done', detail: null });
        return;
      }
      foregroundUpdateCheckInFlightRef.current = false;

      if (resolution === 'rollbackFound') {
        setUpdateState({
          status: Updates.isEmbeddedLaunch ? 'rollback' : 'rollingBack',
          detail: emergencyLaunchDetail,
        });

        if (!Updates.isEmbeddedLaunch) {
          await wait(900);
          await Updates.reloadAsync();
        }
        return;
      }

      if (resolution === 'rollbackReady') {
        setUpdateState({
          status: 'rollingBack',
          detail: emergencyLaunchDetail,
        });
        await wait(900);
        await Updates.reloadAsync();
        return;
      }

      if (resolution === 'updateReady') {
        setUpdateState({ status: 'restarting', detail: null });
        await wait(900);
        await Updates.reloadAsync();
        return;
      }

      if (Updates.isEmergencyLaunch) {
        setUpdateState({ status: 'rollback', detail: emergencyLaunchDetail });
        return;
      }
      setUpdateState({ status: 'done', detail: null });
    } catch (error) {
      foregroundUpdateCheckInFlightRef.current = false;
      if (isUnsupportedDevelopmentUpdateError(error)) {
        setUpdateState({ status: 'done', detail: null });
        return;
      }
      startupUpdateOutcomeRef.current = 'error';
      // No network (e.g. race start in the mountains): open the installed
      // version directly so the device copies of RaceBooks and plans stay
      // reachable. The update is checked again on the next foreground.
      if (isNetworkFailure(error)) {
        console.warn('Startup OTA update check skipped offline:', error);
        startupUpdateRunRef.current = false;
        setUpdateState({ status: 'done', detail: null });
        return;
      }
      console.error('Startup OTA update check failed:', error);
      startupUpdateRunRef.current = false;
      setUpdateState({
        status: 'error',
        detail: error instanceof Error ? error.message : null,
      });
    }
  }, []);

  useEffect(() => {
    void runStartupUpdateCheck();
  }, [runStartupUpdateCheck]);

  const syncBackendPushRegistration = useCallback(async (requestIfNeeded = false) => {
    if (pushRegistrationInFlightRef.current) return;
    if (!session?.access_token) return;

    pushRegistrationInFlightRef.current = true;

    try {
      await syncPushDeviceRegistration({
        accessToken: session.access_token,
        locale,
        requestIfNeeded,
      });
    } finally {
      pushRegistrationInFlightRef.current = false;
    }
  }, [locale, session?.access_token]);

  useEffect(() => {
    if (updateState.status !== 'done') return undefined;

    const checkForForegroundUpdate = async () => {
      if (shouldSkipOtaUpdateCheck({ isDevelopmentRuntime: __DEV__, updatesEnabled: Updates.isEnabled, appVariant })) return;
      if (foregroundUpdateCheckInFlightRef.current) return;
      if (hasShownForegroundUpdateNotificationRef.current) return;

      foregroundUpdateCheckInFlightRef.current = true;

      try {
        const updateCheck = await Updates.checkForUpdateAsync();
        if (!updateCheck.isAvailable) {
          return;
        }

        const fetchResult = await Updates.fetchUpdateAsync();
        if (!fetchResult.isNew) {
          return;
        }

        hasShownForegroundUpdateNotificationRef.current = true;
        const Notifications = await getNotificationsModule();
        if (!Notifications) return;

        await Notifications.scheduleNotificationAsync({
          content: {
            title: t.appUpdate.readyNotificationTitle,
            body: t.appUpdate.readyNotificationBody,
            sound: true,
            data: {
              updateAction: 'reload',
            },
          },
          trigger: null,
        });
      } catch (error) {
        if (isUnsupportedDevelopmentUpdateError(error)) return;
        console.error('Foreground OTA update check failed:', error);
      } finally {
        foregroundUpdateCheckInFlightRef.current = false;
      }
    };

    const clearLocalReminders = async () => {
      await clearInactivityReminder();
      // An account gets its reminders from the server.
      if (authenticatedPushUserId) await clearUnfinishedPlanReminder();
    };

    const flushActiveUsage = async () => {
      const startedAt = activeUsageStartedAtRef.current;
      activeUsageStartedAtRef.current = null;
      if (startedAt == null) return;
      await noteReviewActiveDuration(Date.now() - startedAt);
    };

    const syncBackendPushRegistrationForCurrentSession = () => {
      if (!session?.access_token) return;
      if (!authenticatedPushUserId) return;

      const shouldAutoRequestPermission =
        pushPermissionAutoRequestUserIdRef.current !== authenticatedPushUserId;

      if (shouldAutoRequestPermission) {
        pushPermissionAutoRequestUserIdRef.current = authenticatedPushUserId;
      }

      void syncBackendPushRegistration(shouldAutoRequestPermission);
    };

    if (AppState.currentState === 'active') {
      activeUsageStartedAtRef.current = Date.now();
      void noteReviewSessionStart();
      void clearLocalReminders();
      syncBackendPushRegistrationForCurrentSession();
    }

    const subscription = AppState.addEventListener('change', (nextState) => {
      const previousState = appStateRef.current;
      appStateRef.current = nextState;

      if (previousState === 'active' && nextState !== 'active') {
        void flushActiveUsage();
      }

      if (previousState !== 'active' && nextState === 'active') {
        activeUsageStartedAtRef.current = Date.now();
        void noteReviewSessionStart();
        void clearLocalReminders();
        void checkForForegroundUpdate();
        syncBackendPushRegistrationForCurrentSession();
      }
    });

    return () => {
      void flushActiveUsage();
      subscription.remove();
    };
  }, [
    authenticatedPushUserId,
    t.appUpdate.readyNotificationBody,
    t.appUpdate.readyNotificationTitle,
    syncBackendPushRegistration,
    updateState.status,
  ]);

  useEffect(() => {
    if (updateState.status !== 'done') return;
    if (AppState.currentState !== 'active') return;
    if (!session?.access_token) return;
    if (!authenticatedPushUserId) return;

    const shouldAutoRequestPermission =
      pushPermissionAutoRequestUserIdRef.current !== authenticatedPushUserId;

    if (shouldAutoRequestPermission) {
      pushPermissionAutoRequestUserIdRef.current = authenticatedPushUserId;
    }

    void syncBackendPushRegistration(shouldAutoRequestPermission);
  }, [
    authenticatedPushUserId,
    session?.access_token,
    syncBackendPushRegistration,
    updateState.status,
  ]);

  useEffect(() => {
    return addPendingOnboardingTransitionListener((transition) => {
      setPendingOnboardingTransitionState(transition);
    });
  }, []);

  useEffect(() => {
    if (pendingOnboardingTransition) {
      setDisplayedOnboardingTransition(pendingOnboardingTransition);
      setOnboardingTransitionExiting(false);
      return;
    }

    const hasTransitionToDismiss = Boolean(displayedOnboardingTransition);
    if (!hasTransitionToDismiss) {
      setOnboardingTransitionExiting(false);
      return;
    }

    setDisplayedOnboardingTransition((current) =>
      current
        ? {
            ...current,
            progress: 1,
          }
        : current,
    );
    setOnboardingTransitionExiting(true);

    const timeout = setTimeout(() => {
      setDisplayedOnboardingTransition(null);
      setOnboardingTransitionExiting(false);
    }, 280);

    return () => clearTimeout(timeout);
  }, [pendingOnboardingTransition]);

  useEffect(() => {
    if (!segments[0]) {
      return;
    }

    const nextScreenKey = `${analyticsScreenName}:${locale}:${analyticsAuthState}:${isPremium}`;
    if (lastTrackedScreenKeyRef.current === nextScreenKey) {
      return;
    }

    lastTrackedScreenKeyRef.current = nextScreenKey;
    trackAnalyticsScreen(analyticsScreenName, {
      locale,
      auth_state: analyticsAuthState,
      premium_state: isPremium ? 'premium' : 'free',
      route_group:
        typeof segments[0] === 'string' &&
        segments[0].startsWith('(') &&
        segments[0].endsWith(')')
          ? segments[0].slice(1, -1)
          : undefined,
    });
  }, [analyticsAuthState, analyticsScreenName, isPremium, locale, segments]);

  // A long download must never lock a runner out (e.g. race start on a weak network).
  useEffect(() => {
    setCanSkipStartupUpdate(false);
    if (updateState.status !== 'downloading') return undefined;
    const timer = setTimeout(() => setCanSkipStartupUpdate(true), STARTUP_UPDATE_SKIP_DELAY_MS);
    return () => clearTimeout(timer);
  }, [updateState.status]);

  // Time spent on the launch screen, before any first-launch question.
  useEffect(() => {
    if (startupDurationMsRef.current !== null) return;
    if (!ready || updateState.status !== 'done' || shouldHoldForPremium) return;
    startupDurationMsRef.current = Date.now() - JS_STARTED_AT;
  }, [ready, shouldHoldForPremium, updateState.status]);

  useEffect(() => {
    if (!ready || !segments[0] || hasTrackedAppSessionRef.current) return;

    hasTrackedAppSessionRef.current = true;
    captureAnalyticsEvent('app session started', {
      landing_screen: analyticsScreenName,
      landing_screen_group: buildAnalyticsScreenGroup(analyticsScreenName),
      locale,
      auth_state: analyticsAuthState,
      premium_state: isPremium ? 'premium' : 'free',
      update_channel: typeof Updates.channel === 'string' ? Updates.channel : undefined,
      startup_ms: startupDurationMsRef.current ?? undefined,
      update_outcome: startupUpdateOutcomeRef.current,
    });
  }, [analyticsAuthState, analyticsScreenName, isPremium, locale, ready, segments]);

  useEffect(() => {
    let cancelled = false;

    const captureDeepLink = (url: string, isInitial: boolean) => {
      if (cancelled) return;
      captureAnalyticsEvent('deep link opened', {
        ...buildMobileAcquisitionProperties(url),
        is_initial: isInitial,
      });
      setPendingDeepLinkRoute(resolveRunnerDeepLinkRoute(url));
    };

    void Linking.getInitialURL().then((url) => {
      if (url) captureDeepLink(url, true);
    });
    const subscription = Linking.addEventListener('url', ({ url }) => captureDeepLink(url, false));

    return () => {
      cancelled = true;
      subscription.remove();
    };
  }, []);

  useEffect(() => {
    if (!pendingDeepLinkRoute || !ready || !session || segments[0] !== '(app)' || updateState.status !== 'done') return;
    router.replace(pendingDeepLinkRoute);
    setPendingDeepLinkRoute(null);
  }, [pendingDeepLinkRoute, ready, router, segments, session, updateState.status]);

  useEffect(() => {
    if (!ready) {
      return;
    }

    if (session && !isAnonymousSession(session)) {
      const analyticsIdentity = {
        email: session.user.email,
        role:
          typeof session.user.app_metadata?.role === 'string'
            ? session.user.app_metadata.role
            : undefined,
        roles: Array.isArray(session.user.app_metadata?.roles)
          ? session.user.app_metadata.roles.filter(
              (role): role is string => typeof role === 'string',
            )
          : undefined,
      };
      const authProvider =
        typeof session.user.app_metadata?.provider === 'string'
          ? session.user.app_metadata.provider
          : undefined;

      identifyAnalyticsUser(session.user.id, {
        ...analyticsIdentity,
        locale,
        provider: authProvider,
        ...(isInternalAnalyticsUser(analyticsIdentity)
          ? { $internal_or_test_user: true }
          : {}),
      });
      identifiedAnalyticsUserIdRef.current = session.user.id;
      return;
    }

    if (identifiedAnalyticsUserIdRef.current !== null) {
      resetAnalytics();
      identifiedAnalyticsUserIdRef.current = null;
    }
  }, [locale, ready, session]);

  // Auth listener
  useEffect(() => {
    let subscription: { unsubscribe: () => void } | null = null;

    try {
      supabase.auth
        .getSession()
        .then(({ data: { session: s }, error }: { data: { session: Session | null }; error?: unknown }) => {
          // Offline with an expired access token, the refresh fails for lack of
          // network and supabase-js reports no session, although the account is
          // still signed in on this device. Keep it so the runner is not sent to
          // login and can open the device copies of RaceBooks and plans.
          const launchSession = s ?? (isNetworkFailure(error) ? readStoredAuthSession() : null);
          setSession(launchSession);
          // An error means an account was there (e.g. expired sign-in): not a first launch.
          setLaunchedWithoutSession(!launchSession && !error);
          setReady(true);
        })
        .catch(async (err: Error) => {
          if (isInvalidRefreshTokenError(err)) {
            await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
            setSession(null);
          } else {
            console.error('Failed to get session:', err);
          }
          setReady(true);
        });

      const { data } = supabase.auth.onAuthStateChange(
        (event: AuthChangeEvent, s: Session | null) => {
          if (event === 'SIGNED_IN' && s && !isAnonymousSession(s)) {
            captureAnalyticsEvent('auth signed in', {
              provider:
                typeof s.user.app_metadata?.provider === 'string'
                  ? s.user.app_metadata.provider
                  : undefined,
            });
          }

          if (event === 'SIGNED_OUT') {
            captureAnalyticsEvent('auth signed out');
            // Offline copies belong to the signed-in account.
            clearOfflineCache();
          }

          // The initial state comes from getSession() above, which keeps the
          // persisted session when offline; a null INITIAL_SESSION must not undo it.
          if (event === 'INITIAL_SESSION' && !s) return;

          setSession(s);
        },
      );
      subscription = data.subscription;
    } catch (err) {
      console.error('Auth listener setup failed:', err);
      setReady(true);
    }

    return () => {
      try {
        subscription?.unsubscribe();
      } catch (err) {
        console.error('Failed to unsubscribe auth listener:', err);
      }
    };
  }, []);

  // Route guard
  useEffect(() => {
    if (!ready || updateState.status !== 'done' || shouldHoldForPremium || mergingGuestData) return;
    // The guest session, then the onboarding, start once the language is chosen.
    if (askingLanguage) return;

    const currentPath = segments.join('/');
    const atRootIndex = !segments[0];
    const inAuthGroup = segments[0] === '(auth)';
    const hasPendingOnboardingTransition = Boolean(getPendingOnboardingTransition());
    const inOnboarding =
      currentPath === '(app)/onboarding' ||
      currentPath === '(app)/onboarding-finalizing' ||
      currentPath.startsWith('(app)/onboarding/');

    if (!session && !inAuthGroup) {
      if (bootstrappingSession) return;

      setBootstrappingSession(true);
      void ensureAppSession()
        .catch((error) => {
          console.error('Unable to create anonymous session:', error);
          router.replace('/(auth)/login');
          return null;
        })
        .finally(() => {
          setBootstrappingSession(false);
        });
      return;
    }

    if (session && atRootIndex && !hasPendingOnboardingTransition) {
      if (initialRedirectInFlightRef.current) return;
      initialRedirectInFlightRef.current = true;

      void (async () => {
        try {
          const nextRoute = await getPostAuthRoute(session);
          router.replace(nextRoute);
        } finally {
          initialRedirectInFlightRef.current = false;
        }
      })();
      return;
    }

    if (session && !inAuthGroup && !hasPendingOnboardingTransition) {
      void shouldOpenOnboarding(session).then((needsOnboarding) => {
        if (needsOnboarding && !inOnboarding) {
          router.replace('/(app)/onboarding');
        }
      });
    }

    if (session && inAuthGroup && !isAnonymousSession(session)) {
      (async () => {
        const pendingDeepLink = consumePendingDeepLink();
        if (pendingDeepLink) {
          router.replace(pendingDeepLink as any);
          return;
        }
        const nextRoute = await getPostAuthRoute(session);
        router.replace(nextRoute);
      })();
    }
  }, [askingLanguage, bootstrappingSession, mergingGuestData, session, ready, segments, shouldHoldForPremium, updateState.status, router]);

  // Notification response listener
  useEffect(() => {
    let subscription: { remove: () => void } | null = null;
    let cancelled = false;

    void getNotificationsModule().then((Notifications) => {
      if (!Notifications || cancelled) return;

      subscription = Notifications.addNotificationResponseReceivedListener(
        async (response) => {
          const alertId =
            response.notification.request.content.data?.alertId as
              | string
              | undefined;
          const href = response.notification.request.content.data?.href as string | undefined;
          const updateAction = response.notification.request.content.data?.updateAction as string | undefined;
          let analyticsAction: 'opened' | 'confirmed' | 'skipped' | 'snoozed' = 'opened';
          let snoozeMinutes: number | undefined;
          if (alertId) {
            const action = response.actionIdentifier;

            if (action === 'confirm') {
              await respondToAlert(alertId, 'confirmed');
              analyticsAction = 'confirmed';
            } else if (action === 'skip') {
              await respondToAlert(alertId, 'skipped');
              analyticsAction = 'skipped';
            } else if (action.startsWith('snooze_')) {
              const minutes = parseInt(action.replace('snooze_', ''), 10);
              if (SNOOZE_OPTIONS_MINUTES.includes(minutes as 5 | 10 | 15)) {
                await respondToAlert(alertId, 'snoozed', minutes);
                analyticsAction = 'snoozed';
                snoozeMinutes = minutes;
              }
            }
          }

          captureAnalyticsEvent('push notification opened', {
            notification_kind: alertId ? 'race_alert' : updateAction === 'reload' ? 'app_update' : href ? 'navigation' : 'unknown',
            action: analyticsAction,
            snooze_minutes: snoozeMinutes,
          });

          if (updateAction === 'reload') {
            await Updates.reloadAsync();
            return;
          }

          if (href) {
            router.push(href as any);
          }
        },
      );
    });

    return () => {
      cancelled = true;
      subscription?.remove();
    };
  }, [router]);

  const launchScreen = useMemo<LaunchScreenModel>(() => {
    if (updateState.status === 'error') {
      return {
        title: t.appUpdate.errorTitle,
        subtitle: t.appUpdate.errorSubtitle,
        progress: 0.88,
        showSpinner: false,
        detail: updateState.detail,
      };
    }

    if (updateState.status === 'restarting') {
      return {
        title: t.appUpdate.installingTitle,
        subtitle: t.appUpdate.installingSubtitle,
        progress: 0.96,
        showSpinner: true,
        detail: null,
      };
    }

    if (updateState.status === 'rollingBack') {
      return {
        title: t.appUpdate.rollbackInstallingTitle,
        subtitle: t.appUpdate.rollbackInstallingSubtitle,
        progress: 0.94,
        showSpinner: true,
        detail: updateState.detail,
      };
    }

    if (updateState.status === 'rollback') {
      return {
        title: t.appUpdate.rollbackTitle,
        subtitle: t.appUpdate.rollbackSubtitle,
        progress: 0.86,
        showSpinner: false,
        detail: updateState.detail,
      };
    }

    if (updateState.status === 'downloading') {
      return {
        title: t.appUpdate.downloadingTitle,
        subtitle: t.appUpdate.downloadingSubtitle,
        progress: 0.28,
        showSpinner: true,
        detail: null,
      };
    }

    if (updateState.status === 'checking') {
      return {
        title: t.appUpdate.checkingTitle,
        subtitle: t.appUpdate.checkingSubtitle,
        progress: 0.12,
        showSpinner: true,
        detail: null,
      };
    }

    if (mergingGuestData) {
      return {
        title: t.appUpdate.startupTitle,
        subtitle: t.appUpdate.startupSubtitle,
        progress: 0.8,
        showSpinner: true,
        detail: null,
      };
    }

    if (shouldHoldForPremium) {
      return {
        title: t.appUpdate.startupTitle,
        subtitle: t.appUpdate.startupSubtitle,
        progress: 0.88,
        showSpinner: true,
        detail: null,
      };
    }

    if (bootstrappingSession) {
      return {
        title: t.appUpdate.startupTitle,
        subtitle: t.appUpdate.startupSubtitle,
        progress: 0.56,
        showSpinner: true,
        detail: null,
      };
    }

    if (!ready) {
      return {
        title: t.appUpdate.startupTitle,
        subtitle: t.appUpdate.startupSubtitle,
        progress: 0.36,
        showSpinner: true,
        detail: null,
      };
    }

    if (shouldHoldForInitialRoute) {
      return {
        title: t.appUpdate.startupTitle,
        subtitle: t.appUpdate.startupSubtitle,
        progress: 0.72,
        showSpinner: true,
        detail: null,
      };
    }

    return {
      title: t.appUpdate.startupTitle,
      subtitle: t.appUpdate.startupSubtitle,
      progress: 0.96,
      showSpinner: true,
      detail: null,
    };
  }, [bootstrappingSession, mergingGuestData, ready, shouldHoldForInitialRoute, shouldHoldForPremium, t, updateState]);

  const isLaunchBlocking =
    !ready ||
    updateState.status !== 'done' ||
    shouldHoldForPremium ||
    shouldHoldForInitialRoute ||
    bootstrappingSession ||
    mergingGuestData;

  const launchCompletionScreen = useMemo<LaunchScreenModel>(() => ({
    title: locale === 'fr' ? 'Bienvenue' : 'Welcome',
    subtitle:
      locale === 'fr'
        ? 'Tout est prêt, on arrive sur ton espace.'
        : 'Everything is ready, opening your space.',
    progress: 1,
    showSpinner: false,
    detail: null,
  }), [locale]);

  useEffect(() => {
    if (isLaunchBlocking) {
      setLaunchOverlayPhase('active');
      return;
    }

    setLaunchOverlayPhase('completing');

    const exitTimeout = setTimeout(() => {
      setLaunchOverlayPhase('exiting');
    }, 220);

    const hideTimeout = setTimeout(() => {
      setLaunchOverlayPhase('hidden');
    }, 520);

    return () => {
      clearTimeout(exitTimeout);
      clearTimeout(hideTimeout);
    };
  }, [isLaunchBlocking]);

  const showLaunchOverlay = isLaunchBlocking || launchOverlayPhase !== 'hidden';
  const launchOverlayScreen = isLaunchBlocking ? launchScreen : launchCompletionScreen;
  const isLaunchOverlayCompleting = !isLaunchBlocking && launchOverlayPhase === 'completing';
  const isLaunchOverlayFinishing = !isLaunchBlocking && launchOverlayPhase === 'exiting';
  const launchAnnouncementEligible = ready
    && Boolean(session)
    && rootTabUsesBrandHeader
    && !showLaunchOverlay
    && !displayedOnboardingTransition
    && !premiumLoading;
  const launchAnnouncement = useRunnerLaunchAnnouncement(session?.user.id ?? null, launchAnnouncementEligible);

  useEffect(() => {
    const canCheckForReview =
      launchAnnouncementEligible &&
      Boolean(authenticatedPushUserId) &&
      !launchAnnouncement.visible;
    if (!canCheckForReview) return undefined;

    let cancelled = false;
    let reviewTimer: ReturnType<typeof setTimeout> | null = null;

    const checkReturningPlanOwner = () => {
      if (appReviewCheckedForActiveCycleRef.current || appReviewCheckInFlightRef.current) return;
      appReviewCheckedForActiveCycleRef.current = true;

      reviewTimer = setTimeout(() => {
        reviewTimer = null;
        appReviewCheckInFlightRef.current = true;

        void (async () => {
          try {
            const { data, error } = await supabase
              .from('race_plans')
              .select('id, races(race_date)')
              .order('updated_at', { ascending: false })
              .limit(100);
            if (cancelled || error || !data?.length) return;
            // Just after a race, the opinion is asked once the runner has typed a result.
            if (hasRecentRace(data as unknown as Parameters<typeof hasRecentRace>[0])) return;
            await maybePromptForAppReview({ hasExistingPlan: true });
          } finally {
            appReviewCheckInFlightRef.current = false;
            if (cancelled) {
              appReviewCheckedForActiveCycleRef.current = false;
            }
          }
        })();
      }, 1_200);
    };

    if (AppState.currentState === 'active') {
      checkReturningPlanOwner();
    }

    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState !== 'active') {
        appReviewCheckedForActiveCycleRef.current = false;
        if (reviewTimer) {
          clearTimeout(reviewTimer);
          reviewTimer = null;
        }
        return;
      }

      checkReturningPlanOwner();
    });

    return () => {
      cancelled = true;
      if (reviewTimer) {
        clearTimeout(reviewTimer);
        appReviewCheckedForActiveCycleRef.current = false;
      }
      subscription.remove();
    };
  }, [authenticatedPushUserId, launchAnnouncement.visible, launchAnnouncementEligible]);


  const appContent = (
    <>
      <StatusBar style={rootTabUsesBrandHeader ? 'light' : 'dark'} />
      <View style={{ flex: 1 }}>
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: '#0f172a' },
            headerTintColor: '#f1f5f9',
            contentStyle: { backgroundColor: '#0f172a' },
          }}
        >
          <Stack.Screen name="(app)" options={{ title: 'Pace Yourself', headerShown: false }} />
          <Stack.Screen name="(auth)" options={{ headerShown: false }} />
        </Stack>
        {displayedOnboardingTransition ? (
          <View
            pointerEvents={onboardingTransitionExiting ? 'none' : 'auto'}
            style={{
              position: 'absolute',
              top: 0,
              right: 0,
              bottom: 0,
              left: 0,
            }}
          >
            <PlanLoadingScreen
              planName={displayedOnboardingTransition.planName}
              progress={displayedOnboardingTransition.progress}
              variant="create"
              isFinishing={onboardingTransitionExiting}
            />
          </View>
        ) : null}
        {askingLanguage ? (
          <View accessibilityViewIsModal style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }}>
            <LanguageChoiceScreen onSelect={setLocale} suggestedLocale={locale} />
          </View>
        ) : showLaunchOverlay ? (
          <View
            pointerEvents={isLaunchBlocking ? 'auto' : 'none'}
            style={{
              position: 'absolute',
              top: 0,
              right: 0,
              bottom: 0,
              left: 0,
            }}
          >
            <AppLaunchScreen
              title={launchOverlayScreen.title}
              subtitle={launchOverlayScreen.subtitle}
              progress={launchOverlayScreen.progress}
              showSpinner={launchOverlayScreen.showSpinner}
              detail={
                isLaunchBlocking &&
                (shouldHoldForPremium || bootstrappingSession || mergingGuestData)
                  ? t.common.loading
                  : launchOverlayScreen.detail
              }
              showUpdateProgress={isLaunchBlocking && updateState.status === 'downloading'}
              isCompleting={isLaunchOverlayCompleting}
              isFinishing={isLaunchOverlayFinishing}
              primaryAction={
                isLaunchBlocking &&
                !shouldHoldForPremium &&
                !bootstrappingSession &&
                !mergingGuestData &&
                updateState.status === 'error'
                  ? {
                      label: t.common.retry,
                      onPress: () => {
                        startupUpdateRunRef.current = false;
                        void runStartupUpdateCheck();
                      },
                    }
                  : isLaunchBlocking &&
                      !shouldHoldForPremium &&
                      updateState.status === 'rollback'
                    ? {
                        label: t.appUpdate.continueCta,
                        onPress: () => setUpdateState({ status: 'done', detail: null }),
                      }
                    : undefined
              }
              secondaryAction={
                isLaunchBlocking &&
                !shouldHoldForPremium &&
                !bootstrappingSession &&
                !mergingGuestData &&
                updateState.status === 'error'
                  ? {
                      label: t.appUpdate.continueCta,
                      onPress: () => setUpdateState({ status: 'done', detail: null }),
                      variant: 'secondary',
                    }
                  : isLaunchBlocking && updateState.status === 'downloading' && canSkipStartupUpdate
                    ? {
                        label: t.appUpdate.openNowCta,
                        onPress: () => skipStartupUpdateRef.current?.(),
                        variant: 'secondary',
                      }
                    : undefined
              }
            />
          </View>
        ) : null}
        {launchAnnouncement.visible ? (
          <RunnerLaunchAnnouncement
            onClose={launchAnnouncement.dismiss}
            onOpenPlans={() => router.push('/(app)/plans')}
          />
        ) : null}
        <GuestAccountSheetHost />
        <EmailConsentPromptSheet
          accessToken={session && !isAnonymousSession(session) ? session.access_token : null}
          eligible={launchAnnouncementEligible && !launchAnnouncement.visible}
        />
      </View>
    </>
  );

  if (!fontsLoaded && !fontLoadError) {
    return null;
  }

  if (supabaseInitError) {
    return (
      <View style={{ flex: 1, backgroundColor: '#0f172a', padding: 20, paddingTop: 60 }}>
        <Text style={{ color: '#ef4444' }}>Supabase Error: {supabaseInitError}</Text>
      </View>
    );
  }

  return (
    <ErrorBoundary>
      {appContent}
    </ErrorBoundary>
  );
}
