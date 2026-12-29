import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { auditBody, withAdminAudit } from "../../../../../lib/admin-audit-log";
import { withSecurityHeaders } from "../../../../../lib/http";
import { jsonError, requireAdminAuth, serviceHeaders } from "../../../../../lib/organizer";
import { rankLinkCandidates, significantWords } from "../../../../../lib/season-request-link";

const EVENT_LIMIT = 60;
const requestRowSchema = z.object({ race_name: z.string(), location: z.string(), requested_date: z.string() });
const eventRowSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  location: z.string().nullable(),
  race_date: z.string().nullable(),
  races: z
    .array(z.object({
      race_date: z.string().nullable(),
      distance_km: z.union([z.number(), z.string()]).nullable(),
      is_live: z.boolean().nullable(),
    }))
    .nullable(),
});
const linkSchema = z.object({ requestId: z.coerce.number().int().positive(), eventId: z.string().uuid() });
const outcomeSchema = z.enum(["linked", "linked_without_distance", "no_season_race"]);

/** Characters with a meaning in a PostgREST filter are left out of a search. */
const cleanSearch = (value: string) => value.replace(/[%_*\\,()"]/g, " ").replace(/\s+/g, " ").trim().slice(0, 100);

/** Events of the catalog that may be the race a runner asked for, best match first. */
export async function GET(request: NextRequest) {
  const auth = await requireAdminAuth(request);
  if ("error" in auth) return auth.error;
  const requestId = z.coerce.number().int().positive().safeParse(request.nextUrl.searchParams.get("requestId"));
  if (!requestId.success) return jsonError("Demande invalide.", 400);
  const base = `${auth.serviceConfig.supabaseUrl}/rest/v1`;
  const init = { headers: serviceHeaders(auth.serviceConfig, ""), cache: "no-store" as const };

  const requestResponse = await fetch(
    `${base}/race_requests?id=eq.${requestId.data}&select=race_name,location,requested_date&limit=1`, init);
  const requestRows = z.array(requestRowSchema).safeParse(await requestResponse.json().catch(() => null));
  if (!requestResponse.ok || !requestRows.success) return jsonError("Impossible de lire la demande.", 502);
  const row = requestRows.data[0];
  if (!row) return jsonError("Demande introuvable.", 404);

  const search = cleanSearch(request.nextUrl.searchParams.get("search") ?? "");
  const words = search ? [search] : significantWords(row.race_name).slice(0, 4);
  if (words.length === 0) return withSecurityHeaders(NextResponse.json({ events: [] }));
  const params = new URLSearchParams({
    select: "id,name,location,race_date,races(race_date,distance_km,is_live)",
    is_live: "eq.true",
    or: `(${words.map((word) => `name.ilike.*${word}*`).join(",")})`,
    // The event was most often created for this request.
    order: "created_at.desc",
    limit: String(EVENT_LIMIT),
  });
  const eventsResponse = await fetch(`${base}/race_events?${params.toString()}`, init);
  const events = z.array(eventRowSchema).safeParse(await eventsResponse.json().catch(() => null));
  if (!eventsResponse.ok || !events.success) return jsonError("Impossible de chercher dans le catalogue.", 502);

  return withSecurityHeaders(NextResponse.json({
    events: rankLinkCandidates(events.data, {
      raceName: search || row.race_name,
      location: row.location,
      requestedDate: row.requested_date,
    }),
  }));
}

/** The race the runner typed becomes the catalog one; status and goal are kept. */
async function postRoute(request: NextRequest) {
  const auth = await requireAdminAuth(request);
  if ("error" in auth) return auth.error;
  const parsed = linkSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError("Demande ou course invalide.", 400);

  const response = await fetch(`${auth.serviceConfig.supabaseUrl}/rest/v1/rpc/link_season_race_request`, {
    method: "POST",
    headers: serviceHeaders(auth.serviceConfig),
    body: JSON.stringify({ p_request_id: parsed.data.requestId, p_event_id: parsed.data.eventId }),
    cache: "no-store",
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    if (payload?.code === "P0002") return jsonError("Cette course n’est pas visible dans le catalogue.", 409);
    console.error("Unable to link a season race request", payload);
    return jsonError("Impossible de relier la course.", 502);
  }
  const outcome = outcomeSchema.safeParse(payload);
  if (!outcome.success) return jsonError("Réponse inattendue.", 502);
  if (outcome.data === "no_season_race") return jsonError("Le coureur a retiré cette course de sa saison.", 409);
  return withSecurityHeaders(NextResponse.json({ outcome: outcome.data }));
}

export const POST = withAdminAudit(postRoute, {
  action: "race-request.link",
  targetType: "race-request",
  targetId: (c) => auditBody(c).requestId as number | undefined,
  summary: (c) => `Demande de course n° ${auditBody(c).requestId ?? "?"} reliée au catalogue`,
  after: (c) => ({ eventId: auditBody(c).eventId }),
});
