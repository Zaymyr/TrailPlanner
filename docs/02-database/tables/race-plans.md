---
title: race_plans Table
scope: database
last_verified: 2026-11-30
# Structured station phase (2026-11-15): optional amenities, supporter access and maximum-stop metadata remain in organizer JSON; runner surfaces prefer them while preserving legacy notes, and planner pauses only warn when they exceed the organizer limit.
ai_priority: high
related_files:
  - supabase/migrations/20241215010000_create_race_plans.sql
  - supabase/migrations/20251220120000_add_race_catalog.sql
  - supabase/migrations/20260324000000_refactor_race_catalog_to_races.sql
  - supabase/migrations/20260408110000_set_race_plans_race_fk_on_delete_set_null.sql
  - supabase/migrations/20260609091933_add_plan_share_links.sql
  - supabase/migrations/20260618145940_remove_coach_features.sql
  - supabase/migrations/20261029090122_link_racebook_plans.sql
  - supabase/migrations/20261029110000_add_plan_source_revisions.sql
  - supabase/tests/race_plan_race_uniqueness_checks.sql
  - supabase/tests/plan_source_revision_checks.sql
  - apps/web/app/api/plans/route.ts
  - apps/web/app/api/plans/from-catalog/route.ts
  - apps/web/app/api/plans/from-catalog/route.test.ts
  - apps/web/lib/organizer-aid-station-products.ts
  - apps/web/app/api/onboarding/save-plan/route.ts
related_tables:
  - race_plans
  - plan_share_links
  - races
  - race_aid_station_products
---

# `race_plans`

## Runner monetisation boundary

When `runner_monetization_config` is enabled, inserts require an identified owner with the required plan-generation profile defaults. A free preview can retain only summary-safe planner data; the database strips paid-only section pacing, ravito/product and detailed supply fields. Updates require a verified annual entitlement or a durable unlock for the plan's server-derived format/edition key. Historical subscription preparation can preserve details for later read-only access; it does not restore edit rights.

## Purpose

`race_plans` stores saved planner state for a user. It is the durable home for `planner_values`, elevation profiles, and imported catalog GPX metadata.

## Key Concepts

- `planner_values`: flexible JSONB state used to hydrate the planner.
- `aidStations`: planner JSON array that stores per-station service flags such as water, solid food, and crew assistance.
- `organizerAidStationProducts`: optional planner JSON fallback field for organizer ravito suggestions imported from catalog source stations. Plans linked to `race_id` receive current source suggestions on `/api/plans` GET.
- `elevation_profile`: separate JSONB array of distance/elevation points.
- `race_id`: optional link to the source `races` row.
- `plan_gpx_path`: private storage key in the `plan-gpx` bucket.

## Columns

| Column | Type | Constraints/default | Purpose |
| --- | --- | --- | --- |
| `id` | `uuid` | primary key, default `gen_random_uuid()` | Stable plan id. |
| `created_at` | `timestamptz` | not null, default UTC `now()` | Creation time. |
| `updated_at` | `timestamptz` | not null, default UTC `now()`, trigger-maintained | Last update time. |
| `user_id` | `uuid` | not null, default `auth.uid()` | Plan owner id. |
| `name` | `text` | not null | User-visible plan name. |
| `planner_values` | `jsonb` | not null | Main planner state. |
| `elevation_profile` | `jsonb` | not null, default `[]` | Elevation data stored separately from planner JSON. |
| `race_id` | `uuid` | nullable, references `races(id)` on delete set null | Source race link after catalog import. |
| `catalog_race_updated_at_at_import` | `timestamptz` | nullable | Snapshot of source race update time when imported. |
| `source_revision_at_last_review` | `timestamptz` | nullable | Official source revision explicitly acknowledged by the runner. |
| `plan_gpx_path` | `text` | nullable | Private copied GPX object path in `plan-gpx`. |
| `plan_course_stats` | `jsonb` | not null, default `{}` | Parsed GPX stats for imported plans. |

## Foreign Keys

- `race_id -> public.races(id) on delete set null`

`user_id` defaults to `auth.uid()` and is treated as an auth user id in code and policies.

Inbound references:

- `plan_aid_stations.plan_id -> public.race_plans(id) on delete cascade`
- `push_notification_events.plan_id -> public.race_plans(id) on delete cascade`
- `plan_share_links.plan_id -> public.race_plans(id) on delete cascade`

## Indexes

- `race_plans_user_id_idx` on `user_id`
- partial unique `race_plans_user_race_unique_idx` on `(user_id, race_id)` when `race_id is not null`

## RLS Policies

See [../rls-policies.md](../rls-policies.md) for full policy text.

Summary:

- Users can select, insert, update, and delete own plans.
- Anon role privileges are granted so anonymous Supabase users with `auth.uid()` can access their own plans through RLS.

## Business Invariants

- `planner_values` is the main persisted planner state after signup.
- Onboarding saves should be idempotent; do not save twice on email confirmation or duplicated auth events.
- `race_id` can be null. Deleting a race must detach plans, not delete them.
- A user, including an anonymous Supabase user, can have at most one linked plan per non-null `race_id`. Manual detached plans remain unrestricted.
- `catalog_race_updated_at_at_import` is a source snapshot, not a live sync guarantee.
- `source_revision_at_last_review` is an acknowledgement, not a synchronization cursor: a newer official revision warns the owner to review the plan but never rewrites pacing, pauses, quantities, products, or equipment checks. The authenticated owner records it through `acknowledge_race_plan_source_revision`, which copies the linked race's current revision atomically under RLS.
- New linked plans start reviewed against the current source revision. Historical linked plans use their recorded import revision when available, otherwise the migration's current revision; this avoids inventing a historical merge.
- The revision backfill and trigger installation run in one explicit transaction while the relevant source tables are locked, so an organizer write cannot slip between the baseline and trigger activation.
- `plan_gpx_path` belongs to the copied plan GPX, not the source race GPX.
- Organizer ravito products are suggestion metadata in `planner_values`, not automatic supplies. The stored JSON is a fallback snapshot when the plan has `race_id`; `/api/plans` overlays current source station-product links into read responses.
- Catalog imports copy `race_aid_stations` service flags into `planner_values.aidStations`; existing plans do not resync after source edits. `POST /api/plans/from-catalog` returns `created: true` only for a newly inserted row; the existing `(user_id, race_id)` plan comes back without it.
- Organizer source edits after import do not rewrite existing saved plans. Station-product link changes are reflected only as a read-time response overlay.
- Public crew recap links are snapshots stored in `plan_share_links`; they are not live views over editable planner JSON.

## Common Queries

Fetch a user's plans:

```sql
select id, name, created_at, updated_at, planner_values, elevation_profile, race_id
from public.race_plans
where user_id = auth.uid()
order by updated_at desc;
```

Detach plans from a race before deleting the race:

```sql
update public.race_plans
set race_id = null
where race_id = '<race-id>';
```

## Gotchas

- A source edition downgrade suppresses current official ravito-product overlays but must not delete the saved plan or rewrite its stored fallback snapshot.
- A plan review must save its current draft before acknowledging the source revision. Merely opening or autosaving a plan must not clear the official-change warning.

- `catalog_race_id` is the old column name. Current migrations rename it to `race_id`.
- `planner_values` can contain older shape variants. Hydration code must tolerate missing fields.
- `organizerAidStationProducts` may reference products that are not live global catalog rows. Keep it separate from product auto-fill defaults unless the runner explicitly selected/favorited the product, and treat the stored value as fallback when a live source refresh is available.
- Missing `waterRefill`, `solidRefill`, or `assistanceAllowed` in older `planner_values.aidStations` should hydrate as enabled.
- `apps/web/app/api/plans/route.ts` can update an existing plan by name when creating a plan.
- Deleting a plan cascades public recap links, so old crew URLs become unavailable.

## Related Docs

- [Plan Storage](../../03-business-rules/plan-storage.md)
- [plan_share_links](plan-share-links.md)
- [GPX Import](../../03-business-rules/gpx-import.md)
- [Organizer Race Management](../../03-business-rules/organizer-race-management.md)
- [Relationships](../relationships.md)
- [RLS Policies](../rls-policies.md)

Visitor planner catalog course (2026-12-21): the guest planner loads `GET /api/race-catalog/[id]/course` (distance, D+, elevation profile and waypoint aid stations parsed server-side, no coordinates) instead of the raw GPX; the raw `GET /api/race-catalog/[id]/gpx` answers 404 unless `organizer_details.gpxDisplay.allowDownload` is `true`. `POST /api/plans/from-catalog` is unchanged (it now imports `mapWaypointsToAidStations` from `lib/race-gpx-course.ts`).

Plans of races without a GPX (2026-12-27): a catalogue plan can now have `elevation_profile = []`, `plan_gpx_path` null and `plan_course_stats` reduced to `distanceKm` and `elevationGainM`. No schema or RLS change. See [Plan Storage](../../03-business-rules/plan-storage.md#catalog-plans-without-a-gpx-2026-12-27).

## Aid stations of a plan (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

Since 2026-12-29 `/api/plans/from-catalog` writes the aid stations of a new plan only in `race_plans.planner_values.aidStations`. The copy it also wrote to `plan_aid_stations` was never read back; the table is retired ([plan_aid_stations](plan-aid-stations.md)).

## Deleting a plan and its GPX (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

Deleting a row, or replacing `plan_gpx_path`, leaves the old file in Storage until the daily cleanup removes it, 7 days or more after the file was created. Any new column that stores a `plan-gpx` path must be added to `list_orphan_plan_gpx`, or its files would be deleted. Rules: [GPX import](../../03-business-rules/gpx-import.md#gpx-of-deleted-plans-2026-12-29).
