import type { ToolFaqItem } from "../../components/tools/ToolPage";
import { USUAL_FINISH_CUTOFF, buildCutoffPlan, formatRaceClock, type CutoffPassage } from "../../lib/cutoff-calculator";
import { getKmEffort } from "../../lib/km-effort";
import { formatDurationHm, formatPaceMinPerKm } from "../(planner)/race-planner/utils/quick-estimate";

const formatNumber = (value: number) => value.toLocaleString("fr-FR");

const TABLE_COURSES = [
  { distanceKm: 20, elevationGainM: 1000 },
  { distanceKm: 30, elevationGainM: 1500 },
  { distanceKm: 50, elevationGainM: 2500 },
  { distanceKm: 80, elevationGainM: 4500 },
  { distanceKm: 100, elevationGainM: 5000 },
  { distanceKm: 170, elevationGainM: 10000 },
] as const;

/** Usual finish cutoffs are repères, not rules: rounded to the quarter of an hour. */
const formatLimit = (minutes: number) => formatDurationHm(Math.round(minutes / 15) * 15 * 60);

/** Usual finish cutoff per format, and the flat pace that just makes the median one. */
export const USUAL_CUTOFF_TABLE = TABLE_COURSES.map((course) => {
  const kmEffort = getKmEffort(course.distanceKm, course.elevationGainM);
  const plan = buildCutoffPlan({ ...course, elevationLossM: null }, 6, [
    { distanceKm: course.distanceKm, limitMinutes: Math.round(kmEffort * USUAL_FINISH_CUTOFF.median) },
  ]);
  return {
    ...course,
    low: formatLimit(kmEffort * USUAL_FINISH_CUTOFF.low),
    high: formatLimit(kmEffort * USUAL_FINISH_CUTOFF.high),
    slowestPace: plan?.slowestFlatPaceMinPerKm ? formatPaceMinPerKm(plan.slowestFlatPaceMinPerKm) : null,
  };
});

/** Worked example: the finish looks easy, the first cutoff does not. */
const EXAMPLE_COURSE = { distanceKm: 50, elevationGainM: 2500, elevationLossM: null };
const EXAMPLE_START = "07:00";
const EXAMPLE_PACE = 7.5;
const examplePassages: CutoffPassage[] =
  buildCutoffPlan(EXAMPLE_COURSE, EXAMPLE_PACE, [
    { distanceKm: 18, limitMinutes: 4 * 60 },
    { distanceKm: 35, limitMinutes: 8 * 60 + 30 },
    { distanceKm: 50, limitMinutes: 12 * 60 + 30 },
  ])?.passages ?? [];

export const CUTOFF_EXAMPLE = {
  course: `${EXAMPLE_COURSE.distanceKm} km et ${formatNumber(EXAMPLE_COURSE.elevationGainM)} m de D+`,
  start: "7 h",
  pace: formatPaceMinPerKm(EXAMPLE_PACE),
  rows: examplePassages.map((passage) => ({
    place: passage.distanceKm === EXAMPLE_COURSE.distanceKm ? "Arrivée" : `Km ${passage.distanceKm}`,
    passage: formatRaceClock(EXAMPLE_START, passage.passageMinutes),
    limit: formatRaceClock(EXAMPLE_START, passage.limitMinutes),
    margin: formatDurationHm(passage.marginMinutes * 60),
  })),
};

const fiftyKm = USUAL_CUTOFF_TABLE.find((row) => row.distanceKm === 50)!;

/** Shown on the page and mirrored in its `FAQPage` JSON-LD. */
export const CUTOFF_FAQ: ToolFaqItem[] = [
  {
    question: "C’est quoi une barrière horaire en trail ?",
    answer:
      "C’est une heure limite à un point du parcours ou à l’arrivée. Si tu la dépasses, l’organisation te met hors course. Elle permet de fermer le parcours derrière les derniers coureurs, avec des bénévoles et des secours encore en place.",
  },
  {
    question: "Quelle est la barrière horaire d’un trail de 50 km ?",
    answer: `Elle dépend surtout du dénivelé. Avec ${formatNumber(fiftyKm.elevationGainM)} m de D+, compte le plus souvent entre ${fiftyKm.low} et ${fiftyKm.high} pour finir. C’est un repère tiré de ${USUAL_FINISH_CUTOFF.raceCount} formats de notre calendrier : seul le règlement de ta course fait foi.`,
  },
  {
    question: "La barrière compte-t-elle à l’entrée ou à la sortie du ravito ?",
    answer:
      "Ça dépend du règlement, lis-le avant la course. L’UT4M, par exemple, demande de repartir du poste avant l’heure limite : ton arrêt doit donc tenir dans ta marge.",
    source: {
      label: "Règlement de l’UT4M 2023",
      href: "https://ut4m.fr/Informations/Coureurs/Ut4M2023_Reglement_2023_02_13.pdf",
    },
  },
  {
    question: "Combien de marge faut-il garder ?",
    answer:
      "Au moins le temps de tes arrêts, plus 10 % du temps déjà couru, parce qu’une estimation peut se tromper d’autant. Après 8 heures de course, cela fait environ 50 minutes en plus de tes arrêts.",
  },
  {
    question: "Comment transformer un temps maximum en heure limite ?",
    answer:
      "Ajoute-le à ton heure de départ. Un départ à 8 h avec 10 heures maximum donne une limite à 18 h. Si la course part en plusieurs vagues, vérifie dans le règlement quel départ sert de référence.",
  },
];
