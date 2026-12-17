import { adminRaceFavoritesResponseSchema, loadRaceFavoriteRows, summarizeRaceFavorites } from "../../../../lib/admin-race-favorites";
import { authorizeVideoAdmin, renderJson, renderJsonError } from "../../../../lib/video-render-api";

export const dynamic = "force-dynamic";

/** « Top courses en favoris » (/admin/analytics): favorites per event from `user_favorite_race_events`. Admin only. */
export async function GET(request: Request) {
  const gate = await authorizeVideoAdmin(request);
  if (!gate.ok) return gate.response;
  try {
    const rows = await loadRaceFavoriteRows(gate.value.supabase);
    return renderJson(adminRaceFavoritesResponseSchema.parse(summarizeRaceFavorites(rows)));
  } catch (error) {
    console.error("Admin race favorites failed", error instanceof Error ? error.message : error);
    return renderJsonError("Les favoris n’ont pas pu être chargés.", 502);
  }
}
