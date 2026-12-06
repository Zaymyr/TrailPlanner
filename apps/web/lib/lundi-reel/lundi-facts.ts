import { courseWeatherHourAlerts, courseWeatherHourAt, type CourseWeatherAlert, type CourseWeatherForecast } from "@trailplanner/shared";

import { REFERENCE_FLAT_PACES, estimateCourseTime } from "../../app/(planner)/race-planner/utils/quick-estimate";
import { formatNumber, formatObjective, formatWeekdayDayMonth, isoWeekNumber, upper } from "../carousels/carousel-format";
import { roundObjectiveHours } from "../carousels/carousel-nutrition";
import { LUNDI_ELEVATION_LEVELS, type LundiChapter, type LundiChapterOf } from "./lundi-snapshot";

/**
 * Chapters of a « course du lundi » reel built from the race record alone (pure): every figure on
 * screen comes from the catalogue or from the app's own estimate, never from the web research.
 */

export type LundiRaceFacts = {
  raceId: string;
  /** Format name (« EcoTrail 80 km »). */
  raceName: string;
  eventName: string;
  /** Short event name used on screen (`race_events.short_name`, else derived). */
  shortName: string;
  /** YYYY-MM-DD. */
  raceDate: string;
  /** Organizer start clock (« 10:30 »), null when unknown. */
  startTime: string | null;
  distanceKm: number;
  elevationGainM: number | null;
  /** City, else department, else country: where the race is, as the catalogue says. */
  place: string | null;
  officialUrl: string | null;
};

const BIB_NAME_MAX = 28;

/** A name short enough for the bib: whole words only, never an ellipsis. */
export const toBibName = (name: string) => {
  const text = upper(name.trim().replace(/\s+/g, " "));
  if (text.length <= BIB_NAME_MAX) return text;
  const cut = text.slice(0, BIB_NAME_MAX + 1);
  const at = cut.lastIndexOf(" ");
  return (at > 8 ? cut.slice(0, at) : text.slice(0, BIB_NAME_MAX)).trim();
};

/** Announced distance without the unit: whole kilometres from 10 km on, one decimal below. */
export const formatLundiDistance = (distanceKm: number) => formatNumber(distanceKm, distanceKm >= 10 ? 0 : 1);

/** Upper bounds (m of D+ per km, exclusive) of the first three gauge levels. */
export const LUNDI_ELEVATION_THRESHOLDS = [20, 35, 50] as const;

export const getLundiElevationLevel = (gainPerKm: number) => {
  const index = LUNDI_ELEVATION_THRESHOLDS.findIndex((limit) => gainPerKm < limit);
  return index === -1 ? LUNDI_ELEVATION_THRESHOLDS.length : index;
};

const clockLabel = (clock: string) => {
  const match = /^(\d{1,2})[:hH](\d{2})/.exec(clock.trim());
  if (!match) return null;
  return `${Number(match[1])} H${match[2] === "00" ? "" : ` ${match[2]}`}`;
};

const cap = (text: string, max: number) => (text.length <= max ? text : text.slice(0, max).trim());

export const buildWhereChapter = (race: LundiRaceFacts): LundiChapterOf<"where"> => {
  const day = formatWeekdayDayMonth(race.raceDate);
  const place = race.place ? upper(race.place.trim()) : null;
  const full = place ? `${day} · ${place}` : day;
  return {
    id: "where",
    voice: "",
    name: cap(race.shortName.trim(), 60),
    distance: formatLundiDistance(race.distanceKm),
    // A long place gives way to the date: the plate never shrinks below a readable size.
    plate: full.length <= 44 ? full : day,
  };
};

export const buildElevationChapter = (race: LundiRaceFacts): LundiChapterOf<"elevation"> | null => {
  if (!race.elevationGainM || race.elevationGainM <= 0 || race.distanceKm <= 0) return null;
  const perKm = Math.round(race.elevationGainM / race.distanceKm);
  const level = getLundiElevationLevel(race.elevationGainM / race.distanceKm);
  return {
    id: "elevation",
    voice: "",
    gain: formatNumber(race.elevationGainM),
    level,
    support: `${LUNDI_ELEVATION_LEVELS[level]} · ${perKm} M PAR KM`,
  };
};

export type LundiTimeFigures = { fast: string; middle: string; slow: string };

/**
 * The three reference levels of the public course page (5:00, 6:30, 8:00 min/km flat), rounded like
 * the carousels. Null without a D+: a flat-course time would be wrong for a hilly race.
 */
export const getLundiTimeFigures = (race: LundiRaceFacts): LundiTimeFigures | null => {
  if (!race.elevationGainM || race.elevationGainM <= 0) return null;
  const hours = REFERENCE_FLAT_PACES.map((pace) => {
    const estimate = estimateCourseTime({ distanceKm: race.distanceKm, elevationGainM: race.elevationGainM, elevationLossM: null }, pace.flatPaceMinPerKm);
    return estimate ? roundObjectiveHours(estimate.totalSeconds) : null;
  });
  if (hours.some((value) => value === null)) return null;
  const [fast, middle, slow] = (hours as number[]).map(formatObjective);
  return { fast, middle, slow };
};

export const buildTimeChapter = (race: LundiRaceFacts): LundiChapterOf<"time"> | null => {
  const figures = getLundiTimeFigures(race);
  if (!figures) return null;
  return {
    id: "time",
    voice: "",
    hero: figures.middle,
    support: figures.fast === figures.slow
      ? "COUREUR RÉGULIER"
      : cap(`RÉGULIER · ${upper(figures.fast)} À ${upper(figures.slow)} SELON LE NIVEAU`, 44),
  };
};

const ALERT_WORDS: Record<CourseWeatherAlert, string> = {
  storm: "orages",
  snow: "neige",
  rain: "pluie",
  wind: "vent fort",
  heat: "chaleur",
  cold: "froid",
};
const ALERT_ORDER: CourseWeatherAlert[] = ["storm", "snow", "rain", "wind", "heat", "cold"];

/** « Pluie et vent fort. », « Froid. », or « Temps calme. »: only what the app's own alert thresholds say. */
export const describeLundiWeather = (alerts: CourseWeatherAlert[]) => {
  const words = ALERT_ORDER.filter((alert) => alerts.includes(alert)).slice(0, 2).map((alert) => ALERT_WORDS[alert]);
  if (!words.length) return "Temps calme.";
  const text = words.join(" et ");
  return `${text.charAt(0).toLocaleUpperCase("fr-FR")}${text.slice(1)}.`;
};

/**
 * The weather chapter, only from a real forecast: the hour of the start at the start point. Null
 * when the forecast has no temperature for that hour (the chapter is then left out, never guessed).
 */
export const buildWeatherChapter = (forecast: CourseWeatherForecast, race: Pick<LundiRaceFacts, "startTime">): LundiChapterOf<"weather"> | null => {
  const start = forecast.points.find((point) => point.kind === "start") ?? forecast.points[0];
  if (!start || !forecast.startAt) return null;
  const hour = courseWeatherHourAt(start, forecast.startAt);
  if (!hour || typeof hour.temperatureC !== "number") return null;
  const clock = !forecast.startTimeIsEstimated && race.startTime ? clockLabel(race.startTime) : null;
  return {
    id: "weather",
    voice: "",
    temperature: `${Math.round(hour.temperatureC)} °C`,
    caption: clock ? `AU DÉPART · ${clock}` : "AU DÉPART",
    verdict: describeLundiWeather(courseWeatherHourAlerts(hour)),
    attribution: forecast.source.attribution,
  };
};

export type LundiBuildInput = {
  race: LundiRaceFacts;
  /** Other real catalogue races the bib roller passes (at most two are kept). */
  ghostNames: string[];
  forecast: CourseWeatherForecast | null;
  terrain: { hero: string; plate: string | null } | null;
};

/** Every chapter the data allows, in order, with empty voice lines. */
export const buildLundiChapters = ({ race, ghostNames, forecast, terrain }: LundiBuildInput): LundiChapter[] => {
  const name = toBibName(race.shortName);
  const ghosts = Array.from(new Set(ghostNames.map(toBibName))).filter((ghost) => ghost && ghost !== name).slice(0, 2);
  const chapters: Array<LundiChapter | null> = [
    { id: "hook", voice: "", weekNumber: isoWeekNumber(race.raceDate), name, ghosts },
    buildWhereChapter(race),
    forecast ? buildWeatherChapter(forecast, race) : null,
    buildElevationChapter(race),
    terrain?.hero.trim() ? { id: "terrain", voice: "", hero: cap(terrain.hero.trim(), 32), plate: terrain.plate?.trim() ? cap(upper(terrain.plate.trim()), 32) : null } : null,
    buildTimeChapter(race),
    { id: "finish", voice: "" },
  ];
  return chapters.filter((chapter): chapter is LundiChapter => chapter !== null);
};

/** Top line of the chapters: the short name, as on the bib. */
export const getLundiRaceLabel = (race: Pick<LundiRaceFacts, "shortName">) => cap(upper(race.shortName.trim()), 32);

/**
 * Every figure a voice line or a caption may quote: what is on screen plus the catalogue values
 * behind it (for `findUnprovidedNumbers`).
 */
export const collectLundiAllowedNumbers = (race: LundiRaceFacts, chapters: LundiChapter[]): Array<string | number> => {
  // The catalogue stores « 10:30 »; a text says « 10h30 ».
  const startClock = race.startTime?.trim().replace(/^(\d{1,2})[:hH](\d{2}).*$/, "$1h$2") ?? "";
  const allowed: Array<string | number> = [race.raceName, race.eventName, race.shortName, race.raceDate, startClock, race.distanceKm, Math.round(race.distanceKm)];
  if (race.elevationGainM) allowed.push(race.elevationGainM);
  const figures = getLundiTimeFigures(race);
  if (figures) allowed.push(figures.fast, figures.middle, figures.slow);
  for (const chapter of chapters) {
    if (chapter.id === "hook") allowed.push(chapter.weekNumber, chapter.name);
    if (chapter.id === "where") allowed.push(chapter.name, chapter.distance, chapter.plate);
    if (chapter.id === "weather") allowed.push(chapter.temperature, chapter.caption);
    if (chapter.id === "elevation") allowed.push(chapter.gain, chapter.support);
    if (chapter.id === "terrain") allowed.push(chapter.hero, chapter.plate ?? "");
    if (chapter.id === "time") allowed.push(chapter.hero, chapter.support);
  }
  return allowed;
};
