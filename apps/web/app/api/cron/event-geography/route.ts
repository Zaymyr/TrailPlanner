import { NextResponse } from "next/server";

import { fillMissingEventGeography } from "../../../../lib/event-geography";
import { withSecurityHeaders } from "../../../../lib/http";
import { getSupabaseServiceConfig } from "../../../../lib/supabase";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * Daily (pg_cron + pg_net, see 20261227210000_schedule_event_geography.sql): fills the coordinates
 * and INSEE codes of French events that have none. Rules: docs/05-integrations/geocoding.md.
 */
export async function POST(request: Request) {
  const cronSecret = process.env.CRON_SECRET?.trim();
  if (!cronSecret || request.headers.get("authorization") !== `Bearer ${cronSecret}`) {
    return withSecurityHeaders(NextResponse.json({ message: "Unauthorized." }, { status: 401 }));
  }
  const supabase = getSupabaseServiceConfig();
  if (!supabase) {
    return withSecurityHeaders(NextResponse.json({ message: "Supabase service configuration is missing." }, { status: 500 }));
  }

  try {
    const result = await fillMissingEventGeography(supabase);
    if (result.unresolved.length) console.info("Events without exact geography", result.unresolved);
    // Labels the register cannot match are normal; a failed read or write is not.
    const ok = !result.unresolved.some(({ reason }) => reason === "department_unavailable" || reason === "update_failed");
    return withSecurityHeaders(NextResponse.json({ ok, ...result }, { status: ok ? 200 : 502 }));
  } catch (error) {
    console.error("Event geography job failed.", error instanceof Error ? error.message : error);
    return withSecurityHeaders(NextResponse.json({ message: "Unable to fill event geography." }, { status: 500 }));
  }
}

export const GET = POST;
