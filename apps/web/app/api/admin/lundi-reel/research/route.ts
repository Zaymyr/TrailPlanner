import { z } from "zod";

import { loadLundiRace, LundiUnavailable } from "../../../../../lib/lundi-reel/lundi-data";
import { LUNDI_WRITER_NOT_CONFIGURED, researchLundiTerrain } from "../../../../../lib/lundi-reel/lundi-writer";
import { authorizeVideoAdmin, renderJson, renderJsonError } from "../../../../../lib/video-render-api";

// A few web searches, then one short structured call.
export const maxDuration = 300;

const bodySchema = z.object({ raceId: z.string().uuid() });

/** Web research of the terrain of one race (words only, with its sources), shown to the admin before use. */
export async function POST(request: Request) {
  const gate = await authorizeVideoAdmin(request);
  if (!gate.ok) return gate.response;
  if (!process.env.ANTHROPIC_API_KEY) return renderJsonError(LUNDI_WRITER_NOT_CONFIGURED, 503);
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return renderJsonError("Requête invalide.", 400);

  try {
    const race = await loadLundiRace(gate.value.supabase, parsed.data.raceId);
    const result = await researchLundiTerrain(race);
    if (!result.ok) return renderJsonError(result.message, result.status);
    return renderJson(result.value);
  } catch (error) {
    if (error instanceof LundiUnavailable) return renderJsonError(error.message, 422);
    console.error("Lundi reel research route failed", error instanceof Error ? error.message : error);
    return renderJsonError("Recherche impossible.", 502);
  }
}
