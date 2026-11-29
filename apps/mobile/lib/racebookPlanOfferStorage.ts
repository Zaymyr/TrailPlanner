import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEY = 'pace.racebookPlanOffer.v1';

type PlanOfferRecord = { openCount: number; dismissedAt: number | null };
type PlanOfferStore = Record<string, PlanOfferRecord>;

/** Guide shown since the app process started: the offer stays away from that session. */
let tourShownThisSession = false;
export function markRacebookTourShownThisSession(): void {
  tourShownThisSession = true;
}
export function wasRacebookTourShownThisSession(): boolean {
  return tourShownThisSession;
}

async function readStore(): Promise<PlanOfferStore> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as PlanOfferStore) : {};
  } catch {
    return {};
  }
}

async function writeStore(store: PlanOfferStore): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Decorative state: losing it only shows the offer once more.
  }
}

/** Counts one opening of this race's livret and returns the state including it. */
export async function recordRacebookOpening(raceId: string): Promise<PlanOfferRecord> {
  const store = await readStore();
  const current = store[raceId] ?? { openCount: 0, dismissedAt: null };
  const next = { openCount: current.openCount + 1, dismissedAt: current.dismissedAt };
  await writeStore({ ...store, [raceId]: next });
  return next;
}

export async function dismissRacebookPlanOffer(raceId: string, now: number = Date.now()): Promise<void> {
  const store = await readStore();
  const current = store[raceId] ?? { openCount: 0, dismissedAt: null };
  await writeStore({ ...store, [raceId]: { ...current, dismissedAt: now } });
}
