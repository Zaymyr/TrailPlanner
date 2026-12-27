import type { ToolFaqItem } from "../../components/tools/ToolPage";
import { getKmEffort } from "../../lib/km-effort";
import {
  estimateCourseTime,
  formatDurationHm,
  formatPaceMinPerKm,
} from "../(planner)/race-planner/utils/quick-estimate";

/** Worked example of the page: the same course read by the formula, then by the time engine. */
const EXAMPLE = { distanceKm: 50, elevationGainM: 2500, elevationLossM: null };
const EXAMPLE_PACE = 6.5;
const exampleKmEffort = getKmEffort(EXAMPLE.distanceKm, EXAMPLE.elevationGainM);

export const TIME_EXAMPLE = {
  course: `${EXAMPLE.distanceKm} km et ${EXAMPLE.elevationGainM.toLocaleString("fr-FR")} m de D+`,
  kmEffort: exampleKmEffort,
  pace: formatPaceMinPerKm(EXAMPLE_PACE),
  /** km-effort × pace. */
  formulaTime: formatDurationHm(exampleKmEffort * EXAMPLE_PACE * 60),
  /** Same course with the descent and the fatigue. */
  engineTime: formatDurationHm(estimateCourseTime(EXAMPLE, EXAMPLE_PACE)?.totalSeconds ?? 0),
};

/** Shown on the page and mirrored in its `FAQPage` JSON-LD. */
export const KM_EFFORT_FAQ: ToolFaqItem[] = [
  {
    question: "C’est quoi un km-effort ?",
    answer:
      "C’est une unité qui réunit la distance et la montée. Un kilomètre de distance compte pour 1 km-effort, et 100 m de D+ aussi. Elle sert à comparer des parcours qui n’ont ni la même longueur ni le même dénivelé.",
  },
  {
    question: "Comment calculer les km-effort d’un trail ?",
    answer:
      "Divise le D+ en mètres par 100, puis ajoute la distance en kilomètres. Exemple : 30 km avec 1 500 m de D+ donnent 30 + 15 = 45 km-effort.",
  },
  {
    question: "Le dénivelé négatif compte-t-il dans les km-effort ?",
    answer:
      "Non, la formule courante ne compte que la montée. Pourtant, une longue descente fatigue les jambes et prend du temps. Notre calculateur de temps la compte : 300 m de D− y valent 1 km de plat.",
  },
  {
    question: "Combien de temps pour courir 1 km-effort ?",
    answer: `Pour un premier ordre de grandeur, prends ton allure sur le plat. À ${TIME_EXAMPLE.pace}, ${TIME_EXAMPLE.kmEffort} km-effort donnent ${TIME_EXAMPLE.formulaTime}. Sur ${TIME_EXAMPLE.course}, la descente et la fatigue portent ce temps à ${TIME_EXAMPLE.engineTime} dans notre calculateur de temps.`,
  },
  {
    question: "À combien de km-effort correspondent les points ITRA ?",
    answer:
      "L’ITRA donne de 0 à 6 points selon les km-effort : 0 point sous 25, 1 point dès 25, 2 points dès 45, 3 points dès 75, 4 points dès 115, 5 points dès 155 et 6 points dès 210. Les points officiels d’une course sont ceux publiés par l’ITRA.",
  },
  {
    question: "Les km-effort servent-ils à l’entraînement ?",
    answer:
      "Oui, pour comparer deux semaines. 50 km de plat et 35 km avec 1 500 m de D+ font tous les deux 50 km-effort. Garde quand même un œil sur la descente, que la formule ignore.",
  },
];
