import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * What the user wanted to do before creating an account. Persisted so it survives the
 * confirmation e-mail, the deep link back into the app and the Google round trip.
 */
export type AuthIntent =
  | { kind: 'premium'; source: 'profile' | 'feature_gate'; createdAt: number }
  | { kind: 'plan'; raceId: string; createdAt: number }
  | { kind: 'favorite'; raceId: string; createdAt: number };

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

export const AUTH_INTENT_STORAGE_KEY = 'pace.authIntent.v1';
export const AUTH_INTENT_TTL_MS = 24 * 60 * 60 * 1000;

function parseAuthIntent(raw: string | null, now: number): AuthIntent | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Record<string, unknown> | null;
    if (!value || typeof value !== 'object' || typeof value.createdAt !== 'number') return null;
    const age = now - value.createdAt;
    if (age < 0 || age >= AUTH_INTENT_TTL_MS) return null;

    if (value.kind === 'premium' && (value.source === 'profile' || value.source === 'feature_gate')) {
      return { kind: 'premium', source: value.source, createdAt: value.createdAt };
    }
    if (
      (value.kind === 'plan' || value.kind === 'favorite') &&
      typeof value.raceId === 'string' &&
      value.raceId.length > 0
    ) {
      return { kind: value.kind, raceId: value.raceId, createdAt: value.createdAt };
    }
  } catch {
    // A corrupted local intent is simply forgotten.
  }
  return null;
}

export async function rememberAuthIntent(intent: DistributiveOmit<AuthIntent, 'createdAt'>): Promise<void> {
  const stored: AuthIntent = { ...intent, createdAt: Date.now() } as AuthIntent;
  await AsyncStorage.setItem(AUTH_INTENT_STORAGE_KEY, JSON.stringify(stored));
}

/** Reads the pending intent without clearing it. Returns null when absent, invalid or older than 24 h. */
export async function peekAuthIntent(now: number = Date.now()): Promise<AuthIntent | null> {
  try {
    return parseAuthIntent(await AsyncStorage.getItem(AUTH_INTENT_STORAGE_KEY), now);
  } catch {
    return null;
  }
}

/** Reads then clears the pending intent. */
export async function consumeAuthIntent(now: number = Date.now()): Promise<AuthIntent | null> {
  const intent = await peekAuthIntent(now);
  try {
    await AsyncStorage.removeItem(AUTH_INTENT_STORAGE_KEY);
  } catch {
    // Nothing more to do: the intent expires on its own.
  }
  return intent;
}

export function authIntentDestination(intent: AuthIntent): string {
  switch (intent.kind) {
    case 'premium':
      return '/(app)/profile?tab=settings&resume=premium';
    case 'plan':
      return `/(app)/plan/new?catalogRaceId=${intent.raceId}&onboarding=plan`;
    case 'favorite':
      return '/(app)/catalog';
  }
}
