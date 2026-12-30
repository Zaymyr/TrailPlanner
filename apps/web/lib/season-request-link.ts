/** Catalog events an admin may link to the race a runner typed in "Ma saison". */

export type LinkCandidateEvent = {
  id: string;
  name: string;
  location: string | null;
  race_date: string | null;
  races: { race_date: string | null; distance_km: number | string | null; is_live: boolean | null }[] | null;
};

export type LinkCandidate = { id: string; name: string; location: string | null; date: string | null; distancesKm: number[] };

/** Words that most trail names share: they identify nothing. */
const COMMON_WORDS = new Set([
  "trail", "trails", "course", "courses", "ultra", "running", "run", "race", "marathon", "semi", "nature", "tour",
  "les", "des", "aux", "sur", "sous", "dans", "par", "pour", "the", "and", "edition",
]);

/** Same edition, as in link_season_race_request. */
export const LINK_WINDOW_DAYS = 45;
const DAY_MS = 86_400_000;

const normalize = (value: string) => value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/** The words worth searching, as typed, longest first. */
export function significantWords(name: string): string[] {
  const words = name.split(/[^\p{L}\p{N}]+/u).filter((word) => {
    const plain = normalize(word);
    return plain.length >= 3 && !COMMON_WORDS.has(plain) && !/^\d+$/.test(plain);
  });
  return [...new Set(words)].sort((left, right) => right.length - left.length);
}

const daysBetween = (left: string, right: string) => Math.abs(Date.parse(left) - Date.parse(right)) / DAY_MS;

/** Best match first: shared words of the name, then the place, then the closest date. */
export function rankLinkCandidates(
  events: readonly LinkCandidateEvent[],
  request: { raceName: string; location: string; requestedDate: string },
  limit = 8,
): LinkCandidate[] {
  const wanted = new Set(significantWords(request.raceName).map(normalize));
  const places = new Set(significantWords(request.location).map(normalize));
  const countShared = (value: string | null, words: Set<string>) =>
    significantWords(value ?? "").filter((word) => words.has(normalize(word))).length;

  return events
    .map((event) => {
      const formats = (event.races ?? []).filter((race) => race.is_live !== false);
      const dates = [...formats.map((race) => race.race_date), event.race_date].filter((date): date is string => Boolean(date));
      const date = dates.sort((left, right) => daysBetween(left, request.requestedDate) - daysBetween(right, request.requestedDate))[0] ?? null;
      const gap = date ? daysBetween(date, request.requestedDate) : Number.MAX_SAFE_INTEGER;
      const sameEdition = formats.filter((race) => !race.race_date || race.race_date === date);
      const distancesKm = [...new Set(sameEdition.map((race) => Number(race.distance_km)).filter((distance) => distance > 0))]
        .sort((left, right) => right - left);
      return {
        gap,
        shared: countShared(event.name, wanted),
        place: countShared(event.location, places),
        candidate: { id: event.id, name: event.name, location: event.location, date, distancesKm },
      };
    })
    .sort((left, right) =>
      Number(right.gap <= LINK_WINDOW_DAYS) - Number(left.gap <= LINK_WINDOW_DAYS)
      || right.shared - left.shared
      || right.place - left.place
      || left.gap - right.gap
      || left.candidate.name.localeCompare(right.candidate.name))
    .slice(0, limit)
    .map((entry) => entry.candidate);
}
