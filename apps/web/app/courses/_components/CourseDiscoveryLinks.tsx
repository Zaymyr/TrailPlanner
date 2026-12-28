import type { Route } from "next";
import Link from "next/link";

import { getPublicRaces } from "../../../lib/public-races";
import { buildLandingCrossLinks, getTodayInFrance } from "../../../lib/race-landing-pages";
import { LandingLinkLists } from "./LandingLinkLists";

type FeaturedLink = { href: string; label: string };

type CourseDiscoveryLinksProps = {
  title?: string;
  /** Extra links shown first, e.g. the event an article is about. */
  featured?: FeaturedLink[];
};

/**
 * Server-rendered internal links to the indexable distance, region and month
 * landing pages (same selection rules as /courses: upcoming formats, five
 * minimum). Used on the home page and blog articles so crawlers reach the
 * catalogue from every content page.
 */
export async function CourseDiscoveryLinks({ title = "Trouver ta course", featured = [] }: CourseDiscoveryLinksProps) {
  const races = await getPublicRaces().catch(() => []);
  const groups = buildLandingCrossLinks(races, getTodayInFrance()).filter((group) => group.links.length);

  if (!groups.length && !featured.length) return null;

  return (
    <nav aria-labelledby="course-discovery-heading" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <h2 id="course-discovery-heading" className="text-xl font-bold text-foreground sm:text-2xl">{title}</h2>
        <Link href={"/courses" as Route} className="inline-flex min-h-11 items-center justify-center rounded-xl bg-brand px-4 text-sm font-semibold text-brand-foreground transition hover:bg-brand-light">
          Chercher dans le calendrier
        </Link>
      </div>
      {featured.length ? (
        <ul className="divide-y divide-border rounded-2xl border border-border bg-card">
          {featured.map((link) => (
            <li key={link.href}>
              <Link href={link.href as Route} className="flex min-h-[3.25rem] items-center justify-between gap-3 px-4 text-sm font-semibold text-foreground transition hover:text-brand">
                {link.label}
                <span aria-hidden="true" className="text-lg text-brand">›</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
      <LandingLinkLists groups={groups} />
    </nav>
  );
}
