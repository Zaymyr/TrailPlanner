---
title: Admin console redesign (audit and target structure)
# GPX D+/D- recompute (2026-12-21): new audited action `maintenance.gpx-elevation-recompute` (« Recalcul du D+/D- des GPX », family maintenance, important) declared in `lib/admin-audit.ts`; its `after` holds every changed race with previous and new D+/D-.
# GPX D+/D- recompute (2026-12-21): /admin/system/maintenance gains « Recalculer le D+/D- des GPX » (MaintenancePanel `GpxElevationCard`) on `POST /api/admin/race-catalog/gpx-elevation-recompute` (lib/gpx-elevation-recompute.ts): dry run then real run by batches of 20 races ordered by id, re-parses each private `race-gpx` object with `parseGpx` and patches only `elevation_gain_m` / `elevation_loss_m` when they differ by 1 m or more; real runs are audited (`maintenance.gpx-elevation-recompute`) with previous values; frozen Livret versions and saved plans are untouched.
scope: decision
last_verified: 2026-12-21
# Self-hosted fonts (2026-12-13): Bricolage Grotesque and JetBrains Mono now come from `apps/web/fonts/brand-fonts.ts` (`next/font/local`, variable woff2 committed in the repo) instead of `next/font/google`; same CSS variables, no visual change, the build no longer downloads from Google Fonts.
ai_priority: medium
related_files:
  - apps/web/lib/admin-renders.ts
  - apps/web/lib/admin-renders.test.ts
  - apps/web/lib/admin-renders-server.ts
  - apps/web/app/api/admin/renders/route.ts
  - apps/web/app/api/admin/renders/route.test.ts
  - apps/web/app/admin/_components/renders/RendersQueue.tsx
  - apps/web/app/admin/_components/renders/RenderDrawer.tsx
  - apps/web/app/admin/_components/renders/RenderDrawer.test.ts
  - apps/web/app/admin/_components/renders/useAdminRenders.ts
  - apps/web/app/admin/content/renders/page.tsx
  - apps/web/app/admin/video-generator/studio-draft.ts
  - apps/web/lib/admin-billing.ts
  - apps/web/app/admin/billing/page.tsx
  - apps/web/app/admin/_components/billing/BillingRegister.tsx
  - apps/web/app/admin/layout.tsx
  - apps/web/app/admin/page.tsx
  - apps/web/app/admin/admin-routes.ts
  - apps/web/app/admin/admin-redirects.ts
  - apps/web/app/admin/_components/shell/AdminShell.tsx
  - apps/web/app/admin/_components/pages/AdminOverviewPage.tsx
  - apps/web/app/admin/inbox/page.tsx
  - apps/web/lib/admin-overview.ts
  - apps/web/lib/admin-inbox.ts
  - apps/web/lib/admin-system-health.ts
  - apps/web/lib/admin-audit.ts
  - apps/web/lib/admin-audit.test.ts
  - apps/web/lib/admin-audit-log.ts
  - apps/web/lib/admin-audit-log.test.ts
  - apps/web/lib/admin-audit-server.ts
  - apps/web/app/api/admin/audit/route.ts
  - apps/web/app/api/admin/audit/route.test.ts
  - apps/web/app/admin/system/audit/page.tsx
  - apps/web/app/admin/_components/audit/AuditLog.tsx
  - apps/web/app/admin/_components/audit/AuditEntryDrawer.tsx
  - supabase/migrations/20261123120000_admin_audit_log.sql
  - supabase/tests/admin_audit_log_checks.sql
  - apps/web/app/admin/system/maintenance/page.tsx
---

# Console d'administration : audit et structure cible (2026-11-22)

**Statut : validé par le mainteneur le 2026-11-22**, mis en œuvre par lots 0 à 7 sur la branche `dev/admin-console` (une PR). **Les 8 lots sont livrés** ; la section « Avancement » ci-dessous les détaille, suivie de la table finale des routes, des écarts restants et de ce qui part au merge.

Base : lecture du code (`apps/web/app/admin`, `apps/web/app/api/admin`, surfaces admin hors `/admin`, mobile). Maquette du dashboard : `docs/08-decisions/assets/2026-11-22-admin-dashboard-mockup.html` (valeurs fictives).

## 1. Constat en une phrase

L'admin a grandi par empilement : **3 pages, 9 onglets sans URL, 7 onglets avec URL, ~50 routes API, 6 surfaces admin cachées hors de /admin**, et aucune vue d'ensemble de « ce qui se passe » ni de « ce qui m'attend ».

## 2. Inventaire (ce qui existe aujourd'hui)

### `/admin` — 9 onglets (état local, **pas de lien direct possible**)

| Onglet | Ce qu'on y fait | Taille |
|---|---|---|
| Catalogue produits | Import JSON, liste, en ligne/brouillon/archive, édition | 603 l. |
| Utilisateurs | Liste/recherche/filtres, rôles, Premium (accorder/révoquer), détails, envoyer un message, courbe 30 j | 960 l. |
| Messagerie | Sous-onglets Bugs, Feedback, Demandes de course (+ démos organisateurs), Questionnaires | ~1 200 l. |
| Templates sociaux | Carrousel manuel de 4 PNG à partir d'un de vos plans | ~1 750 l. |
| Catalogue de courses | Création (manuelle, UTMB, Trace de Trail), édition course/événement, GPX, ravitos, images, suppression | **2 348 l.** |
| Organisateurs | 2 sous-onglets : « Publier le livret » (catalogue des modules offerts, demandes de publication, nouvelles éditions, droits par édition + pack + factures + virements) et « Accès » (claims, associer, révoquer) | **1 918 l.** |
| Preuves sociales | Témoignages + stats PostHog, publication sur /organisateurs | 429 l. |
| Liens partenaires | Booking, Decathlon | 198 l. |
| Croissance & Utilisateurs | KPI, courbes, alertes, revenus, funnel, organisateurs à relancer (lecture seule) | 220 l. |

### `/admin/publications` — 7 onglets (`?onglet=`)
Agenda (à surveiller + calendrier), Reels, Carrousels, Survols, GPX à traiter, Publiées, Paramètres (compte Instagram, automatisations).

### `/admin/video-generator` — studio
Choix course, carte 3D, narration IA, voix (pool), export navigateur, rendu en arrière-plan, légende Instagram, composition.

### Admin caché hors `/admin`
- `/profile` (web) et profil mobile : simulation des droits coureur (Réel / Gratuit / Premium) — 2 interfaces pour la même fonction.
- `/race-planner` : créer une course du catalogue, envoyer un GPX.
- `/organizer` : l'admin voit tous les événements, peut **offrir une offre partenaire** (2ᵉ mécanisme d'attribution de pack) et importer depuis un site.
- Mobile : éditer/supprimer n'importe quel produit, aperçu de l'annonce 1.0, infos OTA.

### Routes API sans aucun écran
`organizer-payments` (enregistrer un virement), `premium` GET/PATCH, `racebook-publications/backfill` et `/cleanup`, `resend/sync`, `race-catalog/betrail-import` (scripts). Les 9 crons n'ont aucun suivi visible.

## 3. Problèmes (classés par impact)

1. **Pas de tableau de bord.** « Croissance » est le dernier onglet, lecture seule, sans santé technique ni travail en attente.
2. **Le travail à faire est éparpillé** : badges Messagerie (bugs, feedback, demandes de course + démos fusionnées), demandes organisateurs comptées seulement dans le texte d'une carte, Agenda Publications, GPX à traiter, survols, organisateurs à relancer. Aucun total, aucune file unique.
3. **Rien n'est partageable** : les onglets de `/admin` n'ont pas d'URL ; impossible d'envoyer « va voir cette demande ».
4. **Mêmes objets, plusieurs endroits** :
   - Rendus vidéo : 3 listes (studio, Publications › Reels, Agenda) + le sélecteur « Nouveau brouillon ».
   - Légende Instagram : studio (copier) et Publications (brouillon).
   - Carrousels : « Templates sociaux » (manuel) et Publications › Carrousels (auto), sans lien.
   - Pack organisateur : « Gérer le pack » (admin) et « Offrir une offre partenaire » (/organizer), 2 routes d'action.
   - Factures : factures manuelles + factures de virement dans la même ligne d'édition ; KPI revenus ailleurs.
   - Écrire à un utilisateur : 4 points d'entrée (utilisateurs, feedback, demandes de course, questionnaires).
   - Recherche d'utilisateur : 3 backends différents.
   - Données de course : éditées dans Catalogue, diagnostiquées dans « GPX à traiter » **sans lien vers l'édition**, dans le studio et sur /race-planner.
5. **Écrans géants** : 3 composants > 1 900 lignes, dialogues dans des dialogues (pack + facture + virement).
6. **Pas de briques UI admin** : pas de Badge/Statut, Switch, Select, Drawer, Table de données ; chaque écran refait les siennes (styles et comportements différents).
7. **Système invisible** : crons, envois d'e-mails, quotas Instagram, files de rendu, mode simulation — aucun écran ne dit « tout va bien » ou « ça casse depuis 3 h ».
8. **Incohérences** : onglet « Croissance & Utilisateurs » titré « Croissance & activation » ; textes i18n de croissance inutilisés ; courbe de croissance chargée deux fois.

## 4. Structure proposée : une console à barre latérale

Principe : **un domaine = une entrée**, chaque vue a son URL, la liste reste à gauche et le détail s'ouvre dans un panneau latéral (pas de modale empilée), et une **file « À traiter » unique** alimente le dashboard.

```
Pace Yourself · Admin                      [⌘K Rechercher…]  [● Instagram : simulation]  [🔔 12]
├─ Vue d'ensemble                /admin
├─ À traiter (12)                /admin/inbox          ← file unique, filtres par type
│
├─ PILOTAGE
│  ├─ Analytique                 /admin/analytics      ← croissance, funnel, revenus, organisateurs
│  └─ Ventes & facturation       /admin/billing        ← registre unique : Stripe, virements,
│                                                         factures, remboursements, survols
├─ CLIENTS
│  ├─ Coureurs                   /admin/runners        ← liste + fiche (plans, Premium, messages)
│  └─ Organisateurs              /admin/organizers     ← comptes & accès · éditions & packs ·
│                                                         démos & relances · preuves sociales
├─ CATALOGUE
│  ├─ Courses & événements       /admin/catalog/races  ← + onglet « Qualité des données »
│  ├─ Produits nutrition         /admin/catalog/products
│  └─ Liens partenaires          /admin/catalog/partners
│
├─ CONTENUS
│  ├─ Calendrier                 /admin/content        ← agenda + calendrier éditorial
│  ├─ Studio vidéo               /admin/content/studio
│  ├─ La course du lundi         /admin/content/course-du-lundi ← reel en chapitres, sans GPX (2026-12-06)
│  ├─ Publications               /admin/content/posts  ← reels, carrousels, publiées (filtres)
│  ├─ Rendus                     /admin/content/renders← UNE seule file de rendus
│  └─ Vidéos de survol           /admin/content/flyovers
│
├─ COMMUNICATION
│  ├─ Messages & notifications   /admin/messaging      ← historique + nouveau message
│  └─ Questionnaires             /admin/messaging/surveys
│
└─ SYSTÈME
   ├─ Automatisations            /admin/system/automation ← reels, carrousels, crons (dernier
   │                                                        passage, échecs), interrupteurs
   ├─ Intégrations               /admin/system/integrations← Instagram, Stripe, Resend, GCP, Mapbox
   ├─ Maintenance                /admin/system/maintenance ← backfill livrets, nettoyage, sync
   │                                                        Resend, imports Betrail (APIs sans écran)
   └─ Journal                    /admin/system/audit       ← qui a fait quoi (nouveau)
```

### Ce que deviennent les écrans actuels

| Aujourd'hui | Demain |
|---|---|
| Croissance & Utilisateurs | Vue d'ensemble (synthèse) + Analytique (détail) |
| Utilisateurs | Coureurs (fiche en panneau latéral : plans, Premium, messages, activité) |
| Messagerie › Bugs / Feedback / Demandes | À traiter (file unique) ; historique dans Communication |
| Messagerie › Questionnaires | Communication › Questionnaires |
| Organisateurs (2 sous-onglets, 1 918 l.) | Organisateurs › Comptes & accès / Éditions & packs ; la facturation part dans Ventes & facturation |
| « Offrir une offre partenaire » (/organizer) | Supprimé : une seule action « Gérer le pack » |
| Preuves sociales | Organisateurs › Preuves sociales |
| Catalogue de courses + GPX à traiter | Catalogue › Courses (onglet Qualité, chaque ligne ouvre l'édition) |
| Catalogue produits, Liens partenaires | Catalogue |
| Templates sociaux | Contenus › Publications › « Carrousel manuel » |
| /admin/publications (7 onglets) | Contenus (Calendrier, Publications, Rendus, Survols) ; Paramètres → Système |
| /admin/video-generator | Contenus › Studio vidéo (son panneau « Rendus » renvoie vers la file unique) |
| Simulation des droits (/profile, mobile) | Bandeau global « Mode test » dans la barre du haut (le mobile garde son raccourci) |

## 5. Le dashboard (« Vue d'ensemble »)

Inspirations : Stripe Dashboard, Linear, Vercel, PostHog, Shopify Admin. Règle : **en 5 secondes, savoir si tout va bien, ce qui a bougé, et ce qui m'attend.**

1. **Barre de période** (Aujourd'hui · 7 j · 30 j · Personnalisé) + comparaison automatique à la période précédente.
2. **6 indicateurs** avec valeur, écart vs période précédente (flèche colorée) et mini-courbe : Coureurs actifs, Nouveaux comptes, Plans créés, Revenus nets, Premium actifs, Livrets publiés.
3. **À traiter** (gauche) : compteur par type, les 5 plus anciens avec leur âge (« depuis 3 j »), bouton d'action directe.
4. **Santé** (droite) : un voyant par système (crons, rendus, Instagram + quota, e-mails, paiements/webhook), « dernier passage il y a 4 min », et le **mode** (simulation Instagram, simulation de droits).
5. **Activité** : courbe 30 j (comptes, actifs, plans) + **funnel** inscription → plan → Premium.
6. **Revenus par source** : coureurs (plans, abonnements), organisateurs (packs), survols — encaissé, remboursé.
7. **Les 7 prochains jours** : publications programmées, courses des organisateurs clients, rendus planifiés.
8. **Fil d'activité** : derniers événements (paiement, inscription, claim, commande, échec) cliquables.

## 6. Règles UX/UI de la console

- **Chaque vue a une URL** (onglets, filtres, élément ouvert) : partageable et compatible bouton retour.
- **Liste + panneau de détail** (drawer à droite) à la place des modales ; actions principales en haut du panneau.
- **Table de données unique** : recherche, filtres en chips, tri, pagination, sélection multiple et actions groupées, état vide avec action.
- **Statuts normalisés** : un seul composant `StatusBadge` (couleur et libellé par statut), mêmes verbes partout (Approuver, Refuser, Relancer, Annuler).
- **Palette de commandes ⌘K** : aller à une course, un utilisateur, un événement, une commande ; actions rapides.
- **Confirmation proportionnée** : annulable (toast « Annuler ») pour les actions légères, dialogue explicite pour l'irréversible (supprimer, rembourser, publier sans relecture).
- **Mode simulation visible en permanence** (bandeau) dès qu'Instagram est en simulation ou qu'une simulation de droits est active.
- **Journal d'audit** de toutes les actions admin (qui, quoi, quand, avant/après).
- **Responsive** : barre latérale repliable, tables qui passent en cartes sur mobile ; thème clair/sombre ; dates relatives + absolues au survol.
- **Primitives à créer dans `components/ui`** : AdminShell (sidebar + topbar), StatusBadge, Switch, Select, Drawer, DataTable, KpiTile (avec sparkline), EmptyState, CommandPalette, Toast.

## 7. Plan de mise en œuvre (par lots livrables)

| Lot | Contenu | Effort |
|---|---|---|
| 0 · Gains rapides | URL sur les onglets de /admin ; lien « Corriger » dans GPX à traiter ; compteurs organisateurs dans l'inbox ; libellé Croissance ; 1 seul chargement de la courbe | 0,5 j |
| 1 · Coque | AdminShell (sidebar, topbar, ⌘K, bandeau simulation) + primitives ; écrans actuels déplacés **sans changement** sous les nouvelles URL (redirections depuis les anciennes) | 2 j |
| 2 · Vue d'ensemble + À traiter | Route d'agrégation `/api/admin/overview` (réutilise growth, inbox-counts, render-activity, race-data-gaps, organizer-claims, flyover-orders, social-posts, instagram) ; file unique | 2–3 j |
| 3 · Santé système | Lecture des derniers passages pg_cron (`cron.job_run_details` via RPC service), échecs d'e-mails, quotas ; page Automatisations + Intégrations + Maintenance (boutons pour les APIs sans écran) | 2 j |
| 4 · Ventes & facturation | Registre unique (Stripe coureurs, abonnements, packs, virements, factures, survols, remboursements) ; sortir la facturation de l'onglet Organisateurs | 3 j |
| 5 · Fiches clients | Coureur et Organisateur en panneau latéral (tout l'historique au même endroit), découpe des composants géants | 3 j |
| 6 · Contenus | File de rendus unique, studio relié, carrousel manuel dans Publications | 2 j |
| 7 · Journal d'audit | Table `admin_audit_log` + écriture dans chaque route admin | 1–2 j |

Chaque lot = une PR, sans casser l'existant (anciennes URL redirigées).

## Avancement

| Lot | État | Notes |
|---|---|---|
| 0 | fait | Onglets de `/admin` et sous-onglets Messagerie / Organisateurs pilotés par `?onglet=` / `?vue=` (`admin-tabs.ts`) ; `?onglet=courses&course=<id>` ouvre l'édition, lien « Corriger » dans GPX à traiter ; `inbox-counts` sépare demandes de course et démos et ajoute claims, publications et nouvelles éditions (badges sur Organisateurs et la Messagerie, nouvel onglet « Démos organisateurs ») ; onglet renommé « Croissance », courbe partagée (même clé react-query, Croissance s'ouvre sur 30 j). Écart : `t.admin.growth.*` partiellement inutilisé, non supprimé. |
| 1 | fait | Coque `AdminShell` (`_components/shell/`) montée par `layout.tsx` après la vérification serveur inchangée : barre latérale (`ADMIN_NAV` de `admin-routes.ts`, groupes du §4, élément actif, compteurs « À traiter » = messages + organisateurs et Organisateurs), tiroir sous `lg`, barre du haut (fil d’Ariane, ⌘K, pastilles « Instagram : simulation » et « Droits : Gratuit/Premium », cloche vers `/admin/inbox`), polices Bricolage Grotesque / JetBrains Mono. `RootChrome` laisse `/admin` en autonome (plus de double en-tête ; le lien « Admin » du site est inchangé). Primitives `components/ui` : `StatusBadge`, `Switch`, `Select`, `Drawer`, `EmptyState`, `KpiTile` (+ `kpi-delta.ts`), `Toast`, `CommandPalette` (+ `command-palette-filter.ts`), `focus-trap.ts`. Page Publications découpée en `usePublicationsWorkspace` (mêmes clés de requête) + `PublicationViews.tsx` ; studio déplacé dans `VideoGeneratorStudio.tsx` (les modules de `video-generator/` ne bougent pas). Redirections `admin-redirects.ts` (testées) depuis `/admin?onglet=`, `/admin/publications?onglet=`, `/admin/video-generator`. Routes : voir le tableau ci-dessous. Écarts : `/admin` montre la section Croissance (dashboard au lot 2) ; « Qualité des données » est un onglet de `/admin/catalog/races` (pas une carte à côté de la liste) ; `/admin/messaging` est un renvoi vers Coureurs ; le Toast et les autres primitives ne sont encore utilisés que par la coque. |
| 2 | fait | `GET /api/admin/overview` (`lib/admin-overview.ts` pur + schéma Zod partagé, `lib/admin-overview-server.ts`) : KPI de la période et de la période précédente (mêmes durées, jours de Paris), courbe 30 j, funnel coureurs (comptes → fenêtre 24 h écoulée → premier plan en 24 h) et organisateurs (celui de la fonction growth), revenus par source (organisateurs = `netRevenueMinor` TTC, survols = commandes payées de la période, coureurs « non suivi » : aucun montant stocké), 7 prochains jours (posts programmés, créneaux reels/carrousels prévus, éditions des événements ayant un organisateur), santé (Instagram : identifiants, simulation, quota, échecs ; automatisations ; rendus 24 h ; survols en cours/échecs/retard > 24 h ; crons, e-mails et webhook Stripe affichés « suivi au lot 3 » sans valeur), activité récente (paiements organisateurs, commandes de survol, rendus terminés/échoués, posts publiés, comptes du jour). Chaque bloc est `ok`/`error` indépendamment. Appel RPC extrait dans `lib/admin-growth.ts` (contrat de `/api/admin/growth` inchangé). Page `/admin` fidèle à la maquette (période dans `?periode=`, squelettes, vides et erreurs par carte, infobulle au survol de la courbe via `TimeSeriesLineChart` `interactive`). File unique `GET /api/admin/inbox` (`lib/admin-inbox.ts` pur et testé : mapping, âge, seuils de retard par type, tri, filtres ; `lib/admin-inbox-server.ts`) et page `/admin/inbox` : onglet « File » (puces `?filtre=`, recherche `?recherche=`) et « Traiter les messages » (`?vue=`, Messagerie existante). `inbox-counts` + `inboxTotals` comptent aussi survols en échec, posts en échec, brouillons et rendus échoués 24 h (mêmes filtres que la file). Écarts : « Données de course » (reel encore possible, GPX manquant) est dans la file mais hors compteur (calcul trop lourd pour le badge) ; revenus en TTC (montants stockés), pas HT ; visiteurs du planner (PostHog) absents du funnel ; la salutation n’a pas de prénom (aucun nom en session) ; `/admin?onglet=messagerie` redirige vers `/admin/inbox?vue=bugs`. |
| 3 | fait | Migration `20261123090000_admin_system_health.sql` (non appliquée sur la base distante, elle part avec le merge) : `admin_cron_job_status()` (un job par ligne : planification, actif, dernier passage début/fin/statut/message tronqué à 300 caractères, passages et échecs 24 h ; jamais la commande, qui contient un secret pour 2 jobs) et `admin_pg_net_response_summary()` (réponses pg_net, erreurs, dernière erreur), `SECURITY DEFINER`, `search_path` vide, service role seulement ; table `transactional_email_log` (RLS sans politique) écrite en best-effort par `lib/resend.ts` (`recordTransactionalEmail`, catégorie = paramètre `category` ou clé d’idempotence sans ses id, destinataire masqué `fa***@gmail.com`, aucun contenu, délai max 2,5 s, jamais d’échec de l’envoi), purgée après 90 j par le job pg_cron `transactional-email-log-purge` ; contrôle `supabase/tests/admin_system_health_checks.sql`. `lib/admin-system-health.ts` (pur, testé) : période et libellé français des expressions cron (heures converties en heure de Paris), catalogue des tâches, crons Vercel (`VERCEL_CRONS`, synchronisés avec `vercel.json` par un test, statut « Jamais appelée par Vercel »), seuils (échec si le dernier passage a échoué ; en retard au-delà de 2 périodes ou passage bloqué au-delà de max(2 périodes, 15 min) ; avertissement si échecs 24 h ; e-mails en erreur si Resend absent ou si le dernier envoi de 24 h a échoué ; paiements en erreur si clés Stripe absentes ou événement du journal coureur non traité après 15 min sur 7 j, avertissement si paiement organisateur Stripe en échec ou contesté sur 7 j). `loadSystemHealth` remplace `UNTRACKED_SYSTEMS` dans `loadAdminOverview`, alimente la file (type « Système », `?filtre=systeme`, compté, une ligne par tâche en panne + e-mails + paiements) et `inbox-counts` (`systemIncidents`). Pages : Automatisations (tableau des tâches au-dessus des interrupteurs), Intégrations (cartes Stripe, Resend, Google Cloud, Mapbox, ElevenLabs, Anthropic, OpenAI : présent/absent, jamais de valeur ; derniers e-mails, événements Stripe, rendus), Maintenance (relance d’une tâche pg_net via `POST /api/admin/system/cron-run` qui appelle le handler en mémoire avec `CRON_SECRET` ; synchro Resend en simulation puis réelle page par page ; rattrapage et nettoyage des livrets ; commande Betrail affichée). Écarts : pas de code HTTP par tâche (pg_net ne garde ni l’URL ni la tâche ; résumé global affiché) ; « succeeded » d’une tâche pg_net veut dire « requête partie » ; `processing_error` n’est jamais écrit par le webhook aujourd’hui (seul le « non traité après 15 min » détecte une panne) ; les rappels push (Edge Function) et les crons Vercel ne sont pas relançables ; `cron.job_run_details` n’est pas purgé ; OpenAI ajouté aux intégrations (import organisateur). Suivi 2026-11-26 : le catalogue `SCHEDULED_TASKS` nomme aussi la tâche pg_cron `course-terrain` (« Terrain des parcours », [Course Terrain](../03-business-rules/course-terrain.md)), sans relance manuelle pour l’instant. |
| 4 | fait | Page `/admin/billing` (`BillingRegister`) : 4 `KpiTile` de la période, puces période / source / statut et recherche dans l’URL (`?periode\|du\|au`, `?source`, `?statut`, `?recherche`, `?edition`, `?page`, `?ligne` = ligne ouverte), table (cartes sous `md`), panneau `Drawer` avec les actions existantes (télécharger la facture — route admin pour les factures manuelles, route organisateur, admin autorisé, pour les paiements et factures Stripe —, régénérer le PDF, marquer réglée avec date et référence, rectifier, générer ou téléverser la facture d’un virement, liens Stripe / fiche de l’édition / commandes de survol), export CSV de la vue filtrée (`;`, en-têtes français, virgule décimale, BOM, cellules « formule » neutralisées). « Nouvelle facture » ouvre `OrganizerInvoiceDialog` (extrait d’`AdminOrganizerClaimsTab`, même comportement, sélecteur d’édition quand il n’y en a pas) ; « Enregistrer un virement » (`BankTransferDialog`) est enfin l’écran de `POST /api/admin/organizer-payments` (contrat inchangé : prix du pack calculé par la route, TVA 0, facture et droit dans la même transaction) ; « Générer une facture » d’un virement historique : `HistoricalInvoiceDialog`. Registre : `GET /api/admin/billing` (`authorizeVideoAdmin`, read-only; `lib/admin-billing.ts` pure and tested, `lib/admin-billing-server.ts`) merges one line per transaction, newest first: organizer packs of `organizer_edition_payments` (Stripe and bank transfers; abandoned `expired` Stripe attempts left out), manual invoices of `organizer_invoices` (réglée / à régler / en retard / offert / remplacée), paid, cancelled-after-payment or refunded `flyover_video_orders`, and the runner ledgers `runner_plan_unlocks`, `runner_subscription_accounts` and `runner_support_purchases`, which stored no amount (« montant non suivi », counted but never summed) — superseded on 2026-11-23, see « Montants des ventes coureurs » below. Each line has a normalised status (`StatusBadge`: payé, en attente, échoué, remboursé, contesté, réglée, à régler, offert, plus remplacée and révoqué), a means (Stripe, virement, offert, store), its known HT / TVA / TTC (packs: stored values; manual invoices: VAT-exempt, TTC = net; flyovers: TTC only), a Stripe dashboard link when an id allows it without secret (`pi_`, `in_`, `sub_`…) and the actions of its type. Query `?periode=mois\|mois-precedent\|30j\|annee\|tout` (default: current year) or `?du&au` (Paris days), `?source=packs,factures,survols,coureurs`, `?statut=`, `?recherche=` (server-side, also on the full runner e-mail resolved through the Auth admin API, masked `ca***@gmail.com` in every response), `?edition=<id>` (organizer sources only), `?page=` (50 lines), `?export=1` (every match, 5 000 max). The KPI (encaissé net, remboursé and contesté, à encaisser = unsettled invoices + bank transfers waiting, transactions) apply the period, sources, edition and search, not the status filter. Each source is settled on its own; the Stripe webhook line comes from the lot 3 `loadPaymentActivity`. `GET /api/admin/billing/editions` feeds the edition pickers. Data API helpers shared with the health loader moved to `lib/admin-service-rest.ts`. Organisateurs : les cartes factures / virements par édition sont remplacées par `EditionBillingSummary` (compteurs + « Voir dans Ventes & facturation → » sur `?periode=tout&edition=<id>`) ; « Gérer le pack et les accès » garde pack, origine et modules offerts, son bloc virement (désactivé depuis le 2026-11-09) est retiré ; `?edition=<id>` filtre la liste sur l’édition. `/organizer` : « Offrir une offre partenaire » (2ᵉ mécanisme d’attribution, PATCH `setEditionTier`) remplacé, pour l’admin, par le lien « Gérer le pack dans l’admin » vers `/admin/organizers?edition=<id>` ; l’action API `setEditionTier` reste pour compatibilité, sans écran. Santé : la ligne et l’élément « Paiements » de la file pointent vers `/admin/billing` (la bannière du registre renvoie vers Intégrations pour le webhook) ; fil d’activité : un paiement ouvre le registre filtré sur son édition ; carte Intégrations › Stripe : lien « Registre des ventes ». Écarts : deux statuts en plus de la liste (remplacée, révoqué) ; les achats coureurs n’avaient pas de montant (remplacé le 2026-11-23, voir « Montants des ventes coureurs ») ; HT et TVA des survols inconnus (TVA Stripe non stockée) ; une facture manuelle est datée de son émission (son règlement est dans la précision) ; les commandes de survol payées avec le coupon interne à 100 % comptent leur prix catalogue (rien en base ne les distingue) ; l’« encaissé » du registre (TTC par ligne, factures réglées comprises) peut différer des revenus organisateurs de la vue d’ensemble (RPC growth) ; un abonnement est une ligne par compte d’abonnement, pas par renouvellement ; recherche coureur limitée aux 300 premiers comptes de la période (au-delà, libellé « Compte coureur »). |
| 5 | fait | **Coureurs** : la table garde recherche, filtres de colonne, tri et pagination, désormais tous dans l’URL (`runners/runner-url.ts`, testé : `?recherche`, `?email`, `?role=coureur|admin`, `?cree_du|cree_au|actif_du|actif_au`, `?tri`, `?ordre`, `?page`) ; cartes sous `md`. Une ligne ouvre la **fiche coureur** (`Drawer`, `?coureur=<userId>&fiche=resume|acces|messages|retours`) alimentée par la nouvelle route `GET /api/admin/users/[id]` (`authorizeVideoAdmin`, lecture seule, 404 si compte inconnu, chaque source secondaire réglée seule et listée dans `unavailable`, jamais d’e-mail dans les logs ; `lib/admin-runner-profile.ts` pur et testé) : Résumé (identité, rôles, création, dernière activité, connexions, onboarding, 5 derniers plans), Accès (statut Premium dans l’ordre de résolution, abonnement, essai, **toutes** les attributions actives/programmées/terminées avec Accorder / **Modifier** — premier écran de `PATCH /api/admin/premium` — / Révoquer ; achats coureurs via `normalizeRunner*` + lien registre), Messages (50 derniers `user_notifications`, canaux, lu/non lu, « Envoyer un message »), Retours (bugs, retours, demandes de course + lien vers la file). Les dialogues « Voir détails » et « Accorder Premium » du tableau sont remplacés par la fiche (`PremiumGrantDialog` ouvert depuis le panneau). **Communication** : `/admin/messaging` = historique (`GET /api/admin/user-notifications`, `lib/admin-messages.ts` pur et testé) ; toutes les lignes de `user_notifications` sont d’origine admin (`created_by` = l’admin), le type les distingue (message, réponse à une demande de course, questionnaire) ; recherche titre/texte, puces de type, filtre destinataire, pagination dans l’URL ; « Nouveau message » choisit le coureur via `GET /api/admin/users?search=` puis ouvre `AdminNotificationDialog`, seul composant d’envoi (Coureurs, fiche, historique : `sendAdminUserNotification`). **Organisateurs** : `AdminOrganizerClaimsTab` (1 356 → 93 l.) orchestre `_components/organizers/` (catalogue des modules, demandes en attente, droits par édition, associer, accès actifs, `useOrganizerAdminData`) ; une édition ouvre sa **fiche** (`?edition=<id>&fiche=resume|pack|facturation|demandes|activite`, `?edition=` des liens du lot 4 filtre toujours la liste) : Résumé (membres, livret par format, liens espace organisateur `/organizer?eventId=` et page publique via le nouveau `editionSlug` de `GET /api/admin/event-publication-requests`), Pack & modules (l’ancien dialogue, mêmes champs et appels), Facturation (`EditionBillingSummary`, derniers paiements/factures, dialogues facture et virement), Demandes (mêmes actions que la liste), Activité (statistiques déjà enregistrées par Preuves sociales). **Catalogue** : `AdminRaceCatalogSection` (2 348 → 315 l.) garde requête, actions de ligne, recherche et `?course=` ; liste et tous les dialogues dans `_components/catalog/` sans changement de comportement (`race-catalog-model.ts` testé). Commun : `DrawerTabs` (onglets ARIA d’un panneau). Shim react-query : `prefetchQuery`, plus de rejet non géré quand une `queryFn` ou une mutation échoue (testé). `getServiceResponse` dans `admin-service-rest.ts`, utilisé par les loaders overview et inbox. Écarts : les rôles ne se modifient que dans la table desktop (pas dans les cartes mobiles ni la fiche) ; la recherche de l’historique porte sur le titre et le texte, pas sur l’e-mail du destinataire (filtre `?destinataire=` depuis la fiche) ; la fiche n’affiche « période d’activité » et « produits favoris » que si la ligne est sur la page courante de la liste ; le tableau perd son bouton « Révoquer » (dans la fiche, avec confirmation) ; Activité = instantané de la dernière actualisation des preuves sociales, aucune requête PostHog en direct ; les paramètres d’URL inconnus de `/admin/runners` sont retirés à la première écriture. |
| 6 | fait | **Rendus** (`/admin/content/renders`, `RendersQueue`) : une seule liste de tous les rendus, `GET /api/admin/renders` (`authorizeVideoAdmin`, lecture seule ; `lib/admin-renders.ts` pur et testé, `lib/admin-renders-server.ts`) qui fusionne `video_render_jobs` et `carousel_render_jobs` (300 plus récents par source) avec type déduit (survol = `flyover_order_id`, automatique = lien `reel_automation_items.render_job_id`, sinon manuel ; carrousel), statut normalisé (en attente / en cours / terminé / échec), progression, durée, origine (élément du plan, commande de survol, fiche de la course) et publication liée, rendus silencieux passés en échec comme `render-activity`, MP4 signé 1 h pour les reels terminés de la page. Filtres `?periode=24h\|7j\|30j\|tout`, `?type=`, `?statut=actif\|termine\|echec`, `?page=` ; fiche latérale `?rendu=<id>` (téléchargement, liens, Supprimer confirmé dans le panneau via la route DELETE existante) ; rafraîchissement 5 s si un rendu est actif, 60 s sinon. Le panneau du studio garde son fonctionnement et ajoute « Voir tous les rendus → », « Voir dans la file » et « Voir le brouillon » (`GET render-jobs` renvoie en plus `raceId` et `post`) ; les cartes de Reels et Carrousels sont des résumés (actifs + échecs 24 h) avec lien vers la file ; les liens de la vue d’ensemble, de la file « À traiter » et de « À surveiller » ouvrent `?rendu=`. **Studio relié** : le message de fin de « Générer le reel » renvoie vers le rendu ; « Créer un brouillon avec ce texte » dans « Publication Instagram » (`studio-draft.ts`, même `POST /api/admin/social-posts`, confirmation si le rendu a déjà un post), « Copier » conservé. **Carrousel manuel** : l’onglet `templates` (URL inchangée) devient « Carrousel manuel », placé après « Carrousels automatiques », avec `CarouselKindsNote` qui explique la différence sur les deux onglets. **Calendrier** : les posts ouvrent leur fiche, les éléments du plan leur élément, les rendus de « À surveiller » le panneau `?rendu=`, et les survols « collab » payés en attente de créneau apparaissent (`◈`) et ouvrent `/admin/content/flyovers?commande=<id>` (carte mise en évidence). Écarts : un reel du studio avec `auto_draft` reste « manuel » (le drapeau est aussi posé par le cron) ; pas de téléchargement ni de suppression pour les carrousels (images JPEG rattachées à leur publication, aucune route de suppression) ; le bouton de brouillon du studio ne voit que les 8 derniers rendus ; le titre « Carrousel manuel » est posé dans la page (locales inchangées) ; les 300 plus récents par source plafonnent la période « Tout ». |
| 7 | fait | **Journal des actions admin** (`/admin/system/audit`, `AuditLog`). Migration `20261123120000_admin_audit_log.sql` (non appliquée sur la base distante, elle part avec le merge) : table `admin_audit_log` (id, `created_at`, `actor_user_id`, `actor_label` e-mail masqué en plus des colonnes demandées, `action` `domaine.verbe`, `target_type`, `target_id`, `summary` ≤ 300 caractères, `before` / `after` jsonb ≤ 16 Ko, `request_path` « METHODE /api/… », `status` `ok`/`error`, `error` ≤ 300), RLS sans politique, privilèges retirés à public / anon / authenticated, service role en `select, insert, delete` seulement (ajout seul), quatre index (date, acteur + date, cible + date, action + date), purge au-delà de 365 jours (`purge_admin_audit_log()` `SECURITY DEFINER`, job pg_cron `admin-audit-log-purge` à 04:37 UTC, SQL pur) ; contrôle `supabase/tests/admin_audit_log_checks.sql` ; doc `docs/02-database/tables/admin-audit-log.md`, `DATA-MODEL.md`, `schema-overview.md`. **Écriture** : `lib/admin-audit-log.ts` (`recordAdminAction`, best-effort, délai max 2 s, jamais d’exception ; `withAdminAudit(handler, spec)`, `noteAdminAudit`) et `lib/admin-audit.ts` (pur, testé : catalogue `AUDIT_ACTIONS` en français, familles, assainissement `sanitizeAuditValue` — secrets, contenu de message, fichiers et coordonnées remplacés par « [non journalisé] », e-mails masqués, profondeur et taille bornées —, filtres, liens de cible, diff, CSV). Le wrapper garde la signature et la réponse du handler, lit un clone du corps, nomme l’acteur d’après les claims du jeton (`app_metadata` seulement, après le garde de la route) et écrit une ligne pour un 2xx/3xx (`ok`) ou un 5xx (`error`, ou un échec que la route déclare, ex. relance de cron `ok: false`) ; les refus 4xx, les aperçus, les générations IA, les pas de scrutation (`advance`), les synchro Resend à blanc et les lectures ne sont pas journalisés. Routes branchées : voir le rapport du lot et `docs/01-architecture/web-app.md` (rôles, Premium, messages, retours et demandes, accès / publication / pack / modules, factures et virements, catalogue et imports, produits, liens partenaires, preuves sociales, publications, automatisations, rendus et voix, survols, questionnaires, mode de simulation, maintenance) ; un test vérifie qu’une action réussie écrit une ligne, qu’un 5xx écrit un échec, qu’un refus n’écrit rien et qu’un journal en panne, refusé ou trop lent ne casse pas la route, et que chaque action utilisée dans une route est déclarée. **Lecture** : `GET /api/admin/audit` (`authorizeVideoAdmin`, lecture seule, jamais journalisée ; `?du&au&acteur&action&cible&statut&recherche&page&entree&export=1` ; `available: false` tant que la migration n’est pas appliquée). **Page** : table (cartes sous `md`), quand relatif + absolu, qui (nom du profil, sinon e-mail masqué), famille (`StatusBadge`) + libellé d’action, cible avec lien vers sa fiche, résumé ; puces période / famille / résultat, acteur, cible et recherche dans l’URL ; fiche `?entree=<id>` avec le détail avant / après en diff ; export CSV (`;`, BOM, formules neutralisées). **Fil d’activité** : « Activité récente » ajoute les 3 dernières actions importantes (échecs compris) après les événements métier, vers `?entree=` ; « Journal → » mène à la page. Écarts : l’état « avant » n’est enregistré que quand la route le connaît (aucune route ne le fait encore, les lignes ont `before = null` et la fiche l’annonce) ; seules les routes admin et les routes partagées où le jeton est celui d’un admin sont journalisées — les ~40 routes `/api/organizer/*` qu’un admin utilise comme organisateur (édition des courses, sponsors, ravitos…) ne le sont pas, hormis l’import depuis un site ; ce qui se fait hors de la console (SQL, tableau Supabase, Edge Functions, crons) n’y figure pas ; l’acteur est lu dans les claims non re-vérifiés (le garde de la route l’a déjà fait) ; chaque page d’une synchro Resend réelle est une ligne ; `ADMIN_AUDIT_LOG_DISABLED=1` (posé par `vitest.config.ts`) coupe l’écriture et ne doit jamais être posé en production. |

### Routes (table finale, après le lot 7)

| Route | Contenu (composant existant) | Ancienne URL redirigée |
|---|---|---|
| `/admin` | Vue d’ensemble (lot 2 : tableau de bord, `?periode=`) | — (`/admin?onglet=<inconnu>` → `/admin`) |
| `/admin/inbox` (`?filtre=`, `?recherche=` ; `?vue=bugs\|feedback\|demandes\|demos`) | Lot 2 : file unique `InboxQueue` + onglet « Traiter les messages » (`AdminMessagingTab` sans Questionnaires) | `/admin?onglet=messagerie[&vue=]` (→ `?vue=bugs` par défaut) |
| `/admin/analytics` | `AdminGrowthSection` | `/admin?onglet=croissance` |
| `/admin/billing` (`?periode\|du\|au`, `?source`, `?statut`, `?recherche`, `?edition`, `?page`, `?ligne`) | Lot 4 : `BillingRegister` (registre, KPI, panneau de détail, dialogues facture / virement, export CSV) | — |
| `/admin/runners` (`?recherche`, `?email`, `?role`, `?cree_du|cree_au|actif_du|actif_au`, `?tri`, `?ordre`, `?page`, `?coureur`, `?fiche`) | `AdminUsersTab` + lot 5 : `RunnerProfileDrawer` | `/admin?onglet=utilisateurs` |
| `/admin/organizers` (`?vue=acces`, `?edition=<id>`, `?fiche=`) | `AdminOrganizerClaimsTab` (facturation déplacée au lot 4 ; lot 5 : composants `organizers/` + `EditionDrawer`) | `/admin?onglet=organisateurs[&vue=]` |
| `/admin/organizers/social-proofs` | `AdminOrganizerSocialProofsTab` | `/admin?onglet=preuves` |
| `/admin/catalog/races` (`?course=`, `?vue=qualite`) | `AdminRaceCatalogSection` / `RaceDataGapsCard` | `/admin?onglet=courses[&course=]`, `/admin/publications?onglet=gpx` |
| `/admin/catalog/products` | `AdminProductsTab` | `/admin?onglet=produits` |
| `/admin/catalog/partners` | `AdminPartnerLinksTab` | `/admin?onglet=partenaires` |
| `/admin/content` | `PublicationsAgenda` (à surveiller + calendrier) | `/admin/publications`, `?onglet=agenda` |
| `/admin/content/studio` | `VideoGeneratorStudio` | `/admin/video-generator` |
| `/admin/content/course-du-lundi` | `LundiReelStudio` (2026-12-06, [« La course du lundi » Reel](../05-integrations/lundi-reel.md)) | — |
| `/admin/content/posts` (`?onglet=carousels\|templates\|published`, `?post=`, `?element=` ; `templates` = « Carrousel manuel ») | `ReelsPanel`, `CarouselsPanel`, `PublishedPanel`, `AdminSocialTemplatesSection` | `/admin/publications?onglet=reels\|carousels\|published`, `/admin?onglet=templates` |
| `/admin/content/renders` (`?periode`, `?type`, `?statut`, `?page`, `?rendu`) | Lot 6 : `RendersQueue` + `RenderDrawer` (file unique) | — |
| `/admin/content/flyovers` (`?commande=<id>`) | `FlyoverOrdersCard` | `/admin/publications?onglet=flyovers` |
| `/admin/messaging` (`?recherche`, `?type`, `?destinataire`, `?page`) | Lot 5 : `MessagesHistory` (historique + « Nouveau message ») | — |
| `/admin/messaging/surveys` | `AdminSurveysTab` | `/admin?onglet=messagerie&vue=questionnaires` |
| `/admin/system/automation` | Lot 3 : `ScheduledTasksCard` + `ReelAutomationSettings` + `CarouselSeriesSettings` | `/admin/publications?onglet=settings` |
| `/admin/system/integrations` | `InstagramStatusCard` + lot 3 : `IntegrationCards` | — |
| `/admin/system/maintenance` | Lot 3 : `MaintenancePanel` (relance cron, synchro Resend, livrets, Betrail) | — |
| `/admin/system/audit` (`?du`, `?au`, `?acteur`, `?action`, `?cible`, `?statut`, `?recherche`, `?page`, `?entree`) | Lot 7 : `AuditLog` (journal des actions admin, filtres en puces, fiche `AuditEntryDrawer` avec diff avant / après, export CSV) ; API `GET /api/admin/audit` | — |
| `/admin/catalog`, `/admin/system` | Redirigent vers leur première page | — |

## Écarts restants (synthèse des lots 0 à 7)

Rien ne bloque la mise en production ; ce sont des suites à planifier, regroupées par thème (le détail est dans la ligne de chaque lot ci-dessus).

- **Données non suivies ou approximatives** : ~~aucun montant stocké pour les achats coureurs~~ (remplacé le 2026-11-23 : montants enregistrés, voir « Montants des ventes coureurs » ; restent « non suivis » les abonnements et soutiens antérieurs à cette date jusqu’à leur prochain prélèvement) ; HT et TVA des survols inconnus ; revenus de la vue d’ensemble en TTC ; l’« encaissé » du registre peut différer de la RPC growth ; coupon interne à 100 % des survols compté au prix catalogue ; visiteurs du planner (PostHog) absents du funnel ; « Données de course » dans la file mais hors compteur ; recherche coureur du registre limitée aux 300 premiers comptes de la période.
- **Santé des systèmes** : pas de code HTTP par tâche pg_net ; « succeeded » = requête partie ; `processing_error` du webhook jamais écrit (seul le « non traité après 15 min » détecte une panne) ; rappels push (Edge Function) non relançables (plus aucun cron Vercel depuis le 2026-11-23 : RevenueCat et Trace de Trail sont sur pg_cron et relançables ; chaque tâche en échec affiche un « Que faire ? ») ; `cron.job_run_details` non purgé.
- **Fiches et listes** : rôles modifiables seulement dans la table desktop ; recherche de l’historique des messages par titre / texte, pas par destinataire ; « période d’activité » et « produits favoris » de la fiche coureur seulement si la ligne est sur la page courante ; Activité d’une édition = instantané des preuves sociales ; paramètres d’URL inconnus de `/admin/runners` retirés à la première écriture.
- **Contenus** : un reel du studio avec `auto_draft` reste « manuel » ; pas de téléchargement ni de suppression des carrousels ; le bouton de brouillon du studio ne voit que les 8 derniers rendus ; période « Tout » des rendus plafonnée à 300 par source ; titre « Carrousel manuel » posé dans la page (locales inchangées).
- **Journal** : état « avant » non enregistré (pas encore de route qui le fournisse) ; routes `/api/organizer/*` utilisées par un admin comme organisateur non journalisées ; actions hors console absentes ; pas d’alerte sur une action sensible.
- **Divers** : `t.admin.growth.*` partiellement inutilisé ; l’action API `setEditionTier` reste pour compatibilité, sans écran ; la salutation de la vue d’ensemble n’a pas de prénom ; la simulation de droits reste aussi sur `/profile` et le mobile (le bandeau de la console s’y ajoute).

## Montants des ventes coureurs (2026-11-23, remplace « aucun montant stocké »)

Le registre n’affichait aucun prix pour les ventes App Store et Google Play : les tables coureurs ne stockaient pas de montant, alors que RevenueCat envoie le prix payé dans chaque webhook d’achat. Décision (entrée de `docs/context/DECISIONS.md` du 2026-11-23) : enregistrer le montant réel de chaque vente coureur. Migration `20261123220100_record_runner_sale_amounts.sql` (TTC en unités mineures, devise, taux de taxe et de reversement RevenueCat), écriture par les webhooks RevenueCat et Stripe, rattrapage des 5 achats à la course déjà journalisés (9,99 EUR chacun). Le registre affiche le TTC, un « net estimé » pour les stores (TTC × (1 − taux de taxe) × taux de reversement, seulement si RevenueCat a envoyé les deux taux ; libellé estimation), additionne les ventes coureurs suivies en EUR dans « Encaissé » (part stores et net estimé dans l’indication de la tuile), compte à part une vente dans une autre devise, et ajoute la colonne CSV « Net estimé (store) ». Restent « montant non suivi » : les abonnements (6 actifs) et soutiens enregistrés avant cette date, jusqu’à leur prochain prélèvement ou un prix renvoyé par l’API RevenueCat lors de la réconciliation. Hors périmètre : la vue d’ensemble (revenus coureurs toujours « non suivi ») et la fiche coureur (son chargeur ne lit pas encore les colonnes de montant). Détail : [Runner Billing Tables](../02-database/tables/runner-billing.md) « Sale amounts », [Stripe](../05-integrations/stripe.md) « Runner sale amounts ».

## À appliquer au merge

Le merge dans `main` déclenche `release.yml` (migrations, web de production, OTA) : rien n’est appliqué à la main, mais ces éléments partent avec la PR et sont à vérifier ensuite.

1. **Migrations** (aucune des deux n’est appliquée sur la base distante avant le merge) :
   - `20261123090000_admin_system_health.sql` (lot 3) : fonctions `admin_cron_job_status()` et `admin_pg_net_response_summary()`, table `transactional_email_log`, job pg_cron `transactional-email-log-purge` (04:23 UTC).
   - `20261123120000_admin_audit_log.sql` (lot 7) : table `admin_audit_log`, fonction `purge_admin_audit_log()`, job pg_cron `admin-audit-log-purge` (04:37 UTC).
   Les deux ne contiennent que des objets nouveaux (pas de réécriture de table existante). Tant qu’elles ne sont pas appliquées, la console fonctionne : les lignes d’e-mails et d’actions ne sont pas écrites, Santé affiche « journal illisible » et le Journal « n’est pas encore activé ».
2. **Scripts SQL de contrôle**, à lancer dans une session SQL privilégiée après le merge : `supabase/tests/admin_system_health_checks.sql` (lot 3) et `supabase/tests/admin_audit_log_checks.sql` (lot 7) ; chacun annule ses écritures (`rollback`).
2 bis. **Correctif après merge (2026-11-23)** : le script `admin_audit_log_checks.sql` a échoué en production (le service role avait `update`/`truncate` sur `admin_audit_log` et `transactional_email_log` via les privilèges par défaut de Supabase). Corrigé par `20261123150000_admin_logs_service_privileges.sql` ; relancer les deux scripts après son merge.
3. **Vérifier les jobs** : `select jobname, schedule, active from cron.job where jobname in ('transactional-email-log-purge', 'cron-job-run-details-purge', 'admin-audit-log-purge');` doit renvoyer trois lignes actives (la purge de `cron.job_run_details` à 7 jours a été ajoutée après la revue).
4. **Premier passage** : faire une modification sans risque (par exemple le mode de simulation des droits) et la retrouver dans `/admin/system/audit`.
5. **Variables** : aucune nouvelle ; `ADMIN_AUDIT_LOG_DISABLED` ne doit pas être définie en production.

## Follow-up (2026-12-06): « La course du lundi » in the automations

The series gets its switches on `/admin/system/automation`, its Mondays in the Reels tab of `/admin/content/posts` and on the calendar of `/admin/content`, its cron in the scheduled tasks of `/admin/system` (`lundi-reel-automation`, manual run included) and its automatic renders linked to their slot in `/admin/content/renders` (`admin-renders-server.ts` reads `lundi_reel_items` with the reel plan items). No route of the console changes. See [« La course du lundi » Reel](../05-integrations/lundi-reel.md).

## Follow-up (2026-12-08): brand promo codes on the partners page

`/admin/catalog/partners` gains a « Codes promo des marques » section (`AdminBrandPromosSection`) under the Booking/Decathlon cards, with no new route in the navigation. Its writes are journaled as `partner.brand-promo` and `partner.brand-promo-delete`. See [brand_promo_codes](../02-database/tables/brand-promo-codes.md).

## Follow-up (2026-12-13): product image import

No new screen. `POST /api/admin/products/import-images` (admin-only, `requireAdminAuth`, dry run by default) copies hotlinked live product images into the `product-images` bucket; applied runs are journaled as `product.image-import`, declared in `AUDIT_ACTIONS` (`apps/web/lib/admin-audit.ts`). See [Web App Architecture](../01-architecture/web-app.md) and [products](../02-database/tables/products.md).

## Follow-up (2026-12-27): position of the events

`/admin/system/automation` and `/admin/system/maintenance` list the daily job `event-geography` (« Position des événements », manual run included). No screen or route of the console changes. See [Geocoding](../05-integrations/geocoding.md#daily-job-missing-coordinates-2026-12-27).

## Plan GPX cleanup task (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

`/admin/system/automation` and `/admin/system/maintenance` list the daily job `plan-gpx-cleanup` (« GPX des plans supprimés », manual run included). No screen or route of the console changes.

## Follow-up: purge of the rate-limit counters (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

`/admin/system/automation` lists the daily SQL job `rate-limit-entries-purge` (« Purge des compteurs anti-abus », no manual run). No screen or route of the console changes.

## Race request link (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

The audit gains the action `race-request.link`, in the `support` family. The decision is unchanged.
## Guest purge job (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

`/admin/system/automation` lists the daily SQL job `inactive-guests-purge` (« Comptes invités vides », no manual run). No screen or route of the console changes.

## Publications by network (2027-01-02)

<!-- NEEDS REVIEW: 2027-01-02 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

The inbox and the overview now name the network of a post (Instagram or Facebook) and, when it has no race, the uploaded video's title. Their sources, counts and links are unchanged.
