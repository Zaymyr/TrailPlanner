import { z } from "zod";

import { withAdminAudit, auditBody, pickAuditFields } from "../../../../../lib/admin-audit-log";
import { createLundiItemRepository, refreshLundiPlan, toPublicLundiItems } from "../../../../../lib/lundi-reel/lundi-automation";
import { createLundiAutomationDeps } from "../../../../../lib/lundi-reel/lundi-generation";
import { createReelAutomationRepository } from "../../../../../lib/reel-automation";
import { parisToday } from "../../../../../lib/reel-planner";
import type { SupabaseServiceConfig } from "../../../../../lib/supabase";
import { authorizeVideoAdmin, renderJson, renderJsonError } from "../../../../../lib/video-render-api";

export const dynamic = "force-dynamic";
// Recomputing the Mondays reads the catalogue (a few hundred rows).
export const maxDuration = 60;

const load = async (supabase: SupabaseServiceConfig) => {
  const [settings, items] = await Promise.all([
    createReelAutomationRepository(supabase).getSettings(),
    createLundiItemRepository(supabase).list(),
  ]);
  return {
    enabled: settings.lundi_reel_enabled,
    autoPublish: settings.lundi_reel_auto_publish,
    items: toPublicLundiItems(items, settings),
  };
};

const refresh = async (supabase: SupabaseServiceConfig, request: Request) => {
  const deps = createLundiAutomationDeps(supabase, request);
  await refreshLundiPlan(deps, await deps.getSettings(), parisToday());
};

export async function GET(request: Request) {
  const gate = await authorizeVideoAdmin(request);
  if (!gate.ok) return gate.response;
  try {
    return renderJson(await load(gate.value.supabase));
  } catch (error) {
    console.error("Lundi reel automation read failed", error instanceof Error ? error.message : error);
    return renderJsonError("La course du lundi n’a pas pu être lue.", 502);
  }
}

const settingsSchema = z.object({
  enabled: z.boolean().optional(),
  autoPublish: z.boolean().optional(),
  /** Required to turn on publication without review: the admin confirmed the warning. */
  confirmAutoPublish: z.literal(true).optional(),
}).strict();

/**
 * The two switches of the series (stored with the reel automation settings). Publishing without
 * review needs the series on and an explicit confirmation; turning the series off turns it off too.
 */
async function patchRoute(request: Request) {
  const gate = await authorizeVideoAdmin(request);
  if (!gate.ok) return gate.response;
  const parsed = settingsSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return renderJsonError("Réglages invalides.", 400);
  const { supabase, userId } = gate.value;
  try {
    const repository = createReelAutomationRepository(supabase);
    const current = await repository.getSettings();
    const enabled = parsed.data.enabled ?? current.lundi_reel_enabled;
    let autoPublish = parsed.data.autoPublish ?? current.lundi_reel_auto_publish;
    if (parsed.data.autoPublish && !enabled) return renderJsonError("Active d’abord la série.", 409);
    if (!enabled) autoPublish = false;
    if (autoPublish && !current.lundi_reel_auto_publish && parsed.data.confirmAutoPublish !== true) {
      return renderJsonError("Confirme la publication sans relecture avant de l’activer.", 409);
    }
    await repository.updateSettings({ lundi_reel_enabled: enabled, lundi_reel_auto_publish: autoPublish, updated_by: userId });
    // The Mondays appear (or leave) at once instead of at the next hourly tick; a failure here is not one of the switch.
    await refresh(supabase, request).catch((error: unknown) => console.error("Lundi reel plan refresh failed", error instanceof Error ? error.message : error));
    return renderJson(await load(supabase));
  } catch (error) {
    console.error("Lundi reel settings failed", error instanceof Error ? error.message : error);
    return renderJsonError("Les réglages n’ont pas pu être enregistrés.", 502);
  }
}

/** « Recalculer »: recomputes the Mondays now (otherwise done by the hourly tick). Never generates anything. */
async function postRoute(request: Request) {
  const gate = await authorizeVideoAdmin(request);
  if (!gate.ok) return gate.response;
  const parsed = z.object({ action: z.literal("refresh") }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return renderJsonError("Action invalide.", 400);
  try {
    await refresh(gate.value.supabase, request);
    return renderJson(await load(gate.value.supabase));
  } catch (error) {
    console.error("Lundi reel refresh failed", error instanceof Error ? error.message : error);
    return renderJsonError("Le calendrier n’a pas pu être recalculé.", 502);
  }
}

export const PATCH = withAdminAudit(patchRoute, {
  action: "automation.lundi-reel-settings",
  targetType: "automation",
  targetId: () => "course-du-lundi",
  summary: "Réglages de « La course du lundi » modifiés",
  after: (c) => pickAuditFields(c.body, ["enabled", "autoPublish"]),
});

export const POST = withAdminAudit(postRoute, {
  action: "automation.lundi-reel-run",
  targetType: "automation",
  targetId: () => "course-du-lundi",
  summary: (c) => (auditBody(c).action === "refresh" ? "Calendrier de « La course du lundi » recalculé" : "Action sur « La course du lundi »"),
  after: (c) => pickAuditFields(c.body, ["action"]),
});
