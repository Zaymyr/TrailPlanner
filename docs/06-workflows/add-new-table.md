---
# Courses date scrubber (2026-12-29): mobile list navigation only; no table added, workflow unchanged.
title: Add New Table
# RaceBook request (2026-12-28): no table added, runner requests are not stored; this workflow is unchanged.
scope: workflow
last_verified: 2026-12-08
# Complete list reads (2026-12-24): PostgREST cuts any response at 1,000 rows; read a table that can outgrow it with `readAllRowsById` (`apps/web/lib/supabase-paged-read.ts`).
# Favorite analytics (2026-12-17): schema-overview notes `event_name` on mobile `race favorite updated`; no table workflow change.
# Supporter onboarding (2026-11-18): schema-overview lists the new `user_profiles.supporter_onboarding_status` column; no new table.
# Inbox push badge (2026-11-18): schema-overview notes the admin inbox push badge; no table, column or RLS change.
# Reel narration mode (2026-11-19): supabase/tests/video_narrations_checks.sql also checks the (race_id, mode) key; this workflow is unchanged.
# One-click reel (2026-11-19): supabase/tests/video_render_jobs_checks.sql and social_posts_checks.sql also check `video_render_jobs.auto_draft`, `social_posts.auto_generated` and the partial unique index of automatic drafts (migration 20261119170000); no new table, this workflow is unchanged.
# Reel content (2026-11-19): supabase/tests/video_narrations_checks.sql and video_render_jobs_checks.sql also check the nullable `content` jsonb columns (migration 20261119160000); this workflow is unchanged.
# Livret supporter private preview (2026-11-18): the catalog Livret supporter entry admits active organizers of a private event (preview only); runner badge, data and contracts unchanged.
ai_priority: high
related_files:
  - supabase/migrations/20261116150000_add_organizer_demo_requests.sql
  - supabase/tests/reel_automation_checks.sql
  - supabase/tests/organizer_demo_requests_checks.sql
  - supabase/migrations/20261109140000_add_racebook_edition_partner_slots.sql
  - supabase/migrations/20261109192905_remove_organizer_gift_feature_prices.sql
  - supabase/tests/racebook_partner_slots_checks.sql
  - supabase/migrations/20261106142000_add_lut_by_night_2026_gpx.sql
  - supabase/migrations/20261105180000_add_app_feedback_review.sql
  - supabase/tests/app_feedback_review_checks.sql
  - supabase/migrations/20260915100443_add_generated_organizer_invoices.sql
  - supabase/tests/organizer_generated_invoice_checks.sql
  - supabase/migrations
  - supabase/migrations/20261105082511_enrich_saintelyon_2026_formats.sql
  - supabase/migrations/20261103123918_racebook_versioned_publications.sql
  - supabase/tests/racebook_versioned_publications_checks.sql
  - supabase/migrations/20261104140000_add_video_render_jobs.sql
  - supabase/tests/video_render_jobs_checks.sql
  - supabase/tests/video_narrations_checks.sql
  - supabase/migrations/20261119130000_add_social_posts.sql
  - supabase/tests/social_posts_checks.sql
  - supabase/migrations/20261122100000_add_flyover_video_orders.sql
  - supabase/tests/flyover_video_orders_checks.sql
  - supabase/migrations/20261120090000_add_video_voices.sql
  - supabase/tests/video_voices_checks.sql
  - supabase/migrations/20260914055319_harden_privileged_database_access.sql
  - supabase/migrations/20260824114439_add_organizer_import_sessions_and_drafts.sql
  - supabase/migrations/20260828161008_add_race_slug_redirects.sql
  - supabase/migrations/20260829080943_update_amazeaunes_2026_final_roadbook.sql
  - supabase/tests/organizer_import_sessions_checks.sql
  - supabase/tests/race_slug_redirects_checks.sql
  - supabase/migrations/20260923070437_separate_web_and_mobile_race_visibility.sql
  - supabase/tests/web_race_visibility_checks.sql
  - docs/02-database/schema-overview.md
  - docs/02-database/rls-policies.md
  - supabase/migrations/20260907171043_add_racebook_edition_branding.sql
  - supabase/migrations/20260910144806_seed_trail_ton_chateau_2026.sql
  - supabase/tests/racebook_branding_checks.sql
  - supabase/migrations/20260915104528_add_organizer_edition_capability_grants.sql
  - supabase/tests/organizer_edition_capability_grants_checks.sql
  - supabase/migrations/20260924140119_add_racebook_gear_checks.sql
  - supabase/tests/racebook_gear_checks.sql
  - supabase/migrations/20261228100000_add_race_results.sql
  - supabase/tests/race_results_checks.sql
  - supabase/migrations/20260928123934_add_partner_link_settings.sql
  - supabase/tests/partner_link_settings_checks.sql
  - supabase/migrations/20261105115106_admin_user_notifications.sql
  - supabase/tests/admin_user_notifications_checks.sql
  - supabase/migrations/20261123120000_admin_audit_log.sql
  - supabase/migrations/20261126090000_course_terrain.sql
  - supabase/tests/admin_audit_log_checks.sql
  - supabase/migrations/20261116180000_add_feedback_surveys.sql
  - supabase/tests/feedback_survey_checks.sql
related_tables:
  - admin_audit_log
  - race_course_terrain
  - race_slug_redirects
  - race_event_edition_branding
  - organizer_edition_capability_grants
  - racebook_gear_checks
  - race_results
  - partner_link_settings
  - user_notifications
  - feedback_survey_campaigns
  - feedback_survey_responses
---

# Add New Table

<!-- NEEDS REVIEW: 2026-11-30 — listed here through related_files for presentation-only mobile fixes (PR #952: catalogue cards, RaceBook map preview, loader, plan lookup order); this doc was not re-verified -->

For immutable service-only financial records, follow the `organizer_invoices` pattern: revoke client privileges, keep RLS enabled without client policies, index every foreign key, serialize legal numbering transactionally, reject deletion, and allow only narrowly defined settlement/replacement transitions. Giftable organizer features are availability metadata rather than products: keep them non-monetized, reject monetary gift lines on insert, and calculate invoice totals from the pack only.

`user_notifications` is the owner-readable, server-authored example: clients receive explicit safe-column reads and `read_at`-only updates under owner RLS, while message creation and external delivery metadata stay service-only. Its race-request review RPC is invoker-security, service-role-only and commits the status plus inbox row atomically.

The versioned RaceBook publication cluster is the current multi-table service-only example. `racebook_publication_states`, immutable `racebook_publications`, retained asset references and the cleanup queue all enable RLS without client policies, revoke client privileges, and expose only narrowly granted `SECURITY INVOKER` RPCs. When rollout requires existing public rows, build and validate the initial snapshot in the same migration before enabling snapshot-only reads; a state-only backfill is insufficient.

Presentation-only mobile changes that touch files referenced by `schema-overview.md` (such as the Courses card image placeholder, or the 2026-11-09 livret-first catalog ordering and `Livret disponible` badge) still update that overview's note, but add no table and need no migration. The 2026-11-15 Livret supporter entry and sheet-reopen change in `catalog.tsx` is another such case. So is the 2026-11-15 catalog card layout (rounded distance range, fixed-width sign). The catalog select fix moving `slug` to `races` adds no column either. Nor does the 2026-11-23 planner race picker, whose public `GET /api/race-catalog` only embeds the existing `races.event_id -> race_events` relation.

## Purpose

Use this workflow when adding a Supabase table to Pace Yourself.

Runner billing tables require a migration, documented owner/service RLS, explicit privilege revocation, and a table doc. Keep provider webhooks and purchase fulfillment server-side; a one-time plan purchase must be keyed from an owned database plan/race identity rather than request input. The rollout configuration defaults off and must be explicitly enabled only after provider verification.

Mobile catalog/RaceBook CTA wording, an existing-plan refine action, a read-only preview boundary, and contextual workspace navigation are query/presentation work. They do not need this workflow or a schema migration when they neither create a row nor change a table contract, RLS predicate, database function, or persistence path. In particular, preserve the existing identified owner and source-race rules for plan creation; do not invent a new table merely to record a CTA or scroll boundary.

For column-only migrations on existing tables, use the relevant table doc plus [../02-database/migrations.md](../02-database/migrations.md) instead; do not create a new table doc unless a new primary table is introduced. Recent examples include organizer edition grouping on `races.edition_group_id` / `series_name`, the checked Plan/RaceBook onboarding statuses on `user_profiles`, sponsor hierarchy/contextual/aggregate-impression columns on the already service-only `race_event_edition_sponsors` table, and the RaceBook branding accent-default migration on `race_event_edition_branding`. A default-only change should preserve the table's existing RLS/grants and backfill only rows that can be identified as still carrying the former application defaults. Each still requires schema and business/auth-doc updates plus focused SQL checks for any new service-only RPC. `racebook_gear_checks` is the current owner-scoped table example, with explicit authenticated select/insert/delete grants and separate matching `auth.uid()` policies. `organizer_import_sessions` is the service-only workflow-state example (`organizer_import_usage` follows the same pattern and adds an atomic claim function behind an advisory lock): RLS remains enabled without client policies, every client grant is revoked, service-role grants are explicit, and a SQL check verifies both table and RPC privileges. `partner_link_settings` is the small global-configuration example: its natural key is allowlisted, seed rows remain disabled, and its SQL check proves the service-only privilege boundary.

Data-only catalog/showcase/roadbook migrations are outside this new-table workflow. They must still be created with the migration CLI, remain idempotent, preserve existing RLS/grants, document any external Storage assets, and update the migration documentation. The 2026 LUT By Night GPX enrichment is a narrow example: it attaches three verified, versioned Storage objects and parsed route metadata to existing formats while leaving the unverified Rando trace null. The 2026 SaintéLyon enrichment is the broader multi-format example: it updates existing rows, structured stations and relay points, and references verified GPX objects without adding a table. The Les Amaz’Eaunes 2026 final-roadbook synchronization and the 23 September 2026 canonical event-website backfill are other data-correction examples.

A data-only slug repair such as `20261125090000_fix_accent_stripped_race_slugs.sql` is outside this workflow as well: it updates `races.slug`/`races.name` and relies on the existing `record_race_slug_redirect` trigger to keep the old URLs redirecting; no table, grant or policy changes.

A column-and-trigger migration on an existing table is outside this workflow too. For example, `20260923070437_separate_web_and_mobile_race_visibility.sql` adds a `races` visibility column while deliberately preserving existing client policies; verify that RLS decision, update the existing table documentation, and add a focused rollback SQL check instead.

A function-only authorization repair, such as `20260911120508_fix_single_format_publication_admin_check.sql`, also belongs to the RLS workflow rather than this table workflow.

A policy-only retirement such as `20260930104930_remove_personal_race_creation.sql` also belongs to the RLS workflow: it narrows `races_insert` without creating a table or changing organizer service-route ownership.

A presentation-only change in a consumer listed by the schema documentation, such as the mobile race catalog card, its fourteen-day post-race window for existing favorites, its `edition_id`-based removal of an older edition after the same display window, moving the existing race-request trigger into the shared help menu, pinning or clearing search/filter controls, hiding an empty image rail, protecting a displayed date while truncating its location, reducing the visual weight of the favorite heart, warning before planning a past event, changing existing-plan CTA wording, entering filter dates through a native picker, or standardizing gutters/control geometry and loading/error/empty states, does not require a migration. The same applies to a PostHog-only interaction such as `catalog create plan clicked`: it records intent before navigation without persisting a row. Keep the affected schema or table documentation aligned with the consumer's current read contract, then validate the application and documentation without applying the table-creation steps below.

A Storage delivery optimization that only writes new versioned image objects and conditionally replaces existing `thumbnail_url` values also does not require a table migration. Document the affected image-write contract and preserve old objects for rollback; do not introduce schema solely to change image encoding or cache metadata.

## Key Concepts

- Migration: timestamped SQL file in `supabase/migrations`.
- RLS: row-level security required for app tables.
- Grants: SQL privileges required for PostgREST/Supabase Data API access in addition to RLS.
- Table doc: docs file updated with schema and invariants.

## Steps

1. Read [../02-database/schema-overview.md](../02-database/schema-overview.md) and [../02-database/rls-policies.md](../02-database/rls-policies.md).
2. Search existing migrations:

```bash
rg -n "create table|alter table|create policy" supabase/migrations
```

3. Run `npx supabase migration new <descriptive-name>` to create the timestamped migration; do not invent its filename manually.
4. Define columns, constraints, defaults, indexes, triggers, and comments if useful.
5. Enable RLS in the same migration.
6. Add policies for every intended client operation.
7. Grant role privileges only when the RLS policy should be reachable. Keep `anon` ungranted for secret-link or service-mediated tables.
8. Add a table doc under `docs/02-database/tables/` if it is a primary domain table.
9. Update [../02-database/schema-overview.md](../02-database/schema-overview.md) and [../02-database/relationships.md](../02-database/relationships.md).
10. If the table introduces a new business rule, add or update the matching doc under `docs/03-business-rules/`.

## Validation

Run targeted tests or type checks for changed app code:

```bash
npm run typecheck
npm run test
```

If the policy is complex, add a manual SQL check under `supabase/tests/`.
Use `supabase/tests/organizer_rls_checks.sql` as the event-membership example.
Use `supabase/tests/organizer_import_sessions_checks.sql` for service-only tables and `SECURITY INVOKER` mutation RPCs. Use `supabase/tests/race_slug_redirects_checks.sql` for a public child mapping whose select policy inherits parent visibility while every mutation remains service-only.
The organizer entitlement/payment pair is the current service-only projection-plus-ledger example; its transition SQL check exercises recalculation separately from route/webhook tests. Generated invoice metadata extends that existing ledger through a column-only migration and dedicated immutability test; it is not a reason to create a second invoice table. `race_event_edition_branding` is the edition-unique draft/published projection example: one invoker RPC publishes all fields atomically while explicit role checks prove drafts cannot be queried directly.
`organizer_edition_capability_grants` is the service-only current-state module-grant example: an allowlisted invoker RPC retains activation/revocation audit while the web layer combines it with a separate commercial entitlement.
`racebook_publications` additionally demonstrates immutable JSON history with optimistic revision checks, exact retention, restoration-as-a-new-version, and asset cleanup that is queued only after all retained references disappear.
For visibility-gated aggregate RPCs such as sponsor impressions, select an existing row that already satisfies the production publication invariants. Do not force an arbitrary fixture live when completeness or parent-visibility triggers are designed to reject that transition.

Recent example (2026-12-28): `race_results` is an owner-only table whose rows can be corrected, so it has four policies (select, insert, update, delete) and a check that ties the times to the status. A table owned by a runner must also be handled in the guest merge (`apps/web/lib/guest-merge.ts`), otherwise the rows disappear with the guest account. Since 2026-12-29 its `race_id` is `on delete set null` with a snapshot written by a trigger: do the same for anything a runner typed, so that a catalog deletion never erases it.

## Do Not

- Do not add a table without RLS unless it is service-only and documented.
- Do not apply the new-table RLS checklist mechanically to a column-only migration on an existing table; verify the existing row policies still match the new column sensitivity.
- Do not use `user_metadata` for admin authorization.
- Do not update `docs/_archive/db/schema.sql` as current documentation.
- Do not assume columns used in code exist without checking migrations or live schema.
- Do not rely on a service-role route as the only validation for a newly exposed table. When a table is written only through such routes (`products`), keep the permission rule in one shared, tested helper. When a soft-deleted row must stay readable to some users, add a narrow select policy limited to that state (`20261231120000_read_archived_favorite_products.sql`).
- Do not forget explicit grants for tables and functions accessed through Supabase REST/client APIs. New `postgres`-owned public functions are not client-executable by default, and RLS policies alone do not grant table privileges.
- Do not add new grants or policies for a column-only marker when the existing owner-scoped row access remains the intended boundary.
- Do not create a table or migration for a route-only query optimization such as replacing row materialization with a Data API exact count; document the access pattern in the existing schema/table docs instead.
- Do not create a table or migration for cache-tag-only application changes. Race, edition, and event cache scopes are freshness hints, not persisted relationships or authorization state.
- Do not create a table or migration for mobile header, status-bar, filter placement, or other presentation-only work; update the existing schema docs only to make the unchanged persistence boundary explicit.
- Do not apply new-table DDL or policy steps to a data-only showcase seed; verify the existing table contracts and public visibility gates instead.
- Do not treat a sourced catalog integration such as `20260910144806_seed_trail_ton_chateau_2026.sql` as a new-table change; validate its existing foreign keys, completeness flags, Storage paths, and publication boundaries.
- Do not expose a public redirect/mapping row merely because it exists; reapply all visibility gates of its target parent in RLS and again when loading the canonical resource.
- Do not expose draft columns from a service-only projection through an additive public payload; map an explicit published DTO instead of serializing the database row.

## Lot 8 mobile presentation

The catalog format sheet, favorite toast, recap hierarchy, and product-label safeguards are consumer presentation changes and do not use this new-table workflow.

The separate Decathlon alias migration is likewise not a new-table task: it replaces an existing normalization function and updates only curated rows while preserving current grants and RLS.

Trail signature iteration (2026-11-11): `schema-overview.md` only received a presentation-only note for the mobile catalog; no table, column, policy or migration workflow changed.


## Mobile presentation

When a new table feeds a mobile list or card, the screen renders it with the trail objects (see `docs/07-design-system/components.md`) and passes the row id as `variationKey`, so decorative variation stays stable per item for the session. Presentation-only fields are never added to the schema for decoration.

Catalog race cards no longer draw format profiles; if a profile preview comes back, store a small downsampled series (about 48 points) per format rather than parsing GPX per row.

Status flags read from a new table (for example an unread marker) are shown with `StatusPill` wristbands on mobile, never with ad-hoc badges.

Lists grouped by a new table's parent rows are rendered as `AccordionSection`s whose borne shows the child count.

Decorative previews derived from a new table (such as profile strips) are normalised client-side for presentation; do not store presentation-only shapes in the schema.

Screens listing a new table's rows in a guided onboarding must not auto-focus inputs that hide the list.

A long mobile list of a new table's rows may use the quick-return root header (`useQuickReturnHeader`); scroll behaviour stays client-side and adds nothing to the schema.

## Related Docs

The `race_supporter_points` addition follows this workflow: cascade ownership by `races`, explicit client/service grants, a completeness-filtered SELECT policy, a service-only atomic collection RPC, static SQL checks, and a dedicated table reference document.

`plan_share_follows` follows the same workflow as a user-scoped membership table: RLS must limit reads and mutations to the authenticated follower or trusted server path, membership must never imply owner access to `race_plans`, lifecycle fields must be explicitly documented, and static SQL checks plus `tables/plan-share-follows.md` must ship with the migration.

- [Migrations](../02-database/migrations.md)
- [RLS Checklist](../04-auth-and-security/rls-checklist.md)
- [Add RLS Policy](add-rls-policy.md)
- [Schema Overview](../02-database/schema-overview.md)
- [Race Slug Redirects](../02-database/tables/race-slug-redirects.md)

RaceBook lot 6 is explicitly not a database task: localized display formatting, failed-image fallback, locked official-field presentation, checklist colors, hero measurement, and development-client OTA guards require no migration, table, grant, or policy.

`video_render_jobs` (background reel renders) follows the service-role-only pattern: RLS on, no policy, every privilege revoked from `anon` and `authenticated`, covering indexes on its foreign keys, and `supabase/tests/video_render_jobs_checks.sql` asserting the grants.

Changing an existing client-writable table follows the same discipline: `20261105180000_add_app_feedback_review.sql` replaces the legacy `GRANT ALL` on `app_feedback` with a column-scoped INSERT for `authenticated`, so new server-managed columns (`status`, `reviewed_by`) cannot be set by clients, and lets owners update only `user_notifications.deleted_at` (soft delete) rather than granting DELETE.

`race_event_edition_partner_slots` (2026-11-09) follows this workflow: service-only RLS table, composite same-edition FK, reuse of an existing draft-revision trigger function, transactional SQL checks, and a dedicated table doc.

Note (2026-11-09): `schema-overview.md` received a presentation-only note about the mobile catalog scroll performance; no table, column or workflow step changed.

Catalog end date (2026-11-14): no table added; the schema overview only records that mobile catalog visibility uses the latest format `race_date` of an event.

`organizer_demo_requests` (2026-11-16) is the simplest service-only intake example for anonymous visitors: RLS enabled without client policies, all client privileges revoked, writes only through a rate-limited server route, and admin review through admin-authenticated routes.

`feedback_survey_campaigns` and `feedback_survey_responses` (2026-11-16) follow this workflow as a service-only + insert-own pair: the campaign table keeps RLS on with every client privilege revoked; the response table grants `authenticated` a column-scoped INSERT and a narrow SELECT under `auth.uid()` policies, while a `SECURITY DEFINER` `BEFORE INSERT` trigger validates notification ownership and kind and fills the server-managed `campaign_id`. Service-role-only RPCs resolve recipients from `auth.users` (trusted `app_metadata` role) and count campaign stats; `supabase/tests/feedback_survey_checks.sql` asserts the grants and trigger outcomes. A follow-up migration (`20261116200000_add_feedback_survey_single_user_audience.sql`) shows how to widen a check-constrained `audience_kind`: drop and re-add the named constraint in the same transaction, and add any new service-only RPC with explicit `revoke` / `grant`.

`social_posts` (2026-11-19) follows the `video_render_jobs` service-only pattern (RLS on, no policy, client privileges revoked, service-role grants, one index per foreign key) with a per-table `updated_at` trigger whose function is revoked from client roles. Its scheduler lives in a separate migration whose pg_cron commands read Vault at run time, so adding the table never depends on secrets being present. Credentials that never expire belong in server env vars rather than in a table (no account table was added). `supabase/tests/social_posts_checks.sql` also asserts check constraints with `begin … exception when check_violation` blocks inside a rolled-back transaction.

**Service-only tables must also `revoke all on table … from service_role` before granting it the privileges it needs**: Supabase's default privileges give `service_role` every privilege (update, truncate…) on new tables in `public` (found on `admin_audit_log`, fixed by `20261123150000_admin_logs_service_privileges.sql`).

`flyover_video_orders` (2026-11-22) follows the same service-only pattern (RLS on, no policy, privileges revoked from `anon` and `authenticated`); its migration also relaxes `video_render_jobs.race_id` (nullable, with a `race_or_flyover` check) and adds `social_posts.collaborators`, checked by `supabase/tests/flyover_video_orders_checks.sql` (which also checks the `story_mode` column added by `20261122200000_flyover_presets_and_story_mode.sql`: a later change to a service-only table is its own additive migration, with the check script extended). The cron is a separate migration, like `social_posts`. See [flyover_video_orders](../02-database/tables/flyover-video-orders.md).

`video_voices` (2026-11-20, the reel generator's shared voice pool) follows the same service-only pattern with its own `updated_at` trigger function (`set_video_voices_updated_at`, execute revoked from client roles), a unique ElevenLabs id and an index on its `created_by` foreign key; `supabase/tests/video_voices_checks.sql` checks the grants, trigger and checks. See [video_voices](../02-database/tables/video-voices.md).

`reel_automation_settings` and `reel_automation_items` (2026-11-20, automatic reels) follow the same service-only pattern. The settings table is the single-row example: a `boolean` primary key defaulting to `true` with `check (id)`, the row inserted by the migration, and cross-column rules as table checks (publication only with generation). The items table shows a natural uniqueness rule enforced in the database (`unique (race_id, edition_key)`, inserts use `on_conflict … ignore-duplicates`) and a lease column for a cron state machine. The scheduler is again a separate migration reading Vault at run time. `supabase/tests/reel_automation_checks.sql` checks grants, defaults, the single row, the unique key and the checks. See [Automatic Reel Pipeline](../05-integrations/reel-automation.md).

`transactional_email_log` (2026-11-23, admin console lot 3) is the append-only journal example: service-only (RLS on, no policy, client privileges revoked, `service_role` limited to `select, insert, delete`, no update), bounded text columns as checks, no foreign key, and its retention as a `SECURITY DEFINER` purge function scheduled by pg_cron in the same migration (plain SQL, no pg_net, so no Vault secret is needed). The same migration shows how to expose `cron.*` / `net.*` data to the server only: `SECURITY DEFINER` functions with `search_path = ''`, fully qualified names, dynamic SQL for an optional extension, execute revoked from client roles. `supabase/tests/admin_system_health_checks.sql` checks grants, checks and the purge window. See [transactional_email_log](../02-database/tables/transactional-email-log.md).

`admin_audit_log` (2026-11-23, admin console lot 7) follows the same append-only journal pattern with a few additions worth copying: `before` / `after` `jsonb` columns bounded by a `pg_column_size` check, slug checks on the machine-readable columns (`action`, `target_type`), no foreign key on the actor so the journal outlives the account, an index per read path (time, actor + time, target + time, action + time), a 365-day purge function scheduled in the same migration, and a writer that sanitizes what it stores (secrets, message content and full e-mail addresses never reach the table). `supabase/tests/admin_audit_log_checks.sql` checks the grants (no `update`), the checks, the indexes, the purge window and the job. See [admin_audit_log](../02-database/tables/admin-audit-log.md).

`race_course_terrain` (2026-11-26, course terrain) is the service-only derived-data example keyed by its parent: `race_id` primary key cascading from `races`, RLS on without policy, privileges revoked from `public`, `anon`, `authenticated` and `service_role` before granting `service_role` select / insert / update / delete, jsonb shape checks, and a `SECURITY DEFINER` trigger on the parent (execute revoked from client roles) that queues the row when the source GPX changes, plus an idempotent backfill. Its pg_cron schedule ships in the same migration through the existing `configure_daily_web_cron` helper, so no secret is involved. No `supabase/tests` script yet. See [race_course_terrain](../02-database/tables/race-course-terrain.md).

Device-only state is not a table: guest favorites (`pace.guestFavorites.v1`, 2026-11-29) live in AsyncStorage and reach the existing `user_favorite_race_events` only when synced once the session is no longer anonymous (new account or sign-in to an existing one), so `schema-overview.md` documents them as a write path rather than a new entity.

A route that inserts rows referencing another table by ids taken from a client-held list (for example `PUT /api/race-favorites`) should check the ids exist first and ignore unknown ones, instead of failing the whole write on the foreign key.

Schema overview note (2026-11-29): the catalog banner and guest plan wall changes of the phone review add no table, column or policy, so no new-table checklist step applies to them.

## Replacing a column (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

When a column replaces another one, name the canonical one in the table doc, make a trigger keep the old one in step, and stop reading it in the same PR. Example: `gpx_path` on `races` ([races](../02-database/tables/races.md#one-source-for-the-gpx-and-the-place-2026-12-29)).

## Retiring a table (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

Reverse path, first applied on 2026-12-29 to `plan_aid_stations`, `nutrition_plans` and `affiliate_offers`: a first PR removes every read and write and marks the table as retired in its docs; the `drop` comes in a second PR, at least two weeks after that release, with the `migration-destructive-ok` label.

## A row that may not name a race (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

`user_season_races` follows `race_results` (owner-only, four policies, copy written before the race is deleted) with two differences: `race_id` is null for a race outside the catalog, so the primary key is `id`; and the insert and update policies check that the linked `race_requests` row belongs to the same runner.

`user_season_races` (2026-12-29) needs no filter in SQL for the demo race: `buildSeason` in the app leaves the rows of Trail TST out ([Runner Season](../03-business-rules/runner-season.md)).

## Tables linked to a runner (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

Give a runner table a foreign key to `auth.users` or `user_profiles`: `purge_inactive_empty_guests()` reads these keys and keeps every guest who has a row in it. A table that stores an account id without a foreign key must be added to that function. See [user_profiles](../02-database/tables/user-profiles.md#inactive-empty-guests-are-deleted-2026-12-29).

## Mobile Courses around a town and map (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

No table was added. The mobile catalogue reads three existing columns of `race_events`; the workflow above is unchanged.

## Example: `social_video_uploads` (2027-01-02)

<!-- NEEDS REVIEW: 2027-01-02 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

`20270102120000_add_social_video_uploads.sql` follows the `social_posts` service-only pattern (RLS on, no policy, client privileges revoked, service-role grants, one index per foreign key) and reuses its `updated_at` trigger function. `supabase/tests/social_posts_checks.sql` checks both tables, and `social_comments` (`20270102150000_add_social_comments.sql`), which follows the same pattern.
