import type { Route } from "next";
import Link from "next/link";

import type { PublicRaceGroup } from "../../../lib/race-discovery";
import { getPublicRaceRegistrationUrl, type PublicRace } from "../../../lib/public-races";
import { CATALOG_RADII_KM, OWN_POSITION_LABEL } from "../catalog-location";
import { getMonthSlug } from "../catalog-choices";
import { getCatalogHref, parseCatalogQuery, type CatalogDisplay, type CatalogView } from "../catalog-query";
import { getInitialMapView, getMapPlaces } from "./catalog-map";
import { CatalogDateField, CatalogRegionField } from "./CatalogChoiceFields";
import { CatalogLocationField } from "./CatalogLocationField";
import { CatalogMap } from "./CatalogMap";
import { formatCatalogDate, formatProximity, getEventDateLabel, getEventHref, getEventLocationLabel, getFormatLabelWithinEvent, getFormatsRangeLabel } from "./catalog-display";

const isHttpUrl = (value: string | null) => Boolean(value && /^https?:\/\//i.test(value));

const formatDistance = (race: PublicRace) => (race.distanceKm !== null ? race.distanceKm.toLocaleString("fr-FR") : "?");

/** One tappable format row, like the app's format list: distance badge, name, D+. */
function FormatRow({ race, showDate, eventName = null }: { race: PublicRace; showDate: boolean; eventName?: string | null }) {
  const facts = [
    race.elevationGainM !== null ? `${Math.round(race.elevationGainM).toLocaleString("fr-FR")} m D+` : "D+ à confirmer",
    showDate ? formatCatalogDate(race.date) : null,
  ].filter(Boolean);
  return (
    <li>
      <Link
        href={`/courses/${race.slug}` as Route}
        className="group flex min-h-14 items-center gap-3 px-4 py-2.5 transition hover:bg-brand-surface/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      >
        <span className="flex h-10 min-w-[3rem] shrink-0 flex-col items-center justify-center rounded-lg bg-brand-surface px-1.5 text-brand">
          <span className="text-sm font-bold leading-none tabular-nums">{formatDistance(race)}</span>
          <span className="text-[9px] font-semibold uppercase leading-none">km</span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold text-foreground group-hover:text-brand" title={race.name}>{getFormatLabelWithinEvent(race.name, eventName)}</span>
          <span className="block truncate text-xs text-muted-foreground">{facts.join(" · ")}</span>
        </span>
        <span aria-hidden="true" className="text-lg text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-brand">›</span>
      </Link>
    </li>
  );
}

/**
 * Card identity, readable with or without an image: white text on the veiled
 * image, or on the brand colour. The title link covers the whole header; the
 * registration link sits above it.
 */
function CardHeader({ headingId, title, href, dateLabel, proximityLabel = null, locationLabel, imageUrl, registrationUrl }: {
  headingId: string;
  title: string;
  href: Route | null;
  dateLabel: string;
  /** « à 42 km », only in a « near me » search. */
  proximityLabel?: string | null;
  locationLabel: string;
  imageUrl: string | null;
  registrationUrl: string | null;
}) {
  return (
    <div className="group/header relative isolate flex min-h-[6.75rem] flex-col justify-between gap-1 overflow-hidden bg-brand px-4 pb-3 pt-2.5 text-white">
      {imageUrl ? (
        <>
          <img src={imageUrl} alt="" loading="lazy" className="absolute inset-0 -z-10 h-full w-full object-cover" />
          {/* Dark enough at the top for the date to stay readable on a white poster. */}
          <div className="absolute inset-0 -z-10 bg-gradient-to-t from-black/85 via-black/65 to-black/60" aria-hidden="true" />
        </>
      ) : (
        <svg viewBox="0 0 360 108" preserveAspectRatio="none" aria-hidden="true" className="absolute inset-0 -z-10 h-full w-full fill-white">
          <path opacity=".06" d="M0 108V84l46-26 34 18 58-44 40 30 36-20 54 34 40-52 52 40v44z" />
          <path opacity=".05" d="M0 108V98l70-22 62 16 70-34 48 26 58-30 52 26v28z" />
        </svg>
      )}
      <div className="flex min-h-9 items-center justify-between gap-3">
        <p className="text-[13px] font-semibold leading-tight text-white/90">
          {dateLabel}
          {proximityLabel ? <> · <span className="whitespace-nowrap font-bold text-white">{proximityLabel}</span></> : null}
        </p>
        {registrationUrl ? (
          <a
            href={registrationUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`S’inscrire à ${title} sur le site officiel (nouvel onglet)`}
            className="relative z-10 -mr-1 inline-flex min-h-9 shrink-0 items-center rounded-full border border-white/50 bg-black/25 px-3 text-[13px] font-semibold text-white transition before:absolute before:-inset-1.5 hover:bg-white hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            S’inscrire&nbsp;↗
          </a>
        ) : null}
      </div>
      <div className="min-w-0">
        <h3 id={headingId} className="text-lg font-bold leading-tight">
          {href ? (
            <Link
              href={href}
              className="after:absolute after:inset-0 group-hover/header:underline group-hover/header:underline-offset-4 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-white"
            >
              {title}
              <span aria-hidden="true" className="inline-block pl-1.5 font-normal text-white/80">›</span>
            </Link>
          ) : title}
        </h3>
        <p className="mt-0.5 truncate text-sm text-white/90">{locationLabel}</p>
      </div>
    </div>
  );
}

/** `distanceKm`: straight line from the visitor's search centre, only set by a « near me » search. */
export function EventRaceGroup({ group, distanceKm = null }: { group: PublicRaceGroup; distanceKm?: number | null }) {
  const { races, eventName } = group;
  const dateLabel = getEventDateLabel(races);
  const locationLabel = getEventLocationLabel(races);
  const headingId = `event-${group.key.replace(/[^a-zA-Z0-9_-]/g, "-")}`;
  const imageUrl = races.find((race) => isHttpUrl(race.eventThumbnailUrl))?.eventThumbnailUrl ?? null;
  const registrationUrl = races.map(getPublicRaceRegistrationUrl).find(Boolean) ?? null;
  const eventHref = getEventHref(races) as Route | null;
  const showFormatDates = new Set(races.map((race) => race.date)).size > 1;
  const formatRows = races.map((race) => <FormatRow key={race.id} race={race} showDate={showFormatDates} eventName={eventName} />);
  const formatsRange = getFormatsRangeLabel(races);

  return (
    <article aria-labelledby={headingId} className="flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
      <CardHeader
        headingId={headingId}
        title={eventName ?? "Événement"}
        href={eventHref}
        dateLabel={dateLabel}
        proximityLabel={distanceKm !== null ? formatProximity(distanceKm) : null}
        locationLabel={locationLabel}
        imageUrl={imageUrl}
        registrationUrl={registrationUrl}
      />

      {races.length > 1 ? (
        // Native <details>: collapsed rows stay in the server HTML, so crawlers keep every format link.
        <details className="group/formats">
          <summary className="flex min-h-[3.75rem] cursor-pointer list-none items-center gap-3 px-4 py-2.5 transition hover:bg-brand-surface/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-foreground">
                <span className="group-open/formats:hidden">Voir les {races.length} formats</span>
                <span className="hidden group-open/formats:inline">Masquer les formats</span>
                <span className="sr-only"> de {eventName}</span>
              </span>
              {formatsRange ? <span className="block truncate text-xs text-muted-foreground">{formatsRange}</span> : null}
            </span>
            <svg
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
              className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open/formats:rotate-180"
            >
              <path d="m5 7.5 5 5 5-5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </summary>
          <ul className="divide-y divide-border border-t border-border">{formatRows}</ul>
        </details>
      ) : (
        <ul>{formatRows}</ul>
      )}
    </article>
  );
}

export function StandaloneRaceCard({ race }: { race: PublicRace }) {
  const headingId = `race-${race.id}`;
  return (
    <article aria-labelledby={headingId} className="flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
      <CardHeader
        headingId={headingId}
        title={race.name}
        href={`/courses/${race.slug}` as Route}
        dateLabel={formatCatalogDate(race.date)}
        locationLabel={race.location ?? "Lieu à confirmer"}
        imageUrl={isHttpUrl(race.raceThumbnailUrl) ? race.raceThumbnailUrl : null}
        registrationUrl={getPublicRaceRegistrationUrl(race)}
      />
      <ul><FormatRow race={race} showDate={false} /></ul>
    </article>
  );
}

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

function DisplaySwitch({ view }: { view: CatalogView }) {
  return (
    <nav aria-label="Affichage des courses" className="flex shrink-0 rounded-xl border border-border bg-card p-0.5">
      {DISPLAYS.map(({ value, label, icon }) => {
        const isCurrent = view.display === value;
        return (
          <Link
            key={value}
            href={getCatalogHref({ ...view, display: value }, 1) as Route}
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

function ListResults({ view }: { view: CatalogView }) {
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
          {view.page > 1 ? <Link href={getCatalogHref(view, view.page - 1) as Route} rel="prev" className="inline-flex min-h-11 items-center rounded-xl border border-border px-4 text-sm font-semibold text-foreground hover:bg-brand-surface">← Précédente</Link> : <span />}
          <span className="text-sm text-muted-foreground">Page {view.page} / {view.totalPages}</span>
          {view.page < view.totalPages ? <Link href={getCatalogHref(view, view.page + 1) as Route} rel="next" className="inline-flex min-h-11 items-center rounded-xl border border-border px-4 text-sm font-semibold text-foreground hover:bg-brand-surface">Suivante →</Link> : <span />}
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

export function RaceCatalogFilter({ view }: { view: CatalogView }) {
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
        <DisplaySwitch view={view} />
      </div>

      <LocationSummary view={view} />

      {view.filteredRaceCount ? (
        view.display === "map" ? <MapResults view={view} /> : <ListResults view={view} />
      ) : (
        <EmptyResults view={view} />
      )}
    </section>
  );
}
