import type { Metadata, Route } from "next";
import Link from "next/link";

import { ToolFaq, ToolNextSteps, ToolPage, ToolSection } from "../../components/tools/ToolPage";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../components/ui/table";
import { CARB_CALCULATOR_PATH } from "../../lib/carb-calculator-embed";
import { TRAIL_TIME_CALCULATOR_PATH, buildTrailTimeTable } from "../../lib/trail-time-calculator";
import {
  REFERENCE_FLAT_PACES,
  formatDurationHm,
  formatPaceMinPerKm,
} from "../(planner)/race-planner/utils/quick-estimate";
import { buildRaceFaqStructuredData } from "../courses/[slug]/race-faq";
import { DEFAULT_SOCIAL_IMAGE, DEFAULT_SOCIAL_IMAGE_PATH, SITE_URL } from "../seo";
import { TRAIL_TIME_FAQ } from "./content";
import { TrailTimeCalculator } from "./TrailTimeCalculator";

const PAGE_URL = new URL(TRAIL_TIME_CALCULATOR_PATH, SITE_URL).toString();
const TITLE = "Calculateur trail : ton temps de course avec le D+";
const DESCRIPTION =
  "Calcule ton temps de trail avec la distance, le D+ et ton allure sur le plat ou ton indice UTMB. Gratuit et sans compte, avec un tableau du 10 au 170 km.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: TRAIL_TIME_CALCULATOR_PATH },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: PAGE_URL,
    type: "website",
    images: [DEFAULT_SOCIAL_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
    images: [DEFAULT_SOCIAL_IMAGE_PATH],
  },
};

const STRUCTURED_DATA = [
  {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "Calculateur de temps trail",
    description: DESCRIPTION,
    url: PAGE_URL,
    applicationCategory: "SportsApplication",
    operatingSystem: "Web",
    inLanguage: "fr",
    offers: { "@type": "Offer", price: "0", priceCurrency: "EUR" },
  },
  {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Accueil", item: SITE_URL },
      { "@type": "ListItem", position: 2, name: "Calculateur de temps trail", item: PAGE_URL },
    ],
  },
];

const inlineLinkClassName = "font-semibold text-brand hover:underline";

export default function TrailTimeCalculatorPage() {
  const faqStructuredData = buildRaceFaqStructuredData(TRAIL_TIME_FAQ, PAGE_URL);

  return (
    <ToolPage
      title="Calculateur de temps trail"
      intro="Donne la distance, le dénivelé et ton allure sur le plat : tu obtiens ton temps de course estimé, sans créer de compte."
      calculator={<TrailTimeCalculator />}
      structuredData={faqStructuredData ? [...STRUCTURED_DATA, faqStructuredData] : STRUCTURED_DATA}
    >
      <ToolSection id="methode" title="Comment ton temps est calculé">
        <ol className="grid gap-3 md:grid-cols-3">
          {[
            {
              title: "1. Le dénivelé devient du plat",
              text: "100 m de montée comptent pour 1 km de plat, 300 m de descente aussi. Sans information sur la descente, on la prend égale à la montée.",
            },
            {
              title: "2. Ton allure fait le temps",
              text: "On multiplie ces kilomètres par ton allure confortable. 30 km et 1 500 m de D+ valent 50 km de plat, soit 5 h 25 à 6:30 /km.",
            },
            {
              title: "3. La fatigue ralentit la fin",
              text: "Après 7 heures d’effort, ton allure baisse peu à peu, jusqu’à 30 % sur les courses les plus longues.",
            },
          ].map((step) => (
            <li key={step.title} className="space-y-1 rounded-xl border border-border bg-card p-4">
              <h3 className="font-semibold text-foreground">{step.title}</h3>
              <p className="text-sm leading-6 text-muted-foreground">{step.text}</p>
            </li>
          ))}
        </ol>
        <p className="max-w-3xl leading-7 text-muted-foreground">
          C’est le même calcul que sur nos fiches course et dans le planificateur. Les règles complètes sont dans la{" "}
          <Link href={"/methodologie#temps-trail" as Route} className={inlineLinkClassName}>méthodologie</Link>.
        </p>
      </ToolSection>

      <ToolSection id="tableau" title="Temps estimés du 10 au 170 km">
        <Table containerClassName="bg-card">
          <caption className="sr-only">Temps de course estimé par distance, dénivelé et allure sur le plat</caption>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead scope="col" className="max-sm:px-2">Course</TableHead>
              {REFERENCE_FLAT_PACES.map((level) => (
                <TableHead key={level.key} scope="col" className="text-right max-sm:px-1.5 max-sm:text-xs">
                  <span className="block">{level.label}</span>
                  <span className="block whitespace-nowrap text-xs font-normal">{formatPaceMinPerKm(level.flatPaceMinPerKm)}</span>
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {buildTrailTimeTable().map((row) => (
              <TableRow key={row.distanceKm} className="hover:bg-transparent">
                <th scope="row" className="whitespace-nowrap px-2 py-3 text-left font-semibold text-foreground sm:px-4">
                  {row.distanceKm} km
                  <span className="block text-xs font-normal text-muted-foreground">
                    {row.elevationGainM.toLocaleString("fr-FR")} m D+
                  </span>
                </th>
                {row.times.map((time) => (
                  <TableCell key={time.key} className="whitespace-nowrap text-right tabular-nums max-sm:px-1.5">
                    {formatDurationHm(time.totalSeconds)}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <p className="max-w-3xl text-sm leading-6 text-muted-foreground">
          L’allure en tête de colonne est celle d’un footing sur le plat. Temps en mouvement, hors arrêts aux ravitos.
          Pour une course précise, cherche-la dans le calculateur ou dans le{" "}
          <Link href={"/courses" as Route} className={inlineLinkClassName}>calendrier des trails</Link>.
        </p>
      </ToolSection>

      <ToolSection id="limites" title="Ce que le calcul ne voit pas">
        <p className="max-w-3xl leading-7 text-muted-foreground">
          Deux courses avec les mêmes chiffres peuvent se courir très différemment. Un sentier de rochers, la boue, la
          chaleur, l’altitude ou la nuit ajoutent du temps. Une piste roulante en enlève. Deux coureurs qui ont la même
          allure sur le plat ne montent pas non plus à la même vitesse. C’est pourquoi le résultat donne une fourchette
          de 10 % autour du temps estimé.
        </p>
      </ToolSection>

      <ToolFaq items={TRAIL_TIME_FAQ} />

      <ToolNextSteps
        title="Et maintenant ?"
        links={[
          {
            href: CARB_CALCULATOR_PATH,
            label: "Calculateur de glucides",
            description: "Avec ta durée de course, trouve combien de glucides viser par heure.",
          },
          {
            href: "/race-planner",
            label: "Planificateur de course",
            description: "Transforme ton temps en plan : allure, passages aux ravitos, eau et glucides.",
          },
          {
            href: "/courses",
            label: "Calendrier des trails",
            description: "Choisis ta prochaine course et vois son temps estimé pour trois niveaux.",
          },
          {
            href: "/blog/estimer-temps-trail-dplus",
            label: "Estimer son temps en trail avec le D+",
            description: "Le guide pour ajuster ton estimation à ton profil et au terrain.",
          },
        ]}
      />
    </ToolPage>
  );
}
