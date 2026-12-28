import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import type { PlanRow } from '../components/plans/types';
import { captureAnalyticsEvent } from '../lib/posthog';
import {
  compareRaceResult,
  computePlanTimes,
  pickRaceForResult,
  type RaceResult,
} from '../lib/raceResult';
import { fetchRaceResults, saveRaceResult } from '../lib/raceResultApi';

/** Results typed after a race: which race to ask about, and saving the answer. */
export function useRaceResult(plans: PlanRow[], userId: string) {
  // `null` until loaded: the question never shows for a race already answered.
  const [loaded, setLoaded] = useState<{ userId: string; results: RaceResult[] } | null>(null);
  const viewedRaceRef = useRef<string | null>(null);

  // Without any past race there is nothing to ask, so nothing is read.
  const hasPastRace = useMemo(() => pickRaceForResult(plans, []) !== null, [plans]);

  useEffect(() => {
    if (!hasPastRace) return;
    let cancelled = false;
    const raceIds = plans.flatMap((plan) => (plan.race_id ? [plan.race_id] : []));
    fetchRaceResults(userId, raceIds)
      .then((results) => {
        if (!cancelled) setLoaded({ userId, results });
      })
      .catch((error) => console.warn('Unable to load race results.', error));
    return () => {
      cancelled = true;
    };
  }, [hasPastRace, plans, userId]);

  const results = loaded?.userId === userId ? loaded.results : null;
  const current = useMemo(() => (results ? pickRaceForResult(plans, results) : null), [plans, results]);

  const askedRaceId = current && !current.result ? current.plan.race_id : null;
  useEffect(() => {
    if (!askedRaceId || viewedRaceRef.current === askedRaceId) return;
    viewedRaceRef.current = askedRaceId;
    captureAnalyticsEvent('race result question viewed', { race_id: askedRaceId });
  }, [askedRaceId]);

  const save = useCallback(
    async (plan: PlanRow, answer: Omit<RaceResult, 'raceId'>) => {
      if (!plan.race_id) return;
      const result: RaceResult = { ...answer, raceId: plan.race_id };
      const comparison = answer.finishMinutes == null
        ? null
        : compareRaceResult(plan, answer.finishMinutes, answer.stopMinutes ?? 0);
      const plannedMinutes = comparison?.plannedMinutes ?? Math.round(computePlanTimes(plan).totalMinutes);
      await saveRaceResult(userId, result, plannedMinutes);
      setLoaded((previous) => ({
        userId,
        results: [
          ...(previous?.userId === userId ? previous.results : []).filter((row) => row.raceId !== result.raceId),
          result,
        ],
      }));
      captureAnalyticsEvent('race result answered', {
        race_id: result.raceId,
        status: result.status,
        gap_percent: comparison && plannedMinutes > 0
          ? Math.round((comparison.gapMinutes / plannedMinutes) * 100)
          : undefined,
      });
    },
    [userId],
  );

  return { current, save };
}
