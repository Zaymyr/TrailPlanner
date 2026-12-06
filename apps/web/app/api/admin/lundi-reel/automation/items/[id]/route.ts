import { z } from "zod";

import { withAdminAudit, auditBody, pickAuditFields } from "../../../../../../../lib/admin-audit-log";
import { createLundiItemRepository, refreshLundiPlan } from "../../../../../../../lib/lundi-reel/lundi-automation";
import { createLundiAutomationDeps, describeLundiPin } from "../../../../../../../lib/lundi-reel/lundi-generation";
import { parisToday } from "../../../../../../../lib/reel-planner";
import { authorizeVideoAdmin, renderJson, renderJsonError } from "../../../../../../../lib/video-render-api";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const paramsSchema = z.object({ id: z.string().uuid() });
const actionSchema = z.union([
  z.object({ action: z.enum(["exclude", "include", "unpin"]) }),
  z.object({ action: z.literal("pin"), raceId: z.string().uuid() }),
]);

// Not while a step runs: planned, automatic skips, failed, or paused between steps.
const IDLE = "or=(status.in.(planned,failed),and(status.eq.skipped,reason.in.(too_late,no_candidate,occupied,duplicate,ineligible)),and(status.eq.generating,locked_until.is.null))";
const IDLE_OR_EXCLUDED = "or=(status.in.(planned,failed),status.eq.skipped,and(status.eq.generating,locked_until.is.null))";
const RESET = { status: "planned", reason: null, step: null, attempts: 0, error: null, work: null, locked_until: null };

/**
 * « Exclure » skips the Monday for good, « Rétablir » plans it again; « Changer de course » puts the
 * race the admin chose on the slot (`pinned`: the planner then keeps it, and it is generated even
 * inside the lead time), « Choix automatique » hands the slot back to the planner.
 */
async function patchRoute(request: Request, context: { params: { id: string } }) {
  const params = paramsSchema.safeParse(context.params);
  if (!params.success) return renderJsonError("Élément invalide.", 400);
  const gate = await authorizeVideoAdmin(request);
  if (!gate.ok) return gate.response;
  const parsed = actionSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return renderJsonError("Action invalide.", 400);
  const { supabase } = gate.value;
  const action = parsed.data;
  try {
    const items = createLundiItemRepository(supabase);
    let updated;
    if (action.action === "exclude") {
      updated = await items.update(params.data.id, { status: "skipped", reason: "excluded", step: null, locked_until: null, error: null }, IDLE);
    } else if (action.action === "include") {
      updated = await items.update(params.data.id, RESET, "status=eq.skipped&reason=eq.excluded");
    } else if (action.action === "unpin") {
      updated = await items.update(params.data.id, { ...RESET, pinned: false }, `pinned=eq.true&${IDLE_OR_EXCLUDED}`);
    } else if ("raceId" in action) {
      const item = await items.get(params.data.id);
      if (!item) return renderJsonError("Créneau introuvable.", 404);
      if (item.planned_publish_date < parisToday()) return renderJsonError("Ce lundi est passé.", 409);
      const pin = await describeLundiPin(supabase, action.raceId, item.planned_publish_date);
      if (!pin.ok) return renderJsonError(pin.message, 422);
      updated = await items.update(params.data.id, { ...RESET, race_id: action.raceId, edition_key: pin.editionKey, pinned: true }, IDLE_OR_EXCLUDED);
    }
    if (!updated) return renderJsonError("Ce créneau est en cours ou a changé : recharge la page.", 409);
    if (action.action !== "exclude") {
      // The planner decides at once (a race for a slot handed back, « occupied » for a taken day).
      const deps = createLundiAutomationDeps(supabase, request);
      await refreshLundiPlan(deps, await deps.getSettings(), parisToday()).catch((error: unknown) => console.error("Lundi reel plan refresh failed", error instanceof Error ? error.message : error));
    }
    return renderJson({ item: { id: updated.id, status: updated.status, reason: updated.reason } });
  } catch (error) {
    console.error("Lundi reel item update failed", error instanceof Error ? error.message : error);
    return renderJsonError("Le créneau n’a pas pu être modifié.", 502);
  }
}

const SUMMARY: Record<string, string> = {
  exclude: "Lundi exclu de « La course du lundi »",
  include: "Lundi rétabli dans « La course du lundi »",
  pin: "Course d’un lundi choisie à la main",
  unpin: "Course d’un lundi rendue au choix automatique",
};

export const PATCH = withAdminAudit(patchRoute, {
  action: "automation.lundi-reel-item",
  targetType: "automation",
  targetId: (c) => c.params.id,
  summary: (c) => SUMMARY[String(auditBody(c).action)] ?? "Créneau de « La course du lundi » modifié",
  after: (c) => pickAuditFields(c.body, ["action", "raceId"]),
});
