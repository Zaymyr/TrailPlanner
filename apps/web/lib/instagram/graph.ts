import { randomUUID } from "node:crypto";

import { z } from "zod";

import { FACEBOOK_GRAPH_HOST, getInstagramGraphVersion } from "./config";

/**
 * Thin client of the Instagram API with Facebook Login (graph.facebook.com/<version>). The System
 * User token travels as the documented `access_token` parameter (query for GET, form body for
 * POST); request URLs are never logged and errors keep only Meta's code, subcode and a sanitized
 * message.
 */

export const CONTAINER_STATUS_CODES = ["EXPIRED", "ERROR", "FINISHED", "IN_PROGRESS", "PUBLISHED"] as const;
export type ContainerStatusCode = (typeof CONTAINER_STATUS_CODES)[number];

/** auth: token invalid/revoked or permission missing (fix IG_SYSTEM_USER_TOKEN); rate_limit: retry later;
 *  not_ready: media still processing; transient: network/5xx; permanent: request refused. */
export type GraphErrorKind = "auth" | "rate_limit" | "not_ready" | "transient" | "permanent";

export class InstagramGraphError extends Error {
  constructor(
    message: string,
    readonly kind: GraphErrorKind,
    readonly details: { httpStatus?: number; code?: number; subcode?: number } = {},
  ) {
    super(message);
    this.name = "InstagramGraphError";
  }
}

const graphErrorBodySchema = z.object({
  error: z.object({
    message: z.string().optional(),
    type: z.string().optional(),
    code: z.coerce.number().optional(),
    error_subcode: z.coerce.number().optional(),
    error_user_msg: z.string().optional(),
  }).passthrough(),
}).passthrough();

// OAuth endpoints answer { error_type, code, error_message } instead of the Graph error object.
// The Facebook video upload host answers { debug_info: { type, message } }.
const oauthErrorBodySchema = z.object({
  debug_info: z.object({ message: z.string().optional() }).passthrough().optional(),
  error_type: z.string().optional(),
  code: z.coerce.number().optional(),
  error_message: z.string().optional(),
}).passthrough();

const RATE_LIMIT_CODES = new Set([4, 17, 32, 613, 80002]);
const PUBLISH_LIMIT_SUBCODE = 2207042;
const AUTH_CODES = new Set([102, 190, 10]);

export const classifyGraphError = (httpStatus: number, code?: number, subcode?: number): GraphErrorKind => {
  if (subcode === PUBLISH_LIMIT_SUBCODE || (code !== undefined && RATE_LIMIT_CODES.has(code)) || httpStatus === 429) return "rate_limit";
  if ((code !== undefined && (AUTH_CODES.has(code) || (code >= 200 && code < 300))) || httpStatus === 401) return "auth";
  if (code === 9007) return "not_ready";
  if (code === 1 || code === 2 || httpStatus >= 500) return "transient";
  return "permanent";
};

export const sanitizeGraphMessage = (message: string | undefined) =>
  redactToken(message ?? "").replace(/access_token=[^&\s]+/gi, "access_token=***").replace(/\bEAA[A-Za-z0-9]{8,}/g, "***").replace(/\s+/g, " ").trim().slice(0, 300);

/** Removes the configured token if Meta ever echoes it back (Page tokens match the `EAA…` rule above). */
const redactToken = (text: string) => {
  const token = process.env.IG_SYSTEM_USER_TOKEN?.trim();
  return token && token.length >= 8 ? text.split(token).join("***") : text;
};

const toGraphError = async (response: Response, network: string) => {
  const body = await response.json().catch(() => null);
  const graph = graphErrorBodySchema.safeParse(body);
  if (graph.success) {
    const { code, error_subcode: subcode, message, error_user_msg: userMessage } = graph.data.error;
    const kind = classifyGraphError(response.status, code, subcode);
    return new InstagramGraphError(
      sanitizeGraphMessage(userMessage || message) || `Erreur ${network} ${response.status}`,
      kind,
      { httpStatus: response.status, code, subcode },
    );
  }
  const oauth = oauthErrorBodySchema.safeParse(body);
  const code = oauth.success ? oauth.data.code : undefined;
  const message = oauth.success ? oauth.data.error_message ?? oauth.data.debug_info?.message : undefined;
  return new InstagramGraphError(
    sanitizeGraphMessage(message) || `Erreur ${network} ${response.status}`,
    classifyGraphError(response.status, code === response.status ? undefined : code),
    { httpStatus: response.status, code },
  );
};

export const graphCall = async <T>(fetcher: typeof fetch, url: string, init: RequestInit, schema: z.ZodType<T, z.ZodTypeDef, unknown>, network = "Instagram"): Promise<T> => {
  let response: Response;
  try {
    response = await fetcher(url, { ...init, cache: "no-store" });
  } catch {
    throw new InstagramGraphError(`${network} injoignable.`, "transient");
  }
  if (!response.ok) throw await toGraphError(response, network);
  const parsed = schema.safeParse(await response.json().catch(() => null));
  if (!parsed.success) throw new InstagramGraphError(`Réponse ${network} inattendue.`, "transient", { httpStatus: response.status });
  return parsed.data;
};

export const formBody = (values: Record<string, string | undefined>) => {
  const body = new URLSearchParams();
  Object.entries(values).forEach(([key, value]) => {
    if (value !== undefined) body.set(key, value);
  });
  return body;
};

// ---------------------------------------------------------------------------------------------
// Publishing client

export type ReelContainerInput = {
  igUserId: string;
  accessToken: string;
  videoUrl: string;
  caption: string;
  coverUrl?: string | null;
  shareToFeed?: boolean;
  /** Instagram usernames invited as collaborators (at most 3); they accept the invitation in the app. */
  collaborators?: string[];
  /** Meta's AI label: declares a cloned voice or generated images. */
  isAiGenerated?: boolean;
};

/** One slide of a carousel: a JPEG reachable by Meta (signed GCS URL). */
export type CarouselItemInput = { igUserId: string; accessToken: string; imageUrl: string };

/** The carousel itself: its item containers in slide order and the caption. */
export type CarouselContainerInput = { igUserId: string; accessToken: string; children: string[]; caption: string; isAiGenerated?: boolean };

export type RecentMedia = { id: string; permalink: string | null; timestampMs: number | null; mediaProductType: string | null };

export type AccountProfile = { username: string | null; name: string | null; profilePictureUrl: string | null };

export type PublishingLimit = { usage: number; total: number; durationSeconds: number | null };

export type InstagramGraphClient = {
  createReelContainer: (input: ReelContainerInput) => Promise<string>;
  /** `POST /{ig-user-id}/media` with `image_url` and `is_carousel_item=true`. */
  createCarouselItemContainer: (input: CarouselItemInput) => Promise<string>;
  /** `POST /{ig-user-id}/media` with `media_type=CAROUSEL`, `children` and `caption`. */
  createCarouselContainer: (input: CarouselContainerInput) => Promise<string>;
  getContainerStatus: (containerId: string, accessToken: string) => Promise<{ statusCode: ContainerStatusCode; status: string | null }>;
  publishContainer: (igUserId: string, containerId: string, accessToken: string) => Promise<string>;
  getPermalink: (mediaId: string, accessToken: string) => Promise<string | null>;
  getPublishingLimit: (igUserId: string, accessToken: string) => Promise<PublishingLimit | null>;
  /** Latest media of the account, to recover a media id whose publish response was lost. */
  listRecentMedia: (igUserId: string, accessToken: string) => Promise<RecentMedia[]>;
  /** Username and profile of the professional account, for the admin status card. */
  getAccountProfile: (igUserId: string, accessToken: string) => Promise<AccountProfile>;
  /** Permissions granted to the token, for the admin status card. */
  getGrantedPermissions: (accessToken: string) => Promise<string[]>;
};

const idSchema = z.object({ id: z.coerce.string().min(1) }).passthrough();
const containerStatusSchema = z.object({
  status_code: z.enum(CONTAINER_STATUS_CODES),
  status: z.string().optional(),
}).passthrough();
const permalinkSchema = z.object({ permalink: z.string().url().optional() }).passthrough();
const recentMediaSchema = z.object({
  data: z.array(z.object({
    id: z.coerce.string().min(1),
    permalink: z.string().url().optional(),
    timestamp: z.string().optional(),
    media_product_type: z.string().optional(),
  }).passthrough()),
}).passthrough();

/** Instagram timestamps look like "2026-11-19T10:00:00+0000". */
export const parseInstagramTimestamp = (value: string | undefined) => {
  if (!value) return null;
  const parsed = Date.parse(value.replace(/([+-]\d{2})(\d{2})$/, "$1:$2"));
  return Number.isFinite(parsed) ? parsed : null;
};

const permissionsSchema = z.object({ data: z.array(z.object({ permission: z.string(), status: z.string() }).passthrough()) }).passthrough();

const profileSchema = z.object({
  username: z.string().optional(),
  name: z.string().optional(),
  profile_picture_url: z.string().url().optional(),
}).passthrough();

const publishingLimitSchema = z.object({
  data: z.array(z.object({
    quota_usage: z.coerce.number(),
    config: z.object({ quota_total: z.coerce.number(), quota_duration: z.coerce.number().optional() }).passthrough().optional(),
  }).passthrough()),
}).passthrough();

/** Default quota budget when Meta does not say (docs mention 50, sometimes 100, posts per 24 h). */
export const INSTAGRAM_DAILY_PUBLISH_BUDGET = 50;

export const createInstagramGraphClient = ({
  fetcher = fetch,
  version = getInstagramGraphVersion(),
}: { fetcher?: typeof fetch; version?: string } = {}): InstagramGraphClient => {
  const base = `${FACEBOOK_GRAPH_HOST}/${version}`;
  const get = <T>(path: string, params: Record<string, string>, schema: z.ZodType<T, z.ZodTypeDef, unknown>) =>
    graphCall(fetcher, `${base}/${path}?${new URLSearchParams(params).toString()}`, { method: "GET" }, schema);
  const post = <T>(path: string, params: Record<string, string | undefined>, schema: z.ZodType<T, z.ZodTypeDef, unknown>) =>
    graphCall(fetcher, `${base}/${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: formBody(params),
    }, schema);

  return {
    createReelContainer: async ({ igUserId, accessToken, videoUrl, caption, coverUrl, shareToFeed = true, collaborators, isAiGenerated }) => {
      const result = await post(`${encodeURIComponent(igUserId)}/media`, {
        media_type: "REELS",
        video_url: videoUrl,
        caption,
        cover_url: coverUrl ?? undefined,
        share_to_feed: shareToFeed ? "true" : "false",
        collaborators: collaborators?.length ? JSON.stringify(collaborators.slice(0, 3)) : undefined,
        is_ai_generated: isAiGenerated ? "true" : undefined,
        access_token: accessToken,
      }, idSchema);
      return result.id;
    },
    createCarouselItemContainer: async ({ igUserId, accessToken, imageUrl }) => {
      const result = await post(`${encodeURIComponent(igUserId)}/media`, {
        image_url: imageUrl,
        is_carousel_item: "true",
        access_token: accessToken,
      }, idSchema);
      return result.id;
    },
    createCarouselContainer: async ({ igUserId, accessToken, children, caption, isAiGenerated }) => {
      const result = await post(`${encodeURIComponent(igUserId)}/media`, {
        media_type: "CAROUSEL",
        children: children.join(","),
        caption,
        is_ai_generated: isAiGenerated ? "true" : undefined,
        access_token: accessToken,
      }, idSchema);
      return result.id;
    },
    getContainerStatus: async (containerId, accessToken) => {
      const result = await get(encodeURIComponent(containerId), { fields: "status_code,status", access_token: accessToken }, containerStatusSchema);
      return { statusCode: result.status_code, status: result.status ? sanitizeGraphMessage(result.status) : null };
    },
    publishContainer: async (igUserId, containerId, accessToken) => {
      const result = await post(`${encodeURIComponent(igUserId)}/media_publish`, { creation_id: containerId, access_token: accessToken }, idSchema);
      return result.id;
    },
    getPermalink: async (mediaId, accessToken) => {
      const result = await get(encodeURIComponent(mediaId), { fields: "permalink", access_token: accessToken }, permalinkSchema);
      return result.permalink ?? null;
    },
    getPublishingLimit: async (igUserId, accessToken) => {
      const result = await get(`${encodeURIComponent(igUserId)}/content_publishing_limit`, {
        fields: "config,quota_usage",
        access_token: accessToken,
      }, publishingLimitSchema);
      const entry = result.data[0];
      if (!entry) return null;
      return {
        usage: entry.quota_usage,
        total: entry.config?.quota_total ?? INSTAGRAM_DAILY_PUBLISH_BUDGET,
        durationSeconds: entry.config?.quota_duration ?? null,
      };
    },
    listRecentMedia: async (igUserId, accessToken) => {
      const result = await get(`${encodeURIComponent(igUserId)}/media`, {
        fields: "id,permalink,timestamp,media_product_type",
        limit: "10",
        access_token: accessToken,
      }, recentMediaSchema);
      return result.data.map((item) => ({
        id: item.id,
        permalink: item.permalink ?? null,
        timestampMs: parseInstagramTimestamp(item.timestamp),
        mediaProductType: item.media_product_type ?? null,
      }));
    },
    getGrantedPermissions: async (accessToken) =>
      (await get("me/permissions", { access_token: accessToken }, permissionsSchema)).data
        .filter((entry) => entry.status === "granted")
        .map((entry) => entry.permission),
    getAccountProfile: async (igUserId, accessToken) => {
      const result = await get(encodeURIComponent(igUserId), { fields: "username,name,profile_picture_url", access_token: accessToken }, profileSchema);
      return { username: result.username ?? null, name: result.name ?? null, profilePictureUrl: result.profile_picture_url ?? null };
    },
  };
};

/**
 * Simulated Graph: same contract, zero network call. Used when dry run is on or Meta credentials
 * are absent. Ids are prefixed "dry-run-" so they can never be mistaken for real Instagram ids.
 */
export const createDryRunGraphClient = (): InstagramGraphClient => ({
  createReelContainer: async () => `dry-run-container-${randomUUID()}`,
  createCarouselItemContainer: async () => `dry-run-item-${randomUUID()}`,
  createCarouselContainer: async () => `dry-run-container-${randomUUID()}`,
  getContainerStatus: async () => ({ statusCode: "FINISHED", status: "Simulation" }),
  publishContainer: async () => `dry-run-media-${randomUUID()}`,
  getPermalink: async () => null,
  getPublishingLimit: async () => ({ usage: 0, total: INSTAGRAM_DAILY_PUBLISH_BUDGET, durationSeconds: 86_400 }),
  listRecentMedia: async () => [],
  getGrantedPermissions: async () => [],
  getAccountProfile: async () => ({ username: null, name: null, profilePictureUrl: null }),
});

export const isDryRunId = (id: string | null | undefined) => Boolean(id?.startsWith("dry-run-"));
