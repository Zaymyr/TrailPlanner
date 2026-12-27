import {
  clockToMinutes,
  isExplicitFinishName,
  normalizeSimpleClock,
  resolveOfficialCutoffSchedule,
} from "@trailplanner/shared";

import {
  buildRunnerOrganizerDetails,
  getOrganizerBibPickupLocations,
  parseOrganizerAidStationDetails,
  parseOrganizerEventDetails,
  parseOrganizerRaceDetails,
} from "./organizer-dashboard-details";
import {
  buildLivretParkingBlocks,
  buildLivretShuttleBlocks,
  type LivretAccessBlock,
} from "./livret-access-format";
import { readFinishCutoffDay } from "./finish-cutoff-day";
import type { OrganizerModuleKey } from "./organizer-modules";

/**
 * Web view of a published Livret coureur, built from the same immutable
 * publication the mobile app renders (`/api/racebook-data`). Sections, order
 * and wording follow the app tabs (Matériel, Dossard, Course, Accès,
 * Services) so a runner finds each piece of information in the same place.
 *
 * The emergency contact and the last-minute message are deliberately absent:
 * the indexable race page loads them client-side (see `LivretLiveNotices`).
 */

export type PublishedRacebookSource = {
  raceRow: Record<string, unknown>;
  stationRows: ReadonlyArray<Record<string, unknown>>;
  relayPointRows: ReadonlyArray<Record<string, unknown>>;
  startWaveRows: ReadonlyArray<Record<string, unknown>>;
  awardRows: ReadonlyArray<Record<string, unknown>>;
  editionServiceRows: ReadonlyArray<Record<string, unknown>>;
  modules: Record<OrganizerModuleKey, boolean>;
  publishedAt: string;
};

export type LivretGearItem = { key: string; label: string; note: string | null; cold: boolean; heat: boolean };

export type LivretBibLocation = {
  key: string;
  name: string;
  mapsUrl: string | null;
  days: Array<{ key: string; label: string; timeRanges: string[] }>;
};

export type LivretAidStation = {
  id: string;
  kind: "start" | "station" | "finish";
  name: string;
  km: number;
  /** Forecast point of the row in `/api/race-weather`: `start`, `aid-<order>`, `finish`. */
  weatherPointId: string;
  /** Start time on the start row, official cutoff elsewhere ("14:30", "J+1 · 01:00" or the organizer wording). */
  clock: string | null;
  /** Distance and elevation since the previous row. */
  leg: { fromName: string | null; distanceKm: number; gainM: number | null; lossM: number | null } | null;
  services: string[];
  products: Array<{ id: string; label: string; note: string | null }>;
  maxStopMinutes: number | null;
  supportersAccess: "allowed" | "restricted" | "forbidden" | null;
  note: string | null;
};

export type LivretCourseTabKey = "route" | "start-waves" | "aid-stations" | "relay" | "awards";

export type LivretAccessLocation = { key: string; label: string; value: string; mapsUrl: string | null };
/** `blocks`: structured parkings / shuttle lines, one block each; `lines` then holds only a short summary. */
export type LivretAccessTransport = { key: "parking" | "shuttles"; title: string; lines: string[]; schedule: string | null; blocks?: LivretAccessBlock[] };

export type LivretServiceCategory = "restaurant" | "accommodation" | "recovery" | "other";
export type LivretService = {
  id: string;
  name: string;
  description: string | null;
  address: string | null;
  distanceKm: number | null;
  directionsUrl: string | null;
  websiteUrl: string | null;
  phoneUrl: string | null;
};

export type PublicRacebook = {
  publishedAt: string;
  supporterGuideAvailable: boolean;
  weatherPlan: "normal" | "cold" | "heat";
  /** « Infos coureur » lines shown above the tabs, as in the app. */
  runnerInfoLines: string[];
  startTime: string | null;
  finishCutoff: string | null;
  /** Official time limit ("17 h 30"), when start and finish cutoff resolve. */
  maximumDuration: string | null;
  gear: { required: LivretGearItem[]; recommended: LivretGearItem[]; weather: LivretGearItem[]; notes: string[] };
  bib: { locations: LivretBibLocation[]; fallbackSchedule: string | null; documents: string[]; rules: string[] };
  course: {
    showRoute: boolean;
    showElevationProfile: boolean;
    constraints: string[];
    startWaves: Array<{ id: string; name: string; startTime: string; criterion: string | null }>;
    aidStations: LivretAidStation[];
    aidStationsEnabled: boolean;
    relaySegments: Array<{ from: string; to: string; distanceKm: number; handoverTime: string | null; cutoffTime: string | null; note: string | null }>;
    awards: Array<{ time: string; items: Array<{ id: string; label: string; audience: "women" | "men" | "mixed"; placeFrom: number; placeTo: number; location: string | null; reward: string | null }> }>;
  };
  access: {
    locations: LivretAccessLocation[];
    priorityItems: Array<{ label: string; value: string }>;
    transports: LivretAccessTransport[];
    generalMapUrl: string | null;
  };
  services: {
    groups: Array<{ category: LivretServiceCategory; services: LivretService[] }>;
    legacySections: Array<{ title: string; value: string }>;
  };
};

/** Same wording as the mobile FR locale (`apps/mobile/locales/fr.ts`, `catalog.racebook*`). */
export const LIVRET_COPY = {
  title: "Livret coureur",
  tabs: { gear: "Matériel", bib: "Dossard", course: "Course", access: "Accès", services: "Services" },
  courseTabs: { route: "Tracé", "start-waves": "SAS", "aid-stations": "Ravitos", relay: "Relais", awards: "Podiums" },
  runnerInfo: "Infos coureur",
  weatherAlertTitle: "Alerte météo",
  weatherCold: "Météo froide annoncée : vérifie ton matériel",
  weatherHeat: "Forte chaleur annoncée : vérifie ton matériel",
  lastMinute: "Dernière minute",
  emergency: "Urgence",
  call: "Appeler",
  organizerLinks: "Liens de l’organisateur",
  officialWebsite: "Site officiel",
  gearRequired: "Matériel obligatoire",
  gearRecommended: "Matériel conseillé",
  gearConditional: "Selon les conditions",
  gearCold: "En cas de grand froid",
  gearHeat: "En cas de forte chaleur",
  emptyGear: "Aucune consigne matériel publiée pour ce format.",
  bibWhereAndWhen: "Où et quand",
  bibDocuments: "Documents à avoir",
  bibWindow: "Plage horaire",
  additionalInfo: "Informations complémentaires",
  emptyBib: "Aucune information de retrait de dossard publiée pour cet événement.",
  openMaps: "Ouvrir dans Maps",
  courseConstraints: "Contraintes de course",
  courseMap: "Carte de course",
  courseProfile: "Profil de course",
  aidStations: "Ravitaillements",
  emptyAidStations: "Aucun ravito publié pour ce format.",
  aidProducts: "Produits disponibles",
  aidCutoff: "Barrière horaire",
  fromStart: "Depuis le départ",
  fromPrevious: "Depuis {name}",
  start: "Départ",
  finish: "Arrivée",
  relay: "Relais",
  relayLeg: "Relais {number}",
  relayHandover: "Passage prévu",
  awards: "Podiums & récompenses",
  waveBibNumbers: "Dossards",
  waveAll: "Tous les participants",
  awardWomen: "Femmes",
  awardMen: "Hommes",
  awardMixed: "Mixte",
  supporterGuide: "Livret supporter",
  supporterGuideShare: "Partager à mes proches",
  planInviteTitle: "Estime tes heures de passage",
  planInviteBody: "Crée ton plan pour savoir à quelle heure tu passes à chaque ravito et vérifier les barrières horaires.",
  createPlan: "Créer mon plan",
  accessEssential: "À retenir",
  accessImportant: "Information importante",
  accessRestrictions: "Restrictions",
  accessLocations: "Départ et arrivée",
  accessSameLocation: "Même lieu pour le départ et l’arrivée",
  accessStart: "Lieu de départ",
  accessFinish: "Lieu d’arrivée",
  accessGettingThere: "Venir sur place",
  accessParking: "Parkings",
  accessShuttles: "Navettes",
  accessSchedule: "Horaires",
  accessGeneralMap: "Ouvrir la carte générale",
  bookShuttle: "Réserver ma navette",
  openLink: "Ouvrir le lien",
  emptyAccess: "Aucune information d'accès publiée pour ce format.",
  serviceWebsite: "Voir le site",
  emptyServices: "Aucun service publié pour cette édition.",
  serviceCategories: {
    restaurant: "Restaurants",
    accommodation: "Hébergements",
    recovery: "Massage et récupération",
    other: "Autres services",
  },
  serviceSupporters: "Accompagnants",
  servicePartners: "Partenaires",
  maximumTime: "Temps max",
} as const;

const record = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
const firstRecord = (value: unknown) => record(Array.isArray(value) ? value[0] : value);
const text = (value: unknown) => (typeof value === "string" && value.trim() ? value.trim() : null);
const number = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value)
    ? value
    : typeof value === "string" && value.trim() && Number.isFinite(Number(value))
      ? Number(value)
      : null;
const present = <T,>(value: T | null | undefined | false | ""): value is T => Boolean(value);

const mapsSearchUrl = (query: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;

export const telephoneUrl = (phone: string) => `tel:${phone.replace(/[^\d+]/g, "")}`;

const formatBibDay = (value: string | null): string | null => {
  if (!value) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!match) return value;
  const label = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]))).toLocaleDateString("fr-FR", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
  return label.charAt(0).toLocaleUpperCase("fr-FR") + label.slice(1);
};

const formatElapsedClock = (departureClock: string | null, elapsedMinutes: number): string | null => {
  const departureMinute = clockToMinutes(departureClock);
  if (departureMinute === null) return null;
  const absolute = departureMinute + Math.round(elapsedMinutes);
  const dayOffset = Math.floor(absolute / 1440);
  const minuteOfDay = absolute % 1440;
  const clock = `${String(Math.floor(minuteOfDay / 60)).padStart(2, "0")}:${String(minuteOfDay % 60).padStart(2, "0")}`;
  return dayOffset === 0 ? clock : `J+${dayOffset} · ${clock}`;
};

const formatDuration = (minutes: number) => `${Math.floor(minutes / 60)} h ${String(Math.round(minutes % 60)).padStart(2, "0")}`;

/** Straight-line distance, rounded like the app's service rows. */
const approximateDistanceKm = (fromLat: number | null, fromLng: number | null, toLat: number | null, toLng: number | null) => {
  if (fromLat === null || fromLng === null || toLat === null || toLng === null) return null;
  const rad = Math.PI / 180;
  const dLat = (toLat - fromLat) * rad;
  const dLng = (toLng - fromLng) * rad;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(fromLat * rad) * Math.cos(toLat * rad) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * 6371 * Math.asin(Math.sqrt(a)) * 10) / 10;
};

const FINISH_ID = "__finish__";
const DOCUMENT_LABELS = {
  id_card: "Pièce d’identité",
  registration_qr: "QR d’inscription",
  medical_certificate: "Certificat médical",
  license_or_pps: "Licence ou PPS",
  parental_authorization: "Autorisation parentale",
} as const;

export function buildPublicRacebook(source: PublishedRacebookSource): PublicRacebook {
  const { modules } = source;
  const raceRow = source.raceRow;
  const eventRow = firstRecord(raceRow.race_events);
  const eventDetails = parseOrganizerEventDetails(eventRow.organizer_details);
  const raceDetails = parseOrganizerRaceDetails(raceRow.organizer_details);
  const runner = buildRunnerOrganizerDetails(eventDetails, raceDetails);
  const distanceKm = number(raceRow.distance_km) ?? 0;
  const raceDate = text(raceRow.race_date);
  const participationMode = text(raceRow.participation_mode);

  // --- Course: start waves, cutoffs, aid stations, relay, awards -----------------------------
  const startWaves = (modules.start_waves ? source.startWaveRows : [])
    .flatMap((row) => {
      const name = text(row.name);
      const startTime = (text(row.start_time) ?? "").slice(0, 5);
      if (!name || !startTime) return [];
      const type = text(row.eligibility_type);
      const criterion = type === "bib_range"
        ? `${LIVRET_COPY.waveBibNumbers} ${number(row.bib_number_min)}–${number(row.bib_number_max)}`
        : type === "estimated_finish_time"
          ? `${number(row.finish_minutes_min)}–${number(row.finish_minutes_max)} min`
          : type === "pace"
            ? `${number(row.pace_seconds_min)}–${number(row.pace_seconds_max)} s/km`
            : type === "custom"
              ? text(row.eligibility_note)
              : LIVRET_COPY.waveAll;
      return [{ id: String(row.id), name, startTime, criterion, orderIndex: number(row.order_index) ?? 0 }];
    })
    .sort((left, right) => left.orderIndex - right.orderIndex || left.startTime.localeCompare(right.startTime))
    .map(({ orderIndex: _orderIndex, ...wave }) => wave);

  const startTime = normalizeSimpleClock(runner.schedule.startTime) ?? startWaves[0]?.startTime ?? null;

  const stations = (modules.aid_stations ? source.stationRows : [])
    .flatMap((row) => {
      const name = text(row.name);
      const km = number(row.km);
      if (!name || km === null) return [];
      return [{ row, id: String(row.id), name, km, orderIndex: number(row.order_index) ?? 0, details: parseOrganizerAidStationDetails(row.organizer_details) }];
    })
    .sort((left, right) => left.orderIndex - right.orderIndex || left.km - right.km);
  const lastStation = stations.at(-1);
  const finishStation = lastStation && isExplicitFinishName(lastStation.name) ? lastStation : null;
  const finishCutoffText = runner.schedule.finishCutoffTime ?? finishStation?.details.cutoffTime ?? null;
  const finishCutoffDay = runner.schedule.finishCutoffDayOffset
    ?? finishStation?.details.cutoffDayOffset
    ?? readFinishCutoffDay(startTime, finishCutoffText, runner.schedule.cutoffNote);
  const isAtFinish = (km: number) => Math.abs(km - distanceKm) <= 0.2;
  const cutoffSchedule = resolveOfficialCutoffSchedule(startTime, raceDate, [
    ...stations
      .filter((station) => station.id !== finishStation?.id)
      .map((station) => ({
        id: station.id,
        km: station.km,
        cutoff: isAtFinish(station.km) ? finishCutoffText ?? station.details.cutoffTime : station.details.cutoffTime,
        dayOffset: isAtFinish(station.km) ? finishCutoffDay ?? station.details.cutoffDayOffset : station.details.cutoffDayOffset,
      })),
    { id: FINISH_ID, km: Math.max(distanceKm, finishStation?.km ?? 0), cutoff: finishCutoffText, dayOffset: finishCutoffDay },
  ]);
  const cutoffDisplay = (id: string, fallback: string | null) => {
    const minute = cutoffSchedule[id];
    return (minute === undefined ? null : formatElapsedClock(startTime, minute)) ?? normalizeSimpleClock(fallback) ?? fallback;
  };
  const finishCutoff = cutoffDisplay(FINISH_ID, finishCutoffText);
  const maximumMinutes = cutoffSchedule[FINISH_ID];

  const stationServices = (station: (typeof stations)[number]) => [
    station.row.water_available !== false ? "Eau" : null,
    station.row.solid_available !== false ? "Nourriture" : null,
    station.row.assistance_allowed !== false ? "Assistance" : null,
    station.details.dropBagAvailable ? "Sac d'allègement" : null,
    station.details.amenities.toilets ? "Toilettes" : null,
    station.details.amenities.shelter ? "Abri" : null,
    station.details.amenities.medical ? "Soins" : null,
    station.details.amenities.hotDrinks ? "Boisson chaude" : null,
    station.details.amenities.hotFood ? "Repas chaud" : null,
  ].filter(present);
  const stationProducts = (station: (typeof stations)[number]) =>
    !modules.official_products || !Array.isArray(station.row.race_aid_station_products)
      ? []
      : (station.row.race_aid_station_products as unknown[])
          .flatMap((value) => {
            const item = record(value);
            const product = firstRecord(item.products);
            const label = [text(product.brand), text(product.name)].filter(present).join(" · ");
            return label ? [{ id: String(item.id), label, note: text(item.notes), orderIndex: number(item.order_index) ?? 0 }] : [];
          })
          .sort((left, right) => left.orderIndex - right.orderIndex)
          .map(({ orderIndex: _orderIndex, ...product }) => product);

  const aidStations: LivretAidStation[] = [];
  if (stations.length > 0) {
    const emptyRow = { services: [], products: [], maxStopMinutes: null, supportersAccess: null, note: null };
    aidStations.push({ ...emptyRow, id: "start", kind: "start", name: LIVRET_COPY.start, km: 0, weatherPointId: "start", clock: startTime, leg: null });
    let previous: { name: string | null; km: number; gain: number | null; loss: number | null } = { name: null, km: 0, gain: 0, loss: 0 };
    const leg = (km: number, gain: number | null, loss: number | null) => ({
      fromName: previous.name,
      distanceKm: Math.max(0, Math.round((km - previous.km) * 10) / 10),
      gainM: gain !== null && previous.gain !== null ? Math.max(0, Math.round(gain - previous.gain)) : null,
      lossM: loss !== null && previous.loss !== null ? Math.max(0, Math.round(loss - previous.loss)) : null,
    });
    for (const station of stations) {
      const isFinish = station.id === finishStation?.id;
      const gain = station.details.cumulativeElevationGainM;
      const loss = station.details.cumulativeElevationLossM;
      aidStations.push({
        id: station.id,
        kind: isFinish ? "finish" : "station",
        name: isFinish ? LIVRET_COPY.finish : station.name,
        km: station.km,
        weatherPointId: isFinish ? "finish" : `aid-${station.orderIndex}`,
        clock: isFinish ? finishCutoff : cutoffDisplay(station.id, station.details.cutoffTime),
        leg: leg(station.km, gain, loss),
        services: stationServices(station),
        products: stationProducts(station),
        maxStopMinutes: station.details.maxStopMinutes,
        supportersAccess: station.details.supportersAccess,
        note: station.details.organizerNote ?? text(station.row.notes) ?? station.details.note,
      });
      previous = { name: station.name, km: station.km, gain, loss };
    }
    if (!finishStation) {
      const totalGain = number(raceRow.elevation_gain_m);
      const totalLoss = number(raceRow.elevation_loss_m);
      aidStations.push({
        ...emptyRow,
        id: "finish",
        kind: "finish",
        name: LIVRET_COPY.finish,
        km: distanceKm,
        weatherPointId: "finish",
        clock: finishCutoff,
        // A stored descent of 0 is an import placeholder, not a measured value.
        leg: leg(distanceKm, totalGain, totalLoss && totalLoss > 0 ? totalLoss : null),
      });
    }
  }

  const relayBoundaries = modules.relay && participationMode !== null && participationMode !== "solo"
    ? [
        { name: LIVRET_COPY.start as string, km: 0, handoverTime: null as string | null, cutoffTime: null as string | null, note: null as string | null },
        ...source.relayPointRows
          .flatMap((row) => {
            const name = text(row.name);
            const km = number(row.km);
            return name && km !== null
              ? [{ name, km, handoverTime: text(row.handover_time), cutoffTime: text(row.cutoff_time), note: text(row.notes), orderIndex: number(row.order_index) ?? 0 }]
              : [];
          })
          .sort((left, right) => left.orderIndex - right.orderIndex),
        { name: LIVRET_COPY.finish as string, km: distanceKm, handoverTime: null, cutoffTime: null, note: null },
      ]
    : [];
  const relaySegments = relayBoundaries.length > 2
    ? relayBoundaries.slice(0, -1).map((from, index) => {
        const to = relayBoundaries[index + 1]!;
        return {
          from: from.name,
          to: to.name,
          distanceKm: Math.max(0, Math.round((to.km - from.km) * 10) / 10),
          handoverTime: normalizeSimpleClock(to.handoverTime) ?? to.handoverTime,
          cutoffTime: normalizeSimpleClock(to.cutoffTime) ?? to.cutoffTime,
          note: to.note,
        };
      })
    : [];

  const awardsByTime = new Map<string, PublicRacebook["course"]["awards"][number]["items"]>();
  for (const row of modules.awards ? source.awardRows : []) {
    const label = text(row.category_label);
    const time = (text(row.podium_time) ?? "").slice(0, 5);
    if (!label || !time) continue;
    const audience = text(row.audience);
    awardsByTime.set(time, [
      ...(awardsByTime.get(time) ?? []),
      {
        id: String(row.id),
        label,
        audience: audience === "women" || audience === "men" ? audience : "mixed",
        placeFrom: number(row.place_from) ?? 1,
        placeTo: number(row.place_to) ?? 1,
        location: text(row.podium_location),
        reward: text(row.reward_note),
      },
    ]);
  }

  // --- Matériel ------------------------------------------------------------------------------
  const equipmentItems = modules.equipment ? runner.equipmentStatus.items : [];
  const toGearItem = (item: (typeof equipmentItems)[number], index: number): LivretGearItem => ({
    key: item.id ?? `${item.label}-${index}`,
    label: item.label,
    note: item.note,
    cold: item.cold,
    heat: item.heat,
  });

  // --- Dossard -------------------------------------------------------------------------------
  const bib = runner.bibPickup;
  const bibLocations: LivretBibLocation[] = modules.bib_pickup
    ? getOrganizerBibPickupLocations(bib).flatMap((pickup, index) => {
        const name = pickup.location ?? pickup.locationDetails.label;
        if (!name) return [];
        const days = new Map<string, LivretBibLocation["days"][number]>();
        pickup.slots.forEach((slot, slotIndex) => {
          const key = slot.date ?? `undated-${slotIndex}`;
          const range = [normalizeSimpleClock(slot.startTime) ?? slot.startTime, normalizeSimpleClock(slot.endTime) ?? slot.endTime]
            .filter(present)
            .join(" – ");
          const day = days.get(key) ?? { key, label: formatBibDay(slot.date) ?? LIVRET_COPY.bibWindow, timeRanges: [] };
          if (range) day.timeRanges.push(range);
          days.set(key, day);
        });
        return [{
          key: `${name}-${index}`,
          name,
          // A plain typed address still gets directions, like Accès.
          mapsUrl: pickup.locationDetails.googleMapsUrl ?? mapsSearchUrl(name),
          days: [...days.values()],
        }];
      })
    : [];
  const bibDocuments = !modules.bib_pickup
    ? []
    : bib.requiredDocumentKinds.length > 0
      ? bib.requiredDocumentKinds.map((kind) => (kind === "other" ? bib.requiredDocumentsOther ?? "Autre document" : DOCUMENT_LABELS[kind]))
      : bib.requiredDocuments
        ? [bib.requiredDocuments]
        : [];
  const bibRules = modules.bib_pickup
    ? [
        bib.thirdPartyPickupAllowed === true ? "Retrait par tiers autorisé" : null,
        bib.thirdPartyPickupAllowed === true ? bib.thirdPartyPickupConditions : null,
        bib.equipmentCheck === true ? "Contrôle matériel prévu" : null,
        bib.note,
      ].filter(present)
    : [];

  // --- Accès ---------------------------------------------------------------------------------
  const access = runner.access;
  const enabled = access.enabledSections;
  const normalizeAddress = (value: string | null) => value?.trim().toLocaleLowerCase("fr").replace(/\s+/g, " ") ?? "";
  const sameLocation = Boolean(normalizeAddress(access.startAddress) && normalizeAddress(access.startAddress) === normalizeAddress(access.finishAddress));
  const accessLocations: LivretAccessLocation[] = !modules.access
    ? []
    : sameLocation
      ? [{
          key: "start-finish",
          label: LIVRET_COPY.accessSameLocation,
          value: access.startAddress!,
          mapsUrl: access.startLocation.googleMapsUrl ?? access.finishLocation.googleMapsUrl,
        }]
      : [
          access.startAddress ? { key: "start", label: LIVRET_COPY.accessStart, value: access.startAddress, mapsUrl: access.startLocation.googleMapsUrl } : null,
          access.finishAddress ? { key: "finish", label: LIVRET_COPY.accessFinish, value: access.finishAddress, mapsUrl: access.finishLocation.googleMapsUrl } : null,
        ].filter(present);
  const transports: LivretAccessTransport[] = [];
  if (modules.access && enabled.officialParkings && (access.parkings.length > 0 || access.officialParkings)) {
    transports.push({
      key: "parking",
      title: LIVRET_COPY.accessParking,
      lines: access.parkings.length > 0
        ? []
        : [access.officialParkings!],
      schedule: null,
      ...(access.parkings.length > 0 ? { blocks: buildLivretParkingBlocks(access.parkings) } : {}),
    });
  }
  if (modules.access && enabled.shuttles && (access.shuttleLines.length > 0 || access.shuttles || access.shuttleSchedule)) {
    transports.push({
      key: "shuttles",
      title: LIVRET_COPY.accessShuttles,
      lines: access.shuttleLines.length > 0
        ? []
        : [access.shuttles ?? access.shuttleSchedule!],
      schedule: access.shuttleLines.length > 0 ? null : access.shuttles ? access.shuttleSchedule : null,
      ...(access.shuttleLines.length > 0 ? { blocks: buildLivretShuttleBlocks(access.shuttleLines) } : {}),
    });
  }

  // --- Services ------------------------------------------------------------------------------
  const originLat = access.startLocation.lat ?? number(raceRow.start_lat) ?? raceDetails.raceLocation.lat ?? eventDetails.eventLocation.lat;
  const originLng = access.startLocation.lng ?? number(raceRow.start_lng) ?? raceDetails.raceLocation.lng ?? eventDetails.eventLocation.lng;
  const serviceRows = (modules.services ? source.editionServiceRows : []).flatMap((row) => {
    const name = text(row.name);
    const type = text(row.service_type);
    if (!name || (type !== "restaurant" && type !== "accommodation" && type !== "recovery" && type !== "other")) return [];
    const latitude = number(row.latitude);
    const longitude = number(row.longitude);
    const phone = text(row.phone);
    return [{
      category: type as LivretServiceCategory,
      orderIndex: number(row.order_index) ?? 0,
      service: {
        id: String(row.id),
        name,
        description: text(row.description),
        address: text(row.address),
        distanceKm: approximateDistanceKm(originLat, originLng, latitude, longitude),
        directionsUrl: text(row.google_maps_url) ?? (latitude !== null && longitude !== null
          ? `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`
          : null),
        websiteUrl: text(row.website_url),
        phoneUrl: phone ? telephoneUrl(phone) : null,
      } satisfies LivretService,
    }];
  }).sort((left, right) => left.orderIndex - right.orderIndex);
  const structuredTypes = new Set(serviceRows.map((row) => row.category));
  const services = runner.services;
  const legacyCandidates: Array<{ title: string; value: string | null }> = [
    { title: LIVRET_COPY.serviceSupporters, value: services.supporters },
    { title: LIVRET_COPY.serviceCategories.accommodation, value: structuredTypes.has("accommodation") ? null : services.accommodations },
    { title: LIVRET_COPY.serviceCategories.restaurant, value: structuredTypes.has("restaurant") ? null : services.restaurants },
    { title: LIVRET_COPY.serviceCategories.recovery, value: structuredTypes.has("recovery") ? null : services.recovery },
    { title: LIVRET_COPY.servicePartners, value: services.partners },
    { title: LIVRET_COPY.additionalInfo, value: services.note },
  ];
  const legacySections = modules.services
    ? legacyCandidates.flatMap((section) => (section.value ? [{ title: section.title, value: section.value }] : []))
    : [];

  // --- Infos coureur -------------------------------------------------------------------------
  const info = runner.runnerInfo;
  const rules = info.rulesDetails.keyRules;
  const briefing = info.briefingDetails;
  const runnerInfoLines = enabled.runnerInfo === false
    ? []
    : [
        info.startAreaDetails.location.label
          ? `Zone de départ : ${info.startAreaDetails.location.label}${info.startAreaDetails.opensAt ? ` · ouverture ${info.startAreaDetails.opensAt}` : ""}`
          : null,
        briefing.date || briefing.time || briefing.location.label
          ? `Briefing${briefing.mandatory ? " obligatoire" : ""} : ${[briefing.date, briefing.time, briefing.location.label].filter(present).join(" · ")}`
          : null,
        rules.polesAllowed ? `Bâtons : ${{ allowed: "autorisés", partial: "partiellement autorisés", forbidden: "interdits" }[rules.polesAllowed]}` : null,
        rules.cupRequired === true ? "Gobelet obligatoire" : null,
        rules.musicAllowed !== null ? `Musique : ${rules.musicAllowed ? "autorisée" : "interdite"}` : null,
        rules.outsideAssistanceForbidden === true ? "Assistance extérieure interdite" : null,
        info.startArea,
        info.briefing,
        info.rules,
        info.note,
      ].filter(present);

  return {
    publishedAt: source.publishedAt,
    supporterGuideAvailable: modules.supporter_guide,
    weatherPlan: runner.equipmentStatus.weatherPlan,
    runnerInfoLines,
    startTime,
    finishCutoff,
    maximumDuration: maximumMinutes === undefined ? null : formatDuration(maximumMinutes),
    gear: {
      required: equipmentItems.filter((item) => item.active && item.required).map(toGearItem),
      recommended: equipmentItems.filter((item) => item.active && !item.required).map(toGearItem),
      weather: equipmentItems.filter((item) => !item.active).map(toGearItem),
      notes: modules.equipment ? [runner.equipment.note].filter(present) : [],
    },
    bib: {
      locations: bibLocations,
      fallbackSchedule: modules.bib_pickup ? bib.schedule : null,
      documents: bibDocuments,
      rules: bibRules,
    },
    course: {
      showRoute: raceDetails.gpxDisplay.showRoute,
      showElevationProfile: raceDetails.gpxDisplay.showElevationProfile,
      constraints: [runner.schedule.cutoffNote, runner.schedule.note].filter(present),
      startWaves,
      aidStations,
      aidStationsEnabled: modules.aid_stations,
      relaySegments,
      awards: [...awardsByTime.entries()].sort(([left], [right]) => left.localeCompare(right)).map(([time, items]) => ({ time, items })),
    },
    access: {
      locations: accessLocations,
      priorityItems: modules.access
        ? [
            access.note ? { label: LIVRET_COPY.accessImportant, value: access.note } : null,
            enabled.roadRestrictions && access.roadRestrictions ? { label: LIVRET_COPY.accessRestrictions, value: access.roadRestrictions } : null,
          ].filter(present)
        : [],
      transports,
      generalMapUrl: modules.access && enabled.mapUrl ? access.mapUrl : null,
    },
    services: {
      groups: (["restaurant", "accommodation", "recovery", "other"] as const)
        .map((category) => ({ category, services: serviceRows.filter((row) => row.category === category).map((row) => row.service) }))
        .filter((group) => group.services.length > 0),
      legacySections,
    },
  };
}

/** Course sub-tabs in the app's order; a sub-tab without content is not offered. */
export function resolveLivretCourseTabs(racebook: PublicRacebook, hasRouteContent: boolean): LivretCourseTabKey[] {
  const keys: LivretCourseTabKey[] = [];
  if (hasRouteContent) keys.push("route");
  if (racebook.course.startWaves.length > 0) keys.push("start-waves");
  if (racebook.course.aidStationsEnabled) keys.push("aid-stations");
  if (racebook.course.relaySegments.length > 0) keys.push("relay");
  if (racebook.course.awards.length > 0) keys.push("awards");
  return keys;
}
