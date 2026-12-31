---
title: Mode opératoire Livret coureur organisateur
scope: workflow
last_verified: 2026-12-17
# Recherche de paramètre (2026-12-17) : « Rechercher un paramètre » (bouton en haut de la navigation des sections, Ctrl+K) trouve un champ par son nom ou un synonyme (ex. « barrière horaire ultra »), enregistre la section en cours comme un changement de section, ouvre le bon onglet et le bon module puis met le champ en évidence ; aucune donnée ni règle de publication ne change.
# Conversion assistée (2026-11-15) : « Appliquer » préremplit seulement le formulaire après une revue champ par champ ; « Ignorer » écarte la proposition.
# Structured access phase (2026-11-15): optional parking and shuttle collections use geocoded locations, bounded notes and edition-day schedules; event inheritance and historical text fallbacks remain intact, while public pages expose summaries only.
# Structured station phase (2026-11-15): optional amenities, supporter access and maximum-stop metadata remain in organizer JSON; runner surfaces prefer them while preserving legacy notes, and planner pauses only warn when they exceed the organizer limit.
# Structured cutoff phase (2026-11-15): optional day offsets make overnight and multi-day aid-station/final cutoffs deterministic; missing offsets preserve the historical clock heuristic, and relay clock columns remain text normalized client-side.
ai_priority: medium
# Organizer nav fixes (2026-11-17): Statistiques and Gérer les sections move into the header Actions menu, and sticky/clipping fixes keep the left-nav button and ⋯ menus on screen; presentation only, no data or contract change.
# UI organisateur (2026-11-13) : les médias et aperçus des sections Informations, Course et Identité visuelle occupent le rail contextuel à droite sur grand écran, puis passent sous le formulaire.
# Ravitos (2026-11-13) : sélectionner un point dans la timeline ouvre son unique panneau de détail ; sur mobile ce panneau est plein écran et le bouton Retour ramène à la liste.
# Informations (2026-11-13) : les liens sociaux s’adaptent à la largeur disponible et les badges Requis reprennent les règles de validation existantes.
# Navigation (2026-11-13) : la section active porte l’état principal, les libellés utilisent jusqu’à deux lignes et les actions destructives sont regroupées sous ⋯ avec confirmation.
# Modules denses (2026-11-13) : l’arrivée peut reprendre le départ, les sponsors se sélectionnent par logo et la date de l’édition est affichée en français.
# Mobile (2026-11-13) : Course affiche d’abord le formulaire ; « Médias et aperçu » déplie ensuite le GPX, le profil et l’image.
# Organizer polish (2026-11-13): GPX/image upload is in the Course right rail (desktop) or “Tracé et médias” (mobile); ravito start/cutoff times are under “Horaires et consignes”.
# Fill-flow note (2026-11-13): organizer form ergonomics (ravito services, Enter-to-add, slot undo, sponsor ordering) do not alter stored data or contracts.
# UX pass (2026-11-14): pick a format in the left column and its sections open right below it; Matériel adds items from the bar at the top of the list.
# Course timeline pass (2026-11-14): the Départ/ravitos editor shows one timeline filtered by Tout / Ravitos / Suivi / SAS / Relais; SAS sit right after Départ, each point kind has its own marker (ravito green dot, base de vie larger dot + badge, suivi blue ring + “Suivi” tag, relais violet diamond), aid/relay/finish rows show a clock cutoff chip or “Sans barrière”, the right panel follows the clicked point, the timeline is height-capped with its own scroll, and “Horaires et consignes” sits below the grid so the sticky timeline no longer overlaps it.
related_files:
  - scripts/generate-racebook-organizer-manual.mjs
  - apps/web/app/organizers/page.tsx
  - apps/web/app/organizer/_components/OrganizerDashboard.tsx
  - apps/web/app/organizer/_components/dashboard/shell.tsx
  - apps/web/app/organizer/_components/dashboard/event-format-editors.tsx
  - apps/web/app/organizer/_components/dashboard/aid-stations-editor.tsx
related_tables:
  - race_events
  - race_event_editions
  - races
  - race_aid_stations
  - race_supporter_points
---

# Mode opératoire Livret coureur organisateur

L’en-tête organisateur propose désormais « Aperçu supporter » et « Télécharger le QR ». Le Livret supporter réutilise la dernière publication de chaque format visible : toute modification doit donc être publiée avant d’apparaître, et aucun nouveau formulaire n’est ajouté dans ce lot.

Dans l’administration, la facturation et les droits sont désormais deux opérations distinctes. Une facture manuelle peut rester impayée, être rectifiée puis réglée sans ouvrir le pack ni les options ; l’ouverture du pack et des fonctionnalités offertes se fait séparément, fonctionnalité par fonctionnalité.

Dans l'écran des points de course, l'édition et la sauvegarde automatique restent suspendues jusqu'au chargement complet des ravitos, relais et points de suivi du format actif. Une sauvegarde du même format ne vide plus brièvement l'écran et ne peut plus envoyer une collection vide transitoire.

Les modifications sont enregistrées automatiquement après une courte pause de saisie. L'état de sauvegarde reste visible et propose **Réessayer** en cas d'échec ; il n'y a plus de bouton général **Sauvegarder**. Un nouveau format reprend uniquement la date, le lieu et éventuellement le site de l'événement, avec des métriques vides. Son site officiel reste facultatif.

Les formulaires affichent d'abord l'essentiel. Utilise les boutons **+ Ajouter…** pour ouvrir les informations facultatives sans effacer leur contenu en les retirant. Dans **Matériel** et **Dossard**, tout contenu saisi reste visible et modifiable sur place : les groupes, lieux, dates et horaires se lisent sans ouvrir **Détails**. Les ravitos gardent leurs informations clés visibles et réservent **Détails** au sous-formulaire long. Pour un format, le contenu commun apparaît en résumé ; choisis **Personnaliser pour ce format** seulement lorsqu'une différence est nécessaire.

> Terminologie : les textes français destinés aux utilisateurs emploient **Livret coureur** et les textes anglais **Race Book**. Les identifiants techniques stables — routes, événements analytics, objets de base de données et valeurs historiques — conservent `racebook`.

Repeatable additions begin as a local draft: complete the required field, then choose **Enregistrer**. **Annuler** does not modify the event. When an item is removed, **Supprimé — Annuler** remains available for about six seconds before normal persistence. Red field errors appear after interaction or an attempted save; they do not replace the global error summary.

## Purpose

Ce document accompagne le PDF utilisateur [`docs/mode-operatoire-racebook-organisateur.pdf`](../mode-operatoire-racebook-organisateur.pdf). Il décrit sa portée et sa régénération lorsque l’interface organisateur évolue.

## Key Concepts

- Le guide vise une nouvelle organisation qui découvre le dashboard.
- Les captures proviennent de l’interface web réelle avec des réponses API fictives et locales. Quatre encadrés numérotés relient visuellement chaque capture aux quatre actions expliquées sous l’image.
- Aucune donnée Supabase de production n’est lue ou modifiée pendant la génération.
- Le parcours couvre la création, la navigation, les sections, les trois modules communs de l’offre Essentiel (`Matériel`, `Dossard`, `Accès`), un format/GPX, les ravitaillements et la publication.
- L’entrée publique est intitulée `Espace organisateur`; la page de création distingue `Créer mon événement` de l’ajout ultérieur de formats.

## Steps

1. Démarrer l’application web en local avec `npm run dev:web`.
2. Dans un second terminal, exécuter `node scripts/generate-racebook-organizer-manual.mjs`.
3. Le script capture l’interface à `http://127.0.0.1:3000` et génère :
   - neuf captures dans `docs/assets/racebook-organizer-manual/` ;
   - la source HTML imprimable dans ce même dossier ;
   - le PDF final dans `docs/mode-operatoire-racebook-organisateur.pdf`.
4. Pour une autre URL locale, définir `RACEBOOK_MANUAL_BASE_URL` avant l’exécution.

## Validation

The active editor keeps save status visible while scrolling; destructive actions use accessible dialogs and repeatable content offers a short undo window.

- Dans **Gérer la visibilité**, vérifier que chaque format affiche `Informations à jour` en vert ou `Publier les modifications` lorsqu'un brouillon diffère de la version en ligne.
- Ouvrir `Publier les modifications` et contrôler que la confirmation liste les champs et sections modifiés avant de proposer `Annuler` ou `Publier`.
- Utiliser le menu `…` placé après les contrôles de visibilité pour consulter l'historique des dix versions et restaurer une ancienne publication sans changer d'onglet.
- Utiliser `Publier tous les formats modifiés` pour une transaction d’édition.
- Une restauration crée une nouvelle version et conserve le brouillon actuel ; aucune prévisualisation globale du brouillon n’est ajoutée.

- Vérifier que le PDF contient douze pages A4.
- Vérifier que les accents français sont corrects.
- Vérifier que chaque capture porte la mention ou les données de démonstration.
- Vérifier que chaque capture comporte les repères `1`, `2`, `3` et `4`, sans masquer le libellé de l’action ciblée.
- Comparer les boutons et libellés du guide aux composants listés dans `related_files`.
- Vérifier que la première étape emploie toujours le vocabulaire `événement`, puis `format`, et non la création de course personnelle du planificateur coureur.
- Sur un navigateur sans consentement enregistré, confirmer que le guide attend la réponse cookies puis que la promotion d'installation mobile reste masquée jusqu'à sa fermeture.
- Rejouer les six étapes en 1440 × 900 et 390 × 844 : la cible et la carte doivent rester entièrement dans le viewport sans se chevaucher. L'étape éditeur cible seulement son en-tête; l'étape visibilité ouvre les contrôles puis les referme en sortie.
- Vérifier au clavier que le titre reçoit le focus à chaque étape, que Tab reste dans la carte, qu'Échap ferme le guide, que le document ne défile pas et que le focus initial est restauré.
- Confirmer que les trois états restent `Masqué`, `Privé` et `Public`.
- Depuis `Actions > Créer une nouvelle édition`, lancer une duplication et confirmer que la fenêtre reste ouverte avec `Duplication de l’édition en cours…`, un indicateur animé et le formulaire désactivé jusqu’à la fin de la création.
- Dans `Sponsors`, avec Signature, confirmer que la carte `Rapport partenaires` télécharge un PDF et un CSV intitulés « Rapport partenaires — <événement> <édition> » ; sur une offre inférieure, la carte est verrouillée et `Découvrir l’offre Signature` ouvre la fenêtre d’offres existante.
- Avec un compte organisateur non admin et quelle que soit l’offre, confirmer que `Actions > Importer les informations` ouvre la fenêtre d’import, qu’elle indique les analyses restantes sur 3 pour les dernières 24 heures, qu’à 0 le bouton `Découvrir les formats` est désactivé avec l’heure de la prochaine analyse, et qu’un lien `/organizer?importUrl=…` préremplit l’URL sans lancer l’analyse.
- Depuis `Actions > Statistiques`, confirmer que les statistiques du Livret coureur s'ouvrent (ou l'offre Signature si elles ne sont pas incluses) et que `← Revenir au contenu` ramène à l'éditeur ; `Actions > Gérer les sections` ouvre le choix des sections.
- En 1440 × 900 comme en 390 × 844, confirmer que le bouton `Gérer les sections` sous la navigation de gauche n'est jamais recouvert, et que les menus `Actions`, `…` des versions et `⋯` du format s'ouvrent entièrement dans le viewport.
- Avec Essentiel déjà actif, confirmer que `Publier` et le passage d'un format à `Public` publient directement, que les sections Complet/Signature restent privées et qu'aucune erreur opérationnelle ne rouvre la fenêtre d'achat.
- Dans l'app avec le compte organisateur, confirmer qu'un événement reste visible hors catalogue, qu'un format `Masqué` est légèrement grisé sans bouton Livret coureur, qu'un format `Privé` garde un bouton Livret coureur grisé mais fonctionnel, et qu'un format `Public` a le rendu coureur normal.
- Dans `Formats & GPX`, confirmer que les interrupteurs `Afficher le parcours` et `Afficher le profil altimétrique` peuvent être combinés librement et que le Livret coureur masque uniquement les visuels désactivés sans retirer le GPX source.
- Avec un GPX source existant, cliquer sur `Supprimer le GPX`, annuler une première fois pour vérifier la confirmation, puis confirmer. Vérifier que la carte et le profil disparaissent du dashboard et du Livret coureur, tandis que distance, D+/D- et ravitaillements restent présents.


- Dans la tuile `Départ, ravitos, suivi coureur & relais`, confirmer que l'onglet `Ravitos` est sélectionné par défaut à l'ouverture et après un changement de format. Dans `Suivi coureur`, créer un brouillon incomplet et vérifier son avertissement, puis soit sélectionner un ravito existant, soit garder `Créer un nouveau point` et saisir son nom/kilomètre. Cocher `Accès supporters au même endroit que le point de course` pour reprendre automatiquement la coordonnée du GPX à ce kilomètre; sans GPX exploitable, l'avertissement doit rester visible. Pour un parking ou accès différent, décocher l'option et choisir une adresse géocodée. Ajouter au moins une permission pour rendre le point publiable. Vérifier aussi que le départ commun utilise un sélecteur horaire, que `9h`/`10h15`/`11:10:00` sont présentés en `HH:mm`, et qu'une ancienne valeur contenant plusieurs horaires reste visible avec l'instruction de créer des SAS au lieu d'être écrasée.

## Do Not

- Ne pas décrire un brouillon local, un message d’erreur ou une suppression annulable comme une donnée enregistrée ou publiée ; seule une sauvegarde automatique réussie modifie le Livret coureur.

- Ne pas présenter les origines Admin et Offert comme équivalentes dans une future capture de l’administration ; Stripe et virement doivent rester adossés à un paiement réel.

- Ne pas capturer un compte ou un événement réel.
- Ne pas inclure de jeton, e-mail personnel ou URL privée dans les captures.
- Ne pas présenter `Privé` comme une publication coureur : cet état est réservé à l’aperçu organisateur.
- Ne pas affirmer qu’une section masquée est supprimée ; son contenu est conservé.
- Ne pas modifier le PDF manuellement sans répercuter le changement dans le script source.

## Related Docs

- [Organizer Race Management](../03-business-rules/organizer-race-management.md)
- [Organizer Commercial Offers](../03-business-rules/organizer-commercial-offers.md)
- [Web App](../01-architecture/web-app.md)

## Avant de publier (2026-11-09)

La fenêtre de publication liste désormais les points bloquants (ravito encore nommé « Nouveau ravito », ravito à 0 km) à corriger avant de pouvoir publier, les points à vérifier (même lieu à deux kilomètres différents entre ravitos et suivi coureur, date du format hors de l’édition, noms commençant par une minuscule) et les emplacements partenaires qui afficheront encore les liens Decathlon / Booking proposés par Pace Yourself. Avec l’offre Signature, la section Sponsors permet de les remplacer par ses partenaires ou de les masquer.

Les erreurs locales restent affichées sous les champs et le premier champ invalide reçoit le focus. Une saisie invalide ne déclenche plus de faux échec d’enregistrement automatique ; la suppression d’un ravito se trouve dans son panneau Détails et conserve sa confirmation.

Sur grand écran, les sections du Livret coureur se choisissent désormais dans la navigation à gauche ; le formulaire reste au centre et la checklist « À faire » à droite. Sur mobile, le sélecteur « Informations à modifier » remplace cette navigation. Les réglages d’événement, d’édition et de visibilité restent repliés dans le bandeau supérieur.

Dans Informations, les champs sont regroupés par événement, dates, urgence, liens et couverture. Les mentions « Requis » suivent les règles existantes et « Optionnel » distingue les modules secondaires. L’image de couverture accepte les formats PNG, JPEG, WebP et AVIF, 5 Mo maximum.

Dans Course & GPX, la carte, le mini profil, le fichier GPX, les réglages d’affichage et l’image sont réunis dans la colonne « Tracé ». Les actions « Changer », « Modifier » et « Utiliser… » pilotent les mêmes héritages de date et de lieu.

Les choix oui/non utilisent désormais la même ligne d’interrupteur dans Course & GPX, Dossard, Sponsors et les points de course. Leur valeur et leur enregistrement automatique restent inchangés.

Dans Départ, ravitos, suivi coureur & relais, la ligne de course affiche départ, points triés par kilomètre et arrivée. Les filtres Ravitos, SAS, Suivi et Relais ouvrent les éditeurs existants ; un clic sur un ravito ouvre ses détails.

Accès regroupe ses modules en cartes compactes, l’ajout d’un sponsor reste replié jusqu’à l’action dédiée, et Services signale uniquement le texte historique réellement présent à convertir.

Mise à jour du 2026-11-16 : les liens « Aperçu coureur » et « Aperçu accompagnateur » ont été retirés de l’en-tête organisateur ; « Voir le Livret coureur » et « Télécharger le QR » restent disponibles.

## Page de création d’événement (2026-11-22)

La page `/organizers` s’adresse aux organisateurs avec « vous », propose « Créer un compte » comme action principale pour un visiteur non connecté et rappelle que la création est gratuite, le paiement n’intervenant qu’à la publication du livret (dès le prix de l’offre Essentiel). Texte uniquement : le flux de création, l’accès propriétaire et la publication ne changent pas.

## Administration : facturation (2026-11-23)

Les factures, virements et règlements se font dans **Ventes & facturation** (`/admin/billing`) : registre de toutes les ventes, « Nouvelle facture », « Enregistrer un virement », et pour chaque ligne télécharger, régénérer, marquer réglée ou rectifier. Dans Organisateurs, chaque édition affiche un résumé et le lien « Voir dans Ventes & facturation ». Sur `/organizer`, l’admin n’a plus de bouton « Offrir une offre partenaire » : le lien « Gérer le pack dans l’admin » ouvre l’édition dans Organisateurs, où « Gérer le pack et les accès » (origine Offert comprise) reste la seule façon d’attribuer un pack. Depuis le lot 5 de la console (2026-11-23), ce bouton ouvre la fiche de l’édition (panneau latéral, `?edition=<id>`) sur l’onglet « Pack & modules », avec les mêmes champs ; la fiche regroupe aussi le résumé, la facturation, les demandes et l’activité de l’édition.


## Course terrain touch (2026-11-26)

`OrganizerDashboard.tsx` mounts the display-only `CourseTerrainBlock` under the format GPX panel (terrain correction through `/api/organizer/races/<raceId>/terrain`). No change to this document's subject; see [Organizer Race Management](../03-business-rules/organizer-race-management.md#course-terrain-correction-2026-11-26).

## Programme & animations (2026-12-17)

La section **Services** de l'événement commence par une timeline « Programme & animations » : animations, concerts, courses enfants, briefing, village… Chaque créneau a un type, un titre, une date, une heure de début (obligatoire), une heure de fin, un lieu et une description facultatifs. Les créneaux sont triés par jour puis par heure, un clic ouvre leur détail, « + Ajouter un créneau » ouvre un brouillon à enregistrer. Les données vont dans `race_events.organizer_details.programme` (60 créneaux maximum, schéma `organizerProgrammeItemSchema`), enregistrées avec les autres informations de l'événement, et alimentent la timeline du Livret supporter (`lib/supporter-guide.ts`), qui ignore un créneau sans titre ou sans heure de début. Jusqu'ici seul l'import assisté remplissait ce champ. La recherche de paramètre trouve « Programme & animations ».

GPX download (2026-12-21): `races.organizer_details.gpxDisplay.allowDownload` (default `false`, organizer switch beside the route/profile switches) only adds or removes the public GPX download icon of `/courses/[slug]` and the web Livret (`PublicRaceDetail.gpxDownloadUrl`, `GET /api/race-catalog/[id]/gpx/download`, 404 when not allowed). No schema, RLS, visibility or publication change for this table or flow.

## Organizer dashboard loading and saving (2026-12-24)

<!-- NEEDS REVIEW: 2026-12-24 — this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

The dashboard and its event-detail read were reorganized (same requests, permissions and fields), see [Organizer Race Management](../03-business-rules/organizer-race-management.md#data-safety-of-the-dashboard-saves-2026-12-24). No change to this document's subject.

## Organizer accessibility fixes (2026-12-26)

<!-- NEEDS REVIEW: 2026-12-26 — this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

Presentation only (loading and error states, field labels, contrast), see [Organizer Race Management](../03-business-rules/organizer-race-management.md#loading-states-and-field-labels-2026-12-26). No change to this document's subject.

## Organizer checklist and actions menu (2026-12-26)

<!-- NEEDS REVIEW: 2026-12-26 — this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

La checklist « À faire » ne compte que le minimum requis : les informations de l’événement et au moins un format complet. Les autres sections à remplir sont proposées à part, sous « Pour enrichir ton Livret ». Dans le menu « Actions », la suppression d’une édition ou d’un événement se trouve sous « Supprimer… ».

## Organizer mobile header and touch targets (2026-12-26)

<!-- NEEDS REVIEW: 2026-12-26 — this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

Sur téléphone, le bouton de publication affiche « Publier (n) ». « Télécharger le QR » et « Gérer les sections » se trouvent dans le menu « Actions ». Dans « À faire », chaque section requise incomplète indique les champs à compléter.
