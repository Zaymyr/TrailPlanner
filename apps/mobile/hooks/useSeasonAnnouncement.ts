import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';

import { isDemoRaceEventId } from '../lib/demoRace';
import { captureAnalyticsEvent } from '../lib/posthog';
import { fetchRaceFavoriteEventIds } from '../lib/raceFavorites';
import { getSeasonAnnouncementStorageKey, shouldShowSeasonAnnouncement } from '../lib/seasonAnnouncement';
import { supabase } from '../lib/supabase';

const shownThisSession = new Set<string>();

/** True when the season will not open empty: a plan or a favorite is already there. */
async function hasSeasonContent(): Promise<boolean> {
  const [plans, favorites] = await Promise.all([
    supabase.from('race_plans').select('races(event_id)').not('race_id', 'is', null).limit(20),
    fetchRaceFavoriteEventIds(),
  ]);
  if (plans.error) throw plans.error;
  type PlanRace = { event_id: string | null };
  const rows = (plans.data ?? []) as { races: PlanRace | PlanRace[] | null }[];
  const planEventIds = rows.map(({ races }) => (Array.isArray(races) ? races[0] : races)?.event_id ?? null);
  // The demo race is not part of a season.
  return [...planEventIds, ...favorites].some((eventId) => eventId !== null && !isDemoRaceEventId(eventId));
}

/** One-time presentation of « Ma saison » to a runner who knew the app before it. */
export function useSeasonAnnouncement(userId: string | null, accountCreatedAt: string | null, eligible: boolean) {
  const [shown, setShown] = useState<{ key: string; hasRaces: boolean } | null>(null);
  const key = userId ? getSeasonAnnouncementStorageKey(userId) : null;

  useEffect(() => {
    let active = true;
    if (!key || !userId || !eligible || shown?.key === key) return undefined;
    void (async () => {
      try {
        const seen = shownThisSession.has(key) || (await AsyncStorage.getItem(key)) !== null;
        if (!active || !shouldShowSeasonAnnouncement(accountCreatedAt, seen)) return;
        // Without the network the generic wording is shown.
        const hasRaces = await hasSeasonContent().catch(() => false);
        if (!active) return;
        shownThisSession.add(key);
        setShown({ key, hasRaces });
        captureAnalyticsEvent('season announcement shown', { has_races: hasRaces });
        // Marked at presentation: every way out keeps it a one-time message.
        await AsyncStorage.setItem(key, '1');
      } catch { /* Unreadable storage: stay silent rather than repeat the message. */ }
    })();
    return () => { active = false; };
  }, [accountCreatedAt, eligible, key, shown?.key, userId]);

  const [dismissedKey, setDismissedKey] = useState<string | null>(null);
  const dismiss = useCallback(() => setDismissedKey(key), [key]);
  const visible = Boolean(eligible && key && shown?.key === key && dismissedKey !== key);
  return { visible, hasRaces: shown?.hasRaces ?? false, dismiss };
}
