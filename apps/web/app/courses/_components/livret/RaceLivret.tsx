import type { Route } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

import {
  CourseStationWeatherBand,
  CourseStationWeatherFooter,
  CourseStationWeatherProvider,
  CourseStationWeatherStatus,
} from "../../../../components/course-weather/CourseStationWeather";
import { CourseTerrainBlock } from "../../../../components/course-terrain/CourseTerrainBlock";
import type { PublicRaceDetail } from "../../../../lib/public-race-detail";
import {
  LIVRET_COPY as copy,
  resolveLivretCourseTabs,
  type LivretAidStation,
  type LivretCourseTabKey,
  type LivretGearItem,
  type PublicRacebook,
} from "../../../../lib/public-racebook-view";
import { PublicElevationProfile } from "../PublicElevationProfile";
import { RaceRouteExplorer } from "../RaceRouteExplorer";
import {
  AccessIcon,
  AlertIcon,
  BibIcon,
  CheckIcon,
  ClockIcon,
  CourseIcon,
  DocumentIcon,
  GearIcon,
  HeatIcon,
  InfoIcon,
  PeopleIcon,
  PinIcon,
  ServicesIcon,
  SnowIcon,
  StopwatchIcon,
} from "./icons";
import { LivretLastMinute } from "./LivretLive";
import {
  LivretAccessPanel,
  LivretCard,
  LivretCardTitle,
  GpxDownloadLink,
  LivretEmpty,
  LivretExternalAction,
  LivretServicesPanel,
  type LivretAccessLabels,
  type LivretServicesLabels,
} from "./LivretPanels";
import { LivretTabs, MountWhenShown } from "./LivretTabs";

const formatKm = (value: number) => `${value.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} km`;
const formatMeters = (value: number) => `${Math.round(value).toLocaleString("fr-FR")} m`;

const ACCESS_LABELS: LivretAccessLabels = {
  essential: copy.accessEssential,
  locations: copy.accessLocations,
  gettingThere: copy.accessGettingThere,
  openMaps: copy.openMaps,
  generalMap: copy.accessGeneralMap,
  schedule: copy.accessSchedule,
  bookShuttle: copy.bookShuttle,
  openLink: copy.openLink,
  empty: copy.emptyAccess,
};
const SERVICES_LABELS: LivretServicesLabels = {
  categories: copy.serviceCategories,
  openMaps: copy.openMaps,
  website: copy.serviceWebsite,
  call: copy.call,
  empty: copy.emptyServices,
};

// --- Matériel ----------------------------------------------------------------------------------

function GearGroup({ title, items }: { title: string; items: LivretGearItem[] }) {
  if (items.length === 0) return null;
  return (
    <div className="space-y-2">
      <h3 className="text-xs font-bold uppercase tracking-wide text-muted-foreground">{title}</h3>
      <ul className="divide-y divide-border rounded-xl border border-border">
        {items.map((item) => (
          <li key={item.key} className="flex items-start gap-3 px-3 py-2.5">
            <CheckIcon className="mt-0.5 h-5 w-5 text-brand" />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-foreground">{item.label}</span>
              {item.note ? <span className="block text-sm text-muted-foreground">{item.note}</span> : null}
              {item.cold || item.heat ? (
                <span className="mt-1 flex flex-wrap gap-1.5">
                  {item.cold ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2 py-0.5 text-[11px] font-semibold text-sky-800">
                      <SnowIcon className="h-3.5 w-3.5" />{copy.gearCold}
                    </span>
                  ) : null}
                  {item.heat ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-orange-50 px-2 py-0.5 text-[11px] font-semibold text-orange-800">
                      <HeatIcon className="h-3.5 w-3.5" />{copy.gearHeat}
                    </span>
                  ) : null}
                </span>
              ) : null}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function GearPanel({ gear }: { gear: PublicRacebook["gear"] }) {
  const hasItems = gear.required.length + gear.recommended.length + gear.weather.length > 0;
  if (!hasItems && gear.notes.length === 0) return <LivretEmpty>{copy.emptyGear}</LivretEmpty>;
  return (
    <LivretCard className="space-y-5">
      <GearGroup title={copy.gearRequired} items={gear.required} />
      <GearGroup title={copy.gearRecommended} items={gear.recommended} />
      <GearGroup title={copy.gearConditional} items={gear.weather} />
      {gear.notes.length > 0 ? (
        <div className="flex items-start gap-2 text-sm leading-6 text-muted-foreground">
          <InfoIcon className="mt-0.5 h-5 w-5" />
          <div className="space-y-1">{gear.notes.map((note) => <p key={note} className="whitespace-pre-line">{note}</p>)}</div>
        </div>
      ) : null}
    </LivretCard>
  );
}

// --- Dossard -----------------------------------------------------------------------------------

function BibPanel({ bib }: { bib: PublicRacebook["bib"] }) {
  const hasStructuredSchedule = bib.locations.some((location) => location.days.length > 0);
  if (bib.locations.length === 0 && !bib.fallbackSchedule && bib.documents.length === 0 && bib.rules.length === 0) {
    return <LivretEmpty>{copy.emptyBib}</LivretEmpty>;
  }
  return (
    <>
      {bib.locations.length > 0 || bib.fallbackSchedule ? (
        <LivretCard className="space-y-4">
          <LivretCardTitle>{copy.bibWhereAndWhen}</LivretCardTitle>
          <ul className="divide-y divide-border">
            {bib.locations.map((location) => (
              <li key={location.key} className="space-y-3 py-4 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-brand-border bg-brand-surface text-brand"><PinIcon className="h-[18px] w-[18px]" /></span>
                  <p className="min-w-0 flex-1 font-semibold text-foreground">{location.name}</p>
                  {location.mapsUrl ? <LivretExternalAction href={location.mapsUrl}>{copy.openMaps}</LivretExternalAction> : null}
                </div>
                {location.days.length > 0 ? (
                  <dl className="space-y-1.5 sm:pl-12">
                    {location.days.map((day) => (
                      <div key={day.key} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 text-sm">
                        <dt className="font-medium text-foreground">{day.label}</dt>
                        <dd className="flex flex-wrap gap-x-3 font-mono font-semibold tabular-nums text-foreground">
                          {day.timeRanges.map((range, index) => <span key={`${range}-${index}`}>{range}</span>)}
                        </dd>
                      </div>
                    ))}
                  </dl>
                ) : null}
              </li>
            ))}
          </ul>
          {!hasStructuredSchedule && bib.fallbackSchedule ? (
            <p className="flex items-start gap-2 text-sm text-foreground">
              <ClockIcon className="mt-0.5 h-[18px] w-[18px] text-brand" />
              <span><span className="font-semibold">{copy.bibWindow} :</span> {bib.fallbackSchedule}</span>
            </p>
          ) : null}
        </LivretCard>
      ) : null}

      {bib.documents.length > 0 ? (
        <LivretCard className="space-y-3">
          <LivretCardTitle icon={<DocumentIcon className="h-[18px] w-[18px]" />}>{copy.bibDocuments}</LivretCardTitle>
          <ul className="space-y-1.5">
            {bib.documents.map((document) => (
              <li key={document} className="flex items-start gap-2 text-sm text-foreground"><CheckIcon className="mt-0.5 h-[18px] w-[18px] text-brand" />{document}</li>
            ))}
          </ul>
        </LivretCard>
      ) : null}

      {bib.rules.length > 0 ? (
        <div className="flex items-start gap-2 px-1 text-sm leading-6 text-muted-foreground">
          <InfoIcon className="mt-0.5 h-5 w-5" />
          <div>
            <p className="font-semibold text-foreground">{copy.additionalInfo}</p>
            <ul className="list-disc space-y-0.5 pl-5 marker:text-brand">
              {bib.rules.map((rule) => <li key={rule}>{rule}</li>)}
            </ul>
          </div>
        </div>
      ) : null}
    </>
  );
}

// --- Course ------------------------------------------------------------------------------------

const dotColor: Record<LivretAidStation["kind"], string> = {
  start: "border-emerald-600 bg-emerald-600",
  finish: "border-rose-800 bg-rose-800",
  station: "border-amber-500 bg-amber-500",
};
const supportersAccessLabel = { allowed: "autorisés", restricted: "zone dédiée", forbidden: "interdits" } as const;

/** Ravito chronology with, as in the app, the weather of each point inside its row. */
function AidStationsPanel({ stations, raceId, raceDate }: { stations: LivretAidStation[]; raceId: string; raceDate: string | null }) {
  if (stations.length === 0) return <LivretEmpty>{copy.emptyAidStations}</LivretEmpty>;
  return (
    <CourseStationWeatherProvider
      raceId={raceId}
      raceDate={raceDate}
      stations={stations.map((station) => ({ key: station.id, pointId: station.weatherPointId, distanceKm: station.km }))}
    >
    <LivretCard>
      <h3 className="flex items-baseline gap-2 text-base font-bold text-foreground">
        {copy.aidStations}
        <span className="text-sm font-medium text-muted-foreground">{stations.filter((station) => station.kind === "station").length} points</span>
      </h3>
      <CourseStationWeatherStatus className="mt-1" />
      <ol className="mt-4">
        {stations.map((station, index) => {
          const isLast = index === stations.length - 1;
          return (
            <li key={station.id} className="flex gap-4">
              <div className="flex flex-col items-center">
                <span className={`mt-1.5 h-3 w-3 shrink-0 rounded-full border-2 ${dotColor[station.kind]}`} aria-hidden="true" />
                {!isLast ? <span className="w-0.5 flex-1 bg-border" aria-hidden="true" /> : null}
              </div>
              <div className={`min-w-0 flex-1 space-y-1.5 ${isLast ? "" : "pb-5"}`}>
                <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <p className="font-semibold text-foreground">
                    {station.name} <span className="text-sm font-medium tabular-nums text-muted-foreground">· {formatKm(station.km)}</span>
                  </p>
                  {station.clock ? (
                    <p className="text-sm text-muted-foreground">
                      {station.kind === "start" ? copy.start : copy.aidCutoff}{" "}
                      <span className="font-mono font-semibold tabular-nums text-foreground">{station.clock}</span>
                    </p>
                  ) : null}
                </div>
                <CourseStationWeatherBand stationKey={station.id} />
                {station.leg ? (
                  <p className="text-xs text-muted-foreground">
                    {station.leg.fromName ? copy.fromPrevious.replace("{name}", station.leg.fromName) : copy.fromStart}
                    {" : "}
                    <span className="tabular-nums">
                      {[
                        formatKm(station.leg.distanceKm),
                        station.leg.gainM !== null ? `D+ ${formatMeters(station.leg.gainM)}` : null,
                        station.leg.lossM !== null ? `D- ${formatMeters(station.leg.lossM)}` : null,
                      ].filter(Boolean).join(" · ")}
                    </span>
                  </p>
                ) : null}
                {station.services.length > 0 ? (
                  <ul className="flex flex-wrap gap-1.5">
                    {station.services.map((service) => (
                      <li key={service} className="rounded-full bg-brand-surface px-2.5 py-1 text-xs font-semibold text-brand">{service}</li>
                    ))}
                  </ul>
                ) : null}
                {station.products.length > 0 ? (
                  <div className="text-sm">
                    <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">{copy.aidProducts}</p>
                    <ul className="mt-1 space-y-0.5">
                      {station.products.map((product) => (
                        <li key={product.id} className="text-foreground">
                          {product.label}
                          {product.note ? <span className="text-muted-foreground"> — {product.note}</span> : null}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
                {station.maxStopMinutes ? <p className="text-sm text-muted-foreground">Temps d’arrêt maximum : {station.maxStopMinutes} min</p> : null}
                {station.supportersAccess ? <p className="text-sm text-muted-foreground">Accompagnants : {supportersAccessLabel[station.supportersAccess]}</p> : null}
                {station.note ? <p className="text-sm italic text-muted-foreground">{station.note}</p> : null}
              </div>
            </li>
          );
        })}
      </ol>
      <CourseStationWeatherFooter className="mt-4 border-t border-border pt-3" />
    </LivretCard>
    </CourseStationWeatherProvider>
  );
}

function CoursePanel({
  race,
  racebook,
  courseTabs,
  estimateHref,
  supporterGuideHref,
}: {
  race: PublicRaceDetail;
  racebook: PublicRacebook;
  courseTabs: LivretCourseTabKey[];
  estimateHref: string;
  supporterGuideHref: string | null;
}) {
  const { course } = racebook;
  const points = race.routePreview?.points ?? [];
  const panels: Partial<Record<LivretCourseTabKey, ReactNode>> = {
    route: (
      <>
        {course.showRoute && points.length >= 2 ? (
          <LivretCard className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <LivretCardTitle>{copy.courseMap}</LivretCardTitle>
              {race.gpxDownloadUrl ? <GpxDownloadLink href={race.gpxDownloadUrl} /> : null}
            </div>
            <MountWhenShown placeholderClassName="h-56 animate-pulse rounded-md bg-muted sm:h-96">
              <RaceRouteExplorer
                points={points.map((point) => ({ ...point, elevationM: point.elevationM ?? 0 }))}
                aidStations={race.aidStations.map((station) => ({ name: station.name, distanceKm: station.distanceKm }))}
                heightClassName="h-56 sm:h-96"
              />
            </MountWhenShown>
          </LivretCard>
        ) : null}
        {course.showElevationProfile && points.length >= 2 ? (
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-3 px-1">
              <h3 className="text-base font-bold text-foreground">{copy.courseProfile}</h3>
              {race.gpxDownloadUrl && !(course.showRoute && points.length >= 2) ? <GpxDownloadLink href={race.gpxDownloadUrl} /> : null}
            </div>
            <PublicElevationProfile
              points={points}
              aidStations={race.aidStations}
              footer={
                // Client-fetched terrain band, aligned with the plot area (50/720 and 20/720 of the chart width).
                <CourseTerrainBlock
                  raceId={race.id}
                  axisKm={Math.max(...points.filter((point) => point.elevationM !== null).map((point) => point.distanceKm), 0.1)}
                  insetLeft="6.944%"
                  insetRight="2.778%"
                  locale="fr"
                  className="mt-1"
                />
              }
            />
          </div>
        ) : null}
      </>
    ),
    "start-waves": (
      <ul className="space-y-2.5">
        {course.startWaves.map((wave, index) => (
          <li key={wave.id} className="rounded-2xl border border-border bg-card px-4 py-3">
            <div className="flex items-center gap-3">
              <span className="inline-flex h-8 min-w-8 items-center justify-center rounded-lg border border-brand-border bg-brand-surface px-1.5 font-mono text-sm font-bold text-brand">S{index + 1}</span>
              <p className="min-w-0 flex-1 truncate font-semibold text-foreground">{wave.name}</p>
              <p className="font-mono text-base font-bold tabular-nums text-brand">{wave.startTime}</p>
            </div>
            {wave.criterion ? <p className="mt-1.5 text-sm text-muted-foreground">{wave.criterion}</p> : null}
          </li>
        ))}
      </ul>
    ),
    "aid-stations": (
<AidStationsPanel stations={course.aidStations} raceId={race.id} raceDate={race.date} />
    ),
    relay: (
      <LivretCard className="space-y-3">
        <LivretCardTitle>{copy.relay}</LivretCardTitle>
        <ul className="space-y-2.5">
          {course.relaySegments.map((segment, index) => (
            <li key={`${segment.from}-${segment.to}`} className="space-y-1 rounded-xl border border-brand-border bg-brand-surface p-3.5">
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-[11px] font-extrabold uppercase text-brand">{copy.relayLeg.replace("{number}", String(index + 1))}</p>
                <p className="font-mono text-sm font-bold tabular-nums text-foreground">{formatKm(segment.distanceKm)}</p>
              </div>
              <p className="font-semibold text-foreground">{segment.from} → {segment.to}</p>
              {segment.handoverTime ? <p className="text-xs text-muted-foreground">{copy.relayHandover} · {segment.handoverTime}</p> : null}
              {segment.cutoffTime ? <p className="text-xs text-muted-foreground">{copy.aidCutoff} · {segment.cutoffTime}</p> : null}
              {segment.note ? <p className="text-sm text-muted-foreground">{segment.note}</p> : null}
            </li>
          ))}
        </ul>
      </LivretCard>
    ),
    awards: (
      <>
        {course.awards.map((group) => (
          <LivretCard key={group.time} className="space-y-3">
            <LivretCardTitle>{copy.awards} · <span className="font-mono tabular-nums">{group.time}</span></LivretCardTitle>
            <ul className="space-y-2.5">
              {group.items.map((award) => (
                <li key={award.id} className="space-y-1 rounded-xl border border-brand-border bg-brand-surface p-3.5">
                  <p className="font-semibold text-foreground">{award.label}</p>
                  <p className="text-xs text-muted-foreground">
                    {award.audience === "women" ? copy.awardWomen : award.audience === "men" ? copy.awardMen : copy.awardMixed} · {award.placeFrom}–{award.placeTo}
                  </p>
                  {award.location ? <p className="text-sm text-muted-foreground">{award.location}</p> : null}
                  {award.reward ? <p className="text-sm text-muted-foreground">{award.reward}</p> : null}
                </li>
              ))}
            </ul>
          </LivretCard>
        ))}
      </>
    ),
  };

  const lead = (
    <>
      {supporterGuideHref ? (
        <Link
          href={supporterGuideHref as Route}
          className="flex items-center gap-3 rounded-2xl border border-brand-border bg-brand-surface px-4 py-3 transition hover:border-brand"
        >
          <PeopleIcon className="h-5 w-5 text-brand" />
          <span className="min-w-0 flex-1">
            <span className="block font-semibold text-foreground">{copy.supporterGuide}</span>
            <span className="block text-sm text-muted-foreground">{copy.supporterGuideShare}</span>
          </span>
          <span aria-hidden="true" className="text-xl text-brand">›</span>
        </Link>
      ) : null}
      {course.constraints.length > 0 ? (
        <details className="group rounded-2xl border border-border bg-card px-4 py-3">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-semibold text-foreground marker:content-none">
            <span className="flex items-center gap-2"><AlertIcon className="h-5 w-5 text-amber-600" />{copy.courseConstraints}</span>
            <span className="text-sm font-medium text-muted-foreground group-open:hidden">
              {course.constraints.length} consigne{course.constraints.length > 1 ? "s" : ""}
            </span>
          </summary>
          <ul className="mt-2 space-y-1.5 text-sm leading-6 text-muted-foreground">
            {course.constraints.map((line) => <li key={line} className="whitespace-pre-line">{line}</li>)}
          </ul>
        </details>
      ) : null}
    </>
  );

  return (
    <>
      {courseTabs.length > 0 ? (
        <LivretTabs
          variant="secondary"
          label="Sections de la course"
          idPrefix="livret-course"
          tabs={courseTabs.map((key) => ({ id: key, label: copy.courseTabs[key] }))}
          initialTab={courseTabs[0]!}
          hashes={{ route: "route", ravitos: "aid-stations", sas: "start-waves", relais: "relay", podiums: "awards" }}
          lead={lead}
          panels={Object.fromEntries(courseTabs.map((key) => [key, panels[key]]))}
        />
      ) : (
        <>
          {lead}
          <LivretEmpty>Le tracé GPX de cette course n’est pas encore disponible.</LivretEmpty>
        </>
      )}
      <LivretCard className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <StopwatchIcon className="mt-0.5 h-5 w-5 text-brand" />
          <div>
            <p className="font-semibold text-foreground">{copy.planInviteTitle}</p>
            <p className="text-sm text-muted-foreground">{copy.planInviteBody}</p>
          </div>
        </div>
        <Link
          href={estimateHref as Route}
          className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl bg-brand px-5 text-sm font-semibold text-brand-foreground transition hover:bg-brand-light"
        >
          {copy.createPlan}
        </Link>
      </LivretCard>
    </>
  );
}

// --- Livret ------------------------------------------------------------------------------------

/**
 * Published Livret coureur on the public race page: the app's five tabs in the
 * same order (Matériel, Dossard, Course, Accès, Services), with the « Infos
 * coureur », weather and last-minute notices above them. The page opens on
 * Course so the route stays the first thing a visitor sees.
 */
export function RaceLivret({
  race,
  racebook,
  estimateHref,
  supporterGuideHref,
}: {
  race: PublicRaceDetail;
  racebook: PublicRacebook;
  estimateHref: string;
  supporterGuideHref: string | null;
}) {
  const points = race.routePreview?.points ?? [];
  const hasRouteContent = points.length >= 2 && (racebook.course.showRoute || racebook.course.showElevationProfile);
  const courseTabs = resolveLivretCourseTabs(racebook, hasRouteContent);
  const publishedOn = new Date(racebook.publishedAt).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Paris" });

  return (
    <section id="livret" className="scroll-mt-4 space-y-4" aria-labelledby="livret-heading">
      <div>
        <h2 id="livret-heading" className="text-xl font-bold text-foreground sm:text-2xl">{copy.title}</h2>
        <p className="text-sm text-muted-foreground">Informations officielles publiées par l’organisation · mises à jour le {publishedOn}</p>
      </div>

      {racebook.runnerInfoLines.length > 0 ? (
        <LivretCard className="space-y-2">
          <LivretCardTitle icon={<InfoIcon className="h-[18px] w-[18px]" />}>{copy.runnerInfo}</LivretCardTitle>
          <ul className="list-disc space-y-1 pl-5 text-sm leading-6 text-muted-foreground marker:text-brand">
            {racebook.runnerInfoLines.map((line) => <li key={line} className="whitespace-pre-line">{line}</li>)}
          </ul>
        </LivretCard>
      ) : null}

      {racebook.weatherPlan !== "normal" ? (
        <div role="status" className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-950">
          {racebook.weatherPlan === "heat" ? <HeatIcon className="mt-0.5 h-5 w-5 text-amber-700" /> : <SnowIcon className="mt-0.5 h-5 w-5 text-amber-700" />}
          <div>
            <p className="text-sm font-bold">{copy.weatherAlertTitle}</p>
            <p className="mt-0.5 text-sm leading-6">{racebook.weatherPlan === "heat" ? copy.weatherHeat : copy.weatherCold}</p>
          </div>
        </div>
      ) : null}

      <LivretLastMinute raceId={race.id} />

      <LivretTabs
        label="Sections du livret coureur"
        idPrefix="livret"
        tabs={[
          { id: "gear", label: copy.tabs.gear, icon: <GearIcon /> },
          { id: "bib", label: copy.tabs.bib, icon: <BibIcon /> },
          { id: "course", label: copy.tabs.course, icon: <CourseIcon /> },
          { id: "access", label: copy.tabs.access, icon: <AccessIcon /> },
          { id: "services", label: copy.tabs.services, icon: <ServicesIcon /> },
        ]}
        initialTab="course"
        hashes={{
          materiel: "gear",
          dossard: "bib",
          course: "course",
          acces: "access",
          services: "services",
          // Section anchors of the previous page layout and of the course sub-tabs.
          route: "course",
          ravitos: "course",
          sas: "course",
          relais: "course",
          podiums: "course",
          "infos-pratiques": "access",
        }}
        hashByTab={{ gear: "materiel", bib: "dossard", course: "course", access: "acces", services: "services" }}
        panels={{
          gear: <GearPanel gear={racebook.gear} />,
          bib: <BibPanel bib={racebook.bib} />,
          course: <CoursePanel race={race} racebook={racebook} courseTabs={courseTabs} estimateHref={estimateHref} supporterGuideHref={supporterGuideHref} />,
          access: <LivretAccessPanel access={racebook.access} labels={ACCESS_LABELS} />,
          services: <LivretServicesPanel services={racebook.services} labels={SERVICES_LABELS} />,
        }}
      />
    </section>
  );
}
