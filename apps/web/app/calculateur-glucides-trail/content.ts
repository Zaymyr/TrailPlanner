import type { ToolFaqItem } from "../../components/tools/ToolPage";
import { estimateCarbs } from "../../lib/carb-calculator";
import { CARB_EQUIVALENT_SOURCES } from "../../lib/carb-calculator-plan";
import { estimateCourseTime, formatDurationHm } from "../(planner)/race-planner/utils/quick-estimate";

/** Studies behind the page. Each figure quoted here was read in the paper on 2026-12-27. */
export const CARB_SOURCES = {
  guidelines: {
    label: "Jeukendrup, Sports Medicine, 2014",
    href: "https://pmc.ncbi.nlm.nih.gov/articles/PMC4008807/",
  },
  ultra: {
    label: "position de l’ISSN sur l’ultra, 2019",
    href: "https://pmc.ncbi.nlm.nih.gov/articles/PMC6839090/",
  },
  highIntake: {
    label: "Urdampilleta et coll., Nutrients, 2020",
    href: "https://pmc.ncbi.nlm.nih.gov/articles/PMC7400827/",
  },
  gutTraining: {
    label: "un essai publié en 2018",
    href: "https://pubmed.ncbi.nlm.nih.gov/28508559/",
  },
} as const;

/** The three positions of the tolerance slider that the table compares. */
const TOLERANCE = { sensitive: 0, average: 50, trained: 100 } as const;

const perHour = (durationHours: number, digestiveTolerance: number) =>
  estimateCarbs({ durationHours, digestiveTolerance }).carbsPerHour;

/** Same calculation as the tool, so the page can never contradict its own result. */
export const CARB_TABLE = [
  { label: "30 min", durationHours: 0.5 },
  { label: "1 h", durationHours: 1 },
  { label: "2 h", durationHours: 2 },
  { label: "4 h", durationHours: 4 },
  { label: "6 h", durationHours: 6 },
  { label: "10 h", durationHours: 10 },
  { label: "15 h", durationHours: 15 },
  { label: "24 h", durationHours: 24 },
].map(({ label, durationHours }) => ({
  label,
  sensitive: perHour(durationHours, TOLERANCE.sensitive),
  average: perHour(durationHours, TOLERANCE.average),
  trained: perHour(durationHours, TOLERANCE.trained),
  averageTotal: estimateCarbs({ durationHours, digestiveTolerance: TOLERANCE.average }).totalCarbs,
}));

const getSource = (id: (typeof CARB_EQUIVALENT_SOURCES)[number]["id"]) =>
  CARB_EQUIVALENT_SOURCES.find((source) => source.id === id)!.carbsGrams;

/** One flask an hour, then gels up to the target. */
function buildFuelExample(durationHours: number) {
  const { carbsPerHour, totalCarbs } = estimateCarbs({ durationHours, digestiveTolerance: TOLERANCE.average });
  const flaskCarbs = getSource("drink");
  const gelCarbs = getSource("gel");
  const flasks = durationHours;
  const gels = Math.round((totalCarbs - flasks * flaskCarbs) / gelCarbs);
  return {
    durationHours,
    carbsPerHour,
    totalCarbs,
    flasks: { count: flasks, unitCarbs: flaskCarbs, carbs: flasks * flaskCarbs },
    gels: { count: gels, unitCarbs: gelCarbs, carbs: gels * gelCarbs },
    plannedCarbs: flasks * flaskCarbs + gels * gelCarbs,
  };
}

export const FUEL_EXAMPLE = buildFuelExample(6);

/** 50 km and 2,500 m of D+ at 6:30 /km, as in the table of the time calculator. */
const FIFTY_KM_SECONDS = estimateCourseTime({ distanceKm: 50, elevationGainM: 2500, elevationLossM: null }, 6.5)!.totalSeconds;
const FIFTY_KM_CARBS = estimateCarbs({
  durationHours: Math.round(FIFTY_KM_SECONDS / 3600),
  digestiveTolerance: TOLERANCE.average,
});

/** Shown on the page and mirrored in its `FAQPage` JSON-LD. */
export const CARB_FAQ: ToolFaqItem[] = [
  {
    question: "Combien de glucides par heure pour un trail de 50 km ?",
    answer: `Environ ${FIFTY_KM_CARBS.carbsPerHour} g par heure si tu digères normalement. Un 50 km avec 2 500 m de D+ demande autour de ${formatDurationHm(FIFTY_KM_SECONDS)} à un coureur qui tient 6:30 /km sur le plat, soit ${FIFTY_KM_CARBS.totalCarbs} g de glucides sur toute la course. Avec un estomac sensible, commence plutôt à ${FIFTY_KM_CARBS.rangeMin} g par heure.`,
  },
  {
    question: "Faut-il manger sur un trail d’une heure ou moins ?",
    answer:
      "Sous 45 minutes, non : un repas normal avant le départ et de l’eau suffisent. Autour d’une heure, quelques gorgées de boisson sucrée peuvent aider, sans chercher une grande quantité.",
    source: CARB_SOURCES.guidelines,
  },
  {
    question: "Combien de glucides par heure sur un ultra-trail ?",
    answer:
      "La Société internationale de nutrition du sport (ISSN) conseille 30 à 50 g par heure en ultra. Notre calculateur peut monter plus haut si tu digères bien. Pour un premier ultra, reste entre 30 et 50 g, et prévois du salé : après plusieurs heures, beaucoup de coureurs se lassent du sucré.",
    source: CARB_SOURCES.ultra,
  },
  {
    question: "Peut-on dépasser 90 g de glucides par heure ?",
    answer:
      "Des coureurs d’élite ont pris 120 g par heure sur un marathon de montagne, après quatre semaines d’entraînement digestif. Trois des 26 participants de l’étude, tous apports confondus, ont pourtant abandonné à cause de troubles digestifs. Notre calculateur s’arrête à 90 g.",
    source: CARB_SOURCES.highIntake,
  },
  {
    question: "Faut-il adapter la quantité à son poids ?",
    answer:
      "Non. Les recommandations pendant l’effort sont données en grammes par heure, sans correction de poids, car la limite vient surtout de ce que ton intestin absorbe.",
    source: CARB_SOURCES.guidelines,
  },
];
