import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { readOfflineCache, writeOfflineCache } from '../../lib/offlineCache';
import { isPostgrestNetworkFailure } from '../../lib/offlineCacheFormat';
import { buildLocalDepartureAt, buildRaceDateBase, readOrganizerStartTime } from '../../lib/planDeparture';
import { normalizePlanStartWaves, type PlanStartWave } from '../../lib/planRecapDeparture';
import { applyStoredDepartureTime, getPlanSummaryDepartureTimeStorageKey } from '../../lib/planSummary';
import { supabase } from '../../lib/supabase';

/** Official start of the plan's race, kept on the device for offline summaries. */
type PlanRaceStartCopy = { raceDate: string | null; startTime: string | null; waves: PlanStartWave[]; raceId?: string | null };

export type PlanDeparture = {
  /** The runner's departure: the clock chosen in the recap, else the official start, else now. */
  departureTime: Date;
  setDepartureTime: (next: Date) => void;
  officialDepartureTime: Date | null;
  startWaves: PlanStartWave[];
  /** False while the stored clock and the official start are being read. */
  departureReady: boolean;
  /**
   * True when `departureTime` is a real start (a clock chosen by the runner or the official start),
   * false when it is only the « now » fallback of a plan without a known start.
   */
  departureKnown: boolean;
  /** Catalog race the plan is linked to, when any. */
  raceId: string | null;
};

/**
 * The runner's departure instant of a plan, shared by the recap (which lets the runner change it)
 * and the plan's Ravitos view (which reads it): the clock stored on the device for this plan, else
 * the official start of the linked race (organizer start time, else the first start wave), read
 * online and kept in the `plan-race-start` device copy for offline use.
 */
export function usePlanDeparture(planId: string | null | undefined): PlanDeparture {
  const [departureTime, setDepartureTime] = useState(() => new Date());
  const [officialDepartureTime, setOfficialDepartureTime] = useState<Date | null>(null);
  const [startWaves, setStartWaves] = useState<PlanStartWave[]>([]);
  const [departureReady, setDepartureReady] = useState(false);
  const [departureKnown, setDepartureKnown] = useState(false);
  const [raceId, setRaceId] = useState<string | null>(null);

  useEffect(() => {
    if (!planId) {
      setDepartureReady(false);
      setDepartureKnown(false);
      return undefined;
    }
    let cancelled = false;
    const fallback = new Date();
    setDepartureReady(false);
    Promise.all([
      AsyncStorage.getItem(getPlanSummaryDepartureTimeStorageKey(planId)),
      supabase.from('race_plans').select('race_id,races(race_date,organizer_details)').eq('id', planId).single(),
    ]).then(async ([stored, result]) => {
      if (cancelled) return;
      let raceDate: string | null | undefined;
      let startTime: string | null;
      let waves: PlanStartWave[] = [];
      let linkedRaceId: string | null = null;
      const offlineStart = isPostgrestNetworkFailure(result)
        ? await readOfflineCache<PlanRaceStartCopy>('plan-race-start', planId)
        : null;
      if (offlineStart) {
        // No network: the official start saved with the plan's last online load.
        ({ raceDate, startTime, waves } = offlineStart.data);
        linkedRaceId = offlineStart.data.raceId ?? null;
      } else {
        const row = result.data as { race_id?: string | null; races?: { race_date?: string | null; organizer_details?: unknown } | null } | null;
        raceDate = row?.races?.race_date;
        startTime = readOrganizerStartTime(row?.races?.organizer_details);
        linkedRaceId = row?.race_id ?? null;
        if (row?.race_id) {
          const { data } = await supabase.from('race_start_waves').select('id,name,start_time').eq('race_id', row.race_id).order('order_index', { ascending: true });
          waves = normalizePlanStartWaves(data);
          if (!startTime) startTime = waves[0]?.startTime ?? null;
        }
        if (!result.error) void writeOfflineCache<PlanRaceStartCopy>('plan-race-start', planId, { raceDate: raceDate ?? null, startTime, waves, raceId: linkedRaceId });
      }
      if (cancelled) return;
      const officialIso = buildLocalDepartureAt(raceDate, startTime);
      const official = officialIso ? new Date(officialIso) : null;
      const manual = applyStoredDepartureTime(stored, buildRaceDateBase(raceDate, fallback));
      setStartWaves(waves);
      setRaceId(linkedRaceId);
      setOfficialDepartureTime(official);
      setDepartureTime(manual ?? official ?? fallback);
      setDepartureKnown(Boolean(manual ?? official));
    }).catch(() => {
      if (cancelled) return;
      setDepartureTime(fallback);
      setDepartureKnown(false);
    }).finally(() => !cancelled && setDepartureReady(true));
    return () => { cancelled = true; };
  }, [planId]);

  return { departureTime, setDepartureTime, officialDepartureTime, startWaves, departureReady, departureKnown, raceId };
}
