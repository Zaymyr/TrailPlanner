---
# Targeted public cache (2026-12-28): public pages reuse more cached reads and organizer saves purge the public lists only when they changed; snapshots and publication RPCs are unchanged; publishing or restoring purges the entity tags, and the lists only if they changed.
title: racebook_publications
# Supporter Guide structured access (2026-12-21): `SupporterGuidePayload.practical.access[]` gains optional `parkings` and `shuttleLines` (`SupporterGuideParking`, `SupporterGuideShuttleLine` in @trailplanner/shared, schemaVersion still 1, free text kept for older clients), built by `apps/web/lib/supporter-guide.ts` with the RaceBook rules (format list wins over the event list, hidden when the format switches the section off); the Livret supporter « Pratique » tab (web `SupporterGuideView.tsx`, mobile `courses/supporter-guide/[raceId].tsx` via `buildGuideAccessPresentation`) shows one block per parking and shuttle line like the RaceBook; no migration.
scope: database
last_verified: 2026-12-21
# Crew follow UX (2026-11-17): passed checkpoints collapse, confirmed passages can be corrected or undone, the crew handover is a device-local checklist, aid-station directions match supporter points by place name within 2 km, and phones without the app get an app-first gate on the public page; no column, RLS or crew_state shape change.
ai_priority: high
# Demo race refresh (2026-11-18, pg_cron hourly since 2026-11-21): the /api/cron/demo-race-refresh job moves Trail TST to today's Paris date and republishes its formats through publishRacebookSnapshot with a null actor (published_by null = automated), after the same blocking checks as organizer publication; visibility is unchanged.
related_files:
  - apps/web/app/api/cron/demo-race-refresh/route.ts
  - apps/web/lib/demo-race-refresh.ts
  - supabase/migrations/20261121090000_schedule_demo_race_refresh_cron.sql
  - apps/web/lib/supporter-guide.ts
  - apps/web/lib/supporter-guide.test.ts
  - apps/web/app/api/supporter-guide/route.ts
  - apps/web/lib/racebook-publication-checks.ts
  - apps/web/lib/racebook-partner-slots.ts
  - supabase/migrations/20261103123918_racebook_versioned_publications.sql
  - supabase/migrations/20261103124133_index_racebook_publication_foreign_keys.sql
  - supabase/tests/racebook_versioned_publications_checks.sql
  - apps/web/lib/racebook-publications.ts
  - apps/web/app/api/racebook-data/route.ts
  - apps/web/lib/racebook-public-data.ts
  - apps/web/lib/plan-share-race-context.ts
related_tables:
  - racebook_publications
  - racebook_publication_states
  - racebook_publication_assets
---

# `racebook_publications`

Supporter Guide course line endpoints (2026-11-15): `addCourseEndpoints` opens every `formats[].stops` line with a start stop (`endpoint: "start"`, km 0, `startTimes` — wave names only when there are several SAS — and start-area directions) and closes it with the finish (`endpoint: "finish"`: the organizer « Arrivée » checkpoint is enriched, otherwise a finish stop is added) carrying `expectedArrivals`, the resolved finish cutoff and finish directions. A single wave is never labelled (no « Départ commun ») in the programme either.

The Supporter Guide timeline adds `arrival_estimate` entries (official start + estimated winning time, `audience` men/women, multi-day aware) and event-wide `animation` entries (`eventWide`, `endTime`, `animationType`) shown whatever races are followed; Programme gains an Animations tab and the Arrivées tab groups expected first arrivals with the last-runner finish cutoff. Values come from the published snapshot's race and event organizer JSON.

Supporter Guide places (2026-11-15): the payload adds `formats[].stops`, built server-side by `buildSupporterStops` — an aid station and supporter points sharing the same normalized place name (accents, case, punctuation ignored, « St »/« Ste » = Saint/Sainte) within 2 km become one stop carrying every role (ravito, encouragement, assistance), the supporter access rule, services, cutoff and directions. Start timeline entries carry `mapsUrl` (start area directions). Both fields are additive on `schemaVersion: 1`. Reads still come only from immutable publications.

The Supporter Guide payload (`apps/web/lib/supporter-guide.ts`) stays additive on `schemaVersion: 1`: formats are sorted by date then first start; station and finish cutoffs are resolved from the official departure with the shared `racebook-cutoffs` resolver (organizer wording such as « sam. 15h » or « dim. 15/11 à 14h » becomes `{ date, time, dayOffset }` instead of being truncated); it also adds `timeline` (dated starts, finish cutoffs, podiums), `elevationGainM`, station `waterAvailable` / `solidAvailable` / `isFinish` and access `note`. Reads still come only from immutable publications.

The Supporter Guide aggregator reads only current immutable publications for preview-visible formats in one edition. It applies the same effective-module masking as `/api/racebook-data`; an event with no qualifying publication is unavailable and never falls back to drafts. The additive `supporter_guide` module key defaults to enabled only for legacy snapshots that predate the key.

Published RaceBook payloads resolve exact module gifts alongside the edition plan. Manual invoice status, due dates and settlement are not publication authority and are never used to unlock a RaceBook.

## Purpose

Stores immutable, versioned RaceBook snapshots assembled and validated by the server. Public APIs resolve the current snapshot through `racebook_publication_states` rather than joining draft tables.

## Key Concepts

- Versions are monotone per format.
- `schema_version` versions the JSON contract; `content_hash` is the canonical SHA-256 digest.
- Publication and bulk publication compare an expected draft revision while holding the state row lock.
- Before a single-format confirmation, the server builds the saved draft snapshot and compares its canonical sections with the current publication to return human-readable changed-field labels; this comparison does not insert a version.
- The organizer state read uses the same canonical SHA-256 comparison whenever revisions differ. Thus, a draft that is changed and then restored to byte-equivalent canonical content is not reported as unpublished merely because source revisions are monotonic.

## Columns

| Column | Rules | Meaning |
| --- | --- | --- |
| `id` | UUID PK | Snapshot identity. |
| `race_id`, `event_id`, `edition_id` | required cascading FKs | Snapshot scope. |
| `version` | positive, unique per race | Display/history version. |
| `schema_version` | positive integer | Payload contract version. |
| `content` | JSON object | Validated canonical snapshot. |
| `content_hash` | 64 lowercase hex characters | Canonical SHA-256 digest. |
| `source_draft_revision` | positive bigint | Draft generation captured. |
| `published_by`, `published_at` | nullable actor, required timestamp | Audit facts. `published_by` is null for the automated Trail TST demo refresh (which leaves a bib pickup slot with an impossible calendar date unchanged), and for the first versions of catalog events seeded by data migrations or direct SQL before organizers joined (for example Boucles de l'Oison v1 on 2026-09-16, Ribines de l'Aber Ildut v1 on 2026-10-09). |
| `restored_from_publication_id` | nullable UUID provenance | Source of a restore; intentionally survives source pruning. |

## Foreign Keys

Race, event and edition deletion cascade. Restoration provenance is deliberately not an FK because the source can leave the ten-version retention window.

## Indexes

The race/version unique key serializes version identity. Race and edition timestamp indexes support history.

## RLS Policies

RLS is enabled with no client policies. `service_role` can select, insert and delete for retention, but receives no update grant. Publication RPCs are `SECURITY INVOKER` and executable only by `service_role`.

## Business Invariants

- A publish inserts a new row, inserts its asset references, then moves the state pointer atomically.
- Bulk publication preflights and locks every expected revision before inserting any snapshot.
- Restore copies an old payload into a new version and never overwrites draft source tables.
- Only the ten newest versions per race are retained.
- Followed-plan checkpoint contexts match published supporter points to stations by place name within 2 km before the 150 m distance fallback; both still come only from the immutable publication.

- `loadPublishedRacebookData` is the shared effective-module normalizer for the public RaceBook endpoint and authenticated followed-plan context. The latter first requires current public race/event visibility and never falls back to source tables when no publication exists.

## Common Queries

```sql
select version, published_at, published_by, restored_from_publication_id
from racebook_publications
where race_id = :race_id
order by version desc
limit 10;
```

## Gotchas

- Never serialize service-only asset paths in a public response.
- A PostgreSQL `PT409` revision error is the concurrency signal; keep the previous pointer unchanged.
- Publication content is immutable by grants, not by an update trigger, so privileged maintenance must preserve that contract.
- `content_hash` is the authoritative content-equality signal for organizer dirty presentation when both a built draft snapshot and a current publication exist; revision values still protect publish-time concurrency.

## Related Docs

- [racebook_publication_states](racebook-publication-states.md)
- [racebook_publication_assets](racebook-publication-assets.md)

## Partner slots and publication checks (2026-11-09)

Snapshot schema version 1 gains an optional `partnerSlots` array (`{ slot, mode, partner }`, partner with sponsor id, name, logo, destination and headline). It is filled only when the effective `sponsors` module is on; absent in older rows, it parses to `[]` (affiliate defaults). Partner logos join `assets.imageUrls`; `publicSnapshot` strips `destinationUrl`. Change descriptions list `Emplacements partenaires`. Publication routes run the pre-publication checks on the built snapshot and refuse blocking issues with 409 before calling `publish_racebook_snapshot(s)`; the RPCs and stored columns are unchanged.

## Programme types in the supporter timeline (2026-12-17)

Event `organizer_details.programme[].type` gains `podium` (animation/concert/kids_race/briefing/village/podium/other), accepted by the organizer schema, the programme editor (« Podium »), the assisted import and the supporter-guide payload (`animationType`). In the Livret supporter timeline (web `SupporterGuideView.tsx`, mobile `courses/supporter-guide/[raceId].tsx`), a programme entry is labelled by its own type (Concert, Course enfants, Briefing, Village, Podium, « Programme » for other) instead of a generic « Animation », reminders reuse that label, concerts use a mic icon, and `podium` items use the trophy and sit under the Podiums filter (`guideTimelineKindOf` in `apps/mobile/lib/supporterGuide.ts`). Unknown types fall back to a generic icon and label for older clients. No migration: the type lives in JSON.

## Detail sheet (2026-12-18)

<!-- NEEDS REVIEW: 2026-12-18 — only this section and the sentences about the ravito / transport expansion and the Services rows were updated for the detail sheet; the rest of this doc was not re-read, so last_verified is not bumped. -->

Secondary information and organizer free text open in a bottom sheet instead of an inline collapse: `apps/mobile/components/themed/DetailSheet.tsx` (`DetailSheet`, `DetailSheetRow`, `DetailSheetNote`, `useDetailSheetItem`). Primary information stays visible in the list; a row is pressable (discreet forward chevron) only when it has something more to show. Four lists use it, each with one sheet for the whole list: the Livret supporter Programme (animations with a description or a place; « Y aller » builds a Maps search from the place and the edition town), `RacebookServicesSection` (services with a description; directions / website / call as labelled buttons through the same `onOpenUrl`), `RacebookAidStationsSection` (ravitos with organizer details, replacing the single-open inline expansion) and `RacebookAccessSection` (parking and shuttle rows, replacing the accordions; pasted links stay in the list and in the sheet footer). Both Livrets share the three RaceBook sections. `SupporterGuideTimelineEntry` gains an optional `description` (animation entries only, `schemaVersion` still 1): `parseProgramme()` in `apps/web/lib/supporter-guide.ts` now publishes the organizer's programme description, shown in full on the web Livret supporter and in the mobile sheet. No migration, no organizer editor change, no new analytics event: `racebook aid station opened` and `racebook access detail opened` now fire on each sheet opening. The last ravito viewed remains the target passed to the plan hand-off (`targetAidStationId`), but returning to the Livret no longer reopens it.

## Edition publication states (2026-12-24)

<!-- NEEDS REVIEW: 2026-12-24 — this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

`lib/racebook-publications.ts` adds the read-only `loadEditionPublicationStates`, see [racebook_publication_states](../../02-database/tables/racebook-publication-states.md). No change to this document's subject.

Day of a cutoff (2026-12-27): the published Livret view and the Livret supporter payload resolve the finish and station cutoffs with the day stored in the published snapshot. Snapshots are unchanged. No schema, RLS or publication change. See [Public Race Discovery](../../03-business-rules/public-race-discovery.md#published-cutoffs-in-the-cutoff-calculator-2026-12-27).
