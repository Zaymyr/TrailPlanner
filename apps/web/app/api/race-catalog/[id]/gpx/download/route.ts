import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { checkRateLimit, withSecurityHeaders } from "../../../../../../lib/http";
import { isRaceGpxDownloadAllowed, raceGpxDownloadFileName } from "../../../../../../lib/race-gpx-download";
import { getSupabaseServiceConfig } from "../../../../../../lib/supabase";

/**
 * Public GPX download of a catalog race, offered by the download icon of the course page and Livret.
 * Served only for a publicly visible race whose organizer allowed it (`organizer_details.gpxDisplay.allowDownload`,
 * off by default); otherwise 404, so a forbidden download is indistinguishable from a missing one.
 */
const paramsSchema = z.object({ id: z.string().uuid() });

const raceSchema = z.object({
  id: z.string().uuid(),
  slug: z.string().nullable().optional(),
  gpx_storage_path: z.string().nullable().optional(),
  organizer_details: z.unknown().nullable().optional(),
});

const notFound = () =>
  withSecurityHeaders(NextResponse.json({ message: "GPX download not available." }, { status: 404 }));

export async function GET(request: NextRequest, context: { params: { id?: string } }) {
  const config = getSupabaseServiceConfig();
  if (!config) {
    return withSecurityHeaders(NextResponse.json({ message: "Supabase configuration is missing." }, { status: 500 }));
  }

  const parsedParams = paramsSchema.safeParse(context.params);
  if (!parsedParams.success) return notFound();

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const rateLimit = checkRateLimit(`race-gpx-download:${ip}`, 30, 60_000);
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
    `${config.supabaseUrl}/rest/v1/races?id=eq.${parsedParams.data.id}&web_catalog_is_live=eq.true&is_public=eq.true&select=id,slug,gpx_storage_path,organizer_details&limit=1`,
    { headers, cache: "no-store" },
  );
  if (!raceResponse.ok) {
    return withSecurityHeaders(NextResponse.json({ message: "Unable to load race." }, { status: 502 }));
  }

  const race = z.array(raceSchema).parse(await raceResponse.json())[0];
  if (!race?.gpx_storage_path || !isRaceGpxDownloadAllowed(race.organizer_details)) return notFound();

  const gpxResponse = await fetch(`${config.supabaseUrl}/storage/v1/object/race-gpx/${race.gpx_storage_path}`, {
    headers,
    cache: "no-store",
  });
  if (!gpxResponse.ok) {
    return withSecurityHeaders(NextResponse.json({ message: "Unable to read race GPX." }, { status: 502 }));
  }

  return withSecurityHeaders(
    new NextResponse(await gpxResponse.text(), {
      status: 200,
      headers: {
        "Content-Type": "application/gpx+xml",
        "Content-Disposition": `attachment; filename="${raceGpxDownloadFileName(race.slug)}"`,
        "Cache-Control": "no-store",
      },
    }),
  );
}
