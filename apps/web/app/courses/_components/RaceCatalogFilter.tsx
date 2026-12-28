import type { Route } from "next";
import Link from "next/link";

import { getLandingPagePath } from "../../../lib/race-landing-pages";
import { CATALOG_RADII_KM, OWN_POSITION_LABEL } from "../catalog-location";
import { getMonthSlug } from "../catalog-choices";
import { getCatalogHref, parseCatalogQuery, type CatalogDisplay, type CatalogView } from "../catalog-query";
import { getInitialMapView, getMapPlaces } from "./catalog-map";
import { CatalogDateField, CatalogRegionField } from "./CatalogChoiceFields";
import { CatalogLocationField } from "./CatalogLocationField";
import { CatalogMap } from "./CatalogMap";
import { EventRaceGroup, StandaloneRaceCard } from "./RaceCards";

type RaceCatalogFilterProps = {
  view: CatalogView;
  /** Path of a distance, region or month page: its list paginates there. Any new search goes to `/courses`. */
  landingPath?: string;
};

const fieldClassName =
  "h-11 w-full rounded-xl border border-border bg-background px-3 text-sm font-normal text-foreground outline-none transition focus:border-brand-border focus:ring-2 focus:ring-ring/30";

const pluralize = (count: number, singular: string, plural = `${singular}s`) => `${count} ${count === 1 ? singular : plural}`;

/** What a « near me » search shows, what its distances mean, and which events it (or the map) leaves out. */
function LocationSummary({ view }: { view: CatalogView }) {
  const { location, unlocatedCount } = view;
  const isOwnPosition = !location?.label || location.label === OWN_POSITION_LABEL;
  const notes = [
    location ? "Distances à vol d’oiseau, jusqu’à la commune de l’événement (positions : geo.api.gouv.fr, GeoNames)." : null,
    !location && view.display === "map" ? "Chaque point est placé au centre de la commune, pas sur la ligne de départ." : null,
    unlocatedCount
      ? `${pluralize(unlocatedCount, "événement sans position n’est pas affiché", "événements sans position ne sont pas affichés")}.`
      : null,
  ].filter(Boolean);
  if (!notes.length) return null;

  return (
    <div className="space-y-1 text-sm text-muted-foreground">
      {location ? (
        <p>
          <span className="font-semibold text-foreground">{isOwnPosition ? "Ta position" : location.label}</span> et {location.radiusKm} km à la ronde
          {view.display === "list" ? ", du plus proche au plus loin" : null}.{" "}
          <Link href={getCatalogHref({ ...view, location: null }, 1) as Route} className="font-semibold text-brand hover:underline">Voir partout</Link>
        </p>
      ) : null}
      <p className="text-xs">{notes.join(" ")}</p>
    </div>
  );
}

const DISPLAYS: Array<{ value: CatalogDisplay; label: string; icon: string }> = [
  { value: "list", label: "Liste", icon: "M3 5h14M3 10h14M3 15h14" },
  { value: "map", label: "Carte", icon: "m2.5 5 5-2 5 2 5-2v12l-5 2-5-2-5 2zM7.5 3v12M12.5 5v12" },
];

function DisplaySwitch({ view, landingPath }: RaceCatalogFilterProps) {
  return (
    <nav aria-label="Affichage des courses" className="flex shrink-0 rounded-xl border border-border bg-card p-0.5">
      {DISPLAYS.map(({ value, label, icon }) => {
        const isCurrent = view.display === value;
        return (
          <Link
            key={value}
            href={(value === "list" && landingPath ? landingPath : getCatalogHref({ ...view, display: value }, 1)) as Route}
            aria-current={isCurrent ? "true" : undefined}
            // The map is a view of the same results: not a page to crawl, nor to load before it is asked for.
            rel={value === "map" ? "nofollow" : undefined}
            prefetch={false}
            scroll={false}
            className={`inline-flex min-h-10 items-center gap-1.5 rounded-[0.6rem] px-3 text-sm font-semibold transition ${isCurrent ? "bg-brand text-brand-foreground" : "text-muted-foreground hover:text-brand"}`}
          >
            <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-4 w-4 shrink-0"><path d={icon} /></svg>
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

function MapResults({ view }: { view: CatalogView }) {
  const places = getMapPlaces(view.matches);
  const { bounds, outsideCount } = getInitialMapView(places);
  return (
    <div className="space-y-2">
      {/* A new search opens a new map: Leaflet only frames its results once. */}
      <CatalogMap key={getCatalogHref(view, 1)} places={places} bounds={bounds} location={view.location} />
      {outsideCount && !view.location ? (
        <p className="text-xs text-muted-foreground">
          {pluralize(outsideCount, "événement est", "événements sont")} plus loin, hors de France métropolitaine : dézoome la carte pour {outsideCount === 1 ? "le" : "les"} voir.
        </p>
      ) : null}
    </div>
  );
}

function ListResults({ view, landingPath }: RaceCatalogFilterProps) {
  const getPageHref = (page: number) => (landingPath ? getLandingPagePath(landingPath, page) : getCatalogHref(view, page)) as Route;
  const eventMatches = view.matches.filter(({ group }) => Boolean(group.eventId && group.eventName));
  const standaloneRaces = view.matches.filter(({ group }) => !group.eventId || !group.eventName).flatMap(({ group }) => group.races);

  return (
    <div className="space-y-5">
      {eventMatches.length ? (
        <div className="grid items-start gap-3 md:grid-cols-2 xl:grid-cols-3">
          {eventMatches.map(({ group, distanceKm }) => <EventRaceGroup key={group.key} group={group} distanceKm={distanceKm} />)}
        </div>
      ) : null}
      {standaloneRaces.length ? (
        <section aria-labelledby="standalone-races-heading" className="space-y-3">
          <h3 id="standalone-races-heading" className="text-lg font-bold text-foreground">Autres courses</h3>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{standaloneRaces.map((race) => <StandaloneRaceCard key={race.id} race={race} />)}</div>
        </section>
      ) : null}
      {view.totalPages > 1 ? (
        <nav aria-label="Pagination du catalogue" className="flex items-center justify-between gap-3 pt-1">
          {view.page > 1 ? <Link href={getPageHref(view.page - 1)} rel="prev" className="inline-flex min-h-11 items-center rounded-xl border border-border px-4 text-sm font-semibold text-foreground hover:bg-brand-surface">← Précédente</Link> : <span />}
          <span className="text-sm text-muted-foreground">Page {view.page} / {view.totalPages}</span>
          {view.page < view.totalPages ? <Link href={getPageHref(view.page + 1)} rel="next" className="inline-flex min-h-11 items-center rounded-xl border border-border px-4 text-sm font-semibold text-foreground hover:bg-brand-surface">Suivante →</Link> : <span />}
        </nav>
      ) : null}
    </div>
  );
}

function EmptyResults({ view }: { view: CatalogView }) {
  const { location } = view;
  const widerRadius = location ? CATALOG_RADII_KM.find((radius) => radius > location.radiusKm) : undefined;
  const linkClassName = "inline-flex min-h-11 items-center font-semibold text-brand hover:underline";
  return (
    <div className="space-y-3 rounded-2xl border border-border bg-card p-6 text-center text-muted-foreground">
      <p>{location ? `Aucune course ne correspond à ces filtres à moins de ${location.radiusKm} km.` : "Aucune course ne correspond à ces filtres."}</p>
      <p className="flex flex-wrap justify-center gap-x-6">
        {location && widerRadius ? (
          <Link href={getCatalogHref({ ...view, location: { ...location, radiusKm: widerRadius } }, 1) as Route} className={linkClassName}>Chercher à {widerRadius} km</Link>
        ) : null}
        <Link href="/courses" className={linkClassName}>Réinitialiser les filtres</Link>
      </p>
    </div>
  );
}

export function RaceCatalogFilter({ view, landingPath }: RaceCatalogFilterProps) {
  const { location } = view;
  // Page 1 without any filter is the reset link itself.
  const resetHref = getCatalogHref({ ...parseCatalogQuery(), display: view.display }, 1) as Route;
  const currentHref = getCatalogHref(view, view.page);

  return (
    <section aria-labelledby="race-catalog-heading" className="space-y-4">
      <form
        action="/courses"
        method="get"
        role="search"
        // Above the results: the lists and the sticky form must cover the cards and the map.
        // Two rows are only worth keeping on screen when it is tall enough.
        className="relative z-10 grid grid-cols-2 gap-2 rounded-2xl border border-border bg-card/95 p-3 shadow-sm backdrop-blur lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto_auto] lg:items-end lg:gap-3 lg:p-4 lg:[@media(min-height:900px)]:sticky lg:[@media(min-height:900px)]:top-2"
      >
        <label className="col-span-2 space-y-1 text-xs font-medium text-muted-foreground">
          Course ou lieu
          <input name="q" type="search" defaultValue={view.search} maxLength={100} placeholder="Ville, département, région, pays…" className={fieldClassName} />
        </label>
        <CatalogLocationField
          // A new search restarts the field from the URL.
          key={location ? `${location.lat},${location.lng},${location.label}` : "anywhere"}
          location={location}
          fieldClassName={fieldClassName}
          className="col-span-2 lg:col-span-3"
        />
        <CatalogRegionField key={`region ${currentHref}`} options={view.options.regions} regions={view.regions} fieldClassName={fieldClassName} />
        <CatalogDateField
          key={`dates ${currentHref}`}
          options={{ months: view.options.months, weekends: view.options.weekends }}
          weekend={view.weekend ?? ""}
          months={view.months.map(getMonthSlug)}
          period={view.period}
          fieldClassName={fieldClassName}
        />
        <label className="space-y-1 text-xs font-medium text-muted-foreground">
          Distance
          <select name="distance" defaultValue={view.distance} className={fieldClassName}>
            <option value="all">Toutes</option><option value="short">Moins de 30 km</option><option value="trail">30 à 79 km</option><option value="ultra">80 km et plus</option>
          </select>
        </label>
        {view.display === "map" ? <input type="hidden" name="vue" value="carte" /> : null}
        <button type="submit" className="min-h-11 self-end rounded-xl bg-brand px-4 text-sm font-semibold text-brand-foreground transition hover:bg-brand-light">Rechercher</button>
        {currentHref !== resetHref ? (
          <Link href={resetHref} className="col-span-2 inline-flex min-h-11 items-center justify-center rounded-xl border border-border px-4 text-sm font-semibold text-foreground transition hover:border-brand-border hover:bg-brand-surface lg:col-span-1">Réinitialiser</Link>
        ) : null}
      </form>

      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 id="race-catalog-heading" className="text-xl font-bold text-foreground sm:text-2xl">Événements et courses</h2>
          <p className="text-xs text-muted-foreground sm:text-sm">{view.filteredRaceCount} course{view.filteredRaceCount !== 1 ? "s" : ""} · {view.eventGroupCount} événement{view.eventGroupCount !== 1 ? "s" : ""}</p>
        </div>
        <DisplaySwitch view={view} landingPath={landingPath} />
      </div>

      <LocationSummary view={view} />

      {view.filteredRaceCount ? (
        view.display === "map" ? <MapResults view={view} /> : <ListResults view={view} landingPath={landingPath} />
      ) : (
        <EmptyResults view={view} />
      )}
    </section>
  );
}
