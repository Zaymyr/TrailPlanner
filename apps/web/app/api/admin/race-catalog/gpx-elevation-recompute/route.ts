import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { auditBody, auditResponse, withAdminAudit } from "../../../../../lib/admin-audit-log";
import { parseGpx } from "../../../../../lib/gpx/parseGpx";
import {
  GPX_ELEVATION_RECOMPUTE_BATCH,
  gpxElevationRecomputeBodySchema,
  needsElevationUpdate,
  type GpxElevationChange,
} from "../../../../../lib/gpx-elevation-recompute";
import { withSecurityHeaders } from "../../../../../lib/http";
import { jsonError, requireAdminAuth, serviceHeaders } from "../../../../../lib/organizer";

/**
 * Recomputes the stored D+ / D- of every format that has a private GPX, with the current
 * `parseGpx` rule (2 m hysteresis since 2026-12-21). The GPX value always wins over the typed one.
 * Paginated by race id so each call stays well under the serverless timeout; the client loops on
 * `nextAfterId`. A dry run reads and computes but writes nothing. Each real change is returned (and
 * audited) with its previous values so the run can be reverted by hand.
 */

const raceSchema = z.object({
  id: z.string().uuid(),
  name: z.string().nullable().optional(),
  gpx_storage_path: z.string(),
  elevation_gain_m: z.coerce.number().nullable().optional(),
  elevation_loss_m: z.coerce.number().nullable().optional(),
});

async function postRoute(request: NextRequest) {
  const auth = await requireAdminAuth(request);
  if ("error" in auth) return auth.error;

  const parsedBody = gpxElevationRecomputeBodySchema.safeParse(await request.json().catch(() => ({})));
  if (!parsedBody.success) return jsonError("Paramètres invalides.", 400);
  const { dryRun, afterId } = parsedBody.data;
  const limit = parsedBody.data.limit ?? GPX_ELEVATION_RECOMPUTE_BATCH;
  const { serviceConfig } = auth;

  const filters = [
    "gpx_storage_path=not.is.null",
    afterId ? `id=gt.${afterId}` : null,
    "select=id,name,gpx_storage_path,elevation_gain_m,elevation_loss_m",
    "order=id.asc",
    `limit=${limit}`,
  ].filter(Boolean);
  const racesResponse = await fetch(`${serviceConfig.supabaseUrl}/rest/v1/races?${filters.join("&")}`, {
    headers: serviceHeaders(serviceConfig, ""),
    cache: "no-store",
  });
  if (!racesResponse.ok) return jsonError("Impossible de charger les formats avec GPX.", 502);
  const races = z.array(raceSchema).parse(await racesResponse.json());

  const changes: GpxElevationChange[] = [];
  const failures: Array<{ raceId: string; name: string | null; message: string }> = [];
  let unchanged = 0;
  let withoutElevation = 0;

  // Sequential on purpose: GPX downloads are a few hundred KB each and failures stay per format.
  for (const race of races) {
    const name = race.name ?? null;
    try {
      const gpxResponse = await fetch(`${serviceConfig.supabaseUrl}/storage/v1/object/race-gpx/${race.gpx_storage_path}`, {
        headers: serviceHeaders(serviceConfig, ""),
        cache: "no-store",
      });
      if (!gpxResponse.ok) throw new Error(`GPX illisible (HTTP ${gpxResponse.status})`);
      const parsed = parseGpx(await gpxResponse.text());
      if (!parsed.points.some((point) => point.ele !== null)) {
        withoutElevation += 1;
        continue;
      }

      const before = { gainM: race.elevation_gain_m ?? null, lossM: race.elevation_loss_m ?? null };
      const after = { gainM: parsed.stats.gainM, lossM: parsed.stats.lossM };
      if (!needsElevationUpdate(before, after)) {
        unchanged += 1;
        continue;
      }

      if (!dryRun) {
        const updateResponse = await fetch(`${serviceConfig.supabaseUrl}/rest/v1/races?id=eq.${race.id}`, {
          method: "PATCH",
          headers: { ...serviceHeaders(serviceConfig), Prefer: "return=minimal" },
          body: JSON.stringify({ elevation_gain_m: after.gainM, elevation_loss_m: after.lossM }),
          cache: "no-store",
        });
        if (!updateResponse.ok) throw new Error(`Mise à jour refusée (HTTP ${updateResponse.status})`);
      }
      changes.push({ raceId: race.id, name, before, after });
    } catch (error) {
      failures.push({ raceId: race.id, name, message: error instanceof Error ? error.message : "Erreur inconnue" });
    }
  }

  const lastRace = races[races.length - 1];
  return withSecurityHeaders(
    NextResponse.json(
      {
        dryRun,
        processed: races.length,
        changes,
        unchanged,
        withoutElevation,
        failures,
        nextAfterId: races.length === limit && lastRace ? lastRace.id : null,
      },
      { status: failures.length ? 207 : 200 }
    )
  );
}

const changeCount = (response: Record<string, unknown>) => (Array.isArray(response.changes) ? response.changes.length : 0);

export const POST = withAdminAudit(postRoute, {
  action: "maintenance.gpx-elevation-recompute",
  targetType: "system",
  targetId: () => "races-gpx-elevation",
  // A dry run, or a batch that changed nothing, leaves no audit line.
  skip: (context) => auditBody(context).dryRun !== false || changeCount(auditResponse(context)) === 0,
  summary: (context) => `Recalcul D+/D- depuis les GPX : ${changeCount(auditResponse(context))} format(s) mis à jour`,
  failed: (context) =>
    Array.isArray(auditResponse(context).failures) && (auditResponse(context).failures as unknown[]).length
      ? "Certains GPX n’ont pas pu être recalculés."
      : null,
  // Keeps every previous value so the run can be reverted by hand.
  after: (context) => ({ changes: auditResponse(context).changes, failures: auditResponse(context).failures }),
});
