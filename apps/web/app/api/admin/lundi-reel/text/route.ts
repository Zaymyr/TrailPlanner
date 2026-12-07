import { z } from "zod";

import { loadLundiRace, LundiUnavailable } from "../../../../../lib/lundi-reel/lundi-data";
import { collectLundiAllowedNumbers } from "../../../../../lib/lundi-reel/lundi-facts";
import { lundiChapterSchema } from "../../../../../lib/lundi-reel/lundi-snapshot";
import { LUNDI_WRITER_NOT_CONFIGURED, writeLundiText } from "../../../../../lib/lundi-reel/lundi-writer";
import { authorizeVideoAdmin, renderJson, renderJsonError } from "../../../../../lib/video-render-api";

// Room for a draft and one low-effort revision.
export const maxDuration = 120;

const bodySchema = z.object({
  raceId: z.string().uuid(),
  chapters: z.array(lundiChapterSchema).min(3).max(7),
  terrainFacts: z.array(z.string().trim().min(1).max(300)).max(6).default([]),
  notes: z.string().max(600).nullable().optional(),
});

/** Voice lines, caption, hashtags and cover text of the reel, for the chapters as the admin set them. */
export async function POST(request: Request) {
  const gate = await authorizeVideoAdmin(request);
  if (!gate.ok) return gate.response;
  if (!process.env.ANTHROPIC_API_KEY) return renderJsonError(LUNDI_WRITER_NOT_CONFIGURED, 503);
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return renderJsonError(`Requête de texte invalide (${issue?.path.join(".") || "corps"} : ${issue?.message ?? "format"}).`, 400);
  }

  try {
    const race = await loadLundiRace(gate.value.supabase, parsed.data.raceId);
    const { chapters, terrainFacts, notes } = parsed.data;
    const result = await writeLundiText({ race, chapters, terrainFacts, notes, allowed: collectLundiAllowedNumbers(race, chapters) });
    if (!result.ok) return renderJsonError(result.message, result.status);
    return renderJson(result.value);
  } catch (error) {
    if (error instanceof LundiUnavailable) return renderJsonError(error.message, 422);
    console.error("Lundi reel text route failed", error instanceof Error ? error.message : error);
    return renderJsonError("Rédaction impossible.", 502);
  }
}
