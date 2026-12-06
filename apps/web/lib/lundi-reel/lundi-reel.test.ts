import type { CourseWeatherForecast } from "@trailplanner/shared";
import { describe, expect, it } from "vitest";

import { findUnprovidedNumbers, reelContentSchema } from "../reel-content";
import { applyLundiLines, assembleLundiReelContent, checkLundiText, isFigureFree } from "./lundi-content";
import { buildLundiChapters, buildLundiDifficulty, buildWeatherChapter, collectLundiAllowedNumbers, describeLundiWeather, getLundiElevationLevel, LUNDI_TIME_INVITE, toBibName, type LundiRaceFacts } from "./lundi-facts";
import { getLundiRenderProblems, isLundiSnapshot, lundiSnapshotSchema, parseLundiSnapshot, type LundiChapter, type LundiSnapshot } from "./lundi-snapshot";
import { buildLundiTimeline, countUpLundiLabel, getLundiFrameState, getLundiPostXs, getLundiReveal, getLundiSettledState, getLundiVoiceCues, LUNDI_TRACK, LUNDI_TRANSITION_MS, LUNDI_VOICE_LEAD_MS } from "./lundi-timeline";

const NBSP = " ";

const ecotrail: LundiRaceFacts = {
  raceId: "0f1a8e8f-3dce-4af6-8858-4c318512209a",
  raceName: "EcoTrail 80 km",
  eventName: "EcoTrail Paris — Printemps",
  shortName: "EcoTrail Paris",
  raceDate: "2027-03-20",
  startTime: "10:30",
  distanceKm: 81.8,
  elevationGainM: 1200,
  place: "Paris",
  officialUrl: null,
};

const forecast = (hour: Partial<CourseWeatherForecast["points"][number]["hours"][number]>, estimated = false): CourseWeatherForecast => ({
  status: "forecast",
  raceId: ecotrail.raceId,
  raceDate: ecotrail.raceDate,
  startAt: "2027-03-20T09:30:00Z",
  startTimeIsEstimated: estimated,
  timeZone: "Europe/Paris",
  windowStart: "2027-03-20T07:00:00Z",
  windowEnd: "2027-03-22T09:00:00Z",
  fetchedAt: "2027-03-15T08:00:00Z",
  expiresAt: "2027-03-15T09:00:00Z",
  source: { provider: "met_norway", attribution: "Données météo : MET Norway (CC BY 4.0)", url: "https://api.met.no/" },
  points: [{
    id: "start", kind: "start", name: null, distanceKm: 0, latitude: 48.8, longitude: 2.1, altitudeM: null,
    hours: [{ time: "2027-03-20T09:00:00Z", temperatureC: 7.6, windSpeedKph: 8, windGustKph: null, windFromDeg: null, precipitationMm: 0, precipitationProbability: null, relativeHumidity: 70, cloudCover: 20, symbol: "fair_day", ...hour }],
  }],
});

const withVoices = (chapters: LundiChapter[]) => chapters.map((chapter) => ({ ...chapter, voice: `Ligne du chapitre ${chapter.id}.` }));

const snapshotOf = (chapters: LundiChapter[], voiceClips: LundiSnapshot["voiceClips"] = []): LundiSnapshot =>
  parseLundiSnapshot({ kind: "lundi", version: 1, raceId: ecotrail.raceId, raceLabel: "ECOTRAIL PARIS", chapters, voiceClips });

describe("lundi reel chapters from the catalogue", () => {
  it("builds every chapter the data allows, with the announced figures", () => {
    const chapters = buildLundiChapters({ race: ecotrail, ghostNames: ["Trail du Ventoux", "EcoTrail Paris", "Trail du Ventoux", "Grand Raid Ventoux"], forecast: forecast({}), terrain: { hero: "Chemins et forêts.", details: ["Arrivée : tour Eiffel", "Peu technique", "  "] } });
    expect(chapters.map((chapter) => chapter.id)).toEqual(["hook", "where", "weather", "elevation", "terrain", "time", "finish"]);
    const [hook, where, weather, elevation, terrain, time] = chapters;
    expect(hook).toMatchObject({ weekNumber: 11, name: "ECOTRAIL PARIS", ghosts: ["TRAIL DU VENTOUX", "GRAND RAID VENTOUX"] });
    expect(where).toMatchObject({ name: "EcoTrail Paris", distance: "82", plate: "SAM. 20 MARS · PARIS" });
    expect(weather).toMatchObject({ temperature: "8 °C", caption: "AU DÉPART · 10 H 30", verdict: "Temps calme." });
    expect(elevation).toMatchObject({ gain: `1${NBSP}200`, level: 0, support: "ROULANT · 15 M PAR KM" });
    // 81,8 km + 1 200 m of D+ = 94 km-effort: the third of the four difficulty levels.
    expect(terrain).toMatchObject({ hero: "Chemins et forêts.", details: ["ARRIVÉE : TOUR EIFFEL", "PEU TECHNIQUE"], difficulty: { level: 2, label: "EXIGEANT · 94 KM-EFFORT" } });
    expect(time).toMatchObject({ hero: `10${NBSP}h`, fast: `8${NBSP}h`, slow: `13${NBSP}h`, support: LUNDI_TIME_INVITE });
    expect(lundiSnapshotSchema.safeParse({ kind: "lundi", version: 1, raceId: ecotrail.raceId, raceLabel: "ECOTRAIL PARIS", chapters, voiceClips: [] }).success).toBe(true);
  });

  it("leaves out what the catalogue cannot back: no D+ means no elevation and no time, no forecast no weather", () => {
    const chapters = buildLundiChapters({ race: { ...ecotrail, elevationGainM: null }, ghostNames: [], forecast: null, terrain: null });
    expect(chapters.map((chapter) => chapter.id)).toEqual(["hook", "where", "finish"]);
  });

  it("only speaks of the weather the alert thresholds flag, and drops a forecast without a temperature", () => {
    expect(describeLundiWeather([])).toBe("Temps calme.");
    expect(describeLundiWeather(["cold", "rain", "wind"])).toBe("Pluie et vent fort.");
    expect(buildWeatherChapter(forecast({ precipitationMm: 2.4, symbol: "rain" }), ecotrail)?.verdict).toBe("Pluie.");
    expect(buildWeatherChapter(forecast({ temperatureC: null }), ecotrail)).toBeNull();
    // An estimated start clock is not shown as the organizer's.
    expect(buildWeatherChapter(forecast({}, true), ecotrail)?.caption).toBe("AU DÉPART");
  });

  it("always tells how hard a course with a D+ is, research or not", () => {
    const chapters = buildLundiChapters({ race: ecotrail, ghostNames: [], forecast: null, terrain: null });
    expect(chapters.find((chapter) => chapter.id === "terrain")).toMatchObject({ hero: "Exigeant.", details: [], difficulty: { level: 2 } });
    expect([{ distanceKm: 15, elevationGainM: 300 }, { distanceKm: 25, elevationGainM: 800 }, { distanceKm: 50, elevationGainM: 2_700 }, { distanceKm: 170, elevationGainM: 10_000 }].map((race) => buildLundiDifficulty(race)?.label))
      .toEqual(["ACCESSIBLE · 18 KM-EFFORT", "SOUTENU · 33 KM-EFFORT", "EXIGEANT · 77 KM-EFFORT", "TRÈS EXIGEANT · 270 KM-EFFORT"]);
    expect(buildLundiDifficulty({ distanceKm: 42, elevationGainM: null })).toBeNull();
  });

  it("keeps bib names whole and grades the D+ per kilometre", () => {
    expect(toBibName("Trail des Passerelles du Monteynard Isère")).toBe("TRAIL DES PASSERELLES DU");
    expect(toBibName("EcoTrail Paris")).toBe("ECOTRAIL PARIS");
    expect([10, 20, 34.9, 35, 50, 80].map(getLundiElevationLevel)).toEqual([0, 1, 1, 2, 3, 3]);
  });

  it("lets a text quote the figures on screen and nothing else", () => {
    const chapters = buildLundiChapters({ race: ecotrail, ghostNames: [], forecast: null, terrain: null });
    const allowed = collectLundiAllowedNumbers(ecotrail, chapters);
    expect(findUnprovidedNumbers("82 km et 1 200 m de D+, compte 10 h, de 8 à 13 selon ton niveau. Dossard 11, départ 10h30.", allowed)).toEqual([]);
    expect(findUnprovidedNumbers("Un parcours à 92 % en nature, 900 m de D+.", allowed)).toEqual(["92", "900"]);
  });
});

describe("lundi reel timeline", () => {
  const chapters = withVoices(buildLundiChapters({ race: ecotrail, ghostNames: ["Trail du Ventoux"], forecast: null, terrain: null }));

  it("gives every chapter the length of its voice, never less than its floor", () => {
    const clip = { id: "where" as const, text: "Ligne du chapitre where.", audioBase64: "AAAA", durationMs: 5_200 };
    const stale = { id: "time" as const, text: "Un ancien texte.", audioBase64: "AAAA", durationMs: 9_000 };
    const timeline = buildLundiTimeline(snapshotOf(chapters, [clip, stale]));
    const where = timeline.segments.find((segment) => segment.id === "where");
    expect(where).toMatchObject({ voiced: true, voiceMs: 5_200 });
    expect((where?.endMs ?? 0) - (where?.startMs ?? 0)).toBe(LUNDI_VOICE_LEAD_MS + 5_200 + 450);
    // A clip whose text no longer matches the line is ignored: the estimate is back.
    expect(timeline.segments.find((segment) => segment.id === "time")?.voiced).toBe(false);
    expect(timeline.segments.every((segment) => segment.endMs - segment.startMs >= 3_000)).toBe(true);
    expect(timeline.totalMs).toBe(timeline.segments[timeline.segments.length - 1].endMs);
    expect(getLundiVoiceCues(timeline)).toEqual([{ beatId: "where", startMs: (where?.startMs ?? 0) + LUNDI_VOICE_LEAD_MS }]);
    expect(timeline.subtitles.length).toBeGreaterThan(0);
  });

  it("never stops the runner: it leaves a post when its chapter starts and reaches the next when it ends", () => {
    const timeline = buildLundiTimeline(snapshotOf(chapters));
    const posts = getLundiPostXs(chapters.length);
    expect(posts).toHaveLength(chapters.length - 2);
    expect(posts.every((x, index) => x > LUNDI_TRACK.startX && x < LUNDI_TRACK.finishX && (index === 0 || x > posts[index - 1]))).toBe(true);

    // The start is named from the first frame, the finish at the end; posts in between.
    expect(getLundiFrameState(timeline, 0)).toMatchObject({ runnerX: LUNDI_TRACK.startX, activePost: -1, edge: "start", postLabel: 1, transition: 1, previous: null });
    // Sampled every 100 ms, the runner only moves forward and never jumps, chapter changes included.
    const xs = Array.from({ length: Math.floor(timeline.totalMs / 100) }, (_, index) => getLundiFrameState(timeline, index * 100).runnerX);
    const steps = xs.slice(1).map((x, index) => x - xs[index]);
    expect(Math.min(...steps)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...steps)).toBeLessThan(12);
    const moving = xs.slice(0, xs.findIndex((x) => x >= LUNDI_TRACK.finishX));
    expect(moving.slice(1).every((x, index) => x > moving[index])).toBe(true);

    const second = timeline.segments[1];
    expect(getLundiFrameState(timeline, second.startMs).runnerX).toBeCloseTo(posts[0], 0);
    const middle = getLundiFrameState(timeline, (second.startMs + second.endMs) / 2);
    expect(middle).toMatchObject({ activePost: 0, edge: null, passedPosts: 1, postLabel: 1 });
    expect(middle.runnerX).toBeGreaterThan(posts[0]);
    expect(middle.runnerX).toBeLessThan(posts[1]);
    const last = getLundiFrameState(timeline, timeline.totalMs + 5_000);
    expect(last).toMatchObject({ runnerX: LUNDI_TRACK.finishX, activePost: -1, edge: "finish", postLabel: 1 });
    expect(last.segment.id).toBe("finish");
  });

  it("pans a chapter in over the previous one, then reveals its blocks and counts the figures up", () => {
    const timeline = buildLundiTimeline(snapshotOf(chapters));
    const second = timeline.segments[1];
    const entering = getLundiFrameState(timeline, second.startMs + 150);
    expect(entering.previous?.id).toBe("hook");
    expect(entering.transition).toBeGreaterThan(0);
    expect(entering.transition).toBeLessThan(1);
    expect(getLundiFrameState(timeline, second.startMs + LUNDI_TRANSITION_MS).transition).toBe(1);
    // What the next chapter pans away is the previous one fully revealed.
    const settled = getLundiSettledState(timeline, timeline.segments[0]);
    expect(settled.segment.id).toBe("hook");
    expect(getLundiReveal(settled, 2)).toBe(1);

    // The blocks come in one after the other: the first is on its way while the second has not started.
    const early = getLundiFrameState(timeline, second.startMs + 400);
    expect(getLundiReveal(early, 0)).toBeGreaterThan(0);
    expect(getLundiReveal(early, 1)).toBe(0);
    const later = getLundiFrameState(timeline, second.startMs + 1_600);
    expect([0, 1, 2].map((block) => getLundiReveal(later, block))).toEqual([1, 1, 1]);
    // A staggered piece of the same block comes in later.
    expect(getLundiReveal(getLundiFrameState(timeline, second.startMs + 500), 0, 200)).toBeLessThan(getLundiReveal(getLundiFrameState(timeline, second.startMs + 500), 0));
    expect(countUpLundiLabel(`1${NBSP}200`, 0.5)).toBe("600");
    expect(countUpLundiLabel(`1${NBSP}200`, 0.999)).toBe(`1${NBSP}199`);
    expect(countUpLundiLabel(`1${NBSP}200`, 1)).toBe(`1${NBSP}200`);
    expect(countUpLundiLabel("8 °C", 0.5)).toBe("4 °C");
    expect(countUpLundiLabel(`10${NBSP}h`, 0.5)).toBe(`5${NBSP}h`);
    expect(countUpLundiLabel("-3 °C", 0.5)).toBe("-3 °C");
    expect(countUpLundiLabel("Chemins et forêts.", 0.2)).toBe("Chemins et forêts.");
  });
});

describe("lundi reel text and composition", () => {
  const chapters = buildLundiChapters({ race: ecotrail, ghostNames: [], forecast: null, terrain: null });
  const allowed = collectLundiAllowedNumbers(ecotrail, chapters);
  const good = {
    lines: [
      { id: "hook" as const, text: "La course du lundi. Dossard numéro 11 : l’EcoTrail Paris." },
      { id: "where" as const, text: "82 km aux portes de Paris, samedi 20 mars, départ 10h30." },
      { id: "elevation" as const, text: "1 200 m de D+ : plutôt roulant." },
      { id: "terrain" as const, text: "94 km-effort : une course exigeante, sans rien de technique." },
      { id: "time" as const, text: "Compte 10 h si tu es régulier, entre 8 h et 13 h selon ton niveau." },
      { id: "finish" as const, text: "Ton plan pour cette course est prêt dans l’appli Pace Yourself." },
    ],
    caption: "Une classique du printemps 🏃\nTu la vois comment, cette traversée ? 👇\nTon plan de course est prêt dans l’appli Pace Yourself, lien en bio.",
    hashtags: ["EcoTrail Paris", "trail", "paceyourself"],
    coverText: "EcoTrail Paris en bref",
  };

  it("accepts a clean text and names what breaks a rule", () => {
    expect(checkLundiText(good, chapters, allowed).problems).toEqual([]);
    const bad = checkLundiText({
      ...good,
      lines: [{ id: "hook", text: "Dossard 11 : l’EcoTrail Paris." }, { id: "where", text: "Un parcours à 92 % en nature." }, ...good.lines.slice(2, 5)],
      caption: "Sans emoji #trail",
      hashtags: ["trail"],
    }, chapters, allowed).problems.join(" ");
    expect(bad).toContain("doit commencer par");
    expect(bad).toContain("92");
    expect(bad).toContain("Texte manquant pour le chapitre Arrivée (finish)");
    expect(bad).toContain("emojis");
    expect(bad).toContain("hashtag");
    expect(isFigureFree("Chemins et forêts.")).toBe(true);
    expect(isFigureFree("92 % nature")).toBe(false);
  });

  it("stores the text in the reel content shape and blocks a render until every line has its voice", () => {
    const written = applyLundiLines(chapters, good.lines);
    const snapshot = snapshotOf(written);
    const content = assembleLundiReelContent(snapshot, good);
    expect(reelContentSchema.safeParse(content).success).toBe(true);
    expect(content.hook).toBe(good.lines[0].text);
    expect(content.script_segments.map((segment) => segment.highlight_id)).toEqual(["lundi-hook", "lundi-where", "lundi-elevation", "lundi-terrain", "lundi-time", "lundi-finish"]);
    expect(content.hashtags).toEqual(["ecotrailparis", "trail", "paceyourself"]);
    expect(getLundiRenderProblems(snapshot)).toHaveLength(written.length);
    const voiced = snapshotOf(written, written.map((chapter) => ({ id: chapter.id, text: chapter.voice, audioBase64: "AAAA", durationMs: 2_000 })));
    expect(getLundiRenderProblems(voiced)).toEqual([]);
  });

  it("tells a lundi composition from a 3D reel one and refuses a broken order", () => {
    expect(isLundiSnapshot({ kind: "lundi" })).toBe(true);
    expect(isLundiSnapshot({ version: 1, points: [] })).toBe(false);
    expect(() => parseLundiSnapshot({ kind: "lundi", version: 1, raceId: ecotrail.raceId, raceLabel: "X", chapters: [chapters[1], chapters[0], chapters[chapters.length - 1]], voiceClips: [] })).toThrow();
  });
});
