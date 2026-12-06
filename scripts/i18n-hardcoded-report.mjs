#!/usr/bin/env node
// Report-only: counts user-facing French text written directly in the code
// instead of the dictionaries (apps/web/locales, apps/mobile/locales).
//
//   node scripts/i18n-hardcoded-report.mjs            summary by audience
//   node scripts/i18n-hardcoded-report.mjs --files    adds the 40 heaviest files
//   node scripts/i18n-hardcoded-report.mjs --json     machine-readable output
//
// It is a heuristic (accents and French function words), so read the numbers as
// orders of magnitude and use them to follow the extraction, not as a gate.
// The internal back-office is listed apart: it stays in French by decision.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = new Set(process.argv.slice(2));

const ROOTS = [
  "apps/web/app",
  "apps/web/components",
  "apps/web/lib",
  "apps/web/content",
  "apps/web/contexts",
  "apps/mobile/app",
  "apps/mobile/components",
  "apps/mobile/hooks",
  "apps/mobile/lib",
  "apps/mobile/constants",
  "packages/shared/src",
  "packages/fuel-planner",
  "packages/design-system",
  "supabase/functions",
];

const SKIP_DIR = new Set(["node_modules", ".next", "dist", "build", "__snapshots__", "e2e", "test", "__tests__", ".expo"]);
const isCode = (file) => /\.(ts|tsx|mjs|js|jsx)$/.test(file) && !/\.(test|spec)\.[tj]sx?$/.test(file) && !/\.d\.ts$/.test(file);

const walk = (dir, acc) => {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return acc;
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!SKIP_DIR.has(entry.name)) walk(full, acc);
    } else if (isCode(entry.name)) acc.push(full);
  }
  return acc;
};

const ACCENT = /[àâäçéèêëîïôöùûüœÀÂÇÉÈÊËÎÏÔÖÙÛÜŒ]/;
const FRENCH_WORDS =
  /\b(le|la|les|des|une|du|vous|votre|vos|nous|notre|pour|avec|sur|dans|est|sont|aucun|aucune|ajouter|supprimer|enregistrer|annuler|modifier|valider|retour|suivant|fermer|chargement|erreur|coureur|coureurs|course|courses|ravito|ravitos|ravitaillement|livret|parcours|organisateur|organisateurs|depart|arrivee|heure|heures|jour|jours|et|ou|de|en|au|aux|ce|cette|ces|mon|ma|mes|ton|tes|son|ses|pas|plus|tout|tous|toutes|voir|choisir|nouveau|nouvelle|partager|continuer|connexion|compte|mot de passe)\b/gi;
const FRENCH_ARTICLE = /\b(le|la|les|des|une|du|vous|votre|vos|pour|avec|dans|est|sont|aucun|aucune|cette|ces|nous|notre|et|au|aux)\b/i;
const TAILWIND = /(flex|grid|text-|bg-|px-|py-|rounded|border|gap-|items-|justify-|font-|w-|h-)/;

const stripComments = (source) =>
  source
    .replace(/\/\*[\s\S]*?\*\//g, (match) => match.replace(/[^\n]/g, " "))
    .replace(/(^|[^:"'`\\])\/\/[^\n]*/g, (_match, before) => before);

const STRING_RE = /"((?:[^"\\\n]|\\.)*)"|'((?:[^'\\\n]|\\.)*)'|`((?:[^`\\]|\\.)*)`/g;
const JSX_TEXT_RE = />([^<>{}]*[A-Za-zÀ-ÿ][^<>{}]*)</g;

const isFrench = (raw) => {
  const text = raw.trim();
  if (text.length < 2) return false;
  if (ACCENT.test(text)) return true;
  if (!/\s/.test(text)) return false;
  if (/^[a-z0-9\-:[\]/.%()!\s]+$/.test(text) && TAILWIND.test(text)) return false;
  const words = text.match(FRENCH_WORDS);
  return Boolean(words) && words.length >= 2 && FRENCH_ARTICLE.test(text);
};

const INTERNAL =
  /^apps\/web\/app\/admin\/|^apps\/web\/app\/api\/admin\/|^apps\/web\/app\/api\/cron\/|^apps\/web\/app\/render\/|^apps\/web\/lib\/(admin-|carousels\/|instagram\/|reel|video|social-|render-activity|flyover-admin|flyover-generation|spoken-numbers|tracedetrail|mulebar|betrail|official-product-names)/;

const audienceOf = (rel) => {
  if (INTERNAL.test(rel)) return "internal";
  if (/^apps\/web\/app\/api\//.test(rel)) return /^apps\/web\/app\/api\/(organizer|flyover-orders)/.test(rel) ? "organizer-api" : "internal";
  if (/^apps\/web\/app\/(organizer|organizers|survol)\//.test(rel) || /^apps\/web\/lib\/(organizer-|racebook-publication|flyover-orders|flyover-shared)/.test(rel)) return "organizer";
  if (/^apps\/web\/lib\/(resend|feedback-surveys)/.test(rel) || /^supabase\/functions/.test(rel)) return "emails-push";
  if (
    /^apps\/web\/app\/(organisateurs|livret-coureur|livret-supporter|a-propos|methodologie|legal|blog|calculateur-glucides-trail|support|coureurs|links|partenaires|carte-visite|demo|en)\//.test(rel) ||
    /^apps\/web\/components\/(landing|blog)\//.test(rel) ||
    /^apps\/web\/content\//.test(rel) ||
    /^apps\/web\/lib\/(race-landing-pages|race-discovery|carb-calculator|blog)/.test(rel)
  )
    return "marketing";
  if (/^apps\/web\/app\/courses\//.test(rel)) return "race-pages";
  if (/^apps\/mobile\//.test(rel)) return "mobile";
  if (/^packages\//.test(rel)) return "packages";
  return "runner-web";
};

const AUDIENCE_LABELS = {
  organizer: "Organizer: portal, flyover order, publication rules",
  "organizer-api": "Organizer: server messages",
  mobile: "Runner: mobile app",
  "runner-web": "Runner: web planner, account, premium",
  "race-pages": "Runner: public race pages",
  packages: "Shared packages",
  marketing: "Marketing, SEO, legal",
  "emails-push": "E-mails and push",
  internal: "Internal back-office (stays French)",
};

const rows = [];
for (const file of ROOTS.flatMap((dir) => walk(path.join(root, dir), []))) {
  const rel = path.relative(root, file).replace(/\\/g, "/");
  if (/\/locales\//.test(rel)) continue;
  const raw = fs.readFileSync(file, "utf8");
  const source = stripComments(raw);
  const seen = new Set();
  const consider = (candidate) => {
    if (candidate && isFrench(candidate)) seen.add(candidate.trim());
  };

  let match;
  STRING_RE.lastIndex = 0;
  while ((match = STRING_RE.exec(source))) consider(match[1] ?? match[2] ?? match[3]);
  if (/\.(tsx|jsx)$/.test(file)) {
    JSX_TEXT_RE.lastIndex = 0;
    while ((match = JSX_TEXT_RE.exec(source))) consider(match[1]);
  }

  const localeBranches = (raw.match(/locale\s*[!=]==?\s*["'](fr|en)["']|\bisFrench\b/g) ?? []).length;
  const bilingual = localeBranches > 0 || (/\bfr\s*:\s*[{"'`[]/.test(raw) && /\ben\s*:\s*[{"'`[]/.test(raw));
  const fixedFormats = (raw.match(/["']fr-FR["']/g) ?? []).length;
  if (seen.size || localeBranches || fixedFormats) {
    rows.push({ file: rel, audience: audienceOf(rel), french: seen.size, bilingual, localeBranches, fixedFormats });
  }
}

const summary = Object.keys(AUDIENCE_LABELS).map((audience) => {
  const scoped = rows.filter((row) => row.audience === audience);
  const sum = (pick) => scoped.reduce((total, row) => total + pick(row), 0);
  return {
    audience,
    frenchOnly: sum((row) => (row.bilingual ? 0 : row.french)),
    bilingualOutsideDictionary: sum((row) => (row.bilingual ? row.french : 0)),
    files: scoped.filter((row) => row.french > 0).length,
    localeBranches: sum((row) => row.localeBranches),
    fixedFormats: sum((row) => row.fixedFormats),
  };
});

if (args.has("--json")) {
  console.log(JSON.stringify({ summary, files: rows.sort((a, b) => b.french - a.french) }, null, 2));
} else {
  const pad = (value, width) => String(value).padStart(width);
  console.log("Hardcoded French text outside the dictionaries (heuristic, report only)\n");
  console.log(`${"Audience".padEnd(52)}${pad("FR only", 9)}${pad("Bilingual", 11)}${pad("Files", 7)}${pad("Branches", 10)}${pad("fr-FR", 7)}`);
  for (const line of summary) {
    console.log(
      `${AUDIENCE_LABELS[line.audience].padEnd(52)}${pad(line.frenchOnly, 9)}${pad(line.bilingualOutsideDictionary, 11)}${pad(line.files, 7)}${pad(line.localeBranches, 10)}${pad(line.fixedFormats, 7)}`,
    );
  }
  const inScope = summary.filter((line) => line.audience !== "internal");
  const total = (pick) => inScope.reduce((sum, line) => sum + pick(line), 0);
  console.log(
    `\nTo extract (internal excluded): ${total((line) => line.frenchOnly)} French-only texts, ${total((line) => line.bilingualOutsideDictionary)} already bilingual outside the dictionaries, ${total((line) => line.localeBranches)} locale branches.`,
  );
  console.log("FR only: broken for a non-French reader today. Bilingual: works in English, blocks a third language.");
  if (args.has("--files")) {
    console.log("\nHeaviest files (internal excluded)");
    rows
      .filter((row) => row.audience !== "internal")
      .sort((a, b) => b.french - a.french)
      .slice(0, 40)
      .forEach((row) => console.log(`${pad(row.french, 5)}  ${row.bilingual ? "bilingual" : "FR only  "}  ${row.file}`));
  }
}
