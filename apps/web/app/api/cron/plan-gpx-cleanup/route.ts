import { NextResponse } from "next/server";

import { withSecurityHeaders } from "../../../../lib/http";
import { cleanOrphanPlanGpx } from "../../../../lib/plan-gpx-cleanup";
import { getSupabaseServiceConfig } from "../../../../lib/supabase";

export const dynamic = "force-dynamic";

/** Daily (pg_cron + pg_net, see 20261229130000_clean_orphan_plan_gpx.sql): removes the GPX of deleted plans. */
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
    return withSecurityHeaders(NextResponse.json({ ok: true, ...(await cleanOrphanPlanGpx(supabase)) }));
  } catch (error) {
    console.error("Plan GPX cleanup failed.", error instanceof Error ? error.message : error);
    return withSecurityHeaders(NextResponse.json({ message: "Unable to clean plan GPX files." }, { status: 502 }));
  }
}

export const GET = POST;
