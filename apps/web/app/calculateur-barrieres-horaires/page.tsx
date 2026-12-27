import type { Route } from "next";
import Link from "next/link";

import { ToolFaq, ToolNextSteps, ToolPage, ToolSection } from "../../components/tools/ToolPage";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../components/ui/table";
import { CARB_CALCULATOR_PATH } from "../../lib/carb-calculator-embed";
import { USUAL_FINISH_CUTOFF } from "../../lib/cutoff-calculator";
import { CUTOFF_CALCULATOR_PATH, KM_EFFORT_CALCULATOR_PATH, TRAIL_TIME_CALCULATOR_PATH } from "../../lib/public-tools";
import { buildRaceFaqStructuredData } from "../courses/[slug]/race-faq";
import { buildToolMetadata, buildToolStructuredData } from "../outils/tool-seo";
import { SITE_URL } from "../seo";
import { CUTOFF_EXAMPLE, CUTOFF_FAQ, USUAL_CUTOFF_TABLE } from "./content";
import { CutoffCalculator } from "./CutoffCalculator";

const NAME = "Calculateur de barrières horaires";
const DESCRIPTION =
  "Saisis les barrières horaires de ton trail et ton allure : vois ta marge à chaque passage et la barrière la plus juste. Gratuit et sans compte.";

export const metadata = buildToolMetadata({
  title: "Barrières horaires en trail : calcule ta marge",
  description: DESCRIPTION,
  path: CUTOFF_CALCULATOR_PATH,
});

const STRUCTURED_DATA = buildToolStructuredData({ name: NAME, description: DESCRIPTION, path: CUTOFF_CALCULATOR_PATH });

const inlineLinkClassName = "font-semibold text-brand hover:underline";
const formatNumber = (value: number) => value.toLocaleString("fr-FR");

export default function CutoffCalculatorPage() {
  const faqStructuredData = buildRaceFaqStructuredData(CUTOFF_FAQ, new URL(CUTOFF_CALCULATOR_PATH, SITE_URL).toString());
  const [firstExample, ...otherExamples] = CUTOFF_EXAMPLE.rows;
  const finishExample = otherExamples.at(-1);

  return (
    <ToolPage
      title={NAME}
      intro="Recopie les heures limites de ta course et indique ton allure : tu vois ta marge à chaque barrière, et celle qu’il faut surveiller."
      calculator={<CutoffCalculator />}
      structuredData={faqStructuredData ? [...STRUCTURED_DATA, faqStructuredData] : STRUCTURED_DATA}
    >
      <ToolSection id="methode" title="Comment lire ta marge">
        <ol className="grid gap-3 md:grid-cols-3">
          {[
            {
              title: "1. Ton heure de passage",
              text: "On l’estime avec ton allure sur le plat, la montée, la descente et la fatigue, sans compter tes arrêts.",
            },
            {
              title: "2. Ta marge",
              text: "C’est le temps entre ton passage et l’heure limite. Tous tes arrêts depuis le départ doivent tenir dedans.",
            },
            {
              title: "3. Ça passe ou c’est serré",
              text: "Une estimation peut se tromper de 10 %. Si ta marge est plus petite que cela, on la signale comme serrée.",
            },
          ].map((step) => (
            <li key={step.title} className="space-y-1 rounded-xl border border-border bg-card p-4">
              <h3 className="font-semibold text-foreground">{step.title}</h3>
              <p className="text-sm leading-6 text-muted-foreground">{step.text}</p>
            </li>
          ))}
        </ol>
        <p className="max-w-3xl leading-7 text-muted-foreground">
          Le temps vient du même calcul que notre{" "}
          <Link href={TRAIL_TIME_CALCULATOR_PATH as Route} className={inlineLinkClassName}>calculateur de temps trail</Link>. Les
          règles complètes sont dans la{" "}
          <Link href={"/methodologie#barrieres-horaires" as Route} className={inlineLinkClassName}>méthodologie</Link>.
        </p>
      </ToolSection>

      {firstExample && finishExample ? (
        <ToolSection id="exemple" title="La barrière à surveiller n’est pas toujours l’arrivée">
          <p className="max-w-3xl leading-7 text-muted-foreground">
            Prends {CUTOFF_EXAMPLE.course}, un départ à {CUTOFF_EXAMPLE.start} et une allure de {CUTOFF_EXAMPLE.pace} sur le
            plat. À l’arrivée, il reste {finishExample.margin}. Au premier contrôle, il n’y a que {firstExample.margin} :
            c’est là que la course se joue.
          </p>
          <Table containerClassName="bg-card">
            <caption className="sr-only">Exemple de marges à trois barrières horaires</caption>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead scope="col" className="max-sm:px-3">Barrière</TableHead>
                <TableHead scope="col" className="text-right max-sm:px-2">Passage</TableHead>
                <TableHead scope="col" className="text-right max-sm:px-2">Limite</TableHead>
                <TableHead scope="col" className="text-right max-sm:px-3">Marge</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {CUTOFF_EXAMPLE.rows.map((row) => (
                <TableRow key={row.place} className="hover:bg-transparent">
                  <th scope="row" className="px-3 py-3 text-left font-semibold text-foreground sm:px-4">{row.place}</th>
                  <TableCell className="whitespace-nowrap text-right tabular-nums max-sm:px-2">{row.passage}</TableCell>
                  <TableCell className="whitespace-nowrap text-right tabular-nums max-sm:px-2">{row.limit}</TableCell>
                  <TableCell className="whitespace-nowrap text-right font-semibold tabular-nums max-sm:px-3">{row.margin}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </ToolSection>
      ) : null}

      <ToolSection id="barrieres-habituelles" title="Quelle barrière d’arrivée selon la distance">
        <p className="max-w-3xl leading-7 text-muted-foreground">
          Sur {USUAL_FINISH_CUTOFF.raceCount} formats de notre calendrier, la moitié des barrières d’arrivée laisse entre{" "}
          {formatNumber(USUAL_FINISH_CUTOFF.low)} et {formatNumber(USUAL_FINISH_CUTOFF.high)} minutes par{" "}
          <Link href={KM_EFFORT_CALCULATOR_PATH as Route} className={inlineLinkClassName}>km-effort</Link>. Voici ce que
          cela donne, avec l’allure sur le plat qui suffit tout juste, sans aucun arrêt.
        </p>
        <Table containerClassName="bg-card">
          <caption className="sr-only">Barrière d’arrivée habituelle et allure limite par format de course</caption>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead scope="col" className="max-sm:px-3">Course</TableHead>
              <TableHead scope="col" className="max-sm:px-2">Barrière habituelle</TableHead>
              <TableHead scope="col" className="text-right max-sm:px-3">Allure limite</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {USUAL_CUTOFF_TABLE.map((row) => (
              <TableRow key={row.distanceKm} className="hover:bg-transparent">
                <th scope="row" className="whitespace-nowrap px-3 py-3 text-left font-semibold text-foreground sm:px-4">
                  {row.distanceKm} km
                  <span className="block text-xs font-normal text-muted-foreground">{formatNumber(row.elevationGainM)} m D+</span>
                </th>
                <TableCell className="tabular-nums max-sm:px-2">{row.low} à {row.high}</TableCell>
                <TableCell className="whitespace-nowrap text-right tabular-nums max-sm:px-3">{row.slowestPace}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <p className="max-w-3xl text-sm leading-6 text-muted-foreground">
          Relevé du 27 décembre 2026. L’allure limite correspond à une barrière de {formatNumber(USUAL_FINISH_CUTOFF.median)}{" "}
          minutes par km-effort, la médiane. Certaines courses sont bien plus strictes : seul le règlement fait foi.
        </p>
      </ToolSection>

      <ToolSection id="marge-faible" title="Si ta marge est trop faible">
        <ul className="max-w-3xl list-disc space-y-2 pl-5 leading-7 text-muted-foreground">
          <li>
            <span className="font-semibold text-foreground">Vise la barrière la plus juste, pas l’arrivée.</span> Note son
            heure et sa distance sur toi avant de partir.
          </li>
          <li>
            <span className="font-semibold text-foreground">Compte tes arrêts.</span> Cinq arrêts de 10 minutes font 50
            minutes. Prépare tes flasques et ta nourriture pour repartir vite des ravitos avant la barrière.
          </li>
          <li>
            <span className="font-semibold text-foreground">Regarde l’allure limite.</span> Si elle est plus rapide que la
            tienne, choisis un format plus court ou une course aux barrières plus larges dans le{" "}
            <Link href={"/courses" as Route} className={inlineLinkClassName}>calendrier des trails</Link>.
          </li>
        </ul>
      </ToolSection>

      <ToolSection id="limites" title="Ce que le calcul ne voit pas">
        <p className="max-w-3xl leading-7 text-muted-foreground">
          Sans le profil de ta course, la montée est répartie également sur tout le parcours. Si elle est surtout au
          début, tes premiers passages seront plus tardifs que prévu. Le calcul ne connaît pas non plus les bouchons du
          départ, la nuit, la boue ou la chaleur. Garde de la marge quand ta course en cumule plusieurs.
        </p>
      </ToolSection>

      <ToolFaq items={CUTOFF_FAQ} />

      <ToolNextSteps
        title="Et maintenant ?"
        links={[
          {
            href: "/race-planner",
            label: "Planificateur de course",
            description: "Ajoute tes arrêts à chaque ravito et vois tes heures de passage section par section.",
          },
          {
            href: TRAIL_TIME_CALCULATOR_PATH,
            label: "Calculateur de temps trail",
            description: "Estime ton temps total et sa fourchette avec ton allure ou ton indice UTMB.",
          },
          {
            href: "/courses",
            label: "Calendrier des trails",
            description: "Compare ton temps estimé sur chaque course avant de t’inscrire.",
          },
          {
            href: CARB_CALCULATOR_PATH,
            label: "Calculateur de glucides",
            description: "Avec ta durée de course, trouve combien de glucides viser par heure.",
          },
        ]}
      />
    </ToolPage>
  );
}
