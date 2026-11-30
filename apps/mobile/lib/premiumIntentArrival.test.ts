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

import { authIntentDestination, peekAuthIntent, rememberAuthIntent } from './authIntent';
import { getPostAuthRoute } from './onboardingGate';
import { consumePremiumIntentOnArrival } from './premiumIntentArrival';

const RACE_ID = '123e4567-e89b-12d3-a456-426614174000';
const PREMIUM_ROUTE = '/(app)/profile?tab=settings&resume=premium';

let userCounter = 0;
const account = () => ({ user: { id: `arrival-user-${++userCounter}`, is_anonymous: false } }) as never;

describe('consumePremiumIntentOnArrival', () => {
  beforeEach(() => {
    store.clear();
    vi.clearAllMocks();
    mocks.selectProfile.mockResolvedValue({ data: { onboarding_completed_at: 'x' }, error: null });
    mocks.isUntouched.mockReturnValue(false);
    mocks.loadProgress.mockResolvedValue(null);
  });

  it('clears the premium intent as soon as an account arrives with resume=premium, billing ready or not', async () => {
    await rememberAuthIntent({ kind: 'premium', source: 'profile' });

    await expect(consumePremiumIntentOnArrival({ resumeParam: 'premium', isAnonymous: false })).resolves.toBe(true);
    expect(await peekAuthIntent()).toBeNull();
  });

  it('keeps the intent for a guest session or without the resume parameter', async () => {
    await rememberAuthIntent({ kind: 'premium', source: 'feature_gate' });

    await expect(consumePremiumIntentOnArrival({ resumeParam: 'premium', isAnonymous: true })).resolves.toBe(false);
    await expect(consumePremiumIntentOnArrival({ resumeParam: undefined, isAnonymous: false })).resolves.toBe(false);
    expect(await peekAuthIntent()).toMatchObject({ kind: 'premium' });
  });

  it('leaves a newer plan intent for plan/new', async () => {
    await rememberAuthIntent({ kind: 'plan', raceId: RACE_ID });

    await expect(consumePremiumIntentOnArrival({ resumeParam: ['premium'], isAnonymous: false })).resolves.toBe(false);
    expect(await peekAuthIntent()).toMatchObject({ kind: 'plan', raceId: RACE_ID });
  });

  it('ends the resume loop: after arrival the gate no longer reopens the profile', async () => {
    const session = account();
    await rememberAuthIntent({ kind: 'premium', source: 'profile' });

    const destination = await getPostAuthRoute(session);
    expect(destination).toBe(PREMIUM_ROUTE);
    expect(destination).toBe(authIntentDestination({ kind: 'premium', source: 'profile', createdAt: 0 }));

    await consumePremiumIntentOnArrival({ resumeParam: 'premium', isAnonymous: false });

    await expect(getPostAuthRoute(session)).resolves.toBe('/(app)/catalog');
    expect(mocks.capture.mock.calls.filter(([name]) => name === 'auth intent resumed')).toHaveLength(1);
  });
});
