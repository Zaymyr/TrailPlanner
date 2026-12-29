import { useCallback, useMemo, useRef, useState } from 'react';
import { Alert, Share } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useRouter } from 'expo-router';

import type { PlanRow, RaceSection } from '../components/plans/types';
import type { PlanProduct } from '../components/plan-form/contracts';
import { maybePromptForAppReview } from '../lib/appReview';
import { isDemoRaceEventId } from '../lib/demoRace';
import { useI18n } from '../lib/i18n';
import { clearPlanEditDraft } from '../lib/planEditSession';
import {
  buildPlanSummary,
  buildProductMap,
  buildStoredRacePlanFromRow,
  collectPlanProductIds,
  type PlanSummaryRow,
} from '../lib/planSummary';
import { createPlanShareLink } from '../lib/planShareLinks';
import { fetchPlansScreenBootstrap, readPlansScreenBootstrap } from '../lib/plansScreenBootstrap';
import { captureAnalyticsEvent } from '../lib/posthog';
import { hasRecentRace } from '../lib/raceResult';
import { syncPushDeviceRegistration } from '../lib/pushRegistration';
import { getSession } from '../lib/raceLiveSession';
import { clearUnfinishedPlanReminder, syncLatestUnfinishedPlanReminder } from '../lib/reminderNotifications';
import { supabase } from '../lib/supabase';

export function usePlansScreen() {
  const { locale, t } = useI18n();
  const router = useRouter();
  const initialBootstrapRef = useRef(readPlansScreenBootstrap());
  const [plans, setPlans] = useState<PlanRow[]>(() => initialBootstrapRef.current?.plans ?? []);
  const plansRef = useRef(plans);
  plansRef.current = plans;
  const [isAnonymous, setIsAnonymous] = useState(() => initialBootstrapRef.current?.isAnonymous ?? false);
  const [userId, setUserId] = useState<string | null>(() => initialBootstrapRef.current?.userId ?? null);
  const [loading, setLoading] = useState(() => initialBootstrapRef.current == null);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [offlineSavedAt, setOfflineSavedAt] = useState<string | null>(null);
  const [activePlanId, setActivePlanId] = useState<string | null>(null);
  const [sharingPlanId, setSharingPlanId] = useState<string | null>(null);
  const pushRegistrationPromptedUserIdRef = useRef<string | null>(null);

  const fetchData = useCallback(async (options?: { showLoading?: boolean }) => {
    if (options?.showLoading) {
      setLoading(true);
    }

    setError(null);

    try {
      const bootstrap = await fetchPlansScreenBootstrap();
      setIsAnonymous(bootstrap.isAnonymous);
      setPlans(bootstrap.plans);
      setUserId(bootstrap.userId);
      setOfflineSavedAt(bootstrap.offlineSavedAt);
      // Device copy shown offline: reminders are resynchronized on the next online load.
      if (bootstrap.offlineSavedAt) return bootstrap;

      if (bootstrap.isAnonymous) {
        void syncLatestUnfinishedPlanReminder(bootstrap.plans, {
          title: t.reminders.unfinishedPlanTitle,
          buildBody: (planName) => t.reminders.unfinishedPlanBody.replace('{name}', planName),
          hrefForPlan: (planId) => `/(app)/plan/${planId}/edit`,
        });
      } else {
        void clearUnfinishedPlanReminder();
      }

      return bootstrap;
    } catch (fetchError) {
      const message =
        fetchError instanceof Error ? fetchError.message : t.common.error;
      setError(message);
      return null;
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [t.common.error, t.reminders.unfinishedPlanBody, t.reminders.unfinishedPlanTitle]);

  const syncActivePlan = useCallback(() => {
    setActivePlanId(getSession()?.plan.id ?? null);
  }, []);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;

      void (async () => {
        const bootstrap = await fetchData({ showLoading: initialBootstrapRef.current == null });
        if (cancelled || !bootstrap || bootstrap.offlineSavedAt || bootstrap.isAnonymous || !bootstrap.userId) {
          return;
        }

        const shouldRequestPermission = pushRegistrationPromptedUserIdRef.current !== bootstrap.userId;
        if (shouldRequestPermission) {
          pushRegistrationPromptedUserIdRef.current = bootstrap.userId;
        }

        await syncPushDeviceRegistration({
          locale,
          requestIfNeeded: shouldRequestPermission,
        });
      })();

      initialBootstrapRef.current = null;
      syncActivePlan();
      const reviewTimer = setTimeout(() => {
        // Just after a race, the opinion is asked once the runner has typed a result.
        if (!hasRecentRace(plansRef.current)) void maybePromptForAppReview();
      }, 650);

      return () => {
        cancelled = true;
        clearTimeout(reviewTimer);
      };
    }, [fetchData, locale, syncActivePlan]),
  );

  const handleDelete = useCallback(
    (planId: string) => {
      Alert.alert(t.plans.deleteTitle, t.plans.deleteMessage, [
        { text: t.common.cancel, style: 'cancel' },
        {
          text: t.common.delete,
          style: 'destructive',
          onPress: async () => {
            const { error: deleteError } = await supabase.from('race_plans').delete().eq('id', planId);
            if (deleteError) {
              Alert.alert(t.common.error, deleteError.message);
              return;
            }

            await clearUnfinishedPlanReminder(planId);
            setPlans((current) => {
              const nextPlans = current.filter((plan) => plan.id !== planId);
              if (isAnonymous) {
                void syncLatestUnfinishedPlanReminder(nextPlans, {
                  title: t.reminders.unfinishedPlanTitle,
                  buildBody: (planName) => t.reminders.unfinishedPlanBody.replace('{name}', planName),
                  hrefForPlan: (nextPlanId) => `/(app)/plan/${nextPlanId}/edit`,
                });
              } else {
                void clearUnfinishedPlanReminder();
              }
              return nextPlans;
            });
          },
        },
      ]);
    },
    [
      t.common.cancel,
      t.common.delete,
      t.common.error,
      isAnonymous,
      t.plans.deleteMessage,
      t.plans.deleteTitle,
      t.reminders.unfinishedPlanBody,
      t.reminders.unfinishedPlanTitle,
    ],
  );

  // Plans of a race live on its bib in the season. The ones without a race have no date to stand on, and
  // the demo race is not a race of the runner: both stay below, as cards.
  const sections = useMemo<RaceSection[]>(() => {
    const toSection = (sectionKey: string, eventName: string, data: PlanRow[]): RaceSection[] => (data.length === 0 ? [] : [{
      sectionKey,
      raceId: null,
      eventName,
      isOwned: false,
      data: [...data].sort((left, right) => left.name.localeCompare(right.name)),
    }]);
    return [
      ...toSection('__orphan__', t.plans.noRace, plans.filter((plan) => !plan.race_id)),
      ...toSection('__demo__', t.plans.demoRace, plans.filter((plan) => plan.race_id && isDemoRaceEventId(plan.races?.race_events?.id))),
    ];
  }, [plans, t.plans.demoRace, t.plans.noRace]);

  /** A guest's first season change opened a session: everything is read again as that user. */
  const handleSessionCreated = useCallback(() => {
    void fetchData({ showLoading: false });
  }, [fetchData]);

  const handleRetry = useCallback(() => {
    setError(null);
    void fetchData({ showLoading: true });
  }, [fetchData]);

  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    void fetchData({ showLoading: false });
  }, [fetchData]);

  const handleBrowseRaces = useCallback(() => {
    router.push('/(app)/catalog');
  }, [router]);

  const handleStartFreeTraining = useCallback(() => {
    router.push('/(app)/training-live' as any);
  }, [router]);

  const handleOpenGuestAccountUpgrade = useCallback(() => {
    router.push('/(auth)/signup');
  }, [router]);

  const handleOpenEditPlan = useCallback(
    (planId: string) => {
      router.push(`/(app)/plan/${planId}/edit` as any);
    },
    [router],
  );

  const handleOpenRacePlan = useCallback(
    (planId: string) => {
      router.push(`/(app)/race/${planId}` as any);
    },
    [router],
  );

  const handleRenamePlan = useCallback(
    async (planId: string, name: string) => {
      const nextName = name.trim();
      if (!nextName) return false;

      const updatedAt = new Date().toISOString();
      const { error: renameError } = await supabase
        .from('race_plans')
        .update({ name: nextName, updated_at: updatedAt })
        .eq('id', planId);

      if (renameError) {
        Alert.alert(t.common.error, renameError.message);
        return false;
      }

      clearPlanEditDraft(planId);
      setPlans((current) => {
        const nextPlans = current.map((plan) =>
          plan.id === planId ? { ...plan, name: nextName, updated_at: updatedAt } : plan,
        );
        if (isAnonymous) {
          void syncLatestUnfinishedPlanReminder(nextPlans, {
            title: t.reminders.unfinishedPlanTitle,
            buildBody: (planName) => t.reminders.unfinishedPlanBody.replace('{name}', planName),
            hrefForPlan: (nextPlanId) => `/(app)/plan/${nextPlanId}/edit`,
          });
        }
        return nextPlans;
      });
      return true;
    },
    [
      isAnonymous,
      t.common.error,
      t.reminders.unfinishedPlanBody,
      t.reminders.unfinishedPlanTitle,
    ],
  );

  const handleOpenPlanSummary = useCallback(
    (planId: string) => {
      router.push({ pathname: '/(app)/plan/[id]/edit', params: { id: planId, tab: 'recap' } });
    },
    [router],
  );

  const handleSharePlan = useCallback(
    async (planId: string) => {
      if (sharingPlanId) return;

      const targetPlan = plans.find((plan) => plan.id === planId);
      const departureTime = targetPlan?.departureAt ? new Date(targetPlan.departureAt) : null;
      if (!departureTime || !Number.isFinite(departureTime.getTime())) {
        Alert.alert(
          locale === 'fr' ? 'Heure de départ manquante' : 'Start time missing',
          locale === 'fr'
            ? "Renseigne d'abord ton heure de départ dans le récapitulatif pour partager un planning fiable avec ton équipe."
            : 'Set your start time in the recap first so your crew receives a reliable schedule.',
          [
            { text: t.common.cancel, style: 'cancel' },
            {
              text: locale === 'fr' ? 'Renseigner' : 'Set time',
              onPress: () => handleOpenPlanSummary(planId),
            },
          ],
        );
        return;
      }

      setSharingPlanId(planId);
      try {
        const { data, error: planError } = await supabase
          .from('race_plans')
          .select('id, name, updated_at, planner_values, elevation_profile')
          .eq('id', planId)
          .single();

        if (planError) throw planError;
        if (!data) throw new Error('Plan not found.');

        const storedPlan = buildStoredRacePlanFromRow(data as PlanSummaryRow);
        const productIds = collectPlanProductIds(storedPlan);
        let productMap: Record<string, PlanProduct> = {};

        if (productIds.length > 0) {
          const { data: products, error: productsError } = await supabase
            .from('products')
            .select('id, name, brand, fuel_type, carbs_g, sodium_mg, calories_kcal, serving_size_g')
            .in('id', productIds);
          if (productsError) throw productsError;
          productMap = buildProductMap((products ?? []) as PlanProduct[]);
        }

        const summary = buildPlanSummary(storedPlan, productMap);
        const shareUrl = await createPlanShareLink({ summary, departureTime, locale });
        await Share.share({
          message: `${t.planSummary.shareLinkIntro.replace('{name}', summary.name)}\n${shareUrl}`,
          url: shareUrl,
        });
        captureAnalyticsEvent('plan recap link shared', {
          aid_station_count: summary.checkpoints.length,
          product_count: summary.totalProductUnits,
          source: 'plans_list',
        });
      } catch {
        Alert.alert(t.common.error, t.planSummary.shareFailed);
      } finally {
        setSharingPlanId(null);
      }
    },
    [
      handleOpenPlanSummary,
      locale,
      plans,
      sharingPlanId,
      t.common.cancel,
      t.common.error,
      t.planSummary.shareFailed,
      t.planSummary.shareLinkIntro,
    ],
  );

  return {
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
    handleStartFreeTraining,
    handleOpenGuestAccountUpgrade,
    handleOpenEditPlan,
    handleRenamePlan,
    handleOpenRacePlan,
    handleOpenPlanSummary,
    handleSharePlan,
  };
}
