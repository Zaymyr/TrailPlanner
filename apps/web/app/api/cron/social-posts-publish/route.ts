import { NextResponse } from "next/server";

import { withSecurityHeaders } from "../../../../lib/http";
import { runPublishingTick } from "../../../../lib/instagram/publisher";
import { createPublisherDeps } from "../../../../lib/instagram/runtime";
import { runCommentsTick } from "../../../../lib/social-comments";
import { runCoverUploadTick, runVideoUploadTick } from "../../../../lib/social-video-uploads";
import { getSupabaseServiceConfig } from "../../../../lib/supabase";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Every 5 minutes (pg_cron + pg_net, see 20261119130100_schedule_social_posts_cron.sql): the
 * videos and covers being uploaded are followed (social_video_uploads), then due scheduled posts start publishing
 * and in-flight posts advance one step of the state machine. Last, the comments are read and the
 * queued replies sent (social_comments).
 */
export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET?.trim();
  if (!cronSecret || request.headers.get("authorization") !== `Bearer ${cronSecret}`) {
    return withSecurityHeaders(NextResponse.json({ message: "Unauthorized." }, { status: 401 }));
  }
  const supabase = getSupabaseServiceConfig();
  if (!supabase) return withSecurityHeaders(NextResponse.json({ message: "Supabase service configuration is missing." }, { status: 500 }));

  try {
    // First, so a video that just arrived can go out in this tick; a storage problem here never stops the posts.
    const uploads = await runVideoUploadTick(supabase, request).catch((error: unknown) => {
      console.error("Social video uploads tick failed.", error instanceof Error ? error.message : error);
      return null;
    });
    const covers = await runCoverUploadTick(supabase, request).catch((error: unknown) => {
      console.error("Social video covers tick failed.", error instanceof Error ? error.message : error);
      return null;
    });
    const result = await runPublishingTick(createPublisherDeps(supabase, request));
    const comments = await runCommentsTick(supabase).catch((error: unknown) => {
      console.error("Social comments tick failed.", error instanceof Error ? error.message : error);
      return null;
    });
    return withSecurityHeaders(NextResponse.json({ ok: true, ...result, uploads, covers, comments }));
  } catch (error) {
    console.error("Social posts publishing tick failed.", error instanceof Error ? error.message : error);
    return withSecurityHeaders(NextResponse.json({ message: "Unable to advance social posts." }, { status: 500 }));
  }
}

export const POST = GET;
