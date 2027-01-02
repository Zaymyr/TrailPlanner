import { z } from "zod";

import { auditBody, pickAuditFields, withAdminAudit } from "../../../../../lib/admin-audit-log";
import { isInstagramPublishDryRun } from "../../../../../lib/instagram/config";
import { createSocialPostRepository, getVideoAvailableUntil, toPublicSocialPost, validateSchedule } from "../../../../../lib/social-posts";
import { buildVideoPostRows, confirmVideoUpload, createVideoPostsSchema } from "../../../../../lib/social-video-uploads";
import { authorizeVideoAdmin, describeRenderError, renderJson, renderJsonError } from "../../../../../lib/video-render-api";

const paramsSchema = z.object({ id: z.string().uuid() });

/** Creates the posts of an uploaded MP4, one per network: drafts, or scheduled at a Paris time. */
async function postRoute(request: Request, context: { params: { id: string } }) {
  const params = paramsSchema.safeParse(context.params);
  if (!params.success) return renderJsonError("Vidéo invalide.", 400);
  const gate = await authorizeVideoAdmin(request);
  if (!gate.ok) return gate.response;
  const { supabase, userId } = gate.value;
  const parsed = createVideoPostsSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return renderJsonError(parsed.error.issues[0]?.message ?? "Publication invalide.", 400);
  const { scheduledAtLocal, ...fields } = parsed.data;

  try {
    const upload = await confirmVideoUpload(supabase, request, params.data.id);
    if (!upload?.uploaded_at) return renderJsonError("La vidéo n’a pas fini d’être envoyée.", 409);
    let scheduledAt: Date | null = null;
    if (scheduledAtLocal) {
      const check = validateSchedule({ local: scheduledAtLocal, finishedAt: upload.uploaded_at });
      if (!check.ok) return renderJsonError(check.message, 400);
      scheduledAt = check.scheduledAt;
    }
    const posts = await createSocialPostRepository(supabase).insertMany(
      buildVideoPostRows({ upload, ...fields, scheduledAt, dryRun: isInstagramPublishDryRun(), createdBy: userId }),
    );
    const extra = { raceTitle: upload.title, videoAvailableUntil: getVideoAvailableUntil(upload.uploaded_at).toISOString() };
    return renderJson({ posts: posts.map((post) => toPublicSocialPost(post, extra)) }, 201);
  } catch (error) {
    return renderJsonError(describeRenderError(error, "Les publications n’ont pas pu être créées."), 502);
  }
}

export const POST = withAdminAudit(postRoute, {
  action: (c) => (auditBody(c).scheduledAtLocal ? "content.post-schedule" : "content.post-create"),
  targetType: "post",
  targetId: (c) => c.params.id,
  summary: (c) => (auditBody(c).scheduledAtLocal ? `Vidéo programmée (${auditBody(c).scheduledAtLocal})` : "Brouillons créés à partir d’une vidéo"),
  after: (c) => pickAuditFields(c.body, ["platforms", "isAiGenerated", "scheduledAtLocal"]),
});
