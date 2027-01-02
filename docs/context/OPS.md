# Ops

## Infrastructure et services

- **Supabase** — projet `pxkupuqtqmkguorajmaa` (Postgres, Auth, Storage, Edge Functions, pg_cron).
- **Hébergement web** — Vercel. Détails : [docs/01-architecture/infrastructure.md](../01-architecture/infrastructure.md).
- **E-mail** — Resend, expéditeur `noreply@mail.pace-yourself.com`. Voir [docs/05-integrations/resend.md](../05-integrations/resend.md).
- **Analytics** — PostHog (web + mobile) et GA4 (web). Voir [docs/05-integrations/analytics.md](../05-integrations/analytics.md).
- **Paiements** — voir [docs/05-integrations/stripe.md](../05-integrations/stripe.md).
- **Météo du parcours** — MET Norway Locationforecast 2.0 (gratuit, usage commercial autorisé, CC BY 4.0 : attribution obligatoire, User-Agent identifiant `PaceYourself/1.0 (+https://pace-yourself.com)`, sans clé). Appelée uniquement par `/api/race-weather`. Voir [docs/05-integrations/met-norway-weather.md](../05-integrations/met-norway-weather.md).
- **IA (Anthropic)** — `ANTHROPIC_API_KEY` (serveur seul) : import assisté des organisateurs (Claude Opus 5.5, trois analyses par compte et par 24 h glissantes, voir [docs/05-integrations/organizer-assisted-import.md](../05-integrations/organizer-assisted-import.md)), textes des reels, carrousels, survols et légendes Instagram. L’application web n’utilise plus OpenAI ; seul `scripts/enrich-format-import-queue.mjs` lit encore `OPENAI_API_KEY`, en local.
- **Terrain du parcours** — OpenStreetMap via les instances Overpass publiques (`overpass-api.de`, repli `overpass.kumi.systems`), sans clé, User-Agent `PaceYourself/1.0 (+https://pace-yourself.com)`, ODbL : attribution « © OpenStreetMap contributors » obligatoire. Appelé uniquement par la tâche `/api/cron/course-terrain`. Voir [docs/03-business-rules/course-terrain.md](../03-business-rules/course-terrain.md).

## Tâches planifiées de l’application (pg_cron)

Vercel n’appelle jamais les crons de `vercel.json` en production (voir [DECISIONS](DECISIONS.md), 2026-11-21) ; depuis le 2026-11-23, `vercel.json` n’en déclare plus aucun : toutes les tâches passent par pg_cron, et pg_net pour appeler les routes `/api/cron/*` avec `CRON_SECRET` (secrets Vault `web_app_url` et `cron_secret`). Horaires en UTC.

| Tâche pg_cron | Planification | Rôle |
| --- | --- | --- |
| `social-posts-publish` | toutes les 5 min | Publications Instagram et Facebook programmées, arrivée des vidéos envoyées, lecture des commentaires et envoi des réponses |
| `flyover-orders` | toutes les 10 min | Commandes de vidéos de survol |
| `course-terrain` | toutes les 10 min (:03, :13…) | Terrain OpenStreetMap des GPX en attente, une course à la fois, reprenable |
| `demo-race-refresh` | toutes les heures à :05 | Démo Trail TST à la date du jour |
| `reel-automation` | toutes les heures à :17 | Reels automatiques |
| `organizer-import-cleanup-hourly` | toutes les heures à :17 | Nettoyage des imports organisateurs expirés (documents, sessions, brouillons intacts). Planifié par la migration `20261202170000` ; il n’avait jamais été planifié en production |
| `carousel-automation` | toutes les heures à :47 | Carrousels automatiques |
| `revenuecat-reconciliation` | 03:17 | Réconciliation des abonnements RevenueCat |
| `tracedetrail-catalog-enrichment` | 03:47 | Enrichissement du catalogue Trace de Trail |
| `event-geography` | 04:27 | Position et codes INSEE des événements français qui n’en ont pas (geo.api.gouv.fr, sans clé) |
| `plan-gpx-cleanup` | 05:07 | Efface les GPX de plans supprimés : 50 fichiers au plus par passage, jamais un fichier de moins de 7 jours |
| `push-reminders-daily` | 09:00 | Rappels push (Edge Function) |
| `transactional-email-log-purge` | 04:23 | Purge du journal des e-mails (> 90 j, SQL seul) |
| `rate-limit-entries-purge` | 04:33 | Purge des compteurs anti-abus expirés (`rate_limit_entries`, SQL seul) |
| `inactive-guests-purge` | 04:43 | Supprime les comptes invités sans aucun contenu, inutilisés depuis 6 mois : 200 au plus par passage (SQL seul) |
| `cron-job-run-details-purge` | 04:41 | Purge de l’historique pg_cron (`cron.job_run_details` > 7 j, SQL seul) |

Suivi : `/admin/system/automation` (dernier passage, durée, statut, échecs 24 h, message, et « Que faire ? » pour chaque tâche en échec ou en retard) ; une tâche inconnue de la console a été créée à la main dans Supabase → Database → Cron Jobs : la supprimer ou la versionner dans une migration ; relance manuelle d’une tâche pg_net : `/admin/system/maintenance`. Détail : [Admin system health functions](../02-database/admin-system-health-functions.md).

## Tâches planifiées (Claude)

**Règle : les tâches planifiées n'écrivent jamais dans ce repo.**

### « Catalogue courses Pace Yourself »
- Quotidienne, 7h31 Europe/Paris.
- Enrichit le catalogue de courses dans Supabase pour un mois cible tournant.
- Importe au plus 2 GPX Trace de Trail par exécution, via une Edge Function à usage unique et vérifiée.
- **Publie directement** (règle du 2026-12-04) tout format qui a un nom, une date, une distance, un lieu et une URL source : `race_events.is_live` et `race_event_editions.is_visible` à `true` dans une première requête, puis sur `races` `is_live`, `is_published`, `is_public`, `web_catalog_is_live` à `true` et `data_status = 'complete'`. Ne pas attendre le D+, le GPX ou les ravitos ; ne laisser en brouillon caché que les fiches annulées, en doublon ou marquées « ne pas publier ». Voir [DECISIONS](DECISIONS.md).
- `races.is_published` n’affiche rien sur le site ni dans l’appli, et le lieu à remplir est `location_text` (la base le complète depuis `location` s’il est vide). Voir [races.md](../02-database/tables/races.md#one-source-for-the-gpx-and-the-place-2026-12-29).
- Lecture seule sur ce repo.

### « Pace Yourself Follow-ups »
- Quotidienne, 7h38 Europe/Paris.
- Réconcilie Gmail avec la Google Sheet « Prospection organisateurs Trail ».
- Crée uniquement des BROUILLONS de réponse / relance ; n'envoie jamais rien.
