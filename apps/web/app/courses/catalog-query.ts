import { calculateDistanceKm } from "../../lib/geo-distance";
import {
  filterPublicRaces,
  getRaceTemporalStatus,
  groupPublicRacesByEvent,
  type PublicRaceGroup,
  type RaceDistanceFilter,
  type RacePeriodFilter,
} from "../../lib/race-discovery";
import type { PublicRace } from "../../lib/public-races";
import {
  getCatalogOptions,
  getMonthSlug,
  matchesCatalogChoices,
  parseCatalogChoices,
  type CatalogChoices,
  type CatalogOptions,
} from "./catalog-choices";
import { CATALOG_RADII_KM, DEFAULT_CATALOG_RADIUS_KM, type CatalogLocation } from "./catalog-location";

export const CATALOG_GROUPS_PER_PAGE = 12;

type SearchParamValue = string | string[] | undefined;

export type CatalogSearchParams = {
  q?: SearchParamValue;
  distance?: SearchParamValue;
  period?: SearchParamValue;
  page?: SearchParamValue;
  region?: SearchParamValue;
  mois?: SearchParamValue;
  weekend?: SearchParamValue;
  lat?: SearchParamValue;
  lng?: SearchParamValue;
  rayon?: SearchParamValue;
  lieu?: SearchParamValue;
  vue?: SearchParamValue;
};

export type CatalogDisplay = "list" | "map";

export type CatalogQuery = CatalogChoices & {
  search: string;
  distance: RaceDistanceFilter;
  period: RacePeriodFilter;
  location: CatalogLocation | null;
  display: CatalogDisplay;
  page: number;
};

/** One event (or standalone race) kept by the filters, with its straight-line distance to the search centre. */
export type CatalogMatch = { group: PublicRaceGroup; distanceKm: number | null };

export type CatalogView = CatalogQuery & {
  /** One page of the list, or every located event on the map. */
  matches: CatalogMatch[];
  filteredRaceCount: number;
  /** Events left out of a location search or of the map because their position is unknown. */
  unlocatedCount: number;
  eventGroupCount: number;
  totalPages: number;
  firstRacePosition: number;
  /** What the region and date lists of the form offer. */
  options: CatalogOptions;
};

const firstValue = (value: SearchParamValue) => (Array.isArray(value) ? value[0] : value);
const allValues = (value: SearchParamValue) => (Array.isArray(value) ? value : value ? [value] : []);

const parseCoordinate = (value: SearchParamValue, limit: number) => {
  const text = firstValue(value)?.trim() ?? "";
  if (!/^-?\d{1,3}(\.\d+)?$/.test(text)) return null;
  const coordinate = Number(text);
  // About one kilometre: enough for a town, and a longer value never travels through the links.
  return Math.abs(coordinate) <= limit ? Number(coordinate.toFixed(2)) : null;
};

const parseCatalogLocation = (searchParams: CatalogSearchParams): CatalogLocation | null => {
  const lat = parseCoordinate(searchParams.lat, 90);
  const lng = parseCoordinate(searchParams.lng, 180);
  if (lat === null || lng === null) return null;
  return {
    lat,
    lng,
    radiusKm: CATALOG_RADII_KM.find((radius) => String(radius) === firstValue(searchParams.rayon)) ?? DEFAULT_CATALOG_RADIUS_KM,
    label: (firstValue(searchParams.lieu) ?? "").trim().slice(0, 80) || null,
  };
};

export const parseCatalogQuery = (searchParams: CatalogSearchParams = {}): CatalogQuery => {
  const distanceValue = firstValue(searchParams.distance);
  const periodValue = firstValue(searchParams.period);
  const parsedPage = Number.parseInt(firstValue(searchParams.page) ?? "1", 10);
  const display: CatalogDisplay = firstValue(searchParams.vue) === "carte" ? "map" : "list";
  const choices = parseCatalogChoices({
    regions: allValues(searchParams.region),
    months: allValues(searchParams.mois),
    weekend: firstValue(searchParams.weekend) ?? "",
  });
  const hasDateChoice = choices.weekend !== null || choices.months.length > 0;

  return {
    ...choices,
    search: (firstValue(searchParams.q) ?? "").trim().slice(0, 100),
    distance: (["short", "trail", "ultra"] as const).includes(distanceValue as "short" | "trail" | "ultra")
      ? (distanceValue as RaceDistanceFilter)
      : "all",
    // A weekend or a month is looked up to run it: it replaces the period.
    period: !hasDateChoice && (["past", "all"] as const).includes(periodValue as "past" | "all")
      ? (periodValue as RacePeriodFilter)
      : "upcoming",
    location: parseCatalogLocation(searchParams),
    display,
    // The map shows every event at once.
    page: display === "list" && Number.isSafeInteger(parsedPage) && parsedPage > 0 ? parsedPage : 1,
  };
};

const orderGroups = (groups: PublicRaceGroup[], period: RacePeriodFilter, todayIso: string) => {
  if (period === "past") return [...groups].reverse();
  if (period !== "all") return groups;

  const upcoming = groups.filter((group) =>
    group.races.some((race) => getRaceTemporalStatus(race, todayIso) === "upcoming"),
  );
  const undated = groups.filter((group) =>
    group.races.every((race) => getRaceTemporalStatus(race, todayIso) === "undated"),
  );
  const past = groups
    .filter((group) => group.races.every((race) => getRaceTemporalStatus(race, todayIso) === "past"))
    .reverse();
  return [...upcoming, ...undated, ...past];
};

export const getGroupPosition = (group: PublicRaceGroup) => {
  const race = group.races.find((candidate) => typeof candidate.latitude === "number" && typeof candidate.longitude === "number");
  return race ? { lat: race.latitude as number, lng: race.longitude as number } : null;
};

/** Leaves out the events without a position; a location also keeps its radius only, nearest first. */
const locateGroups = (groups: PublicRaceGroup[], location: CatalogLocation | null) => {
  const located = groups.flatMap((group): CatalogMatch[] => {
    const position = getGroupPosition(group);
    if (!position) return [];
    return [{ group, distanceKm: location ? calculateDistanceKm(location.lat, location.lng, position.lat, position.lng) : null }];
  });
  const distanceOf = (match: CatalogMatch) => match.distanceKm ?? 0;
  return {
    // Equal distances keep the calendar order.
    matches: location
      ? located
          .filter((match) => distanceOf(match) <= location.radiusKm)
          .sort((left, right) => distanceOf(left) - distanceOf(right))
      : located,
    unlocatedCount: groups.length - located.length,
  };
};

export const getCatalogView = (races: PublicRace[], query: CatalogQuery, todayIso: string): CatalogView => {
  const filteredRaces = filterPublicRaces(races, { ...query, todayIso }).filter((race) => matchesCatalogChoices(race, query));
  const filteredGroups = orderGroups(groupPublicRacesByEvent(filteredRaces), query.period, todayIso);
  const isMap = query.display === "map";
  const { matches: allMatches, unlocatedCount } = query.location || isMap
    ? locateGroups(filteredGroups, query.location)
    : { matches: filteredGroups.map((group): CatalogMatch => ({ group, distanceKm: null })), unlocatedCount: 0 };
  const countRaces = (matches: CatalogMatch[]) => matches.reduce((count, { group }) => count + group.races.length, 0);
  const offset = (query.page - 1) * CATALOG_GROUPS_PER_PAGE;

  return {
    ...query,
    matches: isMap ? allMatches : allMatches.slice(offset, offset + CATALOG_GROUPS_PER_PAGE),
    filteredRaceCount: countRaces(allMatches),
    unlocatedCount,
    eventGroupCount: allMatches.filter(({ group }) => Boolean(group.eventId && group.eventName)).length,
    totalPages: isMap ? 1 : Math.max(1, Math.ceil(allMatches.length / CATALOG_GROUPS_PER_PAGE)),
    firstRacePosition: countRaces(allMatches.slice(0, offset)) + 1,
    options: getCatalogOptions(races, query, todayIso),
  };
};

export const getCatalogHref = (query: CatalogQuery, page: number) => {
  const params = new URLSearchParams();
  if (query.search) params.set("q", query.search);
  if (query.distance !== "all") params.set("distance", query.distance);
  if (query.period !== "upcoming") params.set("period", query.period);
  for (const region of query.regions) params.append("region", region);
  for (const month of query.months) params.append("mois", getMonthSlug(month));
  if (query.weekend) params.set("weekend", query.weekend);
  if (query.location) {
    if (query.location.label) params.set("lieu", query.location.label);
    params.set("lat", String(query.location.lat));
    params.set("lng", String(query.location.lng));
    if (query.location.radiusKm !== DEFAULT_CATALOG_RADIUS_KM) params.set("rayon", String(query.location.radiusKm));
  }
  if (query.display === "map") params.set("vue", "carte");
  else if (page > 1) params.set("page", String(page));
  const serialized = params.toString();
  return serialized ? `/courses?${serialized}` : "/courses";
};

export const isCanonicalPaginationQuery = (searchParams: CatalogSearchParams = {}, query: CatalogQuery) => {
  const keys = Object.keys(searchParams);
  if (keys.some((key) => key !== "page")) return false;
  if (!("page" in searchParams)) return true;

  const rawPage = firstValue(searchParams.page);
  return query.page > 1 && rawPage === String(query.page);
};
