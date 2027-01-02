import { getCarouselRenderJob } from "../carousels/carousel-render";
import { createSocialPostRepository, META_VIDEO_URL_TTL_SECONDS } from "../social-posts";
import type { SupabaseServiceConfig } from "../supabase";
import {
  getGoogleAccessToken,
  getRenderJob,
  getVideoCoverObject,
  getVideoRenderConfig,
  signStorageUrl,
  VideoRenderSetupError,
} from "../video-render";
import { createDryRunFacebookClient, createFacebookGraphClient } from "../facebook/graph";
import { getVideoUpload } from "../social-video-uploads";
import { getInstagramCredentials, isInstagramPublishDryRun } from "./config";
import { createDryRunGraphClient, createInstagramGraphClient } from "./graph";
import type { PublisherDeps } from "./publisher";

/**
 * Production wiring of the publishing state machine: Supabase rows, the System User credentials
 * from the environment, the real or simulated Graph client, and Cloud Storage signing (read-only
 * use of video-render). `request` carries the Vercel OIDC token used to reach Google. Carousel
 * JPEGs live in the same bucket as the MP4s and are signed the same way, when their item
 * container is created.
 */
export const createPublisherDeps = (supabase: SupabaseServiceConfig, request: Request): PublisherDeps & { dryRun: boolean } => {
  const signForMeta = async (objectPath: string) => {
    const config = getVideoRenderConfig();
    if (!config) throw new VideoRenderSetupError("Stockage vidéo non configuré (variables Google Cloud absentes).");
    return signStorageUrl({
      config,
      accessToken: await getGoogleAccessToken(config, request),
      method: "GET",
      objectName: objectPath,
      expiresSeconds: META_VIDEO_URL_TTL_SECONDS,
    });
  };
  return {
    dryRun: isInstagramPublishDryRun(),
    posts: createSocialPostRepository(supabase),
    now: () => new Date(),
    graphFor: (dryRun) => (dryRun ? createDryRunGraphClient() : createInstagramGraphClient()),
    getAccount: async () => {
      const credentials = getInstagramCredentials();
      if (!credentials) return { error: "IG_SYSTEM_USER_TOKEN ou IG_USER_ID absent : publication réelle impossible." };
      return { igUserId: credentials.igUserId, accessToken: credentials.accessToken };
    },
    getVideoJob: async (jobId) => {
      const job = await getRenderJob(supabase, jobId);
      return job ? { status: job.status, finished_at: job.finished_at } : null;
    },
    getVideoUpload: async (uploadId) => {
      const upload = await getVideoUpload(supabase, uploadId);
      return upload ? { uploadedAt: upload.uploaded_at, coverPath: upload.cover_uploaded_at ? getVideoCoverObject(upload.id) : null } : null;
    },
    facebookFor: (dryRun) => (dryRun ? createDryRunFacebookClient() : createFacebookGraphClient()),
    getFacebookPage: async () => {
      const credentials = getInstagramCredentials();
      if (!credentials?.pageId) return { error: "IG_SYSTEM_USER_TOKEN ou FB_PAGE_ID absent : publication réelle impossible." };
      return {
        pageId: credentials.pageId,
        accessToken: await createFacebookGraphClient().getPageAccessToken(credentials.pageId, credentials.accessToken),
      };
    },
    signVideoUrl: signForMeta,
    getCarouselJob: async (jobId) => {
      const job = await getCarouselRenderJob(supabase, jobId);
      return job ? { status: job.status, finished_at: job.finished_at } : null;
    },
    signImageUrl: signForMeta,
    readImage: async (objectPath) => {
      const response = await fetch(await signForMeta(objectPath), { cache: "no-store" });
      if (!response.ok) throw new Error(`Lecture de la miniature impossible (${response.status}).`);
      return response.blob();
    },
  };
};
