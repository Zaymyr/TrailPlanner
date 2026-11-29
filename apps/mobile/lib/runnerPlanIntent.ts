import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Legacy "pending race" marker written by builds before `authIntent.ts`. Nothing writes it
 * anymore: the post-auth gate reads it once, turns it into a `plan` intent and clears it.
 */
export const LEGACY_PENDING_RACE_KEY = 'runner.pendingRace';
const LEGACY_PENDING_RACE_TTL_MS = 86_400_000;

/** Reads then clears the legacy marker. Returns the race id only when it is valid and under 24 h old. */
export async function takeLegacyPendingRunnerRace(now: number = Date.now()): Promise<string | null> {
  let raceId: string | null = null;
  try {
    const raw = await AsyncStorage.getItem(LEGACY_PENDING_RACE_KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as { raceId?: string; createdAt?: number };
    if (
      typeof value.raceId === 'string' &&
      /^[0-9a-f-]{36}$/i.test(value.raceId) &&
      typeof value.createdAt === 'number' &&
      now - value.createdAt < LEGACY_PENDING_RACE_TTL_MS
    ) {
      raceId = value.raceId;
    }
  } catch {
    /* Invalid local resume state never authorizes creation. */
  }
  try {
    await AsyncStorage.removeItem(LEGACY_PENDING_RACE_KEY);
  } catch {
    /* It expires on its own. */
  }
  return raceId;
}
