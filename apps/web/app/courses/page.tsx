import type { Metadata } from "next";
import type { Route } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { getPublicRaces } from "../../lib/public-races";
import { buildLandingCrossLinks, getTodayInFrance, type LandingLinkGroup } from "../../lib/race-landing-pages";
import { DEFAULT_SOCIAL_IMAGE, DEFAULT_SOCIAL_IMAGE_PATH, SITE_URL } from "../seo";
import { RaceCatalogFilter } from "./_components/RaceCatalogFilter";
import {
  getCatalogHref,
  getCatalogView,
  isCanonicalPaginationQuery,
  parseCatalogQuery,
  type CatalogSearchParams,
} from "./catalog-query";

export const revalidate = 900;

const baseMetadata: Metadata = {
  title: "Calendrier trail : courses, distances et dénivelés",
  description:
    "Découvrez les courses de trail du calendrier Pace Yourself : dates, distances, dénivelés et lieux pour préparer votre prochaine course.",
  alternates: { canonical: "/courses" },
  openGraph: {
    title: "Calendrier des courses de trail",
    description: "Trouvez une course et consultez sa distance, son dénivelé, sa date et son lieu.",
    url: new URL("/courses", SITE_URL),
    type: "website",
    images: [DEFAULT_SOCIAL_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: "Calendrier des courses de trail",
    images: [DEFAULT_SOCIAL_IMAGE_PATH],
    description: "Trouvez une course et consultez sa distance, son dénivelé, sa date et son lieu.",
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

function SelectionPills({ links }: { links: LandingLinkGroup["links"] }) {
  return (
    <ul className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
      {links.map((link) => (
        <li key={link.href} className="shrink-0">
          <Link
            href={link.href as Route}
            className="inline-flex min-h-10 items-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-semibold text-foreground transition hover:border-brand-border hover:bg-brand-surface"
          >
            {link.label}
            <span className="rounded-full bg-brand-surface px-2 text-xs text-brand">{link.count}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Closed list of landing pages. Native <details>: the links stay in the server HTML for crawlers. */
function SelectionList({ group }: { group: LandingLinkGroup }) {
  return (
    <details className="group/list rounded-2xl border border-border bg-card">
      <summary className="flex min-h-[3.25rem] cursor-pointer list-none items-center gap-3 rounded-2xl px-4 text-sm font-semibold text-foreground hover:bg-brand-surface/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
        <h3 className="flex-1">{group.heading}</h3>
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open/list:rotate-180">
          <path d="m5 7.5 5 5 5-5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </summary>
      <ul className="divide-y divide-border border-t border-border">
        {group.links.map((link) => (
          <li key={link.href}>
            <Link href={link.href as Route} className="flex min-h-11 items-center justify-between gap-3 px-4 text-sm text-foreground hover:bg-brand-surface hover:text-brand">
              {link.label}
              <span className="text-xs text-muted-foreground">{link.count} courses</span>
            </Link>
          </li>
        ))}
      </ul>
    </details>
  );
}

export default async function CoursesPage({ searchParams }: { searchParams?: CatalogSearchParams }) {
  const races = await getPublicRaces();
  const todayIso = getTodayInFrance();
  // Distance, region and month selections (upcoming formats only, five minimum).
  const selectionGroups = buildLandingCrossLinks(races, todayIso).filter((group) => group.links.length);
  const query = parseCatalogQuery(searchParams);
  const catalogView = getCatalogView(races, query, todayIso);
  if (query.page > catalogView.totalPages) notFound();
  const visibleRaces = catalogView.matches.flatMap(({ group }) => group.races);
  const itemListData = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Catalogue des courses de trail",
    numberOfItems: catalogView.filteredRaceCount,
    itemListElement: visibleRaces.map((race, index) => ({
      "@type": "ListItem",
      position: catalogView.firstRacePosition + index,
      name: race.name,
      url: new URL(`/courses/${race.slug}`, SITE_URL).toString(),
    })),
  };

  return (
    <div className="mx-auto w-full max-w-6xl space-y-5 pb-6 sm:space-y-8 sm:pt-4 lg:px-2">
      {catalogView.display === "list" ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(itemListData).replace(/</g, "\\u003c") }}
        />
      ) : null}
      <header className="max-w-3xl space-y-2 sm:space-y-3">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand sm:text-sm">Calendrier trail</p>
        <h1 className="text-[1.75rem] font-bold leading-tight tracking-tight text-foreground sm:text-5xl">
          Trouve ta prochaine course de trail
        </h1>
        <p className="text-sm leading-6 text-muted-foreground sm:text-lg sm:leading-8">
          Parcours, dénivelé, ravitos et ton temps estimé gratuitement sur chaque course.
        </p>
      </header>

      {selectionGroups.slice(0, 1).map((group) => (
        <nav key={group.heading} aria-labelledby="distance-selections-heading" className="space-y-2">
          <h2 id="distance-selections-heading" className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Explorer {group.heading.toLowerCase()}
          </h2>
          <SelectionPills links={group.links} />
        </nav>
      ))}

      <RaceCatalogFilter view={catalogView} />

      {selectionGroups.length > 1 ? (
        <section aria-labelledby="more-selections-heading" className="space-y-3">
          <h2 id="more-selections-heading" className="text-xl font-bold text-foreground sm:text-2xl">Explorer le calendrier</h2>
          <div className="grid items-start gap-3 md:grid-cols-2">
            {selectionGroups.slice(1).map((group) => <SelectionList key={group.heading} group={group} />)}
          </div>
        </section>
      ) : null}
    </div>
  );
}
