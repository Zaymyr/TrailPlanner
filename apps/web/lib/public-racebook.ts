import "server-only";

import { z } from "zod";

import { organizerTierSchema } from "./organizer-entitlements";
import { organizerFeatureKeySchema } from "./organizer-features";
import { isOrganizerModuleAvailable, ORGANIZER_MODULES, type OrganizerModuleKey } from "./organizer-modules";
import { publicRaceCacheTags } from "./public-race-cache";
import { PUBLIC_RACES_REVALIDATE_SECONDS, type PublicRace } from "./public-races";
import { buildPublicRacebook, type PublicRacebook } from "./public-racebook-view";
import { moduleMask, racebookPublishedSnapshotV1Schema } from "./racebook-publications";
import { getSupabaseServiceConfig, type SupabaseServiceConfig } from "./supabase";

const accessSchema = z.object({
  id: z.string().uuid(),
  event_id: z.string().uuid().nullable(),
  edition_id: z.string().uuid().nullable(),
  is_live: z.boolean(),
  racebook_is_live: z.boolean(),
  racebook_preview_is_visible: z.boolean().default(true),
  race_events: z.union([z.object({ is_live: z.boolean() }), z.array(z.object({ is_live: z.boolean() }))]).nullable(),
});

const stateSchema = z.object({ current_publication_id: z.string().uuid().nullable() });
const publicationSchema = z.object({ content: racebookPublishedSnapshotV1Schema, published_at: z.string() });
const entitlementSchema = z.object({ tier: organizerTierSchema, status: z.enum(["active", "revoked"]) });
const grantSchema = z.object({ capability_key: organizerFeatureKeySchema, status: z.enum(["active", "revoked"]) });

/**
 * Cached like every other public race read (15-minute ISR window, purged by
 * `invalidateRacebookCache` on publication): a `no-store` read here would turn
 * the race page into a dynamic route.
 */
async function fetchRows<T>(config: SupabaseServiceConfig, path: string, schema: z.ZodType<T>, tags: string[]) {
  const response = await fetch(`${config.supabaseUrl}/rest/v1/${path}`, {
    headers: { apikey: config.supabaseServiceRoleKey, Authorization: `Bearer ${config.supabaseServiceRoleKey}` },
    next: { revalidate: PUBLIC_RACES_REVALIDATE_SECONDS, tags },
  });
  if (!response.ok) throw new Error(`Supabase RaceBook read failed (${response.status})`);
  return z.array(schema).parse(await response.json());
}

/**
 * The current publication of a public Livret coureur, under the same gate as
 * `/api/racebook-data` (live format, live Livret, live event) and with the
 * same module mask. `null` when the format has no public publication: the race
 * page then keeps its factual sections only.
 */
export async function getPublicRacebook(
  { id: raceId, editionId, eventId }: Pick<PublicRace, "id" | "editionId" | "eventId">,
): Promise<PublicRacebook | null> {
  const config = getSupabaseServiceConfig();
  if (!config) return null;

  try {
    const id = encodeURIComponent(raceId);
    const baseTags = publicRaceCacheTags({ raceId, editionId, eventId });
    const race = (await fetchRows(
      config,
      `races?id=eq.${id}&select=id,event_id,edition_id,is_live,racebook_is_live,racebook_preview_is_visible,race_events(is_live)&limit=1`,
      accessSchema,
      baseTags,
    ))[0] ?? null;
    // A catalog format without an edition has no versioned Livret.
    if (!race || !race.edition_id || !race.event_id || !race.racebook_preview_is_visible) return null;
    const event = Array.isArray(race.race_events) ? race.race_events[0] ?? null : race.race_events;
    if (!race.is_live || !race.racebook_is_live || event?.is_live !== true) return null;

    const tags = publicRaceCacheTags({ raceId, editionId: race.edition_id, eventId: race.event_id });
    const edition = encodeURIComponent(race.edition_id);
    const [states, entitlements, grants] = await Promise.all([
      fetchRows(config, `racebook_publication_states?race_id=eq.${id}&select=current_publication_id&limit=1`, stateSchema, tags),
      fetchRows(config, `organizer_edition_entitlements?edition_id=eq.${edition}&select=tier,status&limit=1`, entitlementSchema, tags),
      fetchRows(config, `organizer_edition_capability_grants?edition_id=eq.${edition}&select=capability_key,status`, grantSchema, tags),
    ]);
    const publicationId = states[0]?.current_publication_id;
    if (!publicationId) return null;
    const publication = (await fetchRows(
      config,
      `racebook_publications?id=eq.${publicationId}&race_id=eq.${id}&select=content,published_at&limit=1`,
      publicationSchema,
      tags,
    ))[0];
    if (!publication) return null;

    const tier = entitlements[0]?.status === "active" ? entitlements[0].tier : "visibility";
    const grantedFeatures = grants.filter((grant) => grant.status === "active").map((grant) => grant.capability_key);
    const allowed = Object.fromEntries(
      ORGANIZER_MODULES.map((module) => [module.key, isOrganizerModuleAvailable(tier, module.key, grantedFeatures)]),
    ) as Record<OrganizerModuleKey, boolean>;
    const { content } = publication;

    return buildPublicRacebook({
      raceRow: content.raceRow,
      stationRows: content.stationRows,
      relayPointRows: content.relayPointRows,
      startWaveRows: content.startWaveRows,
      awardRows: content.awardRows,
      editionServiceRows: content.editionServiceRows,
      modules: moduleMask(content.modules, allowed),
      publishedAt: publication.published_at,
    });
  } catch (error) {
    // The Livret is an enrichment of the race page: a failed read must not 404 it.
    console.error("Unable to load public RaceBook publication", error);
    return null;
  }
}
