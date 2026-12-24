"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import type { RacebookPublicationState } from "./types";

const REFRESH_DELAY_MS = 2_500;

type Options = {
  editionId: string | null;
  /** Changes when a format is added to or removed from the edition. */
  raceIdsKey: string;
  authHeaders: Record<string, string>;
  organizerFetch: (input: string, init?: RequestInit) => Promise<Response>;
};

/**
 * Publication state of every format of the edition, read with one request. Saves do not each
 * trigger a read: they flag the format at once, then a single read confirms it after a pause.
 */
export function useEditionPublicationStates({ editionId, raceIdsKey, authHeaders, organizerFetch }: Options) {
  const [statesByRace, setStatesByRace] = useState<Record<string, RacebookPublicationState>>({});
  const requestRef = useRef(0);
  const timerRef = useRef<number | null>(null);

  const cancelRefresh = useCallback(() => {
    requestRef.current += 1;
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = null;
  }, []);

  const load = useCallback(async () => {
    if (!editionId) return;
    const requestId = ++requestRef.current;
    try {
      const response = await organizerFetch(`/api/organizer/editions/${editionId}/publications`, {
        headers: authHeaders,
        cache: "no-store",
      });
      if (!response.ok) return;
      const data = (await response.json()) as { states?: Array<RacebookPublicationState & { raceId: string }> };
      if (requestRef.current !== requestId) return;
      setStatesByRace(Object.fromEntries((data.states ?? []).map(({ raceId, ...state }) => [raceId, state])));
    } catch (caught) {
      console.error("Unable to load organizer publication states", caught);
    }
  }, [authHeaders, editionId, organizerFetch]);

  const refreshSoon = useCallback(() => {
    cancelRefresh();
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      void load();
    }, REFRESH_DELAY_MS);
  }, [cancelRefresh, load]);

  const markChanged = useCallback((raceIds: string[]) => {
    setStatesByRace((current) => ({
      ...current,
      ...Object.fromEntries(raceIds.flatMap((raceId) =>
        current[raceId] ? [[raceId, { ...current[raceId], hasUnpublishedChanges: true }]] : []
      )),
    }));
    refreshSoon();
  }, [refreshSoon]);

  useEffect(() => {
    if (!editionId || !raceIdsKey) setStatesByRace({});
    else void load();
    return cancelRefresh;
  }, [cancelRefresh, editionId, load, raceIdsKey]);

  return { statesByRace, setStatesByRace, markChanged, refreshSoon };
}
