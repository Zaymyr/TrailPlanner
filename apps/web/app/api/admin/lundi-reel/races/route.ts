import { searchLundiRaces } from "../../../../../lib/lundi-reel/lundi-data";
import { authorizeVideoAdmin, renderJson, renderJsonError } from "../../../../../lib/video-render-api";

const parisToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());

/** Race picker of « La course du lundi »: upcoming live formats matching `?q=` (name or event name). */
export async function GET(request: Request) {
  const gate = await authorizeVideoAdmin(request);
  if (!gate.ok) return gate.response;
  const query = new URL(request.url).searchParams.get("q") ?? "";
  try {
    return renderJson({ races: await searchLundiRaces(gate.value.supabase, query.slice(0, 80), parisToday()) });
  } catch (error) {
    console.error("Lundi reel race search failed", error instanceof Error ? error.message : error);
    return renderJsonError("Recherche de course impossible.", 502);
  }
}
