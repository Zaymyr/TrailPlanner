import type { ToolFaqItem } from "../../components/tools/ToolPage";
import { UTMB_INDEX_MAX, flatPaceFromUtmbIndex, formatPaceMinPerKm } from "../(planner)/race-planner/utils/quick-estimate";

const paceForIndex = (index: number) => formatPaceMinPerKm(flatPaceFromUtmbIndex(Math.min(index, UTMB_INDEX_MAX)) ?? 0);

/** Shown on the page and mirrored in its `FAQPage` JSON-LD. */
export const TRAIL_TIME_FAQ: ToolFaqItem[] = [
  {
    question: "Comment calculer son temps sur un trail avec du dénivelé ?",
    answer:
      "Convertis le dénivelé en kilomètres de plat : 100 m de montée comptent pour 1 km, 300 m de descente aussi. Ajoute-les à la distance, puis multiplie par ton allure confortable sur le plat. Exemple : 30 km avec 1 500 m de D+ et autant de descente valent 50 km de plat, soit 5 h 25 à 6:30 /km.",
  },
  {
    question: "Quelle allure sur le plat faut-il indiquer ?",
    answer:
      "Celle d’un footing où tu peux encore parler, pas celle de ton record. Si tu ne la connais pas, pars d’un 10 km couru tranquillement : 65 minutes donnent 6:30 /km.",
  },
  {
    question: "Les pauses aux ravitos sont-elles comptées ?",
    answer:
      "Non, le temps affiché est un temps en mouvement. Ajoute tes arrêts : cinq ravitos de 5 minutes, c’est 25 minutes de plus à l’arrivée.",
  },
  {
    question: "Quelle marge prévoir autour du temps estimé ?",
    answer:
      "Compte 10 % de plus ou de moins. Un terrain technique, la chaleur ou une nuit dehors te rapprochent du haut de la fourchette, un parcours roulant te rapproche du bas.",
  },
  {
    question: "Peut-on calculer son temps à partir de son indice UTMB ?",
    answer: `Oui. On convertit l’indice en allure sur le plat : un indice de 400 correspond à ${paceForIndex(400)}, un indice de 520 à ${paceForIndex(520)}. C’est notre approximation, pas une formule publiée par UTMB : si tu connais ton allure, préfère-la.`,
  },
  {
    question: "Le calcul fonctionne-t-il pour un ultra-trail ?",
    answer:
      "Oui. Après 7 heures d’effort, le calcul ralentit peu à peu ton allure, jusqu’à 30 % sur les courses les plus longues. C’est pour ça que 100 km prennent plus de deux fois le temps de 50 km.",
  },
];
