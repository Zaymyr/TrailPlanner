import "server-only";

import { z } from "zod";

import { parseGpx } from "./gpx/parseGpx";
import {
  buildRunnerOrganizerDetails,
  getOrganizerBibPickupLocations,
  parseOrganizerAidStationDetails,
  parseOrganizerEventDetails,
  parseOrganizerRaceDetails,
} from "./organizer-dashboard-details";
import { organizerTierSchema } from "./organizer-entitlements";
import { organizerFeatureKeySchema } from "./organizer-features";
import { effectiveOrganizerModules } from "./organizer-module-settings";
import {
  ORGANIZER_MODULES,
  defaultEditionModuleSettings,
  defaultRaceModuleSettings,
  type OrganizerEditionModuleKey,
  type OrganizerModuleKey,
  type OrganizerRaceModuleKey,
} from "./organizer-modules";
import {
  PUBLIC_RACES_REVALIDATE_SECONDS,
  PublicRacesUnavailableError,
  isPublicRacesUpstreamFailure,
  publicRacesFetchSignal,
  type PublicRace,
} from "./public-races";
import { getSupabaseServiceConfig, type SupabaseServiceConfig } from "./supabase";
import { publicRaceCacheTags } from "./public-race-cache";
import { readCatalogueSchedule, readCatalogueStationCutoff } from "./public-catalogue-schedule";
import { publicRaceGpxDownloadPath } from "./race-gpx-download";

const PUBLIC_RACE_GPX_FETCH_TIMEOUT_MS = 15_000;

const detailRaceSchema = z.object({
  id: z.string().uuid(),
  event_id: z.string().uuid().nullable(),
  edition_id: z.string().uuid().nullable().optional(),
  elevation_loss_m: z.number().nullable().optional(),
  min_alt_m: z.number().nullable().optional(),
  max_alt_m: z.number().nullable().optional(),
  gpx_storage_path: z.string().nullable().optional(),
  participation_mode: z.enum(["solo", "relay", "solo_and_relay"]).nullable().optional(),
  start_lat: z.number().nullable().optional(),
  start_lng: z.number().nullable().optional(),
  organizer_details: z.unknown().nullable().optional(),
  racebook_is_live: z.boolean().optional().default(false),
});

const detailEventSchema = z.object({
  id: z.string().uuid(),
  is_live: z.boolean(),
  organizer_details: z.unknown().nullable().optional(),
});

const detailEditionSchema = z.object({
  id: z.string().uuid(),
  event_id: z.string().uuid(),
  end_date: z.string(),
  is_visible: z.boolean().optional().default(false),
});

const aidStationSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  km: z.number(),
  water_available: z.boolean().optional().default(true),
  solid_available: z.boolean().optional().default(true),
  assistance_allowed: z.boolean().optional().default(true),
  notes: z.string().nullable().optional(),
  order_index: z.number().optional().default(0),
  organizer_details: z.unknown().nullable().optional(),
});

const aidStationSummarySchema = aidStationSchema.pick({
  id: true,
  name: true,
  km: true,
  water_available: true,
  solid_available: true,
});

const publicEntitlementSchema = z.object({
  tier: organizerTierSchema,
  status: z.enum(["active", "revoked"]),
});

const publicModuleSettingSchema = z.object({
  race_id: z.string().uuid().nullable(),
  module_key: z.string(),
  is_enabled: z.boolean(),
});

const eventOrganizerSchema = z.object({ id: z.string() });

const publicCapabilityGrantSchema = z.object({
  capability_key: organizerFeatureKeySchema,
  status: z.enum(["active", "revoked"]),
});

export type PublicRaceRoutePoint = {
  distanceKm: number;
  elevationM: number | null;
  lat: number;
  lon: number;
};

export type PublicRaceRoutePreview = {
  points: PublicRaceRoutePoint[];
  stats: {
    distanceKm: number;
    gainM: number;
    lossM: number;
    minAltM: number | null;
    maxAltM: number | null;
  };
};

export type PublicRaceAidStation = {
  id: string;
  name: string;
  distanceKm: number;
  altitudeM: number | null;
  cumulativeElevationGainM: number | null;
  cumulativeElevationLossM: number | null;
  cutoffTime: string | null;
  /** Day of the cutoff chosen by the organizer, counted from the race date. */
  cutoffDayOffset: number | null;
  waterAvailable: boolean;
  solidAvailable: boolean;
  assistanceAllowed: boolean;
  dropBagAvailable: boolean;
  note: string | null;
};

export type PublicRaceAidStationSummary = Pick<
  PublicRaceAidStation,
  "id" | "name" | "distanceKm" | "waterAvailable" | "solidAvailable"
>;

type PublicLocation = { label: string | null; googleMapsUrl: string | null };

export type PublicRaceDetail = PublicRace & {
  racebookAvailableInApp: boolean;
  elevationLossM: number | null;
  minAltitudeM: number | null;
  maxAltitudeM: number | null;
  participationMode: "solo" | "relay" | "solo_and_relay" | null;
  startLatitude: number | null;
  startLongitude: number | null;
  eventEndDate: string | null;
  officialWebsiteUrl: string | null;
  instagramUrl: string | null;
  facebookUrl: string | null;
  routePreview: PublicRaceRoutePreview | null;
  /** Public GPX download link, only when the organizer allowed it (`gpxDisplay.allowDownload`) and a GPX is stored. */
  gpxDownloadUrl: string | null;
  racebookAvailable: boolean;
  aidStations: PublicRaceAidStationSummary[];
  aidStationDetails: PublicRaceAidStation[] | null;
  commonPractical: PublicRacePractical;
  practical: PublicRacePractical;
};

export type PublicRacePractical = {
    schedule: {
      startTime: string | null;
      finishCutoffTime: string | null;
      finishCutoffDayOffset: number | null;
      cutoffNote: string | null;
      note: string | null;
    };
    equipment: {
      items: Array<{ label: string; required: boolean; note: string | null }>;
      note: string | null;
    };
    bibPickup: {
      locations: Array<{
        label: string | null;
        location: PublicLocation;
        slots: Array<{ date: string | null; startTime: string | null; endTime: string | null }>;
      }>;
      schedule: string | null;
      requiredDocuments: string | null;
      thirdPartyPickupAllowed: boolean | null;
      thirdPartyPickupConditions: string | null;
      equipmentCheck: boolean | null;
      note: string | null;
    };
    access: {
      startAddress: string | null;
      startLocation: PublicLocation;
      finishAddress: string | null;
      finishLocation: PublicLocation;
      officialParkings: string | null;
      shuttles: string | null;
      shuttleSchedule: string | null;
      roadRestrictions: string | null;
      mapUrl: string | null;
      note: string | null;
    };
    runnerInfo: { startArea: string | null; briefing: string | null; rules: string | null; note: string | null };
    services: {
      supporters: string | null;
      accommodations: string | null;
      restaurants: string | null;
      recovery: string | null;
      partners: string | null;
      note: string | null;
    };
};

const serviceHeaders = (config: SupabaseServiceConfig) => ({
  apikey: config.supabaseServiceRoleKey,
  Authorization: `Bearer ${config.supabaseServiceRoleKey}`,
});

const fetchServiceRows = async <T>(config: SupabaseServiceConfig, path: string, schema: z.ZodType<T>, tags: string[]) => {
  const response = await fetch(`${config.supabaseUrl}/rest/v1/${path}`, {
    headers: serviceHeaders(config),
    next: { revalidate: PUBLIC_RACES_REVALIDATE_SECONDS, tags },
    signal: publicRacesFetchSignal(),
  });
  if (response.status >= 500) {
    throw new PublicRacesUnavailableError(`Supabase detail read failed (${response.status})`);
  }
  if (!response.ok) throw new Error(`Supabase detail read failed (${response.status})`);
  return z.array(schema).parse(await response.json());
};

const toPublicLocation = (location: { label: string | null; googleMapsUrl: string | null }): PublicLocation => ({
  label: location.label,
  googleMapsUrl: location.googleMapsUrl,
});

async function loadPublicOrganizerModules(
  config: SupabaseServiceConfig,
  editionId: string,
  raceId: string,
  tags: string[],
): Promise<{ modules: Record<OrganizerModuleKey, boolean>; aidStationsExplicitlyDisabled: boolean }> {
  const [settingRows, entitlementRows, capabilityGrantMap] = await Promise.all([
    fetchServiceRows(
      config,
      `organizer_racebook_module_settings?edition_id=eq.${encodeURIComponent(editionId)}&select=race_id,module_key,is_enabled`,
      publicModuleSettingSchema,
      tags,
    ),
    fetchServiceRows(
      config,
      `organizer_edition_entitlements?edition_id=eq.${encodeURIComponent(editionId)}&select=tier,status&limit=1`,
      publicEntitlementSchema,
      tags,
    ),
    fetchServiceRows(
      config,
      `organizer_edition_capability_grants?edition_id=eq.${encodeURIComponent(editionId)}&select=capability_key,status`,
      publicCapabilityGrantSchema,
      tags,
    ),
  ]);
  const settings = {
    edition: { ...defaultEditionModuleSettings },
    races: { [raceId]: { ...defaultRaceModuleSettings } },
  };

  for (const row of settingRows) {
    if (row.race_id) {
      if (row.race_id !== raceId || !(row.module_key in defaultRaceModuleSettings)) continue;
      settings.races[raceId][row.module_key as OrganizerRaceModuleKey] = row.is_enabled;
    } else if (row.module_key in defaultEditionModuleSettings) {
      settings.edition[row.module_key as OrganizerEditionModuleKey] = row.is_enabled;
    }
  }

  const entitlement = entitlementRows[0];
  const grantedFeatures = capabilityGrantMap
    .filter((grant) => grant.status === "active")
    .map((grant) => grant.capability_key);
  const modules = effectiveOrganizerModules(
    entitlement?.status === "active" ? entitlement.tier : "visibility",
    settings,
    raceId,
    grantedFeatures,
  );
  const aidStationsExplicitlyDisabled = settingRows.some(
    (row) => row.race_id === raceId && row.module_key === "aid_stations" && row.is_enabled === false,
  );
  return { modules, aidStationsExplicitlyDisabled };
}

/**
 * True when nobody ever managed the event in the organizer dashboard, so its stored schedule can only
 * be catalogue data. A revoked organizer counts: their unpublished draft may still be stored.
 */
async function hasNeverHadOrganizer(config: SupabaseServiceConfig, eventId: string | null, tags: string[]): Promise<boolean> {
  if (!eventId) return true;
  try {
    const rows = await fetchServiceRows(
      config,
      `race_event_organizers?event_id=eq.${encodeURIComponent(eventId)}&select=id&limit=1`,
      eventOrganizerSchema,
      tags,
    );
    return rows.length === 0;
  } catch (error) {
    // Supabase unreachable: let ISR keep the last good page. Any other failure hides the schedule.
    if (isPublicRacesUpstreamFailure(error)) throw error;
    console.error("Unable to check public race organizers", error);
    return false;
  }
}

export function buildPublicRaceRoutePreview(gpxContent: string, maxPoints = 600): PublicRaceRoutePreview {
  const parsed = parseGpx(gpxContent);
  const step = Math.max(1, Math.ceil(parsed.points.length / maxPoints));
  const selected = parsed.points.filter(
    (_point, index) => index === 0 || index === parsed.points.length - 1 || index % step === 0,
  );

  return {
    points: selected.map((point) => ({
      distanceKm: point.distKmCum,
      elevationM: point.ele ?? null,
      lat: point.lat,
      lon: point.lng,
    })),
    stats: {
      distanceKm: parsed.stats.distanceKm,
      gainM: parsed.stats.gainM,
      lossM: parsed.stats.lossM,
      minAltM: parsed.stats.minAltM,
      maxAltM: parsed.stats.maxAltM,
    },
  };
}

const emptyDetail = (race: PublicRace): PublicRaceDetail => ({
  ...race,
  racebookAvailableInApp: false,
  elevationLossM: null,
  minAltitudeM: null,
  maxAltitudeM: null,
  participationMode: null,
  startLatitude: null,
  startLongitude: null,
  eventEndDate: null,
  officialWebsiteUrl: null,
  instagramUrl: null,
  facebookUrl: null,
  routePreview: null,
  gpxDownloadUrl: null,
  racebookAvailable: false,
  aidStations: [],
  aidStationDetails: null,
  commonPractical: {
    schedule: { startTime: null, finishCutoffTime: null, finishCutoffDayOffset: null, cutoffNote: null, note: null },
    equipment: { items: [], note: null },
    bibPickup: { locations: [], schedule: null, requiredDocuments: null, thirdPartyPickupAllowed: null, thirdPartyPickupConditions: null, equipmentCheck: null, note: null },
    access: { startAddress: null, startLocation: { label: null, googleMapsUrl: null }, finishAddress: null, finishLocation: { label: null, googleMapsUrl: null }, officialParkings: null, shuttles: null, shuttleSchedule: null, roadRestrictions: null, mapUrl: null, note: null },
    runnerInfo: { startArea: null, briefing: null, rules: null, note: null },
    services: { supporters: null, accommodations: null, restaurants: null, recovery: null, partners: null, note: null },
  },
  practical: {
    schedule: { startTime: null, finishCutoffTime: null, finishCutoffDayOffset: null, cutoffNote: null, note: null },
    equipment: { items: [], note: null },
    bibPickup: {
      locations: [],
      schedule: null,
      requiredDocuments: null,
      thirdPartyPickupAllowed: null,
      thirdPartyPickupConditions: null,
      equipmentCheck: null,
      note: null,
    },
    access: {
      startAddress: null,
      startLocation: { label: null, googleMapsUrl: null },
      finishAddress: null,
      finishLocation: { label: null, googleMapsUrl: null },
      officialParkings: null,
      shuttles: null,
      shuttleSchedule: null,
      roadRestrictions: null,
      mapUrl: null,
      note: null,
    },
    runnerInfo: { startArea: null, briefing: null, rules: null, note: null },
    services: {
      supporters: null,
      accommodations: null,
      restaurants: null,
      recovery: null,
      partners: null,
      note: null,
    },
  },
});

const buildPublicPractical = (
  runner: ReturnType<typeof buildRunnerOrganizerDetails>,
  publicModules: Record<OrganizerModuleKey, boolean>,
): PublicRacePractical => {
  const enabled = runner.access.enabledSections;
  return {
    schedule: {
      startTime: publicModules.aid_stations ? runner.schedule.startTime : null,
      finishCutoffTime: publicModules.aid_stations ? runner.schedule.finishCutoffTime : null,
      finishCutoffDayOffset: publicModules.aid_stations ? runner.schedule.finishCutoffDayOffset : null,
      cutoffNote: publicModules.aid_stations ? runner.schedule.cutoffNote : null,
      note: publicModules.aid_stations ? runner.schedule.note : null,
    },
    equipment: {
      items: publicModules.equipment ? runner.equipmentStatus.items
        .filter((item) => item.active)
        .map((item) => ({ label: item.label, required: item.required, note: item.note })) : [],
      note: publicModules.equipment ? runner.equipment.note : null,
    },
    bibPickup: {
      locations: publicModules.bib_pickup ? getOrganizerBibPickupLocations(runner.bibPickup).map((location) => ({
        label: location.location,
        location: toPublicLocation(location.locationDetails),
        slots: location.slots,
      })) : [],
      schedule: publicModules.bib_pickup ? runner.bibPickup.schedule : null,
      requiredDocuments: publicModules.bib_pickup ? runner.bibPickup.requiredDocuments : null,
      thirdPartyPickupAllowed: publicModules.bib_pickup ? runner.bibPickup.thirdPartyPickupAllowed : null,
      thirdPartyPickupConditions: publicModules.bib_pickup ? runner.bibPickup.thirdPartyPickupConditions : null,
      equipmentCheck: publicModules.bib_pickup ? runner.bibPickup.equipmentCheck : null,
      note: publicModules.bib_pickup ? runner.bibPickup.note : null,
    },
    access: {
      startAddress: publicModules.access ? runner.access.startAddress : null,
      startLocation: publicModules.access ? toPublicLocation(runner.access.startLocation) : { label: null, googleMapsUrl: null },
      finishAddress: publicModules.access ? runner.access.finishAddress : null,
      finishLocation: publicModules.access ? toPublicLocation(runner.access.finishLocation) : { label: null, googleMapsUrl: null },
      officialParkings: publicModules.access && enabled.officialParkings
        ? runner.access.parkings.length > 0 ? `${runner.access.parkings.length} parking${runner.access.parkings.length > 1 ? "s" : ""} officiel${runner.access.parkings.length > 1 ? "s" : ""}` : runner.access.officialParkings
        : null,
      shuttles: publicModules.access && enabled.shuttles
        ? runner.access.shuttleLines.length > 0 ? `${runner.access.shuttleLines.length} ligne${runner.access.shuttleLines.length > 1 ? "s" : ""} de navette${runner.access.shuttleLines.some((line) => line.free === true) ? " · navettes gratuites" : ""}` : runner.access.shuttles
        : null,
      shuttleSchedule: publicModules.access && enabled.shuttles ? runner.access.shuttleSchedule : null,
      roadRestrictions: publicModules.access && enabled.roadRestrictions ? runner.access.roadRestrictions : null,
      mapUrl: publicModules.access && enabled.mapUrl ? runner.access.mapUrl : null,
      note: publicModules.access ? runner.access.note : null,
    },
    runnerInfo: publicModules.access && enabled.runnerInfo
      ? runner.runnerInfo
      : { startArea: null, briefing: null, rules: null, note: null },
    services: {
      supporters: publicModules.services ? runner.services.supporters : null,
      accommodations: publicModules.services ? runner.services.accommodations : null,
      restaurants: publicModules.services ? runner.services.restaurants : null,
      recovery: publicModules.services ? runner.services.recovery : null,
      partners: publicModules.services ? runner.services.partners : null,
      note: publicModules.services ? runner.services.note : null,
    },
  };
};

async function loadRoutePreview(config: SupabaseServiceConfig, storagePath: string | null | undefined) {
  if (!storagePath) return null;
  try {
    const response = await fetch(`${config.supabaseUrl}/storage/v1/object/race-gpx/${storagePath}`, {
      headers: serviceHeaders(config),
      // GPX paths are versioned on upload. Keep the raw multi-megabyte source
      // in the persistent data cache while the page data keeps its 15-minute ISR.
      next: { revalidate: 31_536_000 },
      // The GPX is optional on the page: give up rather than hold the render.
      signal: AbortSignal.timeout(PUBLIC_RACE_GPX_FETCH_TIMEOUT_MS),
    });
    if (!response.ok) return null;
    return buildPublicRaceRoutePreview(await response.text());
  } catch (error) {
    console.error("Unable to build public race GPX preview", error);
    return null;
  }
}

type Settled<T> = { ok: true; value: T } | { ok: false; error: unknown };

/** Starts a read alongside others and defers its failure until the result is actually needed. */
const settleRead = <T>(promise: Promise<T>): Promise<Settled<T>> =>
  promise.then((value) => ({ ok: true as const, value }), (error: unknown) => ({ ok: false as const, error }));

const unwrapRead = <T>(result: Settled<T>): T => {
  if (!result.ok) throw result.error;
  return result.value;
};

export async function getPublicRaceDetail(race: PublicRace): Promise<PublicRaceDetail | null> {
  const config = getSupabaseServiceConfig();
  if (!config) return emptyDetail(race);

  try {
    const tags = publicRaceCacheTags({ raceId: race.id, editionId: race.editionId, eventId: race.eventId });
    const rows = await fetchServiceRows(
      config,
      `races?id=eq.${encodeURIComponent(race.id)}&web_catalog_is_live=eq.true&is_public=eq.true&select=id,event_id,edition_id,elevation_loss_m,min_alt_m,max_alt_m,gpx_storage_path,participation_mode,start_lat,start_lng,organizer_details,racebook_is_live&limit=1`,
      detailRaceSchema,
      tags,
    );
    const sourceRace = rows[0];
    if (!sourceRace) return null;

    const racebookIsLive = sourceRace.racebook_is_live === true;
    // Everything the format id gives access to is read at once; only the aid stations wait for the modules.
    const [events, editions, moduleRead, neverHadOrganizerRead, routePreview] = await Promise.all([
      sourceRace.event_id
        ? fetchServiceRows(
            config,
            `race_events?id=eq.${encodeURIComponent(sourceRace.event_id)}&is_live=eq.true&select=id,is_live,organizer_details&limit=1`,
            detailEventSchema,
            tags,
          )
        : [],
      sourceRace.edition_id
        ? fetchServiceRows(
            config,
            `race_event_editions?id=eq.${encodeURIComponent(sourceRace.edition_id)}&select=id,event_id,end_date,is_visible&limit=1`,
            detailEditionSchema,
            tags,
          )
        : [],
      sourceRace.edition_id ? settleRead(loadPublicOrganizerModules(config, sourceRace.edition_id, sourceRace.id, tags)) : null,
      racebookIsLive ? null : settleRead(hasNeverHadOrganizer(config, sourceRace.event_id, tags)),
      loadRoutePreview(config, sourceRace.gpx_storage_path),
    ]);
    if (sourceRace.event_id && !events[0]) return null;
    if (sourceRace.edition_id && (!editions[0] || editions[0].event_id !== sourceRace.event_id)) return null;

    const moduleState = moduleRead
      ? unwrapRead(moduleRead)
      : {
          modules: Object.fromEntries(ORGANIZER_MODULES.map((module) => [module.key, racebookIsLive])) as Record<OrganizerModuleKey, boolean>,
          aidStationsExplicitlyDisabled: false,
        };
    const publicModules = Object.fromEntries(
      Object.entries(moduleState.modules).map(([key, enabled]) => [key, racebookIsLive && enabled]),
    ) as Record<OrganizerModuleKey, boolean>;
    const aidStationSummaryIsPublic = !moduleState.aidStationsExplicitlyDisabled;
    const aidStationDetailIsPublic = publicModules.aid_stations;
    const catalogueScheduleIsPublic =
      aidStationSummaryIsPublic && neverHadOrganizerRead !== null && unwrapRead(neverHadOrganizerRead);

    const eventDetails = parseOrganizerEventDetails(events[0]?.organizer_details);
    const raceDetails = parseOrganizerRaceDetails(sourceRace.organizer_details);
    const runner = buildRunnerOrganizerDetails(eventDetails, raceDetails);
    const eventRunner = buildRunnerOrganizerDetails(eventDetails, parseOrganizerRaceDetails(null));
    const stationResult = await (
      aidStationSummaryIsPublic ? (aidStationDetailIsPublic || catalogueScheduleIsPublic
        ? fetchServiceRows(
            config,
            `race_aid_stations?race_id=eq.${encodeURIComponent(race.id)}&select=id,name,km,water_available,solid_available,assistance_allowed,notes,order_index,organizer_details&order=order_index.asc,km.asc`,
            aidStationSchema,
            tags,
          ).then((rows) => ({ detailed: true as const, rows }))
        : fetchServiceRows(
            config,
            `race_aid_stations?race_id=eq.${encodeURIComponent(race.id)}&select=id,name,km,water_available,solid_available&order=order_index.asc,km.asc`,
            aidStationSummarySchema,
            tags,
          ).then((rows) => ({ detailed: false as const, rows })))
        .catch((error) => {
        console.error("Unable to load public race aid stations", error);
        return { detailed: false as const, rows: [] };
      }) : Promise.resolve({ detailed: false as const, rows: [] })
    );

    const aidStations = stationResult.rows.map((station) => ({
      id: station.id,
      name: station.name,
      distanceKm: station.km,
      waterAvailable: station.water_available ?? true,
      solidAvailable: station.solid_available ?? true,
    }));
    const catalogueStations = stationResult.detailed && catalogueScheduleIsPublic
      ? stationResult.rows.flatMap((station) => {
          const cutoff = readCatalogueStationCutoff(station.organizer_details, race.date);
          // Everything but the cutoff stays behind the Livret.
          return cutoff ? [{
            id: station.id,
            name: station.name,
            distanceKm: station.km,
            altitudeM: null,
            cumulativeElevationGainM: null,
            cumulativeElevationLossM: null,
            ...cutoff,
            waterAvailable: station.water_available ?? true,
            solidAvailable: station.solid_available ?? true,
            assistanceAllowed: false,
            dropBagAvailable: false,
            note: null,
          }] : [];
        })
      : [];
    const aidStationDetails = stationResult.detailed && aidStationDetailIsPublic
      ? stationResult.rows.map((station) => {
          const details = parseOrganizerAidStationDetails(station.organizer_details);
          return {
            id: station.id,
            name: station.name,
            distanceKm: station.km,
            altitudeM: details.altitudeM,
            cumulativeElevationGainM: details.cumulativeElevationGainM,
            cumulativeElevationLossM: details.cumulativeElevationLossM,
            cutoffTime: details.cutoffTime,
            cutoffDayOffset: details.cutoffDayOffset,
            waterAvailable: station.water_available ?? true,
            solidAvailable: station.solid_available ?? true,
            assistanceAllowed: station.assistance_allowed ?? true,
            dropBagAvailable: details.dropBagAvailable,
            note: details.organizerNote ?? station.notes ?? null,
          };
        })
      : catalogueStations.length ? catalogueStations : null;

    const practical = buildPublicPractical(runner, publicModules);
    const catalogueSchedule = catalogueScheduleIsPublic
      ? readCatalogueSchedule(sourceRace.organizer_details, raceDetails.schedule, race)
      : null;

    return {
      ...race,
      racebookAvailableInApp: racebookIsLive && (!sourceRace.edition_id || editions[0]?.is_visible === true),
      elevationLossM: sourceRace.elevation_loss_m ?? null,
      minAltitudeM: sourceRace.min_alt_m ?? routePreview?.stats.minAltM ?? null,
      maxAltitudeM: sourceRace.max_alt_m ?? routePreview?.stats.maxAltM ?? null,
      participationMode: sourceRace.participation_mode ?? null,
      startLatitude: sourceRace.start_lat ?? null,
      startLongitude: sourceRace.start_lng ?? null,
      eventEndDate: editions[0]?.end_date ?? (!sourceRace.edition_id ? eventDetails.dateRange.endDate : null),
      officialWebsiteUrl: eventDetails.officialWebsiteUrl,
      instagramUrl: eventDetails.instagramUrl,
      facebookUrl: eventDetails.facebookUrl,
      routePreview,
      gpxDownloadUrl:
        raceDetails.gpxDisplay.allowDownload && sourceRace.gpx_storage_path ? publicRaceGpxDownloadPath(race.id) : null,
      racebookAvailable: racebookIsLive,
      aidStations,
      aidStationDetails,
      commonPractical: buildPublicPractical(eventRunner, publicModules),
      practical: catalogueSchedule
        ? { ...practical, schedule: { ...practical.schedule, ...catalogueSchedule } }
        : practical,
    };
  } catch (error) {
    console.error("Unable to load public race detail", error);
    // Supabase unreachable: fail the render so ISR keeps the last good page
    // instead of caching a page stripped of its route, aid stations and times.
    if (isPublicRacesUpstreamFailure(error)) throw error;
    return emptyDetail(race);
  }
}
