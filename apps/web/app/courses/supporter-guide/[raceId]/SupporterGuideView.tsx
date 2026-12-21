"use client";

import { colors as designColors } from "@pace-yourself/design-system";
import type { SupporterGuidePayload, SupporterGuideStop, SupporterGuideTimelineEntry } from "@trailplanner/shared";
import { useEffect, useMemo, useState, type ReactNode } from "react";

import { readStoredSession } from "../../../../lib/auth-storage";
import { buildLivretParkingBlocks, buildLivretShuttleBlocks, LIVRET_ACCESS_FORMAT_COPY, type LivretAccessFormatCopy } from "../../../../lib/livret-access-format";
import type { LivretServiceCategory, PublicRacebook } from "../../../../lib/public-racebook-view";
import {
  BibIcon,
  CalendarIcon,
  FacebookIcon,
  GlobeIcon,
  InfoIcon,
  InstagramIcon,
  PhoneIcon,
  PinIcon,
  ServiceCategoryIcon,
  ServicesIcon,
} from "../../_components/livret/icons";
import { LivretAccessPanel, LivretCard, LivretCardTitle, LivretEmpty, LivretServicesPanel } from "../../_components/livret/LivretPanels";

const SECTIONS = ["programme", "follow", "onsite", "stay", "practical"] as const;
type Section = typeof SECTIONS[number];
type Locale = "fr" | "en";
type GuideFormat = SupporterGuidePayload["formats"][number];
type GuideService = SupporterGuidePayload["stayServices"][number];
type GuideAccess = SupporterGuidePayload["practical"]["access"][number];

const SECTION_ICONS: Record<Section, ReactNode> = {
  programme: <CalendarIcon />,
  follow: <PinIcon />,
  onsite: <ServicesIcon />,
  stay: <ServiceCategoryIcon category="accommodation" />,
  practical: <InfoIcon />,
};

/** Same wording as the app (`apps/mobile/locales`, `supporterGuide.*` and the shared `catalog.racebook*` labels). */
const COPY = {
  fr: {
    title: "Livret supporter", unavailable: "Livret supporter indisponible", unavailableBody: "Aucun livret publié n’est disponible pour cet événement.", loading: "Chargement du Livret supporter…",
    programme: "Programme", follow: "Suivre", onsite: "Sur place", stay: "Séjour", practical: "Pratique", preview: "Aperçu organisateur · contenu publié uniquement",
    sections: "Sections du livret", following: "Courses suivies", races: "Courses", distances: "Distances", days: "Jours", firstStart: "Premier départ",
    emergency: "Urgence", callEmergency: "Appeler le numéro d'urgence", officialWebsite: "Site officiel", start: "Départ",
    followLead: "Points de suivi et ravitos, dans l’ordre du parcours", emptyFollow: "Aucun point de suivi publié pour cette course.", emptyPractical: "Aucune information pratique publiée pour cette course.",
    thirdPartyBibTitle: "Retirer le dossard pour un coureur", thirdPartyBibAllowed: "Autorisé par l’organisation.",
    stayPartnerTitle: "Se loger sur place", bookingTitle: "Trouver un hébergement", bookingDescription: "Réserve un hébergement près de l’événement.", bookingAction: "Voir sur Booking.com", discover: "Découvrir",
    affiliate: "Certains liens sont affiliés : Pace Yourself peut recevoir une commission, sans coût supplémentaire pour toi.",
    access: {
      essential: "À retenir", locations: "Départ et arrivée", gettingThere: "Venir sur place", openMaps: "Ouvrir dans Maps", generalMap: "Ouvrir la carte générale",
      schedule: "Horaires", bookShuttle: "Réserver ma navette", openLink: "Ouvrir le lien", empty: "Aucune information pratique publiée pour cette course.",
    },
    accessItems: { sameLocation: "Même lieu pour le départ et l’arrivée", start: "Lieu de départ", finish: "Lieu d’arrivée", important: "Information importante", restrictions: "Restrictions", parking: "Parkings", shuttles: "Navettes" },
    services: {
      categories: { restaurant: "Restaurants", accommodation: "Hébergements", recovery: "Massage et récupération", other: "Autres services" },
      openMaps: "Ouvrir dans Maps", website: "Voir le site", call: "Appeler", empty: "Aucun service publié pour cette édition.",
    },
  },
  en: {
    title: "Supporter Guide", unavailable: "Supporter Guide unavailable", unavailableBody: "No published guide is available for this event.", loading: "Loading the Supporter Guide…",
    programme: "Schedule", follow: "Follow", onsite: "On site", stay: "Stay", practical: "Practical", preview: "Organizer preview · published content only",
    sections: "Guide sections", following: "Races followed", races: "Races", distances: "Distances", days: "Days", firstStart: "First start",
    emergency: "Emergency", callEmergency: "Call the emergency number", officialWebsite: "Official site", start: "Start",
    followLead: "Cheering points and aid stations, in course order", emptyFollow: "No cheering points published for this race.", emptyPractical: "No practical information published for this race.",
    thirdPartyBibTitle: "Collect a runner’s bib", thirdPartyBibAllowed: "Allowed by the organizer.",
    stayPartnerTitle: "Stay nearby", bookingTitle: "Find accommodation", bookingDescription: "Book accommodation near the event.", bookingAction: "View on Booking.com", discover: "Discover",
    affiliate: "Some links are affiliate links: Pace Yourself may receive a commission at no extra cost to you.",
    access: {
      essential: "Good to know", locations: "Start and finish", gettingThere: "Getting there", openMaps: "Open in Maps", generalMap: "Open general map",
      schedule: "Schedule", bookShuttle: "Book my shuttle", openLink: "Open link", empty: "No practical information published for this race.",
    },
    accessItems: { sameLocation: "Same start and finish location", start: "Start location", finish: "Finish location", important: "Important information", restrictions: "Restrictions", parking: "Parking", shuttles: "Shuttles" },
    services: {
      categories: { restaurant: "Restaurants", accommodation: "Accommodation", recovery: "Massage and recovery", other: "Other services" },
      openMaps: "Open in Maps", website: "Open website", call: "Call", empty: "No service published for this edition.",
    },
  },
} as const;

/** Labels of the structured parking and shuttle blocks (same wording as the app). */
const ACCESS_FORMAT_COPY: Record<Locale, LivretAccessFormatCopy> = {
  fr: LIVRET_ACCESS_FORMAT_COPY,
  en: {
    parkingCount: "{count} car parks",
    capacity: "{count} spaces",
    free: "Free",
    paid: "Paid",
    shuttleFree: "Free",
    shuttlePaid: "Paid",
    fromTime: "From {time}",
    untilTime: "Until {time}",
    frequency: "Every {minutes} min",
    departure: "Departure",
    arrival: "Arrival",
    openMaps: "Open in Maps",
    openDepartureMaps: "Directions to departure",
    openArrivalMaps: "Directions to arrival",
    bookShuttle: "Book my shuttle",
  },
};

const tag = (locale: Locale) => (locale === "fr" ? "fr-FR" : "en-US");
const isoDay = (value: string | null | undefined) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value ?? "");
  return match ? new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]))) : null;
};
const formatKm = (value: number, locale: Locale) => `${new Intl.NumberFormat(tag(locale), { maximumFractionDigits: 1 }).format(value)} km`;
const formatDay = (value: string | null, locale: Locale) => {
  const date = isoDay(value);
  if (!date) return null;
  const label = date.toLocaleDateString(tag(locale), { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
  return label.charAt(0).toUpperCase() + label.slice(1);
};
const formatRange = (start: string | null, end: string | null, locale: Locale) => {
  const from = isoDay(start);
  const to = isoDay(end);
  const full = (date: Date) => date.toLocaleDateString(tag(locale), { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  if (!from) return to ? full(to) : null;
  if (!to || to.getTime() === from.getTime()) return full(from);
  return `${from.toLocaleDateString(tag(locale), { day: "numeric", ...(from.getUTCMonth() === to.getUTCMonth() ? {} : { month: "short" }), timeZone: "UTC" })} – ${full(to)}`;
};
/** "15:00" on the race day, otherwise "sam. 01:00". */
const formatCutoff = (cutoff: { date: string | null; time: string; dayOffset: number } | null | undefined, fallback: string | null, raceDate: string | null, locale: Locale) => {
  if (!cutoff) return fallback;
  const date = isoDay(cutoff.date);
  if (!date || cutoff.date === raceDate || cutoff.dayOffset === 0) return cutoff.time;
  return `${date.toLocaleDateString(tag(locale), { weekday: "short", timeZone: "UTC" })} ${cutoff.time}`;
};
const countDays = (start: string | null, end: string | null) => {
  const from = isoDay(start);
  const to = isoDay(end) ?? from;
  return from && to ? Math.max(1, Math.round((to.getTime() - from.getTime()) / 86_400_000) + 1) : null;
};
const hasFollowContent = (format: GuideFormat) => (format.stops?.length ?? 0) > 0 || format.supporterPoints.length > 0 || format.aidStations.length > 0;
const directionsUrl = (location: GuideAccess["start"]) =>
  location.mapsUrl
    ?? (location.latitude !== null && location.longitude !== null
      ? `https://www.google.com/maps/dir/?api=1&destination=${location.latitude},${location.longitude}`
      : location.address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(location.address)}` : null);
const normalizeAddress = (value: string | null) => value?.trim().toLocaleLowerCase().replace(/\s+/g, " ") ?? "";

/** Same grouping as the app's Accès section: « À retenir », « Départ et arrivée », « Venir sur place ». */
function toAccessView(access: GuideAccess, labels: typeof COPY[Locale]["accessItems"], locale: Locale): PublicRacebook["access"] {
  const parkings = access.parkings ?? [];
  const shuttleLines = access.shuttleLines ?? [];
  const formatCopy = ACCESS_FORMAT_COPY[locale];
  const sameLocation = Boolean(access.start.address && normalizeAddress(access.start.address) === normalizeAddress(access.finish.address));
  return {
    locations: sameLocation
      ? [{ key: "start-finish", label: labels.sameLocation, value: access.start.address!, mapsUrl: directionsUrl(access.start) ?? directionsUrl(access.finish) }]
      : [
          ...(access.start.address ? [{ key: "start", label: labels.start, value: access.start.address, mapsUrl: directionsUrl(access.start) }] : []),
          ...(access.finish.address ? [{ key: "finish", label: labels.finish, value: access.finish.address, mapsUrl: directionsUrl(access.finish) }] : []),
        ],
    priorityItems: [
      ...(access.note ? [{ label: labels.important, value: access.note }] : []),
      ...(access.roadRestrictions ? [{ label: labels.restrictions, value: access.roadRestrictions }] : []),
    ],
    transports: [
      // Structured parkings and shuttle lines show one block each; otherwise the organizer's free text.
      ...(parkings.length > 0
        ? [{ key: "parking" as const, title: labels.parking, lines: [], schedule: null, blocks: buildLivretParkingBlocks(parkings, formatCopy, locale) }]
        : access.parking ? [{ key: "parking" as const, title: labels.parking, lines: [access.parking], schedule: null }] : []),
      ...(shuttleLines.length > 0
        ? [{ key: "shuttles" as const, title: labels.shuttles, lines: [], schedule: null, blocks: buildLivretShuttleBlocks(shuttleLines, formatCopy, locale) }]
        : access.shuttles || access.shuttleSchedule
          ? [{ key: "shuttles" as const, title: labels.shuttles, lines: [access.shuttles ?? access.shuttleSchedule!], schedule: access.shuttles ? access.shuttleSchedule : null }]
          : []),
    ],
    generalMapUrl: access.mapUrl,
  };
}

function toServicesView(services: readonly GuideService[]): PublicRacebook["services"] {
  return {
    groups: (["restaurant", "accommodation", "recovery", "other"] as const satisfies readonly LivretServiceCategory[])
      .map((category) => ({
        category,
        services: services.filter((service) => service.type === category).map((service) => ({
          id: service.id,
          name: service.name,
          description: service.description,
          address: service.location.address,
          distanceKm: null,
          directionsUrl: directionsUrl(service.location),
          websiteUrl: service.websiteUrl,
          phoneUrl: service.phone ? `tel:${service.phone.replace(/[^\d+]/g, "")}` : null,
        })),
      }))
      .filter((group) => group.services.length > 0),
    legacySections: [],
  };
}

export function SupporterGuideView({ raceId }: { raceId: string }) {
  const [guide, setGuide] = useState<SupporterGuidePayload | null>(null);
  const [failed, setFailed] = useState(false);
  const [active, setActive] = useState<Section>("programme");
  const [locale, setLocale] = useState<Locale>("fr");
  const [kind, setKind] = useState<Kind>("all");
  const [followed, setFollowed] = useState<Set<string> | null>(null);
  // Suivre / Pratique show one race at a time: the one the guide was opened from, else the first.
  const [selectedRaceId, setSelectedRaceId] = useState(raceId);
  const [now, setNow] = useState(() => new Date());
  const formatColors = useMemo(() => resolveFormatColors(guide?.formats ?? []), [guide]);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => {
    if (!guide) return;
    const known = new Set(guide.formats.map((format) => format.raceId));
    let stored: string[] = [];
    try { stored = JSON.parse(window.localStorage.getItem(`supporter-guide-followed:${guide.edition.id}`) ?? "[]") as string[]; } catch { stored = []; }
    const kept = stored.filter((id) => known.has(id));
    setFollowed(new Set(kept.length > 0 ? kept : known));
  }, [guide]);
  const toggleFollowed = (raceIdToToggle: string) => {
    setFollowed((current) => {
      const next = new Set(current ?? []);
      if (next.has(raceIdToToggle)) { if (next.size === 1) return current; next.delete(raceIdToToggle); } else next.add(raceIdToToggle);
      try { if (guide) window.localStorage.setItem(`supporter-guide-followed:${guide.edition.id}`, JSON.stringify([...next])); } catch { /* storage unavailable */ }
      return next;
    });
  };
  useEffect(() => { if (navigator.language.toLowerCase().startsWith("en")) setLocale("en"); }, []);
  const labels = COPY[locale];
  useEffect(() => {
    const controller = new AbortController();
    const url = `/api/supporter-guide?raceId=${encodeURIComponent(raceId)}`;
    const load = async () => {
      let response = await fetch(url, { signal: controller.signal });
      // A private format answers 404 anonymously: an active organizer of the
      // event receives the preview with their session.
      const accessToken = response.ok || response.status >= 500 ? null : readStoredSession()?.accessToken;
      if (accessToken) response = await fetch(url, { signal: controller.signal, cache: "no-store", headers: { Authorization: `Bearer ${accessToken}` } });
      if (!response.ok) throw new Error(`Supporter Guide request failed: ${response.status}`);
      return response.json() as Promise<SupporterGuidePayload>;
    };
    load().then(setGuide).catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [raceId]);
  // Same rules as the app: « Séjour » needs services of its own, a lone lodging link moves to « Pratique ».
  const model = useMemo(() => {
    if (!guide) return null;
    const followFormats = guide.formats.filter(hasFollowContent);
    const practicalRaceIds = new Set([
      ...guide.practical.access.map((item) => item.raceId),
      ...guide.practical.thirdPartyBibPickup.map((item) => item.raceId),
    ]);
    const stayMergedIntoPractical = guide.stayServices.length === 0 && Boolean(guide.lodgingPartner?.clickUrl);
    return {
      followFormats,
      practicalFormats: guide.formats.filter((format) => practicalRaceIds.has(format.raceId)),
      stayMergedIntoPractical,
      visible: {
        programme: (guide.timeline?.length ?? 0) > 0 || guide.formats.length > 0,
        follow: followFormats.length > 0,
        onsite: guide.onSiteServices.length > 0,
        stay: guide.stayServices.length > 0,
        practical: practicalRaceIds.size > 0 || stayMergedIntoPractical,
      } satisfies Record<Section, boolean>,
    };
  }, [guide]);
  useEffect(() => {
    if (model && !model.visible[active]) setActive(SECTIONS.find((section) => model.visible[section]) ?? "programme");
  }, [active, model]);
  if (failed) return <main className="mx-auto min-h-screen max-w-xl px-5 py-16"><h1 className="text-2xl font-semibold">{labels.unavailable}</h1><p className="mt-3 text-muted-foreground">{labels.unavailableBody}</p></main>;
  if (!guide || !model) return <main className="mx-auto min-h-screen max-w-xl px-5 py-16" aria-busy="true"><p>{labels.loading}</p></main>;

  const { visible } = model;
  const raceChoices = active === "practical" ? model.practicalFormats : model.followFormats;
  const currentFormat = raceChoices.find((format) => format.raceId === selectedRaceId) ?? raceChoices[0] ?? null;
  const distances = guide.formats.map((format) => format.distanceKm).filter((value) => value > 0);
  const days = countDays(guide.edition.startDate, guide.edition.endDate);
  const firstStart = (guide.timeline ?? []).find((entry) => entry.kind === "start") ?? null;
  const firstStartDay = firstStart && days && days > 1 ? isoDay(firstStart.date)?.toLocaleDateString(tag(locale), { weekday: "short", timeZone: "UTC" }) : null;
  const metrics = [
    { label: labels.races, value: String(guide.formats.length) },
    ...(distances.length > 0 ? [{
      label: labels.distances,
      value: distances.length === 1
        ? formatKm(distances[0]!, locale)
        // Rounded like a signpost: four metrics share a phone-wide strip.
        : `${Math.round(Math.min(...distances))}–${Math.round(Math.max(...distances))} km`,
    }] : []),
    ...(days ? [{ label: labels.days, value: String(days) }] : []),
    ...(firstStart ? [{ label: labels.firstStart, value: [firstStartDay, firstStart.time].filter(Boolean).join(" ") }] : []),
  ];
  const emergencyPhone = guide.practical.emergencyPhone;
  const heroImage = guide.edition.imageUrl && /^https?:\/\//i.test(guide.edition.imageUrl) ? guide.edition.imageUrl : null;
  const practicalAccess = currentFormat ? guide.practical.access.find((item) => item.raceId === currentFormat.raceId) : undefined;
  const practicalHasOwnContent = model.practicalFormats.length > 0;

  const raceTabs = raceChoices.length > 1 ? (
    <div role="tablist" aria-label={labels.races} className="flex gap-1 overflow-x-auto rounded-xl border border-border bg-card p-1 [scrollbar-width:none]">
      {raceChoices.map((format) => {
        const selected = format.raceId === currentFormat?.raceId;
        return (
          <button
            key={format.raceId}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => setSelectedRaceId(format.raceId)}
            className={`inline-flex min-h-10 shrink-0 grow items-center justify-center gap-2 rounded-lg px-3 text-sm font-semibold transition ${selected ? "bg-brand text-brand-foreground" : "text-muted-foreground hover:bg-brand-surface hover:text-brand"}`}
          >
            {format.name}
            <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-white/70" style={{ backgroundColor: formatColors[format.raceId] }} />
          </button>
        );
      })}
    </div>
  ) : null;

  const lodging = guide.lodgingPartner;
  const lodgingCard = lodging?.clickUrl ? (
    <LivretCard className="space-y-3">
      <LivretCardTitle>{labels.stayPartnerTitle}</LivretCardTitle>
      <a href={lodging.clickUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 rounded-xl border border-brand-border bg-brand-surface p-3 transition hover:border-brand">
        {lodging.mode === "partner" && lodging.logoUrl
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={lodging.logoUrl} alt="" className="h-10 w-10 shrink-0 rounded-lg bg-white object-contain p-1" />
          : <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand text-brand-foreground"><ServiceCategoryIcon category="accommodation" /></span>}
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-foreground">{lodging.mode === "partner" ? lodging.name : labels.bookingTitle}</span>
          <span className="block text-sm text-muted-foreground">{lodging.mode === "partner" ? lodging.headline : labels.bookingDescription}</span>
          <span className="block text-sm font-semibold text-brand">{lodging.mode === "partner" ? labels.discover : labels.bookingAction}</span>
        </span>
        <span aria-hidden="true" className="text-xl text-brand">›</span>
      </a>
      {lodging.mode === "affiliate" ? <p className="text-xs text-muted-foreground">{labels.affiliate}</p> : null}
    </LivretCard>
  ) : null;

  return <main className="mx-auto min-h-screen max-w-xl bg-background pb-20">
    <header className="relative isolate overflow-hidden px-5 pb-5 pt-4 text-white">
      {heroImage
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={heroImage} alt="" aria-hidden="true" className="absolute inset-0 -z-10 h-full w-full scale-110 object-cover blur-md" />
        : null}
      <div aria-hidden="true" className={`absolute inset-0 -z-10 ${heroImage ? "bg-[#1F3810]/80" : "bg-brand"}`} />
      {/* Top row of the app hero: emergency call, organizer links, then the language switch. */}
      <div className="flex flex-wrap items-center gap-2">
        {emergencyPhone ? (
          <a href={`tel:${emergencyPhone.replace(/[^\d+]/g, "")}`} aria-label={`${labels.callEmergency} : ${emergencyPhone}`} className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-rose-600 px-3 text-sm font-semibold text-white shadow-sm transition hover:bg-rose-700">
            <PhoneIcon className="h-4 w-4" /><span>{labels.emergency}</span><span className="font-mono tabular-nums">{emergencyPhone}</span>
          </a>
        ) : null}
        {guide.practical.links.map((link) => {
          const name = link.kind === "official" ? labels.officialWebsite : link.kind === "instagram" ? "Instagram" : "Facebook";
          return (
            <a key={link.url} href={link.url} target="_blank" rel="noopener noreferrer" aria-label={name} title={name} className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/20 text-white backdrop-blur transition hover:bg-white/30">
              {link.kind === "official" ? <GlobeIcon className="h-[18px] w-[18px]" /> : link.kind === "instagram" ? <InstagramIcon className="h-[18px] w-[18px]" /> : <FacebookIcon className="h-[18px] w-[18px]" />}
            </a>
          );
        })}
        <button type="button" className="ml-auto min-h-9 rounded-full border border-white/50 px-3 text-sm font-semibold" onClick={() => setLocale((value) => value === "fr" ? "en" : "fr")} aria-label={locale === "fr" ? "Display in English" : "Afficher en français"}>{locale === "fr" ? "EN" : "FR"}</button>
      </div>
      <p className="mt-5 text-xs font-semibold uppercase tracking-[0.16em] text-white/80">{labels.title}</p>
      <h1 className="mt-1 text-3xl font-bold leading-tight">{guide.edition.name}</h1>
      <p className="mt-1 text-sm text-white/90">{[formatRange(guide.edition.startDate, guide.edition.endDate, locale), guide.edition.location].filter(Boolean).join(" · ")}</p>
    </header>
    <dl className="flex gap-px border-b border-border bg-border">
      {metrics.map((metric) => (
        <div key={metric.label} className="min-w-0 flex-1 bg-card px-1 py-2.5 text-center">
          <dt className="text-[10px] font-medium uppercase leading-4 text-muted-foreground">{metric.label}</dt>
          <dd className="mt-0.5 whitespace-nowrap text-base font-bold tabular-nums text-foreground">{metric.value}</dd>
        </div>
      ))}
    </dl>
    {guide.organizerPreview ? <p className="mx-5 mt-4 rounded-md bg-amber-100 px-3 py-2 text-sm font-medium">{labels.preview}</p> : null}
    <div role="tablist" aria-label={labels.sections} className="sticky top-0 z-10 grid auto-cols-fr grid-flow-col border-b border-border bg-background/95 px-1 backdrop-blur">
      {SECTIONS.filter((section) => visible[section]).map((section) => (
        <button
          key={section}
          type="button"
          role="tab"
          aria-selected={active === section}
          onClick={() => { setActive(section); window.scrollTo({ top: 0 }); }}
          className={`flex min-h-14 min-w-0 flex-col items-center justify-center gap-0.5 border-b-2 px-1 py-1.5 text-xs font-semibold transition ${active === section ? "border-brand text-brand" : "border-transparent text-muted-foreground hover:text-foreground"}`}
        >
          <span aria-hidden="true">{SECTION_ICONS[section]}</span>
          <span className="truncate">{labels[section]}</span>
        </button>
      ))}
    </div>
    <div role="tabpanel" className="space-y-5 px-5 py-6">
      {guide.formats.length > 1 && active === "programme" ? <div className="space-y-2"><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{labels.following}</p><div className="flex flex-wrap gap-x-4 gap-y-1">{guide.formats.map((format) => { const on = followed?.has(format.raceId) ?? true; return <label key={format.raceId} title={format.name} className={`inline-flex min-h-9 cursor-pointer items-center gap-2 font-mono text-sm font-semibold ${on ? "text-foreground" : "text-muted-foreground"}`}><input type="checkbox" className="h-4 w-4" style={{ accentColor: formatColors[format.raceId] }} checked={on} onChange={() => toggleFollowed(format.raceId)} />{Math.round(format.distanceKm)} km</label>; })}</div></div> : null}
      {active === "programme" ? <Programme timeline={guide.timeline ?? []} kind={kind} onKind={setKind} followed={followed} now={now} locale={locale} formatColors={formatColors} /> : null}

      {active === "follow" ? (
        <>
          {raceTabs}
          {currentFormat ? (
            <section className="space-y-3">
              <div>
                <h2 className="flex items-center gap-2 text-xl font-semibold"><span aria-hidden className="h-3 w-3 rounded-full" style={{ backgroundColor: formatColors[currentFormat.raceId] }} />{currentFormat.name}</h2>
                <p className="text-sm font-medium tabular-nums text-muted-foreground">
                  {[
                    formatKm(currentFormat.distanceKm, locale),
                    typeof currentFormat.elevationGainM === "number" ? `D+ ${new Intl.NumberFormat(tag(locale)).format(Math.round(currentFormat.elevationGainM))} m` : null,
                    currentFormat.startTime ? `${labels.start} ${currentFormat.startTime}` : null,
                  ].filter(Boolean).join(" · ")}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">{labels.followLead}</p>
              </div>
              {(currentFormat.stops ?? []).map((stop) => <StopCard key={stop.id} stop={stop} raceDate={currentFormat.date} now={now} locale={locale} />)}
            </section>
          ) : <LivretEmpty>{labels.emptyFollow}</LivretEmpty>}
        </>
      ) : null}

      {active === "onsite" ? <LivretServicesPanel services={toServicesView(guide.onSiteServices)} labels={labels.services} /> : null}

      {active === "stay" ? (
        <>
          <LivretServicesPanel services={toServicesView(guide.stayServices)} labels={labels.services} showEmpty={false} />
          {lodgingCard}
        </>
      ) : null}

      {active === "practical" ? (
        <>
          {practicalHasOwnContent ? raceTabs : null}
          {practicalHasOwnContent && currentFormat ? (
            <>
              {practicalAccess
                ? <LivretAccessPanel access={toAccessView(practicalAccess, labels.accessItems, locale)} labels={labels.access} />
                : <LivretEmpty>{labels.emptyPractical}</LivretEmpty>}
              {guide.practical.thirdPartyBibPickup.filter((item) => item.raceId === currentFormat.raceId).map((item) => (
                <LivretCard key={item.raceId} className="space-y-2">
                  <LivretCardTitle icon={<BibIcon className="h-[18px] w-[18px]" />}>{labels.thirdPartyBibTitle}</LivretCardTitle>
                  <p className="text-sm leading-6 text-muted-foreground">{item.conditions ?? labels.thirdPartyBibAllowed}</p>
                </LivretCard>
              ))}
            </>
          ) : null}
          {/* A « Séjour » tab holding only the lodging link lives here instead, as in the app. */}
          {model.stayMergedIntoPractical ? lodgingCard : null}
        </>
      ) : null}
    </div>
  </main>;
}

type Kind = "all" | "start" | "arrival" | "awards" | "animations";
const KIND_OF: Record<SupporterGuideTimelineEntry["kind"], Exclude<Kind, "all">> = { start: "start", finish_cutoff: "arrival", arrival_estimate: "arrival", awards: "awards", animation: "animations" };
const localDate = (date: string | null | undefined, time: string | null | undefined) => {
  const day = /^(\d{4})-(\d{2})-(\d{2})/.exec(date ?? "");
  const clock = /^(\d{1,2}):(\d{2})/.exec(time ?? "");
  return day && clock ? new Date(Number(day[1]), Number(day[2]) - 1, Number(day[3]), Number(clock[1]), Number(clock[2])) : null;
};
const localIsoDay = (now: Date) => `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
const clockOf = (now: Date) => `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
const countdown = (target: Date, now: Date, locale: "fr" | "en") => {
  const minutes = Math.max(0, Math.round((target.getTime() - now.getTime()) / 60_000));
  const hours = Math.floor(minutes / 60);
  const duration = hours === 0 ? `${minutes} min` : `${hours} h ${String(minutes % 60).padStart(2, "0")}`;
  return locale === "fr" ? `dans ${duration}` : `in ${duration}`;
};

/** One colour per format, by increasing distance (same rule as the app). */
function resolveFormatColors(formats: Array<{ raceId: string; distanceKm: number; name: string }>): Record<string, string> {
  return Object.fromEntries([...formats]
    .sort((left, right) => left.distanceKm - right.distanceKm || left.name.localeCompare(right.name))
    .map((format, index) => [format.raceId, designColors.formats[index % designColors.formats.length]!]));
}

const ICON_PATHS: Record<string, string> = {
  start: "M8 5v14l11-7z",
  clock: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm1 4h-2v6l5 3 1-1.7-4-2.3z",
  awards: "M7 3h10v4a5 5 0 0 1-4 4.9V15h3v2H8v-2h3v-3.1A5 5 0 0 1 7 7zM5 4h2v3H5a2 2 0 0 1 0-3zm12 0h2a2 2 0 0 1 0 3h-2z",
  animation: "M9 17.5a2.5 2.5 0 1 1-2.5-2.5H9V5l10-2v12.5a2.5 2.5 0 1 1-2.5-2.5H19V6.4l-8 1.6v9.5z",
  done: "M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z",
};
const isPodium = (entry: SupporterGuideTimelineEntry) => entry.kind === "animation" && entry.animationType === "podium";
const iconOf = (entry: SupporterGuideTimelineEntry) => entry.kind === "start" ? "start" : entry.kind === "awards" || isPodium(entry) ? "awards" : entry.kind === "animation" ? "animation" : "clock";
/** Programme podiums sit under the "Podiums" filter with the race awards. */
const filterKindOf = (entry: SupporterGuideTimelineEntry): Exclude<Kind, "all"> => isPodium(entry) ? "awards" : KIND_OF[entry.kind];
const ANIMATION_TYPE_TEXT: Record<NonNullable<SupporterGuideTimelineEntry["animationType"]>, { fr: string; en: string }> = {
  animation: { fr: "Animation", en: "Activity" },
  concert: { fr: "Concert", en: "Concert" },
  kids_race: { fr: "Course enfants", en: "Kids race" },
  briefing: { fr: "Briefing", en: "Briefing" },
  village: { fr: "Village", en: "Village" },
  podium: { fr: "Podium", en: "Awards" },
  other: { fr: "Programme", en: "Schedule" },
};

function Programme({ timeline, kind, onKind, followed, now, locale, formatColors }: { timeline: SupporterGuideTimelineEntry[]; kind: Kind; onKind: (kind: Kind) => void; followed: Set<string> | null; now: Date; locale: "fr" | "en"; formatColors: Record<string, string> }) {
  const fr = locale === "fr";
  const mine = timeline.filter((entry) => entry.eventWide || !followed || followed.has(entry.raceId));
  const kinds = (["start", "arrival", "awards", "animations"] as const).filter((value) => mine.some((entry) => filterKindOf(entry) === value));
  const shown = mine.filter((entry) => kind === "all" || filterKindOf(entry) === kind);
  const today = localIsoDay(now);
  const label = { all: fr ? "Tout" : "All", start: fr ? "Départs" : "Starts", arrival: fr ? "Arrivées" : "Finishes", awards: fr ? "Podiums" : "Awards", animations: fr ? "Animations" : "Activities" };
  const kindText = { start: fr ? "Départ" : "Start", finish_cutoff: fr ? "Dernier coureur (arrivée)" : "Finish cutoff", arrival_estimate: fr ? "Arrivée estimée" : "Expected finish", awards: fr ? "Podium" : "Awards", animation: fr ? "Animation" : "Activity" };
  const entryKindText = (entry: SupporterGuideTimelineEntry) => {
    if (entry.kind !== "animation") return kindText[entry.kind];
    const typeText = ANIMATION_TYPE_TEXT[entry.animationType ?? "animation"] ?? ANIMATION_TYPE_TEXT.animation;
    return fr ? typeText.fr : typeText.en;
  };
  const audienceText = (audience: SupporterGuideTimelineEntry["audience"]) => audience === "women" ? (fr ? "1re femme" : "first woman") : (fr ? "1er homme" : "first man");
  return <>
    {kinds.length > 1 ? <div className="flex gap-2 overflow-x-auto">{(["all", ...kinds] as Kind[]).map((value) => <button key={value} type="button" aria-pressed={kind === value} onClick={() => onKind(value)} className={`min-h-11 shrink-0 rounded-md border px-4 text-sm font-semibold ${kind === value ? "border-brand bg-brand text-brand-foreground" : "border-border text-muted-foreground"}`}>{label[value]}</button>)}</div> : null}
    {shown.length === 0 ? <p className="text-muted-foreground">{fr ? "Rien pour ce filtre." : "Nothing for this filter."}</p> : null}
    {groupByDay(shown).map((day) => {
      const live = day.date === today;
      const dayPast = Boolean(day.date && day.date < today);
      const nextIndex = live ? day.entries.findIndex((entry) => (localDate(entry.date, entry.time)?.getTime() ?? 0) >= now.getTime()) : -1;
      const DayTag = dayPast ? "details" : "section";
      return <DayTag key={day.date ?? "undated"} className={`space-y-2 ${dayPast ? "opacity-60" : ""}`}>
        {dayPast ? <summary className="flex min-h-11 cursor-pointer items-center gap-3 text-lg font-semibold">{formatDay(day.date, locale)}<span className="text-sm font-medium text-muted-foreground">{fr ? "Terminé" : "Done"} · {day.entries.length}</span></summary> : <h2 className="flex items-center gap-3 text-lg font-semibold">{formatDay(day.date, locale) ?? (fr ? "Programme" : "Schedule")}{live ? <span className="rounded-full bg-success/15 px-2 py-0.5 text-xs font-semibold text-success">{fr ? "En direct" : "Live"} · {clockOf(now)}</span> : null}</h2>}
        <ol className="divide-y divide-border rounded-xl border border-border">
          {day.entries.map((entry, index) => {
            const at = localDate(entry.date, entry.time);
            const past = dayPast || (live && at !== null && at.getTime() < now.getTime());
            return <li key={entry.id}>
              {live && index === nextIndex ? <div className="flex items-center gap-2 px-4 py-1 text-xs font-semibold text-amber-700"><span className="h-0.5 flex-1 bg-amber-500" />{clockOf(now)} · {fr ? "maintenant" : "now"}<span className="h-0.5 flex-1 bg-amber-500" /></div> : null}
              <div className={`flex items-start gap-3 px-4 py-3 ${past ? "opacity-45" : ""}`}>
                <span className="w-14 shrink-0 font-mono text-lg font-semibold tabular-nums">{entry.time}</span>
                <span aria-hidden className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full" style={{ backgroundColor: past ? "#9CA3AF" : entry.eventWide ? designColors.brand.forest : formatColors[entry.raceId] ?? designColors.brand.forest }}>
                  <svg viewBox="0 0 24 24" width="16" height="16" fill="#fff"><path d={ICON_PATHS[past ? "done" : iconOf(entry)]} /></svg>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold" style={{ color: entry.eventWide ? designColors.brand.forest : formatColors[entry.raceId] ?? designColors.brand.forest }}>{past ? "✓ " : ""}{entryKindText(entry)}{entry.kind === "arrival_estimate" ? ` · ${audienceText(entry.audience)}` : entry.label && !entry.eventWide ? ` · ${entry.label}` : ""}{entry.endTime ? ` → ${entry.endTime}` : ""}</span>
                  <span className="flex items-center gap-2 font-semibold">{entry.eventWide ? null : <span aria-hidden className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: formatColors[entry.raceId] }} />}{entry.eventWide ? entry.label : entry.raceName}</span>
                  {entry.location ? <span className="block text-sm text-muted-foreground">{entry.location}</span> : null}
                  {entry.kind === "animation" && entry.description ? <span className="mt-1 block whitespace-pre-line text-sm text-muted-foreground">{entry.description}</span> : null}
                  {live && index === nextIndex && at ? <span className="mt-1 inline-block rounded-full bg-brand-surface px-2 py-0.5 text-xs font-semibold text-brand">{countdown(at, now, locale)}</span> : null}
                </span>
                {entry.kind === "start" && entry.mapsUrl && !past ? <a className="inline-flex min-h-11 shrink-0 items-center rounded-md border border-brand px-3 text-sm font-semibold text-brand" href={entry.mapsUrl} rel="noreferrer" target="_blank">{fr ? "Y aller" : "Directions"}</a> : null}
              </div>
            </li>;
          })}
        </ol>
      </DayTag>;
    })}
  </>;
}

function StopCard({ stop, raceDate, now, locale }: { stop: SupporterGuideStop; raceDate: string | null; now: Date; locale: "fr" | "en" }) {
  const fr = locale === "fr";
  const cutoffAt = stop.cutoff ? localDate(stop.cutoff.date ?? raceDate, stop.cutoff.time) : null;
  const closed = stop.endpoint !== "start" && Boolean(cutoffAt && cutoffAt.getTime() < now.getTime());
  const kicker = stop.endpoint === "start" ? (fr ? "Départ" : "Start") : stop.isFinish ? (fr ? "Arrivée" : "Finish") : null;
  const startTimes = stop.startTimes?.map((item) => (item.label ? `${item.label} ${item.time}` : item.time)).join(" · ");
  const expected = (["men", "women"] as const).flatMap((audience) => {
    const clock = stop.expectedArrivals?.[audience];
    return clock ? [`${fr ? "Arrivée estimée" : "Expected finish"} · ${audience === "men" ? (fr ? "1er homme" : "first man") : (fr ? "1re femme" : "first woman")} : ${formatCutoff(clock, null, raceDate, locale)}`] : [];
  });
  const roles = [stop.aidStation && !stop.isFinish ? (fr ? "Ravito" : "Aid station") : null, stop.encouragementAllowed ? (fr ? "Encouragement" : "Cheering") : null, stop.assistanceAllowed || stop.services.runnerAssistance ? "Assistance" : null].filter(Boolean);
  const access = stop.supportersAccess === "forbidden" ? (fr ? "Accompagnateurs interdits" : "No supporters") : stop.supportersAccess === "restricted" ? (fr ? "Accès accompagnateurs limité" : "Restricted supporter access") : stop.supportersAccess === "allowed" ? (fr ? "Accompagnateurs autorisés" : "Supporters allowed") : null;
  const services = [stop.services.water ? (fr ? "Eau" : "Water") : null, stop.services.food ? (fr ? "Nourriture" : "Food") : null, ...stop.services.amenities].filter(Boolean);
  const url = stop.mapsUrl ?? (stop.latitude !== null && stop.longitude !== null ? `https://www.google.com/maps/dir/?api=1&destination=${stop.latitude},${stop.longitude}` : null);
  return <article className={`rounded-xl border border-border p-4 ${closed ? "opacity-55" : ""}`}>
    <h3 className="font-semibold">{kicker ? `${kicker}${stop.name ? " · " : ""}` : ""}{stop.name} · {stop.kmMax !== null ? `${formatKm(stop.km, locale).replace(" km", "")}–${formatKm(stop.kmMax, locale)}` : formatKm(stop.km, locale)}</h3>
    {startTimes ? <p className="mt-1 font-semibold">{fr ? "Départ" : "Start"} : {startTimes}</p> : null}
    {expected.map((line) => <p key={line}>{line}</p>)}
    <p className="mt-1 text-sm text-muted-foreground">{[closed ? (fr ? "Fermé" : "Closed") : null, ...roles, access].filter(Boolean).join(" · ")}</p>
    {services.length ? <p className="text-sm text-muted-foreground">{services.join(" · ")}</p> : null}
    {stop.cutoff ? <p className="mt-2">{fr ? "Dernier coureur" : "Last runner"} : {formatCutoff(stop.cutoff, null, raceDate, locale)}</p> : null}
    {stop.maxStopMinutes ? <p>{fr ? "Arrêt max." : "Maximum stop"} : {stop.maxStopMinutes} min</p> : null}
    {stop.accessLabel ? <p className="mt-2">{stop.accessLabel}</p> : null}
    {stop.accessNote ? <p className="text-sm text-muted-foreground">{stop.accessNote}</p> : null}
    <div className="mt-3 flex gap-3">{url ? <a className="font-semibold text-brand underline" href={url} rel="noreferrer" target="_blank">{stop.endpoint ? (fr ? "Y aller" : "Directions") : (fr ? "Itinéraire" : "Directions")}</a> : null}{stop.planUrl ? <a className="font-semibold text-brand underline" href={stop.planUrl} rel="noreferrer" target="_blank">{fr ? "Plan" : "Map"}</a> : null}</div>
  </article>;
}

function groupByDay(entries: NonNullable<SupporterGuidePayload["timeline"]>) {
  const days: Array<{ date: string | null; entries: typeof entries }> = [];
  for (const entry of entries) {
    const current = days.at(-1);
    if (current && current.date === entry.date) current.entries.push(entry);
    else days.push({ date: entry.date, entries: [entry] });
  }
  return days;
}
