import { z } from "zod";

import {
  CAPTION_MAX_CHARS,
  checkCaption,
  normalizeHashtags,
  SOCIAL_PLATFORMS,
  type SocialPlatform,
} from "./social-posts";
import { MAX_UPLOAD_BYTES } from "./social-video-limits";
import type { SupabaseServiceConfig } from "./supabase";
import { getGoogleAccessToken, getRenderOutputObject, getStorageObjectSize, getVideoCoverObject, getVideoRenderConfig, signStorageUrl } from "./video-render";

/**
 * MP4 files published as reels without a race render. The file goes straight to the render bucket
 * through a signed PUT URL, under the same object name and 30-day lifecycle as a render, so the
 * publishing rules are the same. Rows are service-role only.
 *
 * Two ways in: the admin page (gets its URL in the response), or a row inserted in SQL with no
 * `created_by`; the publishing cron then writes a short-lived URL on the row and later records
 * that the file arrived. Creating an upload never publishes anything.
 */

export const UPLOAD_URL_TTL_SECONDS = 60 * 60;
/** An upload nobody completed is ignored after a day. */
export const PENDING_UPLOAD_LIFETIME_MS = 24 * 60 * 60_000;
/** Meta refuses a larger cover, which would block the whole reel. */
export const MAX_COVER_BYTES = 8 * 1024 * 1024;

export const videoUploadRowSchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
  upload_url: z.string().nullable(),
  upload_url_expires_at: z.string().nullable(),
  size_bytes: z.coerce.number().nullable(),
  uploaded_at: z.string().nullable(),
  created_by: z.string().nullable(),
  created_at: z.string(),
  cover_requested_at: z.string().nullable(),
  cover_upload_url: z.string().nullable(),
  cover_upload_url_expires_at: z.string().nullable(),
  cover_uploaded_at: z.string().nullable(),
});
export type VideoUploadRow = z.infer<typeof videoUploadRowSchema>;
const COLUMNS = Object.keys(videoUploadRowSchema.shape).join(",");

export const createVideoUploadSchema = z.object({
  title: z.string().trim().min(1, "Donne un nom à la vidéo.").max(200),
  sizeBytes: z.number().int().positive().max(MAX_UPLOAD_BYTES, "La vidéo dépasse 300 Mo."),
});

export const createVideoPostsSchema = z.object({
  caption: z.string().max(CAPTION_MAX_CHARS),
  hashtags: z.array(z.string().max(100)).max(60).transform(normalizeHashtags),
  platforms: z.array(z.enum(SOCIAL_PLATFORMS)).min(1, "Choisis au moins un réseau.").transform((list) => Array.from(new Set(list))),
  isAiGenerated: z.boolean(),
  /** Paris wall time; absent = drafts. */
  scheduledAtLocal: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "Date ou heure invalide.").nullable(),
}).superRefine((value, context) => {
  checkCaption(value.caption, value.hashtags).problems.forEach((message) => context.addIssue({ code: z.ZodIssueCode.custom, message, path: ["caption"] }));
});

const call = async (supabase: SupabaseServiceConfig, query: string, init: { method?: string; body?: unknown } = {}, fetcher: typeof fetch = fetch) => {
  const response = await fetcher(`${supabase.supabaseUrl}/rest/v1/social_video_uploads?${query}`, {
    method: init.method ?? "GET",
    headers: {
      apikey: supabase.supabaseServiceRoleKey,
      Authorization: `Bearer ${supabase.supabaseServiceRoleKey}`,
      "Content-Type": "application/json",
      ...(init.method ? { Prefer: "return=representation" } : {}),
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`Social video uploads request failed (${response.status}).`);
  return z.array(videoUploadRowSchema).parse(await response.json());
};

export const getVideoUpload = async (supabase: SupabaseServiceConfig, id: string) =>
  (await call(supabase, `id=eq.${id}&select=${COLUMNS}&limit=1`))[0] ?? null;

export const listVideoUploads = async (supabase: SupabaseServiceConfig, ids: string[]) =>
  new Map(ids.length ? (await call(supabase, `id=in.(${ids.join(",")})&select=${COLUMNS}`)).map((row) => [row.id, row]) : []);

export const insertVideoUpload = async (supabase: SupabaseServiceConfig, row: { title: string; created_by: string }) =>
  (await call(supabase, `select=${COLUMNS}`, { method: "POST", body: row }))[0];

const updateVideoUpload = async (supabase: SupabaseServiceConfig, id: string, patch: Partial<VideoUploadRow>) =>
  (await call(supabase, `id=eq.${id}&uploaded_at=is.null&select=${COLUMNS}`, { method: "PATCH", body: patch }))[0] ?? null;

const openStorage = async (request: Request) => {
  const config = getVideoRenderConfig();
  return config ? { config, accessToken: await getGoogleAccessToken(config, request) } : null;
};
type Storage = NonNullable<Awaited<ReturnType<typeof openStorage>>>;

const signUpload = (storage: Storage, id: string) =>
  signStorageUrl({ ...storage, method: "PUT", objectName: getRenderOutputObject(id), expiresSeconds: UPLOAD_URL_TTL_SECONDS });

/** Signed PUT URL for the admin page; null when the storage is not configured. */
export const createUploadUrl = async (request: Request, id: string) => {
  const storage = await openStorage(request);
  return storage ? signUpload(storage, id) : null;
};

const recordArrival = async (supabase: SupabaseServiceConfig, storage: Storage, id: string, now: Date) => {
  const size = await getStorageObjectSize(storage.config, storage.accessToken, getRenderOutputObject(id));
  if (!size) return null;
  return updateVideoUpload(supabase, id, { size_bytes: size, uploaded_at: now.toISOString(), upload_url: null, upload_url_expires_at: null });
};

/** The upload once its file is in the bucket (checked now when not recorded yet), else null. */
export const confirmVideoUpload = async (supabase: SupabaseServiceConfig, request: Request, id: string, now = new Date()) => {
  const upload = await getVideoUpload(supabase, id);
  if (!upload || upload.uploaded_at) return upload;
  const storage = await openStorage(request);
  if (!storage) return null;
  // Another call may have recorded it in between: read again.
  return (await recordArrival(supabase, storage, id, now)) ?? (await getVideoUpload(supabase, id).then((row) => (row?.uploaded_at ? row : null)));
};

/** Cron: records the files that arrived, and gives an upload URL to the rows inserted in SQL. */
export const runVideoUploadTick = async (supabase: SupabaseServiceConfig, request: Request, now = new Date()) => {
  const since = encodeURIComponent(new Date(now.getTime() - PENDING_UPLOAD_LIFETIME_MS).toISOString());
  const pending = await call(supabase, `uploaded_at=is.null&created_at=gte.${since}&select=${COLUMNS}&order=created_at.asc&limit=10`);
  if (!pending.length) return { arrived: 0, signed: 0 };
  const storage = await openStorage(request);
  if (!storage) return { arrived: 0, signed: 0 };
  let arrived = 0;
  let signed = 0;
  for (const upload of pending) {
    if (await recordArrival(supabase, storage, upload.id, now)) {
      arrived += 1;
      continue;
    }
    const expired = !upload.upload_url_expires_at || Date.parse(upload.upload_url_expires_at) <= now.getTime();
    if (upload.created_by || !expired) continue;
    await updateVideoUpload(supabase, upload.id, {
      upload_url: await signUpload(storage, upload.id),
      upload_url_expires_at: new Date(now.getTime() + UPLOAD_URL_TTL_SECONDS * 1_000).toISOString(),
    });
    signed += 1;
  }
  return { arrived, signed };
};

/**
 * Cron: same exchange for the covers asked for with `cover_requested_at`. It works at any time
 * before the publication, also once the video itself has arrived. A cover that never comes, or
 * that Meta would refuse for its size, leaves the video without one; it never blocks the post.
 */
export const runCoverUploadTick = async (supabase: SupabaseServiceConfig, request: Request, now = new Date()) => {
  const since = encodeURIComponent(new Date(now.getTime() - PENDING_UPLOAD_LIFETIME_MS).toISOString());
  const pending = await call(supabase, `cover_uploaded_at=is.null&cover_requested_at=gte.${since}&select=${COLUMNS}&order=cover_requested_at.asc&limit=10`);
  const storage = pending.length ? await openStorage(request) : null;
  let arrived = 0;
  let signed = 0;
  if (!storage) return { arrived, signed };
  const update = (id: string, patch: Partial<VideoUploadRow>) =>
    call(supabase, `id=eq.${id}&cover_uploaded_at=is.null&select=${COLUMNS}`, { method: "PATCH", body: patch });
  for (const upload of pending) {
    const objectName = getVideoCoverObject(upload.id);
    const size = await getStorageObjectSize(storage.config, storage.accessToken, objectName);
    if (size && size <= MAX_COVER_BYTES) {
      await update(upload.id, { cover_uploaded_at: now.toISOString(), cover_upload_url: null, cover_upload_url_expires_at: null });
      arrived += 1;
      continue;
    }
    if (upload.cover_upload_url_expires_at && Date.parse(upload.cover_upload_url_expires_at) > now.getTime()) continue;
    await update(upload.id, {
      cover_upload_url: await signStorageUrl({ ...storage, method: "PUT", objectName, expiresSeconds: UPLOAD_URL_TTL_SECONDS }),
      cover_upload_url_expires_at: new Date(now.getTime() + UPLOAD_URL_TTL_SECONDS * 1_000).toISOString(),
    });
    signed += 1;
  }
  return { arrived, signed };
};

/** One post row per network, all drafts or all scheduled at the same time. */
export const buildVideoPostRows = ({ upload, platforms, caption, hashtags, isAiGenerated, scheduledAt, dryRun, createdBy }: {
  upload: Pick<VideoUploadRow, "id">;
  platforms: SocialPlatform[];
  caption: string;
  hashtags: string[];
  isAiGenerated: boolean;
  scheduledAt: Date | null;
  dryRun: boolean;
  createdBy: string;
}) => platforms.map((platform) => ({
  platform,
  status: scheduledAt ? "scheduled" : "draft",
  scheduled_at: scheduledAt?.toISOString() ?? null,
  video_upload_id: upload.id,
  video_url: getRenderOutputObject(upload.id),
  caption: caption.trim(),
  hashtags,
  is_ai_generated: isAiGenerated,
  dry_run: dryRun,
  created_by: createdBy,
}));
