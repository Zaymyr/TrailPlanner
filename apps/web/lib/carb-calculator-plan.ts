/**
 * Presentation helpers for the public carb calculator: turn the hourly estimate from
 * `carb-calculator.ts` into an hour-by-hour intake strip and everyday food equivalents.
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

export type FuelSlot = {
  /** 1-based hour index shown to the runner ("H1", "H2", …). */
  hour: number;
  /** Fraction of a full hour covered by this slot (the last slot can be shorter). */
  fraction: number;
  grams: number;
};

/** Ready-made effort profiles shown as one-tap chips above the sliders. */
export const CARB_CALCULATOR_PRESETS = [
  { id: "short", label: "Trail court", detail: "20 km · 2 h 30", duration: 2.5, distance: 20, elevation: 800 },
  { id: "marathon", label: "Trail long", detail: "40 km · 6 h", duration: 6, distance: 40, elevation: 2000 },
  { id: "ultra", label: "Ultra", detail: "80 km · 13 h", duration: 13, distance: 80, elevation: 4500 },
  { id: "hundred", label: "100 miles", detail: "170 km · 30 h", duration: 30, distance: 170, elevation: 10000 },
] as const;

export type CarbCalculatorPreset = (typeof CARB_CALCULATOR_PRESETS)[number];

export const CARB_GAUGE_MAX = 120;

export function buildFuelSlots(durationHours: number, carbsPerHour: number): FuelSlot[] {
  if (!Number.isFinite(durationHours) || durationHours <= 0 || carbsPerHour <= 0) return [];

  const slots: FuelSlot[] = [];
  const fullHours = Math.floor(durationHours);
  for (let hour = 1; hour <= fullHours; hour += 1) {
    slots.push({ hour, fraction: 1, grams: carbsPerHour });
  }

  const remainder = Math.round((durationHours - fullHours) * 100) / 100;
  if (remainder > 0) {
    slots.push({ hour: fullHours + 1, fraction: remainder, grams: Math.round(carbsPerHour * remainder) });
  }

  return slots;
}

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

/** Minutes between two 25 g gels at this hourly target, rounded to 5 minutes. */
export function getGelIntervalMinutes(carbsPerHour: number): number | null {
  if (!Number.isFinite(carbsPerHour) || carbsPerHour <= 0) return null;
  return Math.max(5, Math.round((60 * CARB_EQUIVALENT_SOURCES[0].carbsGrams) / carbsPerHour / 5) * 5);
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
