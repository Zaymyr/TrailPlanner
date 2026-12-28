import type { PublicRace } from "../../lib/public-races";
import { getRaceTemporalStatus, groupPublicRacesByEvent } from "../../lib/race-discovery";
import { frenchRegions, getMonthLandingPage, parseMonthSlug } from "../../lib/race-landing-pages";
import { formatWeekend } from "./_components/catalog-display";

/** `region` value of every event outside France: too few per country for a choice each. */
export const ABROAD_REGION = "etranger";

/** Place and date choices of the catalogue form. Several values of one list add up. */
export type CatalogChoices = {
  /** Region landing-page slugs, or `ABROAD_REGION`. */
  regions: string[];
  /** `YYYY-MM` keys. Empty when a weekend is chosen. */
  months: string[];
  /** Saturday of the chosen weekend, `YYYY-MM-DD`. */
  weekend: string | null;
};

/** One line of a list; `count` is its number of upcoming events, all other filters aside. */
export type CatalogOption = { value: string; label: string; count: number };

export type CatalogOptions = {
  regions: CatalogOption[];
  months: CatalogOption[];
  weekends: Array<{ month: string; options: CatalogOption[] }>;
};

const regionLabels = new Map<string, string>([
  ...[...frenchRegions]
    .sort((left, right) => left.label.localeCompare(right.label, "fr"))
    .map((region): [string, string] => [region.slug, region.label]),
  [ABROAD_REGION, "Hors de France"],
]);

const addDays = (isoDate: string, days: number) => {
  const date = new Date(`${isoDate}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};

const getDay = (isoDate: string | null) => (isoDate ? new Date(`${isoDate.slice(0, 10)}T12:00:00Z`).getUTCDay() : Number.NaN);

/** Saturday of the weekend a date belongs to. Friday counts: many events start on Friday evening. */
export const getWeekendOf = (isoDate: string | null) => {
  if (!isoDate) return null;
  const offsetToSaturday = { 5: 1, 6: 0, 0: -1 }[getDay(isoDate)];
  return offsetToSaturday === undefined ? null : addDays(isoDate.slice(0, 10), offsetToSaturday);
};

export const parseCatalogChoices = (values: { regions: string[]; months: string[]; weekend: string }): CatalogChoices => {
  const isSaturday = /^\d{4}-\d{2}-\d{2}$/.test(values.weekend) && getDay(values.weekend) === 6;
  const months = values.months.flatMap((slug) => parseMonthSlug(slug)?.key ?? []);
  return {
    regions: [...regionLabels.keys()].filter((region) => values.regions.includes(region)),
    months: isSaturday ? [] : [...new Set(months)].sort(),
    weekend: isSaturday ? values.weekend : null,
  };
};

export const getMonthSlug = (monthKey: string) => getMonthLandingPage(monthKey)?.slug ?? "";

/** From the normalized codes only: a French event without its region code is in no region. */
const getRaceRegion = (race: PublicRace) =>
  race.countryCode && race.countryCode !== "FR" ? ABROAD_REGION : race.regionSlug ?? null;

const getRaceMonth = (race: PublicRace) => race.date?.slice(0, 7) ?? null;

export const matchesCatalogChoices = (race: PublicRace, { regions, months, weekend }: CatalogChoices) =>
  (!regions.length || regions.includes(getRaceRegion(race) ?? "")) &&
  (!months.length || months.includes(getRaceMonth(race) ?? "")) &&
  (!weekend || getWeekendOf(race.date) === weekend);

const formatMonth = (monthKey: string) => {
  const label = getMonthLandingPage(monthKey)?.label ?? monthKey;
  return label.charAt(0).toUpperCase() + label.slice(1);
};

/** Only choices with an upcoming event, plus the current ones so that the form always shows its own search. */
export const getCatalogOptions = (races: PublicRace[], choices: CatalogChoices, todayIso: string): CatalogOptions => {
  const groups = groupPublicRacesByEvent(races.filter((race) => getRaceTemporalStatus(race, todayIso) !== "past"));
  const countEvents = (getValue: (race: PublicRace) => string | null, chosen: string[]) => {
    const counts = new Map(chosen.map((value) => [value, 0]));
    for (const group of groups) {
      for (const value of new Set(group.races.map(getValue))) {
        if (value) counts.set(value, (counts.get(value) ?? 0) + 1);
      }
    }
    return counts;
  };

  const regionCounts = countEvents(getRaceRegion, choices.regions);
  const weekendCounts = countEvents((race) => getWeekendOf(race.date), choices.weekend ? [choices.weekend] : []);
  const weekends: CatalogOptions["weekends"] = [];
  for (const [saturday, count] of [...weekendCounts].sort(([left], [right]) => left.localeCompare(right))) {
    const month = formatMonth(saturday.slice(0, 7));
    if (weekends.at(-1)?.month !== month) weekends.push({ month, options: [] });
    weekends.at(-1)?.options.push({ value: saturday, label: formatWeekend(saturday, addDays(saturday, 1)), count });
  }

  return {
    regions: [...regionLabels].flatMap(([value, label]) =>
      regionCounts.has(value) ? [{ value, label, count: regionCounts.get(value) ?? 0 }] : [],
    ),
    months: [...countEvents(getRaceMonth, choices.months)]
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([key, count]) => ({ value: getMonthSlug(key), label: formatMonth(key), count })),
    weekends,
  };
};
