import type { OrganizerRaceModuleKey } from "../../../../lib/organizer-modules";

import type { OrganizerRaceSidecars } from "./data-cache";

export type CourseCollection = keyof OrganizerRaceSidecars;

type RaceModules = Partial<Record<OrganizerRaceModuleKey, boolean>> | null | undefined;

/**
 * Collections the course editor needs for a format. Relays and products are refused by the API
 * while their section is off, so they are only required once its settings are known and on.
 */
export const getRequiredCourseCollections = (modules: RaceModules): CourseCollection[] => [
  "aidStations",
  ...(modules?.relay ? (["relayPoints"] as const) : []),
  ...(modules?.official_products ? (["stationProducts"] as const) : []),
  ...(modules?.supporter_points ?? true ? (["supporterPoints"] as const) : []),
];

export const getMissingCourseCollections = (
  modules: RaceModules,
  loaded: readonly CourseCollection[]
): CourseCollection[] => getRequiredCourseCollections(modules).filter((key) => !loaded.includes(key));

export const getLoadedCourseCollections = (sidecars: Partial<OrganizerRaceSidecars>): CourseCollection[] =>
  (Object.keys(sidecars) as CourseCollection[]).filter((key) => sidecars[key] !== undefined);

type DraftPoint = { id?: string; draftKey?: string; distanceKm: number | null };

/** Same order as the API routes: by distance, unknown distances last, then submission order. */
const sortLikeServer = <T extends DraftPoint>(points: T[]) =>
  points
    .map((point, index) => ({ point, index }))
    .sort((left, right) => {
      const leftKm = left.point.distanceKm ?? Number.POSITIVE_INFINITY;
      const rightKm = right.point.distanceKm ?? Number.POSITIVE_INFINITY;
      return leftKm === rightKm ? left.index - right.index : leftKm - rightKm;
    })
    .map(({ point }) => point);

/** Records the id the server gave to each point that was submitted without one. */
export const collectSavedDraftIds = (
  submitted: DraftPoint[],
  saved: Array<{ id?: string }>,
  target: Map<string, string>
) => {
  if (submitted.length !== saved.length) return;
  sortLikeServer(submitted).forEach((point, index) => {
    const savedId = saved[index]?.id;
    if (!point.id && point.draftKey && savedId) target.set(point.draftKey, savedId);
  });
};

/** Gives already saved points their id and leaves every other field as typed. */
export const withSavedDraftIds = <T extends DraftPoint>(points: T[], savedIds: Map<string, string>): T[] => {
  if (!points.some((point) => !point.id && point.draftKey && savedIds.has(point.draftKey))) return points;
  return points.map((point) => {
    const savedId = !point.id && point.draftKey ? savedIds.get(point.draftKey) : undefined;
    return savedId ? { ...point, id: savedId } : point;
  });
};

/** Keeps the local key on freshly saved points, so the selected one stays selected after the save. */
export const withDraftKeys = <T extends { id?: string; draftKey?: string }>(points: T[], savedIds: Map<string, string>): T[] => {
  if (savedIds.size === 0) return points;
  const keyById = new Map([...savedIds].map(([draftKey, id]) => [id, draftKey] as const));
  return points.map((point) => {
    const draftKey = point.id ? keyById.get(point.id) : undefined;
    return draftKey ? { ...point, draftKey } : point;
  });
};

/** Stable key of a point for selection and rendering: it does not change when the server gives an id. */
export const getCoursePointKey = (point: { id?: string; draftKey?: string }, fallback: string) =>
  point.draftKey ?? point.id ?? fallback;
