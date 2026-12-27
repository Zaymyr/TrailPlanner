"use client";

import { useEffect, useState } from "react";

import {
  CUTOFF_LIMIT,
  buildExampleCutoffs,
  isMultiDayCourse,
  placeCutoffs,
  type CutoffCourse,
} from "../../lib/cutoff-calculator";
import { RACE_CUTOFFS_PATH, raceCutoffsResponseSchema, type RaceCutoffs } from "../../lib/race-cutoffs-contract";
import { parseToolDistanceKm, parseToolGainM, type ToolCourse } from "../../lib/tool-course";
import type { useToolCourse } from "../../components/tools/ToolCourseFields";

export type CutoffRow = {
  key: string;
  name: string | null;
  km: string;
  time: string;
  /** Null while the day is deduced from the clock. */
  dayOffset: number | null;
};

type Finish = Pick<CutoffRow, "time" | "dayOffset">;

/**
 * Where the rows come from. The example follows the course and the start time until the
 * runner edits a row; the published cutoffs of a race never replace what was typed.
 */
type Entry =
  | { origin: "example" }
  | { origin: "searching" | "unknown" | "published" | "typed"; rows: CutoffRow[]; finish: Finish };

export type CutoffOrigin = Entry["origin"];

/** A cutoff ready to calculate; `name` is null when the runner typed it. */
export type ReadCutoff = { name: string | null; distanceKm: number; limitMinutes: number };

/** Key of the finish in the errors and the days. */
export const FINISH_KEY = "finish";
const PLACEMENT_ERRORS = {
  time: "Indique l’heure limite.",
  before_start: "Cette heure tombe avant le départ. Change le jour.",
  before_previous: "Cette heure tombe avant la barrière précédente. Vérifie l’heure ou le jour.",
} as const;

let rowCount = 0;
const createRow = (row: Partial<Omit<CutoffRow, "key">> = {}): CutoffRow => ({
  key: `cutoff-${(rowCount += 1)}`,
  name: null,
  km: "",
  time: "",
  dayOffset: null,
  ...row,
});

const formatKmInput = (km: number) => String(km).replace(".", ",");
const createEmptyEntry = (origin: "searching" | "unknown"): Entry => ({
  origin,
  rows: [createRow()],
  finish: { time: "", dayOffset: null },
});

function toPublishedEntry(cutoffs: RaceCutoffs["cutoffs"]): Entry {
  const finish = cutoffs.find((cutoff) => cutoff.name === null);
  return {
    origin: "published",
    rows: cutoffs
      .filter((cutoff) => cutoff.name !== null)
      .slice(0, CUTOFF_LIMIT)
      .map((cutoff) =>
        createRow({ name: cutoff.name, km: formatKmInput(cutoff.distanceKm), time: cutoff.time, dayOffset: cutoff.dayOffset })),
    finish: { time: finish?.time ?? "", dayOffset: finish?.dayOffset ?? null },
  };
}

function toExampleRows(course: CutoffCourse | null, startTime: string) {
  const cutoffs = course ? buildExampleCutoffs(course, startTime) : [];
  const finish = cutoffs.at(-1);
  return {
    rows: cutoffs.slice(0, -1).map((cutoff, index) => ({
      key: `example-${index}`,
      name: null,
      km: formatKmInput(cutoff.distanceKm),
      time: cutoff.time,
      dayOffset: null,
    })),
    finish: { time: finish?.time ?? "", dayOffset: null },
  };
}

/** Start time and cutoffs of the calculator. `onChange` runs on every edit and must be stable (`useCallback`). */
export function useCutoffInput(courseInput: ReturnType<typeof useToolCourse>, onChange: () => void) {
  const [startTime, setStartTime] = useState("08:00");
  const [entry, setEntry] = useState<Entry>({ origin: "example" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const { presetId, race } = courseInput;
  const raceId = race?.id ?? null;

  useEffect(() => {
    if (presetId) setEntry({ origin: "example" });
  }, [presetId]);

  // The published cutoffs of the chosen race.
  useEffect(() => {
    if (!raceId) return;
    const controller = new AbortController();
    setErrors({});
    setEntry(createEmptyEntry("searching"));
    void (async () => {
      let published: RaceCutoffs | null = null;
      try {
        const response = await fetch(`${RACE_CUTOFFS_PATH}?raceId=${encodeURIComponent(raceId)}`, { signal: controller.signal });
        if (response.ok) published = raceCutoffsResponseSchema.parse(await response.json());
      } catch {
        // The runner types them instead.
      }
      if (controller.signal.aborted) return;
      if (published?.startTime) setStartTime(published.startTime);
      const next = published?.cutoffs.length ? toPublishedEntry(published.cutoffs) : createEmptyEntry("unknown");
      setEntry((current) => (current.origin === "searching" ? next : current));
      setErrors({});
      onChange();
    })();
    return () => controller.abort();
  }, [raceId, onChange]);

  const distanceKm = race?.distanceKm ?? parseToolDistanceKm(courseInput.distance);
  const elevationGainM = race?.elevationGainM ?? parseToolGainM(courseInput.gain);
  const course = distanceKm !== null && elevationGainM !== null ? { distanceKm, elevationGainM } : null;
  const { rows, finish } = entry.origin === "example" ? toExampleRows(course, startTime) : entry;

  const place = (target: CutoffCourse) => {
    const typed = rows.map((row) => ({ distanceKm: parseToolDistanceKm(row.km), time: row.time, dayOffset: row.dayOffset }));
    const placeable = typed.flatMap((cutoff, index) =>
      cutoff.distanceKm !== null && cutoff.time ? [{ ...cutoff, distanceKm: cutoff.distanceKm, key: rows[index].key }] : []);
    const cutoffs = finish.time ? [...placeable, { ...finish, distanceKm: target.distanceKm, key: FINISH_KEY }] : placeable;
    const placements = placeCutoffs(startTime, target, cutoffs);
    return new Map(cutoffs.map((cutoff, index) => [cutoff.key, placements[index]]));
  };
  const placements = course ? place(course) : new Map<string, never>();

  const edit = (next: { rows?: CutoffRow[]; finish?: Finish }) => {
    setEntry({ origin: "typed", rows: next.rows ?? rows, finish: next.finish ?? finish });
    setErrors({});
    onChange();
  };

  return {
    startTime,
    origin: entry.origin,
    rows,
    finish,
    finishKm: distanceKm,
    errors,
    /** Shown only when a cutoff can fall on another day: most races have no use for it. */
    showsDays: Boolean(course && isMultiDayCourse(course)) || [...placements.values()].some((placement) => Boolean(placement.dayOffset)),
    getDayOffset: (key: string) => placements.get(key)?.dayOffset ?? 0,
    canAddRow: rows.length < CUTOFF_LIMIT,
    editStartTime: (value: string) => {
      setStartTime(value);
      setErrors({});
      onChange();
    },
    editRow: (key: string, change: Partial<Pick<CutoffRow, "km" | "time" | "dayOffset">>) =>
      edit({ rows: rows.map((row) => (row.key === key ? { ...row, ...change } : row)) }),
    editFinish: (change: Partial<Finish>) => edit({ finish: { ...finish, ...change } }),
    addRow: () => edit({ rows: [...rows, createRow()] }),
    removeRow: (key: string) => edit({ rows: rows.filter((row) => row.key !== key) }),
    /** The cutoffs to calculate, or null after showing what is missing. */
    read: (target: ToolCourse): ReadCutoff[] | null => {
      const nextErrors: Record<string, string> = {};
      if (!startTime) nextErrors.start = "Indique ton heure de départ.";
      const placed = place(target);
      const cutoffs: ReadCutoff[] = [];
      for (const row of rows) {
        if (!row.km.trim() && !row.time) continue;
        const km = parseToolDistanceKm(row.km);
        const placement = placed.get(row.key);
        if (km === null) nextErrors[row.key] = "Indique le km de cette barrière.";
        else if (km >= target.distanceKm) nextErrors[row.key] = "Ce km dépasse l’arrivée. Vérifie la distance de la course.";
        else if (!placement) nextErrors[row.key] = PLACEMENT_ERRORS.time;
        else if (placement.error) nextErrors[row.key] = PLACEMENT_ERRORS[placement.error];
        else cutoffs.push({ name: row.name, distanceKm: km, limitMinutes: placement.limitMinutes });
      }
      const finishPlacement = placed.get(FINISH_KEY);
      if (finishPlacement?.error) nextErrors[FINISH_KEY] = PLACEMENT_ERRORS[finishPlacement.error];
      else if (finishPlacement) cutoffs.push({ name: null, distanceKm: target.distanceKm, limitMinutes: finishPlacement.limitMinutes });
      if (!cutoffs.length && !Object.keys(nextErrors).length) nextErrors.list = "Indique au moins une heure limite.";
      // Without a start time every cutoff fails: one message is enough.
      setErrors(nextErrors.start ? { start: nextErrors.start } : nextErrors);
      return Object.keys(nextErrors).length ? null : cutoffs;
    },
  };
}
