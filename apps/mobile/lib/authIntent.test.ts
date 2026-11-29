import { beforeEach, describe, expect, it, vi } from 'vitest';

const store = new Map<string, string>();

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

import {
  AUTH_INTENT_STORAGE_KEY,
  AUTH_INTENT_TTL_MS,
  authIntentDestination,
  consumeAuthIntent,
  peekAuthIntent,
  rememberAuthIntent,
} from './authIntent';

const RACE_ID = '123e4567-e89b-12d3-a456-426614174000';

describe('authIntent', () => {
  beforeEach(() => {
    store.clear();
    vi.useRealTimers();
  });

  it('round-trips each intent kind', async () => {
    await rememberAuthIntent({ kind: 'premium', source: 'feature_gate' });
    expect(await peekAuthIntent()).toMatchObject({ kind: 'premium', source: 'feature_gate' });

    await rememberAuthIntent({ kind: 'plan', raceId: RACE_ID });
    expect(await peekAuthIntent()).toMatchObject({ kind: 'plan', raceId: RACE_ID });

    await rememberAuthIntent({ kind: 'favorite', raceId: RACE_ID });
    expect(await peekAuthIntent()).toMatchObject({ kind: 'favorite', raceId: RACE_ID });
  });

  it('uses the versioned storage key and stamps createdAt', async () => {
    await rememberAuthIntent({ kind: 'premium', source: 'profile' });
    const raw = store.get(AUTH_INTENT_STORAGE_KEY);
    expect(AUTH_INTENT_STORAGE_KEY).toBe('pace.authIntent.v1');
    expect(typeof JSON.parse(raw as string).createdAt).toBe('number');
  });

  it('keeps the intent on peek and clears it on consume', async () => {
    await rememberAuthIntent({ kind: 'favorite', raceId: RACE_ID });
    expect(await peekAuthIntent()).not.toBeNull();
    expect(await peekAuthIntent()).not.toBeNull();
    expect(await consumeAuthIntent()).toMatchObject({ kind: 'favorite', raceId: RACE_ID });
    expect(await consumeAuthIntent()).toBeNull();
    expect(store.has(AUTH_INTENT_STORAGE_KEY)).toBe(false);
  });

  it('expires after 24 hours', async () => {
    await rememberAuthIntent({ kind: 'plan', raceId: RACE_ID });
    const { createdAt } = JSON.parse(store.get(AUTH_INTENT_STORAGE_KEY) as string) as { createdAt: number };

    expect(await peekAuthIntent(createdAt + AUTH_INTENT_TTL_MS - 1)).not.toBeNull();
    expect(await peekAuthIntent(createdAt + AUTH_INTENT_TTL_MS)).toBeNull();
    expect(await consumeAuthIntent(createdAt + AUTH_INTENT_TTL_MS + 1)).toBeNull();
    expect(store.has(AUTH_INTENT_STORAGE_KEY)).toBe(false);
  });

  it('returns null on corrupted or malformed data without throwing', async () => {
    store.set(AUTH_INTENT_STORAGE_KEY, '{not json');
    expect(await peekAuthIntent()).toBeNull();
    expect(await consumeAuthIntent()).toBeNull();

    store.set(AUTH_INTENT_STORAGE_KEY, JSON.stringify({ kind: 'plan', createdAt: Date.now() }));
    expect(await peekAuthIntent()).toBeNull();

    store.set(AUTH_INTENT_STORAGE_KEY, JSON.stringify({ kind: 'unknown', createdAt: Date.now() }));
    expect(await peekAuthIntent()).toBeNull();
  });

  it('maps each intent to its destination', () => {
    const createdAt = 1;
    expect(authIntentDestination({ kind: 'premium', source: 'profile', createdAt })).toBe(
      '/(app)/profile?tab=settings&resume=premium',
    );
    expect(authIntentDestination({ kind: 'plan', raceId: RACE_ID, createdAt })).toBe(
      `/(app)/plan/new?catalogRaceId=${RACE_ID}&onboarding=plan`,
    );
    expect(authIntentDestination({ kind: 'favorite', raceId: RACE_ID, createdAt })).toBe('/(app)/catalog');
  });
});
