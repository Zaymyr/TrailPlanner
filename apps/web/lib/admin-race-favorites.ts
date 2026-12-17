import { z } from "zod";

import type { SupabaseServiceConfig } from "./supabase";

/**
 * « Top courses en favoris » of the admin console (/admin/analytics). Source of truth is Supabase
 * `user_favorite_race_events` (one row per runner and event); PostHog's `race favorite updated` only
 * carries the event id, mixes additions and removals and is app-only, so it cannot rank races.
 */

const RECENT_DAYS = 30;
export const RACE_FAVORITES_TOP_LIMIT = 20;

const favoriteRowSchema = z.object({
  event_id: z.string(),
  user_id: z.string(),
  created_at: z.string(),
  race_events: z.object({ name: z.string(), race_date: z.string().nullable(), slug: z.string().nullable() }).nullable(),
});
export type RaceFavoriteRow = z.infer<typeof favoriteRowSchema>;

export const adminRaceFavoritesResponseSchema = z.object({
  totals: z.object({ favorites: z.number(), users: z.number(), events: z.number(), recentFavorites: z.number() }),
  recentDays: z.number(),
  top: z.array(z.object({
    eventId: z.string(),
    name: z.string(),
    raceDate: z.string().nullable(),
    slug: z.string().nullable(),
    favorites: z.number(),
    recentFavorites: z.number(),
  })),
});
export type AdminRaceFavoritesResponse = z.infer<typeof adminRaceFavoritesResponseSchema>;

/** Ranks events by favorites (ties: most recent additions, then name). Pure, for tests. */
export const summarizeRaceFavorites = (rows: RaceFavoriteRow[], now: Date = new Date(), limit = RACE_FAVORITES_TOP_LIMIT): AdminRaceFavoritesResponse => {
  const since = now.getTime() - RECENT_DAYS * 86_400_000;
  const users = new Set<string>();
  const byEvent = new Map<string, AdminRaceFavoritesResponse["top"][number]>();
  let recentFavorites = 0;
  for (const row of rows) {
    users.add(row.user_id);
    const recent = Date.parse(row.created_at) >= since;
    if (recent) recentFavorites += 1;
    const entry = byEvent.get(row.event_id) ?? {
      eventId: row.event_id,
      name: row.race_events?.name ?? "Course supprimée",
      raceDate: row.race_events?.race_date ?? null,
      slug: row.race_events?.slug ?? null,
      favorites: 0,
      recentFavorites: 0,
    };
    entry.favorites += 1;
    if (recent) entry.recentFavorites += 1;
    byEvent.set(row.event_id, entry);
  }
  const top = [...byEvent.values()]
    .sort((a, b) => b.favorites - a.favorites || b.recentFavorites - a.recentFavorites || a.name.localeCompare(b.name, "fr"))
    .slice(0, limit);
  return {
    totals: { favorites: rows.length, users: users.size, events: byEvent.size, recentFavorites },
    recentDays: RECENT_DAYS,
    top,
  };
};

const PAGE_SIZE = 1000;

/** Reads every favorite with its event (service role, paged by `Range`). */
export const loadRaceFavoriteRows = async (supabase: SupabaseServiceConfig): Promise<RaceFavoriteRow[]> => {
  const rows: RaceFavoriteRow[] = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const response = await fetch(
      `${supabase.supabaseUrl}/rest/v1/user_favorite_race_events?select=event_id,user_id,created_at,race_events(name,race_date,slug)&order=created_at.asc`,
      {
        headers: {
          apikey: supabase.supabaseServiceRoleKey,
          Authorization: `Bearer ${supabase.supabaseServiceRoleKey}`,
          Range: `${offset}-${offset + PAGE_SIZE - 1}`,
        },
        cache: "no-store",
      },
    );
    if (!response.ok) throw new Error(`Unable to read race favorites (${response.status}).`);
    const page = z.array(favoriteRowSchema).parse(await response.json());
    rows.push(...page);
    if (page.length < PAGE_SIZE) return rows;
  }
};
