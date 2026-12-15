import type { Metadata } from "next";
import Link from "next/link";

import {
  CARB_CALCULATOR_EMBED_FRAME_PATH,
  CARB_CALCULATOR_EMBED_GUIDE_PATH,
  CARB_CALCULATOR_PATH,
  buildCarbCalculatorEmbedSnippet,
} from "../../../lib/carb-calculator-embed";
import { SITE_URL } from "../../seo";
import { EmbedSnippet } from "./EmbedSnippet";

export const metadata: Metadata = {
  title: "Intégrer le calculateur de glucides trail sur votre site",
  description:
    "Ajoutez gratuitement le calculateur de glucides trail de Pace Yourself à votre site de club, de course ou à votre blog : deux lignes de code à copier.",
  alternates: { canonical: CARB_CALCULATOR_EMBED_GUIDE_PATH },
};

const STEPS = [
  "Copiez le code ci-dessous.",
  "Collez-le dans votre page, à l’endroit où le calculateur doit apparaître (bloc « HTML personnalisé » sur WordPress, Wix, Squarespace ou Webflow).",
  "Publiez : le calculateur s’affiche et s’adapte à la largeur de votre page, sur mobile comme sur ordinateur.",
];

export default function CarbCalculatorEmbedGuidePage() {
  const snippet = buildCarbCalculatorEmbedSnippet(SITE_URL);

  return (
    <div className="mx-auto w-full max-w-5xl space-y-10 px-4 py-10 sm:px-6 lg:px-8">
      <header className="max-w-3xl space-y-4">
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-brand">Widget gratuit</p>
        <h1 className="text-4xl font-bold tracking-tight text-foreground sm:text-5xl">
          Le calculateur de glucides sur votre site
        </h1>
        <p className="text-lg leading-8 text-muted-foreground">
          Clubs, organisateurs de courses, coachs, blogueurs : offrez à vos coureurs le calculateur de glucides trail,
          gratuit et sans publicité, directement dans vos pages.
        </p>
      </header>

      <section className="grid gap-8 md:grid-cols-[1fr_1fr]">
        <div className="space-y-4">
          <h2 className="text-2xl font-semibold text-foreground">En trois étapes</h2>
          <ol className="list-decimal space-y-2 pl-5 leading-7 text-muted-foreground">
            {STEPS.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          <EmbedSnippet snippet={snippet} />
        </div>
        <div className="space-y-3 rounded-2xl border border-brand-border bg-brand-surface/50 p-6">
          <h2 className="text-xl font-semibold text-foreground">Conditions d’utilisation</h2>
          <ul className="list-disc space-y-2 pl-5 leading-7 text-muted-foreground">
            <li>Gratuit et sans publicité.</li>
            <li>
              Gardez le lien « Calculateur de glucides trail par Pace Yourself » visible sous le calculateur : le widget
              s’appuie dessus pour s’afficher.
            </li>
            <li>Le calcul est un repère à tester à l’entraînement, pas une prescription médicale.</li>
          </ul>
          <p className="text-sm text-muted-foreground">
            Une question ou un besoin particulier (couleurs, autre langue) ?{" "}
            <Link href="/support" className="font-semibold text-brand hover:underline">
              Écrivez-nous
            </Link>
            .
          </p>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-semibold text-foreground">Aperçu</h2>
        <iframe
          src={CARB_CALCULATOR_EMBED_FRAME_PATH}
          title="Aperçu du calculateur de glucides intégrable"
          loading="lazy"
          className="h-[1100px] w-full rounded-2xl border border-border md:h-[860px]"
        />
        <p className="text-sm text-muted-foreground">
          Préférez-vous un lien simple ?{" "}
          <Link href={CARB_CALCULATOR_PATH} className="font-semibold text-brand hover:underline">
            Calculateur de glucides trail
          </Link>
        </p>
      </section>
    </div>
  );
}
