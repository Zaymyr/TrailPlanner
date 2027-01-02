---
title: RLS Policies
scope: database
last_verified: 2026-11-20
ai_priority: high
related_files:
  - supabase/migrations
  - supabase/migrations/20261105115106_admin_user_notifications.sql
  - supabase/tests/admin_user_notifications_checks.sql
  - supabase/migrations/20260914055319_harden_privileged_database_access.sql
  - supabase/migrations/20260930104930_remove_personal_race_creation.sql
  - supabase/tests/privileged_database_access_checks.sql
  - supabase/migrations/20260618160000_add_organizer_dashboard_details.sql
  - supabase/migrations/20260629123858_add_race_event_favorites_and_updates.sql
  - supabase/migrations/20260820130930_add_format_targeted_race_updates.sql
  - supabase/migrations/20260804152041_add_race_event_editions.sql
  - supabase/migrations/20260820135823_add_racebook_publication_control.sql
  - supabase/migrations/20260820164141_target_racebook_publication_requests.sql
  - supabase/migrations/20261103123918_racebook_versioned_publications.sql
  - supabase/tests/racebook_versioned_publications_checks.sql
  - supabase/migrations/20260826090000_allow_event_level_publication_requests.sql
  - supabase/migrations/20260804143259_add_onboarding_completion_to_user_profiles.sql
  - supabase/migrations/20260830154837_add_mobile_onboarding_statuses.sql
  - supabase/migrations/20260910204823_add_organizer_dashboard_onboarding.sql
  - supabase/tests/organizer_dashboard_onboarding_checks.sql
  - supabase/migrations/20260824114439_add_organizer_import_sessions_and_drafts.sql
  - supabase/migrations/20261202170000_open_organizer_import_with_daily_quota.sql
  - supabase/migrations/20260824152859_add_relay_course_points.sql
  - supabase/migrations/20260907160043_add_structured_racebook_content.sql
  - supabase/migrations/20260907170842_fix_structured_racebook_rls_dependencies.sql
  - supabase/migrations/20260907171043_add_racebook_edition_branding.sql
  - supabase/migrations/20260910081049_add_atomic_organizer_course_collections.sql
  - supabase/migrations/20260911110037_fix_organizer_publication_and_manual_payment_consistency.sql
  - supabase/migrations/20260911114106_expose_private_formats_in_visible_catalog.sql
  - supabase/migrations/20260923070437_separate_web_and_mobile_race_visibility.sql
  - supabase/migrations/20260911120508_fix_single_format_publication_admin_check.sql
  - supabase/migrations/20260915100443_add_generated_organizer_invoices.sql
  - supabase/tests/organizer_generated_invoice_checks.sql
  - supabase/migrations/20260915104528_add_organizer_edition_capability_grants.sql
  - supabase/tests/organizer_edition_capability_grants_checks.sql
  - supabase/migrations/20261109190500_separate_organizer_invoices_and_feature_grants.sql
  - supabase/migrations/20261109192905_remove_organizer_gift_feature_prices.sql
  - supabase/tests/organizer_manual_invoices_checks.sql
  - supabase/tests/organizer_atomic_course_collections_checks.sql
  - supabase/tests/racebook_branding_checks.sql
  - supabase/tests/structured_racebook_content_checks.sql
  - supabase/migrations/20260824164101_manage_organizer_edition_visibility_and_deletion.sql
  - supabase/migrations/20260824170652_restrict_delete_race_event_edition_rpc.sql
  - supabase/migrations/20260828161008_add_race_slug_redirects.sql
  - supabase/migrations/20260829080943_update_amazeaunes_2026_final_roadbook.sql
  - supabase/migrations/20260829204018_add_racebook_edition_sponsors.sql
  - supabase/migrations/20260924093224_add_racebook_sponsor_presentation_analytics.sql
  - supabase/migrations/20260903095451_add_admin_kpi_aggregates.sql
  - supabase/migrations/20260912172415_decommission_affiliate_engagement_analytics.sql
  - supabase/migrations/20260928123934_add_partner_link_settings.sql
  - supabase/tests/partner_link_settings_checks.sql
  - supabase/tests/racebook_sponsors_checks.sql
  - supabase/tests/organizer_rls_checks.sql
  - supabase/tests/organizer_import_sessions_checks.sql
  - supabase/tests/race_slug_redirects_checks.sql
  - supabase/tests/web_race_visibility_checks.sql
  - apps/web/lib/supabase.ts
  - apps/web/lib/http.ts
  - apps/web/app/api/plan-shares/route.ts
  - apps/web/app/api/plan-shares/crew-state/route.ts
  - supabase/migrations/20261115122801_add_plan_share_follows.sql
  - supabase/tests/plan_share_follows_checks.sql
related_tables:
  - user_season_races
  - race_event_edition_partner_slots
  - race_plans
  - organizer_import_sessions
  - organizer_import_usage
  - plan_share_links
  - plan_share_follows
  - plan_aid_stations
  - races
  - race_slug_redirects
  - race_aid_stations
  - race_relay_points
  - race_aid_station_products
  - race_event_claims
  - race_event_edition_requests
  - race_event_editions
  - organizer_social_proofs
  - race_event_edition_sponsors
  - race_event_edition_branding
  - organizer_edition_capability_grants
  - organizer_invoices
  - organizer_feature_catalog
  - race_event_publication_requests
  - race_event_organizers
  - race_event_publication_requests
  - race_event_updates
  - race_event_update_reads
  - racebook_gear_checks
  - race_results
  - race_events
  - products
  - user_favorite_race_events
  - user_profiles
  - subscriptions
  - premium_grants
  - user_notifications
---

# RLS Policies

## Runner purchase and preview access

`runner_plan_unlocks`, `runner_purchase_intents`, and `runner_plan_history` allow only owner reads. Billing subscriptions/events, rollout configuration, and admin access modes are service-managed. With runner monetisation enabled, `race_plans` writes are constrained by an owned-plan entitlement predicate and a trigger removes paid-only planner detail from unentitled writes. This is defense in depth: APIs must authenticate and authorize before reaching PostgREST.

Structured services, SAS and awards permit SELECT for a published, visible RaceBook and for an authorized organizer preview of the parent event. Direct table and RPC mutations are revoked from `anon`/`authenticated`; Organizer routes execute atomic replacements with `service_role` after session, membership and capability checks.

The versioned publication tables (`racebook_publication_states`, `racebook_publications`, `racebook_publication_assets`, and the cleanup queue) are service-only even for reads. They have RLS enabled, no client policies, and explicit client privilege revocation. Their publication, bulk-publication, restoration and trigger functions are `SECURITY INVOKER`; only `service_role` can execute them. Runner delivery must pass through a server route that selects the current publication and removes private asset paths.

The client policies use `races` as their readable parent. They must not join `race_event_editions`: that table deliberately has no `anon`/`authenticated` SELECT grant, and using it inside the policy causes PostgREST to return `42501 permission denied` before RLS can return rows.

## Purpose

This document describes the row-level security patterns used by Pace Yourself. Use it before adding policies, service routes, or SECURITY DEFINER functions.

## Key Concepts

- `auth.uid()`: Supabase user id for owner-scoped rows.
- `auth.role()`: role claim such as `anon`, `authenticated`, or `service_role`.
- `app_metadata`: trusted auth metadata for role checks.
- `user_metadata`: user-editable metadata; never use for authorization decisions.
- SECURITY INVOKER RPC: preferred service-only mutation that retains the caller's privileges and transaction boundary.
- SECURITY DEFINER RPC: exceptional privileged function that requires a fixed search path, narrow grants, and explicit authorization.

## Required Pattern

For user-owned rows, use `auth.uid()`:

```sql
create policy "Users can view their rows"
on public.some_table
for select
using (auth.uid() = user_id);
```

For admin checks in new policies, prefer:

```sql
(auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
```

or a server-side Auth lookup that reads only `raw_app_meta_data`.

Do not add new policies that rely on:

```sql
(auth.jwt() -> 'user_metadata' ->> 'role') = 'admin'
```

The final hardening migration replaces the active premium-grant, race, and race-aid-station mutation branches that trusted legacy profile or user metadata. Historical migration text is not the effective policy state.

## Policy Enumeration

### `race_plans`

Declared in `20241215010000_create_race_plans.sql`; legacy coach policy branches were removed by `20260618145940_remove_coach_features.sql`.

- Users can select own rows where `auth.uid() = user_id`.
- Users can insert own rows.
- Users can update own rows.
- Users can delete own rows.
- Anonymous authenticated Supabase users are allowed through `auth.uid()` after `20260326000000_allow_anon_race_plans.sql` grants table privileges to `anon`.

### `plan_aid_stations`

Declared in `20251220120000_add_race_catalog.sql`.

- Users can select rows whose parent `race_plans.user_id = auth.uid()`.
- Users can insert rows for own parent plans.
- Users can update rows for own parent plans.
- Users can delete rows for own parent plans.

### `plan_share_links`

Declared in `20260609091933_add_plan_share_links.sql`.

- Authenticated users can select their own share links where `auth.uid() = user_id`.
- Authenticated users can insert share links only when `auth.uid() = user_id` and the parent `race_plans.user_id = auth.uid()`.
- Authenticated users can update share links only under the same owner and parent-plan ownership checks.
- Authenticated users can delete their own share links.
- `anon` is not granted direct table access. Public crew pages resolve the token through a Next.js server page using service role after hashing the raw URL token.
- Crew-side public updates also avoid direct `anon` table access. `apps/web/app/api/plan-shares/crew-state/route.ts` validates the raw secret token, hashes it, rate-limits by token hash, and patches only `departure_time` plus `crew_state` with service role.

Re-sharing uses the same owner policy shape: the route verifies bearer-token identity and parent-plan ownership before updating an existing stable snapshot.

### `plan_share_follows`

Declared in `20261115122801_add_plan_share_follows.sql`.

- `anon` has no privileges; `authenticated` has SELECT only.
- Followers can select their own non-removed membership rows; those rows contain no snapshot or crew state. The authenticated API separately requires an active, unexpired parent link before returning details.
- Link owners can select follower rows attached to links they own.
- All insert/update/delete operations are service-role API writes after bearer-token authorization. Detailed snapshot and crew-state reads are served by the same authenticated API and are not exposed by this table.
- A trigger rejects self-following even if a service path is misused. Owner removal and link revocation/expiry immediately cut the follower's detailed access.

### `races`

Declared through old `race_catalog` policies and renamed/refined in `20260324000000_refactor_race_catalog_to_races.sql`.

- Public-source races are readable by everyone while `is_live = true`; a preview-selected private format is also readable when its parent event and optional edition are visible, so runners can discover the event and create a plan without receiving a RaceBook.
- Web-only source races are intentionally not added to the client policy. The server-rendered catalog uses a service-only explicit-column read for `web_catalog_is_live = true` and `is_public = true`; direct mobile/client queries keep their existing `is_live`/preview contract and cannot read a masked row merely because its factual web page persists.
- Legacy private races remain readable by their creator.
- Non-live organizer formats with `racebook_preview_is_visible = true` are readable by runners only under a visible parent event/edition. Masked rows remain limited to their creator, an active parent-event organizer, or a trusted admin.
- Admins can manage catalog races.
- New race inserts are restricted to trusted `app_metadata` administrators. Legacy standalone owners retain update/delete access through `created_by`; organizer writes stay service-mediated.
- Non-admin inserts, updates, deletes, and direct child-station mutations require the complete standalone boundary: matching owner, private/non-live/non-published flags, null event and edition, disabled RaceBook preview/publication, null approval provenance, and `edition_group_id = id`.
- Approved organizers mutate claimed races through service routes and `race_event_organizers`, not through `races.created_by`; the select policy separately permits their membership-bounded private reads.
- `races.organizer_details` is a column on the existing table and inherits these row policies; organizer writes still go through service routes after event membership checks.
- `races.edition_group_id` and `races.series_name` inherit the same `races` row policies; the organizer edition-grouping migration adds no new grants or RLS branches.
- Racebook publication columns inherit the existing `races` row policies. Organizer toggles remain behind the service route and atomic RPC, which repeat active parent-event membership or trusted app-metadata admin authorization, require the edition-level `racebook.publish` capability, and record first-publication provenance. Because `service_role` cannot select `auth.users`, the admin branch uses a private boolean-only security-definer helper with fixed search path and service-only execution instead of granting Auth-table access.

Some policy branches include legacy admin metadata checks. Do not copy them into new migrations.

### `race_aid_stations`

Declared through old `race_catalog_aid_stations` policies and renamed in `20260324000000_refactor_race_catalog_to_races.sql`.

- Aid stations are readable when their race is public/live or the requesting user owns the race.
- Insert/update/delete are allowed for admins and race owners according to parent race access.
- Organizer service routes can manage source aid stations after checking active `race_event_organizers` membership for the parent event.
- `solid_available` and `assistance_allowed` are columns on the existing table, so they inherit the same row policies as `water_available`.
- `organizer_details` is also a column on the existing table and inherits the same row policies; no separate JSONB grants or policies were added.

### `race_relay_points`

- Public select requires the parent race to be public, course-live, Racebook-live, and covered by Pro.
- Parent owners, active event organizers, and trusted `app_metadata` admins can select managed rows.
- Insert/update/delete grants are service-role-only; Organizer writes stay behind the membership-checked web route.
- Indexes cover ordered parent-race reads and the optional aid-station foreign key.

### `race_supporter_points`

- RLS is enabled. `anon` and `authenticated` have `SELECT` only; `service_role` has table mutation privileges.
- The public policy exposes only complete points for an effective `supporter_points` module and a visible format, while retaining organizer/admin preview access under the same completeness rule.
- Incomplete drafts are intentionally absent from direct client reads and remain available only through the membership-checked organizer API.
- `replace_race_supporter_points(uuid, jsonb)` is executable only by `service_role`; the route performs the human authorization check before calling it.

### Organizer Portal Tables

Declared in `20260528120000_add_organizer_portal.sql`.

`race_event_claims`:

- Authenticated users can insert pending claims for their own `user_id`.
- Users can select their own claims.
- Admins can select and update claims through trusted `app_metadata`.

`race_event_edition_requests`:

- Retained legacy rows remain selectable under the historical policies.
- Authenticated insert/update grants and the organizer insert policy are removed by the publication-request migration.

`race_event_editions`:

- RLS is enabled, but direct `anon` and `authenticated` privileges are revoked.
- Only `service_role` can select or mutate rows; organizer API routes first enforce active event membership.
- The current-edition trigger mirrors dates into legacy event fields, but does not grant client access.
- `delete_race_event_edition` is `SECURITY INVOKER`, revoked from `PUBLIC`, and executable only by `service_role`; the edition route checks active event membership before invoking it.
- Because this project's default ACL grants function execution directly to API roles, the repair migration also revokes `anon` and `authenticated` explicitly from the deletion RPC and both trigger functions.

`race_event_edition_sponsors`:

- RLS is enabled with no client policy, and table privileges are revoked from `PUBLIC`, `anon`, and `authenticated`.
- Only `service_role` can select or mutate sponsor rows. Organizer routes first require active membership on the edition's parent event; the public mobile route applies the RaceBook live gate or organizer-preview exception.
- `reorder_racebook_sponsors` is invoker-security and service-role-only; it locks the edition and requires the complete validated ordering before changing positions.
- `increment_racebook_sponsor_impression` is invoker-security and service-role-only. It increments only an active sponsor whose requested race is published in the same edition and whose `loading`, `hero`, or exact contextual placement is configured.

`race_event_edition_branding` follows the same service-only table pattern but exposes no direct client policy at all. Its invoker-security publish function is executable only by `service_role`; the organizer route checks membership plus `branding.manage`, and the runner route maps only published columns after the existing RaceBook access gate.
- `increment_racebook_sponsor_click(uuid, uuid)` is `SECURITY INVOKER`, executable only by `service_role`, and increments only when the sponsor is active, has a target, and shares the requested race's edition.
- Only one aggregate `click_count` is stored. The route hashes the network identifier only for transient rate-limit selection and stores no identity or individual click row.

`race_event_publication_requests`:

- Active event members can insert pending requests for themselves; `race_id` is null for the current event-level flow, or must belong to the same managed event for any legacy per-format row. Organizers can read their own requests.
- Trusted admins read the queue through the service API.
- Atomic approval of a null-`race_id` request publishes every complete format of the event's current edition together; a legacy non-null `race_id` still targets just that format. The admin event-level Racebook switch also targets the current edition. Both invoker-security RPCs are executable only by `service_role`; organizers receive no direct table/RPC grant and mutate approved visibility only through a membership-checked service route.

`race_event_organizers`:

- Users can select their own memberships.
- Admins can select, insert, update, and delete memberships through trusted `app_metadata`.
- Active organizer access checks require `revoked_at is null`.
- `dashboard_onboarding_completed_at` inherits this row boundary. Browser writes use the service route, which verifies bearer identity and the active user/event membership before an idempotent update.

`race_aid_station_products`:

- Public/live station product links are selectable only for Pro editions; organizers/admins keep preview reads.
- Race owners, active event organizers, and admins can select links for races they can manage.
- Direct authenticated insert/update/delete is revoked. Pro-checked service routes perform organizer mutations with service role.
- Collection replacement and organizer product creation/attachment use invoker-security RPCs executable only by `service_role`; the route still checks membership and the Signature capability first.

Manual checks live in `supabase/tests/organizer_rls_checks.sql`.

`organizer_import_sessions`:

- RLS is enabled with no client policy.
- `PUBLIC`, `anon`, and `authenticated` have no table privileges; only `service_role` can select or mutate rows.
- `confirm_organizer_import_formats` and `apply_organizer_import_field_patches` are `SECURITY INVOKER`, reject non-allowlisted JSON, and grant execute only to `service_role`.
- The field RPC validates every target against the session event, edition, confirmed format map, state, and expiry before applying one atomic transaction.
- `configure_organizer_import_cleanup_cron` is the narrow SECURITY DEFINER exception required to read Vault and manage pg_cron. It grants execute only to `service_role`. The cleanup job is now scheduled through `configure_daily_web_cron`.

`apply_organizer_import_field_patches` keeps a draft completed by an import at `is_live = false` (migration `20261202170000`).

`organizer_import_usage` ([doc](tables/organizer-import-usage.md)):

- RLS is enabled with no policy; `PUBLIC`, `anon` and `authenticated` have no privileges, only `service_role` can select or mutate.
- `organizer_import_quota_status` and `claim_organizer_import_usage` are `SECURITY INVOKER`, `search_path = ''`, execute granted to `service_role` only.

Manual permission, constraint, draft-transition, and RPC checks live in `supabase/tests/organizer_import_sessions_checks.sql`.

### Organizer Commercial Rights

`organizer_edition_entitlements` and `organizer_edition_payments` are RLS-enabled service-only tables with explicit client revokes. The bank-transfer and invoice-issuance RPCs are `SECURITY INVOKER`, executable only by `service_role`, and are reached only after trusted admin authorization. Issuance serializes number allocation and an internal trigger prevents later deletion or mutation of numbered invoice facts. The `organizer-invoices` bucket is private and has no client Storage policy; organizers receive only short signed URLs after active event-membership verification. A fixed-search-path private function returns only whether an edition is Pro so public relay/product child policies can enforce the commercial gate without exposing payment or grant rows.

`organizer_edition_capability_grants` is a separate RLS-enabled service-only projection with no client policies or privileges. Its `SECURITY INVOKER` grant/revoke RPC accepts only the fourteen stable feature keys, is executable only by `service_role`, and retains actor/timestamp audit fields. Organizer and admin APIs must authorize the caller before reading the projection or invoking the RPC.

`organizer_invoices` and `organizer_feature_catalog` are likewise service-only. Invoice issuance/correction and settlement RPCs are invoker functions granted only to `service_role`; an immutability trigger protects numbered legal facts and deletion, while an insert trigger rejects monetary fields on gifted-feature lines and keeps totals pack-only. Application routes return bounded DTOs or private signed Storage URLs only after trusted admin or active event-membership authorization.

`organizer_social_proofs` is RLS-enabled and service-only, with explicit CRUD grants only for `service_role`. The protected admin route authorizes trusted `app_metadata` before capturing analytics or writing a row. The public organizer landing does not gain an anonymous table policy: its server component performs an explicit-column service read restricted to `status = published`, then maps a sanitized presentation DTO.

### Event Favorites and Organizer Updates

Declared in `20260629123858_add_race_event_favorites_and_updates.sql`.

`user_favorite_race_events`:

- Authenticated users can select only their own favorites.
- Authenticated users can insert favorites only for their own `user_id`.
- Authenticated users can delete only their own favorites.
- The table grants no cross-user read access; organizer UIs should use service routes when they need aggregate counts.

`race_event_updates`:

- `anon` and `authenticated` can select rows only when the parent `race_events` row is live.
- Direct authenticated inserts are revoked. The organizer server route requires the selected edition's `followers.notify` capability before writing and delivering push notifications.
- No direct client update/delete path is documented; organizer writes are append-only through the server route.

`race_event_update_reads`:

- Authenticated users can select only their own receipts.
- Authenticated users can insert only their own receipts and only for updates whose parent event is live.
- The composite `(update_id, user_id)` primary key keeps repeated read marking idempotent; no client update/delete path is granted.

### Race Results

`race_results`:

- `anon` has no table privileges.
- Authenticated runners can select, insert, update and delete only rows owned by their `auth.uid()`; no organizer or admin client path reads them.
- An inserted or updated row must name a `race_id`: a client cannot create a result without a catalog race.
- User-profile deletion cascades the row. Race deletion keeps it, detached, with a snapshot.

### Season Races

`user_season_races`:

- `anon` has no table privileges.
- Authenticated runners can select, insert, update and delete only rows owned by their `auth.uid()`; no organizer or admin client path reads them.
- A linked `race_request_id` must name a request of the same runner.
- `link_season_race_request` runs only with the service role.
- User-profile deletion cascades the row. Race deletion keeps it, detached, with a refreshed copy.

### RaceBook Gear Checklist

`racebook_gear_checks`:

- `anon` has no table privileges.
- Authenticated runners can select, insert, and delete only rows owned by their `auth.uid()`.
- No authenticated update path exists: checking inserts an idempotent composite key and unchecking deletes it.
- The composite `(user_id, race_id, item_key)` key isolates each account and exact course format; user-profile or race deletion cascades its obsolete checks.

### `products`

Declared in `20241215030000_create_products_and_affiliate_offers.sql`, `20250902121500_allow_anon_read_products.sql`, and `20260322100000_add_created_by_to_products.sql`.

- Service role can manage products.
- Authenticated users can read live, non-archived products.
- Anon can read live, non-archived products.
- Users can read their own products through `created_by`.
- Users can read an archived product they have as a favorite (`20261231120000_read_archived_favorite_products.sql`); a hidden product that is not archived stays out of this rule.

`products.is_official` is catalog metadata only. It does not change who can read a row. Clients have no write policy on `products`: mutations go through service-role routes, where official products are admin-only and other products are open to their `created_by` owner or an admin.

Organizer-created station products are stored as non-live, non-official `products` rows with `created_by` set. They remain readable to the creator through the existing owner policy and are surfaced to runners through the server-side catalog import path, not the global `/api/products` catalog.

`20260526120000_add_meltonic_products.sql` only upserts live official catalog product rows. It relies on the existing live-product read policies and adds no product RLS policy.

`20260526135521_add_meltonic_product_images.sql` only backfills `image_url` for the official Meltonic catalog rows. It does not change ownership, visibility, grants, or product RLS policies.

### `user_profiles`

Declared in `20250624103000_add_user_profiles.sql`.

- Users can select own profile.
- Users can insert own profile.
- Users can update own profile.
- `role`, trial dates, and sign-in metrics are server-managed; authenticated clients cannot initialize or change them, while normal owner profile fields remain writable.

The auth trigger in `20260408100000_initialize_trial_profile_on_user_created.sql` uses SECURITY DEFINER to create/repair profile rows after auth user creation.
The legacy `user_profiles.onboarding_completed_at` marker and the Plan/RaceBook status columns are owner-only column additions. They inherit the same profile select/insert/update policies; mobile writes them using the active user's session and explicit ownership key/filter.

### `subscriptions`

Declared in `20250701100000_add_subscriptions_table.sql`.

- Service role can upsert/manage subscriptions.
- Users can select their own subscription row.

Web Stripe and RevenueCat server routes write with service role.

### `premium_grants`

Declared in `20260301090000_add_premium_grants.sql`.

- Service role or admins can manage grants.
- Users can read their own active grants.
- Admin management checks only trusted Auth `app_metadata`; `user_profiles.role` and `user_metadata` grant no database authority.

### Push Tables

Declared in `20260504120000_add_push_notifications.sql`.

- `push_devices`: service role manages; users can select/insert/update/delete own devices.
- `push_notification_events`: service role manages; users can select own events.
- `push_notification_events.notification_kind` is also used for manual organizer sends with `organizer-race-update`; dedupe remains device-scoped through `push_device_id,dedupe_key`.

### Other Tables

- `race_slug_redirects`: `anon` and `authenticated` keep the historical live/public parent gate. The server-rendered web resolver uses service role and revalidates the current target against `web_catalog_is_live`, `is_public`, and optional parent-event liveness. All mutations and the invoker-security rename RPC are service-role-only.
- `affiliate_offers`: service role manages; authenticated users read active offers attached to live products.
- `partner_link_settings`: RLS is enabled without client policies; `PUBLIC`, `anon`, and `authenticated` have no privileges, while `service_role` manages the two rows only after the web route authenticates a trusted admin.
- `app_feedback`: authenticated users can insert after later migration.
- `app_changelog`: authenticated users can view.
- `race_requests`: authenticated users can insert and read own requests, but cannot review them directly. The service-role-only invoker RPC writes the status and mandatory notification atomically.
- `user_notifications`: authenticated owners explicitly select only safe inbox columns and update only `read_at`; insert/delete, delivery metadata and the admin actor remain service-only.
- `nutrition_plans`: users can insert and view own rows.
- Legacy coach/coachee tables and RLS policies were removed by `20260618145940_remove_coach_features.sql`.

## SECURITY DEFINER Use

Use SECURITY DEFINER when a function must do work the caller cannot safely do directly:

- reading or reacting to `auth.users`;
- atomically updating rate limit rows;
- validating cron secrets without exposing Vault values;
- computing analytics across auth/profile data.

Every SECURITY DEFINER function should set `search_path` explicitly when it touches user-controlled schemas.

Privileged growth, trial-reminder, cron, sign-in metric, and rate-limit maintenance functions revoke execution from `PUBLIC`, `anon`, and `authenticated`; only `service_role` may invoke them. New public-schema functions no longer inherit client execution through the `postgres` default privileges and must be granted deliberately.

The admin KPI function `get_admin_growth_metrics` requires cross-user/Auth reads and therefore uses `SECURITY DEFINER` with `search_path = ''`. It has explicit execution revocations for `PUBLIC`, `anon`, and `authenticated`, and only `service_role` may call it. The Next.js route still performs the trusted `app_metadata` admin check before using the service key.

## Correct and Incorrect Examples

Correct owner policy:

```sql
create policy "Users can update own profile"
on public.user_profiles
for update
using (auth.uid() = user_id)
with check (auth.uid() = user_id);
```

Correct admin check for new policies:

```sql
using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
```

Incorrect new policy:

```sql
using ((auth.jwt() -> 'user_metadata' ->> 'role') = 'admin')
```

## Gotchas

- `auth.users` is not a normal client-readable app table. Do not query it from client routes.
- `user_profiles.role` is not an authorization source. Its write guard is defense in depth; administrator authority comes only from trusted Auth app metadata.
- Grants to `anon` do not bypass RLS; they allow anonymous Supabase users to reach the policy checks.
- Service role bypasses RLS. Only server code and Supabase functions may use it.
- The coach/coachee feature is retired; do not add broad coach-role access or restore historical coach policies without a new design.
- For product catalog UX, do not derive "official/shared" from `created_by is null`. Ownership and catalog curation are separate concerns.
- Data-only official product imports do not require new policies when they only set catalog metadata and live visibility on the existing `products` table.
- Data-only product image backfills do not require new policies when they only update public `image_url` values on existing live catalog rows.
- The sponsor SQL fixture must exercise impression visibility against an already-live event and an already-published, preview-visible RaceBook. Directly forcing an arbitrary race live is not a valid RLS fixture because catalog-completeness and edition-visibility triggers may keep it private.
- Data-only final-roadbook corrections on existing `race_events`, `race_event_editions`, and `races` rows reuse their current policies and grants; the Les Amaz’Eaunes 2026 synchronization adds no client access or policy branch.
- A public rendering requirement does not imply a public table grant. Organizer social-proof drafts, consent times and audit actors remain behind the server; only the allowlisted published DTO reaches `/organisateurs`.
- Admin organizer policies must be paired with SQL grants for the relevant action; RLS policies alone do not grant table privileges.
- Organizer portal membership checks are event-based. Do not replace them with `races.created_by`.
- Event-favorite ownership and organizer-update audience selection are separate concerns. Do not grant organizers direct read access to follower rows just because they can send updates.
- Push delivery logs and read receipts have different security boundaries. Keep runner-visible state in owner-scoped `race_event_update_reads`, not in service-managed `push_notification_events`.
- Admin messages follow the same separation: `user_notifications` is the owner-readable inbox/read state, while `push_notification_events` remains a per-device delivery and deduplication log. Column-level grants mean client queries must not use `select('*')`.
- Adding service-flag columns to `race_aid_stations` does not grant new row access; keep organizer mutations behind the existing service-route membership check.
- Adding organizer dashboard JSONB columns to existing source tables does not grant new row access. Keep event/race/station mutations behind the existing organizer service routes and active membership checks.
- Public share links still need owner RLS even though the public page uses service role; route code must verify parent plan ownership before creating a link.
- Public share link re-shares update existing rows through the same service route, so update paths need the same parent-plan ownership verification as inserts.
- Public crew-state mutations are intentionally secret-link mutations, not authenticated owner mutations. Keep their writable columns narrow and do not grant direct `anon` access to `plan_share_links`.
- Adding onboarding markers/statuses does not broaden profile visibility or mutation rights; do not add separate policies while the row remains owner-scoped.
- The Organizer dashboard marker is membership-scoped rather than profile-scoped. Keep its mutation filtered by both authenticated user and active event membership; never let a synthetic admin selector row become persisted onboarding state.
- Adding Racebook publication columns does not grant organizer table access. Keep approval RPCs service-role-only and organizer visibility changes behind active event-membership or trusted app-metadata admin checks.
- Edition visibility/deletion adds no client grant. Keep both operations on the membership-checked server route and keep the deletion RPC invoker-security/service-role-only.
- Import sessions deliberately have no authenticated policy. Keep both JSON RPCs invoker-security and service-role-only; route-level admin validation does not justify direct browser grants.
- The cleanup cron must call the protected web route so Storage objects are removed before session rows. Never grant a database cleanup function direct delete access to `storage.objects`.
- Public slug resolution needs both a table `SELECT` grant and the parent-gated RLS policy. Never grant client mutation or RPC execution, and never rely on a redirect row alone to expose a hidden course.
- `sync_race_web_catalog_visibility` is an invoker trigger with fixed empty search path and no client execution. It promotes public live rows, preserves the web flag during mobile hiding, and forces it false with `is_public = false`; it adds no client RLS branch.
- RaceBook sponsor presentation and redirects must remain server-mediated. Do not grant public table reads merely because logos and names eventually appear on a live RaceBook.
- RaceBook snapshots are not a reason to grant direct publication-table reads. The JSON may include service-only asset paths and must be mapped to an explicit public DTO by the server.
- Parent-locked Organizer RPCs preserve atomicity, not authorization. Keep every route-level membership and capability check before invoking them and never grant their execution to browser roles.
- Generated organizer invoice issuance stays behind `service_role`: neither `issue_admin_organizer_invoice` nor the atomic `record_admin_organizer_bank_transfer_invoice` wrapper is executable by `anon` or `authenticated`.
- Complimentary organizer capabilities stay behind `service_role`; do not add a client policy simply to render an access badge or analytics tab.

## Related Docs

`races.racebook_preview_is_visible` is also the mobile course-catalog inclusion flag for non-live formats. `private.race_is_in_visible_catalog` exposes only a parent-visibility boolean, uses an empty search path, revokes `PUBLIC`, and grants execution only to `anon` and `authenticated`; it avoids granting direct client reads on `race_event_editions`. Bulk runner publication still uses only the `SECURITY INVOKER`, service-role-only `publish_organizer_edition_racebooks` function behind the authorized web route.

- [RLS Checklist](../04-auth-and-security/rls-checklist.md)
- [Add RLS Policy](../06-workflows/add-rls-policy.md)
- [Schema Overview](schema-overview.md)
- [Premium Grants](tables/premium-grants.md)
- [Plan Share Links](tables/plan-share-links.md)
- [Race Slug Redirects](tables/race-slug-redirects.md)
- [Organizer Race Management](../03-business-rules/organizer-race-management.md)

`race_event_edition_partner_slots`: RLS enabled, no client policy or privilege; `service_role` only. `increment_racebook_partner_slot_metric` is invoker-security, empty search path, service-role execute only. See [race_event_edition_partner_slots](tables/race-event-edition-partner-slots.md).

## Followed plan publication context

`plan_share_follows` keeps authenticated SELECT-only grants and service-route writes. The auto-archive dismissal timestamp does not widen either policy. Follow detail/list routes recheck identified membership and active link state before a service-role RaceBook read; they require current public visibility and an immutable publication. Owner share status returns only an aggregate non-removed follower count. Client-supplied `snapshot.raceId` is overwritten from the owned plan row.

## Reel voice pool

`video_voices` (2026-11-20): RLS enabled, no client policy, every privilege revoked from `public`, `anon` and `authenticated`, `service_role` only, like `video_render_jobs`. The admin routes under `/api/admin/video-generator/voices` authorize through `authorizeVideoAdmin` (admin role from `app_metadata`) before using the service role. See [video_voices](tables/video-voices.md).

## Automatic reels

`reel_automation_settings` and `reel_automation_items` (2026-11-20): RLS enabled, no client policy, every privilege revoked from `public`, `anon` and `authenticated`, `service_role` only, like `video_render_jobs`. The admin routes under `/api/admin/reel-automation` authorize through `authorizeVideoAdmin` (admin role from `app_metadata`) before using the service role; the cron route `/api/cron/reel-automation` requires `CRON_SECRET`. `configure_reel_automation_cron()` is `SECURITY DEFINER`, revoked from client roles and executable by `service_role`. See [Automatic Reel Pipeline](../05-integrations/reel-automation.md).

## Instagram social publishing

`social_posts` (2026-11-19): RLS enabled, no client policy, every privilege revoked from `public`, `anon` and `authenticated`, `service_role` only, like `video_render_jobs`. Admin routes authorize through `authorizeVideoAdmin` (trusted `app_metadata`) before the service role; the cron route requires `CRON_SECRET`. No Instagram credential is stored in the database (System User token in server env vars). `configure_social_publishing_cron()` is `SECURITY DEFINER` (it schedules pg_cron jobs), revoked from client roles and executable by `service_role`. See [social_posts](tables/social-posts.md).

## Guest purge (2026-12-29)

`purge_inactive_empty_guests(integer)` deletes accounts, so `execute` is revoked from `public`, `anon`, `authenticated` and `service_role`: only the scheduled job, run by the database owner, may call it. No policy changes.

## Social video uploads (2027-01-02)

<!-- NEEDS REVIEW: 2027-01-02 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

`social_video_uploads` follows `social_posts`: RLS enabled, no client policy, every privilege revoked from `public`, `anon` and `authenticated`, `service_role` only. Its `upload_url` is a one-hour signed write URL, so it must never reach a client role. `social_comments` follows the same rule and holds third-party names and texts, deleted after 90 days. Both are checked by `supabase/tests/social_posts_checks.sql`.
