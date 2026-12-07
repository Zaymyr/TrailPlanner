import { NextResponse } from "next/server";

import { withSecurityHeaders } from "../../../../lib/http";
import { runLundiAutomationTick } from "../../../../lib/lundi-reel/lundi-automation";
import { createLundiAutomationDeps } from "../../../../lib/lundi-reel/lundi-generation";
import { getSupabaseServiceConfig } from "../../../../lib/supabase";

export const dynamic = "force-dynamic";
// The content step runs a web research and one or two writing calls; the render step synthesises the voice.
export const maxDuration = 300;

/**
 * Hourly at :32 (pg_cron + pg_net, see the `schedule_lundi_reel_automation_cron` migration): the
 * Monday slots are recomputed, renders in flight are followed and, when generation and the series
 * are on, one step of the due slot runs. Rules: docs/05-integrations/lundi-reel.md (« Planning »).
 */
export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET?.trim();
  if (!cronSecret || request.headers.get("authorization") !== `Bearer ${cronSecret}`) {
    return withSecurityHeaders(NextResponse.json({ message: "Unauthorized." }, { status: 401 }));
  }
  const supabase = getSupabaseServiceConfig();
  if (!supabase) return withSecurityHeaders(NextResponse.json({ message: "Supabase service configuration is missing." }, { status: 500 }));

  try {
    const result = await runLundiAutomationTick(createLundiAutomationDeps(supabase, request));
    return withSecurityHeaders(NextResponse.json({ ok: true, ...result }));
  } catch (error) {
    console.error("Lundi reel automation tick failed.", error instanceof Error ? error.message : error);
    return withSecurityHeaders(NextResponse.json({ message: "Unable to run the lundi reel automation." }, { status: 500 }));
  }
}

export const POST = GET;
