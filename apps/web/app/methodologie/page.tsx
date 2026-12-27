import type { Metadata, Route } from "next";
import Link from "next/link";

import { Card, CardContent } from "../../components/ui/card";
import { USUAL_FINISH_CUTOFF } from "../../lib/cutoff-calculator";
import { CUTOFF_CALCULATOR_PATH } from "../../lib/public-tools";
import { DEFAULT_SOCIAL_IMAGE, DEFAULT_SOCIAL_IMAGE_PATH, SITE_URL } from "../seo";

export const metadata: Metadata = {
  title: "Méthodologie des calculateurs et contenus | Pace Yourself",
  description:
    "Sources, hypothèses, limites et politique de mise à jour des calculateurs, fiches course et articles Pace Yourself.",
  alternates: { canonical: "/methodologie" },
  openGraph: {
    title: "Méthodologie Pace Yourself",
    description: "Comment sont construits nos calculateurs, fiches course et contenus de nutrition trail.",
    url: new URL("/methodologie", SITE_URL),
    type: "article",
    images: [DEFAULT_SOCIAL_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: "Méthodologie Pace Yourself",
    description: "Comment sont construits nos calculateurs, fiches course et contenus de nutrition trail.",
    images: [DEFAULT_SOCIAL_IMAGE_PATH],
  },
};

const formatNumber = (value: number) => value.toLocaleString("fr-FR");

export default function MethodologyPage() {
  return (
    <div className="mx-auto w-full max-w-4xl space-y-10 px-4 py-10 sm:px-6 lg:px-8">
      <header className="space-y-4">
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-brand">Méthodologie</p>
        <h1 className="text-4xl font-bold tracking-tight text-foreground sm:text-5xl">
          Des estimations explicables, pas des chiffres magiques
        </h1>
        <p className="max-w-3xl text-lg leading-8 text-muted-foreground">
          Cette page décrit les règles actuellement utilisées par les outils publics, l’origine des informations de
          course et la manière dont les contenus sont corrigés.
        </p>
      </header>

      <section id="temps-trail" className="scroll-mt-16 space-y-5">
        <h2 className="text-2xl font-semibold text-foreground">Temps de course en trail</h2>
        <Card>
          <CardContent className="space-y-4 py-6 leading-7 text-muted-foreground">
            <p>
              Le calculateur de temps, les fiches course et le planificateur utilisent la même règle. On convertit le
              parcours en kilomètres de plat (distance + D+ ÷ 100 + D− ÷ 300, dénivelés en mètres), puis on multiplie
              par l’allure confortable du coureur sur le plat.
            </p>
            <p>
              Les km-effort affichés par nos outils suivent la formule courante, distance + D+ ÷ 100. Ils servent à
              comparer deux parcours et ne comptent ni la descente ni la fatigue, contrairement au calcul du temps.
            </p>
            <p>
              Après 7 heures d’effort, l’allure baisse progressivement, jusqu’à 30 % à partir de 22 heures. Le calcul
              avance par étapes de 5 km au plus pour appliquer cette fatigue tout au long du parcours. Les temps sont
              donnés hors arrêts aux ravitos.
            </p>
            <p>
              Quand la descente n’est pas publiée, on la prend égale à la montée. Une course qui dépasse 120 m de D+ par
              kilomètre est lue comme une montée sèche, type kilomètre vertical, sans descente.
            </p>
            <p>
              L’indice UTMB est converti en allure avec 3,2 × 1000 ÷ indice, en minutes par kilomètre. C’est un réglage
              Pace Yourself, pas une formule publiée par UTMB.
            </p>
            <p>
              La technicité du terrain, la météo, l’altitude et la nuit ne sont pas prises en compte. La fourchette de
              10 % affichée autour du résultat est un repère, pas une garantie.
            </p>
          </CardContent>
        </Card>
      </section>

      <section id="barrieres-horaires" className="scroll-mt-16 space-y-5">
        <h2 className="text-2xl font-semibold text-foreground">Barrières horaires</h2>
        <Card>
          <CardContent className="space-y-4 py-6 leading-7 text-muted-foreground">
            <p>
              Le calculateur de barrières horaires reprend le temps de course ci-dessus et le compare aux heures limites
              saisies ou publiées par l’organisateur. La marge est l’écart entre les deux, avant tout arrêt. Elle est
              dite serrée quand elle est plus petite que 10 % du temps déjà couru, notre marge d’erreur.
            </p>
            <p>
              Avec le profil de la course, la montée est placée au bon endroit. Sans lui, elle est répartie également sur
              le parcours, ce qui fausse les premiers passages quand la course monte surtout au début.
            </p>
            <p>
              Les barrières habituelles viennent de {USUAL_FINISH_CUTOFF.raceCount} formats de notre calendrier, relevés
              le 27 décembre 2026 : la moitié laisse entre {formatNumber(USUAL_FINISH_CUTOFF.low)} et{" "}
              {formatNumber(USUAL_FINISH_CUTOFF.high)} minutes par km-effort jusqu’à l’arrivée, avec une médiane de{" "}
              {formatNumber(USUAL_FINISH_CUTOFF.median)}. Le règlement de la course reste la seule référence.
            </p>
          </CardContent>
        </Card>
      </section>

      <section id="glucides" className="scroll-mt-16 space-y-5">
        <h2 className="text-2xl font-semibold text-foreground">Calculateur de glucides</h2>
        <Card>
          <CardContent className="space-y-4 py-6 leading-7 text-muted-foreground">
            <p>
              Le calculateur rapide utilise la durée prévue et la tolérance digestive déclarée. Les repères de durée
              progressent de 0 g/h pour un effort inférieur à 45 minutes jusqu’à une limite haute de 90 g/h pour les
              efforts longs. Le résultat est un point de départ arrondi, jamais une prescription individualisée.
            </p>
            <p>
              Les plages s’appuient notamment sur les recommandations de nutrition d’endurance publiées par {" "}
              <a
                href="https://worldathletics.org/download/download?filename=6cc94bfc-827a-484d-9f22-da43665a54b2.pdf&urlslug=Sport%2Bnutrition%2Binfographic%2B-%2BCarbohydrate%2Bintakes%2Bin%2Bendurance%2Bevents"
                className="font-semibold text-brand hover:underline"
                rel="noopener noreferrer"
              >
                World Athletics
              </a>
              . Une tolérance digestive faible réduit la valeur proposée ; elle ne doit pas masquer des symptômes
              récurrents nécessitant un avis professionnel.
            </p>
          </CardContent>
        </Card>
      </section>

      <section className="space-y-5">
        <h2 className="text-2xl font-semibold text-foreground">Fiches course</h2>
        <p className="leading-7 text-muted-foreground">
          Les fiches utilisent uniquement les champs publiés dans le catalogue Pace Yourself : nom, date, lieu,
          distance, dénivelé et lien officiel lorsqu’ils sont disponibles. Les informations finales doivent toujours
          être vérifiées sur le site de l’organisation, en particulier les parcours, horaires, barrières et
          ravitaillements susceptibles de changer.
        </p>
      </section>

      <section className="space-y-5">
        <h2 className="text-2xl font-semibold text-foreground">Articles et corrections</h2>
        <ul className="list-disc space-y-3 pl-5 leading-7 text-muted-foreground">
          <li>Chaque article doit traiter une intention précise et afficher sa date de publication ou de mise à jour.</li>
          <li>Les sources externes utiles sont reliées directement depuis le contenu.</li>
          <li>Une information de course ne doit pas être inventée pour compléter une fiche.</li>
          <li>Une correction vérifiable peut être signalée depuis la page support.</li>
        </ul>
      </section>

      <div className="flex flex-wrap gap-3">
        <Link
          href={"/calculateur-temps-trail" as Route}
          className="inline-flex h-11 items-center justify-center rounded-md bg-brand px-4 text-sm font-semibold text-brand-foreground transition hover:bg-brand-light"
        >
          Calculer un temps trail
        </Link>
        <Link
          href={CUTOFF_CALCULATOR_PATH as Route}
          className="inline-flex h-11 items-center px-2 text-sm font-semibold text-brand hover:underline"
        >
          Calculer ses marges aux barrières
        </Link>
        <Link
          href={"/calculateur-glucides-trail" as Route}
          className="inline-flex h-11 items-center px-2 text-sm font-semibold text-brand hover:underline"
        >
          Calculer ses glucides
        </Link>
        <Link className="inline-flex h-11 items-center px-2 text-sm font-semibold text-brand hover:underline" href="/support">
          Proposer une correction
        </Link>
      </div>
    </div>
  );
}
