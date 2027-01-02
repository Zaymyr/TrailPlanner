import { z } from "zod";

import { createFacebookGraphClient } from "./facebook/graph";
import { FACEBOOK_GRAPH_HOST, getInstagramCredentials, getInstagramGraphVersion, isInstagramPublishDryRun, type InstagramCredentials } from "./instagram/config";
import { formBody, graphCall, InstagramGraphError, parseInstagramTimestamp } from "./instagram/graph";
import type { SocialPlatform } from "./social-posts";
import type { SupabaseServiceConfig } from "./supabase";

/**
 * Comments of the latest posts of the Instagram account and the Facebook page, copied into
 * `social_comments` by the publishing cron, and the replies queued there, sent once each.
 * A reply is never written nor queued here: it takes a deliberate `reply_status = 'queued'`.
 */

/** Third-party names and texts are deleted this long after the comment. */
export const COMMENT_RETENTION_MS = 90 * 24 * 60 * 60_000;
const POSTS_READ = 15;
const REPLIES_PER_TICK = 10;
/** A reply still « sending » after this long lost its answer: it may be online, so it is never resent. */
const SENDING_TIMEOUT_MS = 10 * 60_000;
export const LOST_REPLY_MESSAGE = "Réponse de Meta perdue : vérifie sous la publication avant de renvoyer.";

export type SocialComment = {
  platform: SocialPlatform;
  external_id: string;
  parent_external_id: string | null;
  post_external_id: string;
  post_permalink: string | null;
  post_text: string | null;
  author_name: string | null;
  is_own: boolean;
  message: string;
  commented_at: string;
};

const id = z.coerce.string().min(1);
const list = <T extends z.ZodTypeAny>(item: T) => z.object({ data: z.array(item) }).passthrough();
const instagramReply = z.object({ id, text: z.string().default(""), username: z.string().optional(), timestamp: z.string() }).passthrough();
const instagramSchema = list(z.object({
  id,
  username: z.string().optional(),
  caption: z.string().optional(),
  permalink: z.string().optional(),
  comments: list(instagramReply.extend({ replies: list(instagramReply).optional() })).optional(),
}).passthrough());
const facebookSchema = list(z.object({
  id,
  message: z.string().optional(),
  permalink_url: z.string().optional(),
  comments: list(z.object({
    id,
    message: z.string().default(""),
    created_time: z.string(),
    from: z.object({ id, name: z.string().optional() }).passthrough().optional(),
    parent: z.object({ id }).passthrough().optional(),
  }).passthrough()).optional(),
}).passthrough());

const toIso = (value: string) => {
  const time = parseInstagramTimestamp(value);
  return time === null ? null : new Date(time).toISOString();
};

const REPLY_FIELDS = "id,text,username,timestamp";

export const createCommentsClient = (credentials: InstagramCredentials, fetcher: typeof fetch = fetch) => {
  const base = `${FACEBOOK_GRAPH_HOST}/${getInstagramGraphVersion()}`;
  let pageToken: Promise<string> | null = null;
  const facebookPage = async () => {
    if (!credentials.pageId) return null;
    pageToken ??= createFacebookGraphClient({ fetcher }).getPageAccessToken(credentials.pageId, credentials.accessToken);
    return { pageId: credentials.pageId, accessToken: await pageToken };
  };

  return {
    readInstagram: async (): Promise<SocialComment[]> => {
      const query = new URLSearchParams({
        fields: `id,username,caption,permalink,comments.limit(50){${REPLY_FIELDS},replies.limit(50){${REPLY_FIELDS}}}`,
        limit: String(POSTS_READ),
        access_token: credentials.accessToken,
      });
      const { data } = await graphCall(fetcher, `${base}/${credentials.igUserId}/media?${query}`, { method: "GET" }, instagramSchema);
      return data.flatMap((post) => (post.comments?.data ?? []).flatMap((comment) =>
        [{ ...comment, parent: null as string | null }, ...(comment.replies?.data ?? []).map((reply) => ({ ...reply, parent: comment.id }))].flatMap((item) => {
          const at = toIso(item.timestamp);
          return at ? [{
            platform: "instagram" as const,
            external_id: item.id,
            parent_external_id: item.parent,
            post_external_id: post.id,
            post_permalink: post.permalink ?? null,
            post_text: post.caption?.slice(0, 500) ?? null,
            author_name: item.username ?? null,
            is_own: Boolean(post.username && item.username === post.username),
            message: item.text,
            commented_at: at,
          }] : [];
        })));
    },
    readFacebook: async (): Promise<SocialComment[]> => {
      const page = await facebookPage();
      if (!page) return [];
      const query = new URLSearchParams({
        fields: "id,message,permalink_url,comments.filter(stream).limit(100){id,message,created_time,from{id,name},parent{id}}",
        limit: String(POSTS_READ),
        access_token: page.accessToken,
      });
      const { data } = await graphCall(fetcher, `${base}/${encodeURIComponent(page.pageId)}/published_posts?${query}`, { method: "GET" }, facebookSchema, "Facebook");
      return data.flatMap((post) => (post.comments?.data ?? []).flatMap((comment) => {
        const at = toIso(comment.created_time);
        return at ? [{
          platform: "facebook" as const,
          external_id: comment.id,
          parent_external_id: comment.parent?.id ?? null,
          post_external_id: post.id,
          post_permalink: post.permalink_url ?? null,
          post_text: post.message?.slice(0, 500) ?? null,
          author_name: comment.from?.name ?? null,
          is_own: comment.from?.id === page.pageId,
          message: comment.message,
          commented_at: at,
        }] : [];
      }));
    },
    /** Instagram only accepts a reply on a top-level comment: an answer to a reply goes to its parent. */
    reply: async (comment: Pick<SocialComment, "platform" | "external_id" | "parent_external_id">, message: string) => {
      let token = credentials.accessToken;
      let path = `${encodeURIComponent(comment.parent_external_id ?? comment.external_id)}/replies`;
      if (comment.platform === "facebook") {
        const page = await facebookPage();
        if (!page) throw new InstagramGraphError("FB_PAGE_ID absent : réponse impossible sur Facebook.", "auth");
        token = page.accessToken;
        path = `${encodeURIComponent(comment.external_id)}/comments`;
      }
      const result = await graphCall(fetcher, `${base}/${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: formBody({ message, access_token: token }),
      }, z.object({ id }).passthrough(), comment.platform === "facebook" ? "Facebook" : "Instagram");
      return result.id;
    },
  };
};

const queuedSchema = z.array(z.object({
  id: z.string().uuid(),
  platform: z.enum(["instagram", "facebook"]),
  external_id: z.string(),
  parent_external_id: z.string().nullable(),
  reply_text: z.string(),
}));

const call = async (supabase: SupabaseServiceConfig, query: string, init: { method?: string; body?: unknown; prefer?: string } = {}) => {
  const response = await fetch(`${supabase.supabaseUrl}/rest/v1/social_comments?${query}`, {
    method: init.method ?? "GET",
    headers: {
      apikey: supabase.supabaseServiceRoleKey,
      Authorization: `Bearer ${supabase.supabaseServiceRoleKey}`,
      "Content-Type": "application/json",
      ...(init.prefer ? { Prefer: init.prefer } : {}),
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`Social comments request failed (${response.status}).`);
  return init.prefer?.includes("return=representation") || !init.method ? response.json() : null;
};
const RETURN = "return=representation";
const patch = (supabase: SupabaseServiceConfig, query: string, body: Record<string, unknown>) => call(supabase, query, { method: "PATCH", body, prefer: RETURN });

const sendQueuedReplies = async (supabase: SupabaseServiceConfig, client: ReturnType<typeof createCommentsClient>, now: Date) => {
  const lost = encodeURIComponent(new Date(now.getTime() - SENDING_TIMEOUT_MS).toISOString());
  await patch(supabase, `reply_status=eq.sending&updated_at=lt.${lost}&select=id`, { reply_status: "failed", reply_error: LOST_REPLY_MESSAGE });

  const select = "select=id,platform,external_id,parent_external_id,reply_text";
  const queued = queuedSchema.parse(await call(supabase, `reply_status=eq.queued&order=created_at.asc&limit=${REPLIES_PER_TICK}&${select}`));
  let sent = 0;
  for (const { id: rowId } of queued) {
    // Claimed first: two ticks can never send the same reply, and the text sent is the one claimed.
    const [claimed] = queuedSchema.parse(await patch(supabase, `id=eq.${rowId}&reply_status=eq.queued&${select}`, { reply_status: "sending", reply_error: null }));
    if (!claimed) continue;
    try {
      const replyId = await client.reply(claimed, claimed.reply_text);
      await patch(supabase, `id=eq.${rowId}&select=id`, { reply_status: "sent", reply_external_id: replyId, replied_at: now.toISOString() });
      sent += 1;
    } catch (error) {
      const graph = error instanceof InstagramGraphError ? error : null;
      // Only a refusal proves that nothing went online.
      const refused = graph && graph.kind !== "transient";
      await patch(supabase, `id=eq.${rowId}&select=id`, { reply_status: "failed", reply_error: refused ? graph.message.slice(0, 500) : LOST_REPLY_MESSAGE });
    }
  }
  return sent;
};

/** One tick: send the queued replies, copy the latest comments, delete the old ones. Live mode only. */
export const runCommentsTick = async (supabase: SupabaseServiceConfig, now = new Date()) => {
  const credentials = getInstagramCredentials();
  if (!credentials || isInstagramPublishDryRun()) return null;
  const client = createCommentsClient(credentials);
  const errors: string[] = [];
  const attempt = async <T>(label: string, run: () => Promise<T>, fallback: T) => {
    try {
      return await run();
    } catch (error) {
      errors.push(`${label}: ${error instanceof Error ? error.message : "erreur"}`);
      return fallback;
    }
  };

  const sent = await attempt("replies", () => sendQueuedReplies(supabase, client, now), 0);
  const [instagram, facebook] = await Promise.all([
    attempt("instagram", client.readInstagram, []),
    attempt("facebook", client.readFacebook, []),
  ]);
  const oldest = now.getTime() - COMMENT_RETENTION_MS;
  const rows = [...instagram, ...facebook].filter((row) => Date.parse(row.commented_at) >= oldest);
  // Merges on (platform, external_id); the reply columns are not sent, so they are never overwritten.
  if (rows.length) await attempt("save", () => call(supabase, "on_conflict=platform,external_id", { method: "POST", body: rows, prefer: "resolution=merge-duplicates,return=minimal" }), null);
  await attempt("purge", () => call(supabase, `commented_at=lt.${encodeURIComponent(new Date(oldest).toISOString())}`, { method: "DELETE", prefer: "return=minimal" }), null);
  if (errors.length) console.error("Social comments tick:", errors.join(" | "));
  return { read: rows.length, sent, errors };
};
