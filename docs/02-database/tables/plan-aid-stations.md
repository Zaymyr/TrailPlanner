---
title: plan_aid_stations Table
scope: database
last_verified: 2026-11-30
# Structured station phase (2026-11-15): optional amenities, supporter access and maximum-stop metadata remain in organizer JSON; runner surfaces prefer them while preserving legacy notes, and planner pauses only warn when they exceed the organizer limit.
ai_priority: high
related_files:
  - supabase/migrations/20251220120000_add_race_catalog.sql
  - apps/web/app/api/plans/route.ts
  - apps/web/app/api/plans/from-catalog/route.ts
  - apps/web/app/api/plans/from-catalog/route.test.ts
  - apps/web/lib/organizer-aid-station-products.ts
  - apps/web/components/GpxAidStationImporter.tsx
related_tables:
  - plan_aid_stations
  - race_plans
  - race_aid_stations
  - race_aid_station_products
---

# `plan_aid_stations`

## Runner monetisation boundary

Aid-station needs can appear in a free preview as aggregate requirements. Editable nutrition selections, quantities, pauses and station-by-station construction are paid-plan detail and must remain aligned with the parent `race_plans` access decision; client presentation is not authorization.

## Purpose

`plan_aid_stations` stores the aid station snapshot attached to a saved plan. These rows let a plan preserve or edit aid station data independently from the source race catalog.

## Key Concepts

- Plan snapshot: aid station data copied or derived for one plan.
- Source station: the race catalog aid station, when a link exists.
- Water availability: whether the station can refill water.
- Planner service flags: solid food and crew assistance live in `race_plans.planner_values.aidStations`, not in this table.
- Order index: deterministic display order.

## Columns

| Column | Type | Constraints/default | Purpose |
| --- | --- | --- | --- |
| `id` | `uuid` | primary key, default `gen_random_uuid()` | Stable station id. |
| `plan_id` | `uuid` | not null, references `race_plans(id)` on delete cascade | Parent saved plan. |
| `name` | `text` | not null | Station display name. |
| `km` | `numeric` | not null | Station distance in kilometers. |
| `water_available` | `boolean` | not null, default `true` | Whether water refill is available. |
| `notes` | `text` | nullable | Free-form station notes. |
| `order_index` | `int` | not null, default `0` | Sort order within the plan. |

<!-- CONFLICT: apps/web/components/GpxAidStationImporter.tsx references plan_aid_stations.race_aid_station_id, but no visible migration in this repo adds that column. Verify live schema before relying on it. -->

## Foreign Keys

- `plan_id -> public.race_plans(id) on delete cascade`

## Indexes

- `plan_aid_stations_plan_order_idx` on `(plan_id, order_index)`

## RLS Policies

See [../rls-policies.md](../rls-policies.md).

Summary:

- Users can select stations whose parent plan belongs to them.
- Users can insert/update/delete stations only for their own parent plans.

## Business Invariants

- `plan_id` must point to a saved plan owned by the acting user under RLS.
- `race_aid_station_id` should be treated as uncertain until the schema conflict is resolved.
- Plan stations can diverge from `race_aid_stations`; they are plan-specific.
- Catalog imports write plan stations after creating the parent plan and roll back best-effort on failure. Stations are written only when the plan is inserted (`created: true`); an existing plan returned by the route keeps its rows.
- Catalog imports copy only `water_available` into this table; `solidRefill` and `assistanceAllowed` are planner JSON fields.
- Organizer station-product suggestions are not stored in `plan_aid_stations`; imported plans keep a fallback snapshot in `race_plans.planner_values.organizerAidStationProducts`, and `/api/plans` can overlay current source suggestions for plans with `race_id`.

## Common Queries

Fetch plan aid stations in display order:

```sql
select id, name, km, water_available, notes, order_index
from public.plan_aid_stations
where plan_id = '<plan-id>'
order by order_index asc, km asc;
```

Delete stations when replacing a plan station snapshot:

```sql
delete from public.plan_aid_stations
where plan_id = '<plan-id>';
```

## Gotchas

- Pro organizer products remain a response/snapshot overlay and never become columns or automatic rows in `plan_aid_stations`.

- Do not assume these rows stay in sync with `race_aid_stations`.
- If adding `race_aid_station_id`, update RLS, importer docs, and migration docs together.
- Do not add product availability or stock columns here for organizer ravito products. Use `race_aid_station_products` on the source race plus planner JSON fallback suggestions and the `/api/plans` read-time overlay.
- Do not add `solid_available` or `assistance_allowed` here unless plan snapshots need SQL-level querying for those flags; current planner persistence keeps them in `planner_values`.
- The UI uses `distanceKm`; the database column is `km`.

## Related Docs

- [race_plans](race-plans.md)
- [race_aid_stations](race-aid-stations.md)
- [GPX Import](../../03-business-rules/gpx-import.md)
- [Organizer Race Management](../../03-business-rules/organizer-race-management.md)
- [Relationships](../relationships.md)

Visitor planner catalog course (2026-12-21): the guest planner loads `GET /api/race-catalog/[id]/course` (distance, D+, elevation profile and waypoint aid stations parsed server-side, no coordinates) instead of the raw GPX; the raw `GET /api/race-catalog/[id]/gpx` answers 404 unless `organizer_details.gpxDisplay.allowDownload` is `true`. `POST /api/plans/from-catalog` is unchanged (it now imports `mapWaypointsToAidStations` from `lib/race-gpx-course.ts`).

Plans of races without a GPX (2026-12-27): the stations of `race_aid_stations` are copied the same way when the race has no GPX. No schema or RLS change. See [Plan Storage](../../03-business-rules/plan-storage.md#catalog-plans-without-a-gpx-2026-12-27).
