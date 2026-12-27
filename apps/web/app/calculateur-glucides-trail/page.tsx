import { CARB_CALCULATOR_PATH } from "../../lib/carb-calculator-embed";
import { buildRaceFaqStructuredData } from "../courses/[slug]/race-faq";
import { buildToolMetadata, buildToolStructuredData } from "../outils/tool-seo";
import { SITE_URL } from "../seo";
import { CarbCalculatorLanding } from "./CarbCalculatorLanding";
import { CARB_FAQ } from "./content";

const NAME = "Calculateur de glucides trail";
const DESCRIPTION =
  "Calcule tes glucides par heure en trail selon ta durée et ta digestion, avec un tableau de 1 à 24 h et un exemple en gels et boissons. Gratuit et sans compte.";

export const metadata = buildToolMetadata({
  title: "Glucides par heure en trail : calculateur et tableau",
  description: DESCRIPTION,
  path: CARB_CALCULATOR_PATH,
});

const STRUCTURED_DATA = buildToolStructuredData({ name: NAME, description: DESCRIPTION, path: CARB_CALCULATOR_PATH });

export default function CarbCalculatorPage() {
  const faqStructuredData = buildRaceFaqStructuredData(CARB_FAQ, new URL(CARB_CALCULATOR_PATH, SITE_URL).toString());

  return (
    <CarbCalculatorLanding
      title="Combien de glucides par heure en trail ?"
      intro="Choisis ta course, ajuste la durée et ta facilité à manger en courant : tu obtiens ton apport par heure, à tester à l’entraînement."
      structuredData={faqStructuredData ? [...STRUCTURED_DATA, faqStructuredData] : STRUCTURED_DATA}
    />
  );
}
