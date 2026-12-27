import type { Route } from "next";
import Link from "next/link";

import { ToolFaq, ToolNextSteps, ToolPage, ToolSection } from "../../components/tools/ToolPage";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../components/ui/table";
import {
  ITRA_LEVELS,
  formatItraRange,
  getClimbRatePercentiles,
  getKmEffort,
  getReferenceCourses,
  getSameDistanceContrast,
} from "../../lib/km-effort";
import { getPublicRaces } from "../../lib/public-races";
import { KM_EFFORT_CALCULATOR_PATH, TRAIL_TIME_CALCULATOR_PATH } from "../../lib/public-tools";
import { buildRaceFaqStructuredData } from "../courses/[slug]/race-faq";
import { buildToolMetadata, buildToolStructuredData } from "../outils/tool-seo";
import { SITE_URL } from "../seo";
import { KM_EFFORT_FAQ, TIME_EXAMPLE } from "./content";
import { KmEffortCalculator } from "./KmEffortCalculator";

const NAME = "Calculateur de km-effort";
const DESCRIPTION =
  "Calcule les km-effort d’un trail avec sa distance et son D+, compare-le à des courses connues et vois son barème en points ITRA. Gratuit et sans compte.";

export const revalidate = 900;

export const metadata = buildToolMetadata({
  title: "Km-effort en trail : calcul, définition et exemples",
  description: DESCRIPTION,
  path: KM_EFFORT_CALCULATOR_PATH,
});

const STRUCTURED_DATA = buildToolStructuredData({ name: NAME, description: DESCRIPTION, path: KM_EFFORT_CALCULATOR_PATH });

const COMPARISON_ID = "courses-connues";

const inlineLinkClassName = "font-semibold text-brand hover:underline";

const formatNumber = (value: number) => value.toLocaleString("fr-FR", { maximumFractionDigits: 1 });

export default async function KmEffortCalculatorPage() {
  const races = await getPublicRaces();
  const referenceCourses = getReferenceCourses(races);
  const contrast = getSameDistanceContrast(referenceCourses);
  const faqStructuredData = buildRaceFaqStructuredData(KM_EFFORT_FAQ, new URL(KM_EFFORT_CALCULATOR_PATH, SITE_URL).toString());

  return (
    <ToolPage
      title={NAME}
      intro="Un 50 km de plaine et un 50 km de montagne n’ont que la distance en commun. Les km-effort réunissent la distance et le D+ en un seul chiffre, pour comparer deux courses."
      calculator={
        <KmEffortCalculator
          climbRatePercentiles={getClimbRatePercentiles(races)}
          comparisonHref={referenceCourses.length ? `#${COMPARISON_ID}` : null}
        />
      }
      structuredData={faqStructuredData ? [...STRUCTURED_DATA, faqStructuredData] : STRUCTURED_DATA}
    >
      <ToolSection id="formule" title="La formule du km-effort">
        <p className="w-fit rounded-xl border border-border bg-card px-4 py-3 text-lg font-semibold text-foreground">
          km-effort = distance en km + D+ en mètres ÷ 100
        </p>
        <p className="max-w-3xl leading-7 text-muted-foreground">
          100 m de montée comptent donc autant que 1 km de plat. Un trail de 30 km avec 1 500 m de D+ fait 30 + 15 =
          45 km-effort. C’est une convention simple, pas une mesure du corps humain : elle est utile parce que tout le
          monde utilise la même.
        </p>
      </ToolSection>

      {referenceCourses.length ? (
        <ToolSection id={COMPARISON_ID} title="Les km-effort de courses connues">
          {contrast ? (
            <p className="max-w-3xl leading-7 text-muted-foreground">
              À environ 80 km, l’effort change du tout au tout : de {contrast.easiest.kmEffort} km-effort (
              {contrast.easiest.label}) à {contrast.hardest.kmEffort} ({contrast.hardest.label}).
            </p>
          ) : null}
          <Table containerClassName="bg-card">
            <caption className="sr-only">Distance, dénivelé positif et km-effort de courses connues</caption>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead scope="col" className="max-sm:px-3">Course</TableHead>
                <TableHead scope="col" className="text-right max-sm:hidden">Distance</TableHead>
                <TableHead scope="col" className="text-right max-sm:hidden">D+</TableHead>
                <TableHead scope="col" className="text-right max-sm:px-3">Km-effort</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {referenceCourses.map((course) => (
                <TableRow key={course.label} className="hover:bg-transparent">
                  <th scope="row" className="px-3 py-3 text-left font-normal sm:px-4">
                    <Link href={`/courses/${course.slug}` as Route} className={inlineLinkClassName}>{course.label}</Link>
                    <span className="block text-xs text-muted-foreground sm:hidden">
                      {formatNumber(course.distanceKm)} km, {course.elevationGainM.toLocaleString("fr-FR")} m D+
                    </span>
                  </th>
                  <TableCell className="whitespace-nowrap text-right tabular-nums max-sm:hidden">{formatNumber(course.distanceKm)} km</TableCell>
                  <TableCell className="whitespace-nowrap text-right tabular-nums max-sm:hidden">
                    {course.elevationGainM.toLocaleString("fr-FR")} m
                  </TableCell>
                  <TableCell className="text-right font-semibold tabular-nums text-foreground max-sm:px-3">{course.kmEffort}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <p className="max-w-3xl text-sm leading-6 text-muted-foreground">
            Chiffres de la dernière édition publiée dans notre{" "}
            <Link href={"/courses" as Route} className={inlineLinkClassName}>calendrier des trails</Link>. Ils changent
            quand l’organisateur modifie son parcours.
          </p>
        </ToolSection>
      ) : null}

      <ToolSection id="bareme-itra" title="Du km-effort aux points ITRA">
        <p className="max-w-3xl leading-7 text-muted-foreground">
          L’ITRA, l’association internationale de trail, classe les courses de 0 à 6 points selon leurs km-effort. C’est
          un bon repère pour situer un format que tu ne connais pas.
        </p>
        <Table containerClassName="bg-card">
          <caption className="sr-only">Points ITRA par nombre de km-effort, avec un exemple de parcours</caption>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead scope="col" className="max-sm:px-3">Km-effort</TableHead>
              <TableHead scope="col" className="max-sm:px-3">Points</TableHead>
              <TableHead scope="col" className="max-sm:px-3">Exemple de parcours</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {ITRA_LEVELS.map((level) => (
              <TableRow key={level.points} className="hover:bg-transparent">
                <th scope="row" className="px-3 py-3 text-left font-semibold text-foreground sm:px-4">{formatItraRange(level)}</th>
                <TableCell className="tabular-nums max-sm:px-3">{level.points}</TableCell>
                <TableCell className="text-muted-foreground max-sm:px-3">
                  {level.example.distanceKm} km, {level.example.elevationGainM.toLocaleString("fr-FR")} m D+ (
                  {getKmEffort(level.example.distanceKm, level.example.elevationGainM)} km-effort)
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <p className="max-w-3xl text-sm leading-6 text-muted-foreground">
          Barème publié par l’
          <a href="https://itra.run/About/DiscoverTrailRunning" className={inlineLinkClassName} rel="noopener" target="_blank">
            ITRA
          </a>
          . Les points officiels d’une course sont ceux de sa page sur le site de l’ITRA.
        </p>
      </ToolSection>

      <ToolSection id="temps" title="Pourquoi le km-effort ne suffit pas pour prévoir ton temps">
        <p className="max-w-3xl leading-7 text-muted-foreground">
          La formule ignore la descente et la fatigue. Prends {TIME_EXAMPLE.course} : {TIME_EXAMPLE.kmEffort} km-effort
          à {TIME_EXAMPLE.pace} donnent {TIME_EXAMPLE.formulaTime}. Notre{" "}
          <Link href={TRAIL_TIME_CALCULATOR_PATH as Route} className={inlineLinkClassName}>calculateur de temps trail</Link>{" "}
          ajoute la descente (300 m de D− pour 1 km) et le ralentissement après 7 heures d’effort : il arrive à{" "}
          {TIME_EXAMPLE.engineTime}.
        </p>
        <p className="max-w-3xl leading-7 text-muted-foreground">
          La formule ne voit pas non plus le terrain. À km-effort égaux, un sentier de rochers, de la boue ou de la neige
          demandent bien plus de temps qu’une piste.
        </p>
      </ToolSection>

      <ToolFaq items={KM_EFFORT_FAQ} />

      <ToolNextSteps
        title="Et maintenant ?"
        links={[
          {
            href: TRAIL_TIME_CALCULATOR_PATH,
            label: "Calculateur de temps trail",
            description: "Avec ton allure ou ton indice UTMB, transforme cette course en temps.",
          },
          {
            href: "/courses",
            label: "Calendrier des trails",
            description: "Trouve une course à ta mesure, avec sa distance, son D+ et son temps estimé.",
          },
          {
            href: "/blog/estimer-temps-trail-dplus",
            label: "Estimer son temps en trail avec le D+",
            description: "Le guide pour passer des km-effort à un temps réaliste.",
          },
          {
            href: "/methodologie#temps-trail",
            label: "Notre méthode de calcul",
            description: "Les règles exactes utilisées par nos outils, et leurs limites.",
          },
        ]}
      />
    </ToolPage>
  );
}
