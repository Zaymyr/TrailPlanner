import { revalidateTag } from "next/cache";

export const PUBLIC_RACES_CACHE_TAG = "public-races";

export const publicRaceCacheTag = (raceId: string) => `public-race:${raceId}`;
export const publicEventCacheTag = (eventId: string) => `public-event:${eventId}`;
export const publicEditionCacheTag = (editionId: string) => `public-edition:${editionId}`;

type PublicRaceCacheScope = { raceId?: string | null; editionId?: string | null; eventId?: string | null };

/**
 * Tags of a read about one race, edition or event. The shared `public-races` tag stays on the list
 * and slug reads only: a detail read carrying it would be recomputed at every catalogue change.
 */
export const publicRaceCacheTags = ({ raceId, editionId, eventId }: PublicRaceCacheScope = {}) => [
  raceId ? publicRaceCacheTag(raceId) : null,
  editionId ? publicEditionCacheTag(editionId) : null,
  eventId ? publicEventCacheTag(eventId) : null,
].filter((tag): tag is string => Boolean(tag));

/**
 * Purges the scoped reads, plus every public list unless `catalog` is false. Pass `catalog: false`
 * only when the write is known to leave the lists unchanged (`hasPublicCatalogChanged`): the shared
 * tag is on every /courses page, so purging it recomputes the whole catalogue.
 */
export function invalidatePublicRaceCache(
  scope: PublicRaceCacheScope = {},
  { catalog = true }: { catalog?: boolean } = {},
) {
  for (const tag of [...(catalog ? [PUBLIC_RACES_CACHE_TAG] : []), ...publicRaceCacheTags(scope)]) {
    try {
      revalidateTag(tag);
    } catch (error) {
      // A successful source write must not be rolled back by a transient cache
      // invalidation failure. The 15-minute TTL remains the bounded fallback.
      if (process.env.NODE_ENV !== "test") console.warn("Unable to invalidate public race cache", tag, error);
    }
  }
}
