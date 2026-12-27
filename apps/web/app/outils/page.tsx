import type { Route } from "next";
import Link from "next/link";

import { ToolNextSteps, ToolPage, ToolSection } from "../../components/tools/ToolPage";
import { PUBLIC_TOOLS, TOOLS_HUB_PATH } from "../../lib/public-tools";
import { SITE_URL } from "../seo";
import { buildToolBreadcrumb, buildToolMetadata } from "./tool-seo";

export const metadata = buildToolMetadata({
  title: "Outils trail gratuits : temps, km-effort, glucides",
  description:
    "Trois calculateurs gratuits pour préparer ton trail : km-effort, temps de course avec le D+ et glucides par heure. Sans compte, reliés à notre calendrier de courses.",
  path: TOOLS_HUB_PATH,
});

const STRUCTURED_DATA = [
  buildToolBreadcrumb(),
  {
    "@context": "https://schema.org",
    "@type": "ItemList",
    itemListElement: PUBLIC_TOOLS.map((tool, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: tool.name,
      url: new URL(tool.path, SITE_URL).toString(),
    })),
  },
];

export default function ToolsPage() {
  return (
    <ToolPage
      isHub
      title="Outils trail"
      intro="Quatre questions reviennent avant chaque course : est-elle dure, combien de temps vais-je mettre, est-ce que je passe les barrières, que dois-je manger ? Chaque calculateur répond à l’une d’elles, sans créer de compte."
      calculator={
        <ol className="grid gap-4 md:grid-cols-2">
          {PUBLIC_TOOLS.map((tool, index) => (
            <li key={tool.path}>
              <Link
                href={tool.path as Route}
                className="flex h-full flex-col gap-3 rounded-2xl border border-border bg-card p-5 transition hover:border-brand-border hover:bg-brand-surface focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <span
                  aria-hidden="true"
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-brand text-sm font-bold text-brand-foreground"
                >
                  {index + 1}
                </span>
                <h2 className="text-xl font-semibold text-foreground">{tool.question}</h2>
                <span className="flex-1 leading-6 text-muted-foreground">{tool.description}</span>
                <span className="font-semibold text-brand">{tool.name}</span>
              </Link>
            </li>
          ))}
        </ol>
      }
      structuredData={STRUCTURED_DATA}
    >
      <ToolSection id="plan" title="Puis réunis tout dans un plan de course">
        <p className="max-w-3xl leading-7 text-muted-foreground">
          Les calculateurs donnent des repères pour toute la course. Le planificateur va plus loin : il découpe ton
          parcours ravito par ravito, avec ton heure de passage, ton eau et tes glucides sur chaque section.
        </p>
        <Link
          href="/race-planner"
          className="inline-flex min-h-12 items-center rounded-md bg-brand px-5 text-sm font-semibold text-brand-foreground transition hover:bg-brand-light"
        >
          Ouvrir le planificateur
        </Link>
      </ToolSection>

      <ToolNextSteps
        title="Pour aller plus loin"
        links={[
          {
            href: "/courses",
            label: "Calendrier des trails",
            description: "Pars d’une vraie course : distance, D+, temps estimé et ravitos quand ils sont publiés.",
          },
          {
            href: "/methodologie",
            label: "Notre méthode de calcul",
            description: "Les règles, les sources et les limites de chaque calculateur.",
          },
          {
            href: "/blog/estimer-temps-trail-dplus",
            label: "Estimer son temps en trail avec le D+",
            description: "Le guide pour ajuster ton estimation à ton profil et au terrain.",
          },
          {
            href: "/blog/60g-glucide-par-heure",
            label: "Le mythe des 60 g de glucides par heure",
            description: "Quand cette règle fonctionne, et comment trouver ta propre cible.",
          },
        ]}
      />
    </ToolPage>
  );
}
