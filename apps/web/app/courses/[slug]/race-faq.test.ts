import { describe, expect, it } from "vitest";

import { buildRaceAnswerSummary, buildRaceFaq, buildRaceFaqStructuredData, getShortFaqQuestion } from "./race-faq";

const emptyPractical = {
  schedule: { startTime: null, finishCutoffTime: null, cutoffNote: null, note: null },
  equipment: { items: [], note: null },
  bibPickup: { locations: [], schedule: null, requiredDocuments: null, thirdPartyPickupAllowed: null, equipmentCheck: null, note: null },
  access: { startAddress: null, startLocation: { label: null, googleMapsUrl: null }, finishAddress: null, finishLocation: { label: null, googleMapsUrl: null }, officialParkings: null, shuttles: null, shuttleSchedule: null, roadRestrictions: null, mapUrl: null, note: null },
  runnerInfo: { startArea: null, briefing: null, rules: null, note: null },
  services: { supporters: null, accommodations: null, restaurants: null, recovery: null, partners: null, note: null },
};

const station = (name: string, distanceKm: number, cutoffTime: string | null = null) => ({
  id: name,
  name,
  distanceKm,
  altitudeM: null,
  cumulativeElevationGainM: null,
  cumulativeElevationLossM: null,
  cutoffTime,
  waterAvailable: true,
  solidAvailable: true,
  assistanceAllowed: false,
  dropBagAvailable: false,
  note: null,
});

const race = {
  name: "Ultra des Crêtes",
  distanceKm: 62.5,
  elevationGainM: 3200,
  elevationLossM: 3150,
  maxAltitudeM: 1820,
  location: "Gérardmer, Vosges",
  aidStations: [
    { id: "b", name: "Col B", distanceKm: 38, waterAvailable: true, solidAvailable: true },
    { id: "a", name: "Lac A", distanceKm: 15.2, waterAvailable: true, solidAvailable: false },
  ],
  aidStationDetails: [station("Col B", 38, "16:30"), station("Lac A", 15.2, "11:00")],
  practical: {
    ...emptyPractical,
    schedule: { startTime: "06:00", finishCutoffTime: "22:00", cutoffNote: "Mise hors course au-delà des barrières", note: null },
    access: { ...emptyPractical.access, startLocation: { label: "Place du Tilleul", googleMapsUrl: null } },
  },
};

/** fr-FR thousands use a narrow no-break space. */
const plain = (value: string | null | undefined) => value?.replace(/[\u202f\u00a0]/g, " ");

const estimates = [
  { key: "regular", label: "Régulier", flatPaceMinPerKm: 6.5, totalSeconds: 11 * 3600 },
  { key: "confirmed", label: "Confirmé", flatPaceMinPerKm: 5, totalSeconds: 8 * 3600 + 20 * 60 },
  { key: "discovery", label: "Découverte", flatPaceMinPerKm: 8, totalSeconds: 14 * 3600 + 5 * 60 },
];

describe("race FAQ", () => {
  it("answers distance, cutoffs, finishing time, aid stations and start with the page facts", () => {
    const items = buildRaceFaq(race, { formattedDate: "13 juin 2027", estimates });

    expect(items.map((item) => item.question)).toEqual([
      "Ultra des Crêtes : quelle distance et quel dénivelé ?",
      "Ultra des Crêtes : quelle est la barrière horaire ?",
      "Ultra des Crêtes : combien de temps pour finir ?",
      "Ultra des Crêtes : combien de ravitaillements ?",
      "Ultra des Crêtes : quand et où ?",
    ]);
    expect(plain(items[0].answer)).toBe(
      "Ultra des Crêtes fait 62,5 km pour 3 200 m de dénivelé positif et 3 150 m de dénivelé négatif. Cela représente 95 km-effort (distance + D+ ÷ 100). Le point culminant est à 1 820 m d’altitude.",
    );
    expect(items[1].answer).toBe(
      "L’heure limite d’arrivée est 22:00 pour un départ à 06:00. Barrières horaires intermédiaires : Lac A (km 15,2) à 11:00 ; Col B (km 38) à 16:30. Mise hors course au-delà des barrières.",
    );
    expect(items[2].answer).toContain("environ 8 h 20 pour un profil confirmé");
    expect(items[2].answer).toContain("14 h 05 pour un profil découverte");
    expect(items[3].answer).toBe("Ultra des Crêtes compte 2 ravitaillements : Lac A (km 15,2), Col B (km 38).");
    expect(items[4].answer).toBe(
      "Ultra des Crêtes a lieu le 13 juin 2027 à Gérardmer, Vosges. Le départ est donné à 06:00 depuis Place du Tilleul.",
    );
  });

  it("quotes one UTMB Index only when its estimate exists", () => {
    const answerFor = (indexEstimates: { utmbIndex: number; totalSeconds: number }[]) =>
      buildRaceFaq(race, { formattedDate: null, estimates, indexEstimates })
        .find((item) => item.question.endsWith("combien de temps pour finir ?"))?.answer;
    expect(answerFor([{ utmbIndex: 400, totalSeconds: 50_000 }, { utmbIndex: 500, totalSeconds: 11 * 3600 }])).toContain(
      "Avec un indice UTMB de 500, compte environ 11 h 00. Ce sont des repères",
    );
    expect(answerFor([])).not.toContain("indice UTMB");
  });

  it("leaves the km-effort out of a race without D+", () => {
    const flat = buildRaceFaq({ ...race, elevationGainM: 0 }, { formattedDate: null, estimates: [] });
    expect(flat[0].answer).not.toContain("km-effort");
  });

  it("prefers the published Livret clocks and its official time limit", () => {
    const items = buildRaceFaq(race, {
      formattedDate: null,
      estimates: [],
      racebook: { startTime: "05:00", finishCutoff: "23:00", maximumDuration: "18 h" },
    });
    const cutoff = items.find((item) => item.question.endsWith("quelle est la barrière horaire ?"));
    expect(cutoff?.answer).toMatch(/^L’heure limite d’arrivée est 23:00 pour un départ à 05:00, soit un temps maximum de 18 h\./);
  });

  it("leaves out every question whose facts are missing", () => {
    const thin = {
      ...race,
      distanceKm: null,
      elevationGainM: null,
      elevationLossM: null,
      maxAltitudeM: null,
      location: null,
      aidStations: [],
      aidStationDetails: null,
      practical: emptyPractical,
    };
    expect(buildRaceFaq(thin, { formattedDate: null, estimates: [] })).toEqual([]);
    expect(buildRaceAnswerSummary(thin, { formattedDate: null, estimates: [] })).toBeNull();
    expect(buildRaceFaqStructuredData([], "https://pace-yourself.com/courses/x")).toBeNull();
  });

  it("summarizes the key figures in two sentences", () => {
    expect(plain(buildRaceAnswerSummary(race, { formattedDate: "13 juin 2027", estimates }))).toBe(
      "Ultra des Crêtes : 62,5 km et 3 200 m D+, le 13 juin 2027 à Gérardmer, Vosges, départ à 06:00. Temps estimé : 8 h 20 à 14 h 05 selon le niveau, heure limite d’arrivée 22:00, 2 ravitaillements.",
    );
  });

  it("says when the finish cutoff is on the next day", () => {
    const schedule = { ...race.practical.schedule, startTime: "01:25", finishCutoffTime: "03:30", finishCutoffDayOffset: 1 };
    const night = { ...race, practical: { ...race.practical, schedule } };
    const items = buildRaceFaq(night, { formattedDate: null, estimates: [] });
    const cutoff = items.find((item) => item.question.endsWith("quelle est la barrière horaire ?"));
    expect(cutoff?.answer).toMatch(/^L’heure limite d’arrivée est 03:30 le lendemain pour un départ à 01:25\./);
    expect(buildRaceAnswerSummary(night, { formattedDate: null, estimates: [] })).toContain("Heure limite d’arrivée 03:30 le lendemain");
  });

  it("drops the course name from the visible question only", () => {
    expect(getShortFaqQuestion("Ultra des Crêtes : quand et où ?", "Ultra des Crêtes")).toBe("Quand et où ?");
    expect(getShortFaqQuestion("Autre question ?", "Ultra des Crêtes")).toBe("Autre question ?");
  });

  it("mirrors the visible questions in FAQPage JSON-LD", () => {
    const items = buildRaceFaq(race, { formattedDate: "13 juin 2027", estimates });
    const data = buildRaceFaqStructuredData(items, "https://pace-yourself.com/courses/ultra-des-cretes");
    expect(data?.["@type"]).toBe("FAQPage");
    expect(data?.mainEntity).toHaveLength(items.length);
    expect(data?.mainEntity[0]).toEqual({
      "@type": "Question",
      name: items[0].question,
      acceptedAnswer: { "@type": "Answer", text: items[0].answer },
    });
  });
});
