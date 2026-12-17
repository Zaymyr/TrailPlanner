import type { CommandItem } from "../../../../components/ui/command-palette-filter";
import type { OrganizerModuleId } from "../completion";
import { organizerFieldAnchor } from "./field-anchor";

/**
 * Searchable organizer parameters ("Rechercher un paramètre", Ctrl+K in the dashboard).
 *
 * Each entry names the module that renders it and the visible labels of its field
 * (`fieldLabels`): the editors tag every field wrapper with `organizerFieldAnchor(label)`, so the
 * search can scroll to the field once the right tab and module are open. An entry without an
 * anchor opens its module at the top. `fieldLabels` must match the labels written in the editors:
 * `field-search-index.test.ts` checks them against the sources.
 */

export type OrganizerFieldScope = "event" | "format" | "both";

export type OrganizerFieldSearchEntry = {
  key: string;
  label: string;
  scope: OrganizerFieldScope;
  module: OrganizerModuleId;
  fieldLabels?: readonly string[];
  /** Raw anchors that are not derived from a field label (sections tagged by hand). */
  anchors?: readonly string[];
  keywords?: readonly string[];
};

const CUTOFF_KEYWORDS = ["barrière horaire", "barrières horaires", "BH", "heure limite", "délai", "cut-off", "hors délai", "mise hors course"];

export const ORGANIZER_FIELD_SEARCH_ENTRIES: readonly OrganizerFieldSearchEntry[] = [
  // Informations de l'événement
  { key: "event-name", label: "Nom de l’événement", scope: "event", module: "event", fieldLabels: ["Nom"], keywords: ["titre", "nom"] },
  { key: "event-location", label: "Lieu de l’événement", scope: "event", module: "event", fieldLabels: ["Lieu"], keywords: ["ville", "commune", "adresse"] },
  { key: "event-website", label: "Site officiel", scope: "event", module: "event", fieldLabels: ["Site officiel"], keywords: ["site web", "url", "lien", "internet"] },
  { key: "event-instagram", label: "Instagram", scope: "event", module: "event", fieldLabels: ["Instagram"], keywords: ["réseaux sociaux", "lien"] },
  { key: "event-facebook", label: "Facebook", scope: "event", module: "event", fieldLabels: ["Facebook"], keywords: ["réseaux sociaux", "lien"] },
  { key: "event-dates", label: "Dates de l’édition", scope: "event", module: "event", fieldLabels: ["Dates"], keywords: ["date", "début", "fin", "jour", "week-end"] },
  { key: "event-emergency", label: "Contact d’urgence", scope: "event", module: "event", fieldLabels: ["En cas d’urgence"], keywords: ["urgence", "secours", "téléphone", "numéro", "PC course", "sécurité"] },
  { key: "event-cover", label: "Image de couverture", scope: "event", module: "event", fieldLabels: ["Couverture"], keywords: ["photo", "visuel", "bannière", "image"] },

  // Matériel et dossard (commun à l'événement ou propre au format)
  { key: "equipment", label: "Matériel obligatoire", scope: "both", module: "equipment", keywords: ["matériel", "équipement", "frontale", "couverture de survie", "sac", "kit", "réserve d’eau", "veste"] },
  { key: "bib-pickup", label: "Retrait des dossards", scope: "both", module: "bibPickup", keywords: ["dossard", "retrait", "horaires", "lieu de retrait", "remise des dossards"] },
  { key: "bib-third-party", label: "Retrait par un tiers", scope: "both", module: "bibPickup", fieldLabels: ["Retrait par un tiers"], keywords: ["procuration", "dossard", "ami"] },
  { key: "bib-documents", label: "Documents à apporter au retrait", scope: "both", module: "bibPickup", keywords: ["dossard", "certificat médical", "pièce d’identité", "licence", "PPS", "documents"] },
  { key: "bib-equipment-check", label: "Contrôle du matériel au retrait", scope: "both", module: "bibPickup", fieldLabels: ["Contrôle du matériel au retrait"], keywords: ["dossard", "matériel", "vérification"] },
  { key: "bib-note", label: "Note dossard", scope: "both", module: "bibPickup", fieldLabels: ["Note dossard"], keywords: ["dossard", "consigne"] },

  // Accès
  { key: "access-start", label: "Adresse de départ", scope: "both", module: "access", fieldLabels: ["Adresse départ"], keywords: ["départ", "lieu de départ", "accès", "rendez-vous"] },
  { key: "access-finish", label: "Adresse d’arrivée", scope: "both", module: "access", fieldLabels: ["Adresse arrivée"], keywords: ["arrivée", "lieu d’arrivée", "accès"] },
  { key: "access-same-place", label: "Arrivée au même endroit que le départ", scope: "both", module: "access", fieldLabels: ["Arrivée au même endroit que le départ"], keywords: ["boucle", "arrivée", "départ"] },
  { key: "access-priority", label: "Information prioritaire", scope: "both", module: "access", fieldLabels: ["Information prioritaire"], keywords: ["alerte", "message important", "accès"] },
  { key: "access-map", label: "Carte générale", scope: "both", module: "access", fieldLabels: ["Carte générale"], keywords: ["plan", "carte", "accès"] },
  { key: "access-closed-roads", label: "Routes fermées", scope: "both", module: "access", fieldLabels: ["Routes fermées"], keywords: ["circulation", "restrictions", "route"] },
  { key: "access-parkings", label: "Parkings", scope: "both", module: "access", fieldLabels: ["Parkings"], keywords: ["stationnement", "voiture", "se garer", "accès"] },
  { key: "access-shuttles", label: "Navettes", scope: "both", module: "access", fieldLabels: ["Navettes"], keywords: ["bus", "transport", "accès"] },

  // Événement uniquement
  { key: "programme", label: "Programme & animations", scope: "event", module: "services", keywords: ["programme", "animation", "animations", "concert", "village", "course enfants", "briefing", "podium", "timeline", "horaires du village"] },
  { key: "services", label: "Services & alentours", scope: "event", module: "services", keywords: ["hébergement", "restaurant", "massage", "kiné", "récupération", "accompagnants", "douches", "consigne"] },
  { key: "branding", label: "Logo et identité visuelle", scope: "event", module: "branding", fieldLabels: ["Choisir un logo"], keywords: ["logo", "couleurs", "identité visuelle", "charte"] },
  { key: "sponsors", label: "Sponsors", scope: "event", module: "sponsors", keywords: ["partenaires", "logos partenaires", "écran de chargement"] },

  // Format : course
  { key: "format-name", label: "Nom du format", scope: "format", module: "formats", fieldLabels: ["Nom du format"], keywords: ["nom", "course", "titre"] },
  { key: "format-distance", label: "Distance", scope: "format", module: "formats", fieldLabels: ["Distance (km)"], keywords: ["km", "kilomètres", "longueur"] },
  { key: "format-elevation-gain", label: "Dénivelé positif (D+)", scope: "format", module: "formats", fieldLabels: ["D+ (m)"], keywords: ["dénivelé", "D+", "montée"] },
  { key: "format-elevation-loss", label: "Dénivelé négatif (D-)", scope: "format", module: "formats", fieldLabels: ["D- (m)"], keywords: ["dénivelé", "D-", "descente"] },
  { key: "format-date", label: "Date du format", scope: "format", module: "formats", fieldLabels: ["Date du format"], keywords: ["date", "jour de course"] },
  { key: "format-location", label: "Lieu du format", scope: "format", module: "formats", fieldLabels: ["Lieu du format"], keywords: ["lieu", "ville", "commune"] },
  { key: "format-website", label: "Site officiel du format", scope: "format", module: "formats", fieldLabels: ["Site officiel du format (facultatif)"], keywords: ["site web", "url", "lien", "inscription"] },
  { key: "format-gpx", label: "Tracé GPX", scope: "format", module: "formats", keywords: ["gpx", "trace", "tracé", "parcours", "fichier", "carte"] },
  { key: "format-show-route", label: "Afficher le parcours", scope: "format", module: "formats", fieldLabels: ["Afficher le parcours"], keywords: ["carte", "tracé", "gpx"] },
  { key: "format-show-profile", label: "Afficher le profil altimétrique", scope: "format", module: "formats", fieldLabels: ["Afficher le profil altimétrique"], keywords: ["profil", "dénivelé", "gpx"] },
  { key: "format-image", label: "Image du format", scope: "format", module: "formats", fieldLabels: ["Image affichée sur la fiche du format"], keywords: ["photo", "visuel"] },

  // Format : départ, ravitos et barrières
  { key: "start-time", label: "Heure de départ", scope: "format", module: "aidStations", fieldLabels: ["Heure de départ", "Premier départ"], keywords: ["départ", "horaire", "heure"] },
  { key: "finish-cutoff", label: "Barrière horaire finale", scope: "format", module: "aidStations", fieldLabels: ["Barrière finale"], keywords: [...CUTOFF_KEYWORDS, "arrivée"] },
  { key: "station-cutoffs", label: "Barrières horaires des ravitos", scope: "format", module: "aidStations", anchors: ["ligne-de-course"], keywords: [...CUTOFF_KEYWORDS, "ravito", "ravitaillement", "pointage"] },
  { key: "cutoff-note", label: "Consignes de barrières horaires", scope: "format", module: "aidStations", fieldLabels: ["Consignes de barrières horaires"], keywords: CUTOFF_KEYWORDS },
  { key: "race-rules-note", label: "Contraintes et consignes de course", scope: "format", module: "aidStations", fieldLabels: ["Contraintes et consignes de course"], keywords: ["consignes", "contraintes", "règles"] },
  { key: "aid-stations", label: "Ravitaillements", scope: "format", module: "aidStations", anchors: ["ligne-de-course"], keywords: ["ravito", "ravitaillement", "base de vie", "eau", "solide", "point d’eau"] },
  { key: "start-waves", label: "SAS de départ", scope: "format", module: "aidStations", anchors: ["ligne-de-course"], keywords: ["SAS", "vagues", "départ"] },
  { key: "supporter-points", label: "Points de suivi supporters", scope: "format", module: "aidStations", anchors: ["ligne-de-course"], keywords: ["supporters", "accompagnants", "spectateurs", "encouragement", "suivi"] },
  { key: "relay", label: "Relais", scope: "format", module: "aidStations", anchors: ["ligne-de-course"], keywords: ["relais", "transmission", "équipe"] },

  // Format : informations coureur (accès du format)
  { key: "briefing", label: "Briefing", scope: "format", module: "access", fieldLabels: ["Briefing obligatoire"], keywords: ["briefing", "réunion", "consignes"] },
  { key: "rules", label: "Règlement", scope: "format", module: "access", fieldLabels: ["Règlement"], keywords: ["règlement", "règles"] },
  { key: "poles", label: "Bâtons", scope: "format", module: "access", fieldLabels: ["Bâtons"], keywords: ["bâtons", "règles"] },
  { key: "cup", label: "Gobelet obligatoire", scope: "format", module: "access", fieldLabels: ["Gobelet obligatoire"], keywords: ["gobelet", "éco-cup", "écocup", "règles"] },
  { key: "music", label: "Musique autorisée", scope: "format", module: "access", fieldLabels: ["Musique autorisée"], keywords: ["musique", "écouteurs", "règles"] },
  { key: "outside-assistance", label: "Assistance extérieure interdite", scope: "format", module: "access", fieldLabels: ["Assistance extérieure interdite"], keywords: ["assistance", "aide extérieure", "règles"] },

  // Format : podiums
  { key: "awards", label: "Podiums & récompenses", scope: "format", module: "awards", keywords: ["podium", "classement", "récompenses", "remise des prix", "catégories"] },
];

const MODULE_HINTS: Record<OrganizerModuleId, string> = {
  event: "Informations",
  formats: "Course",
  aidStations: "Ravitos & barrières",
  equipment: "Matériel",
  bibPickup: "Dossard",
  access: "Accès",
  products: "Produits",
  services: "Services",
  awards: "Podiums",
  branding: "Identité visuelle",
  sponsors: "Sponsors",
};

export type OrganizerFieldTarget = {
  fieldKey: string;
  tabId: string;
  module: OrganizerModuleId;
  /** Anchors tried in order; empty when the module opens at its top. */
  anchors: string[];
  /** Aid station to open first (its key in the aid-station timeline). */
  stationKey?: string;
};

export type OrganizerFieldSearchFormat = {
  tabId: string;
  name: string;
  modules: ReadonlySet<OrganizerModuleId>;
};

export type OrganizerFieldSearchStation = { key: string; name: string; distanceKm: number };

export type OrganizerFieldSearch = { items: CommandItem[]; targets: Map<string, OrganizerFieldTarget> };

export const EVENT_SEARCH_GROUP = "Événement";

const kmFormat = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });

const entryAnchors = (entry: OrganizerFieldSearchEntry) => [
  ...(entry.fieldLabels ?? []).map(organizerFieldAnchor),
  ...(entry.anchors ?? []),
];

/**
 * Builds the palette items of the dashboard field search. Event parameters are listed once; format
 * parameters once per format of the edition, grouped under the format name and matched by it, so
 * "barrière horaire ultra" finds the right format. Modules disabled for a tab are left out. The aid stations of the
 * format whose stations are loaded (`activeFormat`) are listed too.
 */
export function buildOrganizerFieldSearch({
  eventTabId,
  eventModules,
  formats,
  activeFormat,
}: {
  eventTabId: string;
  eventModules: ReadonlySet<OrganizerModuleId>;
  formats: readonly OrganizerFieldSearchFormat[];
  activeFormat?: { tabId: string; name: string; stations: readonly OrganizerFieldSearchStation[] } | null;
}): OrganizerFieldSearch {
  const items: CommandItem[] = [];
  const targets = new Map<string, OrganizerFieldTarget>();
  const add = (item: CommandItem, target: OrganizerFieldTarget) => {
    items.push(item);
    targets.set(item.id, target);
  };

  for (const entry of ORGANIZER_FIELD_SEARCH_ENTRIES) {
    if (entry.scope === "format" || !eventModules.has(entry.module)) continue;
    add(
      {
        id: `event:${entry.key}`,
        group: EVENT_SEARCH_GROUP,
        label: entry.label,
        hint: MODULE_HINTS[entry.module],
        keywords: [...(entry.keywords ?? []), ...(entry.fieldLabels ?? []), "événement", "commun"],
      },
      { fieldKey: entry.key, tabId: eventTabId, module: entry.module, anchors: entryAnchors(entry) },
    );
  }

  for (const format of formats) {
    for (const entry of ORGANIZER_FIELD_SEARCH_ENTRIES) {
      if (entry.scope === "event" || !format.modules.has(entry.module)) continue;
      add(
        {
          id: `format:${format.tabId}:${entry.key}`,
          group: `Format · ${format.name}`,
          label: entry.label,
          hint: MODULE_HINTS[entry.module],
          keywords: [...(entry.keywords ?? []), ...(entry.fieldLabels ?? []), format.name, "format"],
        },
        { fieldKey: entry.key, tabId: format.tabId, module: entry.module, anchors: entryAnchors(entry) },
      );
    }
  }

  const stationFormat = activeFormat ? formats.find((format) => format.tabId === activeFormat.tabId) : undefined;
  if (activeFormat && stationFormat?.modules.has("aidStations")) {
    activeFormat.stations.forEach((station, index) => {
      add(
        {
          id: `station:${activeFormat.tabId}:${station.key}`,
          group: `Ravitos · ${activeFormat.name}`,
          label: station.name.trim() || `Ravito ${index + 1}`,
          hint: `km ${kmFormat.format(station.distanceKm)}`,
          keywords: ["ravito", "ravitaillement", activeFormat.name, ...CUTOFF_KEYWORDS],
        },
        {
          fieldKey: "station",
          tabId: activeFormat.tabId,
          module: "aidStations",
          anchors: [organizerFieldAnchor("Barrière horaire")],
          stationKey: station.key,
        },
      );
    });
  }

  return { items, targets };
}
