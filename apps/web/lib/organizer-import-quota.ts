import "server-only";

import { z } from "zod";

import { serviceHeaders, type OrganizerAuth } from "./organizer";

/**
 * Daily allowance of assisted-import analyses: each one costs a model reading, so an account gets
 * three per rolling 24 hours. The count lives in `organizer_import_usage` and is taken atomically
 * by `claim_organizer_import_usage`; a failed analysis gives its slot back. Admins are exempt but
 * still recorded, which makes the same table the usage journal of the feature.
 */

export const ORGANIZER_IMPORT_DAILY_LIMIT = 3;

export type OrganizerImportQuota = {
  limit: number;
  used: number;
  remaining: number;
  /** When the oldest counted analysis leaves the 24 h window; null when nothing is counted. */
  resetsAt: string | null;
  exempt: boolean;
};

const quotaRowSchema = z.object({
  allowed: z.boolean().optional(),
  usageId: z.string().uuid().nullable().optional(),
  used: z.number().int().nonnegative(),
  limit: z.number().int().positive(),
  resetsAt: z.string().nullable(),
});

const toQuota = (row: z.infer<typeof quotaRowSchema>, exempt: boolean): OrganizerImportQuota => ({
  limit: row.limit,
  used: row.used,
  remaining: Math.max(0, row.limit - row.used),
  resetsAt: row.resetsAt,
  exempt,
});

const rpc = async (auth: Pick<OrganizerAuth, "serviceConfig">, name: string, payload: Record<string, unknown>) => {
  const response = await fetch(`${auth.serviceConfig.supabaseUrl}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: serviceHeaders(auth.serviceConfig),
    body: JSON.stringify(payload),
    cache: "no-store",
  });
  if (!response.ok) {
    console.error(`Unable to execute ${name}`, await response.text());
    return null;
  }
  return response.json().catch(() => null) as Promise<unknown>;
};

export async function getOrganizerImportQuota(auth: OrganizerAuth, exempt: boolean): Promise<OrganizerImportQuota | null> {
  const parsed = quotaRowSchema.safeParse(await rpc(auth, "organizer_import_quota_status", {
    p_user_id: auth.user.id,
    p_limit: ORGANIZER_IMPORT_DAILY_LIMIT,
  }));
  return parsed.success ? toQuota(parsed.data, exempt) : null;
}

export type OrganizerImportUsageClaim =
  | { status: "allowed"; usageId: string; quota: OrganizerImportQuota }
  | { status: "exhausted"; quota: OrganizerImportQuota }
  /** The allowance could not be checked: the analysis must not run. */
  | { status: "unavailable" };

export async function claimOrganizerImportUsage(
  auth: OrganizerAuth,
  input: { eventId: string; editionId: string; exempt: boolean; urlCount: number; documentCount: number }
): Promise<OrganizerImportUsageClaim> {
  const parsed = quotaRowSchema.safeParse(await rpc(auth, "claim_organizer_import_usage", {
    p_user_id: auth.user.id,
    p_event_id: input.eventId,
    p_edition_id: input.editionId,
    p_exempt: input.exempt,
    p_limit: ORGANIZER_IMPORT_DAILY_LIMIT,
    p_url_count: input.urlCount,
    p_document_count: input.documentCount,
  }));
  if (!parsed.success) return { status: "unavailable" };
  const quota = toQuota(parsed.data, input.exempt);
  if (!parsed.data.allowed || !parsed.data.usageId) return { status: "exhausted", quota };
  return { status: "allowed", usageId: parsed.data.usageId, quota };
}

export type OrganizerImportUsageOutcome = {
  /** "unassisted": formats were found without a model reading; like "failed", it does not count. */
  status: "completed" | "unassisted" | "failed";
  failureReason?: string | null;
  inputTokens?: number | null;
  outputTokens?: number | null;
  model?: string | null;
  formatsDetected?: number | null;
};

const patchUsage = async (auth: Pick<OrganizerAuth, "serviceConfig" | "user">, usageId: string, patch: Record<string, unknown>) => {
  const response = await fetch(
    `${auth.serviceConfig.supabaseUrl}/rest/v1/organizer_import_usage?id=eq.${usageId}&user_id=eq.${auth.user.id}`,
    { method: "PATCH", headers: serviceHeaders(auth.serviceConfig), body: JSON.stringify(patch), cache: "no-store" }
  ).catch(() => null);
  if (!response?.ok) console.error("Unable to update organizer import usage", usageId, response ? await response.text() : "network error");
  return Boolean(response?.ok);
};

/** Closes an analysis. A row left "started" (function killed mid-run) stops counting on its own after a few minutes. */
export const finishOrganizerImportUsage = (auth: OrganizerAuth, usageId: string, outcome: OrganizerImportUsageOutcome) =>
  patchUsage(auth, usageId, {
    status: outcome.status,
    failure_reason: outcome.failureReason?.slice(0, 300) ?? null,
    input_tokens: outcome.inputTokens ?? null,
    output_tokens: outcome.outputTokens ?? null,
    model: outcome.model ?? null,
    formats_detected: outcome.formatsDetected ?? null,
    finished_at: new Date().toISOString(),
  });

export const markOrganizerImportUsageApplied = (auth: OrganizerAuth, usageId: string) =>
  patchUsage(auth, usageId, { applied_at: new Date().toISOString() });
