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

import { AUTH_INTENT_STORAGE_KEY, peekAuthIntent, rememberAuthIntent } from './authIntent';
import {
  clearAuthIntentIfAbandoned,
  markAwaitingEmailConfirmation,
  shouldClearAuthIntentOnAuthExit,
} from './authIntentAbandon';

describe('shouldClearAuthIntentOnAuthExit', () => {
  it('clears when the user leaves without an account', () => {
    expect(shouldClearAuthIntentOnAuthExit({ hasAccount: false, awaitingEmailConfirmation: false })).toBe(true);
  });

  it('keeps the intent once an account exists', () => {
    expect(shouldClearAuthIntentOnAuthExit({ hasAccount: true, awaitingEmailConfirmation: false })).toBe(false);
  });

  it('keeps the intent while the confirmation e-mail is pending', () => {
    expect(shouldClearAuthIntentOnAuthExit({ hasAccount: false, awaitingEmailConfirmation: true })).toBe(false);
  });
});

describe('clearAuthIntentIfAbandoned', () => {
  beforeEach(() => {
    store.clear();
  });

  it('removes the stored intent when an anonymous user backs out', async () => {
    await rememberAuthIntent({ kind: 'premium', source: 'profile' });
    expect(await clearAuthIntentIfAbandoned(false)).toBe(true);
    expect(store.has(AUTH_INTENT_STORAGE_KEY)).toBe(false);
  });

  it('keeps the intent for an identified user', async () => {
    await rememberAuthIntent({ kind: 'plan', raceId: 'r1' });
    expect(await clearAuthIntentIfAbandoned(true)).toBe(false);
    expect(await peekAuthIntent()).toMatchObject({ kind: 'plan', raceId: 'r1' });
  });

  it('keeps the intent after the sign-up reached the mailbox state, once', async () => {
    await rememberAuthIntent({ kind: 'premium', source: 'feature_gate' });
    markAwaitingEmailConfirmation();
    expect(await clearAuthIntentIfAbandoned(false)).toBe(false);
    expect(await peekAuthIntent()).toMatchObject({ kind: 'premium' });
    // A later abandoned attempt is cleared again.
    expect(await clearAuthIntentIfAbandoned(false)).toBe(true);
    expect(await peekAuthIntent()).toBeNull();
  });
});
