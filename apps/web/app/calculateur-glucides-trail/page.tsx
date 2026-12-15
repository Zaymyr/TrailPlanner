import type { Metadata } from "next";

import { DEFAULT_SOCIAL_IMAGE, DEFAULT_SOCIAL_IMAGE_PATH, SITE_URL } from "../seo";
import { CarbCalculatorLanding } from "./CarbCalculatorLanding";

export const metadata: Metadata = {
  title: "Calculateur de glucides par heure pour le trail",
  description:
    "Calculez vos glucides par heure en trail selon la durée et votre tolérance digestive : plan heure par heure, équivalents en gels et barres, résultat à partager.",
  alternates: { canonical: "/calculateur-glucides-trail" },
  openGraph: {
    title: "Calculateur glucides trail : combien de grammes par heure ?",
    description: "Un calcul simple pour définir un premier objectif nutritionnel à tester à l’entraînement.",
    url: new URL("/calculateur-glucides-trail", SITE_URL),
    type: "website",
    images: [DEFAULT_SOCIAL_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: "Calculateur glucides trail : combien de grammes par heure ?",
    description: "Un calcul simple pour définir un premier objectif nutritionnel à tester à l’entraînement.",
    images: [DEFAULT_SOCIAL_IMAGE_PATH],
  },
};

export default function CarbCalculatorPage() {
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "Calculateur de glucides par heure pour le trail",
    url: new URL("/calculateur-glucides-trail", SITE_URL).toString(),
    applicationCategory: "HealthApplication",
    operatingSystem: "Web",
    offers: { "@type": "Offer", price: "0", priceCurrency: "EUR" },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }}
      />
      <CarbCalculatorLanding
        eyebrow="Outil gratuit"
        title="Combien de glucides par heure en trail ?"
        intro="Choisissez votre course, ajustez la durée et votre facilité à manger pendant l’effort : votre objectif, votre plan heure par heure et vos équivalents en gels s’affichent en direct."
      />
    </>
  );
}
