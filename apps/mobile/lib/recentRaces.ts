import AsyncStorage from '@react-native-async-storage/async-storage';

export type RecentRace = {
  raceId: string;
  eventId?: string;
  name: string;
  raceDate?: string;
  openedAt: number;
};

export const RECENT_RACES_STORAGE_KEY = 'pace.recentRaces.v1';
export const RECENT_RACES_MAX = 10;
/** « Consultées récemment » in Mes courses shows the 3 latest races. */
export const RECENT_RACES_VISIBLE = 3;

function isRecentRace(value: unknown): value is RecentRace {
  if (!value || typeof value !== 'object') return false;
  const race = value as Record<string, unknown>;
  return (
    typeof race.raceId === 'string' &&
    race.raceId.length > 0 &&
    typeof race.name === 'string' &&
    typeof race.openedAt === 'number' &&
    (race.eventId === undefined || typeof race.eventId === 'string') &&
    (race.raceDate === undefined || typeof race.raceDate === 'string')
  );
}

async function readAll(): Promise<RecentRace[]> {
  try {
    const raw = await AsyncStorage.getItem(RECENT_RACES_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isRecentRace).sort((a, b) => b.openedAt - a.openedAt);
  } catch {
    return [];
  }
}

/** Records a race opening: most recent first, one entry per raceId, 10 entries at most. */
export async function recordRecentRace(race: Omit<RecentRace, 'openedAt'>, now: number = Date.now()): Promise<void> {
  const entry: RecentRace = { ...race, openedAt: now };
  const others = (await readAll()).filter((existing) => existing.raceId !== race.raceId);
  const next = [entry, ...others].slice(0, RECENT_RACES_MAX);
  await AsyncStorage.setItem(RECENT_RACES_STORAGE_KEY, JSON.stringify(next));
}

/** Most recent first. */
export async function listRecentRaces(limit: number = RECENT_RACES_VISIBLE): Promise<RecentRace[]> {
  return (await readAll()).slice(0, Math.max(0, limit));
}

export async function clearRecentRaces(): Promise<void> {
  await AsyncStorage.removeItem(RECENT_RACES_STORAGE_KEY);
}
