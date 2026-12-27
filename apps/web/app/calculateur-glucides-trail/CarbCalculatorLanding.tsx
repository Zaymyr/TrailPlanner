import type { Route } from "next";
import Link from "next/link";

import { ToolFaq, ToolNextSteps, ToolPage, ToolSection } from "../../components/tools/ToolPage";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../components/ui/table";
import { CARB_CALCULATOR_EMBED_GUIDE_PATH } from "../../lib/carb-calculator-embed";
import { CARB_EQUIVALENT_SOURCES } from "../../lib/carb-calculator-plan";
import { TRAIL_TIME_CALCULATOR_PATH } from "../../lib/public-tools";
import { CarbCalculator } from "./CarbCalculator";
import { CARB_FAQ, CARB_SOURCES, CARB_TABLE, FUEL_EXAMPLE } from "./content";

type CarbCalculatorLandingProps = {
  title: string;
  intro: string;
  structuredData?: object[];
};

const inlineLinkClassName = "font-semibold text-brand hover:underline";
const textClassName = "max-w-3xl leading-7 text-muted-foreground";

const formatGrams = (grams: number) => `${grams.toLocaleString("fr-FR")} g`;

function SourceLink({ source }: { source: { label: string; href: string } }) {
  return (
    <a href={source.href} className={inlineLinkClassName} rel="noopener" target="_blank">
      {source.label}
    </a>
  );
}

/** Shared body of the calculator page and of shared-result links. */
export function CarbCalculatorLanding({ title, intro, structuredData }: CarbCalculatorLandingProps) {
  return (
    <ToolPage title={title} intro={intro} calculator={<CarbCalculator />} structuredData={structuredData}>
      <ToolSection id="tableau" title="Combien de glucides selon la durée de ta course">
        <p className={textClassName}>
          Plus la course est longue, plus il faut manger, jusqu’à un plafond qui dépend de ta digestion. Voici ce que
          donne le calculateur, en grammes par heure, pour trois coureurs. La dernière colonne est le total de la course
          pour une digestion moyenne.
        </p>
        <Table containerClassName="bg-card">
          <caption className="sr-only">
            Grammes de glucides par heure selon la durée de course et la tolérance digestive, et total pour une digestion
            moyenne
          </caption>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead scope="col" className="max-sm:px-2">Durée</TableHead>
              <TableHead scope="col" className="text-right max-sm:px-1.5 max-sm:text-xs">Estomac sensible</TableHead>
              <TableHead scope="col" className="text-right max-sm:px-1.5 max-sm:text-xs">Digestion moyenne</TableHead>
              <TableHead scope="col" className="text-right max-sm:px-1.5 max-sm:text-xs">Digestion entraînée</TableHead>
              <TableHead scope="col" className="text-right max-sm:px-2 max-sm:text-xs">Total moyen</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {CARB_TABLE.map((row) => (
              <TableRow key={row.label} className="hover:bg-transparent">
                <th scope="row" className="whitespace-nowrap px-2 py-3 text-left font-semibold text-foreground sm:px-4">{row.label}</th>
                <TableCell className="text-right tabular-nums max-sm:px-1.5">{row.sensitive}</TableCell>
                <TableCell className="text-right font-semibold tabular-nums text-foreground max-sm:px-1.5">{row.average}</TableCell>
                <TableCell className="text-right tabular-nums max-sm:px-1.5">{row.trained}</TableCell>
                <TableCell className="whitespace-nowrap text-right tabular-nums max-sm:px-2">{formatGrams(row.averageTotal)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <p className={textClassName}>
          Au-dessus de 60 g par heure, choisis des produits qui mélangent glucose et fructose : le glucose seul n’est
          plus absorbé assez vite (<SourceLink source={CARB_SOURCES.guidelines} />). Sur un ultra, commence près
          de la première colonne : la <SourceLink source={CARB_SOURCES.ultra} /> donne 30 à 50 g par heure.
        </p>
      </ToolSection>

      <ToolSection id="exemple" title={`Exemple : ${FUEL_EXAMPLE.durationHours} heures de course en gels et boissons`}>
        <p className={textClassName}>
          À {FUEL_EXAMPLE.carbsPerHour} g par heure, il te faut {formatGrams(FUEL_EXAMPLE.totalCarbs)} de glucides. Bois
          une flasque par heure et prends un gel par heure, plus un gel de réserve pour la fin.
        </p>
        <dl className="grid gap-3 sm:grid-cols-3">
          {[
            {
              label: `${FUEL_EXAMPLE.flasks.count} flasques de 500 ml`,
              value: formatGrams(FUEL_EXAMPLE.flasks.carbs),
              detail: `Boisson à ${FUEL_EXAMPLE.flasks.unitCarbs} g de glucides par flasque`,
            },
            {
              label: `${FUEL_EXAMPLE.gels.count} gels`,
              value: formatGrams(FUEL_EXAMPLE.gels.carbs),
              detail: `${FUEL_EXAMPLE.gels.unitCarbs} g de glucides par gel`,
            },
            {
              label: "Au total",
              value: formatGrams(FUEL_EXAMPLE.plannedCarbs),
              detail: `Pour un objectif de ${formatGrams(FUEL_EXAMPLE.totalCarbs)}`,
            },
          ].map((item) => (
            <div key={item.label} className="rounded-xl border border-border bg-card p-4">
              <dt className="text-sm font-semibold text-foreground">{item.label}</dt>
              <dd className="text-2xl font-bold tabular-nums text-foreground">{item.value}</dd>
              <dd className="text-sm text-muted-foreground">{item.detail}</dd>
            </div>
          ))}
        </dl>
        <p className={textClassName}>
          Tu n’as pas à porter {FUEL_EXAMPLE.flasks.count / 2} litres : prends la poudre en doses et recharge aux ravitos.
          Avec un estomac sensible, garde la flasque seule, soit {FUEL_EXAMPLE.flasks.unitCarbs} g par heure. Lis aussi
          tes étiquettes : d’une marque à l’autre, un gel contient de 15 à 40 g de glucides.
        </p>
      </ToolSection>

      <ToolSection id="entrainement" title="Entraîne ta digestion avant la course">
        <ol className="grid gap-3 md:grid-cols-3">
          {[
            {
              title: "1. Commence tôt",
              text: "Quatre à six semaines avant ta course, teste tes apports sur une ou deux sorties longues par semaine.",
            },
            {
              title: "2. Monte par paliers",
              text: "Pars de ce que tu digères déjà. Quand deux sorties se passent bien, ajoute environ 10 g par heure.",
            },
            {
              title: "3. Répète ta course",
              text: "Mêmes produits, même allure, et une petite prise toutes les 20 minutes plutôt qu’une grosse par heure.",
            },
          ].map((step) => (
            <li key={step.title} className="space-y-1 rounded-xl border border-border bg-card p-4">
              <h3 className="font-semibold text-foreground">{step.title}</h3>
              <p className="text-sm leading-6 text-muted-foreground">{step.text}</p>
            </li>
          ))}
        </ol>
        <p className={textClassName}>
          Ces paliers sont notre conseil, mais l’effet est mesuré : dans <SourceLink source={CARB_SOURCES.gutTraining} />,
          des coureurs qui ont pris 90 g par heure pendant deux semaines, une heure par jour, ont eu moins de nausées et
          de maux de ventre. Si les nausées reviennent à chaque sortie, lis notre guide sur les{" "}
          <Link href="/blog/problemes-digestifs-ultra" className={inlineLinkClassName}>problèmes digestifs en ultra</Link>.
        </p>
      </ToolSection>

      <ToolSection id="limites" title="Ce que ce calcul ne sait pas">
        <p className={textClassName}>
          Le résultat est un point de départ à tester à l’entraînement, pas une prescription médicale. Il ne connaît ni la
          chaleur, ni ton intensité, ni tes produits. Les équivalents affichés sont des repères en grammes de glucides :{" "}
          {CARB_EQUIVALENT_SOURCES.map((source) => `${source.carbsGrams} g par ${source.unitLabel}`).join(", ")}. En cas de
          diabète ou de troubles digestifs persistants, demande l’avis d’un professionnel de santé.
        </p>
      </ToolSection>

      <ToolFaq items={CARB_FAQ} />

      <ToolNextSteps
        title="Et maintenant ?"
        links={[
          {
            href: "/race-planner",
            label: "Répartir mes glucides par ravito",
            description: "Le planificateur place tes gels, ton eau et ton sodium sur chaque section de ta course.",
          },
          {
            href: TRAIL_TIME_CALCULATOR_PATH,
            label: "Calculateur de temps trail",
            description: "La durée change tout le calcul : estime la tienne avec la distance et le D+.",
          },
          {
            href: "/blog/60g-glucide-par-heure",
            label: "Le mythe des 60 g de glucides par heure",
            description: "D’où vient ce chiffre, quand il fonctionne et quand il faut s’en écarter.",
          },
          {
            href: "/blog/sodium-par-heure",
            label: "Combien de sodium par heure ?",
            description: "L’autre chiffre à régler avant une course longue ou chaude.",
          },
        ]}
      />

      <aside className="space-y-3 rounded-2xl border border-brand-border bg-brand-surface/50 p-6">
        <h2 className="text-xl font-semibold text-foreground">Tu as un site de club, de course ou un blog ?</h2>
        <p className={textClassName}>
          Ajoute gratuitement ce calculateur à tes pages en copiant deux lignes de code. Tes coureurs l’utilisent sans
          quitter ton site.
        </p>
        <Link
          href={CARB_CALCULATOR_EMBED_GUIDE_PATH as Route}
          className="inline-flex min-h-11 items-center rounded-md bg-brand px-4 text-sm font-semibold text-brand-foreground transition hover:bg-brand-light"
        >
          Intégrer le calculateur
        </Link>
      </aside>
    </ToolPage>
  );
}
