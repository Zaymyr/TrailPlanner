---
# Courses date scrubber (2026-12-29): the mobile catalog list gains a date handle on its right edge (`CatalogDateScrubber`) and computed row heights; same reads, no schema or RLS change.
title: Schema Overview
# RaceBook request (2026-12-28): the mobile catalog query also reads `race_events.slug` and `website_url` (already public) to prepare the mail; no table, column or RLS change.
scope: database
last_verified: 2026-12-08
# Complete catalogue reads (2026-12-24): PostgREST cuts any response at 1,000 rows, so catalogue lists are read page by page on `id` (`lib/supabase-paged-read.ts`) and sorted in code; `getPublicRaces` throws `PublicRacesUnavailableError` instead of returning a partial or empty list. No schema, RLS or visibility rule changes.
# Favorite analytics (2026-12-17): mobile `race favorite updated` now also sends the catalog `event_name`; no read, schema or RLS change.
# Supporter onboarding (2026-11-18): `user_profiles.supporter_onboarding_status` (migration 20261118200000) joins the Plan/RaceBook statuses; the mobile guided catalog gains a `supporter` mode over the same public event list, no other table or RLS change.
# Inbox push badge (2026-11-18): apps/web/lib/push.ts adds an iOS badge only to admin inbox pushes (unread user_notifications count); race event update pushes, schema and RLS are unchanged.
# Livret supporter private preview (2026-11-18): the catalog Livret supporter entry admits active organizers of a private event (preview only); runner badge, data and contracts unchanged.
ai_priority: high
related_files:
  - supabase/migrations/20270102150000_add_social_comments.sql
  - supabase/migrations/20270102120000_add_social_video_uploads.sql
  - supabase/migrations/20261126090000_course_terrain.sql
  - supabase/migrations/20261123150000_admin_logs_service_privileges.sql
  - supabase/migrations/20261116150000_add_organizer_demo_requests.sql
  - supabase/migrations/20261119130000_add_social_posts.sql
  - supabase/migrations/20261119170000_add_render_job_auto_draft.sql
  - supabase/migrations/20261122100000_add_flyover_video_orders.sql
  - supabase/tests/flyover_video_orders_checks.sql
  - supabase/migrations/20261123090000_admin_system_health.sql
  - supabase/tests/admin_system_health_checks.sql
  - supabase/migrations/20261123120000_admin_audit_log.sql
  - supabase/tests/admin_audit_log_checks.sql
  - supabase/migrations/20261122200000_flyover_presets_and_story_mode.sql
  - supabase/tests/social_posts_checks.sql
  - supabase/tests/organizer_demo_requests_checks.sql
  - supabase/migrations/20261116180000_add_feedback_surveys.sql
  - supabase/migrations/20261116200000_add_feedback_survey_single_user_audience.sql
  - supabase/tests/feedback_survey_checks.sql
  - supabase/migrations/20261106142000_add_lut_by_night_2026_gpx.sql
  - supabase/migrations/20261105180000_add_app_feedback_review.sql
  - supabase/tests/app_feedback_review_checks.sql
  - supabase/migrations
  - supabase/migrations/20261105115106_admin_user_notifications.sql
  - supabase/tests/admin_user_notifications_checks.sql
  - supabase/migrations/20261105082511_enrich_saintelyon_2026_formats.sql
  - supabase/migrations/20260914055319_harden_privileged_database_access.sql
  - supabase/migrations/20260930104930_remove_personal_race_creation.sql
  - supabase/tests/privileged_database_access_checks.sql
  - supabase/migrations/20260618160000_add_organizer_dashboard_details.sql
  - supabase/migrations/20260629123858_add_race_event_favorites_and_updates.sql
  - supabase/migrations/20260820130930_add_format_targeted_race_updates.sql
  - supabase/migrations/20260820135823_add_racebook_publication_control.sql
  - supabase/migrations/20260820164141_target_racebook_publication_requests.sql
  - supabase/migrations/20260824114439_add_organizer_import_sessions_and_drafts.sql
  - supabase/migrations/20261202170000_open_organizer_import_with_daily_quota.sql
  - supabase/migrations/20260824152859_add_relay_course_points.sql
  - supabase/migrations/20260907160043_add_structured_racebook_content.sql
  - supabase/migrations/20260907170842_fix_structured_racebook_rls_dependencies.sql
  - supabase/migrations/20260907171043_add_racebook_edition_branding.sql
  - supabase/migrations/20260928192654_update_default_racebook_accent_color.sql
  - supabase/migrations/20260910074418_add_normalized_race_event_geography.sql
  - supabase/migrations/20260910081049_add_atomic_organizer_course_collections.sql
  - supabase/migrations/20260910082051_backfill_catalog_race_event_geography.sql
  - supabase/migrations/20260910103118_enrich_catalog_through_may_2027.sql
  - supabase/migrations/20260910144806_seed_trail_ton_chateau_2026.sql
  - supabase/migrations/20260923064926_backfill_public_race_event_website_urls.sql
  - supabase/migrations/20260910210621_align_organizer_format_visibility_states.sql
  - supabase/migrations/20260911091935_fix_bulk_organizer_racebook_publication.sql
  - supabase/migrations/20260911110037_fix_organizer_publication_and_manual_payment_consistency.sql
  - supabase/migrations/20260911114106_expose_private_formats_in_visible_catalog.sql
  - supabase/migrations/20260923070437_separate_web_and_mobile_race_visibility.sql
  - supabase/migrations/20260911120508_fix_single_format_publication_admin_check.sql
  - supabase/migrations/20260912172415_decommission_affiliate_engagement_analytics.sql
  - supabase/migrations/20260928123934_add_partner_link_settings.sql
  - supabase/tests/partner_link_settings_checks.sql
  - supabase/migrations/20260912172228_remove_trail_ton_chateau_vat.sql
  - supabase/migrations/20260915100443_add_generated_organizer_invoices.sql
  - supabase/tests/organizer_generated_invoice_checks.sql
  - supabase/migrations/20260915104528_add_organizer_edition_capability_grants.sql
  - supabase/tests/organizer_edition_capability_grants_checks.sql
  - supabase/migrations/20261109190500_separate_organizer_invoices_and_feature_grants.sql
  - supabase/migrations/20261109192905_remove_organizer_gift_feature_prices.sql
  - supabase/tests/organizer_manual_invoices_checks.sql
  - supabase/migrations/20260910083131_correct_translantau_country_code.sql
  - supabase/tests/racebook_branding_checks.sql
  - supabase/tests/structured_racebook_content_checks.sql
  - supabase/migrations/20260824164101_manage_organizer_edition_visibility_and_deletion.sql
  - supabase/migrations/20260827093348_seed_trail_tst_demo_event.sql
  - supabase/migrations/20260827134209_remove_tst_82_course_constraint_notes.sql
  - supabase/migrations/20260828161008_add_race_slug_redirects.sql
  - supabase/migrations/20260829080943_update_amazeaunes_2026_final_roadbook.sql
  - supabase/migrations/20260829204139_ensure_race_event_editions_for_formats.sql
  - supabase/migrations/20260829204018_add_racebook_edition_sponsors.sql
  - supabase/migrations/20260924093224_add_racebook_sponsor_presentation_analytics.sql
  - supabase/migrations/20260829204032_seed_trail_tst_sponsors.sql
  - supabase/tests/racebook_sponsors_checks.sql
  - supabase/tests/organizer_atomic_course_collections_checks.sql
  - supabase/tests/race_slug_redirects_checks.sql
  - supabase/tests/web_race_visibility_checks.sql
  - supabase/migrations/20261103123918_racebook_versioned_publications.sql
  - supabase/migrations/20261103124133_index_racebook_publication_foreign_keys.sql
  - supabase/migrations/20261103124538_cover_racebook_current_publication_foreign_key.sql
  - supabase/tests/racebook_versioned_publications_checks.sql
  - supabase/tests/organizer_import_sessions_checks.sql
  - supabase/migrations/20260804143259_add_onboarding_completion_to_user_profiles.sql
  - supabase/migrations/20260830154837_add_mobile_onboarding_statuses.sql
  - supabase/migrations/20260910204823_add_organizer_dashboard_onboarding.sql
  - supabase/tests/organizer_dashboard_onboarding_checks.sql
  - docs/_archive/db/schema.sql
  - apps/web/app/api/plans/route.ts
  - apps/web/lib/organizer-aid-station-products.ts
  - apps/web/app/api/race-favorites/route.ts
  - apps/web/app/api/race-events/[id]/updates/route.ts
  - apps/web/app/api/organizer/events/[id]/updates/route.ts
  - apps/web/lib/push.ts
  - apps/web/app/api/plan-shares/route.ts
  - apps/web/app/api/plan-shares/crew-state/route.ts
  - apps/web/app/api/race-catalog/route.ts
  - apps/mobile/app/(app)/catalog.tsx
  - apps/mobile/components/race/RaceEventSummaryCard.tsx
related_tables:
  - user_season_races
  - race_course_terrain
  - race_plans
  - plan_share_links
  - plan_aid_stations
  - races
  - race_slug_redirects
  - organizer_import_sessions
  - organizer_import_usage
  - race_aid_stations
  - race_relay_points
  - race_aid_station_products
  - race_events
  - race_event_editions
  - race_event_edition_sponsors
  - race_event_edition_branding
  - organizer_edition_entitlements
  - organizer_edition_payments
  - organizer_edition_capability_grants
  - organizer_invoices
  - organizer_feature_catalog
  - organizer_social_proofs
  - race_event_claims
  - race_event_edition_requests
  - race_event_publication_requests
  - race_event_organizers
  - race_event_updates
  - race_event_update_reads
  - racebook_gear_checks
  - race_results
  - products
  - user_favorite_race_events
  - user_profiles
  - user_notifications
  - subscriptions
  - premium_grants
  - runner_plan_unlocks
  - runner_subscription_accounts
  - runner_billing_events
  - runner_purchase_intents
  - runner_monetization_config
  - runner_plan_history
  - racebook_publication_states
  - racebook_publications
  - racebook_publication_assets
  - racebook_publication_asset_cleanup_queue
  - runner_admin_access_modes
---

# Schema Overview

<!-- NEEDS REVIEW: 2026-11-30 — listed here through related_files for presentation-only mobile fixes (PR #952: catalogue cards, RaceBook map preview, loader, plan lookup order); this doc was not re-verified -->

Catalog query fix (2026-11-15): the mobile `EVENT_CATALOG_SELECT` requests `slug` on the embedded `races` rows (used to open `/courses/<slug>` deep links), not on `race_event_updates`, which has no such column. The misplaced column made PostgREST reject the whole catalog request (42703), so the development build showed no races.

Catalog event cards (`RaceEventSummaryCard`, 2026-11-15) stack the format count and the distance range on the left in `Cote` size `xs`, rounded to whole kilometres (13–185 km; exact distances stay in the format sheet), so the fixed-width (172 pt) « Voir les distances » sign always fits on the right. No schema change.

The catalog event sheet opens the Livret supporter from an interactive `TopoCard` placed before the distance list, and the guide's back action reopens that sheet through the existing `eventId` parameter plus a `sheet` nonce. No schema change.

The 2026 Radiance Mutuelle LUT By Night data-only enrichment attaches the three official downloadable GPX objects to the 10 km, 20 km and 30 km catalog formats, preserving their official distance/D+ labels and adding hashes plus parsed route metadata. The 10 km Rando remains without a GPX because its official page has no downloadable trace URL. No schema, grant, policy, visibility, or publication-state contract changes.

Bugs and feedback (`app_feedback`) now share the race-request review lifecycle; an admin reply is a `user_notifications` row linked by `feedback_id`, created atomically with the status by a service-role RPC. Runners hide a message with `deleted_at` instead of deleting it, so the admin keeps the reply and its read and deletion state.

Admin-to-runner messaging now uses owner-readable `user_notifications`. Race-request reviews atomically update `race_requests` and insert the mandatory in-app message; optional Resend and Expo delivery state stays server-managed. Authenticated clients receive explicit safe-column reads and `read_at`-only updates, while the review RPC remains service-role-only.

The 2026 SaintéLyon catalog snapshot uses the existing event, edition, format, aid-station and relay-point contracts: ten formats, 34 structured course aid stations, six relay handovers, and six official GPX objects shared across nine formats. SaintéGones deliberately has no GPX because no downloadable official trace exists. This data-only migration adds no schema, grant, policy, or publication-state change.

RaceBook publication is now a service-only versioned boundary. Organizer autosave continues to update the existing source tables and targeted triggers advance `racebook_publication_states.draft_revision`; public/mobile delivery resolves one immutable `racebook_publications` snapshot. The ten-version retention process preserves referenced assets and queues only unreferenced private Storage paths for asynchronous cleanup.

The mobile Courses card (`RaceEventSummaryCard`) now shows a brand-surface placeholder when an event has no usable image; `race_events.thumbnail_url` and format thumbnails keep their meaning and no column is added.

The September 14 security hardening makes Auth `app_metadata` the only database administrator source, protects profile role/trial/sign-in fields from client mutation, confines legacy user-created races to private standalone rows, restricts privileged analytics/trial/cron/maintenance functions to `service_role`, and makes `product_brand_review` obey caller RLS. The September 30 follow-up closes new runner race inserts entirely while preserving administrator and service-mediated organizer authoring.

RaceBook structured organizer content is normalized into `race_edition_services` (edition scope), `race_start_waves` and `race_awards` (format scope). Parent deletion cascades; clients read through RLS and mutate only through service-role replacement RPCs.

Their public RLS predicates traverse `races`, whose public visibility columns and client SELECT access already form the RaceBook boundary. They do not traverse service-role-only `race_event_editions`, which would make valid Data API reads fail with `42501`.

RaceBook visual identity is stored in the separate service-only `race_event_edition_branding` projection. Draft and published columns coexist on one edition-unique row; only the server exposes the published logo and colors through the existing sponsors payload. Pace Yourself's shared default pair is forest green `#2D5016` and alpine blue `#3F6F8F`; the accent migration updates only rows still carrying the complete former default pair.

Organizer ravito, station-product and relay replacements, organizer product creation plus attachment, and edition sponsor ordering use parent-locked service-only transactions. These functions add no client table access or new ownership model.

## Purpose

This document summarizes the Supabase Postgres schema as inferred from migrations and current code. Prefer `supabase/migrations/*.sql` over archived schema files when changing database behavior.

## Key Concepts

The November 2026 mobile plan-flow polish changes catalog search controls, image fallback presentation, same-day plan grouping, and existing-plan wording without adding a column, relation, query scope, or RLS path. A warning before planning a past event is derived from the already-loaded event date.

- Owner table: a table whose rows are tied to `auth.uid()`.
- Catalog race: a public or private row in `races`.
- Saved plan: a row in `race_plans` with flexible planner JSON.
- Plan share link: a public crew recap snapshot tied to a saved plan through a hashed token, with narrow crew-side tracking state.
- Plan aid station: per-plan aid station snapshot.
- Race aid station: catalog/private race aid station source, including water, solid, assistance service flags, and optional organizer detail JSON.
- Race relay point: ordered handover metadata, optionally linked to a source aid station but independent from nutrition planning.
- Organizer membership: event-scoped access through `race_event_organizers`.
- Organizer dashboard onboarding: a nullable completion timestamp on each organizer/event membership, independent from runner onboarding and edition-wide module setup.
- Event edition: canonical yearly date range in `race_event_editions`, shared by every format for that event year.
- Edition sponsor: an ordered loading/banner placement shared by every format in one edition, with only an aggregate raw-click counter.
- Race edition group: stable `races.edition_group_id` plus `races.series_name` pair used to group one format series across yearly editions.
- Race slug redirect: a reserved former course slug targeting the stable race id so canonical renames do not break indexed URLs.
- Event edition request: retired audit row from the former yearly-edition review workflow.
- Event publication request: retained legacy audit row from the former admin-approval workflow; current paid publication does not enqueue a request.
- Organizer format visibility: masked stores course/preview/RaceBook false; private stores course false, preview true, and RaceBook false; public stores all three true. Mobile removes masked rows from the application, exposes private rows to every runner for plan creation when the parent event/edition is visible, and gives only active organizers their dimmed functional RaceBook preview. Both the format-scoped and bulk service-only publication actions restore public state atomically under an active Essential, Complete or Signature entitlement. Format publication accepts an active event organizer or trusted app-metadata admin; its private boolean helper performs the Auth app-metadata lookup without granting `service_role` direct `auth.users` reads. Bulk publication selects complete public-source preview formats without requiring them to be live already. First publication stores durable provenance in `racebook_publication_approved_at` / `racebook_publication_approved_by`.
- Web course visibility: first public/mobile publication promotes `races.web_catalog_is_live`; later mobile private/masked or edition-hidden transitions preserve it so indexed factual pages remain stable. `is_public = false` clears it. Server-only explicit-column web reads use that branch without broadening client `races_select` or redirect policies.
- Organizer details: nullable JSONB on `race_events`, `races`, and `race_aid_stations` for progressive dashboard fields managed through organizer service routes.
- Normalized event geography: nullable city/department/region/country names and stable codes plus a paired anchor coordinate on `race_events`; all 96 current live events have a verified country, the 46 French events have full commune-level geography, and free-text format routes remain in `races.location_text`.
- Public event website coverage: `race_events.website_url` is the canonical narrow registration-link source for the public web catalog. The 23 September 2026 idempotent backfill fills the 13 live public events that lacked it without changing schema, visibility, ownership, grants, or RLS.
- Racebook showcase fixture: the public `Trail TST` 2026 event exercises event/format organizer details, ravitos, official product suggestions, GPX map/profile assets, and mixed solo/relay presentation without adding schema; the TST 82 keeps its schedule times but omits fictional free-text course constraints.
- Final roadbook synchronization: the Les Amaz’Eaunes 2026 data-only migration corrects the canonical edition/format dates and organizer JSON while preserving unconfirmed course metrics and omitting unspecified ravito rows.
- Organizer import session: temporary service-only evidence and confirmed-format state for the two-pass assisted import.
- Organizer import usage: one service-only row per assisted-import analysis; daily allowance (3 per account per rolling 24 h) and usage journal.
- Import draft: a confirmed `races` format may exist before the catalog minimum is known; `data_status` and `missing_required_fields` keep those required gaps explicit and hidden. D+ and GPX are nullable optional enrichments, including on a public source-backed course.
- Organizer update preview: mobile preloads a short per-event preview from `race_event_updates`, can identify an optional format scope, and places one newest/targeted message after all format actions in a light-green panel; the same panel expands to older messages and the longer history only on demand.
- Organizer update read receipt: `race_event_update_reads` stores identified-runner read state for synchronized `NEW` badges.
- RaceBook gear checklist: `racebook_gear_checks` stores owner-scoped checked equipment by exact course format and synchronizes it across the runner's devices.
- Entitlement source: subscription, trial, or premium grant.
- Runner billing ledger: server-verified annual subscriptions, canonical per-format/edition unlocks, payment intents/events, rollout configuration, historical detail provenance, and trusted-admin session modes. See [Runner Billing Tables](tables/runner-billing.md).
- Organizer edition entitlement: permanent Visibilité/Essential/Complete/Signature capability projection, derived from one-time payments or an admin grant and separate from runner Premium.
- Organizer edition feature grant: service-only active/revoked projection for fourteen exact higher-tier modules, advanced groups and operations. Redundant grants survive pack changes.
- Organizer manual invoicing: independent immutable invoices with due dates, corrective replacements, option-price snapshots and one complete settlement. These facts never activate rights; Stripe payment confirmation keeps its existing entitlement behavior.
- Organizer social proof: one service-only editorial row per edition combines an optional consented testimonial with a server-captured aggregate RaceBook readership snapshot for the public organizer landing.

## Tables

| Table | Purpose |
| --- | --- |
| `app_feedback` | Bug reports and feedback from app surfaces, with an admin review status (`pending`/`completed`/`rejected`). See [app_feedback](tables/app-feedback.md). |
| `affiliate_offers` | Merchant offer links attached to `products`. Unused since 2026-12-29, to be dropped later. |
| `partner_link_settings` | Service-managed normal and affiliate destinations for global Booking and Decathlon CTAs. |
| `racebook_publication_states` | Per-format draft revision and current immutable publication pointer. |
| `racebook_publications` | Ten-version service-only history of canonical RaceBook snapshots. |
| `racebook_publication_assets` | GPX/image/logo references pinned by retained publications. |
| `racebook_publication_asset_cleanup_queue` | Retryable orphaned private-Storage deletion work. |
| `app_changelog` | Published mobile app changelog entries. |
| `nutrition_plans` | User-owned nutrition planning snapshots. Never used in production (0 rows), to be dropped later. |
| `plan_aid_stations` | Aid station rows attached to a saved race plan. Unused since 2026-12-29, to be dropped later. |
| `plan_share_links` | Public crew recap snapshots and limited crew tracking state for saved plans, looked up by hashed share token. |
| `plan_share_follows` | Authenticated memberships in a shared-plan link, including local availability/archive state without granting plan ownership. |
| `premium_grants` | Manual premium overrides with optional end dates. |
| `products` | Fuel product catalog and user-created products, with explicit `is_official` metadata for curated/shared catalog rows. |
| `push_devices` | Expo push tokens and device metadata per user. |
| `push_notification_events` | Push reminder send log and dedupe records. |
| `race_aid_station_products` | Products an organizer says are available at source race aid stations. |
| `organizer_import_sessions` | Temporary service-only source snapshots and two-pass Organizer import state. |
| `organizer_import_usage` | Service-only allowance and usage journal of the assisted import (one row per analysis). |
| `organizer_edition_entitlements` | Current commercial tier for one organizer event edition. |
| `organizer_edition_capability_grants` | Current complimentary module access and grant/revoke audit for one organizer event edition. |
| `organizer_feature_catalog` | Service-only availability and minimum tiers for the fourteen non-monetized giftable organizer features. |
| `organizer_invoices` | Independent manual invoice, correction, due-date, PDF and complete-settlement history. |
| `organizer_social_proofs` | Admin-curated edition proof cards with consent and aggregate RaceBook usage snapshots. |
| `organizer_edition_payments` | Stripe and paid-bank-transfer history, generated invoice identities/legal snapshots, private PDF references, and ledger used to derive organizer edition rights. |
| `race_aid_stations` | Aid stations attached to `races`, with service availability flags and optional organizer details. |
| `race_supporter_points` | Format-scoped supporter encouragement and assistance locations, ordered by course kilometer with distinct access coordinates. |
| `race_relay_points` | Ordered relay handover points, optionally linked to source aid stations. |
| `race_event_claims` | User requests to claim management of a `race_events` row, including draft events created for missing organizer submissions. |
| `race_event_edition_requests` | Retired audit rows from the former yearly-edition review gate. |
| `race_event_publication_requests` | Pending/approved/rejected per-format Racebook publication reviews, with nullable legacy event-level rows. |
| `race_event_organizers` | Approved event-scoped organizer memberships plus each member's dashboard-onboarding completion. |
| `race_event_updates` | Manual organizer announcements stored as runner-visible event history. |
| `race_event_update_reads` | Owner-scoped receipts recording which organizer announcements a runner has seen. |
| `race_results` | Owner-only real result (finished, dnf, dns) typed after a race, one row per runner and format, kept with a snapshot when the format is deleted. |
| `user_season_races` | Owner-only planned races of a runner: chosen format or off-catalog race, registration status, goal. |
| `racebook_gear_checks` | Owner-scoped per-format equipment checks used by the mobile RaceBook checklist. |
| `race_events` | Event grouping table used by code; creation migration is not visible in this repo; organizer details are a nullable JSONB extension and explicit normalized geography supports future catalog filters. |
| `race_event_editions` | Canonical yearly start/end date ranges and mobile catalog visibility for organizer events, with one current edition per event. |
| `race_event_edition_sponsors` | Ordered edition-scoped RaceBook sponsors with hierarchy, contextual placement, and aggregate click/impression counts. |
| `race_event_edition_branding` | Edition-scoped RaceBook identity with separate organizer draft and runner-visible published values. |
| `race_plans` | Saved planner state and imported GPX plan metadata. |
| `race_requests` | Authenticated user requests for races to add. |
| `organizer_demo_requests` | Service-only demo requests from the public organizer page (e-mail, race link, optional phone), reviewed in the admin inbox. See [organizer_demo_requests](tables/organizer-demo-requests.md). |
| `transactional_email_log` | (service role: select/insert/delete only since `20261123150000`) Service-only journal of transactional Resend e-mails (date, category, `sent`/`skipped`/`failed`, code, short message, masked recipient; no content), written best-effort by `lib/resend.ts`, purged after 90 days by the pg_cron job `transactional-email-log-purge`. The same migration adds the service-only functions `admin_cron_job_status()` and `admin_pg_net_response_summary()` read by the admin console. See [transactional_email_log](tables/transactional-email-log.md) and [Admin system health functions](admin-system-health-functions.md). |
| `admin_audit_log` | Service-only journal of the admin console actions (who, action `domain.verb`, target, French summary, sanitized `before`/`after`, `ok`/`error`; no secret, message content or full e-mail), written best-effort by `lib/admin-audit-log.ts` (`withAdminAudit` on every admin write route), append-only, purged after 365 days by the pg_cron job `admin-audit-log-purge`. See [admin_audit_log](tables/admin-audit-log.md). |
| `video_voices` | Service-only shared pool of ElevenLabs voices of the admin reel generator (unique ElevenLabs id, name, `active`); each new reel draws an active voice at random. See [video_voices](tables/video-voices.md). |
| `reel_automation_settings` | Service-only single row of the automatic reel pipeline: generation and publication switches (off by default), caps, lead time, publication time. See [reel_automation_settings](tables/reel-automation-settings.md). |
| `reel_automation_items` | Service-only planned automatic reels, one per race and edition (unique), with their status, step, lease and links to the render job and draft. See [reel_automation_items](tables/reel-automation-items.md). |
| `flyover_video_orders` | Service-only organizer flyover video orders (`/survol`, independent of the catalog): offer, Stripe references, GPX path, status flow `pending_payment` to `ready`, retry lease, chosen `story_mode` and basemap preset (`20261122200000`), links to its `video_render_jobs` render (whose `race_id` is now nullable, with `flyover_order_id`) and collab `social_posts` row (new `collaborators` column). |
| `social_comments` | Service-only copy (90 days) of the comments of our Instagram and Facebook posts, and our replies. See [social_comments](tables/social-comments.md). |
| `social_video_uploads` | Service-only MP4 files sent to be published without a race render; linked by `social_posts.video_upload_id`. See [social_video_uploads](tables/social-video-uploads.md). |
| `social_posts` | Service-only Instagram and Facebook reels drafted from finished `video_render_jobs` (by an admin, or automatically when a one-click render finishes: `auto_generated`, one per render) and published by explicit admin action through a resumable state machine. See [social_posts](tables/social-posts.md). |
| `race_course_terrain` | Service-only OpenStreetMap terrain of a race GPX (one row per race, `20261126090000`): OSM segments, coverage, organizer overrides and the resumable cron job state; queued by a trigger on the race GPX columns. Display-only. See [race_course_terrain](tables/race-course-terrain.md). |
| `races` | Current race catalog/private race table, renamed from `race_catalog`, with yearly organizer edition grouping on `edition_group_id` / `series_name`. |
| `race_slug_redirects` | Former course slugs mapped to stable race ids for visibility-gated permanent redirects. |
| `rate_limit_entries` | DB-backed rate limit counters used by security-sensitive routes. |
| `subscriptions` | Web Stripe and mobile RevenueCat entitlement rows. |
| `user_favorite_race_events` | User-owned favorites for `race_events`, used for catalog pinning and organizer-update audience selection. |
| `user_favorite_products` | User favorites for products. |
| `user_profiles` | App profile, independent Plan/RaceBook/Livret supporter onboarding statuses, legacy completion, trial fields, defaults, sign-in metrics, and body metrics. |
| `user_notifications` | Owner-readable admin messages and race-request status notifications with server-managed email/push delivery state. |
| `feedback_survey_campaigns` | Service-only admin feedback surveys sent to a targeted audience (livret readers, or one chosen account for a test send). See [feedback_survey_campaigns](tables/feedback-survey-campaigns.md). |
| `feedback_survey_responses` | Runner answers to a survey message (useful yes/no, what helped, what was missing); insert-own, trigger-validated. See [feedback_survey_responses](tables/feedback-survey-responses.md). |

Removed legacy tables:

- `traces`
- `trace_points`
- `aid_stations`
- `coach_tiers`
- `coach_profiles`
- `coach_coachees`
- `coach_intake_targets`
- `coach_invites`
- `coach_comments`

`supabase/migrations/20250614120000_remove_traces.sql` disables RLS and drops trace-era objects.
`supabase/migrations/20260618145940_remove_coach_features.sql` drops the retired coach/coachee schema, coach-specific columns on `race_plans` and `user_profiles`, and coach RLS branches.

## Major Relationships

```mermaid
erDiagram
  USER_PROFILES ||--o{ RACE_PLANS : owns
  USER_PROFILES ||--o{ PRODUCTS : creates
  USER_PROFILES ||--o{ PREMIUM_GRANTS : receives
  USER_PROFILES ||--o{ USER_FAVORITE_PRODUCTS : favorites
  USER_PROFILES ||--o{ USER_FAVORITE_RACE_EVENTS : favorites
  PRODUCTS ||--o{ USER_FAVORITE_PRODUCTS : favorited
  PRODUCTS ||--o{ AFFILIATE_OFFERS : has
  PRODUCTS ||--o{ RACE_AID_STATION_PRODUCTS : offered_at
  RACES ||--o{ RACE_AID_STATIONS : has
  RACES ||--o{ RACE_RELAY_POINTS : has
  RACE_AID_STATIONS o|--o{ RACE_RELAY_POINTS : locates
  RACES ||--o{ RACE_PLANS : imported_into
  RACES ||--o{ RACE_SLUG_REDIRECTS : redirects_to
  RACE_AID_STATIONS ||--o{ RACE_AID_STATION_PRODUCTS : offers
  RACE_PLANS ||--o{ PLAN_AID_STATIONS : has
  RACE_PLANS ||--o{ PLAN_SHARE_LINKS : shares
  USER_PROFILES ||--o{ PUSH_DEVICES : registers
  PUSH_DEVICES ||--o{ PUSH_NOTIFICATION_EVENTS : logs
  RACE_EVENTS ||--o{ RACES : groups
  RACE_EVENTS ||--o{ ORGANIZER_IMPORT_SESSIONS : imports
  RACE_EVENTS ||--o{ RACE_EVENT_EDITIONS : has
  RACE_EVENT_EDITIONS ||--o{ RACES : contains
  RACE_EVENT_EDITIONS ||--o{ RACE_EVENT_EDITION_SPONSORS : promotes
  RACE_EVENT_EDITIONS ||--o{ ORGANIZER_IMPORT_SESSIONS : scopes
  RACE_EVENT_EDITIONS ||--|| ORGANIZER_EDITION_ENTITLEMENTS : entitled_by
  RACE_EVENT_EDITIONS ||--o{ ORGANIZER_EDITION_CAPABILITY_GRANTS : supplemented_by
  RACE_EVENT_EDITIONS ||--o{ ORGANIZER_EDITION_PAYMENTS : purchased_for
  RACE_EVENTS ||--o{ RACE_EVENT_CLAIMS : claimed_by
  RACE_EVENTS ||--o{ RACE_EVENT_EDITION_REQUESTS : renewed_by
  RACE_EVENTS ||--o{ RACE_EVENT_ORGANIZERS : managed_by
  RACES ||--o{ RACE_EVENT_PUBLICATION_REQUESTS : requested_for
  RACE_EVENTS ||--o{ USER_FAVORITE_RACE_EVENTS : favorited_by
  RACE_EVENTS ||--o{ RACE_EVENT_UPDATES : announced_in
  RACES ||--o{ RACE_EVENT_UPDATES : optionally_targets
  RACE_EVENT_UPDATES ||--o{ RACE_EVENT_UPDATE_READS : read_by
  USER_PROFILES ||--o{ RACE_EVENT_UPDATE_READS : reads
  PUSH_NOTIFICATION_EVENTS }o--|| PUSH_DEVICES : sent_to
```

## Current Table Detail Docs

- [race_plans](tables/race-plans.md)
- [plan_aid_stations](tables/plan-aid-stations.md)
- [plan_share_links](tables/plan-share-links.md)
- [plan_share_follows](tables/plan-share-follows.md)
- [race_aid_stations](tables/race-aid-stations.md)
- [race_supporter_points](tables/race-supporter-points.md)
- [race_relay_points](tables/race-relay-points.md)
- [race_aid_station_products](tables/race-aid-station-products.md)
- [races](tables/races.md)
- [race_course_terrain](tables/race-course-terrain.md)
- [race_slug_redirects](tables/race-slug-redirects.md)
- [video_render_jobs](tables/video-render-jobs.md)
- [video_voices](tables/video-voices.md)
- [video_narrations](tables/video-narrations.md)
- [social_posts](tables/social-posts.md)
- [social_comments](tables/social-comments.md)
- [social_video_uploads](tables/social-video-uploads.md)
- [reel_automation_settings](tables/reel-automation-settings.md)
- [reel_automation_items](tables/reel-automation-items.md)
- [flyover_video_orders](tables/flyover-video-orders.md)
- [transactional_email_log](tables/transactional-email-log.md)
- [admin_audit_log](tables/admin-audit-log.md)
- [Admin system health functions](admin-system-health-functions.md)
- [organizer_import_sessions](tables/organizer-import-sessions.md)
- [organizer_import_usage](tables/organizer-import-usage.md)
- [race_events](tables/race-events.md)
- [race_event_editions](tables/race-event-editions.md)
- [organizer_social_proofs](tables/organizer-social-proofs.md)
- [race_event_edition_sponsors](tables/race-event-edition-sponsors.md)
- [race_event_edition_partner_slots](tables/race-event-edition-partner-slots.md)
- [race_event_edition_branding](tables/race-event-edition-branding.md)
- [organizer_edition_entitlements](tables/organizer-edition-entitlements.md)
- [organizer_edition_capability_grants](tables/organizer-edition-capability-grants.md)
- [organizer_edition_payments](tables/organizer-edition-payments.md)
- [organizer_invoices](tables/organizer-invoices.md)
- [organizer_feature_catalog](tables/organizer-feature-catalog.md)
- [race_event_claims](tables/race-event-claims.md)
- [race_event_edition_requests](tables/race-event-edition-requests.md)
- [race_event_organizers](tables/race-event-organizers.md)
- [race_event_updates](tables/race-event-updates.md)
- [race_event_update_reads](tables/race-event-update-reads.md)
- [racebook_gear_checks](tables/racebook-gear-checks.md)
- [race_results](tables/race-results.md)
- [user_season_races](tables/user-season-races.md)
- [products](tables/products.md)
- [user_favorite_race_events](tables/user-favorite-race-events.md)
- [user_profiles](tables/user-profiles.md)
- [subscriptions](tables/subscriptions.md)
- [premium_grants](tables/premium-grants.md)

## Known Schema Conflicts

<!-- CONFLICT: archived docs/db/schema.sql uses race_catalog and race_catalog_aid_stations, while current migrations rename these to races and race_aid_stations in supabase/migrations/20260324000000_refactor_race_catalog_to_races.sql. -->

<!-- CONFLICT: code references race_events, races.event_id, races.race_date, races.has_aid_stations, race_aid_stations.needs_review, race_aid_stations.last_gpx_import_at, and plan_aid_stations.race_aid_station_id, but the visible migrations in this repo do not create all of those tables/columns. Verify against the live Supabase schema before writing migrations that depend on them. -->

## Gotchas

- The Courses quick-return header (`apps/mobile/hooks/useQuickReturnHeader.ts`) is presentation-only: it hides and reveals the header and sticky search card on scroll and does not change the catalog reads, favorites, unread updates or analytics described here.
- The public `GET /api/race-catalog` (planner race picker, anon key, `is_live=eq.true`) also returns `event_id`, `race_date` and the embedded parent event `race_events(id,name,location,race_date,thumbnail_url)` (null when the race has no event or the anon key cannot read it). The change is additive: existing fields and the `search` parameter are unchanged, and the write handlers are untouched. The picker groups formats by that event and keeps only the latest edition of a format name repeated in the same event.
- Admin catalog writes continue to use the existing race/event/station relationships. Their new post-write public-cache invalidation changes freshness only; it adds no table, foreign key, RLS policy, or API payload field.

- The November mobile visual-alignment pass changes sticky catalog chrome, event metadata truncation, card actions and shared control geometry only. It adds no table, column, persisted filter, query scope or RLS path.

- The pinned Courses search/filter controls, native date inputs, and revised format action layout are presentation-only over the existing catalog snapshot. They add no table, column, RLS policy, or persisted filter value.
- Catalog/RaceBook plan CTAs and the restored contextual workspace switch are mobile presentation/navigation behavior. They do not create, update, or broaden visibility of race, event, sponsor, service, relay, award, wave, favorite, checklist, or update-read rows.

- Shared loading, retry, empty-state, and pull-to-refresh presentation on the mobile root tabs adds no table, column, policy, or persistence path. Catalog and Nutrition retries repeat their existing bounded reads.

- `catalog create plan clicked` is a PostHog interaction emitted before navigation; it does not create a database row or prove that a `race_plans` insert later succeeded.

- The 2026-09-14 iOS accessibility pass changes keyboard, gesture, motion, safe-area, and touch-target presentation only; it adds no schema field, relationship, RLS policy, or client database access.
- Do not use `docs/_archive/db/schema.sql` as current truth.
- RLS is enabled on the main app tables; tests and server routes must be explicit about role context.
- Sponsor impression SQL checks select a race whose event, catalog visibility, RaceBook publication, and preview visibility are already live; schema triggers remain authoritative and are not bypassed by fixture updates.
- Historical migrations contain unsafe administrator branches, but the final hardening migration replaces active privileged policies with trusted `app_metadata` checks. Never authorize from `user_profiles.role` or `user_metadata`.
- `planner_values` is JSONB and intentionally broad; schema docs cannot enumerate all app-level planner fields.
- Mobile catalog root actions are UI-only; Courses now opens its existing `race_requests` form from the persistent action in the shared collapsible root header and no longer renders that trigger beside search. Header collapse, search, and quick filters remain presentation wiring separate from the `race_events` and `races` query contract documented here.
- `user_notifications` uses column-level privileges: clients must explicitly select the documented inbox columns and may update only `read_at`; delivery errors and admin audit fields remain service-only.
- Mobile catalog and onboarding can share race-event presentation components, but those components must not change the `race_events` and `races` query contract documented here.
- The mobile-only catalog filter may retain an event for its current runner through the fourteenth calendar day after `race_events.race_date` when its id is in that runner's favorite snapshot. This is presentation logic over existing rows; it adds no schema, RLS, or cross-user favorite access.
- The same mobile query selects the existing `races.edition_id` so presentation can retire an older visible edition on day 15 after its latest visible format date when a newer edition is already online. This in-memory rollover adds no table, policy, mutation, or direct client access to `race_event_editions`.
- Guided RaceBook search narrows the already-loaded live catalog in memory and adds no table, query field, RLS rule, or stored search value.
- Hiding the repeated multi-format helper sentence and decorative flag, placing the compact Courses action on the same line as the format-count and distance pills, filling the left rail with the race image, and moving the heart into the trailing header action are presentation-only options on the shared summary card; onboarding may still show the guidance. The in-memory favorites and distance quick filters beside the advanced filter action likewise add no table, field, or catalog query.
- Event favorites, announcement history, and read state remain separate: `user_favorite_race_events` defines audience membership, `race_event_updates` stores messages and optional format scope, and `race_event_update_reads` stores per-user visibility state. Organizer-confirmed announcement deletion removes the history row and cascades its receipts without changing favorites or previous push-delivery logs.
- Organizer follower totals are computed by the Data API with an exact aggregate count and a one-row response range; the dashboard route must not download cross-user favorite rows to count them in application memory.
- `PUT /api/race-favorites` ignores event ids that match no `race_events` row, and the mobile catalog shows no heart for synthetic groups such as `__orphans__`; neither adds table fields or relationships.
- The mobile heart pulse starts optimistically, while `race favorite updated` happens only after the favorite API confirms the persisted id; neither behavior adds table fields or relationships. The list preserves its order and viewport until its next load or refresh. Guest heart taps are stored on the device (`pace.guestFavorites.v1`) and only reach `user_favorite_race_events` when synced after account creation (merged with existing favorites, duplicates ignored).
- `products.created_by` is ownership only. Official/shared catalog status is explicit in `products.is_official`; do not reintroduce `created_by is null` heuristics in new code.
- Organizer access to claimed public races is stored in `race_event_organizers`, not `races.created_by`.
- Yearly organizer dates belong to `race_event_editions`. Use `races.edition_id` for the event-year membership and `edition_group_id` / `series_name` to group the same format across years.
- Every supported `races` insertion path (admin catalog or service-mediated organizer creation) must initialize the required `edition_group_id` / `series_name` pair; runner-owned standalone inserts are denied.
- Dated event formats cannot remain orphaned from `race_event_editions`: an idempotent backfill repairs existing rows and an invoker trigger atomically assigns future service-side inserts that omit `edition_id`.
- Edition visibility is a mobile parent invariant: a hidden edition forces attached mobile course and RaceBook flags off but preserves durable web visibility. Confirmed edition deletion still cascades its formats while saved plans retain snapshots with a null source link.
- Organizer manual claims can create non-live `race_events` draft rows before approval; do not expose those rows as live catalog entries by default.
- Organizer yearly editions may be created manually without payment; cloning is a Pro capability. Historical publication requests remain audit data, while a paid/admin edition entitlement authorizes RaceBook publication directly.
- Do not conflate runner catalog state with the organizer's mobile view. Ordinary discovery still requires live event/course rows; the membership-bounded organizer companion read deliberately ignores those runner-facing filters and never mutates them. Masked/private/public format state remains false/false/false, false/true/false, or true/true/true for course live / preview / RaceBook live.
- Admin/import flows should likewise default new `race_events` and `races` rows to non-live until an explicit publish action occurs.
- `Trail TST` is the deliberate runner-facing showcase exception: fixed migration ids, live flags, approval timestamps, and versioned Storage paths make the public fixture reproducible.
- RaceBook sponsors remain service-only rows. The database serializes edition writes to enforce ten total and two active loading sponsors; clients receive only server-filtered hierarchy/placement DTOs and counted redirect URLs. Clicks and viewable impressions remain aggregate counters, with the impression RPC repeating published race/edition and exact-placement validation.
- Complete sponsor ordering and Organizer course-collection replacements are atomic RPC contracts. Keep their client execution revoked and their route-level membership/capability checks intact.
- RaceBook branding also remains service-only. Never grant draft access to clients; runner payloads use only a complete explicitly published snapshot and otherwise return shared defaults.
- Organizer social proofs remain service-only even though their published projection appears on a public page. The landing reads an explicit published DTO server-side; clients receive no table grant, draft, consent timestamp, or admin audit id.
- Mobile sponsor prefetch is an ephemeral account/race-scoped request handoff between the Courses sheet and RaceBook screen; it adds no table, relationship, persisted cache, or broader Data API access.
- Two-pass Organizer imports are the exception to the normal all-fields-at-create assumption: confirmation persists an incomplete format as a hidden draft, then atomic field application completes the draft when its required missing-field list is empty. The format stays `is_live = false` (since `20261202170000`) and Racebook visibility remains false: publication is an explicit organizer action.
- Temporary import sessions are not provenance history. Cleanup must remove Storage objects before deleting expired rows, and client roles must never receive direct table or RPC access.
- Organizer dashboard details are nullable JSONB on existing source tables. They reuse existing table RLS and service-route membership checks; do not create broad public selects that include them by accident.
- Geographic catalog filters must use the explicit nullable `race_events` codes. A location-label-only organizer edit clears stale normalized geography; do not replace this safeguard with runtime parsing.
- Country completeness does not imply city completeness: 50 current international official UTMB events intentionally have only `location_country` / `location_country_code` until one unambiguous anchor locality is verified. The public text search may match that verified country, but exact city/region discovery must continue to exclude them.
- The Trail Ton Château 2026 catalog seed reuses the existing event, edition, course, branding, and private `race-gpx` contracts: eight formats are public, four carry verified GPX metadata, and the visual identity remains a draft until separately published.
- Organizer station products are source suggestions. Imported runner plans store them in planner JSON separately from auto-fill supplies, and plans linked to `race_id` can receive current suggestions as a read-time `/api/plans` response overlay.
- Shared product catalog data migrations should preserve the `products` schema contract by setting official metadata (`is_official`, `official_name`) instead of changing visibility or ownership semantics.
- Shared catalog product image backfills should update `products.image_url` only for curated catalog rows and keep ownership/visibility fields unchanged.
- Admin catalog image writes normalize race/event thumbnails to bounded, versioned WebP objects before storing the public URL. Reference-based image maintenance updates only `thumbnail_url`; it does not change ownership, visibility, or relationships and keeps prior objects for rollback.
- Public plan recap links store a bounded JSON snapshot plus limited `crew_state` in `plan_share_links`; raw URL tokens are not stored, only SHA-256 hashes.
- Race slugs are generated without accents (2026-11-25); three public slugs broken before that were renamed by a data-only migration, their old URLs kept in `race_slug_redirects`. No schema change.
- Former course slugs are reserved database-wide while their race exists. Resolve them through `race_slug_redirects.race_id`, then reapply the current public race/event visibility gates before redirecting.
- The legacy coach/coachee feature is retired. Do not reintroduce `coach_*` tables, coach RLS, or coach entitlement columns without a new product decision and migration plan.
- `user_profiles.onboarding_completed_at` remains nullable legacy Plan state. New mobile gating and the Profile dot use the two checked per-tour status columns; skipped is deliberately distinct from completed.

## Lot 8 mobile presentation

The format-sheet, favorite-feedback, recap, and product-label changes are consumer presentation only. They do not add columns, tables, policies, grants, or a new persistence path.

The separate `20261101120000_normalize_decathlon_product_brand_aliases.sql` correction changes no schema shape or access boundary. It extends the existing immutable brand normalizer and limits its backfill to curated catalog rows.

Trail signature iteration (2026-11-11): runner presentation only. In-page RaceBook Course, Profile and plan view selectors become trail tabs, map/transport links and the catalog format RaceBook action become signpost buttons, catalog format distance/D+ read as cotes, tab-bar blazes move to the left of the selected icon, the hero contours are lightened and the elevation profile gains a decorative summit flag and iso-line echo. No query, row, payload, navigation target or analytics event changes.


## Mobile presentation

The mobile catalog (`apps/mobile/app/(app)/catalog.tsx`) now shows its quick filters as kilometre-milestone `ChoiceChip`s behind a compass filter button (Favoris first, heart variant) and the race sheet favourite as a forest `HeartMark`; this is presentation only — queries, favourite writes and analytics events are unchanged. Since 2026-12-31 its search is the shared `SearchField` (magnifier, clear button); behavior is unchanged.

`RaceEventSummaryCard` (catalog race card) shows the RaceBook availability as a `StatusPill` wristband, counts and distances as `Cote`s, the favourite heart on the title line and a « Voir les distances » sign. It draws no course profile (removed on 2026-11-11) and the catalog no longer fetches format profiles. No data contract changes.

The unread organizer-update marker (« NEW ») is a brand `StatusPill` wristband on event cards and in the update list; reads and writes are unchanged.

Sheets and modals use the shared `SheetHeader` (dotted trail handle, slender blaze, title, watch close button) and collapsible groups use `AccordionSection` (km borne with a count or icon, forest trail along the open content); UI only, data and queries unchanged.

Guided screens never auto-open the keyboard; a guide card's acknowledgement is a secondary ticket when a ground-arrow skip sits beside it, and onboarding copy must match the real layout (RaceBook tabs are at the bottom).

## Related Docs

- [Relationships](relationships.md)
- [RLS Policies](rls-policies.md)
- [Migrations](migrations.md)
- [Plan Storage](../03-business-rules/plan-storage.md)
- [Organizer Race Management](../03-business-rules/organizer-race-management.md)

Mobile lot 6 is presentation-only: shared distance/clock formatting, failed-image fallback, sticky control styling, and RaceBook hero sizing add no columns, tables, policies, or persistence paths.

Livret-first navigation (2026-11-09): the catalog ordering (upcoming before past, favorites pinned inside each group), the `Livret disponible` card badge and the RaceBook-first event-sheet actions are mobile presentation only. They read no new field and add no table, column, RLS policy or write path; organizer-update previews, deep links and read receipts are unchanged.

Catalog scroll performance (2026-11-09): the Courses list renders memoized `CatalogEventRow` rows (stable callbacks through a handler ref) over a memoized `RaceEventSummaryCard`, tunes FlatList virtualization (`initialNumToRender` 6, `maxToRenderPerBatch` 4, `windowSize` 9, `removeClippedSubviews` on Android), downsamples rail images (`resizeMethod="resize"`) and reads reduce-motion on favorite press instead of subscribing one accessibility listener per card. Presentation only: no query, payload, analytics event or favorite/update-read behavior changes.

Catalog end date (2026-11-14): mobile Courses and `Ma saison` (named `Mes courses` until 2026-12-29) treat an event as past only after its last format day — the latest of `race_events.race_date` and its `races.race_date` (`getCatalogEventEndDate`). No schema change.

Catalog banner and plan wall return (2026-11-29): the upcoming-race banner of `catalog.tsx` is built from favorite events only, and the guest plan wall opened from an event sheet returns to the catalog with that sheet reopened (`eventId` and `sheet` route params); no query, table or write changes.

## Runner season (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

[user_season_races](tables/user-season-races.md) holds the planned races. `user_profiles` gains `itra_index`, beside `utmb_index`.

## One GPX source per race (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

The code reads and writes only `gpx_storage_path` / `gpx_sha256` for the GPX and displays `location_text` for the place. The database keeps `gpx_path` / `gpx_hash` in step. See [Races: one source for the GPX and the place](tables/races.md#one-source-for-the-gpx-and-the-place-2026-12-29).

## Mobile Courses around a town and map (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

Display only for this domain. The mobile catalogue also reads `race_events.location_city`, `location_latitude` and `location_longitude` to search around a town and draw a map. No schema, RLS, visibility or write change. See [Mobile App](../01-architecture/mobile-app.md#courses-around-a-town-and-on-a-map-2026-12-29).
