import { formatDurationHm, formatPaceMinPerKm } from "../../(planner)/race-planner/utils/quick-estimate";
import type { PublicRaceDetail } from "../../../lib/public-race-detail";
import type { PublicRacebook } from "../../../lib/public-racebook-view";
import { getKmEffort } from "../../../lib/km-effort";
import type { ReferenceEstimate, UtmbIndexEstimate } from "./race-time-estimates";

export type RaceFaqItem = {
  question: string;
  answer: string;
};

/** Index quoted in the finishing time answer, close to the middle of the published ones. */
const QUOTED_UTMB_INDEX = 500;

type RaceFaqInput = Pick<
  PublicRaceDetail,
  | "name"
  | "distanceKm"
  | "elevationGainM"
  | "elevationLossM"
  | "maxAltitudeM"
  | "location"
  | "aidStations"
  | "aidStationDetails"
  | "practical"
>;

type RaceFaqOptions = {
  formattedDate: string | null;
  formattedEndDate?: string | null;
  estimates: ReferenceEstimate[];
  indexEstimates?: UtmbIndexEstimate[];
  /** Displayed D− (an import placeholder 0 is already filtered out by the caller). */
  elevationLossM?: number | null;
  racebook?: Pick<PublicRacebook, "startTime" | "finishCutoff" | "maximumDuration"> | null;
};

const formatKm = (value: number) => `${value.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} km`;
const formatMeters = (value: number) => `${Math.round(value).toLocaleString("fr-FR")} m`;
const joinFrench = (parts: string[]) =>
  parts.length <= 1 ? parts.join("") : `${parts.slice(0, -1).join(", ")} et ${parts[parts.length - 1]}`;
const ensurePeriod = (value: string) => (/[.!?…]$/.test(value.trim()) ? value.trim() : `${value.trim()}.`);

/** « 03:30 le lendemain »: without its day, a cutoff past midnight reads as the race morning. */
const formatClockWithDay = (time: string, dayOffset: number | null | undefined) =>
  dayOffset ? `${time.trim()} ${dayOffset === 1 ? "le lendemain" : `(J+${dayOffset})`}` : time.trim();

const getFinishCutoffText = (race: RaceFaqInput, racebook: RaceFaqOptions["racebook"]) => {
  const { finishCutoffTime, finishCutoffDayOffset } = race.practical.schedule;
  return racebook?.finishCutoff ?? (finishCutoffTime ? formatClockWithDay(finishCutoffTime, finishCutoffDayOffset) : null);
};

/** Question without the course name, for the block whose title already carries it. */
export const getShortFaqQuestion = (question: string, raceName: string) => {
  const prefix = `${raceName} : `;
  const short = question.startsWith(prefix) ? question.slice(prefix.length) : question;
  return short.charAt(0).toLocaleUpperCase("fr-FR") + short.slice(1);
};

const MAX_LISTED_AID_STATIONS = 12;

/**
 * Plain-text answers to the questions runners (and AI assistants) ask about a
 * course: distance and D+, cutoffs, finishing time, aid stations, date and start.
 * Each answer only restates facts the page already displays; a question whose
 * facts are missing is left out rather than answered vaguely.
 */
export function buildRaceFaq(race: RaceFaqInput, options: RaceFaqOptions): RaceFaqItem[] {
  const { formattedDate, formattedEndDate = null, estimates, indexEstimates = [], racebook = null } = options;
  const elevationLossM = options.elevationLossM === undefined ? race.elevationLossM : options.elevationLossM;
  const schedule = race.practical.schedule;
  const startTime = racebook?.startTime ?? schedule.startTime;
  const finishCutoff = getFinishCutoffText(race, racebook);
  const items: RaceFaqItem[] = [];

  if (race.distanceKm !== null && race.distanceKm > 0) {
    const metrics = [
      race.elevationGainM !== null ? `${formatMeters(race.elevationGainM)} de dénivelé positif` : null,
      elevationLossM !== null && elevationLossM !== undefined ? `${formatMeters(elevationLossM)} de dénivelé négatif` : null,
    ].filter((value): value is string => Boolean(value));
    const altitude = race.maxAltitudeM !== null ? ` Le point culminant est à ${formatMeters(race.maxAltitudeM)} d’altitude.` : "";
    const kmEffort = race.elevationGainM
      ? ` Cela représente ${Math.round(getKmEffort(race.distanceKm, race.elevationGainM)).toLocaleString("fr-FR")} km-effort (distance + D+ ÷ 100).`
      : "";
    items.push({
      question: `${race.name} : quelle distance et quel dénivelé ?`,
      answer: `${race.name} fait ${formatKm(race.distanceKm)}${metrics.length ? ` pour ${joinFrench(metrics)}` : ""}.${kmEffort}${altitude}`,
    });
  }

  const intermediateCutoffs = (race.aidStationDetails ?? [])
    .filter((station) => Boolean(station.cutoffTime?.trim()))
    .sort((left, right) => left.distanceKm - right.distanceKm)
    .map((station) => `${station.name} (km ${formatKm(station.distanceKm).replace(" km", "")}) à ${formatClockWithDay(station.cutoffTime ?? "", station.cutoffDayOffset)}`);
  if (finishCutoff || racebook?.maximumDuration || intermediateCutoffs.length || schedule.cutoffNote?.trim()) {
    const sentences = [
      finishCutoff
        ? `L’heure limite d’arrivée est ${finishCutoff}${startTime ? ` pour un départ à ${startTime}` : ""}${racebook?.maximumDuration ? `, soit un temps maximum de ${racebook.maximumDuration}` : ""}.`
        : racebook?.maximumDuration
          ? `Le temps maximum pour finir la course est de ${racebook.maximumDuration}.`
          : null,
      intermediateCutoffs.length ? `Barrières horaires intermédiaires : ${intermediateCutoffs.join(" ; ")}.` : null,
      schedule.cutoffNote?.trim() ? ensurePeriod(schedule.cutoffNote) : null,
    ].filter((value): value is string => Boolean(value));
    items.push({ question: `${race.name} : quelle est la barrière horaire ?`, answer: sentences.join(" ") });
  }

  if (estimates.length) {
    const sorted = [...estimates].sort((left, right) => left.totalSeconds - right.totalSeconds);
    const levels = sorted.map(
      (estimate) => `${formatDurationHm(estimate.totalSeconds)} pour un profil ${estimate.label.toLowerCase()} (${formatPaceMinPerKm(estimate.flatPaceMinPerKm)} sur le plat)`,
    );
    const quotedIndex = indexEstimates.find((estimate) => estimate.utmbIndex === QUOTED_UTMB_INDEX);
    const indexSentence = quotedIndex
      ? ` Avec un indice UTMB de ${quotedIndex.utmbIndex}, compte environ ${formatDurationHm(quotedIndex.totalSeconds)}.`
      : "";
    items.push({
      question: `${race.name} : combien de temps pour finir ?`,
      answer: `Selon l’estimation Pace Yourself, qui tient compte de la distance, du dénivelé et de la fatigue (hors pauses), il faut environ ${joinFrench(levels)}.${indexSentence} Ce sont des repères, pas des barrières horaires officielles.`,
    });
  }

  if (race.aidStations.length) {
    const sorted = [...race.aidStations].sort((left, right) => left.distanceKm - right.distanceKm);
    const listed = sorted
      .slice(0, MAX_LISTED_AID_STATIONS)
      .map((station) => `${station.name} (km ${formatKm(station.distanceKm).replace(" km", "")})`);
    const more = sorted.length > MAX_LISTED_AID_STATIONS ? `, puis ${sorted.length - MAX_LISTED_AID_STATIONS} autres` : "";
    const count = `${sorted.length} ravitaillement${sorted.length > 1 ? "s" : ""}`;
    items.push({
      question: `${race.name} : combien de ravitaillements ?`,
      answer: `${race.name} compte ${count} : ${listed.join(", ")}${more}.`,
    });
  }

  if (formattedDate) {
    const dateLabel = formattedEndDate ? `du ${formattedDate} au ${formattedEndDate}` : `le ${formattedDate}`;
    const startPlace = race.practical.access.startAddress ?? race.practical.access.startLocation.label;
    const where = race.location ? ` à ${race.location}` : "";
    const start = [startTime ? `Le départ est donné à ${startTime}` : null, startPlace ? `${startTime ? "" : "Le départ est donné "}depuis ${startPlace}` : null]
      .filter(Boolean)
      .join(" ");
    items.push({
      question: `${race.name} : quand et où ?`,
      answer: `${race.name} a lieu ${dateLabel}${where}.${start ? ` ${start}.` : ""}`,
    });
  }

  return items;
}

/**
 * Short answer opening « À propos »: the key figures in one or two sentences, for a
 * reader, a crawler or an assistant quoting the page. The hero shows them as tiles.
 */
export function buildRaceAnswerSummary(race: RaceFaqInput, options: RaceFaqOptions): string | null {
  const { formattedDate, formattedEndDate = null, estimates, racebook = null } = options;
  const finishCutoff = getFinishCutoffText(race, racebook);
  const startTime = racebook?.startTime ?? race.practical.schedule.startTime;
  const identity = [
    race.distanceKm !== null && race.distanceKm > 0 ? formatKm(race.distanceKm) : null,
    race.elevationGainM !== null ? `${formatMeters(race.elevationGainM)} D+` : null,
  ].filter(Boolean).join(" et ");
  const when = [
    formattedDate ? (formattedEndDate ? `du ${formattedDate} au ${formattedEndDate}` : `le ${formattedDate}`) : null,
    race.location ? `à ${race.location}` : null,
  ].filter(Boolean).join(" ");
  const first = identity || when
    ? `${race.name}${identity ? ` : ${identity}` : ""}${when ? `${identity ? "," : ""} ${when}` : ""}${startTime ? `, départ à ${startTime}` : ""}.`
    : null;
  const sorted = [...estimates].sort((left, right) => left.totalSeconds - right.totalSeconds);
  const details = [
    sorted.length >= 2
      ? `Temps estimé : ${formatDurationHm(sorted[0].totalSeconds)} à ${formatDurationHm(sorted[sorted.length - 1].totalSeconds)} selon le niveau`
      : null,
    finishCutoff ? `heure limite d’arrivée ${finishCutoff}` : racebook?.maximumDuration ? `temps maximum ${racebook.maximumDuration}` : null,
    race.aidStations.length ? `${race.aidStations.length} ravitaillement${race.aidStations.length > 1 ? "s" : ""}` : null,
  ].filter((value): value is string => Boolean(value));
  const second = details.length ? `${details[0].charAt(0).toUpperCase()}${details[0].slice(1)}${details.length > 1 ? `, ${details.slice(1).join(", ")}` : ""}.` : null;
  const summary = [first, second].filter(Boolean).join(" ");
  return summary || null;
}

export function buildRaceFaqStructuredData(items: RaceFaqItem[], canonicalUrl: string) {
  if (!items.length) return null;
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "@id": `${canonicalUrl}#faq`,
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer },
    })),
  };
}
