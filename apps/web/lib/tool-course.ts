import { z } from "zod";

import { estimableRaceSchema, type EstimableRace } from "./race-estimate-search";
import type { FlatPaceMode } from "./trail-time-calculator";

/** Course input shared by the public tools: starting formats, parsing and the hand-over from one tool to the next. */
export const TOOL_DISTANCE_MIN_KM = 1;
export const TOOL_DISTANCE_MAX_KM = 400;
export const TOOL_GAIN_MAX_M = 30_000;

export const TOOL_COURSE_PRESETS = [
  { id: "short", label: "20 km", detail: "1 000 m D+", distanceKm: 20, elevationGainM: 1000 },
  { id: "medium", label: "30 km", detail: "1 500 m D+", distanceKm: 30, elevationGainM: 1500 },
  { id: "long", label: "50 km", detail: "2 500 m D+", distanceKm: 50, elevationGainM: 2500 },
  { id: "ultra", label: "80 km", detail: "4 500 m D+", distanceKm: 80, elevationGainM: 4500 },
] as const;

export type ToolCoursePresetId = (typeof TOOL_COURSE_PRESETS)[number]["id"];

export type ToolCourse = { distanceKm: number; elevationGainM: number; race: EstimableRace | null };

const parseDecimal = (value: string) => {
  const normalized = value.replace(/[\s\u00a0\u202f]/g, "").replace(",", ".");
  if (!/^\d+(\.\d*)?$/.test(normalized)) return null;
  return Number(normalized);
};

/** Distance typed by the runner (« 42,2 » or « 42.2 »), or null outside 1–400 km. */
export function parseToolDistanceKm(value: string): number | null {
  const km = parseDecimal(value);
  return km !== null && km >= TOOL_DISTANCE_MIN_KM && km <= TOOL_DISTANCE_MAX_KM ? km : null;
}

/** D+ typed by the runner (« 2 500 »), or null above 30 000 m. An empty field is not read as 0. */
export function parseToolGainM(value: string): number | null {
  const meters = parseDecimal(value);
  return meters !== null && meters <= TOOL_GAIN_MAX_M ? Math.round(meters) : null;
}

/** Level typed in a tool: a pace, a 10 km time (minutes and seconds) or a UTMB Index (`first` alone). */
export type ToolPaceInput = { mode: FlatPaceMode; first: string; second: string };

/** What one tool passes to the next: the course, its duration without the pauses and the level, when it knows them. */
export type HandedOverToolCourse = ToolCourse & { durationHours?: number; pace?: ToolPaceInput };

const HANDOVER_STORAGE_KEY = "runner.toolCourse";

const handoverSchema = z.object({
  distanceKm: z.number().min(TOOL_DISTANCE_MIN_KM).max(TOOL_DISTANCE_MAX_KM),
  elevationGainM: z.number().min(0).max(TOOL_GAIN_MAX_M),
  race: estimableRaceSchema.nullable(),
  durationHours: z.number().positive().optional(),
  pace: z
    .object({
      mode: z.enum(["pace", "flat10k", "utmb"]),
      first: z.string().regex(/^\d{1,4}$/),
      second: z.string().regex(/^\d{0,2}$/),
    })
    .optional(),
});

/** Called on the link to another tool, so the runner does not type the same course twice. */
export function handOverToolCourse(course: HandedOverToolCourse): void {
  try {
    window.sessionStorage.setItem(HANDOVER_STORAGE_KEY, JSON.stringify(course));
  } catch {
    // Storage is a convenience only.
  }
}

/** Course left by the previous tool. It is read once: a later visit starts from the default format. */
export function takeHandedOverToolCourse(): HandedOverToolCourse | null {
  try {
    const raw = window.sessionStorage.getItem(HANDOVER_STORAGE_KEY);
    if (!raw) return null;
    window.sessionStorage.removeItem(HANDOVER_STORAGE_KEY);
    const parsed = handoverSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
