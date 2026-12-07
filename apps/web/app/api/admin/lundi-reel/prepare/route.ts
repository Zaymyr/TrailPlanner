import { z } from "zod";

import { loadLundiForecast, loadLundiGhostNames, loadLundiRace, LundiUnavailable } from "../../../../../lib/lundi-reel/lundi-data";
import { buildLundiChapters, getLundiRaceLabel } from "../../../../../lib/lundi-reel/lundi-facts";
import { authorizeVideoAdmin, renderJson, renderJsonError } from "../../../../../lib/video-render-api";

const bodySchema = z.object({ raceId: z.string().uuid() });

/**
 * Chapters of « La course du lundi » for one format, from the catalogue alone: where and when,
 * the forecast when one exists, the D+ and the estimated time when the D+ is known. The terrain
 * chapter comes from the research route; the voice lines from the text route.
 */
export async function POST(request: Request) {
  const gate = await authorizeVideoAdmin(request);
  if (!gate.ok) return gate.response;
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return renderJsonError("Requête invalide.", 400);

  try {
    const race = await loadLundiRace(gate.value.supabase, parsed.data.raceId);
    const [ghostNames, weather] = await Promise.all([
      loadLundiGhostNames(gate.value.supabase, race).catch(() => [] as string[]),
      loadLundiForecast(gate.value.supabase, race.raceId),
    ]);
    const chapters = buildLundiChapters({ race, ghostNames, forecast: weather.forecast, terrain: null });
    const notes = [
      chapters.some((chapter) => chapter.id === "weather") ? null : `Pas de chapitre météo. ${weather.reason ?? "Prévision sans température à l’heure du départ."}`,
      race.elevationGainM ? null : "D+ inconnu : pas de chapitre dénivelé ni de temps estimé.",
    ].filter((note): note is string => note !== null);
    return renderJson({ race, raceLabel: getLundiRaceLabel(race), chapters, notes });
  } catch (error) {
    if (error instanceof LundiUnavailable) return renderJsonError(error.message, 422);
    console.error("Lundi reel prepare failed", error instanceof Error ? error.message : error);
    return renderJsonError("Préparation du reel impossible.", 502);
  }
}
