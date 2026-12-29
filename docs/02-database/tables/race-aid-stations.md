---
# Targeted public cache (2026-12-28): public pages reuse more cached reads and organizer saves purge the public lists only when they changed; saving ravitos purges the race, edition and event, and the lists only if they changed; the write itself is unchanged.
title: race_aid_stations Table
scope: database
last_verified: 2026-12-17
# Complete catalogue reads (2026-12-24): PostgREST cuts any response at 1,000 rows, so catalogue lists are read page by page on `id` (`lib/supabase-paged-read.ts`) and sorted in code; `getPublicRaces` throws `PublicRacesUnavailableError` instead of returning a partial or empty list. No schema, RLS or visibility rule changes.
# Crew follow UX (2026-11-17): passed checkpoints collapse, confirmed passages can be corrected or undone, the crew handover is a device-local checklist, aid-station directions match supporter points by place name within 2 km, and phones without the app get an app-first gate on the public page; no column, RLS or crew_state shape change.
# Livret supporter note (2026-11-16): the public name of the supporter_guide surface is now "Livret supporter" (formerly "Livret accompagnateur"); aid-station access wording ("Accompagnateurs autorisés") is unchanged; no data, contract or offer change.
# Structured runner-info phase (2026-11-15): additive start-area, briefing and key-rule objects coexist with historical strings for old mobile compatibility; equipment control checkpoints and short notes are optional runner guidance.
# Structured bib phase (2026-11-15): required and third-party document kinds are optional JSON lists rendered as runner-facing guidance; historical free text remains visible as conversion source and no persisted runner checklist is introduced.
# Structured access phase (2026-11-15): optional parking and shuttle collections use geocoded locations, bounded notes and edition-day schedules; event inheritance and historical text fallbacks remain intact, while public pages expose summaries only.
# Structured station phase (2026-11-15): optional amenities, supporter access and maximum-stop metadata remain in organizer JSON; runner surfaces prefer them while preserving legacy notes, and planner pauses only warn when they exceed the organizer limit.
# Structured cutoff phase (2026-11-15): optional day offsets make overnight and multi-day aid-station/final cutoffs deterministic; missing offsets preserve the historical clock heuristic, and relay clock columns remain text normalized client-side.
ai_priority: high
related_files:
  - supabase/migrations/20261105082511_enrich_saintelyon_2026_formats.sql
  - supabase/migrations/20251220120000_add_race_catalog.sql
  - supabase/migrations/20260324000000_refactor_race_catalog_to_races.sql
  - supabase/migrations/20260528120000_add_organizer_portal.sql
  - supabase/migrations/20260618120000_add_race_aid_station_service_flags.sql
  - supabase/migrations/20260618160000_add_organizer_dashboard_details.sql
  - supabase/migrations/20260824114439_add_organizer_import_sessions_and_drafts.sql
  - supabase/migrations/20260824152859_add_relay_course_points.sql
  - supabase/tests/organizer_import_sessions_checks.sql
  - apps/web/app/api/race-catalog/route.ts
  - apps/web/app/api/organizer/races/[id]/gpx/route.ts
  - apps/web/app/api/organizer/races/[id]/gpx/route.test.ts
  - apps/web/app/api/organizer/races/[id]/aid-stations/route.ts
  - apps/web/app/api/organizer/races/[id]/aid-stations/route.test.ts
  - supabase/migrations/20260910081049_add_atomic_organizer_course_collections.sql
  - supabase/migrations/20260928090816_correct_bibracte_ultra_druides_aid_stations.sql
  - supabase/tests/organizer_atomic_course_collections_checks.sql
  - apps/web/app/api/organizer/races/[id]/aid-station-products/route.ts
  - apps/web/lib/organizer-dashboard-details.ts
  - apps/web/lib/plan-share-race-context.ts
  - apps/mobile/app/(app)/plan/followed/[id].tsx
  - apps/web/components/GpxAidStationImporter.tsx
related_tables:
  - race_aid_stations
  - race_aid_station_products
  - race_relay_points
  - races
  - plan_aid_stations
---

# `race_aid_stations`

Supporter Guide programme data (2026-11-15): race `organizer_details.schedule` accepts optional `estimatedWinnerMen` / `estimatedWinnerWomen` durations (`H:MM`, hours may exceed 23); event `organizer_details.programme` holds up to 60 programme items (`id`, `type` animation/concert/kids_race/briefing/village/other, `title`, `date`, `startTime`, `endTime`, `location`, `description`). Both are additive JSON validated by `apps/web/lib/organizer-dashboard-details.ts`, so organizer saves preserve them; no column or migration. No organizer form edits them yet (TODO: organizer schedule card and programme editor). Aid-station rows are unchanged.

Supporter Guide Follow cards reuse published station rows and additive `organizer_details.supportersAccess`, `maxStopMinutes`, `amenities` and cutoff values when present. The guide never reads draft rows and does not add or reinterpret station storage.

The followed-plan mobile screen evaluates these published checkpoint values through its client-local timeline adapter; no direct station query or storage rule is introduced.

Followed-plan station contexts get their crew directions from the published supporter point sharing the station's place name within 2 km (or the single point within 150 m), adding an optional `planUrl`. Station rows still carry no coordinates of their own.

The shared organizer-details schema adds nullable third-party bib-pickup conditions and accent-insensitive equipment-label matching. Aid-station rows, GPX-derived cumulative metrics, service flags, products, replacement ordering, and RLS remain unchanged; ravito cards continue to keep their key metrics visible while the long edit form may remain collapsible.

## Purpose

`race_aid_stations` stores source aid stations for rows in `races`. These rows feed admin catalog and organizer formats before a plan-specific snapshot is created; runner-owned race creation is retired.

## Key Concepts

- Source aid station: aid station owned by a race.
- Catalog import: copying race stations into a saved plan.
- Service availability: water refill, official solid food, and crew assistance availability.
- GPX waypoint import: route/admin logic can derive stations from GPX waypoints.
- Organizer products: optional station-product links live in `race_aid_station_products`.
- Organizer station details: optional JSONB for station type, cumulative D+/D-, altitude, cutoff time, drop bag, and organizer note. The shared dashboard-detail parser also contains event/race schemas, including geocoded event/access fields and the event-level multi-location bib-pickup schedule, but the station JSON shape remains scoped to station metadata. Format-level start and finish times are not stored as fake aid stations; they stay in `races.organizer_details.schedule` and are only rendered alongside ravitos in the organizer UI.

## Columns

| Column | Type | Constraints/default | Purpose |
| --- | --- | --- | --- |
| `id` | `uuid` | primary key, default `gen_random_uuid()` | Stable race aid station id. |
| `race_id` | `uuid` | not null, references race table on delete cascade | Parent race. |
| `name` | `text` | not null | Station display name. |
| `km` | `numeric` | not null | Station distance in kilometers. |
| `water_available` | `boolean` | not null, default `true` | Whether water refill is available. |
| `solid_available` | `boolean` | not null, default `true` | Whether official solid food is available. |
| `assistance_allowed` | `boolean` | not null, default `true` | Whether personal crew assistance is allowed. |
| `notes` | `text` | nullable | Station notes. |
| `order_index` | `int` | not null, default `0` | Sort order within the race. |
| `organizer_details` | `jsonb` | nullable, added by `20260618160000_add_organizer_dashboard_details.sql` | Organizer-managed progressive station details. |

<!-- CONFLICT: apps/web/components/GpxAidStationImporter.tsx references race_aid_stations.needs_review and race_aid_stations.last_gpx_import_at, but visible migrations in this repo do not create those columns. -->

## Foreign Keys

- `race_id -> public.races(id)` after the `race_catalog` to `races` rename.
- Referenced by `race_aid_station_products.race_aid_station_id` with cascade delete.
- Optionally referenced by `race_relay_points.race_aid_station_id` with `on delete set null`.

## Indexes

- `race_aid_stations_race_order_idx` on `(race_id, order_index)`

## RLS Policies

See [../rls-policies.md](../rls-policies.md).

Summary:

- Public/live race aid stations are readable through parent race visibility.
- Legacy private race aid stations remain readable/manageable by their owner, but current runner flows cannot create new parent races.
- Admins can manage catalog aid stations.
- Approved event organizers can manage source aid stations through service routes after an active event-membership check.
- `organizer_details` inherits the same row policies as the station row; no separate JSONB grants or policies were added.

## Business Invariants

- The 2026 SaintéLyon snapshot contains 34 structured course stations across the nine adult formats. The 160 km return-leg positions are derived from the organizer's published kilometer-82 turnaround and named return stations; SaintéTic and SaintéGones receive no synthetic course or finish station.
- Race aid stations are source data, not per-plan state.
- Parent race creation must first satisfy the required standalone series identity (`edition_group_id = races.id`, `series_name = races.name`) before inserting derived or manual stations.
- Admin catalog image decoding completes before any GPX upload, parent-row insert, or station insert, so an invalid raster cannot leave partial race/station data.
- User-imported station parents are private, non-live, non-published, and detached from organizer event/edition scope at their initial insert; owner station writes cannot be used to publish the parent.
- Authenticated race reads include the caller's private parent race alongside public/live catalog races, so its source aid stations remain reachable in planning flows without relaxing public visibility.
- When a plan is created from catalog, water availability is copied into `plan_aid_stations`, while water, solid, and assistance flags are copied into `race_plans.planner_values.aidStations`.
- If a race has no aid stations, import code may derive stations from GPX waypoints.
- Derived or imported source aid stations do not by themselves make a race eligible for the mobile Racebook entry point.
- Existing code attempts to avoid destructive deletion when linked plan stations exist, but the link column is not visible in migrations.
- Organizer station-product links are source metadata and should be updated alongside station edits when preserving station identity matters.
- The organizer product picker requires a saved source station id; new ravitos must be saved before products can be attached.
- Organizer station details are saved together with station edits through `/api/organizer/races/[id]/aid-stations`; preserving row ids also preserves those details.
- When an organizer format has GPX preview data, cumulative D+ / D- on source ravitos are recomputed from that trace whenever the station km changes, then persisted back through the same aid-station route.
- The organizer ravito tile now also surfaces the fixed `Départ` and `Arrivée` timing cards, but those values are not part of `race_aid_stations` and must not be persisted as synthetic rows.
- Organizer GPX upload creates stations from waypoints only when a format has no existing source stations; existing station ids are preserved and must be edited through the ravito route.
- Organizer field import leaves stations untouched unless the admin explicitly selects the `aidStations` field. That selection atomically replaces the whole set through the service-only apply RPC; omitted service flags keep the historical enabled defaults.
- A ravito may be selected as a relay handover location, but its relay snapshot remains separate and does not change nutrition behavior.
- The Bibracte Ultra des Druides correction uses the organizer-uploaded profile image to seed its ten full food-station markers plus the distinct Saint-Prix water point, only when the format still has no source stations. Generic GPX waypoints are deliberately not inserted because that file also marks summits and does not identify waypoint roles.

## Common Queries

Fetch source aid stations for a race:

```sql
select id, name, km, water_available, solid_available, assistance_allowed, notes, order_index, organizer_details
from public.race_aid_stations
where race_id = '<race-id>'
order by order_index asc, km asc;
```

Insert stations after GPX/manual catalog creation:

```sql
insert into public.race_aid_stations (
  race_id,
  name,
  km,
  water_available,
  solid_available,
  assistance_allowed,
  organizer_details,
  order_index
)
values ('<race-id>', 'Aid station 1', 12.5, true, true, true, '{"stationType":"water"}'::jsonb, 0);
```

## Gotchas

- The public `GET /api/race-catalog` (planner race picker, anon key, `is_live=eq.true`) also returns `event_id`, `race_date` and the embedded parent event `race_events(id,name,location,race_date,thumbnail_url)` (null when the race has no event or the anon key cannot read it). The change is additive: existing fields and the `search` parameter are unchanged, and the write handlers are untouched. The picker groups formats by that event and keeps only the latest edition of a format name repeated in the same event.
- Organizer and admin station replacement invalidates public course/event caches only after the durable write succeeds. Station rows still have no `updated_at`, so sitemap `<lastmod>` cannot reflect a station-only change even though the rendered content refreshes immediately.

- Organizer collection replacement locks the parent race and preserves submitted station ids. Validation or write failure rolls the full replacement back, protecting product links from partial updates.

- Public reads require the effective `aid_stations` module; organizer writes are refused while the module is inactive or locked.
- Published mobile reads receive ravitos and nested products through the immutable RaceBook API snapshot. Ravito, product, or GPX mutations only increment the parent draft revision; explicit publication invalidates the parent race tag.
- Followed-plan enrichment also reads only that immutable snapshot. It matches `sourceAidStationId` first and otherwise accepts one unambiguous station within 0.15 km; it never attaches supporter access, maximum stop, amenities or cutoff data to an uncertain checkpoint.

- Base ravito editing remains available without Pro. Relay linkage and official station products are separate Pro capabilities and must not block ordinary station saves.

- Old docs and migrations call the parent table `race_catalog`; current code uses `races`.
- Code uses `distanceKm`; the database column is `km`.
- Review-related columns need live-schema verification before new importer work.
- Deleting and recreating a station changes its id and removes `race_aid_station_products` links through cascade; update existing rows when preserving product suggestions matters.
- Do not use organizer GPX upload to replace existing stations; safe-mode waypoint import avoids breaking station-product links.
- Explicit import replacement is intentionally destructive to station identity and cascades linked `race_aid_station_products`. The review must disclose this; omitting `aidStations` preserves the rows and links.
- Missing service flags from legacy reads should be treated as enabled to preserve old catalog behavior.
- Missing `organizer_details` from legacy reads should be parsed as empty/default dashboard details, not treated as invalid station data.
- The shared organizer-details parser also handles race equipment/access override compatibility, event website/social URL validation and HTTPS prefix normalization for valid domain links, and event emergency-phone display normalization. Those behaviors are independent from station `organizer_details` and must not alter ravito rows.
- The current organizer editor treats cumulative D+ / D- as GPX-derived metrics, not manual overrides; keep the preview interpolation contract aligned with saved station JSON.
- Do not infer that every ravito is a handover or that every handover is a ravito.

## Related Docs

Per-format GPX route/profile visibility is stored beside other race details and does not change waypoint import, station rows, cumulative elevation interpolation, or station products.

- [race_events](race-events.md)
- [plan_aid_stations](plan-aid-stations.md)
- [race_aid_station_products](race-aid-station-products.md)
- [GPX Import](../../03-business-rules/gpx-import.md)
- [Relationships](../relationships.md)

## Admin audit journal (lot 7)

The same route's `buildSlug` now strips accents (2026-11-25); aid-station rows are untouched.

`app/api/race-catalog/route.ts` now exports its write handler through `withAdminAudit` (`apps/web/lib/admin-audit-log.ts`): each successful or server-failed call writes one best-effort line (`catalog.race-create`) to the admin action journal ([`admin_audit_log`](./admin-audit-log.md), shown in `/admin/system/audit`). The request and response contracts, the business rules and the schema described here are unchanged.

The followed-plan screen (`plan/followed/[id].tsx`) only renamed the tab cited by its unfollow confirmation to « J’accompagne » (2026-11-29); it reads aid stations as before.

## Assisted import (2026-12-02)

An aid-station list accepted in the organizer assisted import still replaces the whole set of a format through `apply_organizer_import_field_patches` (new ids, product links of the old stations cascade). Stations read by the assistant may now arrive with `organizer_details` (station type, cutoff and day offset, drop bag, amenities, supporters access), mapped by `applyImportAidStationDetails` in `apps/web/lib/organizer-import-blocks.ts`. The review never preselects a list when the format already has stations and states the replacement. See [Organizer Assisted Import](../../05-integrations/organizer-assisted-import.md).

## Programme types in the supporter timeline (2026-12-17)

Event `organizer_details.programme[].type` gains `podium` (animation/concert/kids_race/briefing/village/podium/other), accepted by the organizer schema, the programme editor (« Podium »), the assisted import and the supporter-guide payload (`animationType`). In the Livret supporter timeline (web `SupporterGuideView.tsx`, mobile `courses/supporter-guide/[raceId].tsx`), a programme entry is labelled by its own type (Concert, Course enfants, Briefing, Village, Podium, « Programme » for other) instead of a generic « Animation », reminders reuse that label, concerts use a mic icon, and `podium` items use the trophy and sit under the Podiums filter (`guideTimelineKindOf` in `apps/mobile/lib/supporterGuide.ts`). Unknown types fall back to a generic icon and label for older clients. No migration: the type lives in JSON.

GPX download (2026-12-21): `races.organizer_details.gpxDisplay.allowDownload` (default `false`, organizer switch beside the route/profile switches) only adds or removes the public GPX download icon of `/courses/[slug]` and the web Livret (`PublicRaceDetail.gpxDownloadUrl`, `GET /api/race-catalog/[id]/gpx/download`, 404 when not allowed). No schema, RLS, visibility or publication change for this table or flow.

## One GPX source per race (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

The code reads and writes only `gpx_storage_path` / `gpx_sha256` for the GPX and displays `location_text` for the place. The database keeps `gpx_path` / `gpx_hash` in step. See [Races: one source for the GPX and the place](races.md#one-source-for-the-gpx-and-the-place-2026-12-29). Nothing changes in this table.
