import { getAllPostMetadata } from "../../lib/blog/posts";
import { getPublicRaces, PUBLIC_RACES_REVALIDATE_SECONDS } from "../../lib/public-races";
import { getTodayInFrance } from "../../lib/race-landing-pages";
import { SITE_URL } from "../seo";
import { buildLlmsTxt } from "./llms-content";

export const revalidate = PUBLIC_RACES_REVALIDATE_SECONDS;

export async function GET() {
  const [races, posts] = await Promise.all([getPublicRaces(), getAllPostMetadata()]);
  const body = buildLlmsTxt({ siteUrl: SITE_URL, races, posts, todayIso: getTodayInFrance() });
  return new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
