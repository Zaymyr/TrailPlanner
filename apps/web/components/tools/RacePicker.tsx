"use client";

import { useEffect, useId, useState } from "react";

import { getFormatLabelWithinEvent } from "../../app/courses/_components/catalog-display";
import {
  RACE_ESTIMATE_SEARCH_MIN_LENGTH,
  RACE_ESTIMATE_SEARCH_PATH,
  raceEstimateSearchResponseSchema,
  type EstimableRace,
  type RaceEstimateSearchResponse,
} from "../../lib/race-estimate-search";
import { Input } from "../ui/input";

const SEARCH_DELAY_MS = 250;

const dateFormatter = new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeZone: "UTC" });

const formatDate = (date: string | null) => {
  const parsed = date ? new Date(`${date.slice(0, 10)}T12:00:00Z`) : null;
  return parsed && !Number.isNaN(parsed.getTime()) ? dateFormatter.format(parsed) : null;
};

/** « Trail des Maures » then « Ultra des Maures 100 km · 4 500 m D+ · 2 oct. 2027 »: many format names mean nothing alone. */
const getRaceLines = (race: EstimableRace) => {
  const label = getFormatLabelWithinEvent(race.name, race.eventName);
  // Names often carry a rounded distance (« 50 km » for 50,4 km): the exact one is in the form.
  const format = /\d\s*km/i.test(label) ? label : `${label} · ${race.distanceKm.toLocaleString("fr-FR")} km`;
  const facts = [`${Math.round(race.elevationGainM).toLocaleString("fr-FR")} m D+`, formatDate(race.date)];
  return { title: race.eventName ?? race.name, detail: [format, ...facts].filter(Boolean).join(" · ") };
};

function RaceLines({ race }: { race: EstimableRace }) {
  const { title, detail } = getRaceLines(race);
  return (
    <>
      <span className="block font-semibold text-foreground">{title}</span>
      <span className="block text-muted-foreground">{detail}</span>
    </>
  );
}

type SearchState =
  | { status: "idle" | "loading" | "error" }
  | { status: "ready"; response: RaceEstimateSearchResponse };

/**
 * Optional catalogue search of a tool: choosing a race fills the form. Unlike the
 * planner picker (`RaceCatalogModal`), races without a GPX can be chosen.
 */
export function RacePicker({
  selected,
  disabled,
  onSelect,
  onClear,
}: {
  selected: EstimableRace | null;
  disabled: boolean;
  onSelect: (race: EstimableRace) => void;
  onClear: () => void;
}) {
  const inputId = useId();
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState<SearchState>({ status: "idle" });
  const trimmedQuery = query.trim();

  useEffect(() => {
    if (trimmedQuery.length < RACE_ESTIMATE_SEARCH_MIN_LENGTH) {
      setSearch({ status: "idle" });
      return;
    }
    const controller = new AbortController();
    setSearch({ status: "loading" });
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(`${RACE_ESTIMATE_SEARCH_PATH}?q=${encodeURIComponent(trimmedQuery)}`, {
          signal: controller.signal,
        });
        if (!response.ok) throw new Error("search failed");
        setSearch({ status: "ready", response: raceEstimateSearchResponseSchema.parse(await response.json()) });
      } catch {
        if (!controller.signal.aborted) setSearch({ status: "error" });
      }
    }, SEARCH_DELAY_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [trimmedQuery]);

  if (selected) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-lg border border-brand-border bg-brand-surface px-3 py-2">
        <p className="min-w-0 text-sm">
          <RaceLines race={selected} />
        </p>
        <button
          type="button"
          disabled={disabled}
          onClick={() => {
            setQuery("");
            onClear();
          }}
          className="inline-flex min-h-11 shrink-0 items-center px-2 text-sm font-semibold text-brand hover:underline disabled:opacity-60"
        >
          Changer
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <label htmlFor={inputId} className="block text-sm font-semibold text-foreground">
        Ou cherche ta course
      </label>
      <Input
        id={inputId}
        type="search"
        value={query}
        disabled={disabled}
        placeholder="Nom, ville ou département"
        autoComplete="off"
        maxLength={80}
        // 16 px text: iOS zooms on smaller fields.
        className="h-11 text-base"
        onChange={(event) => setQuery(event.target.value)}
        onKeyDown={(event) => {
          // Enter searches as typed; it must not launch the calculation of the surrounding form.
          if (event.key === "Enter") event.preventDefault();
        }}
      />
      <div aria-live="polite">
        {search.status === "loading" ? <p className="text-sm text-muted-foreground">Recherche en cours…</p> : null}
        {search.status === "error" ? (
          <p className="text-sm text-muted-foreground">
            La recherche ne répond pas. Tu peux saisir la distance et le dénivelé ci-dessous.
          </p>
        ) : null}
        {search.status === "ready" && !search.response.races.length ? (
          <p className="text-sm text-muted-foreground">
            Aucune course avec ce nom dans notre calendrier. Saisis la distance et le dénivelé ci-dessous.
          </p>
        ) : null}
        {search.status === "ready" && search.response.races.length ? (
          <>
            <ul className="max-h-64 divide-y divide-border overflow-y-auto rounded-lg border border-border bg-card">
              {search.response.races.map((race) => (
                <li key={race.id}>
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => onSelect(race)}
                    className="block min-h-11 w-full px-3 py-2 text-left text-sm transition hover:bg-brand-surface focus-visible:bg-brand-surface focus-visible:outline-none"
                  >
                    <RaceLines race={race} />
                  </button>
                </li>
              ))}
            </ul>
            {search.response.total > search.response.races.length ? (
              <p className="mt-1 text-xs text-muted-foreground">
                {search.response.total} formats trouvés. Précise le nom pour voir les autres.
              </p>
            ) : null}
          </>
        ) : null}
      </div>
    </div>
  );
}
