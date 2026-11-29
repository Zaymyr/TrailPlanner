import type { Session } from '@supabase/supabase-js';
import { isRunnerProfileReady, type RunnerProfileValues } from './runnerProfileFields';

import { supabase } from './supabase';
import { isPostgrestNetworkFailure } from './offlineCacheFormat';
import {
  isOnboardingUntouched,
  loadOnboardingProgress,
  parseOnboardingStatuses,
  selectProfileWithOnboardingStatuses,
} from './onboardingStatus';
import {
  authIntentDestination,
  consumeAuthIntent,
  peekAuthIntent,
  rememberAuthIntent,
  type AuthIntent,
} from './authIntent';
import { captureAnalyticsEvent } from './posthog';
import { takeLegacyPendingRunnerRace } from './runnerPlanIntent';

const onboardingBypassUntilByUserId = new Map<string, number>();
/** Keeps the welcome onboarding from replacing the screen an account intent resumed on. */
const RESUMED_INTENT_ONBOARDING_BYPASS_MS = 30 * 60_000;
/** Intents already reported as resumed (user, kind, creation time), so repeated gate calls report once. */
const reportedResumedIntents = new Set<string>();

type OnboardingGateProfileRow = {
  plan_onboarding_status: string | null;
  racebook_onboarding_status: string | null;
  supporter_onboarding_status: string | null;
  onboarding_completed_at: string | null;
  full_name: string | null;
  water_bag_liters: number | null;
  utmb_index: number | null;
  comfortable_flat_pace_min_per_km: number | null;
  weight_kg: number | null;
  height_cm: number | null;
  default_carbs_g_per_hour: number | null;
  default_water_ml_per_hour: number | null;
  default_sodium_mg_per_hour: number | null;
};

function hasSavedOnboardingProfileData(profile: OnboardingGateProfileRow | null) {
  if (!profile) {
    return false;
  }

  return profile.onboarding_completed_at != null || isRunnerProfileReady(profile as RunnerProfileValues);
}

export function markOnboardingJustCompleted(userId: string, ttlMs = 60_000) {
  onboardingBypassUntilByUserId.set(userId, Date.now() + ttlMs);
}

export async function shouldOpenOnboarding(session: Session | null | undefined) {
  if (!session?.user.id) {
    return false;
  }
  if (!session.user.is_anonymous && await peekAuthIntent()) return false;

  const bypassUntil = onboardingBypassUntilByUserId.get(session.user.id) ?? 0;
  if (bypassUntil > Date.now()) {
    return false;
  }

  onboardingBypassUntilByUserId.delete(session.user.id);

  const profileResult = await selectProfileWithOnboardingStatuses<OnboardingGateProfileRow>(
    session.user.id,
    'onboarding_completed_at, full_name, water_bag_liters, utmb_index, comfortable_flat_pace_min_per_km, weight_kg, height_cm, default_carbs_g_per_hour, default_water_ml_per_hour, default_sodium_mg_per_hour',
  );

  if (profileResult.error) {
    console.error('Unable to resolve onboarding gate profile:', profileResult.error);
    return false;
  }

  const profile = (profileResult.data as OnboardingGateProfileRow | null) ?? null;
  if (profile?.plan_onboarding_status || profile?.racebook_onboarding_status || profile?.supporter_onboarding_status) {
    return isOnboardingUntouched(parseOnboardingStatuses(profile));
  }

  if (hasSavedOnboardingProfileData(profile)) {
    return false;
  }

  const favoritesResult = await supabase
    .from('user_favorite_products')
    .select('product_id', { count: 'exact', head: true })
    .eq('user_id', session.user.id);

  if (favoritesResult.error) {
    console.error('Unable to resolve onboarding gate favorites:', favoritesResult.error);
    return false;
  }

  return (favoritesResult.count ?? 0) === 0;
}

/**
 * The pending account intent, after folding in the legacy pending-race marker once
 * (a legacy marker never overrides a current intent).
 */
async function readPendingAuthIntent(): Promise<AuthIntent | null> {
  const legacyRaceId = await takeLegacyPendingRunnerRace();
  const current = await peekAuthIntent();
  if (current || !legacyRaceId) return current;
  await rememberAuthIntent({ kind: 'plan', raceId: legacyRaceId });
  return peekAuthIntent();
}

/**
 * Routes an identified account to what it wanted before the account wall. The intent is
 * only read here: the destination consumes it on arrival (`plan/new` for `plan`, the
 * profile for `premium`), so repeated gate calls (route guard, auth callback) agree.
 * A `favorite` intent has no consuming screen and is cleared here.
 */
async function resumeAuthIntent(userId: string, intent: AuthIntent) {
  if (intent.kind === 'favorite') await consumeAuthIntent();
  markOnboardingJustCompleted(userId, RESUMED_INTENT_ONBOARDING_BYPASS_MS);
  const reportKey = `${userId}:${intent.kind}:${intent.createdAt}`;
  if (!reportedResumedIntents.has(reportKey)) {
    reportedResumedIntents.add(reportKey);
    captureAnalyticsEvent('auth intent resumed', { kind: intent.kind });
  }
  return authIntentDestination(intent);
}

export async function getPostAuthRoute(session: Session | null | undefined) {
  if (!session?.user.id) return '/(app)/catalog';
  if (!session.user.is_anonymous) {
    const intent = await readPendingAuthIntent();
    if (intent) return resumeAuthIntent(session.user.id, intent);
  }

  const profileResult = await selectProfileWithOnboardingStatuses(session.user.id);
  const { data, error } = profileResult;

  // Offline launch: open the plans, whose RaceBooks and plans have device copies.
  if (isPostgrestNetworkFailure(profileResult)) return '/(app)/plans';

  if (error || !data) {
    return (await shouldOpenOnboarding(session)) ? '/(app)/onboarding' : '/(app)/catalog';
  }

  const statuses = parseOnboardingStatuses(data);
  if (isOnboardingUntouched(statuses)) {
    return '/(app)/onboarding';
  }

  const progress = await loadOnboardingProgress();
  if (!progress || statuses[progress.kind] !== 'in_progress') return '/(app)/catalog';

  if (progress.kind === 'supporter') {
    return progress.stage === 'supporter' && progress.selectedRaceId
      ? `/(app)/courses/supporter-guide/${progress.selectedRaceId}?onboarding=supporter&returnTo=catalog`
      : '/(app)/catalog?onboarding=supporter';
  }

  if (progress.kind === 'racebook') {
    return progress.stage === 'racebook' && progress.selectedRaceId
      ? `/(app)/race/${progress.selectedRaceId}/racebook?onboarding=racebook`
      : '/(app)/catalog?onboarding=racebook';
  }

  if (progress.stage === 'setup') return '/(app)/onboarding?flow=plan';
  if (progress.stage === 'nutrition') return '/(app)/nutrition?onboarding=plan';
  if (progress.stage === 'plan' && progress.selectedRaceId) {
    return `/(app)/plan/new?catalogRaceId=${progress.selectedRaceId}&onboarding=plan`;
  }
  return '/(app)/catalog?onboarding=plan';
}
