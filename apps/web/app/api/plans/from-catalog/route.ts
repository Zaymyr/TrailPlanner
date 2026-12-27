import { createHash, randomUUID } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { getUserEntitlements } from "../../../../lib/entitlements";
import { getRunnerMonetizationEnabled } from "../../../../lib/runner-access";
import { parseGpx } from "../../../../lib/gpx/parseGpx";
import { buildCatalogCourseWithoutGpx, mapWaypointsToAidStations } from "../../../../lib/race-gpx-course";
import { checkRateLimitAsync, withSecurityHeaders } from "../../../../lib/http";
import { loadOrganizerAidStationProductsForStations } from "../../../../lib/organizer-aid-station-products";
import { parseOrganizerAidStationDetails } from "../../../../lib/organizer-dashboard-details";
import {
  extractBearerToken,
  fetchSupabaseUser,
  getSupabaseAnonConfig,
  getSupabaseServiceConfig,
  isAnonymousUser,
} from "../../../../lib/supabase";

const bodySchema = z.object({
  catalogRaceId: z.string().uuid(),
});

const catalogRaceSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  distance_km: z.number(),
  elevation_gain_m: z.number().nullable(),
  elevation_loss_m: z.number().nullable().optional(),
  gpx_storage_path: z.string().nullable().optional(),
  gpx_sha256: z.string().nullable().optional(),
  updated_at: z.string(),
  race_aid_stations: z
    .array(
      z.object({
        id: z.string().uuid().optional(),
        name: z.string(),
        km: z.number(),
        water_available: z.boolean().nullable().optional(),
        solid_available: z.boolean().nullable().optional(),
        assistance_allowed: z.boolean().nullable().optional(),
        organizer_details: z.unknown().nullable().optional(),
        order_index: z.number().nullable().optional(),
      })
    )
    .optional()
    .default([]),
});

const plannerValuesSchema = z
  .object({
    segments: z.record(z.array(z.unknown())).optional(),
  })
  .passthrough();

const planRowSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  created_at: z.string(),
  updated_at: z.string(),
  planner_values: plannerValuesSchema,
  elevation_profile: z.array(z.unknown()).optional().default([]),
});

const buildAuthHeaders = (supabaseKey: string, accessToken: string, contentType = "application/json") => ({
  apikey: supabaseKey,
  Authorization: `Bearer ${accessToken}`,
  ...(contentType ? { "Content-Type": contentType } : {}),
});

const loadExistingRacePlan = async (
  supabaseUrl: string,
  supabaseKey: string,
  accessToken: string,
  raceId: string
) => {
  const response = await fetch(
    `${supabaseUrl}/rest/v1/race_plans?race_id=eq.${raceId}&select=id,name,created_at,updated_at,planner_values,elevation_profile&limit=1`,
    {
      headers: buildAuthHeaders(supabaseKey, accessToken, undefined),
      cache: "no-store",
    }
  );
  if (!response.ok) return null;
  const rows = (await response.json().catch(() => [])) as Array<Record<string, unknown>>;
  const parsed = planRowSchema.safeParse(rows[0]);
  return parsed.success ? parsed.data : null;
};

type SupabaseServiceConfig = NonNullable<ReturnType<typeof getSupabaseServiceConfig>>;

/** What a new plan stores of the race course, with or without a GPX. */
type PlanCourse = {
  elevationProfile: Array<{ distanceKm: number; elevationM: number }>;
  waypointAidStations: ReturnType<typeof mapWaypointsToAidStations>;
  /** Copy of the catalog GPX owned by the plan, `null` for a race without GPX. */
  planGpxPath: string | null;
  /** Stored in `race_plans.plan_course_stats`. */
  stats: { distanceKm: number; elevationGainM: number } & Record<string, unknown>;
};
type PlanCourseError = { error: string; status: number };

const buildServiceHeaders = (config: SupabaseServiceConfig) => ({
  apikey: config.supabaseServiceRoleKey,
  Authorization: `Bearer ${config.supabaseServiceRoleKey}`,
});

/** Reads the catalog GPX and copies it for the plan. */
const importCatalogGpx = async (
  supabaseService: SupabaseServiceConfig,
  { gpxStoragePath, gpxSha256, planGpxPath }: { gpxStoragePath: string; gpxSha256: string | null; planGpxPath: string }
): Promise<PlanCourse | PlanCourseError> => {
  const gpxResponse = await fetch(`${supabaseService.supabaseUrl}/storage/v1/object/race-gpx/${gpxStoragePath}`, {
    headers: buildServiceHeaders(supabaseService),
    cache: "no-store",
  });

  if (!gpxResponse.ok) {
    console.error("Unable to download catalog GPX", await gpxResponse.text());
    return { error: "Unable to read race GPX.", status: 502 };
  }

  const gpxContent = await gpxResponse.text();
  let parsedGpx;

  try {
    parsedGpx = parseGpx(gpxContent);
  } catch (error) {
    console.error("Unable to parse catalog GPX", error);
    return { error: "Invalid GPX file.", status: 422 };
  }

  const copyResponse = await fetch(`${supabaseService.supabaseUrl}/storage/v1/object/copy`, {
    method: "POST",
    headers: { ...buildServiceHeaders(supabaseService), "Content-Type": "application/json" },
    body: JSON.stringify({
      bucketId: "race-gpx",
      sourceKey: gpxStoragePath,
      destinationBucket: "plan-gpx",
      destinationKey: planGpxPath,
    }),
  });

  if (!copyResponse.ok) {
    console.error("Unable to copy catalog GPX", await copyResponse.text());
    const uploadResponse = await fetch(`${supabaseService.supabaseUrl}/storage/v1/object/plan-gpx/${planGpxPath}`, {
      method: "POST",
      headers: {
        ...buildServiceHeaders(supabaseService),
        "Content-Type": "application/gpx+xml",
        "x-upsert": "true",
      },
      body: gpxContent,
    });

    if (!uploadResponse.ok) {
      console.error("Unable to upload catalog GPX", await uploadResponse.text());
      return { error: "Unable to copy race GPX.", status: 502 };
    }
  }

  return {
    elevationProfile: parsedGpx.points.map((point) => ({
      distanceKm: Number(point.distKmCum.toFixed(2)),
      elevationM: Number((point.ele ?? 0).toFixed(1)),
    })),
    waypointAidStations:
      parsedGpx.pointSource !== "waypoint" ? mapWaypointsToAidStations(parsedGpx.points, parsedGpx.waypoints) : [],
    planGpxPath,
    stats: {
      distanceKm: parsedGpx.stats.distanceKm,
      elevationGainM: parsedGpx.stats.gainM,
      elevationLossM: parsedGpx.stats.lossM,
      minAltM: parsedGpx.stats.minAltM,
      maxAltM: parsedGpx.stats.maxAltM,
      startLat: parsedGpx.stats.startLat,
      startLng: parsedGpx.stats.startLng,
      gpxHash: gpxSha256 ?? createHash("sha256").update(gpxContent).digest("hex"),
    },
  };
};

/** Race without GPX: distance and D+ of the catalog, empty profile (the planner spreads the climb evenly). */
const buildPlanCourseWithoutGpx = (race: z.infer<typeof catalogRaceSchema>): PlanCourse | PlanCourseError => {
  const course = buildCatalogCourseWithoutGpx(race);
  if (!course) return { error: "This race has no GPX and no known distance or elevation gain.", status: 409 };
  return {
    elevationProfile: [],
    waypointAidStations: [],
    planGpxPath: null,
    stats: { distanceKm: course.distanceKm, elevationGainM: course.elevationGainM },
  };
};

const deletePlanGpx = async (supabaseService: SupabaseServiceConfig, planGpxPath: string | null) => {
  if (!planGpxPath) return;
  await fetch(`${supabaseService.supabaseUrl}/storage/v1/object/plan-gpx/${planGpxPath}`, {
    method: "DELETE",
    headers: buildServiceHeaders(supabaseService),
  });
};

export async function POST(request: NextRequest) {
  const supabaseAnon = getSupabaseAnonConfig();
  const supabaseService = getSupabaseServiceConfig();

  if (!supabaseAnon || !supabaseService) {
    return withSecurityHeaders(
      NextResponse.json({ message: "Supabase configuration is missing." }, { status: 500 })
    );
  }

  const parsedBody = bodySchema.safeParse(await request.json().catch(() => null));

  if (!parsedBody.success) {
    return withSecurityHeaders(NextResponse.json({ message: "Invalid request." }, { status: 400 }));
  }

  const token = extractBearerToken(request.headers.get("authorization"));
  if (!token) {
    return withSecurityHeaders(NextResponse.json({ message: "Missing access token." }, { status: 401 }));
  }

  const supabaseUser = await fetchSupabaseUser(token, supabaseAnon);
  if (!supabaseUser?.id) {
    return withSecurityHeaders(NextResponse.json({ message: "Invalid session." }, { status: 401 }));
  }
  if (isAnonymousUser(supabaseUser)) {
    return withSecurityHeaders(NextResponse.json({ message: "Create an account before creating a plan." }, { status: 403 }));
  }

  const rateLimit = await checkRateLimitAsync(`plans-from-catalog:${supabaseUser.id}`, 10, 60_000);
  if (!rateLimit.allowed) {
    return withSecurityHeaders(
      NextResponse.json(
        { message: "Too many requests." },
        {
          status: 429,
          headers: { "Retry-After": Math.ceil((rateLimit.retryAfter ?? 0) / 1000).toString() },
        }
      )
    );
  }

  const existingRacePlan = await loadExistingRacePlan(
    supabaseAnon.supabaseUrl,
    supabaseAnon.supabaseAnonKey,
    token,
    parsedBody.data.catalogRaceId
  );
  if (existingRacePlan) {
    return withSecurityHeaders(NextResponse.json({ plan: existingRacePlan }));
  }

  const entitlements = await getUserEntitlements(supabaseUser.id);

  if (!(await getRunnerMonetizationEnabled()) && !entitlements.isPremium && Number.isFinite(entitlements.planLimit)) {
    const existingPlansResponse = await fetch(
      `${supabaseAnon.supabaseUrl}/rest/v1/race_plans?select=id&limit=${entitlements.planLimit}`,
      {
        headers: buildAuthHeaders(supabaseAnon.supabaseAnonKey, token, undefined),
        cache: "no-store",
      }
    );

    if (!existingPlansResponse.ok) {
      console.error("Unable to evaluate plan count", await existingPlansResponse.text());
      return withSecurityHeaders(
        NextResponse.json({ message: "Unable to create plan." }, { status: 500 })
      );
    }

    const existingPlans = (await existingPlansResponse.json().catch(() => [])) as Array<{ id?: string }>;

    if (existingPlans.length >= entitlements.planLimit) {
      return withSecurityHeaders(
        NextResponse.json({ message: "A premium plan is required to save additional plans." }, { status: 402 })
      );
    }
  }

  const catalogRaceResponse = await fetch(
    `${supabaseAnon.supabaseUrl}/rest/v1/races?id=eq.${parsedBody.data.catalogRaceId}&is_live=eq.true&select=id,name,distance_km,elevation_gain_m,elevation_loss_m,gpx_storage_path,gpx_sha256,updated_at,race_aid_stations(id,name,km,water_available,solid_available,assistance_allowed,organizer_details,order_index)&limit=1`,
    {
      headers: buildAuthHeaders(supabaseAnon.supabaseAnonKey, token, undefined),
      cache: "no-store",
    }
  );

  if (!catalogRaceResponse.ok) {
    console.error("Unable to load catalog race", await catalogRaceResponse.text());
    return withSecurityHeaders(NextResponse.json({ message: "Unable to load race." }, { status: 502 }));
  }

  const catalogRace = z.array(catalogRaceSchema).parse(await catalogRaceResponse.json())?.[0];

  if (!catalogRace) {
    return withSecurityHeaders(NextResponse.json({ message: "Race not found." }, { status: 404 }));
  }

  const planId = randomUUID();
  const planCourse = catalogRace.gpx_storage_path
    ? await importCatalogGpx(supabaseService, {
        gpxStoragePath: catalogRace.gpx_storage_path,
        gpxSha256: catalogRace.gpx_sha256 ?? null,
        planGpxPath: `${supabaseUser.id}/${planId}.gpx`,
      })
    : buildPlanCourseWithoutGpx(catalogRace);

  if ("error" in planCourse) {
    return withSecurityHeaders(NextResponse.json({ message: planCourse.error }, { status: planCourse.status }));
  }

  const plannerAidStations =
    catalogRace.race_aid_stations.length > 0
      ? [...catalogRace.race_aid_stations]
          .sort((left, right) => (left.order_index ?? 0) - (right.order_index ?? 0))
          .map((station) => ({
            name: station.name,
            distanceKm: station.km,
            ...(station.id ? { sourceAidStationId: station.id } : {}),
            waterRefill: station.water_available !== false,
            solidRefill: station.solid_available !== false,
            assistanceAllowed: station.assistance_allowed !== false,
            ...(parseOrganizerAidStationDetails(station.organizer_details).maxStopMinutes ? { maxStopMinutes: parseOrganizerAidStationDetails(station.organizer_details).maxStopMinutes ?? undefined } : {}),
          }))
      : planCourse.waypointAidStations;

  let organizerAidStationProducts: Record<string, unknown[]> = {};
  const catalogStationsWithIds = catalogRace.race_aid_stations
    .filter((station): station is (typeof catalogRace.race_aid_stations)[number] & { id: string } =>
      typeof station.id === "string"
    )
    .map((station) => ({
      id: station.id,
      race_id: catalogRace.id,
      name: station.name,
      km: station.km,
    }));

  if (catalogStationsWithIds.length > 0) {
    try {
      const productsByRaceId = await loadOrganizerAidStationProductsForStations(
        supabaseService,
        catalogStationsWithIds
      );
      organizerAidStationProducts = productsByRaceId[catalogRace.id] ?? {};
    } catch (error) {
      console.warn("Unable to load organizer aid station products", error);
    }
  }

  const profileResponse = await fetch(`${supabaseAnon.supabaseUrl}/rest/v1/user_profiles?user_id=eq.${supabaseUser.id}&select=water_bag_liters,comfortable_flat_pace_min_per_km,default_carbs_g_per_hour,default_water_ml_per_hour,default_sodium_mg_per_hour&limit=1`, {
    headers: buildAuthHeaders(supabaseAnon.supabaseAnonKey, token, undefined), cache: "no-store",
  });
  const profile = profileResponse.ok ? (await profileResponse.json())?.[0] : null;
  const pace = typeof profile?.comfortable_flat_pace_min_per_km === "number" && profile.comfortable_flat_pace_min_per_km > 0 ? profile.comfortable_flat_pace_min_per_km : 7.5;
  const paceSeconds = Math.round(pace * 60);
  const plannerValues = {
    paceType: "pace", paceMinutes: Math.floor(paceSeconds / 60), paceSeconds: paceSeconds % 60, speedKph: 60 / pace,
    waterBagLiters: profile?.water_bag_liters ?? 1.5, targetIntakePerHour: profile?.default_carbs_g_per_hour ?? 60,
    waterIntakePerHour: profile?.default_water_ml_per_hour ?? 500, sodiumIntakePerHour: profile?.default_sodium_mg_per_hour ?? 400,
    raceDistanceKm: planCourse.stats.distanceKm || Number(catalogRace.distance_km),
    elevationGain: planCourse.stats.elevationGainM || Number(catalogRace.elevation_gain_m ?? 0),
    aidStations: plannerAidStations,
    organizerAidStationProducts,
  };

  const planResponse = await fetch(`${supabaseAnon.supabaseUrl}/rest/v1/race_plans`, {
    method: "POST",
    headers: {
      ...buildAuthHeaders(supabaseAnon.supabaseAnonKey, token),
      Prefer: "return=representation",
    },
    body: JSON.stringify({
      id: planId,
      name: catalogRace.name,
      planner_values: plannerValues,
      elevation_profile: planCourse.elevationProfile,
      race_id: catalogRace.id,
      catalog_race_updated_at_at_import: catalogRace.updated_at,
      plan_gpx_path: planCourse.planGpxPath,
      plan_course_stats: planCourse.stats,
    }),
    cache: "no-store",
  });

  if (!planResponse.ok) {
    const errorBody = await planResponse.json().catch(() => null) as { code?: string } | null;
    await deletePlanGpx(supabaseService, planCourse.planGpxPath);
    if (planResponse.status === 409 || errorBody?.code === "23505") {
      const concurrentPlan = await loadExistingRacePlan(
        supabaseAnon.supabaseUrl,
        supabaseAnon.supabaseAnonKey,
        token,
        parsedBody.data.catalogRaceId
      );
      if (concurrentPlan) {
        return withSecurityHeaders(NextResponse.json({ plan: concurrentPlan }));
      }
    }
    console.error("Unable to create catalog plan", errorBody);
    return withSecurityHeaders(NextResponse.json({ message: "Unable to create plan." }, { status: 502 }));
  }

  const planRow = planRowSchema.parse((await planResponse.json())?.[0]);

  if (plannerAidStations.length > 0) {
    const insertResponse = await fetch(`${supabaseAnon.supabaseUrl}/rest/v1/plan_aid_stations`, {
      method: "POST",
      headers: {
        ...buildAuthHeaders(supabaseAnon.supabaseAnonKey, token),
        Prefer: "return=minimal",
      },
      body: JSON.stringify(
        plannerAidStations.map((station, index) => ({
          plan_id: planId,
          name: station.name,
          km: station.distanceKm,
          water_available: station.waterRefill ?? true,
          notes: null,
          order_index: index,
        }))
      ),
      cache: "no-store",
    });

    if (!insertResponse.ok) {
      console.error("Unable to create plan aid stations", await insertResponse.text());
      await fetch(`${supabaseAnon.supabaseUrl}/rest/v1/race_plans?id=eq.${planId}`, {
        method: "DELETE",
        headers: buildAuthHeaders(supabaseAnon.supabaseAnonKey, token),
        cache: "no-store",
      });
      await deletePlanGpx(supabaseService, planCourse.planGpxPath);

      return withSecurityHeaders(NextResponse.json({ message: "Unable to create plan." }, { status: 502 }));
    }
  }

  // `created` tells the planner this is a new row (an existing plan for the race is returned without it above):
  // only a new plan opens result first with products pre-filled.
  return withSecurityHeaders(NextResponse.json({ plan: planRow, created: true }));
}
