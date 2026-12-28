import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { getPublicRaces } from "../../lib/public-races";
import { buildLandingCrossLinks, getTodayInFrance } from "../../lib/race-landing-pages";
import { DEFAULT_SOCIAL_IMAGE, DEFAULT_SOCIAL_IMAGE_PATH, SITE_URL } from "../seo";
import { CatalogPage } from "./_components/CatalogPage";
import {
  getCatalogHref,
  getCatalogView,
  isCanonicalPaginationQuery,
  parseCatalogQuery,
  type CatalogSearchParams,
} from "./catalog-query";
import { getCatalogSelection } from "./catalog-selection";

export const revalidate = 900;

const baseMetadata: Metadata = {
  title: "Calendrier trail : courses, distances et dénivelés",
  description:
    "Découvre les courses de trail du calendrier Pace Yourself : dates, distances, dénivelés et lieux pour préparer ta prochaine course.",
  alternates: { canonical: "/courses" },
  openGraph: {
    title: "Calendrier des courses de trail",
    description: "Trouve une course et consulte sa distance, son dénivelé, sa date et son lieu.",
    url: new URL("/courses", SITE_URL),
    type: "website",
    images: [DEFAULT_SOCIAL_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: "Calendrier des courses de trail",
    images: [DEFAULT_SOCIAL_IMAGE_PATH],
    description: "Trouve une course et consulte sa distance, son dénivelé, sa date et son lieu.",
  },
};

export function generateMetadata({ searchParams }: { searchParams?: CatalogSearchParams }): Metadata {
  const query = parseCatalogQuery(searchParams);
  const isIndexableQuery = isCanonicalPaginationQuery(searchParams, query);
  const pageSuffix = query.page > 1 ? ` - page ${query.page}` : "";

  return {
    ...baseMetadata,
    title: `${String(baseMetadata.title)}${pageSuffix}`,
    alternates: { canonical: isIndexableQuery ? getCatalogHref(query, query.page) : "/courses" },
    robots: isIndexableQuery ? undefined : { index: false, follow: true },
  };
}

export default async function CoursesPage({ searchParams }: { searchParams?: CatalogSearchParams }) {
  const races = await getPublicRaces();
  const todayIso = getTodayInFrance();
  const query = parseCatalogQuery(searchParams);
  const view = getCatalogView(races, query, todayIso);
  if (query.page > view.totalPages) notFound();
  const selection = getCatalogSelection(view, view.filteredRaceCount);

  // The links keep the pages that exist only: upcoming formats, five minimum.
  return <CatalogPage view={view} selection={selection} links={buildLandingCrossLinks(races, todayIso, selection?.path)} />;
}
