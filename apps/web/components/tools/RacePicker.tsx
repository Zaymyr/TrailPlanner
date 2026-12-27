"use client";

import React, { useEffect, useId, useRef, useState } from "react";

import { getFormatLabelWithinEvent } from "../../app/courses/_components/catalog-display";
import {
  RACE_ESTIMATE_SEARCH_PATH,
  raceEstimateSearchResponseSchema,
  type EstimableRace,
} from "../../lib/race-estimate-search";
import { Input } from "../ui/input";

const SEARCH_DELAY_MS = 150;
/** Distance to the end of the list from which the next page is loaded. */
const LOAD_MORE_DISTANCE_PX = 240;

const dateFormatter = new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeZone: "UTC" });

const formatDate = (date: string | null) => {
  const parsed = date ? new Date(`${date.slice(0, 10)}T12:00:00Z`) : null;
  return parsed && !Number.isNaN(parsed.getTime()) ? dateFormatter.format(parsed) : null;
};

/** Many format names mean nothing alone: the event is always written above. */
const getTitle = (race: EstimableRace) => race.eventName ?? race.name;

/** « 100 km · 4 500 m D+ », with the name of the format when it says more than the distance. */
const getFormatLine = (race: EstimableRace) => {
  const label = getFormatLabelWithinEvent(race.name, race.eventName);
  // Names often carry a rounded distance (« 50 km » for 50,4 km): the exact one is in the form.
  const hasDistance = /\d\s*km/i.test(label);
  return [
    label === getTitle(race) && !hasDistance ? null : label,
    hasDistance ? null : `${race.distanceKm.toLocaleString("fr-FR")} km`,
    `${Math.round(race.elevationGainM).toLocaleString("fr-FR")} m D+`,
  ].filter(Boolean).join(" · ");
};

type RaceResults = { query: string; races: EstimableRace[]; total: number };

/** Races matching the text, page by page. The previous list stays until the new one arrives, so typing does not blink. */
function useRaceList(query: string, isOpen: boolean) {
  const [results, setResults] = useState<RaceResults | null>(null);
  const [offset, setOffset] = useState(0);
  const [hasFailed, setHasFailed] = useState(false);
  const isCurrent = results?.query === query;

  useEffect(() => {
    if (!isOpen) return;
    // Already read: the list is reopened, or it has no more pages.
    if (isCurrent && (results.races.length > offset || offset >= results.total)) return;
    const pageOffset = isCurrent ? offset : 0;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams({ q: query, offset: String(pageOffset) });
        const response = await fetch(`${RACE_ESTIMATE_SEARCH_PATH}?${params}`, { signal: controller.signal });
        if (!response.ok) throw new Error("search failed");
        const page = raceEstimateSearchResponseSchema.parse(await response.json());
        setHasFailed(false);
        setOffset(pageOffset);
        setResults((previous) => ({
          query,
          total: page.total,
          races: pageOffset && previous ? [...previous.races, ...page.races] : page.races,
        }));
      } catch {
        if (!controller.signal.aborted) setHasFailed(true);
      }
    }, query && !pageOffset ? SEARCH_DELAY_MS : 0);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [isCurrent, isOpen, offset, query, results]);

  return {
    /** Text of the races shown, which may still be the previous one. */
    shownQuery: results?.query,
    races: results?.races ?? [],
    isCurrent,
    // A next page that fails leaves the list already shown.
    hasFailed: hasFailed && !isCurrent,
    loadMore: () => {
      if (isCurrent && results.races.length < results.total) setOffset(results.races.length);
    },
  };
}

/** The formats of an event run on the same day follow each other in the answer: its name and date are written once, above them. */
const groupByEventDay = (races: EstimableRace[]) => {
  const groups: Array<{ title: string; date: string | null; options: Array<{ race: EstimableRace; index: number }> }> = [];
  races.forEach((race, index) => {
    const title = getTitle(race);
    const date = formatDate(race.date);
    const last = groups.at(-1);
    if (last?.title === title && last.date === date) last.options.push({ race, index });
    else groups.push({ title, date, options: [{ race, index }] });
  });
  return groups;
};

/**
 * Optional catalogue race of a tool: the list opens on the field and narrows from the first letter;
 * choosing a race fills the form. Unlike the planner picker (`RaceCatalogModal`), races without a
 * GPX can be chosen.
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
  const id = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const [text, setText] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const { shownQuery, races, isCurrent, hasFailed, loadMore } = useRaceList(text.trim(), isOpen);

  // A press elsewhere closes the list. Losing the focus does not: hiding the phone keyboard to browse the list would close it.
  useEffect(() => {
    if (!isOpen) return;
    const closeOutside = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setIsOpen(false);
    };
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, [isOpen]);

  if (selected) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-lg border border-brand-border bg-brand-surface px-3 py-2">
        <p className="min-w-0 text-sm">
          <span className="block font-semibold text-foreground">{getTitle(selected)}</span>
          <span className="block text-muted-foreground">
            {[getFormatLine(selected), formatDate(selected.date)].filter(Boolean).join(" · ")}
          </span>
        </p>
        <button
          type="button"
          disabled={disabled}
          onClick={() => {
            // Back to the list at once: the field takes the focus when it appears.
            setIsOpen(true);
            onClear();
          }}
          className="inline-flex min-h-11 shrink-0 items-center px-2 text-sm font-semibold text-brand hover:underline disabled:opacity-60"
        >
          Changer
        </button>
      </div>
    );
  }

  const open = () => {
    if (isOpen) return;
    setIsOpen(true);
    // On a phone the keyboard covers the bottom half: the field goes up so the list stays visible.
    if (window.matchMedia("(pointer: coarse)").matches) {
      containerRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
    }
  };
  const choose = (race: EstimableRace) => {
    setText("");
    setIsOpen(false);
    setActiveIndex(-1);
    onSelect(race);
  };
  const moveTo = (index: number) => {
    setActiveIndex(index);
    document.getElementById(`${id}-${index}`)?.scrollIntoView({ block: "nearest" });
    if (index >= races.length - 1) loadMore();
  };

  return (
    <div
      ref={containerRef}
      className="relative scroll-mt-20 space-y-2"
      onBlur={(event) => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setIsOpen(false);
      }}
    >
      <label htmlFor={`${id}-input`} className="block text-sm font-semibold text-foreground">
        Ou choisis ta course
      </label>
      <div className="relative">
        <Input
          id={`${id}-input`}
          autoFocus={isOpen}
          role="combobox"
          aria-expanded={isOpen}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={isOpen && races[activeIndex] ? `${id}-${activeIndex}` : undefined}
          value={text}
          disabled={disabled}
          placeholder="Nom, ville ou département"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          maxLength={80}
          // 16 px text: iOS zooms on smaller fields.
          className="h-11 !pr-10 !text-base"
          onFocus={open}
          onClick={open}
          onChange={(event) => {
            setText(event.target.value);
            setActiveIndex(event.target.value.trim() ? 0 : -1);
            setIsOpen(true);
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown" || event.key === "ArrowUp") {
              event.preventDefault();
              open();
              if (races.length) moveTo(Math.min(races.length - 1, Math.max(0, activeIndex + (event.key === "ArrowDown" ? 1 : -1))));
            } else if (event.key === "Enter") {
              // Never launches the calculation of the surrounding form, nor picks from the list of an older text.
              event.preventDefault();
              if (isOpen && isCurrent && races[activeIndex]) choose(races[activeIndex]);
            } else if (event.key === "Escape") {
              setIsOpen(false);
            }
          }}
        />
        <svg
          aria-hidden="true"
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
        >
          <path d="m5 7.5 5 5 5-5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
      {isOpen && !disabled ? (
        <div className="absolute inset-x-0 top-full z-20 !mt-1 overflow-hidden rounded-lg border border-border bg-card shadow-lg">
          <p role="status" className={hasFailed || !races.length ? "px-3 py-3 text-sm text-muted-foreground" : "sr-only"}>
            {hasFailed
              ? "La liste ne répond pas. Tu peux saisir la distance et le dénivelé à la main."
              : !isCurrent
                ? "Chargement des courses…"
                : races.length
                  ? "Liste des courses à jour"
                  : "Aucune course trouvée dans notre calendrier. Tu peux saisir la distance et le dénivelé à la main."}
          </p>
          <div
            // A new text starts a new list, at its top.
            key={shownQuery}
            id={`${id}-list`}
            role="listbox"
            aria-label="Courses du calendrier"
            className="max-h-72 overflow-y-auto overscroll-contain"
            onScroll={({ currentTarget: list }) => {
              if (list.scrollHeight - list.scrollTop - list.clientHeight < LOAD_MORE_DISTANCE_PX) loadMore();
            }}
          >
            {hasFailed
              ? null
              : groupByEventDay(races).map(({ title, date, options }) => (
                  <div key={options[0].race.id} role="group" aria-label={[title, date].filter(Boolean).join(", ")} className="border-b border-border py-1 last:border-b-0">
                    <p aria-hidden="true" className="flex items-baseline justify-between gap-3 px-3 pt-1.5 text-sm">
                      <span className="min-w-0 font-semibold text-foreground">{title}</span>
                      <span className="shrink-0 text-xs text-muted-foreground">{date}</span>
                    </p>
                    {options.map(({ race, index }) => (
                      <div
                        key={race.id}
                        id={`${id}-${index}`}
                        role="option"
                        aria-selected={index === activeIndex}
                        className={`flex min-h-11 cursor-pointer items-center px-3 py-1.5 text-sm text-muted-foreground hover:bg-brand-surface hover:text-foreground ${index === activeIndex ? "bg-brand-surface text-foreground" : ""}`}
                        // Keeps the focus in the field.
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => choose(race)}
                      >
                        {getFormatLine(race)}
                      </div>
                    ))}
                  </div>
                ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
