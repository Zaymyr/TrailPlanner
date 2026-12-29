import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import type { PlanRow } from '../components/plans/types';
import { ensureAppSession } from '../lib/appSession';
import { captureAnalyticsEvent } from '../lib/posthog';
import { setRaceEventFavorite } from '../lib/raceFavorites';
import type { RaceResult } from '../lib/raceResult';
import {
  buildSeason, resolveSeasonFlatPace, type SeasonFormat, type SeasonGoalLevel, type SeasonItem, type SeasonStatus,
} from '../lib/season';
import {
  addManualSeasonRace,
  clearSeasonGoal,
  deleteSeasonRow,
  EMPTY_SEASON_DATA,
  fetchSeasonData,
  readOfflineSeasonData,
  saveSeasonAnswer,
  type SeasonRowPatch,
  updateSeasonRow,
  upsertSeasonRace,
  type ManualSeasonRace,
  type SeasonAnswer,
  type SeasonData,
  type SeasonRaceInput,
} from '../lib/seasonApi';

async function requireUserId() {
  const session = await ensureAppSession();
  if (!session?.user.id) throw new Error('Missing session.');
  return session.user.id;
}

function toRaceInput(item: SeasonItem, format: SeasonFormat | null): SeasonRaceInput | null {
  const event = { name: item.title, location: item.location, race_date: item.date };
  if (format) return { event, format };
  if (!item.raceId) return null;
  return {
    event,
    format: {
      id: item.raceId,
      name: item.formatName ?? item.title,
      race_date: item.date,
      distance_km: item.distanceKm,
      elevation_gain_m: item.elevationGainM,
    },
  };
}

/** The season of the runner: hearts, declared races, plans and results as one dated list. */
export function useSeason({ plans, userId, offline, ready, onSessionCreated }: {
  plans: PlanRow[];
  userId: string | null;
  offline: boolean;
  /** False while the plans are loading: they decide which races are read. */
  ready: boolean;
  /** A guest's first change opens a session: the screen must read its data as that user. */
  onSessionCreated: () => void;
}) {
  const [loaded, setLoaded] = useState<{ userId: string | null; data: SeasonData } | null>(null);
  const [failed, setFailed] = useState(false);
  const requestRef = useRef(0);

  const load = useCallback(async () => {
    const request = requestRef.current + 1;
    requestRef.current = request;
    const apply = (data: SeasonData, didFail: boolean) => {
      if (requestRef.current !== request) return;
      setLoaded({ userId, data });
      setFailed(didFail);
    };
    try {
      if (offline) {
        apply((await readOfflineSeasonData(userId)) ?? EMPTY_SEASON_DATA, false);
        return;
      }
      apply(await fetchSeasonData(userId, plans), false);
    } catch (error) {
      console.warn('Unable to load the season.', error);
      const stored = await readOfflineSeasonData(userId);
      if (requestRef.current !== request) return;
      // Already on screen: keep it rather than replacing it with an older copy.
      setLoaded((current) => (current?.userId === userId ? current : { userId, data: stored ?? EMPTY_SEASON_DATA }));
      setFailed(true);
    }
  }, [offline, plans, userId]);

  // The plans are read again on every focus and pull to refresh, which reloads the season with them.
  useEffect(() => {
    if (ready) void load();
    return () => {
      requestRef.current += 1;
    };
  }, [load, ready]);

  const data = loaded?.userId === userId ? loaded.data : null;
  const flatPaceMinPerKm = resolveSeasonFlatPace(data?.profile ?? null);
  const season = useMemo(
    () => buildSeason({ ...(data ?? EMPTY_SEASON_DATA), plans, flatPaceMinPerKm }),
    [data, flatPaceMinPerKm, plans],
  );

  const refresh = useCallback(async (ownerId?: string) => {
    if (ownerId && ownerId !== userId) onSessionCreated();
    else await load();
  }, [load, onSessionCreated, userId]);

  const writeRow = useCallback(async (
    item: SeasonItem,
    patch: SeasonRowPatch,
    format: SeasonFormat | null = null,
  ) => {
    const ownerId = await requireUserId();
    const race = toRaceInput(item, format);
    if (item.row) {
      const changesRace = format && format.id !== item.row.race_id;
      await updateSeasonRow(ownerId, item.row.id, patch, changesRace && race ? race : undefined);
    } else {
      if (!race) throw new Error('A distance is needed first.');
      await upsertSeasonRace(ownerId, race, patch);
    }
    return ownerId;
  }, []);

  const chooseDistance = useCallback(async (item: SeasonItem, format: SeasonFormat) => {
    const ownerId = await writeRow(item, {}, format);
    captureAnalyticsEvent('season distance chosen', {
      event_id: item.eventId, race_id: format.id, source: 'season', changed: Boolean(item.raceId),
    });
    await refresh(ownerId);
  }, [refresh, writeRow]);

  const setStatus = useCallback(async (item: SeasonItem, status: SeasonStatus) => {
    const ownerId = await writeRow(item, { status });
    // "Favorite" is the heart itself: a planned race without one gets it.
    if (status === 'interested' && item.eventId && !item.isFavorite) await setRaceEventFavorite(item.eventId, true);
    captureAnalyticsEvent('season race status updated', { event_id: item.eventId, race_id: item.raceId, status });
    await refresh(ownerId);
  }, [refresh, writeRow]);

  const setGoalLevel = useCallback(async (item: SeasonItem, level: SeasonGoalLevel) => {
    const ownerId = await requireUserId();
    if (level === 'main') await clearSeasonGoal(ownerId);
    await writeRow(item, { is_goal: level === 'main', is_secondary_goal: level === 'secondary' });
    captureAnalyticsEvent('season goal updated', {
      event_id: item.eventId, race_id: item.raceId, is_goal: level === 'main', goal_level: level,
    });
    await refresh(ownerId);
  }, [refresh, writeRow]);

  const removeRace = useCallback(async (item: SeasonItem) => {
    if (item.row) await deleteSeasonRow(await requireUserId(), item.row.id);
    const sharesEvent = item.eventId && [...season.upcoming, ...season.olderPast, ...(season.lastPast ? [season.lastPast] : [])]
      .some((other) => other.key !== item.key && other.eventId === item.eventId && other.row);
    if (item.eventId && item.isFavorite && !sharesEvent) await setRaceEventFavorite(item.eventId, false);
    captureAnalyticsEvent('season race removed', { event_id: item.eventId, race_id: item.raceId });
    await refresh();
  }, [refresh, season]);

  const saveAnswer = useCallback(async (answer: SeasonAnswer, source: 'pace' | 'utmb' | 'itra' | 'past_race') => {
    const ownerId = await requireUserId();
    await saveSeasonAnswer(ownerId, answer);
    captureAnalyticsEvent('season time estimated', { source });
    await refresh(ownerId);
  }, [refresh]);

  const addManualRace = useCallback(async (race: ManualSeasonRace) => {
    const ownerId = await requireUserId();
    await addManualSeasonRace(ownerId, race);
    captureAnalyticsEvent('season race added', {
      source: 'manual', status: race.status, has_course: Boolean(race.distanceKm && race.elevationGainM),
    });
    await refresh(ownerId);
  }, [refresh]);

  /** A result typed after the race shows on its bib at once. */
  const applyResult = useCallback((result: RaceResult) => {
    setLoaded((current) => current && ({
      ...current,
      data: { ...current.data, results: [...current.data.results.filter((row) => row.raceId !== result.raceId), result] },
    }));
  }, []);

  return {
    season,
    loading: data === null,
    failed,
    flatPaceMinPerKm,
    profile: data?.profile ?? null,
    reload: load,
    chooseDistance,
    setStatus,
    setGoalLevel,
    removeRace,
    saveAnswer,
    addManualRace,
    applyResult,
  };
}
