import type { PublicRace } from "./public-races";

/** Common km-effort: 100 m of D+ count as 1 km. The time engine also counts the descent (300 m of D- = 1 km). */
export function getKmEffort(distanceKm: number, elevationGainM: number): number {
  return distanceKm + elevationGainM / 100;
}

/**
 * ITRA endurance points by km-effort, published on https://itra.run/About/DiscoverTrailRunning
 * (read on 2026-12-27). The example gives an order of magnitude of each step.
 */
export const ITRA_LEVELS = [
  { points: 0, minKmEffort: 0, example: { distanceKm: 15, elevationGainM: 500 } },
  { points: 1, minKmEffort: 25, example: { distanceKm: 25, elevationGainM: 1000 } },
  { points: 2, minKmEffort: 45, example: { distanceKm: 42, elevationGainM: 2000 } },
  { points: 3, minKmEffort: 75, example: { distanceKm: 60, elevationGainM: 3000 } },
  { points: 4, minKmEffort: 115, example: { distanceKm: 80, elevationGainM: 4500 } },
  { points: 5, minKmEffort: 155, example: { distanceKm: 110, elevationGainM: 6000 } },
  { points: 6, minKmEffort: 210, example: { distanceKm: 160, elevationGainM: 9000 } },
] as const;

export type ItraLevel = (typeof ITRA_LEVELS)[number];

export function getItraLevel(kmEffort: number): ItraLevel {
  return [...ITRA_LEVELS].reverse().find((level) => kmEffort >= level.minKmEffort) ?? ITRA_LEVELS[0];
}

/** « 45 à 74 », « moins de 25 » or « 210 et plus ». */
export function formatItraRange(level: ItraLevel): string {
  const next = ITRA_LEVELS[level.points + 1];
  if (!next) return `${level.minKmEffort} et plus`;
  return level.minKmEffort === 0 ? `moins de ${next.minKmEffort}` : `${level.minKmEffort} à ${next.minKmEffort - 1}`;
}

type MeasuredRace = PublicRace & { distanceKm: number; elevationGainM: number };

const isMeasured = (race: PublicRace): race is MeasuredRace =>
  race.distanceKm !== null && race.distanceKm > 0 && race.elevationGainM !== null && race.elevationGainM > 0;

/** Below this number of races the comparison with the catalogue would mean little. */
const MIN_COMPARED_RACES = 100;

/** Climb rate (m of D+ per km) of the catalogue at each percentile from 1 to 99, or null without enough races. */
export function getClimbRatePercentiles(races: PublicRace[]): number[] | null {
  const rates = races.filter(isMeasured).map((race) => race.elevationGainM / race.distanceKm).sort((left, right) => left - right);
  if (rates.length < MIN_COMPARED_RACES) return null;
  return Array.from({ length: 99 }, (_, index) => {
    const rate = rates[Math.floor(((index + 1) / 100) * (rates.length - 1))];
    return Math.round(rate * 10) / 10;
  });
}

/** Share of the catalogue (%) that climbs less per kilometre than this course, to the nearest 5. */
export function getClimbRateRank(climbRate: number, percentiles: number[]): number {
  const below = percentiles.filter((rate) => rate < climbRate).length;
  return Math.round(below / 5) * 5;
}

/**
 * Well-known courses compared on the page. The label is ours, the figures come from the
 * catalogue: the latest published edition whose distance is within 10 % of `distanceKm`.
 */
const REFERENCE_COURSES = [
  { eventSlug: "marathon-du-mont-blanc", distanceKm: 42, label: "42 km du Mont-Blanc" },
  { eventSlug: "hoka-utmb-mont-blanc", distanceKm: 57, label: "OCC" },
  { eventSlug: "la-6000d", distanceKm: 69, label: "La 6000D" },
  { eventSlug: "ecotrail-paris-printemps", distanceKm: 81.8, label: "EcoTrail de Paris 80 km" },
  { eventSlug: "asics-saintelyon", distanceKm: 80, label: "SaintéLyon" },
  { eventSlug: "hoka-les-templiers", distanceKm: 80.7, label: "Grand Trail des Templiers" },
  { eventSlug: "grand-raid-des-pyrenees", distanceKm: 80, label: "Tour des Lacs, Grand Raid des Pyrénées" },
  { eventSlug: "hoka-utmb-mont-blanc", distanceKm: 101, label: "CCC" },
  { eventSlug: "l-echappee-belle", distanceKm: 150, label: "Intégrale de l’Échappée Belle" },
  { eventSlug: "hoka-utmb-mont-blanc", distanceKm: 176, label: "UTMB" },
  { eventSlug: "grand-raid-reunion", distanceKm: 180.7, label: "Diagonale des Fous" },
] as const;

const DISTANCE_TOLERANCE_RATIO = 0.1;

/** Relays and multi-day versions share the distance of the solo race, not its effort. */
const SHARED_EFFORT_NAME = /relais|relay|duo|étapes|jours|challenge/i;

export type ReferenceCourse = {
  label: string;
  slug: string;
  distanceKm: number;
  elevationGainM: number;
  kmEffort: number;
};

/** Reference courses found in the catalogue, by increasing km-effort. */
export function getReferenceCourses(races: PublicRace[]): ReferenceCourse[] {
  const candidates = races.filter(isMeasured).filter((race) => !SHARED_EFFORT_NAME.test(race.name));
  return REFERENCE_COURSES.flatMap((reference) => {
    const gapKm = (race: MeasuredRace) => Math.abs(race.distanceKm - reference.distanceKm);
    const [race] = candidates
      .filter((item) => item.eventSlug === reference.eventSlug && gapKm(item) <= reference.distanceKm * DISTANCE_TOLERANCE_RATIO)
      .sort((left, right) => (right.date ?? "").slice(0, 4).localeCompare((left.date ?? "").slice(0, 4)) || gapKm(left) - gapKm(right));
    if (!race) return [];
    return [{
      label: reference.label,
      slug: race.slug,
      distanceKm: race.distanceKm,
      elevationGainM: race.elevationGainM,
      kmEffort: Math.round(getKmEffort(race.distanceKm, race.elevationGainM)),
    }];
  }).sort((left, right) => left.kmEffort - right.kmEffort);
}

/** The lightest and hardest reference courses of about 80 km: same distance, very different effort. */
export function getSameDistanceContrast(courses: ReferenceCourse[]): { easiest: ReferenceCourse; hardest: ReferenceCourse } | null {
  const sameDistance = courses.filter((course) => course.distanceKm >= 78 && course.distanceKm <= 84);
  const [easiest] = sameDistance;
  const hardest = sameDistance.at(-1);
  return easiest && hardest && hardest.kmEffort - easiest.kmEffort >= 15 ? { easiest, hardest } : null;
}
