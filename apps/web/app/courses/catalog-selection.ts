import type { Metadata } from "next";

import { getPublicRaces } from "../../lib/public-races";
import { distanceLandingPages, MIN_INDEXABLE_RACES } from "../../lib/race-discovery";
import {
  buildLandingCrossLinks,
  buildLandingDescription,
  buildLandingTitle,
  getFrenchRegionBySlug,
  getLandingPagePath,
  getLandingRaces,
  getMonthLandingPage,
  getTodayInFrance,
  monthLandingCopy,
  parseLandingPageSegments,
  regionLandingCopy,
} from "../../lib/race-landing-pages";
import { DEFAULT_SOCIAL_IMAGE, DEFAULT_SOCIAL_IMAGE_PATH, SITE_URL } from "../seo";
import { getCatalogView, parseCatalogQuery, type CatalogQuery, type CatalogSearchParams } from "./catalog-query";

export type CatalogSelection = {
  /** Landing page path, without pagination. */
  path: string;
  label: string;
  eyebrow: string;
  heading: string;
  intro: string;
  titleCandidates: string[];
};

/**
 * The distance, region or month page a search is about, when it asks for that one thing only.
 * The page and the search then share their heading, on the list and on the map. Null below five
 * formats, where the page does not exist.
 */
export const getCatalogSelection = (query: CatalogQuery, raceCount: number): CatalogSelection | null => {
  if (raceCount < MIN_INDEXABLE_RACES) return null;
  if (query.search || query.weekend || query.location || query.period !== "upcoming") return null;
  const distance = distanceLandingPages.find((page) => page.filter === query.distance);
  if ((distance ? 1 : 0) + query.regions.length + query.months.length !== 1) return null;

  if (distance) {
    return {
      path: `/courses/distances/${distance.slug}`,
      label: distance.shortLabel,
      eyebrow: "Calendrier par distance",
      heading: distance.title,
      intro: distance.description,
      titleCandidates: [`${distance.title} | Calendrier trail`, distance.title],
    };
  }

  // « Hors de France » has no page of its own.
  const region = getFrenchRegionBySlug(query.regions[0] ?? "");
  if (region) {
    const { description, ...copy } = regionLandingCopy(region, raceCount);
    return { ...copy, intro: description, path: `/courses/regions/${region.slug}`, label: region.label, eyebrow: "Calendrier par région" };
  }

  const month = getMonthLandingPage(query.months[0] ?? "");
  if (!month) return null;
  const { description, ...copy } = monthLandingCopy(month, raceCount);
  return {
    ...copy,
    intro: description,
    path: `/courses/mois/${month.slug}`,
    label: month.label.charAt(0).toUpperCase() + month.label.slice(1),
    eyebrow: "Calendrier par mois",
  };
};

/**
 * Data of a distance, region or month page: the `/courses` view of that single choice, limited to
 * dated upcoming formats. Null when the page does not exist (unknown value, too few formats, page out of range).
 */
export const loadLandingPage = async (choice: Pick<CatalogSearchParams, "distance" | "region" | "mois">, segments: string[] | undefined) => {
  const page = parseLandingPageSegments(segments);
  if (page === null) return null;
  const races = await getPublicRaces();
  const todayIso = getTodayInFrance();
  const view = getCatalogView(getLandingRaces(races, todayIso), { ...parseCatalogQuery(choice), page }, todayIso);
  const selection = getCatalogSelection(view, view.filteredRaceCount);
  if (!selection || page > view.totalPages) return null;
  return { view, selection, landingPath: selection.path, links: buildLandingCrossLinks(races, todayIso, selection.path) };
};

export const buildLandingMetadata = (landing: Awaited<ReturnType<typeof loadLandingPage>>): Metadata => {
  if (!landing) return { title: "Sélection de courses introuvable", robots: { index: false, follow: false } };
  const { selection, view } = landing;
  const canonicalPath = getLandingPagePath(selection.path, view.page);
  const title = buildLandingTitle(selection.titleCandidates, view.page);
  const description = buildLandingDescription(selection.intro, view.page);
  return {
    title,
    description,
    alternates: { canonical: canonicalPath },
    openGraph: { title, description, type: "website", url: new URL(canonicalPath, SITE_URL), images: [DEFAULT_SOCIAL_IMAGE] },
    twitter: { card: "summary_large_image", title, description, images: [DEFAULT_SOCIAL_IMAGE_PATH] },
  };
};
