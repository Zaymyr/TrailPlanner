import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Tabs, useRouter } from 'expo-router';
import type { AuthChangeEvent, Session } from '@supabase/supabase-js';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppHeaderTitle } from '../../components/navigation/AppHeaderTitle';
import { NumericKeyboardAccessory } from '../../components/inputs/NumericKeyboardAccessory';
import { FeedbackHeaderButton } from '../../components/feedback/FeedbackHeaderButton';
import { NativeBuildUpdatePrompt } from '../../components/updates/NativeBuildUpdatePrompt';
import { IconAction } from '../../components/themed/IconAction';
import { BlazeLine } from '../../components/themed/TrailBlaze';
import { Colors } from '../../constants/colors';
import { isAnonymousSession } from '../../lib/appSession';
import { useI18n } from '../../lib/i18n';
import { getActivePlanEditHref } from '../../lib/planEditSession';
import { useUnreadNotificationCount } from '../../hooks/useUnreadNotificationCount';
import {
  addOnboardingStatusListener,
  DEFAULT_ONBOARDING_STATUSES,
  hasPendingOnboarding,
  loadOnboardingStatuses,
  shouldShowProfileOnboardingDot,
} from '../../lib/onboardingStatus';
import { supabase } from '../../lib/supabase';
import { shouldShowProfileAttentionDot } from '../../lib/userNotifications';

export const unstable_settings = {
  initialRouteName: 'catalog',
};

const ROOT_TAB_ROUTES = new Set(['profile', 'catalog', 'plans', 'nutrition']);
const TAB_BAR_CONTENT_HEIGHT = 60;
const TAB_BAR_MIN_BOTTOM_PADDING = 8;

export default function AppLayout() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { locale, t } = useI18n();
  const catalogLabel = locale === 'fr' ? 'Courses' : 'Races';
  const plansTabLabel = t.plans.title;
  const nutritionLabel = t.nutrition.title;
  const renderTabLabel = (label: string, color: string, focused: boolean) => (
    <View style={styles.tabLabelWrap}>
      {/* Shrink-wrapped to the text so the line underlines the whole label. */}
      <View style={styles.tabLabelInner}>
        <Text
          maxFontSizeMultiplier={1.3}
          numberOfLines={1}
          style={[styles.tabBarLabel, { color }]}
        >
          {label}
        </Text>
        {/* Always laid out so the label never shifts; visible on the active tab. */}
        <BlazeLine style={!focused && styles.tabLineHidden} />
      </View>
    </View>
  );
  const [hasPendingProfileOnboarding, setHasPendingProfileOnboarding] = useState(false);
  // Guest until the session says otherwise: no onboarding dot while it is unknown.
  const [isGuestSession, setIsGuestSession] = useState(true);
  const showProfileOnboardingDot = shouldShowProfileOnboardingDot({
    hasPendingOnboarding: hasPendingProfileOnboarding,
    isAnonymous: isGuestSession,
  });
  const unreadNotifications = useUnreadNotificationCount();
  const showProfileAttentionDot = shouldShowProfileAttentionDot({
    hasPendingOnboarding: showProfileOnboardingDot,
    hasUnreadNotifications: unreadNotifications.hasUnread,
  });

  useEffect(() => {
    let cancelled = false;
    const applyStatuses = (statuses = DEFAULT_ONBOARDING_STATUSES) => {
      if (!cancelled) setHasPendingProfileOnboarding(hasPendingOnboarding(statuses));
    };
    const applySession = (session: Session | null) => {
      if (!cancelled) setIsGuestSession(!session || isAnonymousSession(session));
    };
    const refresh = () => {
      void loadOnboardingStatuses().then(applyStatuses).catch(() => undefined);
    };
    refresh();
    void supabase.auth.getSession().then(({ data }: { data: { session: Session | null } }) => applySession(data.session)).catch(() => undefined);
    const removeStatusListener = addOnboardingStatusListener(applyStatuses);
    const { data: authListener } = supabase.auth.onAuthStateChange((_event: AuthChangeEvent, session: Session | null) => {
      applySession(session);
      refresh();
    });
    return () => {
      cancelled = true;
      removeStatusListener();
      authListener.subscription.unsubscribe();
    };
  }, []);
  const getHeaderTitle = (routeName: string) => {
    switch (routeName) {
      case 'profile':
        return t.profile.title;
      case 'catalog':
        return catalogLabel;
      case 'plans':
        return t.plans.title;
      case 'nutrition':
        return nutritionLabel;
      case 'plan/new':
        return t.plans.newPlan;
      case 'plan/[id]/edit':
        return locale === 'fr' ? 'Modifier le plan' : 'Edit plan';
      case 'plan/[id]/summary':
        return t.planSummary.title;
      case 'plan/followed/[id]':
        return t.planFollow.supportingTab;
      case 'training-live':
        return t.trainingLive.title;
      case 'race/[id]/racebook':
        return t.catalog.racebookTitle;
      default:
        return 'Pace Yourself';
    }
  };
  const getFeedbackContext = (routeName: string) => {
    switch (routeName) {
      case 'profile':
        return t.profile.title;
      case 'catalog':
        return catalogLabel;
      case 'plans':
      case 'plan':
        return t.plans.title;
      case 'nutrition':
        return nutritionLabel;
      case 'plan/new':
        return t.plans.newPlan;
      case 'plan/[id]/edit':
        return locale === 'fr' ? 'Edition du plan' : 'Edit plan';
      case 'plan/[id]/summary':
        return t.planSummary.title;
      case 'plan/followed/[id]':
        return t.planFollow.supportingTab;
      case 'training-live':
        return t.trainingLive.title;
      default:
        return routeName;
    }
  };
  const getHeaderTitleRightInset = (routeName: string) => {
    switch (routeName) {
      case 'profile':
        return 116;
      case 'catalog':
        return 160;
      case 'plan/[id]/edit':
        return 120;
      default:
        return 72;
    }
  };

  return (
    <>
      <Tabs
        backBehavior="history"
        initialRouteName="catalog"
        screenOptions={({ route }) => {
        const isRootTab = ROOT_TAB_ROUTES.has(route.name);
        // Nutrition opened from a plan (`from=plan`) is a detour, not the root
        // tab: the root bar is hidden and the back action returns to the plan.
        const nutritionFromPlan = route.name === 'nutrition'
          && (route.params as { from?: string } | undefined)?.from === 'plan';

        return {
          headerShown: !isRootTab,
          headerStyle: { backgroundColor: Colors.background },
          headerTintColor: Colors.textPrimary,
          headerShadowVisible: false,
          headerBackButtonDisplayMode: 'minimal',
          headerTitleAlign: 'left',
          headerTitle: () => <AppHeaderTitle title={getHeaderTitle(route.name)} />,
          headerTitleContainerStyle: {
            left: 16,
            right: getHeaderTitleRightInset(route.name),
          },
          tabBarStyle: nutritionFromPlan ? { display: 'none' } : {
            backgroundColor: Colors.background,
            borderTopColor: Colors.border,
            borderTopWidth: 1,
            shadowColor: '#1A1A1A',
            shadowOffset: { width: 0, height: -2 },
            shadowOpacity: 0.08,
            shadowRadius: 6,
            elevation: 8,
            height:
              TAB_BAR_CONTENT_HEIGHT +
              Math.max(TAB_BAR_MIN_BOTTOM_PADDING, insets.bottom),
            paddingBottom: Math.max(TAB_BAR_MIN_BOTTOM_PADDING, insets.bottom),
          },
          tabBarActiveTintColor: Colors.brandPrimary,
          tabBarInactiveTintColor: Colors.textMuted,
          headerRight: () => (
            <FeedbackHeaderButton contextLabel={getFeedbackContext(route.name)} />
          ),
        };
        }}
      >
      {/* Far left: Courses catalog */}
      <Tabs.Screen
        name="catalog"
        options={{
          title: catalogLabel,
          tabBarLabel: ({ color, focused }) => renderTabLabel(catalogLabel, color, focused),
          tabBarButtonTestID: 'nav-tab-catalog',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="trail-sign" size={size} color={color} />
          ),
        }}
      />

      {/* Second: My races (followed races + optional plans). Route kept as `plans`. */}
      <Tabs.Screen
        name="plans"
        listeners={() => ({
          tabPress: (event) => {
            const activePlanEditHref = getActivePlanEditHref();
            if (!activePlanEditHref) return;

            event.preventDefault();
            router.push(activePlanEditHref as any);
          },
        })}
        options={{
          title: t.plans.title,
          tabBarLabel: ({ color, focused }) => renderTabLabel(plansTabLabel, color, focused),
          tabBarButtonTestID: 'nav-tab-plans',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="flag" size={size} color={color} />
          ),
        }}
      />

      {/* Third: favorite products and catalog. Also opened from the plan workspace
          (`from=plan`) and the plan onboarding (`onboarding=plan`). A tab press
          reuses the last params of its route, so it must clear that context or the
          tab would open without its bar, or replay the guide. */}
      <Tabs.Screen
        name="nutrition"
        listeners={({ navigation, route }) => ({
          tabPress: (event) => {
            const params = route.params as { from?: string; onboarding?: string } | undefined;
            if (navigation.isFocused() || (!params?.from && !params?.onboarding)) return;

            event.preventDefault();
            navigation.navigate('nutrition', {});
          },
        })}
        options={{
          title: nutritionLabel,
          tabBarLabel: ({ color, focused }) => renderTabLabel(nutritionLabel, color, focused),
          tabBarButtonTestID: 'nav-tab-nutrition',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="nutrition" size={size} color={color} />
          ),
        }}
      />

      {/* Far right: Profile */}
      <Tabs.Screen
        name="profile"
        options={{
          title: t.profile.title,
          tabBarLabel: ({ color, focused }) => renderTabLabel(t.profile.title, color, focused),
          tabBarButtonTestID: 'nav-tab-profile',
          tabBarIcon: ({ color, size }) => (
            <View style={styles.profileIconWrap}>
              <Ionicons name="person" size={size} color={color} />
              {showProfileAttentionDot ? (
                <View
                  accessibilityLabel={
                    unreadNotifications.hasUnread && showProfileOnboardingDot
                      ? `${t.profile.notificationsProfileDotLabel}. ${t.onboarding.tours.profileDotLabel}`
                      : unreadNotifications.hasUnread
                      ? t.profile.notificationsProfileDotLabel
                      : t.onboarding.tours.profileDotLabel
                  }
                  style={styles.attentionDot}
                />
              ) : null}
            </View>
          ),
        }}
      />

      {/* Non-tab screens — hidden from tab bar */}
      <Tabs.Screen
        name="race"
        options={{ href: null, headerShown: false }}
      />
      <Tabs.Screen
        name="race/[id]/racebook"
        options={{
          href: null,
          headerLeft: () => (
            <IconAction
              accessibilityLabel={t.common.back}
              onPress={() => router.replace('/(app)/catalog')}
              style={styles.headerBackButton}
              testID="racebook-back-to-catalog"
              variant="back"
            />
          ),
        }}
      />
      {/* Livret supporter: draws its own RaceBook hero and section bar. */}
      <Tabs.Screen
        name="courses/supporter-guide/[raceId]"
        options={{ href: null, headerShown: false, tabBarStyle: { display: 'none' } }}
      />
      <Tabs.Screen
        name="plan"
        options={{ href: null, tabBarStyle: { display: 'none' } }}
      />
      <Tabs.Screen
        name="plan/new"
        options={{ href: null }}
      />
      <Tabs.Screen
        name="plan/[id]/edit"
        options={{ href: null, tabBarStyle: { display: 'none' } }}
      />
      <Tabs.Screen
        name="plan/[id]/summary"
        options={{ href: null, headerRight: () => null, tabBarStyle: { display: 'none' } }}
      />
      {/* Followed shared plan: reached from Mes courses, never a root tab. */}
      <Tabs.Screen
        name="plan/followed/[id]"
        options={{ href: null }}
      />
      <Tabs.Screen
        name="training-live"
        options={{ href: null, tabBarStyle: { display: 'none' } }}
      />
      <Tabs.Screen
        name="onboarding"
        options={{ href: null, headerShown: false, tabBarStyle: { display: 'none' } }}
      />
      </Tabs>
      <NumericKeyboardAccessory />
      <NativeBuildUpdatePrompt
        bottom={TAB_BAR_CONTENT_HEIGHT + Math.max(TAB_BAR_MIN_BOTTOM_PADDING, insets.bottom) + 12}
      />
    </>
  );
}

const styles = StyleSheet.create({
  tabLabelWrap: { width: '100%', alignItems: 'center' },
  tabLabelInner: { maxWidth: '100%', alignItems: 'stretch', gap: 2 },
  tabLineHidden: { opacity: 0 },
  tabBarLabel: {
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
  profileIconWrap: { position: 'relative' },
  attentionDot: {
    position: 'absolute',
    right: -4,
    top: -2,
    width: 9,
    height: 9,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: Colors.background,
    backgroundColor: Colors.danger,
  },
  headerBackButton: { marginLeft: 4 },
});

