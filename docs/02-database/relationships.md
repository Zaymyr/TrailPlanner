---
title: Database Relationships
scope: database
last_verified: 2026-11-26
ai_priority: high
related_files:
  - supabase/migrations/20241215010000_create_race_plans.sql
  - supabase/migrations/20251220120000_add_race_catalog.sql
  - supabase/migrations/20260324000000_refactor_race_catalog_to_races.sql
  - supabase/migrations/20260408110000_set_race_plans_race_fk_on_delete_set_null.sql
  - supabase/migrations/20260609091933_add_plan_share_links.sql
  - supabase/migrations/20261115122801_add_plan_share_follows.sql
  - supabase/migrations/20260618145940_remove_coach_features.sql
  - supabase/migrations/20250624103000_add_user_profiles.sql
  - supabase/migrations/20250701100000_add_subscriptions_table.sql
  - supabase/migrations/20260528120000_add_organizer_portal.sql
  - supabase/migrations/20260618160000_add_organizer_dashboard_details.sql
  - supabase/migrations/20260629123858_add_race_event_favorites_and_updates.sql
  - supabase/migrations/20260820130930_add_format_targeted_race_updates.sql
  - supabase/migrations/20260804152041_add_race_event_editions.sql
  - supabase/migrations/20260824164101_manage_organizer_edition_visibility_and_deletion.sql
  - supabase/migrations/20260820135823_add_racebook_publication_control.sql
  - supabase/migrations/20260820164141_target_racebook_publication_requests.sql
  - supabase/migrations/20260824114439_add_organizer_import_sessions_and_drafts.sql
  - supabase/migrations/20261202170000_open_organizer_import_with_daily_quota.sql
  - supabase/migrations/20260824152859_add_relay_course_points.sql
  - supabase/migrations/20260907160043_add_structured_racebook_content.sql
  - supabase/migrations/20260907170842_fix_structured_racebook_rls_dependencies.sql
  - supabase/migrations/20260907171043_add_racebook_edition_branding.sql
  - supabase/migrations/20260828161008_add_race_slug_redirects.sql
  - supabase/migrations/20260829115507_add_organizer_edition_offers.sql
  - supabase/migrations/20260829204139_ensure_race_event_editions_for_formats.sql
  - supabase/migrations/20260829204018_add_racebook_edition_sponsors.sql
  - supabase/migrations/20260924093224_add_racebook_sponsor_presentation_analytics.sql
  - supabase/migrations/20260910204823_add_organizer_dashboard_onboarding.sql
  - supabase/migrations/20260911110037_fix_organizer_publication_and_manual_payment_consistency.sql
  - supabase/migrations/20260911114106_expose_private_formats_in_visible_catalog.sql
  - supabase/migrations/20260923070437_separate_web_and_mobile_race_visibility.sql
  - supabase/migrations/20260915104528_add_organizer_edition_capability_grants.sql
  - supabase/migrations/20261109190500_separate_organizer_invoices_and_feature_grants.sql
  - supabase/migrations/20261109192905_remove_organizer_gift_feature_prices.sql
  - supabase/migrations/20260928123934_add_partner_link_settings.sql
  - supabase/migrations/20261103123918_racebook_versioned_publications.sql
  - supabase/migrations/20261103124133_index_racebook_publication_foreign_keys.sql
  - supabase/migrations/20261103124538_cover_racebook_current_publication_foreign_key.sql
  - supabase/migrations/20261105115106_admin_user_notifications.sql
  - supabase/tests/admin_user_notifications_checks.sql
  - supabase/migrations/20261116180000_add_feedback_surveys.sql
  - supabase/migrations/20261116200000_add_feedback_survey_single_user_audience.sql
  - supabase/tests/feedback_survey_checks.sql
related_tables:
  - user_season_races
  - race_event_edition_partner_slots
  - race_plans
  - plan_share_links
  - plan_share_follows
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
  - organizer_social_proofs
  - race_event_edition_sponsors
  - race_event_edition_branding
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
  - subscriptions
  - premium_grants
  - organizer_edition_entitlements
  - organizer_edition_payments
  - organizer_edition_capability_grants
  - organizer_invoices
  - organizer_feature_catalog
  - partner_link_settings
  - racebook_publication_states
  - racebook_publications
  - racebook_publication_assets
  - racebook_publication_asset_cleanup_queue
  - user_notifications
  - feedback_survey_campaigns
  - feedback_survey_responses
---

# Database Relationships

Each edition-backed `races` row owns one `racebook_publication_states` row and many immutable `racebook_publications`. The state has a composite pointer constrained to a publication for the same race/event/edition. Each publication owns its asset references by cascade; the independent cleanup queue deliberately has no publication FK so retry work survives history pruning.

`race_event_editions` has many `race_edition_services`. `races` has many `race_start_waves` and `race_awards`. All three foreign keys use `ON DELETE CASCADE` and have explicit indexes for parent lookups.

`races` has at most one `race_course_terrain` row (primary key `race_id`, `ON DELETE CASCADE`), kept in sync with the race GPX columns by the `queue_race_course_terrain` trigger; `race_course_terrain.overrides_updated_by` references `auth.users` (`ON DELETE SET NULL`, indexed).

The RLS repair changes no foreign key: service rows still belong directly to an edition, while their client-readable publication/organizer predicate reaches the edition indirectly through a format's existing `races.edition_id` relationship.

The independent web/mobile visibility migration also changes no foreign key. `races.web_catalog_is_live` is a durable web publication attribute on the existing format row; `is_live`, preview state, and the existing edition relationship remain the mobile catalog contract.

## Purpose

This document describes the important foreign keys and ownership relationships in the Supabase schema. Use it before changing cascade behavior, delete flows, or RLS policies.

## Key Concepts

- Ownership FK: a row references a user's profile or auth user id.
- Catalog FK: a saved plan references the source race it was imported from.
- Snapshot row: data copied into plan-specific tables so the plan can diverge from catalog source.
- Orphan-on-delete: deleting a race should not delete saved plans.
- Event organizer membership: approved organizer access is event-scoped and separate from race ownership.

## User Ownership

`user_profiles.user_id` is the app profile primary key and defaults to `auth.uid()`.

User-owned tables include:

- `race_plans.user_id`
- `products.created_by`
- `premium_grants.user_id`
- `subscriptions.user_id`
- `push_devices.user_id`
- `push_notification_events.user_id`
- `nutrition_plans.user_id`
- `race_requests.user_id`
- `user_notifications.user_id`
- `feedback_survey_responses.user_id`
- `user_favorite_products.user_id`
- `user_favorite_race_events.user_id`
- `race_event_claims.user_id`
- `race_event_edition_requests.user_id`
- `race_event_organizers.user_id`
- `plan_share_links.user_id`
- `plan_share_follows.follower_user_id`
- `race_event_updates.created_by`
- `race_event_update_reads.user_id`
- `racebook_gear_checks.user_id`
- `race_results.user_id`
- `user_season_races.user_id`
- `organizer_import_sessions.created_by`
- `organizer_import_usage.user_id`

`subscriptions.user_id` and `premium_grants.user_id` reference `auth.users(id)` directly. Client code must not query `auth.users`; use service routes or SECURITY DEFINER functions when auth-user data is needed.

`user_notifications.user_id` references `auth.users(id)` with cascade deletion. Its nullable `created_by` audit actor uses `on delete set null`, as does `race_request_id` when a request is removed. The in-app message therefore follows the recipient account lifecycle while preserving history independently from the source request and admin account.

Feedback surveys: `feedback_survey_campaigns.created_by` and `audience_user_id` (single-user test sends) reference `auth.users(id)` with `on delete set null`; `user_notifications.survey_campaign_id` references the campaign with `on delete set null`. `feedback_survey_responses.user_id` cascades with the Auth user, while its `notification_id` and `campaign_id` are `on delete set null`, so answers outlive a removed message or campaign but not the runner's account.

`partner_link_settings.updated_by` is a nullable admin-audit reference to `auth.users(id)` with `on delete set null`. It does not grant ownership or client access; the table remains service-only.

`race_event_editions` has at most one `organizer_social_proofs` row. The edition foreign key cascades so an obsolete edition cannot leave a public acquisition claim behind. The proof's nullable `created_by` and `updated_by` references point to `auth.users(id)` with `on delete set null`; they are audit facts, not ownership or public attribution.

## Race and Plan Relationships

`races` was renamed from `race_catalog` in `supabase/migrations/20260324000000_refactor_race_catalog_to_races.sql`.

Important relationships:

- `race_aid_stations.race_id` references `races(id)` with cascade delete from the original catalog aid station table.
- `race_supporter_points.race_id` references `races(id)` with `on delete cascade`; supporter access data is format-scoped and has no dependency on aid stations.
- `race_relay_points.race_id` references `races(id)` with cascade delete.
- `race_relay_points.race_aid_station_id` optionally references `race_aid_stations(id)` with `on delete set null`.
- `race_plans.race_id` references `races(id)` with `on delete set null` after `supabase/migrations/20260408110000_set_race_plans_race_fk_on_delete_set_null.sql`.
- `race_slug_redirects.race_id` references `races(id)` with cascade delete; every mapping targets the stable row rather than another slug.
- `plan_aid_stations.plan_id` references `race_plans(id)` with cascade delete.
- `plan_share_links.plan_id` references `race_plans(id)` with cascade delete.
- `plan_share_follows.share_link_id` references `plan_share_links(id)` with cascade delete.
- `plan_share_follows.follower_user_id` references `auth.users(id)` with cascade delete.

The design is:

1. A catalog/private race owns source aid stations.
2. A saved plan stores a race link plus plan-specific aid station snapshots.
3. Plan share links store public crew recap snapshots for a saved plan.
4. Deleting a race detaches plans by setting `race_plans.race_id = null`, rather than deleting user plans.
5. Deleting a saved plan deletes attached plan aid stations, push reminder rows, and share links.
6. `race_event_editions` owns the yearly date range; `races.edition_id` attaches each format to that year, while `edition_group_id` still groups the same format series across years.
   Dated event formats created without `edition_id` are backfilled and future service-side inserts are attached atomically to the matching event/year edition.
7. Renaming a race records the old canonical slug transactionally; repeated renames accumulate direct mappings to the same race id without redirect chains.
8. `race_event_edition_sponsors.edition_id` makes sponsor presentation common to every format in the edition; deleting the edition cascades its sponsor rows while the organizer route removes their Storage logos.
9. `race_event_edition_branding.edition_id` is both its primary key and cascading edition FK, so one draft/published identity is shared by every format and deleted with the edition; server deletion flows separately clean its Storage logo objects.
10. `racebook_publication_states.race_id` is one-to-one with a format. Publications and asset references cascade with the format, while saved plans remain unaffected.

## Product Relationships

`products` has:

- `created_by uuid references auth.users(id) on delete set null`
- `affiliate_offers.product_id references products(id) on delete cascade`
- `user_favorite_products.product_id references products(id) on delete cascade`
- `race_aid_station_products.product_id references products(id) on delete cascade`

User-created products can remain if the user is deleted because `created_by` is nullable with `on delete set null`.

Organizer-created products are also user-created products, but they are usually non-live rows linked to source aid stations through `race_aid_station_products`.

## Subscription Relationships

`subscriptions` is keyed by `user_id`. It stores both:

- web Stripe rows with provider `web`;
- mobile RevenueCat rows with provider `google` or `apple`.

Stripe and RevenueCat entitlement checks read the unified `subscriptions` row for the user.

## Race Events Relationship

Current code treats `race_events` as a parent/grouping table for `races`:

- `apps/web/app/api/race-catalog/route.ts` creates `race_events`, and those new event/race rows should default to draft unless the admin explicitly publishes them.
- Catalog image normalization and the reference-based image migration change only the stored `thumbnail_url`; they do not alter the event-to-format relationship.
- admin APIs query `races(..., race_events(...))`.
- mobile catalog groups races by `race_events`.
- mobile favorites and organizer update audiences are event-scoped on `race_events`; an update may additionally reference one child `races` format for context.
- organizer claims reference `race_events(id)`.
- legacy organizer edition requests and publication requests reference `race_events(id)`;
- `race_event_publication_requests.race_id -> races.id on delete cascade` targets the exact Racebook under review; null remains valid only for legacy event-level rows.
- organizer memberships reference `race_events(id)` and grant access to all `races` under the event.
- yearly date ranges reference `race_events(id)`, and formats reference their canonical yearly edition.
- `races.racebook_publication_approved_by -> auth.users(id) on delete set null` records the actor captured on first Racebook publication. `racebook_preview_is_visible` and `racebook_is_live` introduce no new relationship; a check constraint prevents a runner-live format from being absent from the organizer preview selection.

<!-- TODO: verify with maintainer: visible migrations only show supabase/migrations/20260331000000_add_thumbnail_to_race_events.sql altering race_events.thumbnail_url; no create-table migration for race_events was found in this repo. -->

## Organizer Relationships

Organizer portal tables added by `20260528120000_add_organizer_portal.sql` relate to the race catalog like this:

- `race_event_claims.event_id -> race_events(id) on delete cascade`
- `race_event_claims.user_id -> auth.users(id) on delete cascade`
- `race_event_edition_requests.event_id -> race_events(id) on delete cascade`
- `race_event_edition_requests.user_id -> auth.users(id) on delete cascade`
- `race_event_editions.event_id -> race_events(id) on delete cascade`
- `organizer_social_proofs.edition_id -> race_event_editions(id) on delete cascade`
- `races.edition_id -> race_event_editions(id) on delete cascade`
- `race_event_edition_sponsors.edition_id -> race_event_editions(id) on delete cascade`
- `race_event_edition_partner_slots.edition_id -> race_event_editions(id) on delete cascade`
- `race_event_edition_partner_slots(edition_id, sponsor_id) -> race_event_edition_sponsors(edition_id, id) on delete cascade`
- `race_event_edition_branding.edition_id -> race_event_editions(id) on delete cascade`
- `race_event_organizers.event_id -> race_events(id) on delete cascade`
- `race_event_organizers.user_id -> auth.users(id) on delete cascade`
- `race_event_organizers.claim_id -> race_event_claims(id) on delete set null`
- `races.edition_group_id` is organizer grouping metadata, not a foreign key
- `user_favorite_race_events.user_id -> user_profiles(user_id) on delete cascade`
- `user_favorite_race_events.event_id -> race_events(id) on delete cascade`
- `race_event_updates.event_id -> race_events(id) on delete cascade`
- `race_event_updates.created_by -> auth.users(id) on delete set null`
- `race_event_updates.race_id -> races(id) on delete set null`
- `race_event_update_reads.update_id -> race_event_updates(id) on delete cascade`
- `race_event_update_reads.user_id -> user_profiles(user_id) on delete cascade`
- `racebook_gear_checks.user_id -> user_profiles(user_id) on delete cascade`
- `racebook_gear_checks.race_id -> races(id) on delete cascade`
- `race_results.user_id -> user_profiles(user_id) on delete cascade`
- `race_results.race_id -> races(id) on delete set null` (a snapshot is written first by a trigger)
- `user_season_races.user_id -> user_profiles(user_id) on delete cascade`
- `user_season_races.race_id -> races(id) on delete set null` (the copy is refreshed first by a trigger)
- `user_season_races.event_id -> race_events(id) on delete set null`
- `user_season_races.race_request_id -> race_requests(id) on delete set null`
- `race_aid_station_products.race_aid_station_id -> race_aid_stations(id) on delete cascade`
- `race_aid_station_products.product_id -> products(id) on delete cascade`
- `organizer_import_sessions.event_id -> race_events(id) on delete cascade`
- `organizer_import_sessions.edition_id -> race_event_editions(id) on delete cascade`
- `organizer_import_sessions.created_by -> auth.users(id) on delete cascade`
- `organizer_import_usage.user_id -> auth.users(id) on delete cascade`
- `organizer_import_usage.event_id -> race_events(id) on delete set null`
- `organizer_import_usage.edition_id -> race_event_editions(id) on delete set null`
- `organizer_edition_entitlements.edition_id -> race_event_editions(id) on delete cascade`
- `organizer_edition_entitlements.granted_by -> auth.users(id) on delete set null`
- `organizer_edition_capability_grants.edition_id -> race_event_editions(id) on delete cascade`
- `organizer_edition_capability_grants.granted_by -> auth.users(id) on delete set null`
- `organizer_edition_capability_grants.revoked_by -> auth.users(id) on delete set null`
- `organizer_edition_payments.edition_id -> race_event_editions(id) on delete cascade`
- `organizer_edition_payments.purchaser_user_id -> auth.users(id) on delete set null`
- `organizer_invoices.edition_id -> race_event_editions(id) on delete restrict`
- `organizer_invoices.replaces_invoice_id -> organizer_invoices(id) on delete restrict`
- `organizer_invoices.created_by -> auth.users(id) on delete set null`
- `organizer_invoices.paid_by -> auth.users(id) on delete set null`
- `organizer_feature_catalog.updated_by -> auth.users(id) on delete set null`

`organizer_feature_catalog` keeps only availability metadata; removing its former price and currency columns changes no foreign key or cascade.

Organizer access should be checked through an active `race_event_organizers` row, then the parent event relationship. Trusted admins use the separate Auth `raw_app_meta_data` role boundary and do not require artificial membership rows. Claimed catalog race rows should not be reassigned through `races.created_by`.

`dashboard_onboarding_completed_at` is metadata on that existing organizer/event relationship. It adds no foreign key or cascade and remains isolated per membership row, including when several organizers manage the same event.

`20260618160000_add_organizer_dashboard_details.sql` adds nullable organizer detail JSONB columns to `race_events`, `races`, and `race_aid_stations`. It adds no foreign keys and does not change cascade behavior.

`organizer_import_sessions` is temporary workflow state. Its scope trigger requires the selected edition to belong to the selected event. Confirmed formats are stored as validated JSON `raceId` bindings rather than foreign-key child rows because the whole snapshot expires; both import RPCs revalidate every bound race against the session event and edition before mutation. [organizer_import_usage](tables/organizer-import-usage.md) rows keep their analysis history when the event or edition is deleted (`set null`); the session points to its row through `source_manifest.usageId`, without a foreign key.

## Social publishing relationships

`social_posts.video_job_id` references `video_render_jobs(id)` and `social_posts.race_id` references `races(id)`, both **on delete set null** so the publication history survives a deleted render or race. `social_posts.created_by` references `auth.users(id)` on delete set null. Since 2027-01-02 `social_posts.video_upload_id` references `social_video_uploads(id)` **on delete set null** (never set together with `video_job_id`), and `social_video_uploads.created_by` references `auth.users(id)` on delete set null. `social_comments` has no foreign key: it is keyed by Meta ids. The Instagram account is not a table: its id and System User token are server env vars.

## Automatic reel relationships

`reel_automation_items.race_id` references `races(id)` **on delete cascade** (a deleted race has nothing to plan); `render_job_id` references `video_render_jobs(id)` and `social_post_id` references `social_posts(id)`, both **on delete set null** so deleting a render or a post never fails because of the automation. `reel_automation_settings.updated_by` references `auth.users(id)` on delete set null. `edition_key` is a text key, not a foreign key (`edition:<edition_id>`, `event:<event_id>:<year>` or `race:<race_id>:<date>`).

## Gotchas

- Public cache tags mirror race, edition, and event ownership scopes for invalidation, but are not relational constraints or authorization primitives. The database foreign keys and route membership checks remain authoritative.

- Do not restore `race_catalog` names from archived docs. Current code uses `races`.
- Deleting a race should preserve saved plans. Use `race_id = null`, not cascade deletion.
- Deleting an edition intentionally cascades through its `races` rows; the subsequent race deletion still preserves saved plans by nulling their source link. Do not change the edition FK back to `set null`.
- The legacy coach/coachee relationship schema was removed by `20260618145940_remove_coach_features.sql`; do not build new relationships on the historical `coach_*` tables.
- `plan_aid_stations.race_aid_station_id` exists in production, but no visible migration creates it. Nothing writes or reads the table since 2026-12-29.
- Do not cascade-delete public races when revoking organizer access; set `race_event_organizers.revoked_at`.
- Organizer update history is event-child data; deleting an event cascades favorites, updates, and their read receipts. Deleting only a format keeps the update as event history and sets its optional `race_id` to null.
- Organizer station products are source-race suggestions and are not copied into `plan_aid_stations`.
- Organizer detail JSONB columns are metadata on existing source rows; they do not create new ownership or cascade relationships.
- Public crew share links are plan children; deleting the plan must invalidate the public recap by cascading `plan_share_links`.
- Authenticated crew follows are link children; deleting a plan or link cascades through to `plan_share_follows`.
- Deleting an approving admin must not delete or hide a course/Racebook row; the approval actor FK is intentionally `on delete set null` while the approval timestamp remains durable.
- Explicit import replacement of `aidStations` deletes and recreates the source station set atomically. Because station products cascade by station id, the review must warn that selected replacement removes existing `race_aid_station_products`; omitting the field preserves every station and product link.
- A deleted race removes its unusable slug mappings by cascade. While the race exists, former slugs remain reserved and cannot be reassigned to another row.
- Edition deletion also removes its entitlement and payment ledger. Membership remains event-scoped, so every active organizer consumes the same edition capability.
- Edition deletion also removes its complimentary capability grants. Pack changes leave those rows untouched because the grant projection is independent from the entitlement projection.
- Sponsor clicks and impressions belong to the edition sponsor row rather than to a race or runner. The click RPC verifies the requested race shares that edition; the impression RPC additionally requires a published matching race/event and an eligible exact placement before incrementing.
- Restoration provenance is not a foreign key: the restored source UUID remains an audit fact even after the source leaves the ten-version retention window.

## Related Docs

- [Schema Overview](schema-overview.md)
- [RLS Policies](rls-policies.md)
- [race_plans](tables/race-plans.md)
- [plan_aid_stations](tables/plan-aid-stations.md)
- [plan_share_links](tables/plan-share-links.md)
- [plan_share_follows](tables/plan-share-follows.md)
- [race_aid_stations](tables/race-aid-stations.md)
- [race_supporter_points](tables/race-supporter-points.md)
- [race_relay_points](tables/race-relay-points.md)
- [race_slug_redirects](tables/race-slug-redirects.md)
- [video_render_jobs](tables/video-render-jobs.md)
- [social_posts](tables/social-posts.md)
- [social_comments](tables/social-comments.md)
- [social_video_uploads](tables/social-video-uploads.md)
- [reel_automation_items](tables/reel-automation-items.md)
- [race_event_organizers](tables/race-event-organizers.md)
- [race_aid_station_products](tables/race-aid-station-products.md)
