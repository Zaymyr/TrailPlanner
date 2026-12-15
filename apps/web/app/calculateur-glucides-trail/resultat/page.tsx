import type { Metadata } from "next";

import { estimateCarbs } from "../../../lib/carb-calculator";
import { CARB_CALCULATOR_PATH, CARB_CALCULATOR_RESULT_PATH } from "../../../lib/carb-calculator-embed";
import { parseSharedCarbCalculatorState } from "../../../lib/carb-calculator-fun";
import { SITE_URL } from "../../seo";
import { CarbCalculatorLanding } from "../CarbCalculatorLanding";

type SearchParams = Record<string, string | string[] | undefined>;

const toUrlSearchParams = (searchParams: SearchParams) => {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(searchParams)) {
    if (typeof value === "string") params.set(key, value);
  }
  return params;
};

// Landing for shared results: the client calculator restores the state from the query string,
// and the social preview shows the sharer's number. Never indexed; the canonical is the calculator.
export function generateMetadata({ searchParams }: { searchParams: SearchParams }): Metadata {
  const params = toUrlSearchParams(searchParams);
  const state = parseSharedCarbCalculatorState(params);
  const estimate = state ? estimateCarbs({ durationHours: state.duration, digestiveTolerance: state.tolerance }) : null;
  const title = state && estimate
    ? `${estimate.carbsPerHour} g de glucides par heure sur ${state.distance} km : et toi ?`
    : "Calculateur de glucides par heure pour le trail";
  const description = "Calcule ton objectif de glucides par heure en trail et ton plan heure par heure, gratuitement.";
  const imageUrl = new URL(`${CARB_CALCULATOR_RESULT_PATH}/image`, SITE_URL);
  if (state) imageUrl.search = params.toString();

  return {
    title,
    description,
    alternates: { canonical: CARB_CALCULATOR_PATH },
    robots: { index: false, follow: true },
    openGraph: {
      title,
      description,
      url: new URL(CARB_CALCULATOR_PATH, SITE_URL),
      type: "website",
      images: [{ url: imageUrl.toString(), width: 1200, height: 630, alt: title }],
    },
    twitter: { card: "summary_large_image", title, description, images: [imageUrl.toString()] },
  };
}

export default function SharedCarbResultPage() {
  return (
    <CarbCalculatorLanding
      eyebrow="Résultat partagé"
      title="Et toi, combien de glucides par heure ?"
      intro="Voici le résultat qu’on vous a partagé. Choisissez votre propre course et vos réglages pour obtenir le vôtre."
    />
  );
}
