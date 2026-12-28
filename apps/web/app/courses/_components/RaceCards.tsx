import type { Route } from "next";
import Link from "next/link";

import type { PublicRaceGroup } from "../../../lib/race-discovery";
import { getPublicRaceRegistrationUrl, type PublicRace } from "../../../lib/public-races";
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
