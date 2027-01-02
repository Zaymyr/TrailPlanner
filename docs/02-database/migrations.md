---
title: Migrations
scope: database

last_verified: 2026-11-26

ai_priority: high
related_files:
  - supabase/migrations/20270102150000_add_social_comments.sql
  - supabase/migrations/20270102180000_add_social_video_covers.sql
  - supabase/migrations/20270102120000_add_social_video_uploads.sql
  - supabase/migrations/20261126090000_course_terrain.sql
  - supabase/migrations/20261109080000_fix_bulk_racebook_publish_ambiguous_race_id.sql
  - supabase/tests/racebook_bulk_publication_checks.sql
  - supabase/migrations/20261105180000_add_app_feedback_review.sql
  - supabase/tests/app_feedback_review_checks.sql
  - .github/workflows/db-migrate.yml
  - .github/workflows/db-verify.yml
  - supabase/migrations
  - supabase/migrations/20261105115106_admin_user_notifications.sql
  - supabase/tests/admin_user_notifications_checks.sql
  - supabase/migrations/20261105082511_enrich_saintelyon_2026_formats.sql
  - supabase/migrations/20261029155052_fix_supporter_point_replacement_ordinality.sql
  - supabase/migrations/20260914055319_harden_privileged_database_access.sql
  - supabase/migrations/20260930104930_remove_personal_race_creation.sql
  - supabase/tests/privileged_database_access_checks.sql
  - supabase/migrations/20260618160000_add_organizer_dashboard_details.sql
  - supabase/migrations/20260629123858_add_race_event_favorites_and_updates.sql
  - supabase/migrations/20260820130930_add_format_targeted_race_updates.sql
  - supabase/migrations/20260720120000_add_race_edition_groups.sql
  - supabase/migrations/20260721110000_add_race_event_edition_requests.sql
  - supabase/migrations/20260804152041_add_race_event_editions.sql
  - supabase/migrations/20260729110000_add_race_event_publication_requests.sql
  - supabase/migrations/20260820135823_add_racebook_publication_control.sql
  - supabase/migrations/20260820164141_target_racebook_publication_requests.sql
  - supabase/migrations/20261103123918_racebook_versioned_publications.sql
  - supabase/migrations/20261103124133_index_racebook_publication_foreign_keys.sql
  - supabase/migrations/20261103124538_cover_racebook_current_publication_foreign_key.sql
  - supabase/migrations/20261104140000_add_video_render_jobs.sql
  - supabase/migrations/20261105160000_add_video_narrations.sql
  - supabase/migrations/20261119120000_add_video_narrations_mode.sql
  - supabase/migrations/20261119130000_add_social_posts.sql
  - supabase/migrations/20261119130100_schedule_social_posts_cron.sql
  - supabase/migrations/20261120090000_add_video_voices.sql
  - supabase/migrations/20261120140000_add_reel_automation.sql
  - supabase/migrations/20261120140100_schedule_reel_automation_cron.sql
  - supabase/migrations/20261121090000_schedule_demo_race_refresh_cron.sql
  - supabase/tests/reel_automation_checks.sql
  - supabase/tests/video_voices_checks.sql
  - supabase/tests/social_posts_checks.sql
  - supabase/tests/racebook_versioned_publications_checks.sql
  - supabase/migrations/20260821143417_add_organizer_imports_bucket.sql
  - supabase/migrations/20260824114439_add_organizer_import_sessions_and_drafts.sql
  - supabase/migrations/20260824152859_add_relay_course_points.sql
  - supabase/migrations/20260907160043_add_structured_racebook_content.sql
  - supabase/migrations/20260907170842_fix_structured_racebook_rls_dependencies.sql
  - supabase/migrations/20260907171043_add_racebook_edition_branding.sql
  - supabase/migrations/20260928192654_update_default_racebook_accent_color.sql
  - supabase/migrations/20260908160018_preserve_global_start_time_without_waves.sql
  - supabase/tests/racebook_branding_checks.sql
  - supabase/tests/structured_racebook_content_checks.sql
  - supabase/migrations/20260824164101_manage_organizer_edition_visibility_and_deletion.sql
  - supabase/migrations/20260824170652_restrict_delete_race_event_edition_rpc.sql
  - supabase/migrations/20260826090000_allow_event_level_publication_requests.sql
  - supabase/migrations/20260827093348_seed_trail_tst_demo_event.sql
  - supabase/migrations/20260827134209_remove_tst_82_course_constraint_notes.sql
  - supabase/migrations/20260828161008_add_race_slug_redirects.sql
  - supabase/migrations/20260829080943_update_amazeaunes_2026_final_roadbook.sql
  - supabase/migrations/20260829115507_add_organizer_edition_offers.sql
  - supabase/migrations/20260829204139_ensure_race_event_editions_for_formats.sql
  - supabase/migrations/20260829204018_add_racebook_edition_sponsors.sql
  - supabase/migrations/20260924093224_add_racebook_sponsor_presentation_analytics.sql
  - supabase/migrations/20260924140119_add_racebook_gear_checks.sql
  - supabase/tests/racebook_gear_checks.sql
  - supabase/migrations/20261228100000_add_race_results.sql
  - supabase/migrations/20261229110000_keep_race_results_after_race_deletion.sql
  - supabase/tests/race_results_checks.sql
  - supabase/migrations/20261229160000_add_user_season_races.sql
  - supabase/migrations/20261229180000_add_season_secondary_goal.sql
  - supabase/tests/user_season_races_checks.sql
  - supabase/migrations/20260829204032_seed_trail_tst_sponsors.sql
  - supabase/migrations/20260804143259_add_onboarding_completion_to_user_profiles.sql
  - supabase/migrations/20260830154837_add_mobile_onboarding_statuses.sql
  - supabase/migrations/20260903095451_add_admin_kpi_aggregates.sql
  - supabase/migrations/20260912172415_decommission_affiliate_engagement_analytics.sql
  - supabase/migrations/20260928123934_add_partner_link_settings.sql
  - supabase/tests/partner_link_settings_checks.sql
  - supabase/migrations/20260907111600_integrate_la_tourun_2026.sql
  - supabase/migrations/20260910061433_import_utmb_world_series_catalog_2026_2027.sql
  - supabase/migrations/20260910074418_add_normalized_race_event_geography.sql
  - supabase/migrations/20260910081049_add_atomic_organizer_course_collections.sql
  - supabase/migrations/20260911110037_fix_organizer_publication_and_manual_payment_consistency.sql
  - supabase/migrations/20260911114106_expose_private_formats_in_visible_catalog.sql
  - supabase/migrations/20260911120508_fix_single_format_publication_admin_check.sql
  - supabase/migrations/20260912172228_remove_trail_ton_chateau_vat.sql
  - supabase/migrations/20260915100443_add_generated_organizer_invoices.sql
  - supabase/tests/organizer_generated_invoice_checks.sql
  - supabase/migrations/20260915104528_add_organizer_edition_capability_grants.sql
  - supabase/tests/organizer_edition_capability_grants_checks.sql
  - supabase/migrations/20261109190500_separate_organizer_invoices_and_feature_grants.sql
  - supabase/tests/organizer_manual_invoices_checks.sql
  - supabase/migrations/20260910082051_backfill_catalog_race_event_geography.sql
  - supabase/migrations/20260910103118_enrich_catalog_through_may_2027.sql
  - supabase/migrations/20260910144806_seed_trail_ton_chateau_2026.sql
  - supabase/migrations/20260923064926_backfill_public_race_event_website_urls.sql
  - supabase/migrations/20260910083131_correct_translantau_country_code.sql
  - supabase/migrations/20260910204823_add_organizer_dashboard_onboarding.sql
  - supabase/tests/organizer_dashboard_onboarding_checks.sql
  - supabase/tests/organizer_rls_checks.sql
  - supabase/tests/organizer_import_sessions_checks.sql
  - supabase/tests/race_slug_redirects_checks.sql
  - supabase/migrations/20260923070437_separate_web_and_mobile_race_visibility.sql
  - supabase/tests/web_race_visibility_checks.sql
  - supabase/tests/racebook_sponsors_checks.sql
  - supabase/tests/organizer_atomic_course_collections_checks.sql
  - supabase/migrations/20261029090122_link_racebook_plans.sql
  - supabase/tests/race_plan_race_uniqueness_checks.sql
related_tables:
  - user_season_races
  - race_plans
  - plan_share_links
  - races
  - race_slug_redirects
  - race_relay_points
  - organizer_import_sessions
  - race_events
  - race_event_claims
  - race_event_organizers
  - race_event_publication_requests
  - race_event_updates
  - race_event_update_reads
  - race_event_editions
  - organizer_social_proofs
  - race_event_edition_sponsors
  - race_event_edition_branding
  - race_aid_station_products
  - products
  - user_favorite_race_events
  - user_profiles
  - racebook_gear_checks
  - race_results
  - subscriptions
  - premium_grants
  - organizer_edition_entitlements
  - organizer_edition_payments
  - organizer_edition_capability_grants
  - organizer_invoices
  - organizer_feature_catalog
  - race_requests
  - user_notifications
---

# Migrations

`20261227230000_fill_missing_event_region_codes.sql` is data only: the INSEE `location_region_code` of French events that have the exact name of their region but no code (six on 2026-12-27), with the rule of `20261122230000`. It can be re-run.

`20261227210000_schedule_event_geography.sql` schedules the daily pg_cron job `event-geography` (04:27 UTC, `POST /api/cron/event-geography`) with `configure_daily_web_cron`. `20261227210100_locate_reviewed_catalog_events.sql` is data only: official commune names of eight French events and GeoNames coordinates of 34 foreign events, limited to rows without coordinates that still carry the reviewed value. Both can be re-run. See [Geocoding](../05-integrations/geocoding.md#daily-job-missing-coordinates-2026-12-27).

`20261126090000_course_terrain.sql` adds `race_course_terrain` (one row per race with a GPX: OpenStreetMap terrain segments, coverage, organizer overrides and the resumable job state; RLS on, no policy, client privileges revoked, `service_role` only), the `SECURITY DEFINER` trigger `queue_race_course_terrain` on `races` (a changed `gpx_storage_path` / `gpx_sha256` requeues the row as `pending`, or `no_route` without GPX, keeping overrides), a backfill of `pending` rows for every race with a GPX, the service-only `SECURITY INVOKER` RPC `next_due_race_course_terrain` (backlog order: non-draft, runner-visible, nearest upcoming race first), and the pg_cron job `course-terrain` (`3-59/10 * * * *`, `POST /api/cron/course-terrain`) through `configure_daily_web_cron` (which accepts any schedule) with the Vault secrets read at run time. Idempotent and additive. See [race_course_terrain](tables/race-course-terrain.md) and [Course Terrain](../03-business-rules/course-terrain.md).

`20261109080000_fix_bulk_racebook_publish_ambiguous_race_id.sql` fixes `publish_racebook_snapshots`: its local `race_id` variable collided with `racebook_publication_states.race_id`, so every edition-wide organizer publication failed with `42702 column reference "race_id" is ambiguous` while single-format publication kept working. The variables are renamed (`v_race_id`, `v_expected_revision`) and the state table is aliased; signature, SECURITY INVOKER and service-role-only grants are unchanged. `supabase/tests/racebook_bulk_publication_checks.sql` asserts the batch RPC reaches its `PT409` stale-revision preflight.

`20261105180000_add_app_feedback_review.sql` gives `app_feedback` the race-request review lifecycle (`status` pending/completed/rejected, `reviewed_at`, `reviewed_by`, trigger-maintained `updated_at`), adds a generated `is_pending` column to `app_feedback` and `race_requests` so the admin inbox lists pending items first, and narrows `app_feedback` client privileges to an authenticated column INSERT (it was `GRANT ALL` to `anon` and `authenticated` behind an insert-only policy). `user_notifications` gains `feedback_id` (reply to a bug or feedback, set null on delete) and `deleted_at` (runner-side hiding, client-updatable). The service-role-only `review_app_feedback_with_notification` RPC commits a feedback status and its reply atomically. `supabase/tests/app_feedback_review_checks.sql` checks the grants, the RPC boundary and the foreign key.

`20261105115106_admin_user_notifications.sql` replaces the ambiguous race-request `approved` state with `completed`, adds review audit timestamps/actor, and introduces the owner-readable `user_notifications` inbox. A service-role-only invoker RPC commits a request status and its mandatory in-app message atomically. Explicit column grants expose only inbox content plus `read_at` updates; Resend/Expo delivery metadata remains server-only. `supabase/tests/admin_user_notifications_checks.sql` verifies constraints, indexes, grants, policies and RPC execution boundaries.

`20261105082511_enrich_saintelyon_2026_formats.sql` reconciles the official 2026 SaintéLyon event and its ten formats without changing schema or RLS. It stores schedule, access and bib-pickup data in the existing structured organizer JSON, seeds 34 official course aid stations and six relay handovers, and attaches six verified GPX objects to the nine formats for which the organizer publishes a downloadable trace. SaintéGones keeps a null GPX because its official page exposes no downloadable file.

`20261208100000_add_stat_energy_bar_products.sql` adds a `STAT` case to the canonical product-brand function and upserts the three official STAT Energy bars (52 g, per-bar values from statbar.com, carbs without fiber). Data only, idempotent by slug, user-owned rows untouched.

`20261208110000_add_1defy_products.sql` adds a `1DEFY` case to the canonical product-brand function and upserts 28 official 1DEFY race-fuel products (gels, Gel booster, In effort, Wait Start, maltodextrin, slow-release bar) from the brand's own product export, per portion. Recovery, protein, supplement and accessory products of the export are left out. Data only, idempotent by slug, user-owned rows untouched.

`20261101120000_normalize_decathlon_product_brand_aliases.sql` extends the canonical product-brand function with Decathlon aliases and backfills only curated catalog rows. The pre-migration read-only review on 2026-11-01 found 187 visible active products and no current official row requiring an alias, null-brand, or uppercase-name correction. Production application remains maintainer-gated; user-owned products are never rewritten by this migration.

`20261029090122_link_racebook_plans.sql` enforces one linked plan per `(user_id, race_id)` with a partial unique index. Before creating the index it keeps the most recently updated duplicate linked and safely detaches older duplicates by setting `race_id = null`; no plan content is deleted. `supabase/tests/race_plan_race_uniqueness_checks.sql` verifies the index columns, uniqueness, and null-only predicate.

`20260914055319_harden_privileged_database_access.sql` removes client-writable profile roles from database authorization, clears untrusted legacy admin labels, protects server-owned profile entitlement/analytics fields, restricts user-created races to private standalone rows, restricts privileged SECURITY DEFINER RPCs to `service_role`, enables invoker security on `product_brand_review`, pins advisor-reported function search paths, optimizes the replaced owner/admin RLS predicates, and adds five targeted foreign-key indexes. `supabase/tests/privileged_database_access_checks.sql` verifies profile-field and race-publication escalation denial, trusted-metadata-only admin resolution, view security, and RPC privileges in a rollback transaction.

`20260930104930_remove_personal_race_creation.sql` retires runner-owned standalone race creation by restricting `races_insert` to trusted administrators. Legacy owner update/delete policies remain available for cleanup, and organizer authoring continues through service-role routes. The privileged-access rollback test now asserts that a normal authenticated user cannot insert even a private standalone race. The repository version matches the production migration-history entry; its recorded statement and the effective `races_insert` policy were verified before reconciling the filename.

`20261229120000_clear_missing_gpx_paths_and_purge_rate_limits.sql` clears `races.gpx_path` / `gpx_hash` where neither a canonical path nor a stored file exists (18 formats on 2026-12-29, 9 of them public on the web), and schedules `rate-limit-entries-purge`. The Livret draft trigger is disabled during that update, in the same transaction, so that no published Livret is shown as modified.

`20261228100000_add_race_results.sql` adds the owner-only real results typed after a race. It must be applied before the `push-reminders` Edge Function that reads the table is deployed.

`20261229110000_keep_race_results_after_race_deletion.sql` keeps those results when a format, an edition or an event is deleted: `race_id` becomes nullable with `on delete set null`, a `before delete` trigger on `races` writes a snapshot, and `id` becomes the primary key. `(user_id, race_id)` stays unique for the upsert of installed apps. `supabase/tests/race_results_checks.sql` replays that upsert twice, deletes an event with two answered formats, then the account.

`20261229160000_add_user_season_races.sql` adds the owner-only planned races and `user_profiles.itra_index`. It is additive and must be applied before the mobile update that reads the table. A `before delete` trigger on `races` refreshes the copy kept in the row, and never blocks the deletion on an out-of-range figure. `link_season_race_request` (service role only) links a requested race to its new catalog event. `supabase/tests/user_season_races_checks.sql` verifies the policies, the request owner check, the deletions and the constraints.

`20261229180000_add_season_secondary_goal.sql` adds `user_season_races.is_secondary_goal` (never true with `is_goal`) and makes `link_season_race_request` keep it. It is additive and must be applied before the mobile update that writes the column. Check with `supabase/tests/user_season_races_checks.sql`.

`20260924140119_add_racebook_gear_checks.sql` adds the owner-scoped, per-format RaceBook equipment checklist. Authenticated clients receive only select/insert/delete grants under matching `auth.uid()` policies; `anon` receives none, and the composite key makes repeated checks idempotent. `supabase/tests/racebook_gear_checks.sql` verifies RLS, privileges, policies, and both cascading parents.

`20261103123918_racebook_versioned_publications.sql` separates organizer autosave from runner delivery. It adds one revision state per edition-backed format, immutable versioned JSON snapshots, retained asset references and a retryable orphan-cleanup queue. Targeted triggers dirty only affected formats while excluding visibility/publication metadata and sponsor analytics. Service-only invoker RPCs publish one format, preflight an atomic edition batch, or restore an old snapshot as a new version; each action keeps exactly ten versions. `supabase/tests/racebook_versioned_publications_checks.sql` verifies grants/RLS, invoker functions, revision behavior, analytics exclusion, retention, asset cleanup and draft-preserving restore.

`20261103124133_index_racebook_publication_foreign_keys.sql` adds covering indexes for the current publication, publishing user and event foreign keys used by retention and cleanup paths.

`20261103124538_cover_racebook_current_publication_foreign_key.sql` replaces the single-column current-publication index with a covering index matching its composite parent constraint.

`20261104140000_add_video_render_jobs.sql` adds `video_render_jobs` (background reel renders on Google Cloud Run): status, progress, video size and timing, with covering indexes for its race and creator foreign keys, RLS on and service-role-only grants.

`20261121090000_schedule_demo_race_refresh_cron.sql` schedules the pg_cron job `demo-race-refresh` every hour at minute 5 (`POST /api/cron/demo-race-refresh`, which moves the Trail TST demo to today and republishes it), through the security definer function `configure_demo_race_refresh_cron()` (executable by `service_role` only) and the Vault values `web_app_url` and `cron_secret`, read at run time. It replaces the Vercel Cron of `vercel.json`, which never fired in production. No table or policy change.

`20261120090000_add_video_voices.sql` adds `video_voices` (the admin reel generator's shared pool of ElevenLabs voices: unique `elevenlabs_voice_id` checked against `^[A-Za-z0-9]{8,64}$`, `name` 1-40, `active` default true, `created_by`, trigger-maintained `updated_at`), additive, RLS on with no policy, every client privilege revoked and `service_role` only, like `video_render_jobs`. `supabase/tests/video_voices_checks.sql` checks the grants, defaults, trigger, unique id and checks. See [video_voices](tables/video-voices.md).

`20261120140000_add_reel_automation.sql` adds the automatic reel pipeline tables: `reel_automation_settings` (single row forced by a boolean primary key and inserted by the migration; `generation_enabled` and `auto_publish_enabled` default false, publication only with generation by check; caps 3 per week and 1 per day, `lead_days` 3, `publish_time` 18:00, `updated_by`) and `reel_automation_items` (race, `edition_key`, mode, planned day, status, step, attempts, error, skip reason, `work` jsonb, render job and social post links on delete set null, lease, `unique (race_id, edition_key)`), with an `updated_at` trigger function, indexes on every foreign key, RLS on with no policy and `service_role`-only grants. Additive only: no existing table, policy or function changes. `20261120140100_schedule_reel_automation_cron.sql` schedules the pg_cron job `reel-automation` (`17 * * * *`) calling `/api/cron/reel-automation` through pg_net with a 5-minute timeout; it reads the same Vault secrets as `social-posts-publish` at run time, through the `SECURITY DEFINER` `configure_reel_automation_cron()` revoked from client roles. Check: `supabase/tests/reel_automation_checks.sql`. See [Automatic Reel Pipeline](../05-integrations/reel-automation.md).

`20261119130000_add_social_posts.sql` adds `social_posts` (Instagram Reels drafted from finished renders, with the container/media ids and lease of the publishing state machine), additive, RLS on with no policy and service-role-only grants, with an `updated_at` trigger and one index per foreign key. `20261119130100_schedule_social_posts_cron.sql` schedules the pg_cron job `social-posts-publish` (every 5 minutes); its command reads the Vault secrets `web_app_url` and `cron_secret` when they run, so the migration succeeds even before the secrets exist. Check: `supabase/tests/social_posts_checks.sql`. The Instagram credentials are server env vars (System User token), so no account table exists.

`20261105160000_add_video_narrations.sql` adds `video_narrations` (the saved reel narration per race: settings, texts by beat id, voice choice, clip count) and the private Storage bucket `video-narrations` for the voice clips, RLS on with no policy and service-role-only grants.

`20261119120000_add_video_narrations_mode.sql` adds `video_narrations.mode` (`text not null default 'full'`, check in `full` / `highlights`, existing rows become `full`) and widens the primary key from `race_id` to `(race_id, mode)`, so each reel story mode keeps its own narration. RLS, grants and the bucket are unchanged. The release guard does not flag it (constraint swap, no dropped data); the previous web version's `on_conflict=race_id` upsert fails until the new web is deployed. `supabase/tests/video_narrations_checks.sql` checks the key, the default and the mode constraint.

`20260907160043_add_structured_racebook_content.sql` adds normalized services, start waves and awards, their constraints/indexes/RLS, atomic replacement RPCs, and the `schedule.startTime` start-wave backfill.

`20260907170842_fix_structured_racebook_rls_dependencies.sql` repairs the three client read paths after the original policies joined service-role-only `race_event_editions`. It recreates the affected policies through `races`, retaining the same publication and organizer gates without adding any edition-table grant.

`20260908160018_preserve_global_start_time_without_waves.sql` keeps the earliest SAS authoritative while waves exist, but no longer erases `races.organizer_details.schedule.startTime` when the last SAS is removed. The replacement RPC remains security-invoker and executable only by `service_role`.

## Purpose

This document summarizes the migration history and the rules for adding new Supabase migrations. Use it to understand current schema provenance and avoid reviving archived schema names.

## Key Concepts

- Migration source of truth: files under `supabase/migrations`.
- Archived schema: historical SQL reference under `docs/_archive/db/schema.sql`.
- Refactor migration: a migration that renames or replaces earlier objects.
- Repair migration: a later migration that fixes policy, cron, or schema behavior.

## CI and Production Deployment

Database changes use two separate safeguards:

- `.github/workflows/db-verify.yml` runs on every pull request so its `static-migration-checks` status can be required consistently. It validates the complete migration filename history and checks newly created `public` tables in changed SQL for RLS plus an explicit `GRANT` or `REVOKE` decision for `anon`, `authenticated`, and `service_role`.
- `.github/workflows/db-migrate.yml` is called by the `migrate` job of `.github/workflows/release.yml` whenever the merged range contains `supabase/migrations/*.sql`, before the web deployment and the production OTA (see [Release Flow](../06-workflows/release-flow.md)). A manual dispatch remains for exceptional cases (full commit SHA already merged into `main`, `APPLY_PRODUCTION_MIGRATIONS`). Pull requests whose migrations contain destructive statements are blocked by the `release-guards` check unless labelled `migration-destructive-ok`. It verifies that exact ref, compares remote migration versions with repository files, validates every migration still pending remotely (not only the last commit), uploads the CLI listing as a diagnostic, previews the pending push with `--dry-run`, inspects sessions, and only then deploys serially. A remote-only version blocks the job. CI must never repair migration history automatically: `migration repair` changes the tracking table without proving that the schema matches the repository.
There is no automated schema snapshot any more: `docs/db/schema.sql` and `docs/db/README.md` are a frozen, outdated dump. Read the live schema from the migrations or the Supabase project, not from them.

The repository currently cannot prove a clean local rebuild: `supabase/config.toml` is absent and the `race_events` create-table migration is still missing from the visible history. Consequently, CI does **not** claim that `supabase db reset` or the 13 rollback SQL scripts under `supabase/tests` pass from an empty database. Restore and verify a complete baseline before adding those dynamic checks to the required workflow. Until then, run the SQL scripts only against an isolated, schema-compatible staging database, never against production as a substitute for pre-deployment verification.

## Data API Grants

RLS and PostgreSQL privileges are independent layers. RLS controls rows after a role can reach a table; it does not expose the table through PostgREST or GraphQL.

Supabase stopped automatically exposing new `public` tables for new projects on 30 May 2026 and will apply that behavior to existing projects on 30 October 2026. Every new table migration must therefore make the intended Data API boundary reviewable in SQL:

- enable RLS for every new table in an exposed schema;
- grant only the operations required by `anon` and/or `authenticated`, or explicitly revoke them for service-only tables;
- explicitly grant the required operations to `service_role` when server-side Data API code uses the table;
- grant sequence usage only to roles that need inserts backed by that sequence;
- pair client grants with narrow RLS policies. A grant alone is never authorization.

Prefer per-table statements over broad `ALL TABLES IN SCHEMA public` defaults. This keeps new access deliberate and allows the static CI guard to verify each table.

## Migration Phases

### Initial App Tables

Early migrations create:

- `app_feedback`
- `race_plans`
- `products`
- `affiliate_offers`
- `affiliate_click_events`
- `affiliate_events`

The two affiliate engagement tables are historical only: `20260912172415_decommission_affiliate_engagement_analytics.sql` drops `affiliate_click_events`, `affiliate_events`, their event enum, and the affiliate reporting RPC. `affiliate_offers` remains available for resolving outbound merchant links.

`20260928123934_add_partner_link_settings.sql` adds a separate service-only two-row configuration for global Booking and Decathlon destinations. It seeds disabled standard URLs, permits an optional HTTPS affiliate URL only behind an explicit flag, records a nullable trusted-admin audit reference, and revokes all client privileges. `supabase/tests/partner_link_settings_checks.sql` verifies the privilege boundary and constraints without persisting fixtures.

`20260930115641_add_organizer_social_proofs.sql` adds one service-only proof row per organizer edition. Publication requires recorded consent plus a complete aggregate analytics snapshot; a partial published-order index supports the public landing while all client privileges remain revoked. `supabase/tests/organizer_social_proofs_checks.sql` verifies RLS, explicit grants and the database publication constraint inside a rolled-back transaction.

Important files:

- `supabase/migrations/20241215000000_create_app_feedback.sql`
- `supabase/migrations/20241215010000_create_race_plans.sql`
- `supabase/migrations/20241215030000_create_products_and_affiliate_offers.sql`
- `supabase/migrations/20241215040000_create_affiliate_click_events.sql`
- `supabase/migrations/20241215050000_create_affiliate_events.sql`

### Profile, Subscription, Product Expansion

These migrations add profile and billing support:

- `supabase/migrations/20250624103000_add_user_profiles.sql`
- `supabase/migrations/20250701100000_add_subscriptions_table.sql`
- `supabase/migrations/20250902121500_allow_anon_read_products.sql`
- `supabase/migrations/20250214120000_add_product_url_to_products.sql`
- `supabase/migrations/20260525191426_add_official_product_metadata.sql`
- `supabase/migrations/20260526120000_add_meltonic_products.sql`
- `supabase/migrations/20260526135521_add_meltonic_product_images.sql`

`20260525191426_add_official_product_metadata.sql` adds:

- `products.is_official` as the explicit official/shared catalog flag;
- `products.official_name` to preserve the exact source label from brand imports;
- a one-time backfill/harmonization pass for the current official Baouw, Mulebar, Maurten, Aptonia, and Precision Fuel catalog rows.

`20260526120000_add_meltonic_products.sql` is a data-only shared product catalog migration. It inserts or updates a focused Meltonic trail/ultra effort selection using per-unit nutrition values, harmonized display names, `official_name`, and `is_official = true`. It does not add tables, columns, grants, or RLS policies.

`20260526135521_add_meltonic_product_images.sql` is a data-only follow-up for the Meltonic selection. It updates the official Meltonic rows with public `image_url` values from the corresponding brand product pages and does not change schema, grants, ownership, or RLS policies.

### Trace Era Removed

`supabase/migrations/20251219141801_add_traces.sql` adds trace-era tables, but `supabase/migrations/20250614120000_remove_traces.sql` removes/disables them. Treat `traces`, `trace_points`, and `aid_stations` as legacy unless a maintainer says otherwise.

### Race Catalog to Races

`supabase/migrations/20251220120000_add_race_catalog.sql` creates:

- `race_catalog`
- `race_catalog_aid_stations`
- `plan_aid_stations`
- catalog fields on `race_plans`

`supabase/migrations/20260324000000_refactor_race_catalog_to_races.sql` renames:

- `race_catalog` to `races`
- `race_catalog_aid_stations` to `race_aid_stations`
- `race_plans.catalog_race_id` to `race_id`

It also adds `races.created_by` and `races.is_public`.

### Retired Coach System

Historical migrations added a coach/coachee feature, including `coach_tiers`, `coach_profiles`, `coach_coachees`, `coach_intake_targets`, `coach_invites`, `coach_comments`, coach status columns on `user_profiles`, `race_plans.coach_id`, and coach access policies for `race_plans`.

`supabase/migrations/20260618145940_remove_coach_features.sql` retires that surface by:

- dropping the `coach_*` tables and `coach_tiers`;
- dropping coach-specific columns from `race_plans` and `user_profiles`;
- dropping the coach `race_plans` policies;
- removing `coach_profiles` joins from `public.get_admin_user_rows()`.

Treat older coach migrations as history only. Do not build new schema or RLS behavior on those objects unless the feature is explicitly reintroduced.

### Premium and Trials

Important files:

- `supabase/migrations/20260201090000_add_trial_fields_to_user_profiles.sql`
- `supabase/migrations/20260215090000_add_trial_expired_seen_at_to_user_profiles.sql`
- `supabase/migrations/20260301090000_add_premium_grants.sql`
- `supabase/migrations/20260408100000_initialize_trial_profile_on_user_created.sql`

The auth trigger creates or repairs `user_profiles` with a 15-day trial.

Recent auth metrics migration:

- `supabase/migrations/20260525094919_add_sign_in_metrics_to_user_profiles.sql`
  - adds `user_profiles.sign_in_count`, `first_sign_in_at`, `last_sign_in_at`
  - adds `public.increment_user_sign_in(uuid, timestamptz)` SECURITY DEFINER function (service-role execution)

Mobile onboarding completion migration:

- `supabase/migrations/20260804143259_add_onboarding_completion_to_user_profiles.sql`
  - adds nullable `user_profiles.onboarding_completed_at`;
  - reuses existing owner select/insert/update policies and grants;
  - leaves legacy rows null so the mobile gate can continue its durable-data fallback.

Independent mobile onboarding status migration:

- `supabase/migrations/20260830154837_add_mobile_onboarding_statuses.sql`
  - adds checked, non-null Plan and RaceBook status columns;
  - marks Plan completed for every profile that existed when the migration ran;
  - leaves RaceBook pending so existing runners can discover it;
  - reuses the existing owner-scoped profile policies and grants.

### Race Events and Catalog Enrichment

`supabase/migrations/20260331000000_add_thumbnail_to_race_events.sql` alters `race_events`, but no create-table migration for `race_events` was found.

`supabase/migrations/20260910074418_add_normalized_race_event_geography.sql` adds nullable normalized city, department, region and country names/codes plus paired anchor-city coordinates to `race_events`. Partial indexes support exact administrative filters and bounded coordinate queries. A trigger clears this curated geography when `location` changes without a matching structured update. The same migration backfills eight Search Console-priority events from official organizer pages and `geo.api.gouv.fr`, and refreshes eleven multi-city-aware format labels. It reuses existing event/race RLS and grants and adds no client mutation path.

`supabase/migrations/20260910082051_backfill_catalog_race_event_geography.sql` inventories the remaining live event catalog, fully normalizes 36 additional French anchors through exact INSEE commune matches, and assigns a verified ISO country to the 50 remaining official UTMB international events. International city/admin fields deliberately stay null when the existing official label identifies only a venue, island, province, or ambiguous multi-city event.

`supabase/migrations/20260910083131_correct_translantau_country_code.sql` keeps TransLantau under Hong Kong's distinct ISO `HK` catalog key instead of mainland China's `CN` key.

`supabase/migrations/20260910103118_enrich_catalog_through_may_2027.sql` is an idempotent data-only organizer-source batch. It publishes 15 verified 2027 formats across Trail du Petit Ballon, Grand Trail des Cadourques, and Volvic Volcanic Experience; upserts their canonical visible editions; and stores exact French commune, department, region, country, and anchor coordinates. It reuses the existing Volvic event and preserves the historical 2026 XGTV metrics while correcting its route label. Missing 2027 Volvic D+ values remain null. The migration adds no table, function, trigger, grant, or policy.

`supabase/migrations/20260910144806_seed_trail_ton_chateau_2026.sql` is an idempotent data-only integration for Trail Ton Château on 19 September 2026. It publishes the event, its visible edition, and eight sourced formats; four trail formats reference checksum-verified official GPX objects in private Storage. It also records registration, regulation, social, access, schedule, and runner information, while keeping all Racebooks unpublished and the official logo/colors in an unpublished edition-branding draft. No unsupported aid-station position is created, and the migration changes no schema, grant, function, trigger, or RLS policy.

`supabase/migrations/20260923064926_backfill_public_race_event_website_urls.sql` is an idempotent data-only catalog repair. It fills the 13 live public events whose canonical `race_events.website_url` was empty during the 23 September 2026 audit, using existing verified organizer values or verified official event domains. It also mirrors the selected URL into an empty `organizer_details.officialWebsiteUrl` for dashboard consistency. A non-empty current event or organizer value always wins; the migration changes no schema, visibility flag, ownership, grant, function, trigger, or RLS policy.

<!-- TODO: verify with maintainer: identify the migration or dashboard history that creates race_events and columns used by current code. -->

### Organizer Portal

`supabase/migrations/20260528120000_add_organizer_portal.sql` adds the web organizer portal schema:

- `race_event_claims` for user-submitted event claims;
- `race_event_organizers` for approved event-scoped organizer memberships;
- `race_aid_station_products` for products offered at source race aid stations.

The migration deliberately does not use `races.created_by` for claimed public races. Organizer authorization is event-scoped through `race_event_organizers`, and admin RLS checks use `app_metadata`.

Manual relationship-policy checks live in `supabase/tests/organizer_rls_checks.sql`.

`supabase/migrations/20260618120000_add_race_aid_station_service_flags.sql` extends `race_aid_stations` with `solid_available` and `assistance_allowed`, both defaulting to `true`. It adds no new table, grants, foreign keys, or RLS policies; existing aid-station policies continue to control the rows.

`supabase/migrations/20261029091807_add_race_supporter_points.sql` creates format-scoped supporter points, their RLS/grants, and a service-only atomic replacement function. It also adds the independent Essential `supporter_points` module, enables it by default for existing and newly inserted edition formats, and leaves incomplete organizer drafts out of public reads.

`supabase/migrations/20260824152859_add_relay_course_points.sql` adds nullable `races.participation_mode` plus normalized `race_relay_points`. A handover may link to a ravito with `on delete set null`; public reads require a published Racebook and mutations remain service-role-only.

`supabase/migrations/20260618160000_add_organizer_dashboard_details.sql` extends existing organizer source tables with nullable JSONB:

- `race_events.organizer_details`
- `races.organizer_details`
- `race_aid_stations.organizer_details`

It adds comments on the new columns and deliberately adds no grants, foreign keys, or RLS policies. Existing table row policies plus organizer service-route membership checks remain the access boundary.

`supabase/migrations/20260629123858_add_race_event_favorites_and_updates.sql` adds:

- `user_favorite_race_events` for runner-owned event favorites;
- `race_event_updates` for manual organizer announcements;
- owner RLS for favorites;
- live-event read RLS plus organizer/admin insert RLS for updates.

The manual RLS SQL check file was expanded accordingly so organizer relationship checks now also cover event favorites and update visibility behavior.

`supabase/migrations/20260820130930_add_format_targeted_race_updates.sql` adds nullable `race_event_updates.race_id`, validates event/format consistency in the organizer insert policy, and creates owner-scoped `race_event_update_reads`. The receipt table grants only authenticated select/insert access, requires `auth.uid() = user_id`, and permits inserts only for updates under live events.

`supabase/migrations/20260720120000_add_race_edition_groups.sql` originally added `races.edition_group_id` and `races.series_name` to group yearly rows of one format. The later canonical edition table does not replace that cross-year series grouping.

`supabase/migrations/20260721110000_add_race_event_edition_requests.sql` introduced the former yearly-edition review queue. `20260729110000_add_race_event_publication_requests.sql` retires new edition requests, closes pending legacy rows, and introduces the event publication-review table plus atomic service-role review function.

`supabase/migrations/20260804152041_add_race_event_editions.sql` normalizes yearly event dates into `race_event_editions`, backfills rows from existing event/format dates, attaches formats through `races.edition_id`, restricts the table to service-role routes, and keeps legacy `race_events` date fields synchronized from the current edition. It also scopes publication approval to the current edition.

`supabase/migrations/20260824164101_manage_organizer_edition_visibility_and_deletion.sql` adds default-visible `race_event_editions.is_visible`, database triggers that force every format and Racebook hidden with its edition, and cascade deletion from an edition to its formats. Its service-role-only invoker-security deletion RPC rejects the last edition, atomically selects a replacement current edition, and leaves saved plans detached through their existing race foreign key.

`supabase/migrations/20260824170652_restrict_delete_race_event_edition_rpc.sql` repairs project-level default function grants by explicitly revoking execution on the new edition trigger functions and deletion RPC from `anon` and `authenticated`, while retaining service-role execution only for the deletion RPC.

`supabase/migrations/20260820135823_add_racebook_publication_control.sql` separates course catalog visibility from Racebook publication. It adds `races.racebook_is_live` plus durable admin approval provenance, replaces the publication-review function, and adds the service-role-only admin event switch function. As a safety migration it keeps organizer-managed courses live in the catalog but resets their Racebooks to hidden/unapproved for one fresh admin validation pass.

`supabase/migrations/20261119170000_add_render_job_auto_draft.sql` adds `video_render_jobs.auto_draft boolean not null default false` (the admin asked for the Instagram draft at launch time, one-click reel), `social_posts.auto_generated boolean not null default false` (the draft was created by the render completion) and the partial unique index `social_posts_auto_generated_video_job_uidx (video_job_id) where auto_generated and video_job_id is not null` (at most one automatic draft per render, which makes a retried completion callback idempotent in the database). Additive only: existing rows default to false, RLS and grants unchanged (service role only). `supabase/tests/video_render_jobs_checks.sql` and `supabase/tests/social_posts_checks.sql` check the columns and the index. Decision: [reel highlights and figures](../08-decisions/2026-11-19-reel-highlights-and-figures.md) (12).

`supabase/migrations/20261119160000_add_reel_content.sql` adds a nullable `content jsonb` to `video_narrations` and to `video_render_jobs` (highlights reel text: hook, script segments, call to action, caption, hashtags, cover text), each constrained to a JSON object when set. Additive only: no backfill (older rows stay null), RLS and grants unchanged (service role only). `supabase/tests/video_narrations_checks.sql` and `supabase/tests/video_render_jobs_checks.sql` check the columns and constraints. Decision: [reel highlights and figures](../08-decisions/2026-11-19-reel-highlights-and-figures.md) (10).

`supabase/migrations/20261119150000_add_race_events_short_name.sql` adds the nullable `race_events.short_name` (reel hook name: null, or 1-40 characters once trimmed without « … », `race_events_short_name_check`). Additive only: no backfill, policy, grant, view or function change; admin routes read and write it with the service role. `supabase/tests/race_events_short_name_checks.sql` checks it inside a rolled-back transaction.

`supabase/migrations/20260910170144_separate_racebook_preview_visibility.sql` separates private organizer demo selection from runner publication. It adds `races.racebook_preview_is_visible`, enforces that a runner-live RaceBook remains preview-selected, and adds a service-role-only atomic edition publication function that publishes only selected, complete, catalog-live formats under an active paid or complimentary entitlement.

`supabase/migrations/20260910210621_align_organizer_format_visibility_states.sql` aligns the per-format Organizer states across course and RaceBook visibility. The service-only invoker RPC locks the format and atomically writes public as true/true/true or private as false/true/false for course live, preview selection, and RaceBook live; the membership-checked route writes masked as false/false/false in one update. Existing organizer-managed formats without a public RaceBook are normalized to non-live. The migration also narrows `races_select` so non-live public-source rows are readable only by their creator, an active parent-event organizer, or a trusted `app_metadata` admin, and prevents re-showing an edition from implicitly publishing its complete formats.

`supabase/migrations/20260911091935_fix_bulk_organizer_racebook_publication.sql` repairs the edition publication RPC after the three-state alignment. Selected complete public-source formats now move atomically from private to public by setting course, preview, and RaceBook visibility true; the function no longer filters out the private rows it is supposed to publish. It remains `SECURITY INVOKER` and executable only by `service_role`.

`supabase/migrations/20260911114106_expose_private_formats_in_visible_catalog.sql` makes preview-selected private formats readable in the runner course catalog whenever their parent event and optional edition are visible. Its private fixed-search-path helper returns only that parent-visibility boolean and avoids exposing edition rows through the Data API. Masked formats remain excluded, and `racebook_is_live` continues to gate the runner RaceBook action independently.

`supabase/migrations/20260910204823_add_organizer_dashboard_onboarding.sql` adds the nullable `race_event_organizers.dashboard_onboarding_completed_at` marker. It is intentionally membership-scoped so each organizer sees the dashboard guide once per event. The column reuses the existing membership RLS and grants; completion writes remain behind a bearer-authenticated, active-membership-checked service route. `supabase/tests/organizer_dashboard_onboarding_checks.sql` verifies the nullable timestamp contract and the retained owner read policy.

`supabase/migrations/20260908093008_add_organizer_offer_modules_v2.sql` replaces the legacy RaceBook/Pro tiers with Essential/Complete/Signature, adds service-only edition/format module settings, configuration completion, legacy-rights conversion, content-aware backfill, payment-path recalculation and module-aware public RLS policies. Its optional-content backfill gives the lateral `UNION` output an explicit `module_key` alias so every PostgreSQL version resolves the inserted column deterministically.

`supabase/migrations/20260911073318_add_organizer_manual_payments_and_invoices.sql` adds Stripe/virement payment channels, admin and invoice audit fields, the `manual_payment` entitlement source, and the private 10 MB PDF-only `organizer-invoices` bucket. Its service-role-only invoker RPC records a paid EUR bank transfer and recalculates the entitlement atomically while rejecting future dates, duplicates, and downgrades; the entitlement SQL checks cover complimentary-override conversion and function privileges.

`supabase/migrations/20260911093649_add_organizer_publication_grant_origin.sql` separates operational Admin grants from explicit Offert grants with the `complimentary` source. Its service-role-only invoker RPC lets the admin change pack/origin, while accepting Stripe or virement only when the valid payment ledger resolves to the requested tier and channel.

`supabase/migrations/20260911110037_fix_organizer_publication_and_manual_payment_consistency.sql` aligns single-format publication with the server route by accepting active event organizers or trusted Auth app-metadata admins, while retaining service-role-only execution, readiness, edition, and entitlement checks. It also lets a real direct bank transfer replace a higher Admin/Offert grant with the paid tier actually selected; ledger-backed duplicate and downgrade protections remain unchanged.

`supabase/migrations/20260912172228_remove_trail_ton_chateau_vat.sql` is an idempotent data correction for the paid Essential bank transfer of Trail Ton Château 2026. It changes the known 20% tax amount to zero and recomputes the total from HT, without changing the payment status, entitlement, invoice metadata, grants, functions, or RLS.

`supabase/migrations/20260915100443_add_generated_organizer_invoices.sql` adds chronological generated-invoice metadata to the service-only organizer payment ledger. A service-role-only invoker wrapper records the VAT-exempt bank transfer, recalculates its entitlement, then serializes yearly number allocation and stores the legal snapshot in the same transaction. A trigger prevents later mutation or deletion of issued financial/legal facts while allowing private PDF attachment repair. Existing attached PDFs are marked `uploaded`; no client table or Storage privilege is added. `supabase/tests/organizer_generated_invoice_checks.sql` covers numbering, wrapper privileges, mutation rejection, and deletion rejection.

`supabase/migrations/20260915104528_add_organizer_edition_capability_grants.sql` adds the service-only, edition-scoped complimentary module projection. V1 allowlists `racebook_analytics.view`; one current row per edition/capability retains grant/revoke actors and timestamps independently from commercial pack changes. Its grant/revoke RPC is security-invoker and service-role-only. `supabase/tests/organizer_edition_capability_grants_checks.sql` covers RLS, privileges, lifecycle, tier independence and invalid input.

`supabase/migrations/20261109190500_separate_organizer_invoices_and_feature_grants.sql` adds independent service-only manual invoices and the global feature-price catalog, expands complimentary access to fourteen exact feature keys, and introduces service-role-only issuance/correction and settlement RPCs. It preserves legacy payment-backed invoices, shares their yearly numbering sequence, and never recalculates entitlements. `supabase/tests/organizer_manual_invoices_checks.sql` covers privileges, pricing totals, immutability, replacement and rights independence.

`supabase/migrations/20261109192905_remove_organizer_gift_feature_prices.sql` removes standalone price/currency columns from the feature catalog, restricts catalog administration to availability, and rejects monetary values on new gifted-feature invoice lines. It automatically issues a pack-only corrective invoice for each still-active unpaid legacy valued-gift invoice while retaining the immutable original; missing corrective PDFs are generated by the authorized download routes. The migration aborts if a matching active invoice has already been paid.

`supabase/migrations/20260911120508_fix_single_format_publication_admin_check.sql` repairs the service-only single-format publication RPC. The service role cannot read `auth.users` directly, so a private fixed-output security-definer helper now performs only the trusted `raw_app_meta_data` admin lookup; the mutating RPC remains security-invoker and service-role-only. Active organizers and trusted admins can publish one complete format under a visible, entitled edition without broadening Auth-table grants.

`supabase/migrations/20260820164141_target_racebook_publication_requests.sql` adds nullable legacy-compatible `race_id` targeting to publication requests, changes pending uniqueness from event scope to format scope, binds organizer inserts to a race under the same managed event, and makes first approval publish only that requested format and its own edition. The admin event-wide switch remains current-edition scoped and closes only matching pending requests.

`supabase/migrations/20260821143417_add_organizer_imports_bucket.sql` adds the private `organizer-imports` bucket with a 25 MB PDF/JPEG/PNG/WebP limit. Authenticated users may insert and delete only objects whose first path segment matches their own auth user id. The organizer website-import route uses service-role access to read and delete these temporary objects after analysis; no document is persisted as race-event data.

`supabase/migrations/20260826090000_allow_event_level_publication_requests.sql` reverts the organizer insert policy so `race_id` may be null again, restoring one event-level publication request per event/current-edition. `review_race_event_publication_request` already supported this null-`race_id` branch (added in `20260820164141_target_racebook_publication_requests.sql`) by approving every complete format of the current edition at once, so no function changes were needed.

`supabase/migrations/20260824114439_add_organizer_import_sessions_and_drafts.sql` implements the database boundary for two-pass Organizer imports:

- adds `races.data_status` and `missing_required_fields`, defaulting existing rows to complete;
- enforces hidden incomplete drafts and explicit zero/null sentinels for required unknowns;
- creates service-only `organizer_import_sessions` with a two-hour default expiry and event/edition scope validation;
- adds invoker-security, service-role-only RPCs for atomic format confirmation and allowlisted field application, including optional explicit aid-station replacement;
- configures an hourly Vault-authenticated pg_cron GET to the web cleanup route when `web_app_url` and `cron_secret` exist.

The companion `supabase/tests/organizer_import_sessions_checks.sql` checks privileges, RLS, strict payload rejection, draft creation, explicit station replacement, and that a draft completed by an import stays private (`is_live = false`) until the organizer publishes it.

`supabase/migrations/20261202170000_open_organizer_import_with_daily_quota.sql` opens the import to every organizer of an event: it adds the service-only `organizer_import_usage` table with `organizer_import_quota_status` and `claim_organizer_import_usage` (three analyses per account and rolling 24 hours), redefines `apply_organizer_import_field_patches` with that single `is_live` change, and schedules the hourly `organizer-import-cleanup-hourly` job, which had never been scheduled in production. Its companion `supabase/tests/organizer_import_usage_checks.sql` checks privileges and which analyses count. See [organizer_import_usage](tables/organizer-import-usage.md).

`supabase/migrations/20260829115507_add_organizer_edition_offers.sql` adds service-only organizer entitlement and Stripe transaction tables, backfills Pro for already approved/published editions, and initializes other editions at Visibilité. Its invoker RPCs recalculate rights, publish paid RaceBooks, and audit admin changes. It also removes direct authenticated notification, relay, and station-product mutations. `supabase/tests/organizer_edition_entitlements_checks.sql` verifies the base, upgrade, and refund transitions.

`supabase/migrations/20260829204139_ensure_race_event_editions_for_formats.sql` repairs events/formats created after the original edition backfill: it creates missing event-year editions, attaches every dated event format, selects a current edition when absent, and installs an invoker trigger that atomically upserts future missing memberships under a per-event transaction advisory lock. It changes no client table grants or RLS policy.

`supabase/migrations/20260829204018_add_racebook_edition_sponsors.sql` adds service-only `race_event_edition_sponsors`, ordered loading/banner placements, aggregate click counts, and an atomic race/edition-validated redirect increment RPC. RLS and explicit privilege revokes keep clients behind server routes. A transaction advisory lock plus trigger enforces ten sponsors per edition and two active loading sponsors even under concurrent writes. `supabase/tests/racebook_sponsors_checks.sql` verifies RLS, privileges, both limits, and the atomic click/impression increments inside a rollback transaction. Its impression fixture selects an already-published, preview-visible RaceBook instead of trying to bypass catalog-completeness or edition-visibility triggers with direct updates.

`supabase/migrations/20260924093224_add_racebook_sponsor_presentation_analytics.sql` extends those service-only rows with a constrained partnership level, optional category, exact contextual placement, and aggregate impression count. Its service-role-only invoker RPC increments only an eligible placement belonging to a published, preview-visible RaceBook in the same edition. The migration also assigns representative hierarchy and contextual roles to the fictitious Trail TST sponsor fixture; it does not expose the table to clients or retain impression-level identity/history. Deploy this migration before the matching Web build because organizer sponsor mutations write the new columns; mobile/public reads remain backward-compatible during the rollout.

`supabase/migrations/20260910081049_add_atomic_organizer_course_collections.sql` replaces multi-request Organizer mutations with parent-locked invoker RPCs for ravitos, station-product links, relay points, organizer product creation plus attachment, and complete sponsor ordering. All functions use an empty search path, revoke execution from client roles, grant only `service_role`, validate parent ownership before writes, and roll back the full operation on failure. `supabase/tests/organizer_atomic_course_collections_checks.sql` and the sponsor SQL checks exercise privileges, ownership rejection and rollback behavior.

`supabase/migrations/20260907171043_add_racebook_edition_branding.sql` adds the service-only edition branding draft/published projection, strict hex and publication-state constraints, and an invoker-security atomic publish function. Explicit client revokes and service-role grants keep both states behind server routes. `supabase/tests/racebook_branding_checks.sql` verifies RLS, privileges, one-row edition scope, cascade, malformed-color rejection, and atomic publication.

`supabase/migrations/20260928192654_update_default_racebook_accent_color.sql` changes the RaceBook accent default from the former burnt orange to alpine blue `#3F6F8F`. It backfills draft and published accents only when the corresponding stored primary/accent pair still matches the former Pace Yourself defaults, leaving organizer-customized palettes unchanged. It changes no grants, policies, functions, or ownership semantics.

### Admin KPI Aggregates

`supabase/migrations/20260903095451_add_admin_kpi_aggregates.sql` originally added reporting indexes for plans, affiliate events, and organizer payments plus two service-role-only aggregate functions. `get_admin_growth_metrics` remains the Europe/Paris-bounded source for account, mature 24-hour activation, plan, effective Premium, organizer cohort, commercial revenue, and follow-up metrics. The later `20260912172415_decommission_affiliate_engagement_analytics.sql` removes the obsolete affiliate indexes with their tables and drops `get_admin_affiliate_metrics`.

The aggregate migration adds no table or client-facing policy. App routes must authenticate a trusted admin before invoking the remaining growth function with the server-side service key.

### Racebook Showcase Data

`supabase/migrations/20260827093348_seed_trail_tst_demo_event.sql` is a data-only, idempotent showcase seed. It publishes the fictional `Trail TST` 2026 event with three complete formats (18 km, 42 km, and an 82 km solo/relay format), organizer JSONB details, ordered ravitos, official product links, and two relay handover points. The referenced cover and GPX objects live under `race-images/trail-tst/2026/` and `race-gpx/trail-tst/2026/`; repository copies live under `supabase/demo-assets/` so the fixture remains reproducible. It changes no table, grant, function, trigger, or RLS policy.

The seed GPX copies under `supabase/demo-assets/trail-tst-{18,42,82}.gpx` are regenerated by `scripts/demo-gpx/generate-trail-tst-gpx.mjs` (dense loops matching the catalog distance, D+ and aid stations, 2026-11-23); replacing the production Storage objects is a separate script, `scripts/demo-gpx/upload-trail-tst-gpx.mjs`, pending maintainer approval (see [public-race-discovery.md](../03-business-rules/public-race-discovery.md)). No migration changes the stored hashes.

`supabase/migrations/20260829204032_seed_trail_tst_sponsors.sql` idempotently adds the fictitious Nivalis Outdoor and Torrent Libre loading/banner sponsors plus the banner-only Refuge 1800 sponsor to the shared Trail TST 2026 edition. Their transparent raster emblems live under `supabase/demo-assets/sponsors/` and `race-images/trail-tst/2026/sponsors/`; all target URLs use identified `example.com` demo links and counters start at zero.

`supabase/migrations/20260827134209_remove_tst_82_course_constraint_notes.sql` removes the two fictional free-text schedule constraint notes from the TST 82 showcase format. It preserves the representative start time, finish cutoff, ravitos, and per-station cutoff times, and changes no schema or access policy.

### Final Organizer Roadbook Data

`supabase/migrations/20260829080943_update_amazeaunes_2026_final_roadbook.sql` is an idempotent data-only synchronization for the final Les Amaz’Eaunes 2026 roadbook. It moves the canonical edition and all five format dates to 13 September 2026, preserves existing distances and elevation values that the roadbook does not refine, and updates confirmed start times, warm-ups, bib pickup, access, parking, road restrictions, equipment, safety, and service details. It does not invent course geometry or ravito locations, and changes no table, grant, function, trigger, or RLS policy.

`supabase/migrations/20260907111600_integrate_la_tourun_2026.sql` is an idempotent data-only integration for the existing La Tou’Run event and its canonical 2026 edition. It adds the three timed trail formats and two solidarity walks from the KMS event page and official regulation, plus sourced event logistics, start times, registration links, bib pickup, access, safety, and service details. Four formats are complete and course-visible. The 6 km walk remains a hidden draft with `elevation_gain_m` explicitly missing because neither source publishes its elevation gain. No GPX geometry or precisely positioned ravito is invented, every Racebook remains unpublished, and the migration changes no schema, grant, function, trigger, or RLS policy.

`supabase/migrations/20260910061433_import_utmb_world_series_catalog_2026_2027.sql` is an idempotent data-only import generated from the official UTMB World Series event payload and race API snapshot on 10 September 2026. It creates or refreshes 55 event identities, their canonical upcoming editions, and 268 complete public formats dated from 11 September 2026 through 27 August 2027. Stable official tenant/race ids, unique legacy matching, transactional ambiguity checks, and a final count assertion prevent duplicate or collapsed formats. Existing matched GPX-derived metrics are preserved; new formats use official distance/D+ and keep GPX null. It changes no schema, grant, function, trigger, or RLS policy.

### Public Course Slug Redirects

`supabase/migrations/20260828161008_add_race_slug_redirects.sql` adds the durable `race_slug_redirects` mapping, a parent-visibility-gated public select policy, and explicit Data API grants. Its invoker-security trigger reserves every former slug during a race rename and rejects reuse on insert/update; the service-role-only `rename_race_slug(uuid, text)` RPC performs reviewed renames atomically.

`supabase/tests/race_slug_redirects_checks.sql` is the rollback-only manual verification for grants, RLS, invoker security, repeated renames, web visibility, non-public targets, and reserved-slug rejection. This change does not apply the migration or rename catalog rows automatically.

### Independent Web and Mobile Course Visibility

`supabase/migrations/20260923070437_separate_web_and_mobile_race_visibility.sql` adds the durable `races.web_catalog_is_live` flag. It backfills current public/mobile courses and previously approved organizer publications, promotes future public mobile publications through an invoker trigger, preserves web visibility when mobile format or edition state is hidden, and clears it whenever `is_public` becomes false. It deliberately leaves client RLS unchanged; server-rendered web loaders use service role with explicit safe columns. A partial `(race_date, name)` index supports the web catalog order.

`supabase/tests/web_race_visibility_checks.sql` verifies the column default, trigger security and execute revocations, service visibility for a web-public/mobile-hidden row, continued client denial for a masked row, the `is_live` mobile filter, and non-public clearing.

### Plan Recap Sharing

`supabase/migrations/20260609091933_add_plan_share_links.sql` adds `plan_share_links` for public crew recap links generated from mobile saved plans.

The migration:

- stores only a SHA-256 `token_hash`, never the raw public URL token;
- stores a bounded `snapshot` JSONB payload with `snapshot_schema_version = 1`;
- references `race_plans(id)` with cascade delete and `auth.users(id)` for ownership;
- enables RLS with owner policies and parent `race_plans.user_id = auth.uid()` checks;
- grants direct table privileges to `authenticated`, not `anon`, because public reads go through the Next.js server page.

`supabase/migrations/20260609143056_add_plan_share_crew_state.sql` adds `plan_share_links.crew_state` as a bounded JSONB payload for public crew-side tracking. It does not add anon grants or new policies because reads and writes still resolve the secret token through Next.js service-role routes.

### Push Notifications and Cron

Push support comes from:

- `supabase/migrations/20260504120000_add_push_notifications.sql`
- `supabase/migrations/20260504133000_schedule_push_reminders_with_supabase_cron.sql`
- `supabase/migrations/20260504094253_fix_push_reminders_cron_auth.sql`

The later cron auth migration should be treated as the effective schedule/auth implementation.

Organizer import cleanup additionally uses `organizer-import-cleanup-hourly` at minute 17 of each hour. Unlike data-only purges, it calls `/api/cron/organizer-import-cleanup` so the route can remove private Storage objects before deleting expired session rows.

### Runner Sale Amounts

`20261123220100_record_runner_sale_amounts.sql` (additive, idempotent, RLS and grants unchanged) adds nullable charge columns — `amount_minor` (TTC, minor units), `currency`, `store_takehome_rate`, `store_tax_rate` — to `runner_billing_events`, `runner_plan_unlocks` and `runner_support_purchases`, and the latest charged period (`last_amount_minor`, `last_currency`, `last_charged_at`, `last_store_*`) to `runner_subscription_accounts`. It adds the immutable helper `runner_currency_minor_factor(text)` (service role only), backfills journaled RevenueCat and Stripe Checkout payloads into `runner_billing_events` and then the unlocks of the same provider transaction, replaces `claim_runner_plan_unlock` with the same signature (it now copies the journaled charge), and drops/recreates `record_runner_support_event` with 4 optional trailing amount parameters (grants re-applied). `supabase/tests/runner_support_purchase_checks.sql` uses the new signature and checks that a support charge is recorded once and never overwritten. See [Runner Billing Tables](tables/runner-billing.md) « Sale amounts ».

## Adding a Migration

1. Read the relevant table doc under `docs/02-database/tables`.
2. Read current migrations that last touched the table.
3. Run `npx supabase migration new <descriptive-name>` to create the timestamped SQL file; do not invent the filename manually.
4. Write idempotent DDL where possible with `if exists` / `if not exists`.
5. Enable RLS for every new table in an exposed schema and add the required policies in the same migration.
6. Add an explicit per-role `GRANT` or `REVOKE` decision for `anon`, `authenticated`, and `service_role`; include sequence privileges when required.
7. Add comments or tests for SECURITY DEFINER functions.
8. Update this docs tree in the same PR/branch.

## Gotchas

- `20261102063210_add_runner_launch_grandfathering.sql` was first committed as `20261031092049_…`, but production recorded it under `20261102063210` (applied outside the workflow, byte-identical content). The file was renamed to the recorded version on 2026-11-04 so the history check reconciles; `20261031092338` and `20261101120000` were still pending in production at that date and apply out of order through `--include-all`.

- In PL/pgSQL, never name a local variable like a column the function queries (`race_id`, `edition_id`…): Postgres raises `42702 ambiguous` at runtime only, never at `create function`. Prefix variables (`v_`) and alias tables. `publish_racebook_snapshots` shipped broken this way until `20261109080000`.
- Do not copy old `race_catalog` DDL from `docs/_archive/db/schema.sql`.
- Do not add `user_metadata` admin checks in new policies.
- Do not grant authority from `user_profiles.role`; the final security migration keeps it as server-managed legacy data only.
- Do not use `supabase migration repair` merely to make a deployment continue. First reconcile the actual remote schema with repository history in a reviewed change; the production workflow intentionally fails on remote-only versions.
- Never rename or regenerate the timestamp of a migration after applying it to a linked environment. If local and remote versions diverge, compare the recorded remote statement and effective schema first, then preserve the already-applied version in the repository when they describe the same change.
- A clean local migration reset is not currently reproducible from this repository because the Supabase config and part of the schema baseline are absent. Static CI is a guard, not proof that all migrations or rollback tests execute successfully.
- New `public` tables require explicit Data API privilege decisions. RLS without a `GRANT` can produce `42501 permission denied`; a `GRANT` without RLS can expose unintended rows.
- If a migration references `auth.users`, prefer a SECURITY DEFINER function or server/service-role route for reads.
- When a route already expects a column not visible in migrations, add a conflict marker in docs and verify live schema before migration work.
- The organizer portal migration references `race_events`; its create-table migration is still not visible here, so verify live schema before changing event-level DDL.
- Adding columns to an existing exposed table can reuse the table's RLS policies, but route code must still map legacy missing values safely.
- Normalized geography remains nullable. Exact catalog filters must exclude uncurated rows, and display-location edits must not leave old city/region codes attached.
- `races.edition_group_id` groups a format series across years; `races.edition_id` identifies the canonical event-year row. Do not substitute one for the other.
- `race_event_editions` is service-role-only. Organizer writes must remain behind active membership checks in server routes.
- `organizer_social_proofs` is also service-role-only. Refresh its aggregate values through the trusted admin route; do not grant direct public reads merely because the sanitized published projection is displayed on a public page.
- Name lateral/union-derived backfill columns explicitly when an outer query references them; PostgreSQL does not derive a stable business-facing alias from a cast literal.
- Edition deletion must go through `delete_race_event_edition`; direct row deletion would lose the last-edition guard and replacement-current selection even though the format cascade would still apply.
- Keep first Racebook approval provenance durable; current format and edition publication routes atomically manage catalog and RaceBook visibility after organizer/admin authorization and entitlement checks. Do not restore retired edition-review inserts.
- Superseding rule: new publication authorization comes from the edition entitlement, not a new admin request. Historical publication requests remain for audit and compatibility approvals, which now grant Pro.
- Organizer dashboard JSONB columns are nullable progressive metadata. Keep public/mobile queries explicit when they should not expose organizer draft details.
- Event-favorite and organizer-update migrations are intentionally event-scoped on `race_events`; do not move them to `races` without revisiting mobile catalog pinning and notification contracts.
- Do not use ownership columns such as `created_by` as a proxy for catalog state when a dedicated metadata field exists. `products.is_official` is the source of truth for official/shared catalog rows.
- Data-only brand imports created after official product metadata should populate `official_name` and `is_official` in the same migration.
- Product image backfills for official catalog rows should update `products.image_url` without changing ownership or visibility semantics.
- Public link migrations should not store raw share tokens. Hash tokens server-side and keep public reads behind a service-role route/page that validates expiry and revocation.
- Public crew tracking state belongs beside the share snapshot, not in the private plan JSON. Keep it bounded and route-mediated.
- Column-only onboarding markers on `user_profiles` must keep owner-scoped writes and must not use a fabricated profile preference as a completion signal.
- Temporary organizer roadbooks belong only in `organizer-imports`, never in `race-gpx` or public image buckets. Keep owner-folder checks on browser upload/delete policies and service-route cleanup in a `finally` block.
- Do not replace the Organizer cleanup HTTP job with a direct SQL row purge: deleting the manifest first can orphan temporary Storage objects.
- Keep the `Trail TST` seed ids and Storage paths stable. Re-running the migration updates the showcase rows in place; changing ids or paths would create duplicate catalog entries or broken map/profile assets.
- Keep sponsor schema and showcase seed migrations separate: the first establishes security/invariants, while the idempotent TST data migration assumes the fixed demo edition already exists.
- Organizer collection RPCs must remain `SECURITY INVOKER`, service-role-only and parent-locked. Moving validation back into route-side write loops would reintroduce partial saves and N+1 mutations.
- Complimentary capability grants supplement rather than mutate `organizer_edition_entitlements`; never erase them while recalculating or changing a pack.
- Parenthesize a SQL `CASE` expression used inside a PL/pgSQL `IF` condition so its internal `THEN` cannot terminate the procedural condition during migration parsing.
- Never deploy course-slug edits before the redirect migration. Review the GET-only slug audit first, then use the service-only RPC for approved rows so the old URL and canonical target change in one transaction.

## Related Docs

- [Schema Overview](schema-overview.md)
- [RLS Policies](rls-policies.md)
- [Add New Table](../06-workflows/add-new-table.md)
- [Add RLS Policy](../06-workflows/add-rls-policy.md)
- [Organizer Race Management](../03-business-rules/organizer-race-management.md)
- [Race Slug Redirects](tables/race-slug-redirects.md)
- [Video Render Jobs](tables/video-render-jobs.md)
- [Social Posts](tables/social-posts.md)

## Races, one source per fact (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

`20261229150000_single_race_gpx_and_location_source.sql` adds the trigger `mirror_race_gpx_legacy_columns`, extends `enforce_race_catalog_completeness` (an empty `location_text` takes `location`) and fills the 70 rows concerned. No column is dropped. See [Races: one source for the GPX and the place](tables/races.md#one-source-for-the-gpx-and-the-place-2026-12-29).

## Orphan plan GPX (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

`20261229130000_clean_orphan_plan_gpx.sql` adds `list_orphan_plan_gpx(p_limit)` (`SECURITY DEFINER`, empty search path, service role only) and the daily pg_cron job `plan-gpx-cleanup` (05:07 UTC, `POST /api/cron/plan-gpx-cleanup`). No table, no destructive statement. The first two runs after release remove the files already left behind (84 on 2026-12-29, about 55 MB).

## Inactive empty guests (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

`20261229170000_purge_inactive_empty_guests.sql` adds `purge_inactive_empty_guests(p_limit)` (security invoker, empty search path, no API role may run it) and the daily pg_cron job `inactive-guests-purge` (04:43 UTC, SQL only). The migration deletes nothing itself, and no guest is 6 months old before 2027-02-26. See [user_profiles](tables/user-profiles.md#inactive-empty-guests-are-deleted-2026-12-29).

## Any video on Instagram and Facebook (2027-01-02)

<!-- NEEDS REVIEW: 2027-01-02 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

`20270102120000_add_social_video_uploads.sql` adds the service-only table `social_video_uploads`, and on `social_posts` the `facebook` platform, `video_upload_id` and `is_ai_generated` (default false). Additive: existing rows are unchanged and stay valid. Apply it with, or before, the web release that reads these columns. See [social_posts](tables/social-posts.md).

`20270102150000_add_social_comments.sql` adds the service-only table `social_comments` (additive, no foreign key, no new cron job: it uses the publishing tick). See [social_comments](tables/social-comments.md).

`20270102180000_add_social_video_covers.sql` adds the nullable `cover_*` columns of `social_video_uploads` (additive, no new grant, the cover image follows the same upload exchange as the video). See [social_video_uploads](tables/social-video-uploads.md).
