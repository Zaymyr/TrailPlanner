import "server-only";

import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z as z4 } from "zod/v4";

import { REEL_CAPTION_MAX_CHARS, REEL_CAPTION_MAX_EMOJIS, REEL_CAPTION_MIN_EMOJIS, REEL_COVER_TEXT_MAX_WORDS, REEL_MAX_HASHTAGS, REEL_MIN_HASHTAGS } from "../reel-content";
import type { LundiRaceFacts } from "./lundi-facts";
import { checkLundiText, isFigureFree, LUNDI_HOOK_OPENING, LUNDI_VOICE_MAX_WORDS, type LundiTextCheck } from "./lundi-content";
import { LUNDI_CHAPTER_IDS, type LundiChapter } from "./lundi-snapshot";

/**
 * AI text of « La course du lundi »: a web research for one qualitative terrain line, then the
 * voice lines and the Instagram caption. Same model, fallback and structured output as the reel
 * writer (`lib/reel-writer.ts`). Figures never come from the web: the research is asked for words
 * only, and anything with a digit in it is dropped before it reaches the screen.
 */

const MODEL = "claude-opus-5-5";
const MAX_TOKENS = 16_000;
const BETAS = ["server-side-fallback-2026-07-01"] as const;
const MAX_SEARCHES = 4;
/** A server-tool turn can pause; it is resumed this many times before giving up. */
const MAX_RESUMES = 3;

export const LUNDI_WRITER_NOT_CONFIGURED = "La rédaction par IA n’est pas configurée : ajoutez ANTHROPIC_API_KEY côté serveur.";

export type LundiResult<T> = { ok: true; value: T } | { ok: false; status: number; message: string };

const fail = (status: number, message: string): LundiResult<never> => ({ ok: false, status, message });

const describeError = (error: unknown, label: string, fallback: string): LundiResult<never> => {
  if (error instanceof Anthropic.RateLimitError) return fail(429, "Trop de demandes, réessayez dans un instant.");
  if (error instanceof Anthropic.AuthenticationError) return fail(502, "La clé Anthropic est refusée.");
  if (error instanceof Anthropic.APIError) {
    console.error(`${label} error`, error.status, error.message);
    return fail(502, "Le service de rédaction est indisponible.");
  }
  console.error(`${label} error`, error instanceof Error ? error.message : error);
  return fail(500, fallback);
};

// -- Research --------------------------------------------------------------------------------

export type LundiSource = { url: string; title: string };

export type LundiResearch = {
  /** Two or three words for the screen (« Chemins et forêts. »), null when nothing reliable was found. */
  hero: string | null;
  /** Up to three very short details for the small plates (a place, the kind of paths, how technical). */
  details: string[];
  /** Short qualitative sentences the voice may use. */
  facts: string[];
  /** Pages the search returned, official site first when it was among them. */
  sources: LundiSource[];
};

const RESEARCH_SYSTEM = `Tu prépares une courte vidéo de présentation d'une course à pied pour Pace Yourself. Tu cherches sur le web ce qui caractérise le TERRAIN et le DÉCOR de cette course, pour quelqu'un qui ne la connaît pas.

Méthode :
- Cherche d'abord le site officiel de la course (son adresse t'est donnée quand elle est connue), puis au plus deux autres sources sérieuses (fédération, ITRA, presse spécialisée).
- Ne retiens que ce qui est QUALITATIF et stable d'une édition à l'autre : type de chemins (sentiers, pistes, routes, bitume), décor (forêt, crêtes, bord de mer, ville, vignes…), caractère technique ou non (roulant, cassant, pierreux, boueux, exposé…), un lieu marquant du parcours (départ, arrivée, sommet, monument).
- N'écris AUCUN chiffre : ni distance, ni dénivelé, ni pourcentage, ni altitude, ni horaire, ni année, ni classement. Ces données viennent d'ailleurs.
- Si deux sources se contredisent sur un point, laisse ce point de côté.
- Si tu ne trouves rien de fiable sur cette course précise, dis-le simplement : ne déduis rien du nom ou de la région.

Réponds en français par quelques phrases courtes, chacune suivie de l'adresse de la page qui la soutient.`;

const researchOutputSchema = z4.object({
  hero: z4.string().nullable(),
  details: z4.array(z4.string()),
  facts: z4.array(z4.string()),
});

const DISTILL_SYSTEM = `À partir de notes de recherche sur le terrain d'une course à pied, tu prépares trois éléments pour l'écran d'une vidéo verticale. Tu n'ajoutes rien qui ne soit pas dans les notes.
- hero : 2 ou 3 mots qui disent le terrain ou le décor, avec une majuscule et un point final (« Chemins et forêts. », « Crêtes et pierriers. »), 30 caractères au plus. null si les notes ne disent rien de fiable.
- details : 0 à 3 détails très courts pour de petits panneaux, sans verbe, 24 caractères au plus chacun, tous différents : un lieu marquant, le type de chemins, le caractère technique ou non (« ARRIVÉE : TOUR EIFFEL », « SENTIERS FORESTIERS », « PEU TECHNIQUE »). Seulement ce que disent les notes ; une liste vide si rien ne s'impose.
- facts : 1 à 4 phrases courtes et qualitatives que la voix pourra reprendre.
Aucun chiffre, dans aucun champ.`;

const isHttpUrl = (value: unknown): value is string => typeof value === "string" && /^https?:\/\//.test(value);

/** Pages returned by the web search blocks of a response, in order, without duplicates. */
const collectSources = (content: Anthropic.Beta.BetaContentBlock[], officialUrl: string | null): LundiSource[] => {
  const sources = new Map<string, LundiSource>();
  for (const block of content) {
    if (block.type !== "web_search_tool_result" || !Array.isArray(block.content)) continue;
    for (const result of block.content) {
      if (result.type !== "web_search_result" || !isHttpUrl(result.url) || sources.has(result.url)) continue;
      sources.set(result.url, { url: result.url, title: (result.title ?? result.url).slice(0, 160) });
    }
  }
  let officialHost: string | null = null;
  try {
    officialHost = officialUrl ? new URL(officialUrl).hostname.replace(/^www\./, "") : null;
  } catch {
    officialHost = null;
  }
  const isOfficial = (source: LundiSource) => Boolean(officialHost && source.url.includes(officialHost));
  return Array.from(sources.values()).sort((left, right) => Number(isOfficial(right)) - Number(isOfficial(left))).slice(0, 8);
};

const textOf = (content: Anthropic.Beta.BetaContentBlock[]) =>
  content.flatMap((block) => (block.type === "text" ? [block.text] : [])).join("\n").trim();

/**
 * Web research of the terrain of one race: a searched answer with its pages, distilled into the
 * words the screen shows. Every field is optional for the reel: a failure leaves the chapter out.
 */
export const researchLundiTerrain = async (race: LundiRaceFacts): Promise<LundiResult<LundiResearch>> => {
  const client = new Anthropic();
  const question = [
    `Course : ${race.eventName}${race.raceName && race.raceName !== race.eventName ? ` (format « ${race.raceName} »)` : ""}.`,
    race.place ? `Lieu : ${race.place}.` : "",
    race.officialUrl ? `Site officiel connu : ${race.officialUrl}` : "Site officiel inconnu : cherche-le.",
    "Que peut-on dire du terrain et du décor de cette course ?",
  ].filter(Boolean).join("\n");

  try {
    const messages: Anthropic.Beta.BetaMessageParam[] = [{ role: "user", content: question }];
    const gathered: Anthropic.Beta.BetaContentBlock[] = [];
    let notes = "";
    for (let attempt = 0; attempt <= MAX_RESUMES; attempt += 1) {
      const response = await client.beta.messages.create({
        model: MODEL,
        max_tokens: MAX_TOKENS,
        betas: [...BETAS],
        fallbacks: "default",
        output_config: { effort: "low" },
        system: RESEARCH_SYSTEM,
        tools: [{ type: "web_search_20260209", name: "web_search", max_uses: MAX_SEARCHES }],
        messages,
      });
      if (response.stop_reason === "refusal") return fail(502, "La recherche a été refusée par le modèle.");
      gathered.push(...response.content);
      // A paused server-tool turn is sent back as is: the server resumes it.
      if (response.stop_reason === "pause_turn") {
        messages.push({ role: "assistant", content: response.content });
        continue;
      }
      notes = textOf(response.content);
      break;
    }
    const sources = collectSources(gathered, race.officialUrl);
    if (!notes) return { ok: true, value: { hero: null, details: [], facts: [], sources } };

    const distilled = await client.beta.messages.parse({
      model: MODEL,
      max_tokens: MAX_TOKENS,
      betas: [...BETAS],
      fallbacks: "default",
      output_config: { effort: "low", format: betaZodOutputFormat(researchOutputSchema) },
      system: DISTILL_SYSTEM,
      messages: [{ role: "user", content: `Notes de recherche sur « ${race.eventName} » :\n${notes}` }],
    });
    if (distilled.stop_reason === "refusal" || !distilled.parsed_output) return { ok: true, value: { hero: null, details: [], facts: [], sources } };
    const output = distilled.parsed_output;
    const clean = (value: string | null, max: number) => {
      const text = value?.trim().replace(/\s+/g, " ") ?? "";
      return text && text.length <= max && isFigureFree(text) ? text : null;
    };
    return {
      ok: true,
      value: {
        hero: clean(output.hero, 32),
        details: Array.from(new Set(output.details.flatMap((detail) => {
          const text = clean(detail, 26);
          return text ? [text.toLocaleUpperCase("fr-FR")] : [];
        }))).slice(0, 3),
        facts: output.facts.map((fact) => fact.trim()).filter((fact) => fact && isFigureFree(fact)).slice(0, 4),
        sources,
      },
    };
  } catch (error) {
    return describeError(error, "Lundi reel research", "La recherche n’a pas pu aboutir.");
  }
};

// -- Voice lines and caption -----------------------------------------------------------------

const CHAPTER_BRIEFS: Record<LundiChapter["id"], string> = {
  hook: `l'accroche : elle COMMENCE par « ${LUNDI_HOOK_OPENING} », puis donne le numéro du dossard et le nom de la course, rien d'autre`,
  where: "où et quand : le jour et le lieu ; la distance et l'heure de départ sont déjà à l'écran, n'en cite qu'une au plus",
  weather: "la météo au départ : la température (écris « degrés » en toutes lettres) et le verdict",
  elevation: "le dénivelé : le D+, et ce que la jauge en dit en un mot (roulant, vallonné, raide, très raide)",
  terrain: "le terrain et la difficulté, le chapitre le plus long : dis d'abord à quel point la course est dure (le niveau de difficulté à l'écran, ses kilomètres-effort si tu veux), puis ce qu'on a sous les pieds et autour, avec deux ou trois éléments pris dans les détails et les faits de terrain",
  time: "le temps à prévoir : la fourchette du plus rapide au plus lent et le temps du coureur régulier, puis invite à calculer son temps à soi dans l'appli Pace Yourself",
  finish: "la fin : le plan de course de cette course est prêt dans l'appli Pace Yourself (ne dis pas « lien en bio »)",
};

const writerSystem = (chapters: LundiChapter[]) => `Tu écris la voix off et la description Instagram d'un reel de Pace Yourself, l'appli qui aide les coureurs à préparer leur plan de course. La série s'appelle « La course du lundi » : chaque lundi, une course présentée en quelques chapitres très courts.

VOIX OFF : une ligne par chapitre, dans l'ordre. L'écran montre déjà le chiffre ou le mot clé de chaque chapitre : la voix l'accompagne, elle ne lit pas une fiche. Les chapitres durent 3 à 4 secondes, sauf le terrain, plus long : UNE phrase courte par ligne (deux ou trois pour le terrain), et jamais au-delà du nombre de mots indiqué. Ton vivant et complice, tutoiement, vocabulaire de coureur, jamais vulgaire, aucune promesse de performance.
${chapters.map((chapter) => `- ${chapter.id} (${LUNDI_VOICE_MAX_WORDS[chapter.id]} mots au plus) : ${CHAPTER_BRIEFS[chapter.id]} ;`).join("\n")}
Écris les nombres en chiffres avec leur unité, comme à l'écran (« 82 km », « 1 200 m », « 10 h », « 10h30 »).

DESCRIPTION (caption) : lue sous le reel, ce n'est PAS la voix off, ne reprends aucune de ses phrases. Lignes courtes : une accroche avec un emoji ; 2 à 4 phrases sur ce qui rend cette course particulière ; une question qui donne envie de répondre en commentaire ; l'appel à l'action (ton plan de course pour cette course est prêt dans l'appli Pace Yourself, lien en bio). ${REEL_CAPTION_MIN_EMOJIS + 1} à ${REEL_CAPTION_MAX_EMOJIS - 2} emojis, jamais en rafale ; au plus ${REEL_CAPTION_MAX_CHARS} caractères ; pas de hashtag dans le texte.
HASHTAGS : ${REEL_MIN_HASHTAGS} à ${REEL_MAX_HASHTAGS}, minuscules, sans accents, espaces ni #, dont paceyourself et le nom de la course.
COVER_TEXT : ${REEL_COVER_TEXT_MAX_WORDS} mots au plus.

RÈGLE ABSOLUE sur les chiffres, dans TOUS les champs : n'écris que des nombres présents dans les données reçues, tels quels (même arrondi, même unité). Aucun chiffre calculé, estimé ou déduit. Les faits de terrain viennent d'une recherche web : reprends-les sans rien y ajouter, sans chiffre et sans proportion que les faits ne donnent pas (« surtout », « la plupart », « une grosse part »).`;

const writerOutputSchema = z4.object({
  lines: z4.array(z4.object({ id: z4.enum(LUNDI_CHAPTER_IDS), text: z4.string() })),
  caption: z4.string(),
  hashtags: z4.array(z4.string()),
  cover_text: z4.string(),
});

const screenOf = (chapter: LundiChapter): Record<string, unknown> => {
  switch (chapter.id) {
    case "hook": return { dossardNumero: chapter.weekNumber, nomSurLeDossard: chapter.name };
    case "where": return { nom: chapter.name, distance: `${chapter.distance} km`, panneau: chapter.plate };
    case "weather": return { temperature: chapter.temperature, legende: chapter.caption, verdict: chapter.verdict };
    case "elevation": return { denivelePositif: `${chapter.gain} m`, jauge: chapter.support };
    case "terrain": return { mots: chapter.hero, difficulte: chapter.difficulty?.label ?? null, details: chapter.details };
    case "time": return { tempsCoureurRegulier: chapter.hero, plusRapide: chapter.fast, plusLent: chapter.slow, invitation: chapter.support };
    case "finish": return {};
  }
};

export type LundiWriteRequest = {
  race: LundiRaceFacts;
  chapters: LundiChapter[];
  terrainFacts: string[];
  allowed: Array<string | number>;
  notes?: string | null;
};

/** Voice lines, caption, hashtags and cover text in one call, checked, revised once when a rule breaks. */
export const writeLundiText = async ({ race, chapters, terrainFacts, allowed, notes }: LundiWriteRequest): Promise<LundiResult<LundiTextCheck>> => {
  const client = new Anthropic();
  const system = writerSystem(chapters);
  const input = {
    course: { nom: race.shortName, format: race.raceName, evenement: race.eventName, date: race.raceDate, heureDeDepart: race.startTime, lieu: race.place },
    chapitres: chapters.map((chapter) => ({ id: chapter.id, aLEcran: screenOf(chapter) })),
    ...(terrainFacts.length ? { faitsDeTerrain: terrainFacts } : {}),
    ...(notes?.trim() ? { consignes: notes.trim() } : {}),
  };
  const ask = (messages: Anthropic.Beta.BetaMessageParam[], effort: "low" | "medium") => client.beta.messages.parse({
    model: MODEL,
    max_tokens: MAX_TOKENS,
    betas: [...BETAS],
    fallbacks: "default",
    output_config: { effort, format: betaZodOutputFormat(writerOutputSchema) },
    system,
    messages,
  });
  const check = (output: z4.infer<typeof writerOutputSchema>) =>
    checkLundiText({ lines: output.lines, caption: output.caption, hashtags: output.hashtags, coverText: output.cover_text }, chapters, allowed);

  try {
    const first: Anthropic.Beta.BetaMessageParam[] = [{ role: "user", content: `Voici la course et ses chapitres, au format JSON :\n${JSON.stringify(input, null, 2)}` }];
    const response = await ask(first, "medium");
    if (response.stop_reason === "refusal") return fail(502, "La rédaction a été refusée par le modèle.");
    if (!response.parsed_output) return fail(502, "Le texte reçu est incomplet, réessayez.");
    let result = check(response.parsed_output);
    if (result.problems.length) {
      const revision = await ask([
        ...first,
        { role: "assistant", content: JSON.stringify(response.parsed_output) },
        { role: "user", content: `Corrige uniquement ces points, en gardant le ton et les faits : ${result.problems.join(" ")} Rappel : seuls les chiffres des données reçues sont permis. Renvoie l'objet complet, le reste inchangé.` },
      ], "low").catch((error: unknown) => {
        console.error("Lundi reel revision failed", error instanceof Error ? error.message : error);
        return null;
      });
      if (revision && revision.stop_reason !== "refusal" && revision.parsed_output) {
        const revised = check(revision.parsed_output);
        if (revised.problems.length <= result.problems.length) result = revised;
      }
    }
    return { ok: true, value: result };
  } catch (error) {
    return describeError(error, "Lundi reel text", "Le texte n’a pas pu être rédigé.");
  }
};
