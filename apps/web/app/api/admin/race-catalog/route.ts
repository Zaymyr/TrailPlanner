import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { withSecurityHeaders } from "../../../../lib/http";
import { pagedReadParams, readAllRowsById } from "../../../../lib/supabase-paged-read";
import {
  extractBearerToken,
  fetchSupabaseUser,
  getSupabaseAnonConfig,
  getSupabaseServiceConfig,
  isAdminUser,
} from "../../../../lib/supabase";

const raceEventSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  short_name: z.string().nullable().optional(),
  location: z.string().nullable().optional(),
  race_date: z.string().nullable().optional(),
  thumbnail_url: z.string().nullable().optional(),
  is_live: z.boolean().nullable().optional(),
});

const raceRowSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  event_id: z.string().uuid().nullable().optional(),
  location_text: z.string().nullable().optional(),
  location: z.string().nullable().optional(),
  distance_km: z.number(),
  elevation_gain_m: z.number().nullable(),
  elevation_loss_m: z.number().nullable().optional(),
  trace_provider: z.string().nullable().optional(),
  trace_id: z.number().nullable().optional(),
  external_site_url: z.string().nullable().optional(),
  thumbnail_url: z.string().nullable().optional(),
  gpx_storage_path: z.string().nullable().optional(),
  is_live: z.boolean(),
  slug: z.string(),
  created_at: z.string().optional(),
  race_events: raceEventSchema.nullable().optional(),
});

/** Supabase answered with an error status. */
class CatalogReadError extends Error {}

export async function GET(request: NextRequest) {
  const supabaseConfig = getSupabaseAnonConfig();
  const supabaseService = getSupabaseServiceConfig();

  if (!supabaseConfig || !supabaseService) {
    return withSecurityHeaders(
      NextResponse.json({ message: "Supabase configuration is missing." }, { status: 500 })
    );
  }

  const token = extractBearerToken(request.headers.get("authorization"));
  if (!token) {
    return withSecurityHeaders(NextResponse.json({ message: "Missing access token." }, { status: 401 }));
  }

  const supabaseUser = await fetchSupabaseUser(token, supabaseConfig);
  if (!supabaseUser?.id) {
    return withSecurityHeaders(NextResponse.json({ message: "Invalid session." }, { status: 401 }));
  }

  if (!isAdminUser(supabaseUser)) {
    return withSecurityHeaders(NextResponse.json({ message: "Not authorized." }, { status: 403 }));
  }

  try {
    const headers = {
      apikey: supabaseService.supabaseServiceRoleKey,
      Authorization: `Bearer ${supabaseService.supabaseServiceRoleKey}`,
    };
    // Read page by page: a single request is silently cut at 1,000 rows by PostgREST.
    const readAll = <T extends { id: string }>(path: string, schema: z.ZodType<T>) =>
      readAllRowsById(async (afterId) => {
        const response = await fetch(`${supabaseConfig.supabaseUrl}/rest/v1/${path}&${pagedReadParams(afterId)}`, {
          headers,
          cache: "no-store",
        });
        if (!response.ok) throw new CatalogReadError(await response.text());
        return z.array(schema).parse(await response.json());
      });
    const byName = (left: { name: string }, right: { name: string }) => left.name.localeCompare(right.name, "fr");

    const [rows, events] = await Promise.all([
      readAll(
        "races?select=id,name,event_id,location_text,location,distance_km,elevation_gain_m,elevation_loss_m,trace_provider,trace_id,external_site_url,thumbnail_url,gpx_storage_path,is_live,slug,created_at,race_events(id,name,short_name,location,race_date,thumbnail_url,is_live)",
        raceRowSchema,
      ),
      readAll("race_events?select=id,name,short_name,location,race_date,thumbnail_url,is_live", raceEventSchema),
    ]);
    rows.sort(byName);
    events.sort(byName);

    return withSecurityHeaders(NextResponse.json({ races: rows, events }));
  } catch (error) {
    if (error instanceof CatalogReadError) {
      console.error("Unable to load race catalog", error.message);
      return withSecurityHeaders(NextResponse.json({ message: "Unable to load race catalog." }, { status: 502 }));
    }
    console.error("Unexpected error while loading race catalog", error);
    return withSecurityHeaders(NextResponse.json({ message: "Unable to load race catalog." }, { status: 500 }));
  }
}
