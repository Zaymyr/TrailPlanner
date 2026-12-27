import type { PostMeta } from "../../lib/blog/posts";
import { isDemoRaceEventId } from "../../lib/demo-race";
import type { PublicRace } from "../../lib/public-races";
import {
  getIndexableDistanceLandingPages,
  getIndexableMonthPages,
  getIndexableRegionPages,
} from "../../lib/race-landing-pages";

const link = (siteUrl: string, path: string, label: string, note?: string) =>
  `- [${label}](${new URL(path, siteUrl).toString()})${note ? `: ${note}` : ""}`;

/**
 * `/llms.txt` (llmstxt.org): a plain Markdown map of the site for AI assistants.
 * It lists the evergreen pages and the indexable landing pages only (the same
 * five-format threshold as the sitemap), never a thin or demo course page.
 */
export function buildLlmsTxt({
  siteUrl,
  races,
  posts,
  todayIso,
}: {
  siteUrl: string;
  races: PublicRace[];
  posts: Pick<PostMeta, "title" | "description" | "canonicalPath" | "locale">[];
  todayIso: string;
}) {
  const publicRaces = races.filter((race) => !isDemoRaceEventId(race.eventId));
  const distancePages = getIndexableDistanceLandingPages(publicRaces, todayIso);
  const regionPages = getIndexableRegionPages(publicRaces, todayIso);
  const monthPages = getIndexableMonthPages(publicRaces, todayIso);
  const frenchPosts = posts.filter((post) => post.locale === "fr");

  const lines = [
    "# Pace Yourself",
    "",
    "> Pace Yourself (pace-yourself.com) est un outil français de préparation de course trail et ultra-trail : calendrier des courses avec fiche par format (distance, dénivelé, parcours GPX, ravitaillements, barrières horaires, temps estimé), plan de course section par section (allure, nutrition, hydratation) et livret coureur officiel publié par les organisateurs. Web, Android et iOS.",
    "",
    "Le site est en français. Chaque fiche course (`/courses/<slug>`) commence par un résumé chiffré, puis répond en texte aux questions fréquentes : distance et dénivelé, barrière horaire et heure limite d’arrivée, temps pour finir selon le niveau, ravitaillements, date et lieu de départ. Les temps sont des estimations Pace Yourself (modèle distance + dénivelé + fatigue, hors pauses) ; les barrières horaires et le parcours viennent de l’organisateur. En cas de doute, la source officielle est le site de l’organisateur, lié depuis chaque fiche.",
    "",
    "## Outils",
    "",
    link(siteUrl, "/race-planner", "Planificateur de course", "plan section par section (allure, temps de passage aux ravitos, glucides, eau, sodium) à partir d’un GPX ou d’une course du catalogue"),
    link(siteUrl, "/outils", "Outils trail", "les calculateurs gratuits, dans l’ordre où un coureur les utilise"),
    link(siteUrl, "/calculateur-km-effort", "Calculateur de km-effort", "distance et D+ réunis en un seul chiffre (distance + D+ ÷ 100), avec les km-effort de courses connues et le barème en points ITRA"),
    link(siteUrl, "/calculateur-temps-trail", "Calculateur de temps trail", "temps de course estimé à partir de la distance, du D+ et de l’allure sur le plat ou de l’indice UTMB, avec un tableau du 10 au 170 km"),
    link(siteUrl, "/calculateur-barrieres-horaires", "Calculateur de barrières horaires", "marge du coureur à chaque barrière horaire d’un trail, à partir de l’heure de départ, des heures limites et de l’allure, avec les barrières habituelles du 20 au 170 km"),
    link(siteUrl, "/calculateur-glucides-trail", "Calculateur de glucides trail", "combien de grammes de glucides par heure viser en trail selon la durée et la tolérance digestive, avec un tableau de 30 min à 24 h et les études citées"),
    link(siteUrl, "/methodologie", "Méthodologie", "comment sont construits les calculateurs, les fiches course et les contenus nutrition"),
    "",
    "## Calendrier des courses",
    "",
    link(siteUrl, "/courses", "Toutes les courses de trail", "calendrier filtrable par date, distance et région"),
    ...distancePages.map(({ page, races: matching }) =>
      link(siteUrl, `/courses/distances/${page.slug}`, page.label, `${matching.length} formats à venir`)),
    "",
    "### Par région",
    "",
    ...regionPages.map(({ region, races: matching }) =>
      link(siteUrl, `/courses/regions/${region.slug}`, `Trails ${region.inLabel}`, `${matching.length} formats à venir`)),
    "",
    "### Par mois",
    "",
    ...monthPages.map(({ month, races: matching }) =>
      link(siteUrl, `/courses/mois/${month.slug}`, `Trails en ${month.label}`, `${matching.length} formats`)),
    "",
    "## Livret coureur et organisateurs",
    "",
    link(siteUrl, "/livret-coureur", "Livret coureur", "les informations officielles d’une course (parcours, ravitos, matériel, dossards) dans l’application"),
    link(siteUrl, "/livret-supporter", "Livret supporter", "suivre un coureur et savoir où l’encourager"),
    link(siteUrl, "/organisateurs", "Organisateurs", "publier le livret coureur de son événement"),
    link(siteUrl, "/premium", "Premium", "tarifs coureurs"),
    "",
    ...(frenchPosts.length
      ? [
        "## Guides",
        "",
        ...frenchPosts.map((post) => link(siteUrl, post.canonicalPath, post.title, post.description)),
        "",
      ]
      : []),
    "## Optional",
    "",
    link(siteUrl, "/a-propos", "À propos"),
    link(siteUrl, "/sitemap.xml", "Plan du site", "toutes les fiches courses indexables"),
    "",
  ];

  return lines.join("\n");
}
