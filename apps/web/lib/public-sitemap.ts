import { HOME_PATH, RACE_PLANNER_PATH, SITE_URL } from "../app/seo";
import { getAllPostMetadata } from "./blog/posts";
import { isDemoRaceEventId } from "./demo-race";
import { getPublicRaces, type PublicRace } from "./public-races";
import { PUBLIC_TOOLS, TOOLS_HUB_PATH } from "./public-tools";
import {
  getIndexableDistanceLandingPages,
  getIndexableMonthPages,
  getIndexableRegionPages,
  getTodayInFrance,
  latestUpdatedAt,
} from "./race-landing-pages";
import { isThinRace } from "./race-seo-quality";

/**
 * One child sitemap per kind of page: Search Console reports the indexing
 * state per submitted sitemap, so each kind can be followed on its own.
 */
export const SITEMAP_SECTIONS = ["pages", "selections", "evenements", "formats"] as const;
export type SitemapSection = (typeof SITEMAP_SECTIONS)[number];

export type SitemapEntry = { url: string; lastModified?: string };

const toAbsoluteUrl = (path: string) => new URL(path, SITE_URL).toString();

export const getSitemapSectionPath = (section: SitemapSection) => `/sitemaps/${section}.xml`;

/** `formats.xml` -> `formats`; null for anything that is not a known child sitemap. */
export const parseSitemapSection = (fileName: string): SitemapSection | null =>
  SITEMAP_SECTIONS.find((section) => fileName === `${section}.xml`) ?? null;

const STATIC_PATHS = [
  HOME_PATH,
  RACE_PLANNER_PATH,
  "/blog",
  "/courses",
  TOOLS_HUB_PATH,
  ...PUBLIC_TOOLS.map((tool) => tool.path),
  "/calculateur-glucides-trail/integrer",
  "/a-propos",
  "/methodologie",
  "/coureurs",
  "/organisateurs",
  "/survol",
  "/livret-coureur",
  "/livret-supporter",
  "/premium",
  "/partenaires",
  "/en/partners",
  "/support",
];

const getPageEntries = async (): Promise<SitemapEntry[]> => {
  const entries = new Map<string, SitemapEntry>(
    STATIC_PATHS.map((path) => [toAbsoluteUrl(path), { url: toAbsoluteUrl(path) }]),
  );
  (await getAllPostMetadata()).forEach((post) => {
    const url = toAbsoluteUrl(post.canonicalPath);
    if (!entries.has(url)) entries.set(url, { url, lastModified: post.updatedAt ?? post.date ?? undefined });
  });
  return Array.from(entries.values());
};

/** First page of each selection only: the next pages stay crawlable through its pagination links. */
const getSelectionEntries = (races: PublicRace[], todayIso: string): SitemapEntry[] => {
  const entry = (path: string, matching: PublicRace[]): SitemapEntry => ({
    url: toAbsoluteUrl(path),
    lastModified: latestUpdatedAt(matching),
  });
  return [
    ...getIndexableDistanceLandingPages(races, todayIso).map(({ page, races: matching }) =>
      entry(`/courses/distances/${page.slug}`, matching)),
    ...getIndexableRegionPages(races, todayIso).map(({ region, races: matching }) =>
      entry(`/courses/regions/${region.slug}`, matching)),
    ...getIndexableMonthPages(races, todayIso).map(({ month, races: matching }) =>
      entry(`/courses/mois/${month.slug}`, matching)),
  ];
};

/**
 * Edition pages canonicalize to their permanent event hub: list the hub once
 * per event (latest update of any of its formats) and keep an edition URL only
 * for an event without a hub slug.
 */
const getEventEntries = (races: PublicRace[]): SitemapEntry[] => {
  const racesByPath = new Map<string, PublicRace[]>();
  races.forEach((race) => {
    const slug = race.eventSlug ?? race.eventEditionSlug;
    if (!slug) return;
    const path = `/courses/evenements/${slug}`;
    racesByPath.set(path, [...(racesByPath.get(path) ?? []), race]);
  });
  return Array.from(racesByPath, ([path, matching]) => ({
    url: toAbsoluteUrl(path),
    lastModified: latestUpdatedAt(matching),
  }));
};

/**
 * Thin catalogue races (no D+, no GPX, no aid station) are noindex: no course
 * URL. A finished format stays indexable but leaves the sitemap when its event
 * hub is listed, so Google's few visits go to the upcoming formats.
 */
const getFormatEntries = (races: PublicRace[], todayIso: string): SitemapEntry[] =>
  races
    .filter((race) => !isThinRace(race))
    .filter((race) => !race.eventSlug || !race.date || race.date.slice(0, 10) >= todayIso)
    .map((race) => ({ url: toAbsoluteUrl(`/courses/${race.slug}`), lastModified: race.updatedAt ?? undefined }));

export const getSitemapEntries = async (section: SitemapSection): Promise<SitemapEntry[]> => {
  if (section === "pages") return getPageEntries();
  // The Trail TST demo stays reachable for the printed QR codes but is noindex: keep it out.
  const races = (await getPublicRaces()).filter((race) => !isDemoRaceEventId(race.eventId));
  if (section === "evenements") return getEventEntries(races);
  const todayIso = getTodayInFrance();
  return section === "selections" ? getSelectionEntries(races, todayIso) : getFormatEntries(races, todayIso);
};

const escapeXml = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

const XML_DECLARATION = '<?xml version="1.0" encoding="UTF-8"?>';
const SITEMAP_NAMESPACE = "http://www.sitemaps.org/schemas/sitemap/0.9";

export const renderSitemapXml = (entries: SitemapEntry[]) => [
  XML_DECLARATION,
  `<urlset xmlns="${SITEMAP_NAMESPACE}">`,
  ...entries.map(({ url, lastModified }) =>
    `<url><loc>${escapeXml(url)}</loc>${lastModified ? `<lastmod>${escapeXml(lastModified)}</lastmod>` : ""}</url>`),
  "</urlset>",
].join("\n");

export const renderSitemapIndexXml = () => [
  XML_DECLARATION,
  `<sitemapindex xmlns="${SITEMAP_NAMESPACE}">`,
  ...SITEMAP_SECTIONS.map((section) =>
    `<sitemap><loc>${escapeXml(toAbsoluteUrl(getSitemapSectionPath(section)))}</loc></sitemap>`),
  "</sitemapindex>",
].join("\n");

export const xmlResponse = (body: string) =>
  new Response(body, { headers: { "Content-Type": "application/xml; charset=utf-8" } });
