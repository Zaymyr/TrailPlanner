/**
 * The messages around one race: fueling, gear, result, next race. Four at most per runner and race. Pure rules
 * without any Deno or network dependency, tested by `apps/web/lib/push-race-calendar-rules.test.ts`
 * (see docs/05-integrations/supabase-edge-functions.md).
 */
import { addDays, daysBetween } from "./push-reminder-rules.ts";

export type ReminderLocale = "fr" | "en";
type ReminderCopy = { title: string; body: string };

/** "Il te manque tes ravitos": from three weeks before the race, and no longer in its last week. */
export const FUELING_MAX_DAYS_BEFORE = 21;
export const FUELING_MIN_DAYS_BEFORE = 8;
/** "Il te reste 4 objets à cocher": three days before, or the next day when that run failed. */
export const GEAR_MAX_DAYS_BEFORE = 3;
export const GEAR_MIN_DAYS_BEFORE = 2;
/** "Trouve ta prochaine course": from a month after the event, once. The long window catches up after a stop. */
export const NEXT_RACE_MIN_DAYS_AFTER = 30;
export const NEXT_RACE_MAX_DAYS_AFTER = 75;
/** Same calendar as the list shown after a result (apps/mobile/lib/raceResultApi.ts). */
export const NEARBY_MIN_DAYS_AHEAD = 14;
export const NEARBY_MAX_DAYS_AHEAD = 270;

type JsonRecord = Record<string, unknown>;

function readRecord(value: unknown): JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as JsonRecord) : {};
}

function readText(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

type GearItem = { id: string | null; label: string; required: boolean; cold: boolean; heat: boolean };

function readGearItems(details: unknown): GearItem[] {
  const items = readRecord(readRecord(details).mandatoryEquipment).items;
  if (!Array.isArray(items)) return [];
  return items.flatMap((value) => {
    const item = readRecord(value);
    const label = readText(item.label);
    if (!label) return [];
    return [{
      id: readText(item.id),
      label,
      required: item.required !== false,
      cold: item.cold === true,
      heat: item.heat === true,
    }];
  });
}

/** Same key as `getRacebookGearItemKey` in the app: it is what a ticked item is stored under. */
export function getRequiredGearItemKey(item: { id: string | null; label: string }): string {
  if (item.id) return `required:id:${item.id}`;
  const label = item.label
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLocaleLowerCase("fr-FR")
    .replace(/\s+/g, " ");
  let hash = 2166136261;
  for (let index = 0; index < label.length; index += 1) {
    hash ^= label.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return `required:label:${(hash >>> 0).toString(36)}:${label.slice(0, 220)}`;
}

/** Keys of the mandatory items the published Livret coureur shows, common and format lists merged. */
export function readRequiredGearKeys(publication: unknown): string[] {
  const content = readRecord(publication);
  if (readRecord(content.modules).equipment === false) return [];
  const race = readRecord(content.raceRow);
  const eventDetails = readRecord(race.race_events).organizer_details;
  const weatherPlan = readRecord(readRecord(eventDetails).mandatoryEquipment).weatherPlan;

  const keyByItem = new Map<string, string>();
  for (const item of [...readGearItems(eventDetails), ...readGearItems(race.organizer_details)]) {
    const identity = `${item.label.toLocaleLowerCase("fr-FR")}::${item.required}::${item.cold}::${item.heat}`;
    if (keyByItem.has(identity)) continue;
    const active = (!item.cold && !item.heat) || (weatherPlan === "cold" && item.cold) ||
      (weatherPlan === "heat" && item.heat);
    keyByItem.set(identity, item.required && active ? getRequiredGearItemKey(item) : "");
  }
  return [...new Set([...keyByItem.values()].filter(Boolean))];
}

export type NextRaceReference = {
  eventId: string;
  distanceKm: number;
  elevationGainM: number;
  latitude: number;
  longitude: number;
};

export type NextRaceCandidate = NextRaceReference & { raceId: string; raceDate: string };

function toRadians(degrees: number) {
  return (degrees * Math.PI) / 180;
}

function distanceKm(from: NextRaceReference, to: NextRaceReference): number {
  const latitude = toRadians(to.latitude - from.latitude);
  const longitude = toRadians(to.longitude - from.longitude);
  const chord = Math.sin(latitude / 2) ** 2 +
    Math.cos(toRadians(from.latitude)) * Math.cos(toRadians(to.latitude)) * Math.sin(longitude / 2) ** 2;
  return 2 * 6371 * Math.atan2(Math.sqrt(chord), Math.sqrt(1 - chord));
}

export const NEXT_RACE_MAX_DISTANCE_KM = 250;

/**
 * Best match for the race just run. Same limits and score as `rankNearbyRaces` in `packages/shared`, which an
 * Edge Function cannot import: the test compares both, so they cannot drift apart.
 */
export function pickNextRace<T extends NextRaceCandidate>(
  reference: NextRaceReference,
  candidates: readonly T[],
): (T & { awayKm: number }) | null {
  const effort = (race: NextRaceReference) => race.distanceKm + race.elevationGainM / 100;
  if (!(effort(reference) > 0)) return null;

  let best: { race: T & { awayKm: number }; score: number } | null = null;
  for (const candidate of candidates) {
    if (candidate.eventId === reference.eventId) continue;
    if (!(candidate.distanceKm > 0) || !(candidate.elevationGainM > 0)) continue;
    const awayKm = distanceKm(reference, candidate);
    const ratio = effort(candidate) / effort(reference);
    if (!(awayKm <= NEXT_RACE_MAX_DISTANCE_KM) || ratio < 0.4 || ratio > 1.6) continue;
    const score = awayKm / 100 + (ratio > 1 ? 1.5 * Math.log(ratio) : -Math.log(ratio));
    const comesFirst = !best || score < best.score || (score === best.score &&
      `${candidate.raceDate}${candidate.raceId}` < `${best.race.raceDate}${best.race.raceId}`);
    if (comesFirst) best = { race: { ...candidate, awayKm }, score };
  }
  return best?.race ?? null;
}

export type PastEventInterest = {
  userId: string;
  eventId: string;
  raceDate: string;
  /** Format planned or whose gear was ticked; `null` for an event only marked as a favorite. */
  raceId: string | null;
};

/**
 * One past event per runner, the latest, with the format they prepared when it is known. Runners who already
 * have a plan on a race to come do not need an idea.
 */
export function selectPastEventInterests(
  interests: readonly PastEventInterest[],
  usersWithUpcomingRace: ReadonlySet<string>,
): PastEventInterest[] {
  const byUser = new Map<string, PastEventInterest>();
  for (const interest of interests) {
    if (usersWithUpcomingRace.has(interest.userId)) continue;
    const current = byUser.get(interest.userId);
    const isBetter = !current || interest.raceDate > current.raceDate ||
      (interest.eventId === current.eventId && !current.raceId && interest.raceId !== null);
    // A known format of the same event always wins over a favorite.
    const losesFormat = current?.eventId === interest.eventId && current.raceId !== null && interest.raceId === null;
    if (isBetter && !losesFormat) byUser.set(interest.userId, interest);
  }
  return [...byUser.values()];
}

/** Format standing for the whole event when the runner prepared none: the one of middle effort. */
export function pickMiddleFormat<T extends NextRaceReference>(formats: readonly T[]): T | null {
  const sorted = formats
    .filter((format) => format.distanceKm > 0)
    .sort((left, right) => left.distanceKm + left.elevationGainM / 100 - (right.distanceKm + right.elevationGainM / 100));
  return sorted[Math.floor((sorted.length - 1) / 2)] ?? null;
}

/** Days of the races concerned by a window counted from today, as a pair of calendar days. */
export function raceDayWindow(today: string, fromDays: number, toDays: number) {
  return { from: addDays(today, fromDays), to: addDays(today, toDays) };
}

export function buildFuelingReminderCopy(
  locale: ReminderLocale,
  raceName: string,
  today: string,
  raceDay: string,
): ReminderCopy {
  const weeks = Math.max(1, Math.round(daysBetween(today, raceDay) / 7));
  return locale === "fr"
    ? {
        title: "Il te manque tes ravitos",
        body: `${raceName}, c’est dans ${weeks} semaine${weeks > 1 ? "s" : ""}. Choisis ce que tu manges et bois à chaque ravito.`,
      }
    : {
        title: "Your fueling is still empty",
        body: `${raceName} is ${weeks} week${weeks > 1 ? "s" : ""} away. Choose what you eat and drink at each aid station.`,
      };
}

export function buildGearReminderCopy(
  locale: ReminderLocale,
  raceName: string,
  missingCount: number,
  today: string,
  raceDay: string,
): ReminderCopy {
  const days = daysBetween(today, raceDay);
  return locale === "fr"
    ? {
        title: `Il te reste ${missingCount} objet${missingCount > 1 ? "s" : ""} à cocher`,
        body: `${raceName}, c’est dans ${days} jours. Vérifie ton matériel obligatoire tant que tu peux encore compléter ton sac.`,
      }
    : {
        title: `${missingCount} item${missingCount > 1 ? "s" : ""} left to tick`,
        body: `${raceName} is ${days} days away. Check your mandatory gear while you can still complete your bag.`,
      };
}

export function buildNextRaceReminderCopy(
  locale: ReminderLocale,
  next: { eventName: string; distanceKm: number; raceDate: string; awayKm: number },
  pastEventName: string,
): ReminderCopy {
  const date = new Intl.DateTimeFormat(locale === "fr" ? "fr-FR" : "en-US", {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(new Date(`${next.raceDate}T00:00:00Z`));
  const distance = Math.round(next.distanceKm);
  const away = Math.max(1, Math.round(next.awayKm));
  return locale === "fr"
    ? {
        title: "Trouve ta prochaine course !",
        body: `${next.eventName}, ${distance} km, le ${date}. C’est à ${away} km de ${pastEventName}.`,
      }
    : {
        title: "Find your next race!",
        body: `${next.eventName}, ${distance} km, on ${date}. It is ${away} km from ${pastEventName}.`,
      };
}

/** « Ma saison » went live on 2026-12-30: its one-time message leaves three days later, for two weeks. */
export const SEASON_READY_FIRST_DAY = "2027-01-02";
export const SEASON_READY_LAST_DAY = "2027-01-16";
/** The demo race is not part of a season. */
export const DEMO_EVENT_ID = "7a110000-0000-4000-8000-000000000001";

export function isSeasonReadyDue(today: string): boolean {
  return today >= SEASON_READY_FIRST_DAY && today <= SEASON_READY_LAST_DAY;
}

/** Runners whose season will not open empty: a plan on a catalog race or a favorite event, demo aside. */
export function selectSeasonReadyUsers(rows: readonly { userId: string; eventId: string | null }[]): string[] {
  return [...new Set(rows.filter((row) => row.eventId && row.eventId !== DEMO_EVENT_ID).map((row) => row.userId))];
}

export function buildSeasonReadyReminderCopy(locale: ReminderLocale): ReminderCopy {
  return locale === "fr"
    ? { title: "Ta saison de trail est prête", body: "Tes courses sont rangées par date, avec ton temps estimé." }
    : { title: "Your trail season is ready", body: "Your races are sorted by date, with your estimated time." };
}
