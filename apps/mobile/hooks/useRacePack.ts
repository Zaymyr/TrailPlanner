import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';

import type { FavoriteRow, Product } from '../components/nutrition/types';
import { buildInitialPlanValues } from '../components/plan-form/helpers';
import { buildDefaultPlanValues, type UserPlanDefaultsProfile } from '../lib/defaultPlanValues';
import { hasDistributedSupplies } from '../lib/distributeProducts';
import { buildStoredRacePlanFromRow } from '../lib/planSummary';
import { fetchPlansScreenBootstrap } from '../lib/plansScreenBootstrap';
import { loadRacePackChecks, saveRacebookGearCheck } from '../lib/racebookGearChecklist';
import { normalizeStoredPlanValues } from '../lib/raceLivePlan';
import { buildRacePack, getRacePackCheckKey, pickRacePackItem, type RacePackItem, type RacePackRace } from '../lib/racePack';
import { fetchRaceAidStations, fetchRaceElevationProfile, pickBestElevationProfile } from '../lib/raceProfile';
import { buildSeason, resolveSeasonFlatPace } from '../lib/season';
import { EMPTY_SEASON_DATA, fetchSeasonData, readOfflineSeasonData } from '../lib/seasonApi';
import { supabase } from '../lib/supabase';

async function loadNextRace(): Promise<RacePackRace | null> {
  const { plans, userId, offlineSavedAt } = await fetchPlansScreenBootstrap();
  const data = offlineSavedAt
    ? (await readOfflineSeasonData(userId)) ?? EMPTY_SEASON_DATA
    : await fetchSeasonData(userId, plans);
  const flatPaceMinPerKm = resolveSeasonFlatPace(data.profile);
  const item = pickRacePackItem(buildSeason({ ...data, plans, flatPaceMinPerKm }).upcoming);
  if (!item) return null;
  const race = {
    key: item.key,
    raceId: item.raceId,
    planId: item.plan?.id ?? null,
    title: item.title,
    date: item.date,
    missing: null,
    elevationProfile: [],
  };

  if (item.plan) {
    // Same values and course as the plan workspace, so the total is the one the runner finds there.
    const stored = buildStoredRacePlanFromRow(item.plan);
    const values = normalizeStoredPlanValues(stored);
    if (hasDistributedSupplies(values)) return { ...race, values };
    const elevationProfile = pickBestElevationProfile(
      [stored.elevationProfile ?? [], await fetchRaceElevationProfile(item.plan.race_id)],
      values.raceDistanceKm,
    );
    return { ...race, values, elevationProfile };
  }
  if (item.time.kind === 'missing-distance') return { ...race, missing: 'distance', values: null };
  if (item.time.kind === 'missing-pace') return { ...race, missing: 'pace', values: null };

  // No plan yet: the values it would be created with.
  const [profileResult, aidStations, elevationProfile] = await Promise.all([
    supabase
      .from('user_profiles')
      .select('water_bag_liters, default_carbs_g_per_hour, default_water_ml_per_hour, default_sodium_mg_per_hour')
      .eq('user_id', userId)
      .maybeSingle(),
    fetchRaceAidStations(item.raceId),
    fetchRaceElevationProfile(item.raceId),
  ]);
  if (profileResult.error) throw profileResult.error;
  const profile = profileResult.data as UserPlanDefaultsProfile | null;
  return {
    ...race,
    values: buildInitialPlanValues({
      ...buildDefaultPlanValues({ ...profile, comfortable_flat_pace_min_per_km: flatPaceMinPerKm }),
      name: item.title,
      raceDistanceKm: item.distanceKm ?? 0,
      elevationGain: item.elevationGainM ?? 0,
      aidStations,
    }),
    elevationProfile: pickBestElevationProfile([elevationProfile], item.distanceKm ?? 0),
  };
}

/** « À emporter »: what to take for the next race of the season, and what is already in the bag. */
export function useRacePack({ enabled, products, favorites }: {
  enabled: boolean;
  products: Product[];
  favorites: FavoriteRow[];
}) {
  const [race, setRace] = useState<RacePackRace | null>(null);
  const [checkedKeys, setCheckedKeys] = useState<Set<string>>(new Set());
  const [saveFailed, setSaveFailed] = useState(false);
  const requestRef = useRef(0);

  // Plans, season and pace all change from other tabs: read again on every visit.
  useFocusEffect(useCallback(() => {
    if (!enabled) return undefined;
    const request = requestRef.current + 1;
    requestRef.current = request;
    void (async () => {
      try {
        const next = await loadNextRace();
        const checks = next?.raceId ? await loadRacePackChecks(next.raceId).catch(() => new Set<string>()) : new Set<string>();
        if (requestRef.current !== request) return;
        setRace(next);
        setCheckedKeys(checks);
        setSaveFailed(false);
      } catch (error) {
        // An extra on this screen: the products stay usable without it.
        console.warn('Unable to load the race pack.', error);
      }
    })();
    return () => {
      requestRef.current += 1;
    };
  }, [enabled]));

  const pack = useMemo(
    () => (enabled && race ? buildRacePack(race, products, favorites) : null),
    [enabled, favorites, products, race],
  );

  const raceId = race?.raceId ?? null;
  const toggleItem = useCallback(async (item: RacePackItem) => {
    if (!raceId) return;
    const key = getRacePackCheckKey(item);
    const checked = !checkedKeys.has(key);
    const apply = (value: boolean) => setCheckedKeys((current) => {
      const next = new Set(current);
      if (value) next.add(key);
      else next.delete(key);
      return next;
    });
    apply(checked);
    setSaveFailed(false);
    try {
      await saveRacebookGearCheck(raceId, key, checked);
    } catch (error) {
      console.warn('Unable to save the race pack.', error);
      apply(!checked);
      setSaveFailed(true);
    }
  }, [checkedKeys, raceId]);

  return useMemo(
    () => ({ race: enabled ? race : null, pack, checkedKeys, saveFailed, toggleItem }),
    [checkedKeys, enabled, pack, race, saveFailed, toggleItem],
  );
}

export type RacePackController = ReturnType<typeof useRacePack>;
