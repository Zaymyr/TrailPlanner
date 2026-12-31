---
# Targeted public cache (2026-12-28): public pages reuse more cached reads and organizer saves purge the public lists only when they changed; same columns and visibility filters, no schema change.
title: races Table
# Supporter Guide structured access (2026-12-21): `SupporterGuidePayload.practical.access[]` gains optional `parkings` and `shuttleLines` (`SupporterGuideParking`, `SupporterGuideShuttleLine` in @trailplanner/shared, schemaVersion still 1, free text kept for older clients), built by `apps/web/lib/supporter-guide.ts` with the RaceBook rules (format list wins over the event list, hidden when the format switches the section off); the Livret supporter « Pratique » tab (web `SupporterGuideView.tsx`, mobile `courses/supporter-guide/[raceId].tsx` via `buildGuideAccessPresentation`) shows one block per parking and shuttle line like the RaceBook; no migration.
# Structured access display (2026-12-21): the RaceBook Accès sheet and the web Livret « Venir sur place » now render each structured parking (`access.parkings[]`) and shuttle line (`access.shuttleLines[]`) as its own block (address, capacity, free/paid, days, times incl. a lone start or end time, frequency, note, labelled Maps / booking buttons) instead of one flattened text line with raw Maps URLs; helpers `apps/mobile/lib/racebookAccessFormat.ts` and `apps/web/lib/livret-access-format.ts`; legacy free text unchanged; no schema, contract or analytics change.
scope: database

last_verified: 2026-12-21
# Catalogue region and date choices (2026-12-27): `PublicRace` also carries `race_events.location_country_code`, already read, as `countryCode` for the region filter of `/courses`; no schema, RLS or visibility change here.
# « Près de moi » catalogue search (2026-12-27): `getPublicRaces` also reads `race_events.location_latitude` / `location_longitude` (town centre, nullable) for the distance filter of `/courses`; no schema, RLS or visibility change here.
# Mobile race selector (2026-12-25): `RaceSelector` reads every public live race page by page on `id` (`apps/mobile/lib/pagedRead.ts`) instead of the first 1,000 by name; no schema or RLS change.
# Complete catalogue reads (2026-12-24): PostgREST cuts any response at 1,000 rows, so catalogue lists are read page by page on `id` (`lib/supabase-paged-read.ts`) and sorted in code; `getPublicRaces` throws `PublicRacesUnavailableError` instead of returning a partial or empty list. No schema, RLS or visibility rule changes.
# Supabase outage handling (2026-12-15): public race reads time out after 8 s (GPX 15 s); when Supabase is unreachable or answers 5xx, slug resolution and the course detail throw `PublicRacesUnavailableError` so ISR keeps the last good page instead of caching a 404 or an empty page; the catalogue list was lenient until 2026-12-24.
# Catalogue publication (2026-12-04): name + date + distance (+ location and source URL) is enough to publish; thin formats (no D+, GPX, aid station) are noindex on the web. Publish the edition before its formats: the edition-visibility trigger re-hides formats updated in the same statement.
# Salon import fix (2026-11-23): the SaintéLyon-salon migration drops five empty GPX-only updates that failed the first release; its data and visibility contract are unchanged.
# Event hubs (2026-11-22): the hub reads `racebook_is_live` of its featured formats (service role, explicit columns) for the Livret coureur promise; landing pages list only dated upcoming formats; no format column or visibility rule changes.
# Assisted legacy conversion (2026-11-15): legacy format text can become a review-only proposal; normal organizer save remains the only persistence step.
# Structured runner-info phase (2026-11-15): additive start-area, briefing and key-rule objects coexist with historical strings for old mobile compatibility; equipment control checkpoints and short notes are optional runner guidance.
# Structured bib phase (2026-11-15): required and third-party document kinds are optional JSON lists rendered as runner-facing guidance; historical free text remains visible as conversion source and no persisted runner checklist is introduced.
# Structured access phase (2026-11-15): optional parking and shuttle collections use geocoded locations, bounded notes and edition-day schedules; event inheritance and historical text fallbacks remain intact, while public pages expose summaries only.
# Structured station phase (2026-11-15): optional amenities, supporter access and maximum-stop metadata remain in organizer JSON; runner surfaces prefer them while preserving legacy notes, and planner pauses only warn when they exceed the organizer limit.
# Structured cutoff phase (2026-11-15): optional day offsets make overnight and multi-day aid-station/final cutoffs deterministic; missing offsets preserve the historical clock heuristic, and relay clock columns remain text normalized client-side.

ai_priority: high
# Organizer UI note (2026-11-13): course metrics use the flexible editor while GPX and image controls use the contextual rail; persistence is unchanged.
# Form UI note (2026-11-13): required badges and skeletons do not alter race fields or persistence.
# Action-menu note (2026-11-13): moving format deletion under ⋯ keeps the existing confirmed deletion contract.
# Course form note (2026-11-13): localized date labels and shorter headings do not alter stored race dates.
# Mobile finish note (2026-11-13): compact padding and collapsed media do not alter race records.
# Layout polish note (2026-11-13): organizer presentation changes (aid-station detail, format metrics row, media rail visibility, equipment status action) do not alter stored data or contracts.
# Fill-flow note (2026-11-13): organizer form ergonomics (ravito services, Enter-to-add, slot undo, sponsor ordering) do not alter stored data or contracts.
related_files:
  - supabase/migrations/20261106142000_add_lut_by_night_2026_gpx.sql
  - supabase/migrations/20261123170000_import_saintelyon_salon_organizers_2027.sql
  - supabase/migrations/20261105082511_enrich_saintelyon_2026_formats.sql
  - supabase/migrations/20251220120000_add_race_catalog.sql
  - supabase/migrations/20260324000000_refactor_race_catalog_to_races.sql
  - supabase/migrations/20260720120000_add_race_edition_groups.sql
  - supabase/migrations/20260804152041_add_race_event_editions.sql
  - supabase/migrations/20260820135823_add_racebook_publication_control.sql
  - supabase/migrations/20260824114439_add_organizer_import_sessions_and_drafts.sql
  - supabase/migrations/20260824152859_add_relay_course_points.sql
  - supabase/migrations/20260824164101_manage_organizer_edition_visibility_and_deletion.sql
  - supabase/migrations/20260828161008_add_race_slug_redirects.sql
  - supabase/migrations/20260829080943_update_amazeaunes_2026_final_roadbook.sql
  - supabase/migrations/20260907111600_integrate_la_tourun_2026.sql
  - supabase/migrations/20260909192254_make_catalog_elevation_and_gpx_optional.sql
  - supabase/migrations/20260909192326_seed_verified_seo_races_2026_2027.sql
  - supabase/migrations/20260909200153_enrich_verified_seo_races_batch_2.sql
  - supabase/migrations/20260910061433_import_utmb_world_series_catalog_2026_2027.sql
  - supabase/migrations/20260910074418_add_normalized_race_event_geography.sql
  - supabase/migrations/20260910103118_enrich_catalog_through_may_2027.sql
  - supabase/migrations/20260910170144_separate_racebook_preview_visibility.sql
  - supabase/migrations/20260910210621_align_organizer_format_visibility_states.sql
  - supabase/migrations/20260911091935_fix_bulk_organizer_racebook_publication.sql
  - supabase/migrations/20260911110037_fix_organizer_publication_and_manual_payment_consistency.sql
  - supabase/migrations/20260911114106_expose_private_formats_in_visible_catalog.sql
  - supabase/migrations/20260911120508_fix_single_format_publication_admin_check.sql
  - supabase/migrations/20260914055319_harden_privileged_database_access.sql
  - supabase/migrations/20260930104930_remove_personal_race_creation.sql
  - supabase/migrations/20261029110000_add_plan_source_revisions.sql
  - supabase/tests/plan_source_revision_checks.sql
  - supabase/migrations/20260923070437_separate_web_and_mobile_race_visibility.sql
  - supabase/migrations/20260829204139_ensure_race_event_editions_for_formats.sql
  - supabase/tests/organizer_edition_entitlements_checks.sql
  - supabase/tests/organizer_import_sessions_checks.sql
  - supabase/tests/race_slug_redirects_checks.sql
  - supabase/tests/privileged_database_access_checks.sql
  - supabase/tests/web_race_visibility_checks.sql
  - apps/web/app/api/races/route.ts
  - apps/web/app/api/races/route.test.ts
  - apps/web/app/api/race-catalog/[id]/thumbnail/route.ts
  - apps/web/lib/organizer-dashboard-details.ts
  - apps/web/app/organizer/_components/dashboard/event-format-editors.tsx
  - apps/mobile/lib/racebook.ts
  - apps/mobile/app/(app)/race/[id]/racebook.tsx
  - apps/mobile/components/RaceSelector.tsx
  - apps/mobile/lib/pagedRead.ts
  - apps/mobile/lib/pagedRead.test.ts
  - apps/web/app/api/organizer/events/[id]/website-import/route.ts
  - apps/web/app/api/organizer/editions/[id]/route.ts
  - apps/web/lib/public-races.ts
  - apps/web/lib/public-race-events.ts
  - apps/web/lib/public-race-detail.ts
  - apps/web/lib/public-race-detail.test.ts
  - scripts/audit-public-race-slugs.mjs
  - scripts/audit-public-race-slugs.test.mjs
  - scripts/optimize-supabase-race-images.mjs
related_tables:
  - races
  - race_events
  - race_event_editions
  - organizer_import_sessions
  - race_aid_stations
  - race_relay_points
  - race_plans
  - race_slug_redirects
---

# `races`

<!-- NEEDS REVIEW: 2026-11-30 — listed here through related_files for presentation-only mobile fixes (PR #952: catalogue cards, RaceBook map preview, loader, plan lookup order; then the Livret coureur Ravitos conditions cards: weather sky band, tronçon terrain); this doc was not re-verified -->

Supporter Guide programme data (2026-11-15): race `organizer_details.schedule` accepts optional `estimatedWinnerMen` / `estimatedWinnerWomen` durations (`H:MM`, hours may exceed 23); event `organizer_details.programme` holds up to 60 programme items (`id`, `type` animation/concert/kids_race/briefing/village/other, `title`, `date`, `startTime`, `endTime`, `location`, `description`). Both are additive JSON validated by `apps/web/lib/organizer-dashboard-details.ts`, so organizer saves preserve them; no column or migration. No organizer form edits them yet (TODO: organizer schedule card and programme editor).

The runner RaceBook no longer shows an « Où encourager » Course sub-tab: supporter points live only in the Livret supporter, and Course sub-tab keys now come from `apps/mobile/lib/racebookCourseTabs.ts` (tested so the tab cannot silently return through a merge). Its « Livret supporter · Partager à mes proches » entry is an interactive `TopoCard` with localized copy. No `races` column or read changes.

`/courses/supporter-guide/[raceId]` uses one public format UUID only to resolve its edition, then includes qualifying preview-visible published formats. It does not add race columns and excludes masked formats.
The public runner summary endpoint reads only published web-catalog race fields and optional live event context. The app bridge checks `racebook_is_live` plus edition visibility; it introduces no table or policy change.

The organizer form-kit keeps new repeatable entries as browser-local drafts until their required values are valid. In particular, adding then abandoning a ravito or equipment item must not persist a placeholder row to `races` or its related collections.

Format `organizer_details.bibPickup` may now include nullable `thirdPartyPickupConditions` as part of a complete format override. Event inheritance and the existing `overrideEnabled` boundary remain authoritative; no relational race column, publication flag, or catalog rule changes.

`external_site_url` and its historical source projection are optional for organizer-created formats and publication readiness. Name, date, effective location, and positive distance remain the required format identity; new formats persist inherited event date/location without cloning another format.

When format equipment, bib pickup, or access has no override, the organizer renders a compact summary from the event values and offers an explicit personalization action. The inherited view creates no race-level payload until personalization is chosen.

The full-width Livret profile chart reads the same elevation profile and aid-station distances; no column or write.

Mobile reads `race_date` to place dated organizer cutoffs (e.g. `dimanche 15/11 à 14h30`) on the right race day; display-only, no write.

Lot 10 aligns the Plan and RaceBook headers on one layout and uses the event location before `races.location_text` in both; elevation renders with the shared `formatElevation` helper. Display-only, no column or write.

Mobile Plan/RaceBook headers read existing format date, location, organizer schedule and elevation fields for a shared identity presentation. The display-only maximum duration adds no column and never writes a personal departure or prediction into the format row.

Le Livret conserve cinq onglets même lorsque certains modules sont vides ; les collections publiées restent filtrées par leurs contrats existants. L'arrondi des passages, le fond compact uni, la feuille de liens et le retour vers Courses/Plans sont des comportements client qui n'ajoutent ni ne modifient aucune colonne de `races`.

RaceBook passage interpolation uses the existing format distance and official aid-station kilometers; it adds no race field.

> CTA scope: the RaceBook plan CTA resolves only the current runner's plan for this exact `races.id`; it never changes course metrics, visibility, or organizer details.

> Terminologie : les textes français destinés aux utilisateurs emploient **Livret coureur** et les textes anglais **Race Book**. Les identifiants techniques stables — routes, événements analytics, objets de base de données et valeurs historiques — conservent `racebook`.

## Purpose

`races` stores one course format, including its catalog identity, yearly edition membership, course metrics, GPX metadata, Organizer details, and independent Racebook publication state.

## Key Concepts

- Format row: one distance/course under a parent `race_events` event.
- Registration source: public catalog actions prefer the parent event's canonical `race_events.website_url`; a standalone format may fall back to its HTTP(S) `external_site_url`.
- Edition membership: `edition_id` identifies the yearly event edition; `edition_group_id` groups the same format across years.
- Visibility contracts: `web_catalog_is_live` plus `is_public` controls web catalog/SEO pages; `is_live`, `racebook_preview_is_visible`, and edition visibility control mobile course discovery; `racebook_is_live` protects the runner RaceBook content.
- Organizer visibility is a three-state contract: masked = course/preview/RaceBook false, private = course false/preview true/RaceBook false, and public = all three true. Public publication requires an active paid or complimentary edition offer.
- Import completeness: `data_status` and `missing_required_fields` distinguish incomplete formats from real zero values.

## Columns

The table originates as `race_catalog`; later migrations rename and extend it. Important current groups are:

| Columns | Type | Purpose |
| --- | --- | --- |
| `id`, `slug`, `name` | `uuid`, `text`, `text` | Stable id, unique catalog slug, and display name; import RPCs cap names at 300 characters. |
| `event_id`, `edition_id`, `edition_group_id`, `series_name`, `race_date` | ids/text/date-like | Event, yearly edition, cross-year format series, and format date. |
| `distance_km`, `elevation_gain_m`, `elevation_loss_m` | `numeric` | Course metrics; distance is required for a complete catalog row, while D+ is nullable when the official source has not published it. |
| `location_text`, `external_site_url`, `thumbnail_url` | nullable text | Format location and official presentation sources. |
| `gpx_path`, `gpx_hash` | nullable text | Legacy copy of `gpx_storage_path` / `gpx_sha256`, written by a trigger only. Do not read or write. |
| `gpx_storage_path`, `gpx_sha256` | nullable text | Actual private Storage object and digest; null means no imported GPX. |
| altitude/start/bounds columns | nullable numeric | GPX-derived geographic summary. |
| `organizer_details` | nullable `jsonb` | Progressive format schedule, logistics, equipment override, notes, and `gpxDisplay` route/profile presentation preferences. |
| `plan_source_updated_at` | `timestamptz` | Official-data revision used to warn linked-plan owners. |
| `is_live`, `is_public` | boolean | Course catalog state. |
| `web_catalog_is_live` | boolean | Durable web catalog/SEO visibility. First public mobile publication promotes it; later mobile hiding preserves it, while `is_public = false` clears it. |
| `racebook_preview_is_visible` | boolean | Mobile course-catalog inclusion for a non-live organizer format and organizer RaceBook preview selection; false masks it and excludes it from edition publication. |
| `racebook_is_live`, approval columns | boolean/timestamps/FK | Runner Racebook state and trusted approval provenance. |
| `participation_mode` | nullable text | `solo`, `relay`, or `solo_and_relay`; null means an unconfirmed historical format. |
| `data_status` | `text` | `draft` or `complete`; existing rows default to `complete`. |
| `missing_required_fields` | `text[]` | Subset of `race_date`, `location`, `distance_km`, and `source_url`. |

## Foreign Keys

- `event_id -> race_events(id)` is expected by current code; its original migration is not visible.
- `edition_id -> race_event_editions(id) on delete cascade`
- `created_by -> auth.users(id)` for private/user-created races, without an `on delete` action. Account deletion removes private unused races and sets `created_by` to null on the others (see [auth-flows.md](../../04-auth-and-security/auth-flows.md#account-deletion)).
- `racebook_publication_approved_by -> auth.users(id) on delete set null`
- Child source stations reference `races(id)` with cascade delete.
- Child relay points reference `races(id)` with cascade delete.
- Saved plans reference `races(id)` with `on delete set null`.
- Former public slugs reference `races(id)` from `race_slug_redirects` with cascade delete.

## Indexes

Important visible indexes cover slug uniqueness, catalog flags, edition membership, `(event_id, edition_group_id, race_date desc)`, and child station ordering.

## RLS Policies

Existing `races` policies control the whole row, including import status. Organizer import writes use service-role-only `SECURITY INVOKER` RPCs after the trusted server route verifies the admin/session scope. No direct client grant is added for draft fields.

Authenticated non-admin users can no longer insert races. Trusted `app_metadata` admins retain direct catalog insertion; organizer mutations remain service-route operations. Legacy standalone owners retain the existing update/delete boundary so old data can still be maintained or removed without reopening creation.

## Business Invariants

- The 2027 SaintéLyon-salon organizer import creates its new events and formats in the organizer Privé state (`is_public = false`, `is_live = false`, preview visible, RaceBook off) on a catalog-visible event and edition, and keeps formats whose 2027 date is only provisional as masked drafts. Already-public formats stay public and are only enriched. Unknown D- keeps the NOT NULL `0` placeholder; organizer-published D+ labels stay authoritative over GPX-derived totals, and an official trace from the previous edition is recorded as `organizer_details.catalogSource.gpxEditionYear`.

- The 2026 Radiance Mutuelle LUT By Night snapshot keeps the official published distance and D+ labels for the 10 km, 20 km and 30 km formats while attaching their three official GPX objects, hashes and parsed route metadata. The 10 km Rando remains without a GPX because its official page exposes no downloadable trace URL.

- The 2026 SaintéLyon snapshot keeps official published distance and D+ labels in the primary format metrics. Six organizer GPX files provide hashes, private Storage paths and parsed route metadata for nine formats because the solo and relay races share the 80 km trace; SaintéGones remains null when no official downloadable GPX exists.

- `data_status = complete` requires an empty `missing_required_fields` array.
- Runner-created standalone races are retired: current selectors load catalog formats only, the generic POST route returns `410`, and RLS rejects non-admin inserts.
- The mobile plan selector may show a live public format with a null D+, but it must disable selection and label the missing value rather than coercing it to zero. A fetch failure is distinct from an empty catalog and must offer retry without changing stored race data.
- A draft cannot have `is_live` or `racebook_is_live` enabled.
- A runner-live RaceBook must also be selected for organizer preview. Turning preview off atomically clears `racebook_is_live`; turning it back on never publishes by itself.
- `organizer_details.gpxDisplay.showRoute` and `showElevationProfile` default to `true` when absent. They independently hide RaceBook visuals without deleting the GPX object or changing parsed metrics.
- `organizer_details.gpxDisplay.allowDownload` (2026-12-21) defaults to `false` when absent. When `true` and a GPX is stored, the public course page and web Livret show a download icon served by `GET /api/race-catalog/[id]/gpx/download` (public races only, 404 otherwise). It is read live from the row, not from the Livret publication snapshot. The raw `GET /api/race-catalog/[id]/gpx` also answers 404 unless it is `true`; the visitor planner reads `GET /api/race-catalog/[id]/course` (server-parsed distance, D+, profile and waypoint aid stations, no coordinates).
- Mobile may compare the measured GPX/profile extent with `distance_km` and disclose materially incomplete coverage. It must not stretch the profile, change stored metrics, or clamp later ravito markers to the measured endpoint.
- Mobile reads `organizer_details.schedule.startTime` and `finishCutoffTime` unchanged. In the `Ravitos` sub-tab it presents them inside the departure and arrival cards, including the source-station-at-finish case, while `Tracé` and `SAS` retain the compact timing summary; this changes no JSON or table contract.
- The plan-source revision migration installs its baseline and all source triggers inside one explicit transaction under table locks, preventing concurrent official writes from escaping the initial revision.
- `plan_source_updated_at` advances only when official plan-relevant data changes: format characteristics and GPX, organizer details, ravitos, ravito services/products, linked product details, or SAS. It is not a substitute for `updated_at`, nor an instruction to modify existing runner plans.
- The service-only format publication function locks one row, authorizes either an active parent-event organizer or a trusted Auth `raw_app_meta_data` admin, and atomically restores `is_live`, `racebook_preview_is_visible`, and `racebook_is_live`; the admin lookup is isolated behind a private boolean-only helper because `service_role` cannot select `auth.users` directly. Its false branch produces the private state, while the route writes the masked state directly in one update. The edition publication function performs the same public transition for every selected complete public-source format and must not require `is_live` before that update.
- Complete catalog formats require a name, slug, exact date, location, positive distance and official source. D+ and GPX are optional enrichments and remain null when unknown.
- Unknown imported distance uses zero only while `distance_km` is listed missing; an explicitly known flat D+ may be zero, while an unknown D+ is null.
- A confirmed new import format inherits the edition start date, keeps absent GPX and D+ values null, and remains a hidden draft while any catalog-minimum value (date, location, positive distance, or source) is missing.
- A grounded named format from an event/format/regulation source can be confirmed even when its other claims are missing. Additional registration, results/archive, other, or unusable URLs cannot create the row.
- Completing an imported draft leaves `is_live = false` and `racebook_is_live = false` (`apply_organizer_import_field_patches`, redefined in `20261202170000`; it used to set `is_live = true`), leaves `is_public` unchanged, and keeps the organizer-preview flag true; completion makes the format eligible for an explicit Public transition.
- The Organizer format PATCH route and GPX upload route recompute these markers too, so a draft completed outside the import review cannot remain stuck on sentinel values.
- Racebook publication remains a separate reviewed action even when course data becomes complete.
- A hidden parent edition forces both `is_live` and `racebook_is_live` false. Re-showing it never republishes formats automatically; each complete format remains private until an explicit Public transition.
- Deleting an edition deletes its format rows; saved plans survive through their separate `race_id on delete set null` relationship.
- Relay legs are derived from start, ordered relay points, and finish; they are not separate race rows.
- A slug change atomically reserves the old value in `race_slug_redirects`; inserts and updates cannot reuse a reserved former slug.
- Final-roadbook data corrections may update confirmed dates and organizer JSON without replacing more precise existing metrics when the source only gives rounded format labels. The Les Amaz’Eaunes 2026 migration therefore preserves stored distance and elevation values and does not create unspecified ravito rows.
- Source-backed event integrations may mix complete and incomplete formats. Legacy rows retain their current publication state until a targeted catalog-field update or backfill; new writes use date, location, positive distance, and source as the publication minimum. D+ and GPX remain optional enrichment, and unsituated ravitailments remain descriptive text rather than invented station rows.
- The September 2026 curated SEO seed publishes 20 upcoming formats backed by organiser pages and enriches the 5 existing Grand Raid formats without replacing their more precise GPX-derived metrics. Candidate formats without a verified exact date, distance, location and source stay out of the public catalog.
- The second September 2026 curated batch publishes 12 additional November-to-February formats from official organiser pages, corrects the Foulée des Ducs 45 km as a relay, and adds official provenance to 6 existing Nice UTMB and Terres de Saône formats without replacing their GPX-derived metrics.
- The official UTMB World Series import publishes 268 upcoming formats across 55 official events. Stable UTMB race ids prevent shared race-page URLs from collapsing sibling formats; existing matched rows retain their GPX-derived distance/elevation values, while new formats use the official API metrics and may legitimately have no GPX.
- The organizer-source March–May 2027 batch publishes 15 additional formats across Rouffach, Cahors, and Volvic. Exact dates, locations, distances, and source URLs come from organizer pages; D+ stays null for Volvic formats whose 2027 elevation is not yet published. The existing 2026 XGTV format retains its measured metrics and receives only its verified route label/source fallback.
- The normalized-geography migration refreshes eleven Search Console-priority `location`/`location_text` labels with source-backed city, route endpoint and administrative-area wording. Exact region/department filters belong to the parent `race_events` normalized fields rather than parsed format text.
- Every dated row with an `event_id` is attached to the matching canonical event/year edition. The assignment trigger atomically creates or expands that edition when legacy catalog/import code omits `edition_id`.
- Web catalog, slug, event-edition, and SEO detail reads are server-only service calls requiring `web_catalog_is_live = true`, `is_public = true`, and a live optional parent event. They select only explicit public columns for the lightweight catalog, do not consult the mobile edition-visibility flag, and do not grant masked rows to direct clients. Formats expose their edition slug and their parent event hub slug (`race_events.slug`) only for links to the edition page and the canonical event hub. Service reads enrich details from edition dates, sanitized `organizer_details`, ravitos, and private `gpx_storage_path`. Catalog, sitemap, detail visibility, entitlement/module settings, and route ISR share a 15-minute revalidation window; none of those public detail reads may use `no-store`. Raw GPX bytes use a one-year persistent cache because replacement uploads use immutable versioned paths. RaceBook practical fields additionally require `racebook_is_live` and an effective module under the active edition tier; uncovered draft subtrees are replaced by empty public values.
- Public web ravitos are the one narrower exception to the practical-module rule: station id, name, kilometer, water, and solid-food flags may be returned for every web-public format unless the race has an explicit `aid_stations = false` module setting. Cutoff, altitude, cumulative elevation, assistance, drop bag, notes, relay data, and products still require a published Livret and the effective aid-station module; the server must not select or serialize those columns for summary-only pages. Since 2026-12-27, an event that never had an organizer also exposes its confirmed start time and cutoffs, see [Public Race Discovery](../../03-business-rules/public-race-discovery.md#catalogue-schedule-without-a-livret-2026-12-27).
- RaceBook runner content is read only from an immutable per-format publication. Source changes create unpublished draft work and cannot affect the runner payload; the publication also supplies bounded GPX visuals, while catalog and planning retain the source-course contract.
- RaceBook branding is resolved from the format's `edition_id`, not stored on `races`; changing or publishing the edition identity never changes catalog or Racebook visibility columns.
- Global Booking and Decathlon availability is resolved independently of `races`. Services remains a permanent tab for Booking, while Decathlon is placed in Matériel; neither partner can make a RaceBook accessible, publish a format, or alter any race visibility column.
- The owner-only Livret adds a saved plan's projected duration and average pace to its identity metrics and resolves the departure once in the hero. Each matched ravito aligns a compact green `Passage prévu à : HH:mm` row above the cutoff, exposes a warning when late, and opens the targeted editor on press; blue connectors show pause-excluded expected segment duration. Pauses stay in the plan. Returning may reuse short-lived local editor state only when its plan id exactly matches the route; these presentation values do not modify race metrics, start times, or the public RaceBook snapshot.

## Common Queries

Find incomplete formats for an edition:

```sql
select id, name, missing_required_fields
from public.races
where edition_id = :edition_id
  and data_status = 'draft'
order by name;
```

Select publishable course formats:

```sql
select id, name, distance_km, elevation_gain_m
from public.races
where web_catalog_is_live = true
  and is_public = true
  and data_status = 'complete';
```

## Gotchas

- Publishing a hidden catalogue format: set `race_events.is_live` and `race_event_editions.is_visible` to true **in a statement that runs before** the `races` update. `enforce_race_event_edition_visibility` reads the edition row; inside one `WITH … UPDATE` statement it still sees the old `is_visible = false` and silently forces `is_live = false` (2026-12-04: 304 of 439 formats were re-hidden and had to be updated again). Web catalogue visibility also needs `is_public = true`, `web_catalog_is_live = true` and an empty `missing_required_fields` (location and `source_url`/`external_site_url` included). Publication rule and thin-format SEO: [Public Race Discovery](../../03-business-rules/public-race-discovery.md#catalogue-publication-minimum-and-thin-races-2026-12-04).

- Course weather (2026-11-23, lot 1; inline since 2026-11-25): the RaceBook screen (`apps/mobile/app/(app)/race/[id]/racebook.tsx`) shows a compact display-only MET Norway weather row inside each card of its Course › Ravitos list (start, aid stations, finish) — at the runner's planned passage with a linked plan, over the field's likely passage hours otherwise — and one status/attribution line under the list (`components/course-weather/CourseWeatherPassage.tsx`). It is fed by `GET /api/race-weather`, not by this data; it changes no stored row, no pacing or nutrition calculation and not the organizer weather plan.
- Course terrain (2026-11-26, lot 2): the RaceBook Course › Tracé profile card (`apps/mobile/app/(app)/race/[id]/racebook.tsx`, `RacebookElevationProfile` `terrain` prop) draws a display-only OpenStreetMap terrain band under the curve, a class-share summary and « © OpenStreetMap contributors » (`components/course-terrain/`). It is fed by `GET /api/race-terrain`, not by this data; it changes no stored row and no pacing or nutrition calculation.
- The Livret quick-return header (`apps/mobile/hooks/useQuickReturnHeader.ts`) is presentation-only: the compact hero and Livret/plan switch hide and reappear on scroll, and nothing about the data, publication, partner, offline or analytics contracts described here changes.
- An existing-plan refine CTA and preview veil do not change race visibility, source fields, or plan association.

- An existing owned plan changes the runner-facing catalog/RaceBook action to refine; it does not change the race's visibility, source facts, or `race_id` association.

- A null `elevation_gain_m` means unknown, not a flat course. Keep it visibly unavailable to plan selection and do not substitute zero in mobile presentation.
- Confirmed Material toggles and bounded per-item checked/missing snapshots reuse the stable `race_id` in PostHog for format analysis but do not mutate `races` or organizer equipment JSON. Analytics omits the persistence key and organizer notes.

- The 2026-09-14 iOS accessibility pass changes only mobile input, gesture, and motion presentation; race fields, visibility-state transitions, organizer JSON, and RaceBook gates remain unchanged.
- A format's public state consumes the edition entitlement regardless of whether its origin is Admin, Offert, Stripe, or virement; changing origin does not directly rewrite format visibility.

- Do not replace an unknown D+ or absent GPX with a fabricated zero or placeholder.
- New rows without a GPX keep `gpx_path`, `gpx_hash`, and `gpx_storage_path` null. Historical placeholders are cleared by the catalog-contract migration when no stored object exists.
- Public RaceBook snapshots and published GPX responses are tagged by race, edition, and event. Race metadata, image, GPX, and structured-content autosaves increment the draft revision without invalidation; publication, restoration, and visibility changes invalidate the narrowest applicable tags.
- Event hubs (2026-11-22): `resolvePublicRaceEventHubSlug` reads `races?select=id,racebook_is_live` for the featured web-public formats only when their edition is mobile-visible, to show « Livret coureur disponible »; it never widens web visibility. Distance, region and month landing pages use `race_date` (or the event mirror) to keep only upcoming formats.
- Public web list and slug reads use the distinct `public-races` tag; reads about one format use its stable race, edition and event tags. Successful organizer/admin mutations invalidate the scope tags, plus `public-races` unless an organizer save leaves the public lists unchanged (2026-12-28, see [public race discovery](../../03-business-rules/public-race-discovery.md#targeted-cache-purge-2026-12-28)); failed mutations do not purge cache state.
- A declarative complete-row check is intentionally deferred until legacy catalog rows have been backfilled. The column-scoped completeness trigger protects new and catalog-relevant writes without blocking unrelated updates to legacy rows.
- Do not set a draft live. The database constraint rejects both course and Racebook visibility.
- Do not broaden `races_insert` for convenience. It is restricted to trusted administrators; organizer writes must remain behind their authorized service routes.
- Organizer membership may author selected module subtrees above the current tier. Never use the public/effective entitlement helper to discard those incoming private drafts.
- Do not use `edition_group_id` as yearly edition membership; use `edition_id`.
- Do not derive Racebook visibility from catalog completion or `is_live`.
- Do not reintroduce `on delete set null` for `edition_id`; confirmed edition deletion must not leave organizer formats detached from every canonical year.
- Do not infer relay participation from ravitos; use `participation_mode` and `race_relay_points`.
- Do not bulk-update slugs without reviewing the read-only audit and using the service-only rename RPC after its migration is deployed.
- Never expose `gpx_storage_path` or raw `organizer_details` from a public client contract. The public route may receive only the server-parsed, bounded GPX preview and allowlisted practical fields.
- The server-filtered supporter-point collection is the mobile authority for showing the runner `Où encourager` sub-tab (organizer `Suivi coureur`); do not hide complete public points again from a separately cached module presentation response.
- Admin thumbnail replacement writes a bounded versioned WebP with long-cache metadata. The reference migration script updates only rows still pointing at the source URL and preserves old Storage objects for rollback.
- Do not add per-format logo/color columns to `races`; all formats in one canonical edition deliberately share the branding projection.
- Do not parse `location_text` into geographic filters. It may describe a start-to-finish route crossing several communes; use the parent event's normalized geography for broad catalog filters.

Trail signature (2026-11-09): the runner RaceBook screen adds presentation only: faint contour lines in the hero derived from the already-loaded course elevation profile (drawn only when the organizer publishes it through `gpxDisplay.showElevationProfile`) and a ridge-line divider inside the course essentials card. It reads and writes no row of this domain and changes no query, payload or analytics event. The hero contours respect the same `organizer_details.gpxDisplay.showElevationProfile` switch as the profile chart, so a hidden profile never leaks through decoration.

Trail signature iteration (2026-11-11): runner presentation only. In-page RaceBook Course, Profile and plan view selectors become trail tabs, map/transport links and the catalog format RaceBook action become signpost buttons, catalog format distance/D+ read as cotes, tab-bar blazes move to the left of the selected icon, the hero contours are lightened and the elevation profile gains a decorative summit flag and iso-line echo. No query, row, payload, navigation target or analytics event changes.


## Mobile presentation

The RaceBook screen (`apps/mobile/app/(app)/race/[id]/racebook.tsx`) renders its last-minute update through `components/racebook/TapeAlertBanner` (orange/white tape strip, 44-point expand toggle) and passes the resolved start time to the plan invitation card; online data loading and writes are unchanged; when the API is unreachable it shows the device copy of the last published RaceBook (see `docs/03-business-rules/mobile-offline-access.md`).

`RaceEventSummaryCard` (catalog race card) shows the RaceBook availability as a `StatusPill` wristband, counts and distances as `Cote`s, the favourite heart on the title line and a « Voir les distances » sign. It draws no course profile (removed on 2026-11-11) and the catalog no longer fetches format profiles. No data contract changes.

Format pickers (`RaceSelector`) use a road-notebook search `Field` and a watch close button; the race data read is unchanged.

The RaceBook Course tab (Tracé, Ravitos, Où encourager) uses `TrailTabs` with `stretch` + `scrollable`: tabs share the full width, the active one on a raised painted wooden plank and the others on flat bare-wood planks. The Livret / plan bib switch is 56 points high (`RACE_WORKSPACE_SWITCH_HEIGHT`).

The RaceBook Course map and profile cards open fullscreen through watch `IconAction`s (labels `racebookMapExpand` / `racebookProfileExpand`) instead of ad-hoc square buttons; behaviour unchanged.

The RaceBook weather alert renders through the same `TapeAlertBanner` as the last-minute message (replacing the former inline alert card); data unchanged.

Sheets and modals use the shared `SheetHeader` (dotted trail handle, slender blaze, title, watch close button) and collapsible groups use `AccordionSection` (km borne with a count or icon, forest trail along the open content); UI only, data and queries unchanged.

The RaceBook Course map and profile cards are drawn without the contour corner (`contours={false}`), keeping the course visuals uncluttered.

The RaceBook hero no longer draws the course contour lines behind its header (the published elevation profile is still shown in the Course tab).

RaceBook onboarding guide cards now float above the RaceBook tab bar, and the post-tour « Envie d'aller plus loin ? » offer waits until the runner has opened two other tabs; « Créer mon plan » is a trail sign on the same creation path as the Course invite. Data and events are unchanged.

The RaceBook onboarding tour only switches tabs, scrolls and highlights zones; it changes no data or visibility. Onboarding refers to the Trail TST seed ids, so they must stay stable.

## Related Docs

- [organizer_import_sessions](organizer-import-sessions.md)
- `race_supporter_points` is a child collection ordered by kilometer against `races.distance_km`. Its separate access coordinates must never be projected back into GPX geometry or format location metadata.
- [race_events](race-events.md)
- [race_event_editions](race-event-editions.md)
- [race_aid_stations](race-aid-stations.md)
- [race_relay_points](race-relay-points.md)
- [race_slug_redirects](race-slug-redirects.md)
- [Schema Overview](../schema-overview.md)

RaceBook course distances, ranges, and D+/D− labels now use a shared localized display formatter. Stored race distance/elevation values and GPX-derived authority are unchanged.

RaceBook polish (2026-11-09): the runner hero keeps the format/event thumbnail but renders it blurred (`blurRadius` 24) under a 90% organizer-primary veil, so no artwork text is readable behind the identity, omits the default `Solo` participation label, appends a `J-N`/`Aujourd'hui` countdown to the date line (hidden after race day), and moves its expanded block up with the collapse so titles never overlap and metrics are never clipped. Runner wording was simplified (`Où encourager`, `Barrière horaire`, `Sac d'allègement`, `Nourriture`, `Relais {n}`, weather-alert and partial-route sentences). Access transport notes turn pasted URLs into labelled buttons (`Réserver ma navette` / `Ouvrir le lien`) and bib pickup addresses without an organizer maps link fall back to a Google Maps search (`lib/racebookTextLinks.ts`). Profile cumulative tiles show `—` until the runner touches the curve. This is runner presentation only: no row, contract or tracking of this domain changes.

Publication checks and partner slots (2026-11-09): pre-publication checks and the Matériel/hébergement partner slots read the built snapshot and their own table only. They do not read, write or change this domain's rows or contracts.

The organizer format form now validates inline without native browser bubbles and uses shared cover, GPX and image file controls; race fields and storage paths are unchanged.

Responsive label/control grouping changes only Organizer presentation; race fields, inheritance, and storage paths are unchanged.

The compact Trace rail and explicit inheritance actions preserve race columns, organizer details, GPX paths, and effective date/location values.

Switch-row presentation preserves the existing race and organizer-details boolean fields.

## Admin audit journal (lot 7)

`app/api/organizer/events/[id]/website-import/route.ts`, `app/api/race-catalog/[id]/thumbnail/route.ts` now export their write handlers through `withAdminAudit` (`apps/web/lib/admin-audit-log.ts`): each successful or server-failed call writes one best-effort line (`catalog.event-import`, `catalog.image`) to the admin action journal ([`admin_audit_log`](./admin-audit-log.md), shown in `/admin/system/audit`). The request and response contracts, the business rules and the schema described here are unchanged.

## Retiring a duplicate format (2026-11-23)

Undated legacy formats that duplicate a dated format are unpublished, not deleted, when a runner plan may reference them: set `is_public = false` and `is_live = false`. `sync_race_web_catalog_visibility` only clears `web_catalog_is_live` when `is_public` is false (with `is_live` alone it keeps the previous value), and `enforce_race_catalog_completeness` turns any updated row without `race_date` into a draft. Add the retired URL to `catalogSlugRedirects` in `apps/web/next.config.mjs`. First case: migration `20261123210000` for the Marathon du Mont-Blanc 90K and 42K legacy formats (the 42K keeps one runner plan; plan access also goes through the live parent event).

Mobile display (2026-11-29): `races.elevation_loss_m` is `numeric not null default 0`, so a format whose descent was never entered reads 0. The Livret coureur hero shows a dash instead of "0 m" when the descent is 0 and the elevation gain is positive (`apps/mobile/lib/racebookElevation.ts`); the stored value is not corrected.

Mobile Matériel tab (2026-11-29, phone review of PR #950): the organizer's general instruction (notes) is shown before the affiliate or partner card, which is always the last block, and the « Envie d'aller plus loin ? » offer is hidden while the « Sac prêt ! » celebration is displayed; the display rules of the offer are unchanged.

## Programme types in the supporter timeline (2026-12-17)

Event `organizer_details.programme[].type` gains `podium` (animation/concert/kids_race/briefing/village/podium/other), accepted by the organizer schema, the programme editor (« Podium »), the assisted import and the supporter-guide payload (`animationType`). In the Livret supporter timeline (web `SupporterGuideView.tsx`, mobile `courses/supporter-guide/[raceId].tsx`), a programme entry is labelled by its own type (Concert, Course enfants, Briefing, Village, Podium, « Programme » for other) instead of a generic « Animation », reminders reuse that label, concerts use a mic icon, and `podium` items use the trophy and sit under the Podiums filter (`guideTimelineKindOf` in `apps/mobile/lib/supporterGuide.ts`). Unknown types fall back to a generic icon and label for older clients. No migration: the type lives in JSON.

## Detail sheet (2026-12-18)

<!-- NEEDS REVIEW: 2026-12-18 — only this section and the sentences about the ravito / transport expansion and the Services rows were updated for the detail sheet; the rest of this doc was not re-read, so last_verified is not bumped. -->

Secondary information and organizer free text open in a bottom sheet instead of an inline collapse: `apps/mobile/components/themed/DetailSheet.tsx` (`DetailSheet`, `DetailSheetRow`, `DetailSheetNote`, `useDetailSheetItem`). Primary information stays visible in the list; a row is pressable (discreet forward chevron) only when it has something more to show. Four lists use it, each with one sheet for the whole list: the Livret supporter Programme (animations with a description or a place; « Y aller » builds a Maps search from the place and the edition town), `RacebookServicesSection` (services with a description; directions / website / call as labelled buttons through the same `onOpenUrl`), `RacebookAidStationsSection` (ravitos with organizer details, replacing the single-open inline expansion) and `RacebookAccessSection` (parking and shuttle rows, replacing the accordions; pasted links stay in the list and in the sheet footer). Both Livrets share the three RaceBook sections. `SupporterGuideTimelineEntry` gains an optional `description` (animation entries only, `schemaVersion` still 1): `parseProgramme()` in `apps/web/lib/supporter-guide.ts` now publishes the organizer's programme description, shown in full on the web Livret supporter and in the mobile sheet. No migration, no organizer editor change, no new analytics event: `racebook aid station opened` and `racebook access detail opened` now fire on each sheet opening. The last ravito viewed remains the target passed to the plan hand-off (`targetAidStationId`), but returning to the Livret no longer reopens it.

## Organizer format editor (2026-12-26)

<!-- NEEDS REVIEW: 2026-12-26 — this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

The organizer format editor shows « comme l’édition » only when `race_date` equals the edition start date; without a stored date, the date field is open. The column is unchanged, see [Organizer Race Management](../../03-business-rules/organizer-race-management.md#organizer-mobile-header-and-touch-targets-2026-12-26).

Public tools race search (2026-12-27): `GET /api/race-estimate/races` returns the formats of the web catalogue that have a distance and a D+. `PublicRace` carries no stored-GPX flag: the planner opens a race without a GPX from these two values. No schema, RLS, visibility or slug change. See [Public Race Discovery](../../03-business-rules/public-race-discovery.md#race-search-of-the-public-tools-2026-12-27).

Day of a cutoff (2026-12-27): the web now reads the day of a cutoff in the existing `organizer_details` JSON: `schedule.finishCutoffDayOffset` of the race, then a maximum time written in `schedule.cutoffNote`. No schema, RLS, visibility or slug change. See [Public Race Discovery](../../03-business-rules/public-race-discovery.md#published-cutoffs-in-the-cutoff-calculator-2026-12-27).

## One source for the GPX and the place (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

| Fact | Read and write | Legacy column | Who fills the legacy column |
| --- | --- | --- | --- |
| Stored GPX | `gpx_storage_path`, `gpx_sha256` | `gpx_path`, `gpx_hash` | Trigger `mirror_race_gpx_legacy_columns`, on insert and when the canonical pair changes |
| Displayed place | `location_text` | `location` | SQL imports (daily catalogue task). `enforce_race_catalog_completeness` copies it to `location_text` when that one is empty, never over a filled value |

- `location` stays in the public search terms, because it often holds the town while `location_text` describes the start. It is never displayed.
- Migration `20261229150000_single_race_gpx_and_location_source.sql` copied the place of the 70 rows that only had `location`, without marking their Livret as modified. Six rows still have a `gpx_path` different from `gpx_storage_path` (both files exist): the canonical one is used, the other is left as is until the GPX changes.
- `is_published` is **not** a visibility flag of the site or the app. Only the owner write policies of `races` and `race_aid_stations` read it, where `false` is required. Do not remove it without rewriting these policies, and do not add a reader.
- No column is dropped. Control script: `supabase/tests/race_single_source_columns_checks.sql`.

## Event cover image formats and layout (2026-12-31)

<!-- NEEDS REVIEW: 2026-12-31 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

The organizer event cover accepts PNG, JPEG, WebP and AVIF and its preview is stacked in the side rail, see [Organizer Race Management](../../03-business-rules/organizer-race-management.md). No change to this document's subject.
