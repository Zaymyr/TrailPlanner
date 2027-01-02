import { auditResponse, pickAuditFields, withAdminAudit } from "../../../../lib/admin-audit-log";
import { createUploadUrl, createVideoUploadSchema, insertVideoUpload } from "../../../../lib/social-video-uploads";
import { authorizeRenderAdmin, describeRenderError, renderJson, renderJsonError } from "../../../../lib/video-render-api";

/** Opens the upload of one MP4: the browser then sends the file straight to the bucket. */
async function postRoute(request: Request) {
  const gate = await authorizeRenderAdmin(request);
  if (!gate.ok) return gate.response;
  const parsed = createVideoUploadSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return renderJsonError(parsed.error.issues[0]?.message ?? "Vidéo invalide.", 400);

  try {
    const upload = await insertVideoUpload(gate.value.supabase, { title: parsed.data.title, created_by: gate.value.userId });
    const uploadUrl = await createUploadUrl(request, upload.id);
    if (!uploadUrl) return renderJsonError("Stockage vidéo non configuré.", 503);
    return renderJson({ id: upload.id, uploadUrl }, 201);
  } catch (error) {
    return renderJsonError(describeRenderError(error, "L’envoi de la vidéo n’a pas pu être préparé."), 502);
  }
}

export const POST = withAdminAudit(postRoute, {
  action: "content.post-create",
  targetType: "post",
  targetId: (c) => auditResponse(c).id as string | undefined,
  summary: "Envoi d’une vidéo à publier",
  after: (c) => pickAuditFields(c.body, ["title", "sizeBytes"]),
});
