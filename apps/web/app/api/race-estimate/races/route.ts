import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { checkRateLimit, withSecurityHeaders } from "../../../../lib/http";
import { getPublicRaces } from "../../../../lib/public-races";
import { searchEstimableRaces } from "../../../../lib/race-estimate-search";
import { getTodayInFrance } from "../../../../lib/race-landing-pages";

const querySchema = z.object({
  q: z.string().trim().max(80),
  offset: z.coerce.number().int().min(0).max(10_000),
});

const json = (body: unknown, status = 200) => withSecurityHeaders(NextResponse.json(body, { status }));

/**
 * Account-free list of the web-public races a tool can estimate, with or without a GPX, filtered
 * by the typed text and read page by page. It reads the cached public catalogue, never the
 * database directly.
 */
export async function GET(request: NextRequest) {
  const rateLimitKey = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const rateLimit = checkRateLimit(`race-estimate-search:${rateLimitKey}`, 120, 60_000);
  if (!rateLimit.allowed) return json({ message: "Too many requests." }, 429);

  const parsed = querySchema.safeParse({
    q: request.nextUrl.searchParams.get("q") ?? "",
    offset: request.nextUrl.searchParams.get("offset") ?? 0,
  });
  if (!parsed.success) return json({ message: "Invalid query." }, 400);

  const races = await getPublicRaces().catch(() => null);
  if (!races) return json({ message: "Race catalog temporarily unavailable." }, 503);
  return json(searchEstimableRaces(races, parsed.data.q, getTodayInFrance(), parsed.data.offset));
}
