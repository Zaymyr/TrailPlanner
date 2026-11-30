import { formatDayMonth, formatKm, formatNumber, upper } from "./carousel-format";

/**
 * « Le brief » (pure): cover, cutoffs or aid stations, then the livret coureur or the plan de course.
 * Rules: docs/05-integrations/instagram-carousels.md (« Le brief »). Dates are absolute: never a
 * relative « J−8 ».
 */

export type BriefPalette = "night" | "day";

export type BriefStation = {
  name: string;
  km: number;
  waterAvailable: boolean;
  solidAvailable: boolean;
  cutoffTime: string | null;
};

export type BriefInput = {
  eventName: string;
  raceTitle: string;
  shortLabel: string;
  raceDate: string;
  distanceKm: number;
  elevationGainM: number | null;
  stations: BriefStation[];
  finishCutoffTime: string | null;
  nightStart: boolean;
  /** Organizer livret coureur: bought (paid tier with RaceBook) and published for this format. */
  livret: { available: boolean; equipment: boolean; bibPickup: boolean; access: boolean; services: boolean };
};

export type BriefChip = { text: string; tone: "ok" | "warn" };
export type BriefRow = { kmLabel: string; big: string; name: string; chips: BriefChip[] };
export type BriefSign = { title: string; detail: string };
/** Distance between two points of the course (start, aid stations, finish); `weight` is its length in km. */
export type BriefGap = { text: string; weight: number; longest: boolean };

export type BriefSnapshot = {
  series: "brief";
  palette: BriefPalette;
  label: string;
  cover: { eyebrow: string; headline: string; km: string; dplus: string | null; third: { value: string; label: string } };
  stations: {
    kind: "cutoffs" | "ravitos";
    title: string;
    lead: string;
    density: "tall" | "medium" | "compact";
    rows: BriefRow[];
    more: number;
    /** « Les ravitos » up to BRIEF_TIMELINE_MAX stations: one gap before each row and one to the finish. */
    gaps: BriefGap[] | null;
    finishKm: string;
  };
  closing: { kind: "livret" | "plan"; title: string; lead: string; cta: string; signs: BriefSign[] };
};

/** Station rows: tall up to 5, medium up to 8, compact up to 12; the rest is counted. */
/** Tiers whose edition right includes the livret coureur (`racebook.publish`). */
const LIVRET_TIERS = new Set(["essential", "complete", "signature"]);
/** Entitlement sources that mean the organizer actually paid (Stripe or bank transfer). */
const PAID_SOURCES = new Set(["stripe", "manual_payment"]);

/**
 * A paid livret: an active edition entitlement whose tier includes the RaceBook (Essentiel, Complet,
 * Signature) and whose source is a real payment. Admin, complimentary, legacy and system rights do
 * not count.
 */
export const isPaidLivretEntitlement = (row: { tier: string; status: string; source: string }) =>
  row.status === "active" && LIVRET_TIERS.has(row.tier) && PAID_SOURCES.has(row.source);

export const BRIEF_ROWS_MAX = 12;
/** Up to this many aid stations, « Les ravitos » is a start-to-finish line with the distance between them. */
export const BRIEF_TIMELINE_MAX = 5;

/** Night palette when the start is at night, otherwise day. */
export const selectBriefPalette = (nightStart: boolean): BriefPalette => (nightStart ? "night" : "day");

/** "04:00", "7h05" → "04:00", "07:05"; anything else stays as written. */
export const formatCutoff = (value: string) => {
  const match = value.trim().match(/^(\d{1,2})\s*[:hH]\s*(\d{2})/);
  return match ? `${match[1].padStart(2, "0")}:${match[2]}` : value.trim();
};

export const stationChips = (station: Pick<BriefStation, "waterAvailable" | "solidAvailable">): BriefChip[] => {
  if (station.waterAvailable && station.solidAvailable) return [{ text: "SOLIDE", tone: "ok" }, { text: "EAU", tone: "ok" }];
  if (station.waterAvailable) return [{ text: "EAU SEULEMENT", tone: "warn" }];
  if (station.solidAvailable) return [{ text: "SOLIDE SEULEMENT", tone: "warn" }];
  return [{ text: "SANS RAVITAILLEMENT", tone: "warn" }];
};

const densityOf = (count: number): BriefSnapshot["stations"]["density"] => (count <= 5 ? "tall" : count <= 8 ? "medium" : "compact");

const countWord = (count: number, singular: string, plural: string) => `${count} ${count > 1 ? plural : singular}`;

/** Distances from the start to the first station, between stations, and from the last one to the finish. */
export const buildGaps = (stationKms: number[], distanceKm: number): BriefGap[] => {
  const points = [0, ...stationKms, distanceKm];
  const lengths = points.slice(1).map((km, index) => Math.max(0, km - points[index]));
  const longest = lengths.indexOf(Math.max(...lengths));
  return lengths.map((length, index) => ({ text: `${formatKm(length)} KM`, weight: Number(length.toFixed(1)), longest: index === longest }));
};

/** Slide 2: the cutoffs when the organizer gave them, otherwise « Les ravitos » with their services. */
export const buildStationsSlide = (input: Pick<BriefInput, "stations" | "finishCutoffTime" | "distanceKm">): BriefSnapshot["stations"] => {
  const sorted = [...input.stations].sort((left, right) => left.km - right.km);
  const withCutoff = sorted.filter((station) => station.cutoffTime && station.cutoffTime.trim());
  if (withCutoff.length > 0) {
    const rows: BriefRow[] = withCutoff.map((station) => ({
      kmLabel: `KM ${formatKm(station.km)}`,
      big: formatCutoff(station.cutoffTime as string),
      name: station.name,
      chips: stationChips(station),
    }));
    if (input.finishCutoffTime?.trim()) {
      rows.push({ kmLabel: `KM ${formatKm(input.distanceKm)}`, big: formatCutoff(input.finishCutoffTime), name: "Arrivée", chips: [] });
    }
    const shown = rows.slice(0, BRIEF_ROWS_MAX);
    return {
      kind: "cutoffs",
      title: "Les barrières horaires.",
      lead: "Passé l’heure, ta course s’arrête au ravito. Note-les, ou laisse ton plan les surveiller.",
      density: densityOf(shown.length),
      rows: shown,
      more: rows.length - shown.length,
      gaps: null,
      finishKm: formatKm(input.distanceKm),
    };
  }
  // Chips only when they tell stations apart: « solide et eau » everywhere is said once, in the lead.
  const allFull = sorted.every((station) => station.waterAvailable && station.solidAvailable);
  const rows: BriefRow[] = sorted.map((station) => ({ kmLabel: "KM", big: formatKm(station.km), name: station.name, chips: allFull ? [] : stationChips(station) }));
  const shown = rows.slice(0, BRIEF_ROWS_MAX);
  const gaps = buildGaps(sorted.map((station) => station.km), input.distanceKm);
  const longest = gaps.find((gap) => gap.longest);
  const services = allFull ? (sorted.length > 1 ? ", solide et eau à chacun" : ", avec solide et eau") : "";
  return {
    kind: "ravitos",
    title: "Les ravitos.",
    lead: `${countWord(sorted.length, "ravito", "ravitos")} sur ${formatKm(input.distanceKm)} km${services}. Le plus long tronçon en autonomie\u00A0: ${longest ? formatKm(longest.weight) : formatKm(input.distanceKm)} km.`,
    density: densityOf(shown.length),
    rows: shown,
    more: rows.length - shown.length,
    gaps: sorted.length <= BRIEF_TIMELINE_MAX ? gaps : null,
    finishKm: formatKm(input.distanceKm),
  };
};

/** Slide 3: the organizer's livret coureur when it was bought and is published, otherwise the plan de course. */
export const buildClosingSlide = (livret: BriefInput["livret"]): BriefSnapshot["closing"] => {
  if (livret.available) {
    const signs: BriefSign[] = [
      ...(livret.equipment ? [{ title: "Matériel", detail: "la liste officielle" }] : []),
      ...(livret.bibPickup ? [{ title: "Dossard", detail: "où, quand, quels papiers" }] : []),
      { title: "Course", detail: "carte, profil, ravitos" },
      ...(livret.access ? [{ title: "Accès", detail: "parkings, navettes" }] : []),
      ...(livret.services ? [{ title: "Services", detail: "infos pratiques" }] : []),
    ];
    return {
      kind: "livret",
      title: "Tout le reste tient dans ta poche.",
      lead: "Le livret coureur officiel de la course, tenu à jour par l’organisation jusqu’au départ.",
      cta: "Livret + plan · lien en bio",
      signs: signs.slice(0, 5),
    };
  }
  return {
    kind: "plan",
    title: "Ton plan de course, prêt pour celle-ci.",
    lead: "Ton allure, ta nutrition et tes marges, calculées pour ce parcours et ton objectif.",
    cta: "Ton plan · lien en bio",
    signs: [
      { title: "Allure", detail: "tes heures de passage" },
      { title: "Nutrition", detail: "quoi manger, et quand" },
      { title: "Ravitos", detail: "ce que tu y trouves" },
      { title: "Barrières", detail: "ta marge à chaque point" },
      { title: "Hors ligne", detail: "même sans réseau" },
    ],
  };
};

export const buildBriefSnapshot = (input: BriefInput): BriefSnapshot => {
  const stations = buildStationsSlide(input);
  const cutoffCount = stations.kind === "cutoffs" ? stations.rows.length + stations.more : 0;
  return {
    series: "brief",
    palette: selectBriefPalette(input.nightStart),
    label: `LE BRIEF · ${input.shortLabel}`,
    cover: {
      eyebrow: `${upper(input.eventName)} · ${formatDayMonth(input.raceDate)}`,
      headline: `${input.raceTitle}\u00A0: ce qu’il faut savoir.`,
      km: formatKm(input.distanceKm),
      // A zero D+ reads as missing data: the cover shows none.
      dplus: input.elevationGainM !== null && input.elevationGainM > 0 ? formatNumber(input.elevationGainM) : null,
      third: stations.kind === "cutoffs"
        ? { value: String(cutoffCount), label: cutoffCount > 1 ? "BARRIÈRES" : "BARRIÈRE" }
        : { value: String(input.stations.length), label: input.stations.length > 1 ? "RAVITOS" : "RAVITO" },
    },
    stations,
    closing: buildClosingSlide(input.livret),
  };
};
