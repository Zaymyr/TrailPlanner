import { z } from "zod";

import { callServiceRpc, serviceRestHeaders } from "./admin-service-rest";
import type { SupabaseServiceConfig } from "./supabase";

/** One run removes at most this many files: a mistake upstream could never empty the bucket at once. */
export const PLAN_GPX_CLEANUP_BATCH = 50;

const orphanSchema = z.array(z.object({ storage_path: z.string().min(1), size_bytes: z.coerce.number() }));

export type PlanGpxCleanupResult = { deleted: number; freedBytes: number };

/**
 * Removes the private GPX copies whose plan no longer exists. `list_orphan_plan_gpx` decides (older than
 * 7 days, used by no plan). A failed run changes nothing in the database, so the next one tries again.
 */
export async function cleanOrphanPlanGpx(supabase: SupabaseServiceConfig): Promise<PlanGpxCleanupResult> {
  const orphans = orphanSchema.parse(await callServiceRpc(supabase, "list_orphan_plan_gpx", { p_limit: PLAN_GPX_CLEANUP_BATCH }));
  if (orphans.length === 0) return { deleted: 0, freedBytes: 0 };

  const response = await fetch(`${supabase.supabaseUrl}/storage/v1/object/plan-gpx`, {
    method: "DELETE",
    headers: serviceRestHeaders(supabase, { "Content-Type": "application/json" }),
    body: JSON.stringify({ prefixes: orphans.map((orphan) => orphan.storage_path) }),
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`Plan GPX deletion failed (${response.status}).`);
  return { deleted: orphans.length, freedBytes: orphans.reduce((total, orphan) => total + orphan.size_bytes, 0) };
}
