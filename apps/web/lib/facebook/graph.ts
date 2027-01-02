import { randomUUID } from "node:crypto";

import { z } from "zod";

import { FACEBOOK_GRAPH_HOST, getInstagramGraphVersion } from "../instagram/config";
import { formBody, graphCall, InstagramGraphError, sanitizeGraphMessage } from "../instagram/graph";

/**
 * Thin client of the Facebook Reels Publishing API (`/{page-id}/video_reels`): start, upload from
 * a hosted file, status, finish. It needs a Page access token, read at each step with the System
 * User token and never stored. Errors reuse the Instagram Graph error classes.
 */

const NETWORK = "Facebook";
const UPLOAD_HOST = "https://rupload.facebook.com/";

export type FacebookPage = { pageId: string; accessToken: string };

/** One phase of a reel: Meta documents not_started, in_progress, complete and error. */
export type FacebookPhase = "not_started" | "in_progress" | "complete" | "error";
export type FacebookReelStatus = { uploading: FacebookPhase; processing: FacebookPhase; publishing: FacebookPhase; error: string | null };

export type FacebookGraphClient = {
  /** Page access token of the configured page, from the System User token. */
  getPageAccessToken: (pageId: string, systemUserToken: string) => Promise<string>;
  /** `upload_phase=start`: reserves the video id. Nothing is visible yet. */
  startReel: (page: FacebookPage) => Promise<{ videoId: string; uploadUrl: string | null }>;
  /** Asks Meta to download the MP4 from a signed URL (`uploadUrl` is the one given by the start, when known). */
  uploadHostedReel: (page: FacebookPage, videoId: string, fileUrl: string, uploadUrl?: string | null) => Promise<void>;
  getReelStatus: (page: FacebookPage, videoId: string) => Promise<FacebookReelStatus>;
  /** `upload_phase=finish` with `video_state=PUBLISHED`: the reel goes public once processed. */
  finishReel: (page: FacebookPage, input: { videoId: string; description: string; isAiGenerated: boolean }) => Promise<void>;
  getPermalink: (page: FacebookPage, videoId: string) => Promise<string | null>;
  /** `POST /{video-id}/thumbnails` with `is_preferred`. Meta documents it for page videos, not explicitly for reels. */
  setThumbnail: (page: FacebookPage, videoId: string, image: Blob) => Promise<void>;
};

const idSchema = z.string().regex(/^\d{1,40}$/);
const pageTokenSchema = z.object({ access_token: z.string().min(1).optional() }).passthrough();
const startSchema = z.object({ video_id: z.coerce.string().regex(/^\d{1,40}$/), upload_url: z.string().optional() }).passthrough();
const successSchema = z.object({ success: z.boolean() }).passthrough();
const phaseSchema = z.object({
  status: z.string().optional(),
  error: z.object({ message: z.string().optional() }).passthrough().optional(),
  errors: z.array(z.object({ message: z.string().optional() }).passthrough()).optional(),
}).passthrough().optional();
const statusSchema = z.object({
  status: z.object({
    video_status: z.string().optional(),
    uploading_phase: phaseSchema,
    processing_phase: phaseSchema,
    publishing_phase: phaseSchema,
  }).passthrough(),
}).passthrough();
const permalinkSchema = z.object({ permalink_url: z.string().optional() }).passthrough();

const toPhase = (phase: z.infer<typeof phaseSchema>): FacebookPhase => {
  if (phase?.status === "error" || phase?.error || phase?.errors?.length) return "error";
  if (phase?.status === "complete" || phase?.status === "in_progress") return phase.status;
  return "not_started";
};

const requireSuccess = (result: { success: boolean }, message: string) => {
  if (!result.success) throw new InstagramGraphError(message, "transient");
};

export const reelPermalink = (videoId: string) => `https://www.facebook.com/reel/${videoId}`;

export const createFacebookGraphClient = ({
  fetcher = fetch,
  version = getInstagramGraphVersion(),
}: { fetcher?: typeof fetch; version?: string } = {}): FacebookGraphClient => {
  const base = `${FACEBOOK_GRAPH_HOST}/${version}`;
  const get = <T>(path: string, params: Record<string, string>, schema: z.ZodType<T, z.ZodTypeDef, unknown>) =>
    graphCall(fetcher, `${base}/${path}?${new URLSearchParams(params).toString()}`, { method: "GET" }, schema, NETWORK);
  const post = <T>(path: string, params: Record<string, string | undefined>, schema: z.ZodType<T, z.ZodTypeDef, unknown>) =>
    graphCall(fetcher, `${base}/${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: formBody(params),
    }, schema, NETWORK);

  return {
    getPageAccessToken: async (pageId, systemUserToken) => {
      const result = await get(encodeURIComponent(pageId), { fields: "access_token", access_token: systemUserToken }, pageTokenSchema);
      if (!result.access_token) {
        throw new InstagramGraphError("Meta n’a pas donné l’accès à la page : l’utilisateur système doit avoir un rôle sur la page et le droit pages_show_list", "auth");
      }
      return result.access_token;
    },
    startReel: async ({ pageId, accessToken }) => {
      const result = await post(`${encodeURIComponent(pageId)}/video_reels`, { upload_phase: "start", access_token: accessToken }, startSchema);
      return { videoId: result.video_id, uploadUrl: result.upload_url ?? null };
    },
    uploadHostedReel: async ({ accessToken }, videoId, fileUrl, uploadUrl) => {
      // The token only ever goes to Meta's upload host.
      const target = uploadUrl?.startsWith(UPLOAD_HOST) ? uploadUrl : `${UPLOAD_HOST}video-upload/${version}/${idSchema.parse(videoId)}`;
      const result = await graphCall(fetcher, target, {
        method: "POST",
        headers: { Authorization: `OAuth ${accessToken}`, file_url: fileUrl },
      }, successSchema, NETWORK);
      requireSuccess(result, "Facebook n’a pas accepté l’envoi de la vidéo.");
    },
    getReelStatus: async ({ accessToken }, videoId) => {
      const { status } = await get(encodeURIComponent(videoId), { fields: "status", access_token: accessToken }, statusSchema);
      const phases = [status.uploading_phase, status.processing_phase, status.publishing_phase];
      const message = phases.map((phase) => phase?.error?.message ?? phase?.errors?.[0]?.message).find(Boolean);
      const failed = status.video_status === "error" || status.video_status === "upload_failed" || status.video_status === "expired";
      return {
        uploading: failed && status.video_status !== "error" ? "error" : toPhase(status.uploading_phase),
        processing: failed ? "error" : toPhase(status.processing_phase),
        publishing: toPhase(status.publishing_phase),
        error: message ? sanitizeGraphMessage(message) : null,
      };
    },
    finishReel: async ({ pageId, accessToken }, { videoId, description, isAiGenerated }) => {
      const result = await post(`${encodeURIComponent(pageId)}/video_reels`, {
        upload_phase: "finish",
        video_id: videoId,
        video_state: "PUBLISHED",
        description,
        is_ai_generated: isAiGenerated ? "true" : undefined,
        access_token: accessToken,
      }, successSchema);
      requireSuccess(result, "Facebook n’a pas confirmé la publication.");
    },
    getPermalink: async ({ accessToken }, videoId) => {
      const { permalink_url: link } = await get(encodeURIComponent(videoId), { fields: "permalink_url", access_token: accessToken }, permalinkSchema);
      if (!link) return null;
      // Meta answers a path ("/reel/123/") or a full address.
      const url = new URL(link, "https://www.facebook.com");
      return url.protocol === "https:" && /(^|\.)facebook\.com$/.test(url.hostname) ? url.toString() : null;
    },
    setThumbnail: async ({ accessToken }, videoId, image) => {
      const body = new FormData();
      body.set("access_token", accessToken);
      body.set("is_preferred", "true");
      body.set("source", image, "cover.jpg");
      const result = await graphCall(fetcher, `${base}/${encodeURIComponent(videoId)}/thumbnails`, { method: "POST", body }, successSchema, NETWORK);
      requireSuccess(result, "Facebook n’a pas accepté la miniature.");
    },
  };
};

/** Simulated client: same contract, no network call, ids that can never be mistaken for real ones. */
export const createDryRunFacebookClient = (): FacebookGraphClient => ({
  getPageAccessToken: async () => "dry-run",
  startReel: async () => ({ videoId: `dry-run-video-${randomUUID()}`, uploadUrl: null }),
  uploadHostedReel: async () => undefined,
  getReelStatus: async () => ({ uploading: "complete", processing: "complete", publishing: "complete", error: null }),
  finishReel: async () => undefined,
  getPermalink: async () => null,
  setThumbnail: async () => undefined,
});
