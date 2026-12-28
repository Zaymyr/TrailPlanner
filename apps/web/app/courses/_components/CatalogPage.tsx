import type { Route } from "next";
import Link from "next/link";

import { getLandingPagePath, type LandingLinkGroup } from "../../../lib/race-landing-pages";
import { SITE_URL } from "../../seo";
import { getCatalogHref, type CatalogView } from "../catalog-query";
import type { CatalogSelection } from "../catalog-selection";
import { LandingLinkLists } from "./LandingLinkLists";
import { RaceCatalogFilter } from "./RaceCatalogFilter";

type CatalogPageProps = {
  view: CatalogView;
  /** Distance, region or month the page is about: its heading and breadcrumb. */
  selection: CatalogSelection | null;
  /** Set on the landing pages, which paginate under their own path. */
  landingPath?: string;
  links: LandingLinkGroup[];
};

const JsonLd = ({ data }: { data: unknown }) => (
  <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />
);

const buildItemList = (name: string, view: CatalogView) => ({
  "@context": "https://schema.org",
  "@type": "ItemList",
  name,
  numberOfItems: view.filteredRaceCount,
  itemListElement: view.matches.flatMap(({ group }) => group.races).map((race, index) => ({
    "@type": "ListItem",
    position: view.firstRacePosition + index,
    name: race.name,
    url: new URL(`/courses/${race.slug}`, SITE_URL).toString(),
  })),
});

const buildBreadcrumbList = (label: string, landingPath: string, page: number) => {
  const steps = [
    { name: "Accueil", path: "/" },
    { name: "Courses", path: "/courses" },
    { name: label, path: landingPath },
    ...(page > 1 ? [{ name: `Page ${page}`, path: getLandingPagePath(landingPath, page) }] : []),
  ];
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: steps.map(({ name, path }, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name,
      item: path === "/" ? SITE_URL : new URL(path, SITE_URL).toString(),
    })),
  };
};

/**
 * The one page of the race catalogue: `/courses` and every distance, region and month page.
 * Same search, same list and map, same way to the other selections, in the same place.
 */
export function CatalogPage({ view, selection, landingPath, links }: CatalogPageProps) {
  const heading = selection?.heading ?? "Trouve ta prochaine course de trail";

  return (
    <div className="mx-auto w-full max-w-6xl space-y-5 pb-10 sm:space-y-8 sm:pt-4 lg:px-2">
      {landingPath && selection ? <JsonLd data={buildBreadcrumbList(selection.label, landingPath, view.page)} /> : null}
      {view.display === "list" ? <JsonLd data={buildItemList(selection?.heading ?? "Catalogue des courses de trail", view)} /> : null}

      {selection ? (
        <nav aria-label="Fil d’Ariane" className="flex min-w-0 items-center gap-1.5 overflow-hidden whitespace-nowrap text-xs text-muted-foreground sm:text-sm">
          <Link className="shrink-0 hover:text-brand hover:underline" href="/">Accueil</Link>
          <span aria-hidden="true">/</span>
          <Link className="shrink-0 hover:text-brand hover:underline" href={"/courses" as Route}>Courses</Link>
          <span aria-hidden="true">/</span>
          {view.page > 1 ? (
            <>
              <Link className="truncate hover:text-brand hover:underline" href={(landingPath ?? getCatalogHref(view, 1)) as Route}>{selection.label}</Link>
              <span aria-hidden="true">/</span>
              <span aria-current="page" className="shrink-0 text-foreground">Page {view.page}</span>
            </>
          ) : (
            <span aria-current="page" className="truncate text-foreground">{selection.label}</span>
          )}
        </nav>
      ) : null}

      <header className="max-w-3xl space-y-2 sm:space-y-3">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand sm:text-sm">{selection?.eyebrow ?? "Calendrier trail"}</p>
        <h1 className="text-[1.75rem] font-bold leading-tight tracking-tight text-foreground sm:text-5xl">{heading}</h1>
        <p className="text-sm leading-6 text-muted-foreground sm:text-lg sm:leading-8">
          {selection?.intro ?? "Parcours, dénivelé, ravitos et ton temps estimé gratuitement sur chaque course."}
        </p>
      </header>

      <RaceCatalogFilter view={view} landingPath={landingPath} />

      <p className="text-xs text-muted-foreground sm:text-sm">Vérifie toujours les informations sur le site officiel avant de t’inscrire.</p>

      {links.some((group) => group.links.length) ? (
        <nav aria-labelledby="more-selections-heading" className="space-y-3">
          <h2 id="more-selections-heading" className="text-xl font-bold text-foreground sm:text-2xl">Explorer le calendrier</h2>
          <LandingLinkLists groups={links} />
        </nav>
      ) : null}

      <section aria-labelledby="race-plan-heading" className="rounded-2xl border border-border bg-card p-5 sm:p-6">
        <h2 id="race-plan-heading" className="text-xl font-bold text-foreground">Préparer ta prochaine course</h2>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground sm:text-base">
          Une fois ton format choisi, estime gratuitement ton temps puis construis ta stratégie d’allure, d’hydratation et de ravitaillement.
        </p>
        <Link href="/race-planner" className="mt-4 inline-flex min-h-11 items-center justify-center rounded-xl bg-brand px-4 text-sm font-semibold text-brand-foreground transition hover:bg-brand-light">
          Créer mon plan de course
        </Link>
      </section>
    </div>
  );
}
