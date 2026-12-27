import type { Route } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

import { CARB_CALCULATOR_EMBED_GUIDE_PATH } from "../../lib/carb-calculator-embed";
import { CarbCalculator } from "./CarbCalculator";

type CarbCalculatorLandingProps = {
  eyebrow: string;
  title: string;
  intro: ReactNode;
};

/** Shared body of the calculator page and of shared-result links. */
export function CarbCalculatorLanding({ eyebrow, title, intro }: CarbCalculatorLandingProps) {
  return (
    <div className="mx-auto w-full max-w-5xl space-y-10 px-4 py-10 sm:px-6 lg:px-8">
      <header className="max-w-3xl space-y-4">
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-brand">{eyebrow}</p>
        <h1 className="text-4xl font-bold tracking-tight text-foreground sm:text-5xl">{title}</h1>
        <p className="text-lg leading-8 text-muted-foreground">{intro}</p>
      </header>

      <CarbCalculator />

      <section className="grid gap-6 md:grid-cols-2">
        <div className="space-y-4">
          <h2 className="text-2xl font-semibold text-foreground">Comment utiliser cette estimation ?</h2>
          <p className="leading-7 text-muted-foreground">
            Le résultat est un point de départ, pas une prescription médicale. Votre tolérance digestive, la chaleur,
            l’intensité et les produits choisis peuvent modifier vos besoins. Augmentez les apports progressivement et
            validez votre stratégie à l’entraînement.
          </p>
          <p className="leading-7 text-muted-foreground">
            Les équivalents sont des repères : un gel de 25 g, une barre de 40 g, une flasque de 500 ml de boisson à
            30 g. Vérifiez l’étiquette de vos propres produits.
          </p>
          <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold">
            <Link className="text-brand hover:underline" href={"/calculateur-temps-trail" as Route}>
              Estimer la durée de votre course
            </Link>
            <Link className="text-brand hover:underline" href="/blog/60g-glucide-par-heure">
              Comprendre l’objectif de 60 g par heure
            </Link>
            <Link className="text-brand hover:underline" href="/race-planner">
              Construire un plan complet par ravito
            </Link>
            <Link className="text-brand hover:underline" href={"/courses" as Route}>
              Choisir une course
            </Link>
          </div>
        </div>
        <aside className="space-y-3 rounded-2xl border border-brand-border bg-brand-surface/50 p-6">
          <h2 className="text-xl font-semibold text-foreground">Vous avez un site de club, de course ou un blog ?</h2>
          <p className="leading-7 text-muted-foreground">
            Ajoutez gratuitement ce calculateur à vos pages en copiant deux lignes de code. Vos coureurs l’utilisent
            sans quitter votre site.
          </p>
          <Link
            href={CARB_CALCULATOR_EMBED_GUIDE_PATH as Route}
            className="inline-flex min-h-11 items-center rounded-md bg-brand px-4 text-sm font-semibold text-brand-foreground transition hover:bg-brand-light"
          >
            Intégrer le calculateur
          </Link>
        </aside>
      </section>
    </div>
  );
}
