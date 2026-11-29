import { beforeEach, describe, expect, it, vi } from 'vitest';

const store = new Map<string, string>();
const mocks = vi.hoisted(() => ({
  capture: vi.fn(),
  selectProfile: vi.fn(),
  isUntouched: vi.fn(),
  loadProgress: vi.fn(),
}));

vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: vi.fn(async (key: string) => store.get(key) ?? null),
    setItem: vi.fn(async (key: string, value: string) => {
      store.set(key, value);
    }),
    removeItem: vi.fn(async (key: string) => {
      store.delete(key);
    }),
  },
}));
vi.mock('./supabase', () => ({ supabase: {} }));
vi.mock('./posthog', () => ({ captureAnalyticsEvent: mocks.capture }));
vi.mock('./offlineCacheFormat', () => ({ isPostgrestNetworkFailure: () => false }));
vi.mock('./onboardingStatus', () => ({
  isOnboardingUntouched: mocks.isUntouched,
  loadOnboardingProgress: mocks.loadProgress,
  parseOnboardingStatuses: () => ({ plan: 'completed', racebook: 'completed', supporter: 'completed' }),
  selectProfileWithOnboardingStatuses: mocks.selectProfile,
}));

import { AUTH_INTENT_STORAGE_KEY, consumeAuthIntent, peekAuthIntent, rememberAuthIntent } from './authIntent';
import { getPostAuthRoute, shouldOpenOnboarding } from './onboardingGate';
import { LEGACY_PENDING_RACE_KEY } from './runnerPlanIntent';

const RACE_ID = '123e4567-e89b-12d3-a456-426614174000';
const OTHER_RACE_ID = '223e4567-e89b-12d3-a456-426614174000';
const PLAN_ROUTE = `/(app)/plan/new?catalogRaceId=${RACE_ID}&onboarding=plan`;
const PREMIUM_ROUTE = '/(app)/profile?tab=settings&resume=premium';

let userCounter = 0;
// A fresh user id per test: the onboarding bypass is kept in memory per user.
const account = () => ({ user: { id: `user-${++userCounter}`, is_anonymous: false } }) as never;
const guest = { user: { id: 'guest-1', is_anonymous: true } } as never;

function resumedEvents() {
  return mocks.capture.mock.calls.filter(([name]) => name === 'auth intent resumed');
}

describe('getPostAuthRoute', () => {
  beforeEach(() => {
    store.clear();
    vi.clearAllMocks();
    mocks.selectProfile.mockResolvedValue({ data: { onboarding_completed_at: 'x' }, error: null });
    mocks.isUntouched.mockReturnValue(false);
    mocks.loadProgress.mockResolvedValue(null);
  });

  it('routes a plan intent to the race the guest chose and leaves it for plan/new to consume', async () => {
    await rememberAuthIntent({ kind: 'plan', raceId: RACE_ID });

    await expect(getPostAuthRoute(account())).resolves.toBe(PLAN_ROUTE);
    expect(await peekAuthIntent()).toMatchObject({ kind: 'plan', raceId: RACE_ID });
    expect(mocks.capture).toHaveBeenCalledWith('auth intent resumed', { kind: 'plan' });
  });

  it('routes a premium intent to the profile settings and leaves it for the profile to consume', async () => {
    await rememberAuthIntent({ kind: 'premium', source: 'profile' });

    await expect(getPostAuthRoute(account())).resolves.toBe(PREMIUM_ROUTE);
    expect(await peekAuthIntent()).toMatchObject({ kind: 'premium' });
    expect(mocks.capture).toHaveBeenCalledWith('auth intent resumed', { kind: 'premium' });
  });

  it('returns the same destination on repeated calls and reports the resume once', async () => {
    const session = account();
    await rememberAuthIntent({ kind: 'premium', source: 'feature_gate' });

    await expect(getPostAuthRoute(session)).resolves.toBe(PREMIUM_ROUTE);
    await expect(getPostAuthRoute(session)).resolves.toBe(PREMIUM_ROUTE);
    expect(store.has(AUTH_INTENT_STORAGE_KEY)).toBe(true);
    expect(resumedEvents()).toHaveLength(1);
  });

  it('clears a favorite intent itself, since no screen consumes it', async () => {
    await rememberAuthIntent({ kind: 'favorite', raceId: RACE_ID });

    await expect(getPostAuthRoute(account())).resolves.toBe('/(app)/catalog');
    expect(store.has(AUTH_INTENT_STORAGE_KEY)).toBe(false);
    expect(mocks.capture).toHaveBeenCalledWith('auth intent resumed', { kind: 'favorite' });
  });

  it('turns the legacy pending-race key into a plan intent once, then clears the key', async () => {
    store.set(LEGACY_PENDING_RACE_KEY, JSON.stringify({ raceId: RACE_ID, createdAt: Date.now() }));

    await expect(getPostAuthRoute(account())).resolves.toBe(PLAN_ROUTE);
    expect(store.has(LEGACY_PENDING_RACE_KEY)).toBe(false);
    expect(await peekAuthIntent()).toMatchObject({ kind: 'plan', raceId: RACE_ID });
  });

  it('never lets the legacy key override a current intent', async () => {
    store.set(LEGACY_PENDING_RACE_KEY, JSON.stringify({ raceId: OTHER_RACE_ID, createdAt: Date.now() }));
    await rememberAuthIntent({ kind: 'premium', source: 'profile' });

    await expect(getPostAuthRoute(account())).resolves.toBe(PREMIUM_ROUTE);
    expect(store.has(LEGACY_PENDING_RACE_KEY)).toBe(false);
  });

  it('ignores and clears an expired legacy key', async () => {
    store.set(
      LEGACY_PENDING_RACE_KEY,
      JSON.stringify({ raceId: RACE_ID, createdAt: Date.now() - 25 * 60 * 60 * 1000 }),
    );

    await expect(getPostAuthRoute(account())).resolves.toBe('/(app)/catalog');
    expect(store.has(LEGACY_PENDING_RACE_KEY)).toBe(false);
    expect(store.has(AUTH_INTENT_STORAGE_KEY)).toBe(false);
  });

  it('goes through the regular routing when there is no intent', async () => {
    await expect(getPostAuthRoute(account())).resolves.toBe('/(app)/catalog');
    expect(mocks.capture).not.toHaveBeenCalled();
  });

  it('falls back to the regular routing once the destination consumed the intent', async () => {
    const session = account();
    await rememberAuthIntent({ kind: 'plan', raceId: RACE_ID });

    await expect(getPostAuthRoute(session)).resolves.toBe(PLAN_ROUTE);
    await consumeAuthIntent();
    await expect(getPostAuthRoute(session)).resolves.toBe('/(app)/catalog');
  });

  it('keeps the intent untouched while the session is still a guest', async () => {
    await rememberAuthIntent({ kind: 'plan', raceId: RACE_ID });

    await expect(getPostAuthRoute(guest)).resolves.toBe('/(app)/catalog');
    expect(store.has(AUTH_INTENT_STORAGE_KEY)).toBe(true);
    expect(mocks.capture).not.toHaveBeenCalled();
  });

  it('keeps the onboarding gate quiet while the intent is pending and after the destination consumed it', async () => {
    mocks.selectProfile.mockResolvedValue({ data: { plan_onboarding_status: 'not_started' }, error: null });
    mocks.isUntouched.mockReturnValue(true);
    const fresh = account();
    await rememberAuthIntent({ kind: 'plan', raceId: RACE_ID });

    await expect(shouldOpenOnboarding(fresh)).resolves.toBe(false);

    await getPostAuthRoute(fresh);
    await consumeAuthIntent();

    await expect(shouldOpenOnboarding(fresh)).resolves.toBe(false);
  });

  it('still opens the onboarding for an untouched account without any intent', async () => {
    mocks.selectProfile.mockResolvedValue({ data: { plan_onboarding_status: 'not_started' }, error: null });
    mocks.isUntouched.mockReturnValue(true);

    await expect(shouldOpenOnboarding(account())).resolves.toBe(true);
  });
});
