import test from "node:test";
import assert from "node:assert/strict";

import { buildFormatQueue } from "./build-format-import-queue.mjs";
import { FIELD_COLUMNS, RESEARCH_SCHEMA_VERSION, findRunnerTextViolations, verifiedValue } from "./catalog-research-contract.mjs";
import { applyClaims, validateClaimForRow } from "./catalog-research-validation.mjs";
import { buildExports } from "./research-format-catalog.mjs";
import { createRaceResearchMcpClient } from "./race-research-mcp-client.mjs";

// Sentences published in real Livrets (inventory of 2026-11-29): each one must be refused.
const PUBLISHED_META_TEXTS = [
  ["Aucun matériel obligatoire 2026 identifié dans les sources consultées.", "sources_consulted"],
  ["Le programme publié par Normandie Sport Événement indique une ouverture du retrait des dossards à 08:00. La page ne précise pas explicitement l’année ; horaire conservé comme information organisateur à reconfirmer pour 2026.", "reconfirm"],
  ["À partir de 08:00 selon le programme actuellement publié par l’organisateur ; à reconfirmer pour l’édition 2026.", "per_source"],
  ["Le rendez-vous des éditions précédentes est la Salle Philippe Aubin au Thuit-Signol. La page communale référence la salle rue Henri de Campion.", "page_reference"],
  ["Départ à 09:00. Ravitaillement annoncé par l’organisateur, emplacement non publié.", "not_published"],
  ["Ravitaillement annoncé par l’organisateur / Miles Republic, sans détail de localisation publié.", "third_party_platform"],
  ["Services annoncés sur la page organisateur actuellement en ligne : parking, consignes, douches.", "currently_published"],
  ["Chronométrage par puce annoncé par l’organisateur.", "organizer_announced"],
  ["Parking annoncé sur la page organisateur.", "page_reference"],
  ["09:00 (confirmé 2026 Miles Republic)", "confirmation_status"],
  ["Klikego 2026 utilisé comme source principale.", "source_citation"],
  ["La page organisateur 2026, le règlement et le GPX annoncent 34 km malgré l'ancienne adresse de page « trail-32km ».", "previous_editions"],
  ["Eau / boisson uniquement — source : Trace de Trail officiel Grand Raid Réunion 2026.", "source_citation"],
  ["Copie des modalités 2026, à confirmer pour 2027.", "reconfirm"],
  ["Horaire de retrait 2026 non confirmé sur la page programme.", "confirmation_status"],
  ["Plouarzel — départ exact 2026 à confirmer", "reconfirm"],
  ["08:00 (programme organisateur actuellement publié, année non explicitée)", "year_unstated"],
  ["Barrière horaire annoncée à 14:00 ; son emplacement n'est pas publié.", "not_published"],
  ["Liste détaillée 2026 à vérifier dans le règlement officiel. Les bâtons sont strictement interdits.", "reconfirm"],
  ["Le matériel détaillé 2027 devra être confirmé lors de la publication du règlement.", "reconfirm"],
  ["Kit grand froid à confirmer selon activation par l’organisation. Source : https://example.org/reglement.pdf", "source_citation"],
  ["Buffet complet à l’arrivée avec boissons et bière annoncé par l’organisateur.", "organizer_announced"],
  ["La fiche détaillée actuellement publiée sur le site porte encore les modalités 2025.", "currently_published"],
];

// Runner-facing copy that must stay accepted.
const RUNNER_TEXTS = [
  "Retrait des dossards dès 8 h à la salle des fêtes du Thuit-Signol.",
  "Prévois ton gobelet : aucun gobelet jetable sur les ravitaillements.",
  "Liste susceptible d’être modifiée par l’organisateur selon les conditions météorologiques.",
  "Des ravitaillements avec eau et encas sucrés/salés sont prévus selon les épreuves et à l’arrivée.",
  "Ravitaillement à la source du Gros Tilleul, puis montée vers les ressources pastorales.",
  "Douches et vestiaires au gymnase, à 200 m de l’arrivée.",
  "Navettes gratuites entre P1, P2 et le village départ.",
  // Published runner copy that an over-broad grid used to reject (sweep of the current publications, 2026-11-29).
  "Pasta party des finishers",
  "Restaurant gratuit pour les finishers sur présentation du bon remis avec le tee-shirt.",
  "Payantes — 5 € à réserver sur https://www.helloasso.com/associations/morvan-oxygene/paiements/navette-bus-ultra-trail-36km",
  "Médaille finisher et lot souvenir selon le modèle 2026.",
  "Licence FFA en cours de validité ou PPS selon le règlement général.",
  "Pense à vérifier ta frontale avant le départ.",
  "Ton inscription est confirmée par e-mail.",
  "Ravitaillement à la source : eau uniquement.",
];

test("every published meta-commentary sentence is refused with its reason", () => {
  for (const [text, reason] of PUBLISHED_META_TEXTS) {
    assert.ok(findRunnerTextViolations(text).includes(reason), `${reason} expected for: ${text} (got ${findRunnerTextViolations(text)})`);
  }
});

test("runner-facing copy written in the second person and present tense is accepted", () => {
  for (const text of RUNNER_TEXTS) assert.deepEqual(findRunnerTextViolations(text), [], text);
});

test("structured values and JSON strings are checked leaf by leaf, URLs are ignored", () => {
  assert.deepEqual(findRunnerTextViolations({ url: "https://www.klikego.com/inscription/x", note: "Retrait au gymnase." }), []);
  assert.deepEqual(findRunnerTextViolations(JSON.stringify({ registrationUrl: "https://in.njuko.com/x", note: "Parking annoncé sur la page organisateur." })), ["page_reference", "organizer_announced"]);
  assert.deepEqual(findRunnerTextViolations([{ schedule: "https://fr.milesrepublic.com/event/x" }]), []);
  assert.deepEqual(findRunnerTextViolations(null), []);
});

const makeRow = (extra = {}) => ({ ...buildFormatQueue([{ race_name: "Trail Test", race_url: "https://www.betrail.run/race/test/2025", official_website: "https://trail.test/", formats_raw: "12km/150 D+", city: "Paris", country: "France", date: "2027-06-20", event_date_basis: "date exacte" }], { asOf: "2027-01-01" })[0], ...extra });

test("a runner-facing claim with meta-commentary is rejected even when its evidence supports it", () => {
  const row = makeRow();
  const evidence = "Parking annoncé sur la page organisateur pour le trail 12 km.";
  assert.equal(validateClaimForRow({ field: "parking", value: "Parking annoncé sur la page organisateur", evidence, source_url: "https://trail.test/" }, row), "runner_text_meta");
  assert.equal(validateClaimForRow({ field: "parking", value: "Parking au stade", evidence: "Parking au stade pour le trail 12 km.", source_url: "https://trail.test/" }, row), "");

  applyClaims(row, { pages: [{ url: "https://trail.test/", text: evidence }], claims: [] }, { claims: [{ field: "parking", value: "Parking annoncé sur la page organisateur", evidence, source_url: "https://trail.test/" }] });
  assert.equal(row[FIELD_COLUMNS.parking] ?? "", "");
  assert.match(row.rejected_claims_json, /runner_text_meta/);
});

test("a stored verified proof with meta-commentary is never imported nor exported", () => {
  const value = JSON.stringify({ note: "Retrait à reconfirmer pour 2027." });
  const row = makeRow({
    research_schema_version: RESEARCH_SCHEMA_VERSION,
    bib_pickup_json: value,
    field_provenance_json: JSON.stringify({ bib_pickup: { status: "verified", value, source_url: "https://trail.test/", evidence: "Retrait à reconfirmer pour 2027." } }),
  });
  assert.equal(verifiedValue(row, "bib_pickup"), undefined);
  const { events } = buildExports([row]);
  assert.equal(events[0].bib_pickup_json, "");
});

test("the race research MCP exposes the runner text check", async () => {
  const client = await createRaceResearchMcpClient({ timeoutMs: 10_000, onProtocolWarning: () => {} });
  try {
    assert.deepEqual(await client.callTool("check_runner_text", { value: "Retrait des dossards dès 8 h au gymnase." }), { ok: true, violations: [] });
    assert.deepEqual(await client.callTool("check_runner_text", { value: { note: "Ravitaillement annoncé par l'organisateur, emplacement non publié." } }), { ok: false, violations: ["organizer_announced", "not_published"] });
  } finally {
    client.close();
  }
});
