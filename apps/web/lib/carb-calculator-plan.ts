/**
 * Presentation helpers for the public carb calculator: turn the hourly estimate from
 * `carb-calculator.ts` into a gauge position and everyday food equivalents.
 * They never change the estimate itself.
 */

/** Typical carbohydrate content used for the equivalents shown under the result. */
export const CARB_EQUIVALENT_SOURCES = [
  { id: "gel", label: "gels", unitLabel: "gel", carbsGrams: 25, emoji: "🧃" },
  { id: "bar", label: "barres", unitLabel: "barre", carbsGrams: 40, emoji: "🍫" },
  { id: "drink", label: "flasques de boisson (500 ml)", unitLabel: "flasque", carbsGrams: 30, emoji: "🥤" },
] as const;

export type CarbEquivalentId = (typeof CARB_EQUIVALENT_SOURCES)[number]["id"];

export type CarbEquivalent = {
  id: CarbEquivalentId;
  label: string;
  emoji: string;
  carbsGrams: number;
  count: number;
};

/** Ready-made effort profiles shown as one-tap chips above the sliders. */
export const CARB_CALCULATOR_PRESETS = [
  { id: "short", label: "Trail court", detail: "20 km · 2 h 30", duration: 2.5, distance: 20, elevation: 800 },
  { id: "marathon", label: "Trail long", detail: "40 km · 6 h", duration: 6, distance: 40, elevation: 2000 },
  { id: "ultra", label: "Ultra", detail: "80 km · 13 h", duration: 13, distance: 80, elevation: 4500 },
  { id: "hundred", label: "100 miles", detail: "170 km · 30 h", duration: 30, distance: 170, elevation: 10000 },
] as const;

/** Bounds and steps of the sliders, also required from shared links. */
export const CARB_CALCULATOR_LIMITS = {
  duration: { min: 0.5, max: 30, step: 0.5 },
  distance: { min: 5, max: 200, step: 5 },
  elevation: { min: 0, max: 15000, step: 100 },
  tolerance: { min: 0, max: 100, step: 5 },
} as const;

const toSliderValue = (value: number, { min, max, step }: { min: number; max: number; step: number }) =>
  Math.min(max, Math.max(min, Math.round(value / step) * step));

/** Nearest slider positions for a course that comes from another tool. */
export function toCarbCalculatorSliders(course: { durationHours: number; distanceKm: number; elevationGainM: number }) {
  return {
    duration: toSliderValue(course.durationHours, CARB_CALCULATOR_LIMITS.duration),
    distance: toSliderValue(course.distanceKm, CARB_CALCULATOR_LIMITS.distance),
    elevation: toSliderValue(course.elevationGainM, CARB_CALCULATOR_LIMITS.elevation),
  };
}

export type CarbCalculatorPreset = (typeof CARB_CALCULATOR_PRESETS)[number];

export const CARB_GAUGE_MAX = 120;

export function getCarbEquivalents(totalCarbs: number): CarbEquivalent[] {
  if (!Number.isFinite(totalCarbs) || totalCarbs <= 0) return [];

  return CARB_EQUIVALENT_SOURCES.map((source) => ({
    id: source.id,
    label: source.label,
    emoji: source.emoji,
    carbsGrams: source.carbsGrams,
    count: Math.round((totalCarbs / source.carbsGrams) * 10) / 10,
  }));
}

/** Gels (25 g) to take per hour, rounded to the half gel a runner can actually split. */
export function getGelsPerHour(carbsPerHour: number): number {
  if (!Number.isFinite(carbsPerHour) || carbsPerHour <= 0) return 0;
  return Math.round((carbsPerHour / CARB_EQUIVALENT_SOURCES[0].carbsGrams) * 2) / 2;
}

export function formatCount(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1).replace(".", ",");
}

export function formatDurationHours(durationHours: number): string {
  const totalMinutes = Math.round(durationHours * 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) return `${minutes} min`;
  return minutes === 0 ? `${hours} h` : `${hours} h ${String(minutes).padStart(2, "0")}`;
}

/** Where the gauge needle sits, from 0 to 1, for a value in g/h. */
export function getGaugeRatio(carbsPerHour: number): number {
  if (!Number.isFinite(carbsPerHour)) return 0;
  return Math.min(1, Math.max(0, carbsPerHour / CARB_GAUGE_MAX));
}
