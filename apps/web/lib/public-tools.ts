import { CARB_CALCULATOR_PATH } from "./carb-calculator-embed";

/**
 * The public, account-free tools. One list feeds the `/outils` page, the footer, the
 * sitemap and the active state of the « Outils » menu entry; `/llms.txt` has its own lines.
 */
export const TOOLS_HUB_PATH = "/outils";
export const TRAIL_TIME_CALCULATOR_PATH = "/calculateur-temps-trail";
export const KM_EFFORT_CALCULATOR_PATH = "/calculateur-km-effort";
export const CUTOFF_CALCULATOR_PATH = "/calculateur-barrieres-horaires";

export type PublicTool = {
  path: string;
  name: string;
  /** Short names of the footer column. */
  footerLabel: { fr: string; en: string };
  /** The question the runner arrives with. */
  question: string;
  description: string;
};

/** In the order a runner uses them: the course, the time, the cutoffs, then the fuel. */
export const PUBLIC_TOOLS: readonly PublicTool[] = [
  {
    path: KM_EFFORT_CALCULATOR_PATH,
    name: "Calculateur de km-effort",
    footerLabel: { fr: "Km-effort", en: "Effort distance" },
    question: "Cette course est-elle dure ?",
    description: "Réunis la distance et le D+ en un seul chiffre pour comparer deux courses.",
  },
  {
    path: TRAIL_TIME_CALCULATOR_PATH,
    name: "Calculateur de temps trail",
    footerLabel: { fr: "Temps trail", en: "Trail time" },
    question: "En combien de temps je la termine ?",
    description: "Avec ton allure sur le plat ou ton indice UTMB, estime ton temps et tes passages aux ravitos.",
  },
  {
    path: CUTOFF_CALCULATOR_PATH,
    name: "Calculateur de barrières horaires",
    footerLabel: { fr: "Barrières horaires", en: "Cutoff times" },
    question: "Est-ce que je passe les barrières ?",
    description: "Saisis les heures limites de ta course et vois ta marge à chacune, avec la plus juste.",
  },
  {
    path: CARB_CALCULATOR_PATH,
    name: "Calculateur de glucides",
    footerLabel: { fr: "Glucides", en: "Carbs" },
    question: "Combien de glucides par heure ?",
    description: "Avec ta durée de course et ta tolérance, trouve ta cible et son équivalent en gels et boissons.",
  },
];

/** True on the hub, on a tool and on the pages below it. */
export function isPublicToolPath(pathname: string): boolean {
  return [TOOLS_HUB_PATH, ...PUBLIC_TOOLS.map((tool) => tool.path)].some(
    (path) => pathname === path || pathname.startsWith(`${path}/`),
  );
}
