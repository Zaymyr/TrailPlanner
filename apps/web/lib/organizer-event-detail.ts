import { z } from "zod";

import { jsonError, serviceHeaders } from "./organizer";
import { parseOrganizerEventDetails, parseOrganizerRaceDetails } from "./organizer-dashboard-details";
import {
  loadOrganizerEditionCapabilityGrants,
  loadOrganizerEditionEntitlements,
  resolveOrganizerCapabilityAccess,
} from "./organizer-entitlements";
import { loadOrganizerEditionPayments, selectEffectiveOrganizerPurchase } from "./organizer-payments";
import { racebookBrandingRowSchema, toOrganizerBranding } from "./racebook-branding";
import type { SupabaseServiceConfig } from "./supabase";

export const eventEditionSchema = z.object({
  id: z.string().uuid(),
  event_id: z.string().uuid(),
  edition_year: z.number().int(),
  start_date: z.string(),
  end_date: z.string(),
  is_current: z.boolean(),
  is_visible: z.boolean().default(true),
  race_edition_services: z.array(z.object({ id: z.string().uuid() })).nullable().optional(),
  race_event_edition_sponsors: z.array(z.object({
    id: z.string().uuid(),
    is_active: z.boolean(),
    click_count: z.number().int().nonnegative(),
  })).nullable().optional(),
  race_event_edition_branding: racebookBrandingRowSchema.nullable().optional(),
});

export const eventDetailSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  location: z.string().nullable().optional(),
  race_date: z.string().nullable().optional(),
  thumbnail_url: z.string().nullable().optional(),
  is_live: z.boolean().nullable().optional(),
  organizer_details: z.unknown().nullable().optional(),
  race_event_editions: z.array(eventEditionSchema).nullable().optional(),
  races: z.array(z.object({
    id: z.string().uuid(),
    edition_id: z.string().uuid().nullable().optional(),
    edition_group_id: z.string().uuid(),
    series_name: z.string(),
    name: z.string(),
    slug: z.string().nullable().optional(),
    external_site_url: z.string().nullable().optional(),
    location_text: z.string().nullable().optional(),
    race_date: z.string().nullable().optional(),
    distance_km: z.number(),
    elevation_gain_m: z.number().nullable(),
    elevation_loss_m: z.number().nullable().optional(),
    gpx_storage_path: z.string().nullable().optional(),
    thumbnail_url: z.string().nullable().optional(),
    is_live: z.boolean(),
    participation_mode: z.enum(["solo", "relay", "solo_and_relay"]).nullable().optional(),
    data_status: z.enum(["draft", "complete"]).optional().default("complete"),
    missing_required_fields: z.array(z.enum(["race_date", "location", "distance_km", "source_url"])).optional().default([]),
    racebook_is_live: z.boolean().default(false),
    racebook_preview_is_visible: z.boolean().default(true),
    racebook_publication_approved_at: z.string().nullable().optional(),
    organizer_details: z.unknown().nullable().optional(),
    race_aid_stations: z.array(z.object({ id: z.string().uuid() })).nullable().optional(),
    race_start_waves: z.array(z.object({ id: z.string().uuid() })).nullable().optional(),
    race_awards: z.array(z.object({ id: z.string().uuid() })).nullable().optional(),
  })).nullable().optional(),
});

const mapEventDetail = (
  event: z.infer<typeof eventDetailSchema>,
  entitlements: Awaited<ReturnType<typeof loadOrganizerEditionEntitlements>>,
  capabilityGrants: Awaited<ReturnType<typeof loadOrganizerEditionCapabilityGrants>>,
  payments: Awaited<ReturnType<typeof loadOrganizerEditionPayments>>
) => ({
  ...event,
  editions: (event.race_event_editions ?? [])
    .sort((left, right) => right.edition_year - left.edition_year)
    .map((edition) => {
      const {
        race_edition_services: services,
        race_event_edition_sponsors: sponsors,
        race_event_edition_branding: brandingRows,
        ...fields
      } = edition;
      const branding = toOrganizerBranding(brandingRows ?? null);
      const entitlement = entitlements[edition.id] ?? null;
      return {
        ...fields,
        serviceCount: services?.length ?? 0,
        sponsorCount: sponsors?.filter((sponsor) => sponsor.is_active).length ?? 0,
        sponsorClicks: sponsors?.reduce((total, sponsor) => total + sponsor.click_count, 0) ?? 0,
        brandingConfigured: Boolean(branding.publishedAt),
        brandingUnpublished: branding.hasUnpublishedChanges,
        entitlement,
        analyticsAccess: resolveOrganizerCapabilityAccess(
          entitlement,
          capabilityGrants[edition.id] ?? [],
          "racebook_analytics.view"
        ),
        purchase: selectEffectiveOrganizerPurchase(payments[edition.id], entitlement?.tier),
      };
    }),
  organizerDetails: parseOrganizerEventDetails(event.organizer_details),
  races: (event.races ?? []).map((race) => {
    const { race_aid_stations: raceAidStations, race_start_waves: startWaves, race_awards: awards, ...raceFields } = race;
    return {
      ...raceFields,
      organizerDetails: parseOrganizerRaceDetails(race.organizer_details),
      aidStationCount: raceAidStations?.length ?? 0,
      startWaveCount: startWaves?.length ?? 0,
      awardCount: awards?.length ?? 0,
    };
  }),
});

const EVENT_DETAIL_SELECT =
  "id,name,location,race_date,thumbnail_url,is_live,organizer_details,race_event_editions(id,event_id,edition_year,start_date,end_date,is_current,is_visible,race_edition_services(id),race_event_edition_sponsors(id,is_active,click_count),race_event_edition_branding(*)),races(id,edition_id,edition_group_id,series_name,name,slug,external_site_url,location_text,race_date,distance_km,elevation_gain_m,elevation_loss_m,gpx_storage_path,thumbnail_url,is_live,participation_mode,data_status,missing_required_fields,racebook_is_live,racebook_preview_is_visible,racebook_publication_approved_at,organizer_details,race_aid_stations(id),race_start_waves(id),race_awards(id))";

/** Event as the organizer dashboard reads it, for its bootstrap and its reload. Access is checked by the caller. */
export async function loadOrganizerEventDetail(config: SupabaseServiceConfig, eventId: string) {
  const response = await fetch(
    `${config.supabaseUrl}/rest/v1/race_events?id=eq.${eventId}&select=${EVENT_DETAIL_SELECT}&limit=1`,
    { headers: serviceHeaders(config, ""), cache: "no-store" },
  );
  if (!response.ok) {
    console.error("Unable to load organizer event", await response.text());
    return { error: jsonError("Unable to load event.", 502) };
  }

  const event = z.array(eventDetailSchema).parse(await response.json())[0] ?? null;
  if (!event) return { error: jsonError("Event not found.", 404) };

  const editionIds = (event.race_event_editions ?? []).map((edition) => edition.id);
  const [entitlements, capabilityGrants, payments] = await Promise.all([
    loadOrganizerEditionEntitlements(config, editionIds),
    loadOrganizerEditionCapabilityGrants(config, editionIds),
    loadOrganizerEditionPayments(config, editionIds),
  ]);
  return { event: mapEventDetail(event, entitlements, capabilityGrants, payments) };
}
