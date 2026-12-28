import type { Route } from "next";
import Link from "next/link";

import type { PublicRace } from "../../../lib/public-races";
import { groupPublicRacesByEvent } from "../../../lib/race-discovery";
import { getIndexableMonthPages, getIndexableRegionPages } from "../../../lib/race-landing-pages";
import { DEFAULT_CATALOG_RADIUS_KM } from "../catalog-location";
import { getCatalogHref, parseCatalogQuery } from "../catalog-query";
import { EventRaceGroup, StandaloneRaceCard } from "./RaceCards";

export type OtherRacesLink = { href: string; label: string; count: number | null };

/** Where a visitor can go on searching from a course or an event: its region, its month, its surroundings. */
export const getOtherRacesLinks = (
  origin: Pick<PublicRace, "name" | "eventName" | "date" | "locationCity" | "regionSlug" | "latitude" | "longitude">,
  races: PublicRace[],
  todayIso: string,
): OtherRacesLink[] => {
  const links: OtherRacesLink[] = [];
  const region = getIndexableRegionPages(races, todayIso).find((page) => page.region.slug === origin.regionSlug);
  if (region) links.push({ href: `/courses/regions/${region.region.slug}`, label: `Trails ${region.region.inLabel}`, count: region.races.length });

  const month = getIndexableMonthPages(races, todayIso).find((page) => page.month.key === origin.date?.slice(0, 7));
  if (month) links.push({ href: `/courses/mois/${month.month.slug}`, label: `Trails en ${month.month.label}`, count: month.races.length });

  if (typeof origin.latitude === "number" && typeof origin.longitude === "number") {
    const location = {
      lat: Number(origin.latitude.toFixed(2)),
      lng: Number(origin.longitude.toFixed(2)),
      radiusKm: DEFAULT_CATALOG_RADIUS_KM,
      label: origin.locationCity ?? origin.eventName ?? origin.name,
    } as const;
    links.push({
      href: getCatalogHref({ ...parseCatalogQuery(), display: "map", location }, 1),
      label: `À moins de ${DEFAULT_CATALOG_RADIUS_KM} km, sur la carte`,
      count: null,
    });
  }
  return links;
};

/** End of every course and event page: the same cards as the catalogue, then the ways back into it. */
export function OtherRaces({ links, similarRaces = [] }: { links: OtherRacesLink[]; similarRaces?: PublicRace[] }) {
  if (!links.length && !similarRaces.length) return null;

  return (
    <section id="a-decouvrir" className="-mx-4 scroll-mt-16 space-y-4 bg-muted/60 px-4 py-5 sm:mx-0 sm:rounded-2xl sm:p-8" aria-labelledby="discover-more-heading">
      <h2 id="discover-more-heading" className="text-xl font-bold text-foreground sm:text-2xl">Autres courses</h2>
      {similarRaces.length ? (
        <div className="space-y-2">
          <h3 id="similar-races-heading" className="text-sm font-semibold text-muted-foreground">De distance similaire</h3>
          <ul aria-labelledby="similar-races-heading" className="-mx-4 flex snap-x snap-mandatory scroll-px-4 items-start gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:scroll-px-0 sm:px-0 [&::-webkit-scrollbar]:hidden">
            {similarRaces.map((race) => (
              <li key={race.id} className="w-[17.5rem] shrink-0 snap-start sm:w-auto sm:min-w-0 sm:flex-1">
                {race.eventId && race.eventName
                  ? <EventRaceGroup group={groupPublicRacesByEvent([race])[0]} />
                  : <StandaloneRaceCard race={race} />}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {links.length ? (
        <ul className="divide-y divide-border rounded-2xl border border-border bg-card">
          {links.map((link) => (
            <li key={link.href}>
              <Link
                href={link.href as Route}
                // A search is a view of the catalogue, not a page to crawl or to load before it is asked for.
                rel={link.count === null ? "nofollow" : undefined}
                prefetch={link.count === null ? false : undefined}
                className="flex min-h-[3.25rem] items-center gap-3 px-4 text-sm font-semibold text-foreground transition hover:text-brand"
              >
                <span className="min-w-0 flex-1">{link.label}</span>
                {link.count !== null ? <span className="shrink-0 text-xs font-normal text-muted-foreground">{link.count} courses</span> : null}
                <span aria-hidden="true" className="text-lg text-brand">›</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
