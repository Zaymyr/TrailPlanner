import { buildFullCaption, type SocialPostRow } from "../social-posts";
import { InstagramGraphError, isDryRunId } from "../instagram/graph";
import { CONTAINER_LIFETIME_MS, POLL_INTERVAL_MS, PUBLISHING_DEADLINE_MS } from "../instagram/publishing-limits";
import type { PublisherDeps, StepOutcome, StepResult } from "../instagram/publisher";
import { reelPermalink, type FacebookPage } from "./graph";

/**
 * Facebook steps of the publishing state machine (one step per call, under the post lease):
 *
 *   no video id     -> start: store the video id at once (`ig_container_id`), then ask Meta to
 *                      download the MP4 from a signed URL
 *   video id        -> poll; upload complete -> finish (publishes), then `ig_media_id` = video id
 *   ig_media_id     -> poll until the publishing phase is complete, then set the cover (best
 *                      effort: a refusal is noted on the published post) and mark published
 *
 * A finish always targets the stored video id, so a lost answer can be asked again: the same
 * video can never become two reels. Errors are handled by the caller, as for Instagram.
 */

/** An upload Meta never completes is dropped after this long; nothing was published yet. */
export const UPLOAD_TIMEOUT_MS = 60 * 60_000;
/** Past this delay after the finish, the admin is asked to look at the page. */
export const PROCESSING_TIMEOUT_MS = 3 * 60 * 60_000;

export type FacebookStepContext = {
  now: Date;
  save: (patch: Record<string, unknown>, outcome: StepOutcome) => Promise<StepResult>;
  fail: (error: string, extra?: Record<string, unknown>) => Promise<StepResult>;
  /** Null when the video can still be published, else the reason shown to the admin. */
  checkVideo: () => Promise<string | null>;
};

const DROPPED_VIDEO = { ig_container_id: null, ig_container_created_at: null };
const DRY_RUN_PAGE: FacebookPage = { pageId: "dry-run", accessToken: "dry-run" };

export const advanceFacebookPost = async (post: SocialPostRow, deps: PublisherDeps, { now, save, fail, checkVideo }: FacebookStepContext): Promise<StepResult> => {
  const graph = deps.facebookFor(post.dry_run);
  let page = DRY_RUN_PAGE;
  if (!post.dry_run) {
    if (isDryRunId(post.ig_container_id) || isDryRunId(post.ig_media_id)) {
      return fail("Publication commencée en simulation : relance-la pour publier pour de vrai.", { ...DROPPED_VIDEO, publish_requested_at: null, ig_media_id: null });
    }
    const resolved = await deps.getFacebookPage();
    if ("error" in resolved) return fail(resolved.error);
    page = resolved;
  }

  // A simulated post never waits on Meta.
  const nextPoll = post.dry_run ? null : new Date(now.getTime() + POLL_INTERVAL_MS).toISOString();
  const wait = (patch: Record<string, unknown>) => save({ locked_until: nextPoll, error: null, ...patch }, "waiting");
  /** The reel is already online: a cover problem becomes a note, never a failure or a new try. */
  const setCover = async (videoId: string): Promise<string | null> => {
    if (post.dry_run || !post.video_upload_id) return null;
    try {
      const coverPath = (await deps.getVideoUpload(post.video_upload_id))?.coverPath;
      if (coverPath) await graph.setThumbnail(page, videoId, await deps.readImage(coverPath));
      return null;
    } catch (error) {
      return `Publiée sur Facebook, mais sans la miniature : ${error instanceof Error ? error.message.slice(0, 300) : "erreur inconnue"}`;
    }
  };
  const finalize = async (videoId: string) => {
    const permalink = post.dry_run ? null : await graph.getPermalink(page, videoId).catch(() => null) ?? reelPermalink(videoId);
    return save({ status: "published", ig_media_id: videoId, ig_permalink: permalink, published_at: now.toISOString(), error: await setCover(videoId), locked_until: null }, "published");
  };

  // 1. No video yet: reserve it, store its id, then hand Meta the signed URL.
  if (!post.ig_container_id) {
    if (now.getTime() - Date.parse(post.scheduled_at ?? post.created_at) > PUBLISHING_DEADLINE_MS) return fail("La publication n’a pas abouti en 24 h.");
    const problem = await checkVideo();
    if (problem) return fail(problem);
    const { videoId, uploadUrl } = await graph.startReel(page);
    const stored = await deps.posts.update(post.id, { ig_container_id: videoId, ig_container_created_at: now.toISOString() }, "status=eq.publishing");
    if (!stored) return { outcome: "skipped", post };
    Object.assign(post, stored);
    await graph.uploadHostedReel(page, videoId, post.dry_run ? "dry-run://video" : await deps.signVideoUrl(post.video_url as string), uploadUrl);
    return save({ error: null, attempt_count: 0, locked_until: nextPoll }, "container_created");
  }

  const videoId = post.ig_container_id;
  const status = await graph.getReelStatus(page, videoId);
  const hasError = status.uploading === "error" || status.processing === "error" || status.publishing === "error";
  const reason = status.error ? ` : ${status.error}` : ".";

  // 2. The publication was requested: only Meta's status decides what happened.
  if (post.publish_requested_at) {
    if (status.publishing === "complete") return finalize(videoId);
    if (hasError) return fail(`Facebook n’a pas pu publier la vidéo${reason} Vérifie sur la page avant de relancer.`, { ig_media_id: null });
    if (now.getTime() - Date.parse(post.publish_requested_at) > PROCESSING_TIMEOUT_MS) {
      return fail("Facebook traite la vidéo depuis plus de 3 h : vérifie sur la page avant de relancer.", { ig_media_id: null });
    }
    if (post.ig_media_id || status.publishing === "in_progress") return wait({ ig_media_id: videoId });
    // The answer of the finish was lost and nothing is being published: ask again, same video.
  } else {
    if (hasError) return fail(`Facebook a refusé la vidéo${reason}`, DROPPED_VIDEO);
    const age = now.getTime() - Date.parse(post.ig_container_created_at ?? post.updated_at);
    if (age > CONTAINER_LIFETIME_MS) return fail("L’envoi de la vidéo à Facebook a expiré (24 h).", DROPPED_VIDEO);
    if (status.uploading !== "complete") {
      if (age > UPLOAD_TIMEOUT_MS) return fail("Facebook n’a pas reçu la vidéo en une heure.", DROPPED_VIDEO);
      if (status.uploading === "not_started") {
        // The upload call failed or its answer was lost: send the signed URL again for the same id.
        const problem = await checkVideo();
        if (problem) return fail(problem, DROPPED_VIDEO);
        await graph.uploadHostedReel(page, videoId, await deps.signVideoUrl(post.video_url as string));
      }
      return wait({});
    }
  }

  // 3. Upload complete: record the attempt, publish, then record Meta's answer at once.
  const marked = await deps.posts.update(post.id, { publish_requested_at: post.publish_requested_at ?? now.toISOString() }, "status=eq.publishing&ig_media_id=is.null");
  if (!marked) return { outcome: "skipped", post };
  Object.assign(post, marked);
  try {
    await graph.finishReel(page, { videoId, description: buildFullCaption(post.caption, post.hashtags), isAiGenerated: post.is_ai_generated });
  } catch (error) {
    // Refused outright: nothing was published, so a retry needs no « already online? » check.
    if (error instanceof InstagramGraphError && error.kind === "auth") await deps.posts.update(post.id, { publish_requested_at: null }, "status=eq.publishing");
    throw error;
  }
  return wait({ ig_media_id: videoId });
};
