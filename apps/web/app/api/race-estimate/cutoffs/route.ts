import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { FLAT_PACE_MAX, FLAT_PACE_MIN } from "../../../(planner)/race-planner/utils/quick-estimate";
import { CUTOFF_LIMIT, buildCutoffPlan } from "../../../../lib/cutoff-calculator";
import { checkRateLimit, withSecurityHeaders } from "../../../../lib/http";
import { getPublicRaceDetail } from "../../../../lib/public-race-detail";
import { getPublicRaces } from "../../../../lib/public-races";
import { readPublishedCutoffs } from "../../../../lib/race-cutoffs";
import { toQuickEstimateCourse } from "../../../../lib/race-estimate-course";

const raceIdSchema = z.string().uuid();
const bodySchema = z.object({
  catalogRaceId: raceIdSchema,
  flatPaceMinPerKm: z.number().min(FLAT_PACE_MIN).max(FLAT_PACE_MAX),
  cutoffs: z
    .array(z.object({ distanceKm: z.number().positive().max(1000), limitMinutes: z.number().int().positive().max(10_000) }))
    .min(1)
    // The intermediate ones, then the finish.
    .max(CUTOFF_LIMIT + 1),
});

const json = (body: unknown, status = 200) => withSecurityHeaders(NextResponse.json(body, { status }));

const isRateLimited = (request: NextRequest, scope: string, limit: number) => {
  const key = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  return !checkRateLimit(`race-cutoffs-${scope}:${key}`, limit, 60_000).allowed;
};

/** Detail of a web-public race, or the answer to send back. */
async function loadRace(raceId: string) {
  const races = await getPublicRaces().catch(() => null);
  if (!races) return { response: json({ message: "Race catalog temporarily unavailable." }, 503) };
  const race = races.find((candidate) => candidate.id === raceId);
  const detail = race ? await getPublicRaceDetail(race) : null;
  return detail ? { detail } : { response: json({ message: "Race not found." }, 404) };
}

/** Start and cutoffs already published on the course page, to fill the cutoff calculator. */
export async function GET(request: NextRequest) {
  if (isRateLimited(request, "read", 60)) return json({ message: "Too many requests." }, 429);
  const raceId = raceIdSchema.safeParse(request.nextUrl.searchParams.get("raceId"));
  if (!raceId.success) return json({ message: "Invalid request." }, 400);

  const { detail, response } = await loadRace(raceId.data);
  return detail ? json(readPublishedCutoffs(detail)) : response;
}

/**
 * Margins of one runner at the cutoffs sent, on the real profile of a catalogue race. Only
 * passage times leave the server: the private GPX and its preview points stay here.
 */
export async function POST(request: NextRequest) {
  if (isRateLimited(request, "plan", 20)) return json({ message: "Too many requests." }, 429);
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return json({ message: "Invalid request." }, 400);
  const { catalogRaceId, flatPaceMinPerKm, cutoffs } = parsed.data;

  const { detail, response } = await loadRace(catalogRaceId);
  if (!detail) return response;
  const plan = buildCutoffPlan(toQuickEstimateCourse(detail), flatPaceMinPerKm, cutoffs);
  return plan ? json(plan) : json({ message: "This race cannot be estimated yet." }, 422);
}
