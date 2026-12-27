import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { checkRateLimit, withSecurityHeaders } from "../../../../../lib/http";
import { buildCatalogCourseFromGpx, buildCatalogCourseWithoutGpx } from "../../../../../lib/race-gpx-course";
import { getSupabaseServiceConfig } from "../../../../../lib/supabase";

/**
 * Course of a live catalog race for the visitor planner: distance, D+, elevation profile and waypoint aid
 * stations, computed server-side from the private GPX. No coordinates are returned, so the source file is
 * not exposed when the organizer did not allow its download. A race without GPX answers its published distance and
 * D+ with an empty profile.
 */
const paramsSchema = z.object({ id: z.string().uuid() });

const raceSchema = z.object({
  id: z.string().uuid(),
  gpx_storage_path: z.string().nullable().optional(),
  distance_km: z.number().nullable().optional().default(null),
  elevation_gain_m: z.number().nullable().optional().default(null),
});

const jsonError = (message: string, status: number) =>
  withSecurityHeaders(NextResponse.json({ message }, { status }));

export async function GET(request: NextRequest, context: { params: { id?: string } }) {
  const config = getSupabaseServiceConfig();
  if (!config) return jsonError("Supabase configuration is missing.", 500);

  const parsedParams = paramsSchema.safeParse(context.params);
  if (!parsedParams.success) return jsonError("Invalid race id.", 400);

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const rateLimit = checkRateLimit(`race-catalog-course:${ip}`, 60, 60_000);
  if (!rateLimit.allowed) {
    return withSecurityHeaders(
      NextResponse.json(
        { message: "Too many requests." },
        { status: 429, headers: { "Retry-After": Math.ceil((rateLimit.retryAfter ?? 0) / 1000).toString() } },
      ),
    );
  }

  const headers = { apikey: config.supabaseServiceRoleKey, Authorization: `Bearer ${config.supabaseServiceRoleKey}` };
  const raceResponse = await fetch(
    `${config.supabaseUrl}/rest/v1/races?id=eq.${parsedParams.data.id}&is_live=eq.true&select=id,gpx_storage_path,distance_km,elevation_gain_m&limit=1`,
    { headers, cache: "no-store" },
  );
  if (!raceResponse.ok) return jsonError("Unable to load race.", 502);

  const race = z.array(raceSchema).parse(await raceResponse.json())[0];
  if (!race) return jsonError("Race not found.", 404);
  if (!race.gpx_storage_path) {
    const course = buildCatalogCourseWithoutGpx(race);
    return course
      ? withSecurityHeaders(NextResponse.json({ course }))
      : jsonError("This race has no GPX and no known distance or elevation gain.", 409);
  }

  const gpxResponse = await fetch(`${config.supabaseUrl}/storage/v1/object/race-gpx/${race.gpx_storage_path}`, {
    headers,
    cache: "no-store",
  });
  if (!gpxResponse.ok) return jsonError("Unable to read race GPX.", 502);

  try {
    return withSecurityHeaders(NextResponse.json({ course: buildCatalogCourseFromGpx(await gpxResponse.text()) }));
  } catch (error) {
    console.error("Unable to parse catalog GPX", error);
    return jsonError("Invalid GPX file.", 422);
  }
}
