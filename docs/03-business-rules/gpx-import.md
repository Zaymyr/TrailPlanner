---
# Parallel detail reads (2026-12-28): the public course page reads the GPX preview in parallel with the event and edition; preview rules, storage and import are unchanged.
title: GPX Import
# GPX D+/D- recompute (2026-12-21): /admin/system/maintenance gains « Recalculer le D+/D- des GPX » (MaintenancePanel `GpxElevationCard`) on `POST /api/admin/race-catalog/gpx-elevation-recompute` (lib/gpx-elevation-recompute.ts): dry run then real run by batches of 20 races ordered by id, re-parses each private `race-gpx` object with `parseGpx` and patches only `elevation_gain_m` / `elevation_loss_m` when they differ by 1 m or more; real runs are audited (`maintenance.gpx-elevation-recompute`) with previous values; frozen Livret versions and saved plans are untouched.
# GPX elevation hysteresis (2026-12-21): D+ / D- (web `parseGpx` stats, cumulative profile totals, mobile `parseGpxForRaceImport`) now use a 2 m hysteresis from the last retained altitude instead of a per-point 1 m threshold, which dropped every 1 m step of integer-rounded GPX (Openrunner) and under-reported D+ by about a third. Stored values change only on the next GPX import.
scope: business-rule
last_verified: 2026-12-21
# Complete catalogue reads (2026-12-24): PostgREST cuts any response at 1,000 rows, so catalogue lists are read page by page on `id` (`lib/supabase-paged-read.ts`) and sorted in code; `getPublicRaces` throws `PublicRacesUnavailableError` instead of returning a partial or empty list. No schema, RLS or visibility rule changes.
# Organizer field search (2026-12-17): the organizer dashboard gains « Rechercher un paramètre » (button atop the section navigation, Ctrl+K / ⌘K, the shared CommandPalette) that opens the right tab and module after the usual background save, then scrolls to, focuses and highlights the field; editor field wrappers carry `data-organizer-field` anchors (dashboard/field-anchor.ts, field-search-index.ts, field-search-reveal.ts); no data, table, RLS or contract change.
# Supabase outage handling (2026-12-15): public race reads time out after 8 s (GPX 15 s); when Supabase is unreachable or answers 5xx, slug resolution and the course detail throw `PublicRacesUnavailableError` so ISR keeps the last good page instead of caching a 404 or an empty page; the catalogue list was lenient until 2026-12-24.
# Video generator header (2026-11-20): the admin video generator page header now uses the shared generate/publish switch; GPX rules unchanged.
# Assisted legacy conversion (2026-11-15): review controls do not alter GPX parsing, waypoint hydration or persistence.
# Structured access phase (2026-11-15): optional parking and shuttle collections use geocoded locations, bounded notes and edition-day schedules; event inheritance and historical text fallbacks remain intact, while public pages expose summaries only.
# Structured station phase (2026-11-15): optional amenities, supporter access and maximum-stop metadata remain in organizer JSON; runner surfaces prefer them while preserving legacy notes, and planner pauses only warn when they exceed the organizer limit.
# Structured cutoff phase (2026-11-15): optional day offsets make overnight and multi-day aid-station/final cutoffs deterministic; missing offsets preserve the historical clock heuristic, and relay clock columns remain text normalized client-side.
ai_priority: high
# Organizer nav fixes (2026-11-17): Statistiques and Gérer les sections move into the header Actions menu, and sticky/clipping fixes keep the left-nav button and ⋯ menus on screen; presentation only, no data or contract change.
# Organizer UI note (2026-11-13): GPX preview, source file, display switches, and format image use the contextual media rail on wide screens; parsing and persistence are unchanged.
# Loading note (2026-11-13): organizer GPX sidecar loading uses skeletons and does not imply an empty dataset.
# Navigation note (2026-11-13): GPX behavior is unchanged by section-specific organizer icons and wrapped labels.
# Course form note (2026-11-13): localized edition dates and the collapsible mobile media surface do not alter GPX import.
# Mobile note (2026-11-13): opening “Tracé et médias” reveals the unchanged GPX controls.
# Desktop fix (2026-11-13): GPX controls are visible again in the Course rail on desktop; below 900px they open from “Tracé et médias”. Import contract unchanged.
# Fill-flow note (2026-11-13): organizer form ergonomics (ravito services, Enter-to-add, slot undo, sponsor ordering) do not alter stored data or contracts.
related_files:
  - apps/web/app/api/admin/race-catalog/gpx-elevation-recompute/route.ts
  - apps/web/lib/gpx-elevation-recompute.ts
  - apps/web/app/admin/_components/catalog/race-catalog-model.ts
  - apps/web/app/admin/_components/catalog/AddRaceDialog.tsx
  - apps/web/app/admin/_components/catalog/EditRaceDialog.tsx
  - apps/web/app/admin/_components/catalog/TraceDeTrailImportDialog.tsx
  - apps/web/app/admin/_components/catalog/UtmbImportDialog.tsx
  - apps/web/lib/gpx/parseGpx.ts
  - apps/mobile/lib/gpx.ts
  - apps/web/lib/gpx/normalizeImportedWaypoints.ts
  - apps/web/lib/organizer-aid-station-products.ts
  - apps/web/components/gpx/GpxRouteMap.tsx
  - apps/web/components/gpx/GpxRouteMapClient.tsx
  - apps/web/app/courses/_components/RaceRouteExplorer.tsx
  - apps/web/lib/public-race-detail.ts
  - apps/web/lib/public-race-detail.test.ts
  - apps/web/app/courses/_components/PublicElevationProfile.tsx
  - apps/web/app/admin/components/AdminRaceCatalogSection.tsx
  - apps/web/app/admin/video-generator/page.tsx
  - apps/web/app/admin/video-generator/VideoGeneratorStudio.tsx
  - apps/web/app/admin/video-generator/route-animation.ts
  - apps/web/app/api/admin/video-generator/races/[id]/route.ts
  - apps/web/lib/video-generator-race.ts
  - apps/web/lib/video-generator.ts
  - apps/web/app/api/admin/race-catalog/utmb/route.ts
  - apps/web/app/api/admin/race-catalog/tracedetrail/route.ts
  - apps/web/app/api/admin/race-catalog/tracedetrail/route.test.ts
  - apps/web/app/api/admin/race-catalog/tracedetrail/importer.test.ts
  - apps/web/app/api/internal/race-catalog/tracedetrail/enrich/route.ts
  - apps/web/app/api/internal/race-catalog/tracedetrail/enrich/route.test.ts
  - apps/web/app/api/cron/tracedetrail-catalog-enrichment/route.ts
  - apps/web/app/api/cron/tracedetrail-catalog-enrichment/route.test.ts
  - apps/web/lib/tracedetrail-gpx-enrichment.ts
  - apps/web/lib/tracedetrail-gpx-enrichment.test.ts
  - apps/web/lib/tracedetrail-race-import.ts
  - apps/web/app/api/plans/route.ts
  - apps/web/app/api/plans/from-catalog/route.ts
  - apps/web/app/api/plans/from-catalog/route.test.ts
  - apps/web/app/api/organizer/races/[id]/gpx/route.ts
  - apps/web/app/api/organizer/races/[id]/gpx/route.test.ts
  - apps/web/app/organizer/_components/OrganizerDashboard.tsx
  - apps/web/app/api/organizer/editions/[id]/route.ts
  - apps/web/lib/organizer-website-import.ts
  - apps/web/lib/organizer-import-engine.ts
  - apps/web/lib/organizer-import-workflow.ts
  - apps/web/app/organizer/_components/dashboard/helpers.ts
  - apps/web/app/organizer/_components/dashboard/helpers.test.ts
  - apps/web/app/organizer/_components/dashboard/event-format-editors.tsx
  - apps/web/app/api/race-catalog/route.ts
  - supabase/migrations/20260928090816_correct_bibracte_ultra_druides_aid_stations.sql
related_tables:
  - races
  - race_aid_stations
  - race_plans
  - race_aid_station_products
---

# GPX Import

The runner page and public course bridge changes do not alter GPX parsing or storage. Segment derivation now ignores non-increasing checkpoint distances after import to avoid duplicate zero-length arrivals.

Assisted organizer import is no longer a Signature feature since 2026-12-02: every organizer of the event may run it, within three analyses per account and rolling 24 hours (admins exempt), and the dashboard no longer shows a contact e-mail instead. GPX files it finds are still applied only through the reviewed, signed field selection.

The shared course-point editor now waits for active-race sidecars before enabling ravito/supporter edits or autosave, and same-race format refreshes preserve the loaded collections. This protection changes no GPX parsing, interpolation, or waypoint-import rule.

Organizer equipment and bib-pickup presentation is now glanceable, and public detail can show additive third-party pickup conditions. These changes do not alter GPX parsing, storage, hashing, simplification, preview metrics, route caching, or aid-station projection.

Adding a format starts from event-level defaults with blank numeric inputs and never reuses the active format's GPX, image, or course metrics. GPX selection remains an explicit action in the new format form.

The format editor is presented as one linear column so the optional GPX, editable metrics, inherited date/location, optional website, and image no longer compete with a sticky side rail. GPX parsing and metric precedence are unchanged.

The Organizer `Suivi coureur` editor may reuse the loaded GPX preview to interpolate an access coordinate at a supporter point's course kilometer. This is an authoring aid: it persists the resulting latitude/longitude and does not alter the source GPX. If the trace cannot cover the requested kilometer, the point stays an incomplete draft until a separate access address is selected or a usable GPX is provided.

> Terminologie : les textes français destinés aux utilisateurs emploient **Livret coureur** et les textes anglais **Race Book**. Les identifiants techniques stables — routes, événements analytics, objets de base de données et valeurs historiques — conservent `racebook`.

The Organizer form kit may present GPX-related additions as local drafts and field warnings. This is authoring UI only: upload, replacement and deletion still use the existing membership-checked routes and parser contracts.

## Purpose

This document describes how GPX files are parsed, stored, and converted into races, plans, elevation profiles, and aid stations. The parser source of truth is `apps/web/lib/gpx/parseGpx.ts`.

## Key Concepts

- GPX point: track, route, or waypoint coordinate.
- Point source: parser mode `track`, `route`, or `waypoint`.
- Waypoint normalization: mapping GPX waypoints to start, finish, and aid stations.
- Race GPX: source object stored in `race-gpx`.
- Plan GPX: copied object stored in `plan-gpx`.

## Parser Behavior

`parseGpx`:

- removes BOM and null bytes;
- rejects empty files;
- rejects KML and TCX with dedicated error codes;
- rejects HTML/non-GPX content;
- parses `trkpt` first, then `rtept`, then `wpt` as a fallback;
- validates latitude and longitude ranges;
- unwraps CDATA sections used by some GPX producers for track, waypoint, and description text;
- computes cumulative distance with haversine distance;
- computes elevation gain/loss with a 2 m hysteresis (`ELEVATION_HYSTERESIS_M`): an altitude change counts only once it is at least 2 m away from the last retained altitude, so integer-rounded 1 m steps add up while GPS jitter is filtered. `buildCumulativeElevationTotals` uses the same accumulator, so the profile cumulative D+ at the finish equals the stored `elevation_gain_m`;
- returns bounds, min/max altitude, start coordinate, waypoints, and point source.

The parser does not use a DOM/XML parser; it uses regex-based extraction tuned to GPX envelope and point tags.

## Waypoint Normalization

`normalizeImportedWaypoints`:

- maps GPX waypoints to nearest track distances;
- recognizes start names such as `start`, `depart`, `departure`;
- recognizes finish names such as `finish`, `arrivee`, `arrival`, `arrive`, `end`;
- excludes waypoints near start/finish from aid stations;
- removes duplicate aid stations by normalized name and close distance;
- returns start name, finish name, and sorted aid stations.

## Admin Catalog Import

`apps/web/app/api/race-catalog/route.ts`:

1. Requires bearer token and admin user.
2. Accepts multipart form data with GPX.
3. Optionally creates a draft `race_events` row unless the admin explicitly marks it live.
4. Uploads GPX into private `race-gpx`.
5. Optionally decodes the image, bounds it to 1024 px, converts it to WebP, and uploads the versioned object into public `race-images` with one-year cache metadata.
6. Inserts a public `races` row that stays draft (`is_live = false`) by default unless the admin explicitly marks it live, initializing `edition_group_id` from the new race id and `series_name` from its name.
7. Inserts `race_aid_stations` from manual stations or normalized GPX waypoints.

Slug generation (2026-11-25): `buildSlug` (this route and the UTMB and Trace de Trail admin imports) strips accents (NFD) before replacing every non `[a-z0-9]` run with a hyphen, so « Païens » gives `paiens`, not `pa-ens`. A slug that is not accent-stripped turns every accented letter into a hyphen; three such public slugs were renamed by migration `20261125090000_fix_accent_stripped_race_slugs.sql` (old URLs redirect). No GPX, import or persistence rule changes.

The Trace de Trail admin adapter first tries the official download with the credentials supplied for the current dialog, then retries the public download endpoint. When both downloads remain protected but the public trace page already exposes its route geometry, it rebuilds an importable GPX from that embedded geometry. The admin preview identifies this result as `embedded`. From the same reviewed preview, the admin can either create the catalog race or download the recovered GPX directly; the download action does not create a `race_events`/`races` row and does not upload anything to Supabase Storage.

The admin route accepts an `enrich` action for an existing `raceId`, and the dedicated server-to-server route accepts up to 50 race ids with one result per format. Both delegate to the same server-only enrichment function. Every server-to-server result has an explicit `imported`, `unchanged`, or `error` status. That function requires the stored provider to be Trace de Trail and a non-null `trace_id`, rebuilds the canonical provider URL from that id, and rejects a downloaded id mismatch. Enrichment requires the genuine official GPX (`public` or `authenticated` access mode); embedded page geometry remains available to preview/download/create flows but is rejected here.

A successful run writes a new versioned object under the existing format's `catalog/{raceId}/` prefix, downloads that object back to verify its SHA-256, and updates only the trace provider/id, source URL, GPX path/hash aliases, and parsed bounds/start/altitude metadata. It then verifies the referenced object again. A missing or mismatched object fails the operation and restores the previous GPX metadata when the database update already occurred. The operation never creates or renames an event or format, changes official distance/D+/D- labels, publication/commercial fields, replaces existing ravitos, or mutates saved plans. Re-running with the same stored SHA-256 is a no-op only after the existing Storage object and its content hash have been verified.

The admin format editor may pass one-shot provider credentials. Automated callers use `POST /api/internal/race-catalog/tracedetrail/enrich` with the dedicated `TRACEDETRAIL_ENRICHMENT_SECRET` bearer secret; optional provider credentials come only from the server-side `TRACEDETRAIL_LOGIN` and `TRACEDETRAIL_PASSWORD` deployment variables. The route never accepts or returns a Supabase service-role key.

The daily route `/api/cron/tracedetrail-catalog-enrichment` (pg_cron + pg_net, 03:47 UTC) authenticates the scheduler with `CRON_SECRET`, then calls that existing internal POST route over HTTP with the separate enrichment secret. It does not call the enrichment library directly or bypass the internal route authentication. Its reviewed allowlist contains only the six 2027 Trace des Maquisards formats and the four 2027 Trail de la Galinette formats already carrying a `trace_id` (download permission checked on their Trace de Trail pages on 2026-11-18; the Trail Hivernal des Coursières traces are excluded because their organizer disables the GPX download); broad discovery of every Trace de Trail row is deliberately disabled. Expanding the allowlist requires confirming that the organizer permits the official GPX download. Embedded-only/forbidden downloads remain errors before any Storage or database write. Successful and unchanged results both include a verified Storage object.

New Trace de Trail catalog races initialize `edition_group_id` with their own race id and `series_name` with the imported course name. These values are required by the edition-group schema even for the first edition of a format.

## Runner GPX import retirement

Runner-owned private race import is retired. Mobile no longer offers document picking or preview for race creation, `POST /api/races` returns `410 Gone`, and authenticated runner inserts into `races` are denied by RLS. Admin catalog imports and organizer GPX replacement remain the supported authoring paths.

## Catalog Plan Import

Catalog-derived plans remain reusable course facts, but, when runner monetisation is enabled, creation requires an identified runner profile and persisted detailed edits require the plan's paid access decision. This does not change GPX parsing or organizer source visibility.

`apps/web/app/api/plans/from-catalog/route.ts`:

1. Requires bearer token.
2. Checks entitlements and plan limits.
3. Applies a 90-second idempotency guard for recent imports of the same race. An existing plan for the race is returned as `{ plan }`; only a newly inserted plan answers `{ plan, created: true }` (status 200 either way, the concurrent-insert fallback also omits the flag).
4. Loads a live `races` row and its `race_aid_stations`.
5. Downloads source GPX from `race-gpx`.
6. Parses GPX and builds elevation profile.
7. Copies GPX to `plan-gpx`, falling back to upload when Supabase copy fails.
8. Creates `race_plans` with `race_id`, `catalog_race_updated_at_at_import`, `plan_gpx_path`, and `plan_course_stats`.
9. Copies source station service flags into `planner_values.aidStations` as `waterRefill`, `solidRefill`, and `assistanceAllowed`.
10. Stores source station ids as `sourceAidStationId` when available so planner product suggestions can match by id before falling back to `name|km`.
11. Stores organizer ravito product suggestions in `planner_values.organizerAidStationProducts` as a fallback snapshot when source station-product links exist. Saved plans linked to `race_id` later receive current source suggestions through `/api/plans` GET.

## Public Course Preview

The public `/courses/[slug]` detail loader can read a private `race-gpx` object only from the server and only after independently confirming `races.web_catalog_is_live`, `races.is_public`, and optional parent-event liveness. Mobile format/edition visibility does not remove an already published web preview. It parses through the same `parseGpx` source of truth and sends the browser a bounded route/elevation DTO of about 600 points. The Storage path and GPX source content are never serialized, and the page exposes no GPX download button. Detail visibility, public entitlement/module settings, and route ISR use the shared 15-minute public-race window, while the raw multi-megabyte GPX fetch uses a one-year persistent data-cache entry because replacement uploads always use a new versioned path. Private Organizer loaders remain uncached and are not reused by this ISR path.

The event-edition page reuses only the sanitized common practical projection. It neither reads nor serializes a format GPX; maps and elevation profiles remain scoped to `/courses/[slug]`.

Admin catalog creation and metadata/image/ravito updates invalidate public catalog data after persistence. Raw GPX bytes keep their immutable-path one-year cache; a GPX replacement uses a new path rather than purging or overwriting the previous object cache entry.

Route geometry remains usable when elevation tags are absent, but the elevation profile is omitted rather than inventing zero-altitude data. Missing objects and parse failures return no preview without blocking the remaining public course facts.

Public station markers on the route and profile consume only the web summary projection (name and kilometer for positioning). Detailed station altitude and cumulative elevation stay behind the effective Livret module and are never replaced with a fabricated zero when the public summary is the only available level.

## Organizer GPX Replacement

`apps/web/app/api/organizer/races/[id]/gpx/route.ts` `PUT`:

1. Requires bearer token and an active organizer membership for the parent event.
2. Accepts multipart GPX upload.
3. Parses and validates GPX with the shared parser.
4. Uploads/replaces the source object in `race-gpx`.
5. Updates the source `races` row with GPX path/hash and parsed course stats. A successful parse clears the `distance_km` missing marker and also clears the legacy `elevation_gain_m` marker when the trace contains elevation points; new drafts still use the narrower current catalog minimum.
6. Returns parsed stats, detected waypoint ravitos, and a dashboard-only elevation profile.
7. The organizer elevation profile payload now also carries cumulative D+ and D- totals at each sampled profile point so the ravito editor can auto-fill per-station cumulative values from the GPX trace without manual re-entry.
7. Creates source `race_aid_stations` from normalized waypoints only when the format has no existing stations; service flags default to enabled.

`GET` on the same route requires the same organizer access, reads the existing private source GPX, reparses it, and returns the same preview payload without adding a `races.elevation_profile` column.

`DELETE` requires the same organizer access and an existing source path. It first clears the GPX path/hash, bounds, start coordinate, and altitude extrema on the race, disables both RaceBook GPX visuals, invalidates the RaceBook cache, then removes the private `race-gpx` object. It deliberately preserves distance, D+/D-, existing `race_aid_stations`, and saved-plan snapshots. A Storage cleanup failure is logged after the database reference has been removed so an orphaned private object can never keep the deleted GPX visible to runners.

Existing saved plans are not rewritten after organizer GPX replacement. They keep their copied `plan-gpx` object, `elevation_profile` and `planner_values`.

For a brand-new organizer format, the add-format dashboard also uses the shared parser client-side as soon as a GPX file is selected. That preview step pre-fills distance, elevation gain, and elevation loss before the race row exists, while the format date inherits the selected canonical edition and the effective event location is persisted unless an explicit override is enabled. The visible official-source field is independent from GPX and is required by the catalog minimum. After the format is created with its `edition_id`, the pending file is uploaded through the existing GPX route so the same stats are persisted and eligible waypoint ravitos can be created.

Creating an empty yearly edition from the organizer dialog does not create or copy a GPX. GPX cloning occurs only when the organizer keeps edition duplication enabled; a later format added to an empty edition follows the normal pending-file upload flow above.

Confirmed edition deletion cascades its format rows in the database, then the membership-checked edition route removes each deleted format's private `race-gpx` object and public format image. Saved plans retain their copied plan GPX snapshots and lose only the source `race_id` link.

For an existing format, a successful replacement also copies the exact returned parser values back into the active distance, D+, and D- form fields before and after the event refresh. The refresh keeps the format's edition year selected, so a stable race id does not leave the client form showing stale pre-import metrics while the `races` row already contains the new values.

The organizer information-import review distinguishes a genuinely importable GPX from provider-backed metrics that have no recoverable file. Distance/D+/D- and GPX availability become separate source claims. A GPX can corroborate or supply metrics only after its format identity is unambiguous; distance proximity by itself must not attach an anonymous trace to a named candidate across pages. Additional official URLs and automatically discovered same-origin text PDFs are classified as evidence sources rather than asserted GPX ownership, so a route or kilometer mention from registration, results, logistics, a regulation, or another incompatible role cannot establish GPX ownership. A confirmed format may remain an incomplete draft without any GPX.

Uploading a GPX later through Organizer can fill distance and elevation from parsed geometry. Only distance belongs to the catalog minimum; elevation and the GPX itself remain optional. If no catalog-required marker remains, the course becomes complete but stays private for the organizer until the explicit Public transition publishes both the course and RaceBook.

The preview hash includes the SHA-256 digest of each recoverable GPX payload, not only its URL or parsed metrics. Apply can therefore accept a GPX only through its selected claim/proposal in the reviewed snapshot. Existing GPX files remain untouched unless that exact field is selected.

The organizer-side runner preview has been removed, but the GPX map and elevation profile remain inside the always-expanded `Course` editor because they validate the uploaded source file and drive ravito interpolation.

The same editor stores `organizer_details.gpxDisplay.showRoute` and `showElevationProfile` per format. Both are backward-compatible `true` defaults. `allowDownload` (default `false`) lets the organizer offer the source GPX as a public download (`GET /api/race-catalog/[id]/gpx/download`). These switches independently hide the mobile RaceBook map and elevation profile without deleting the source GPX, changing parsed metrics, or hiding the Organizer validation previews.

When a source GPX exists, the editor also exposes a confirmed delete action. Successful deletion removes the Organizer map/profile previews immediately and turns both RaceBook display preferences off; importing a later GPX remains an explicit organizer action.

Published RaceBook branding may recolor the mobile route and elevation-profile strokes through validated design-system colors. It never rewrites GPX content, computed metrics, Storage paths, or organizer import previews.

## Admin 3D Course Viewer

The admin-only studio (`/admin/content/studio`, client `VideoGeneratorStudio.tsx`; the former `/admin/video-generator` URL redirects there) reads both draft and published formats after trusted `app_metadata` authorization. Its detail route (loader `loadVideoGeneratorDetail` in `apps/web/lib/video-generator-race.ts`, also used server-side by the automatic reel pipeline, which never sends the GPX anywhere) downloads the private source object server-side, reuses `parseGpx`, and sends the browser only ordered point/elevation/distance DTOs and bounds. It never returns the Storage path, raw XML or a signed object URL. The DTO also carries the edition year parsed from `races.race_date` (null when absent or invalid) for the video title. Browser-side pacing and the elevation profile are derived from the same sampled GPX distances and elevations; aid stations stay positioned by `race_aid_stations.km` only, and their services (water, food, assistance, life base, drop bag, cutoff) come from the station row and its parsed organizer details, never from GPX waypoints. The page also hands the admin session token to the viewer so its narration routes (script and voice) authenticate like the detail route; climbs and descents for the narration are detected from the same sampled elevations. The start place shown and narrated is the first part of the organizer address ("Musée de Bibracte" rather than the full postal address), at most 48 characters. The race date and start time also feed an approximate race clock (classic pace from the sampled GPX distance and elevation, adjusted to station cutoffs) used only for the video day/night look; the chase camera distance follows the flyover speed along the same sampled path, and a told climb is framed whole from the sampled points between its foot and its top; the camera looks down at 54° from 4.5 to 20 km back so whole sections remain visible, and aid station icons sit on the interpolated route point at their kilometre; the camera aims at the mean of the sampled route points the runner covers within ±6 s. A told climb is framed from high above at about 1.5 times its length. The page lays the race column, the preview and a wider settings column side by side.

Unlike the public bounded preview and Organizer's sampled elevation payload, this internal viewer preserves every parsed point for a future camera path. The Mapbox GeoJSON source owns render-time optimization. Aid stations continue to be source kilometer facts: the viewer projects each one to the nearest cumulative-distance GPX point without persisting inferred coordinates.

The viewer is read-only. Missing GPX is an explicit empty state and neither parsing nor camera navigation changes race metrics, stations, publication state or Storage objects.

The animation engine derives a separate, regularly spaced camera path from cumulative GPX distance and caps it at 2,500 samples. The displayed GeoJSON still contains every original ordered point. Missing camera elevation is interpolated from valid GPX elevations, then completed from loaded Mapbox terrain when necessary; neither result is persisted or written back to the GPX.

Playback, progressive route reveal, and the 9:16/16:9 switch are presentation-only. Seeking calculates the camera and runner marker directly from elapsed time and cumulative distance, while compatibility satellite and Standard Satellite reuse the same complete DTO, projected aid stations and persisted race metrics.

## Gotchas

- The public `GET /api/race-catalog` (planner race picker, anon key, `is_live=eq.true`) also returns `event_id`, `race_date` and the embedded parent event `race_events(id,name,location,race_date,thumbnail_url)` (null when the race has no event or the anon key cannot read it). The change is additive: existing fields and the `search` parameter are unchanged, and the write handlers are untouched. The picker groups formats by that event and keeps only the latest edition of a format name repeated in the same event.
- Organizer GPX deletion now uses the shared accessible confirmation dialog; storage deletion and retained race metrics follow the existing API contract.

- Admin catalog copy may use typographic French apostrophes to remain JSX-lint safe; this presentation detail must not alter GPX parsing, upload, or publication behavior.
- Never overwrite or reuse a public race's existing `gpx_storage_path`: the public detail loader relies on versioned replacement paths to cache raw GPX bytes durably without serving an old trace.
- A legacy `elevation_gain_m` missing marker is cleared when the parsed trace contains elevation samples, even if the computed gain is zero; do not use a positive-gain test as a proxy for elevation availability.

- Organizer official-product overlays are capability-gated separately from GPX/ravito import. Non-Pro formats keep their route and stations but expose no official-product overlay.
- A dated event format must have a canonical `edition_id`. The database assignment trigger creates or reuses the matching event/year edition for service-side catalog/import inserts; GPX parsing itself must not infer the commercial checkout target.

- GPX parse errors have specific codes. Preserve them when adding UI messaging.
- GPX waypoint labels may be wrapped in XML CDATA. Keep the wrapper out of parsed names and descriptions so Organizer previews and imported station labels show only the source text.
- Do not assume every generic waypoint is a ravito. The Bibracte Ultra des Druides source GPX mixes unlabeled course POIs and summit-area points; its targeted data correction uses the organizer profile's ten food-station markers plus its distinct Saint-Prix water point, and preserves the remaining waypoints as route-only source data.
- Do not reintroduce runner GPX creation through a direct Supabase insert or a generic API route; race authoring belongs to the admin catalog and organizer workflows.
- Keep `GPX récupéré` tied to importable GPX content, not only to reliable provider metrics; some adapters can know distance/elevation without returning a file.
- Never merge a distance-only GPX detection into a named format automatically. Preserve it as a separate candidate until identity is confirmed.
- Do not let a general-page embedded GPX suppress named candidates from other official sources. In the current two-pass workflow, `additionalUrls` are classified evidence pages; only the legacy one-pass `formatUrls` mode treats supplied pages as authoritative format pages.
- The organizer roadbook workflow is not a GPX upload. Its PDF/image selection permits up to 25 MB per file through temporary private Storage; apply, cancel, or expiry cleanup deletes each object. Larger route files continue to use the dedicated GPX route.
- The assisted import reads roadbooks and may apply a GPX found on the sources (re-fetched through `safe-fetch.ts` only when a GPX is applied); it does not change GPX ownership or bypass the dedicated organizer GPX route.
- The mobile parser now exposes preview points for UI route sketches. Keep those points aligned with the same parsed distance accumulation used for distance, D+, and D- so the preview does not disagree with the imported stats.
- Keep GPX preview accessibility presentation-only. Modal focus semantics, headings, touch targets, and dismissal behavior must not parse again, mutate preview points, upload a file, or confirm an import.
- Organizer GPX preview sampling now drives ravito cumulative D+ / D- autofill. If the sampling contract changes, keep the client interpolation logic aligned so organizer km edits still recompute stable cumulative values.
- RaceBook GPX display preferences are presentation-only. Never use them to skip parsing, erase Storage objects, clear course metrics, or disable ravito interpolation.
- The organizer Ravitos module mixes GPX-derived station rows with race-level start/finish schedule fields. Its save routing must persist the race details before the aid-station rows; the aid-station route cannot store `races.organizer_details.schedule`.
- The shared organizer dashboard helper also normalizes unambiguous legacy departure clocks for the native time input. That form-only normalization must not alter GPX metrics, preview geometry, station interpolation, or save ordering.
- Drafting several section switches in the Organizer chooser does not parse, upload, or reload GPX data; only the single successful module-settings save changes whether GPX-adjacent module UI is shown.
- The default-enabled `supporter_points` module is labelled **Suivi coureur**. Loading its organizer sidecar when a legacy settings payload has no explicit key must not parse, alter, or derive GPX geometry.
- The Organizer spotlight guide highlights only the active editor header, not the complete potentially oversized editor. This remains presentation-only and never parses, uploads, replaces, or reloads a GPX.
- Separating edition-common and per-format switches in that chooser does not change GPX ownership: route geometry and its related controls remain attached to the targeted format.
- Race-scoped autosave also includes format-specific bib-pickup, equipment, and access overrides; keep that metadata in the shared race-details save set when changing GPX or ravito navigation behavior.
- Organizer tab navigation is immediate, so late GPX preview responses must verify that their requested race is still active before replacing the current preview or station interpolation context.
- A masked format remains selectable in the authorized Organizer workspace so its GPX can still be maintained. Its grey `Course masquée pour le public` cue changes no GPX object, metric, Storage permission, or runner visibility.
- Route points can be used when track points are absent.
- Waypoint-only files produce a `waypoint` point source and limited route geometry.
- Do not delete source race aid stations without checking plan linkage once the linkage schema is verified.
- Catalog GPX and plan GPX live in different buckets.
- Edition deletion removes source GPX objects only after the database transaction succeeds; never delete saved `plan-gpx` snapshots with the source edition.
- Cloned editions may share a format thumbnail URL. Before deleting a `race-images` object, the edition route checks whether another remaining format still references that exact public URL.
- A Trace de Trail GPX rebuilt from page geometry is not guaranteed to preserve every metadata field from the provider's original file.
- Existing-format Trace de Trail enrichment must preserve official course labels and child records. Do not reuse the create-import branch or let a provider download recreate events, formats, or ravitos.
- Do not replace the scheduled Trace de Trail allowlist with an automatic query over every row carrying a `trace_id`; organizer download permission must be reviewed before a format enters automation.
- Organizer GPX replacement updates source race data only; saved plans remain snapshots.
- Keep the active organizer form synchronized from the successful GPX response; reloading the event alone does not rerun race-form initialization when the active race id is unchanged.
- Organizer GPX waypoint import is safe-mode only: detected waypoints do not replace existing source stations, because replacing rows would break station ids and product links.
- Source station service flags affect new catalog imports only; existing saved plans keep their previous `planner_values`. Organizer station-product links are the exception at response time: plans with `race_id` can receive current product suggestions from `/api/plans` without rewriting the saved plan row.
- Imported or manually added source aid stations do not count as published organizer mobile content by themselves; the mobile Racebook gate still needs explicit organizer details.
- The organizer notification selector may target a live format after its GPX or metadata work is complete, but notification scope does not parse, copy, or mutate GPX data.
- An incomplete GPX or unsaved GPX-related draft on one format must not block the publication switch of another complete format; foreground persistence is required only for the switched format.
- Once an edition already has Essential or above, higher-tier GPX-adjacent drafts must not reopen checkout during bulk publication; they remain stored and are filtered from runner output by the active tier.
- Removing a sent organizer announcement from public history also leaves GPX files, parsed metrics, and ravito interpolation state unchanged.
- Editing or publicly projecting the event-level website for the catalog registration CTA does not change GPX parsing, storage, preview points, or format metrics; standalone CTA fallback to `races.external_site_url` is presentation-only too.
- Public course visualization must remain a server-parsed preview. Do not expose a signed/private GPX URL, raw file contents, or a download action from the SEO page.
- The admin 3D viewer may keep the full parsed point set because it is authenticated and internal, but its API must still omit the source Storage path and raw GPX.
- Keep automatic camera sampling separate from source geometry. Never save interpolated elevation, terrain queries, progress points or smoothed camera coordinates as race or GPX data.
- Keep edition accent application presentation-only; GPX parsing and distance/elevation calculations must remain color-independent.

## Related Docs

Moving a format between Masqué, Privé, and Public changes neither its GPX object nor parsed metrics; preview and runner publication reuse the same trace. A failed Public transition under an already-active organizer offer remains an operational error rather than reopening checkout.



Supporter-point `km` values may position the runner conceptually along the format, but GPX import never creates supporter points and never treats their access coordinates as course geometry. The organizer labels this default-enabled Essential module **Suivi coureur**; replacing a GPX preserves the collection, and the organizer must review any kilometer that no longer fits the updated distance.

Replacing an organizer GPX changes only the draft revision. The runner RaceBook keeps using the Storage path retained by its current immutable publication through `/api/racebook-gpx`; catalog and plan creation continue to use the current source GPX. Publishing or restoring a version atomically changes the RaceBook GPX reference. A script that replaces a Storage object in place keeps the same path, so the Livret picks it up only after the hourly revalidation of the `/api/racebook-gpx` Storage read; prefer a new path plus a republication.

When that source path differs from the current snapshot, the per-format publication confirmation lists `Fichier GPX`; merely opening the confirmation or history menu never reads, replaces, or deletes the object.

- [race_aid_stations](../02-database/tables/race-aid-stations.md)
- [plan_aid_stations](../02-database/tables/plan-aid-stations.md)
- [Plan Storage](plan-storage.md)
- [Organizer Race Management](organizer-race-management.md)
- [Infrastructure](../01-architecture/infrastructure.md)
- [Mapbox 3D Admin Course Viewer](../05-integrations/mapbox-3d.md)

Background reel renders replay the parsed GPX points saved in the composition snapshot; they never re-read or re-parse the stored GPX.

The admin reel animation (`route-animation.ts`) no longer computes a slope framing shot: the camera stays on the chase pose while a climb is told. Route sampling and interpolation rules are unchanged. The chase pose takes an optional tilted pitch (`getChaseCameraPose`, 60° from the vertical, the camera stepping back before it rises above the terrain); `camera-framing.ts` projects the runner and the sampled route up to 2 km ahead through a pose, read-only: GPX points, elevations and distances are never modified.

The admin reel page also passes the shortened organizer start place (`startPlace`) to the generator for the start label on the map; it reads the existing `start_location` only.

The reel hook (2026-11-19) flies the hardest climb detected from the same sampled elevations (`findHardestClimb`, the highlights score) for its first 2.4 s; the detail route additionally returns the event `short_name`. The admin catalog event dialog edits that name only; GPX parsing, sampling and Storage are unchanged.

The video generator format picker labels each format "GPX" or "sans GPX" from the catalog `gpx_storage_path`; it reads no GPX until the format is opened.

Publication checks and partner slots (2026-11-09): pre-publication checks and the Matériel/hébergement partner slots read the built snapshot and their own table only. They do not read, write or change this domain's rows or contracts.

The organizer GPX input now uses the shared file field with a visible filename, replacement and confirmed removal; parsing, metrics and snapshot behavior are unchanged.

The three-column Organizer workspace moves Course/GPX navigation and completion guidance around the editor without changing GPX parsing, replacement, metrics, or publication snapshots.

Responsive field grouping changes only the Course/GPX form hierarchy; validation and GPX behavior remain unchanged.

Course/GPX now groups the compact route map, altitude profile, GPX file, display settings, and format image in one 250 px visual rail. Date/location inheritance uses explicit change/restore actions; parsing, upload, deletion confirmation, and metrics stay unchanged.

GPX route/profile visibility now uses the shared Organizer switch row without changing the stored `gpxDisplay` flags.

Terrain-style section headers do not change GPX import or publication behavior.

The admin « GPX à traiter » list (« Qualité des données » of `/admin/catalog/races?vue=qualite` since lot 1 of the admin console) links each race to `/admin/catalog/races?course=<races.id>`, which opens its edit dialog in the catalog to upload the GPX.

Admin console (2026-11-23, lot 4): the `/organizer` dashboard lost its admin-only « Offrir une offre partenaire » buttons (replaced by a link to `/admin/organizers?edition=<id>`); GPX import, course editing and their permissions are unchanged.

Admin console (2026-11-23, lot 5): `AdminRaceCatalogSection` was split without behaviour change: list grouped by event (`RaceCatalogList`), manual creation with GPX parsing (`AddRaceDialog`), UTMB and Trace de Trail imports (`UtmbImportDialog`, `TraceDeTrailImportDialog` with the shared session of `useTraceDeTrailCredentials`, also used by the « Importer » GPX re-import of the race edit dialog), race edit with GPX, aid stations and image (`EditRaceDialog`), event edit (`EditEventDialog`), pure helpers in `race-catalog-model.ts` (tested). Same routes, payloads, messages; `?course=<races.id>` still opens the race edit dialog.

## Admin audit journal (lot 7)

`app/api/admin/race-catalog/tracedetrail/route.ts`, `app/api/admin/race-catalog/utmb/route.ts`, `app/api/race-catalog/route.ts` now export their write handlers through `withAdminAudit` (`apps/web/lib/admin-audit-log.ts`): each successful or server-failed call writes one best-effort line (`catalog.gpx`, `catalog.race-import`, `catalog.race-create`) to the admin action journal ([`admin_audit_log`](../02-database/tables/admin-audit-log.md), shown in `/admin/system/audit`). The request and response contracts, the business rules and the schema described here are unchanged.
Partner report note (2026-11-22): the Organizer dashboard adds a « Rapport partenaires » card under the Sponsors editor and the /organisateurs Signature card lists « Rapport partenaires »; neither touches this document's domain, data or contracts.


## Course terrain touch (2026-11-26)

`OrganizerDashboard.tsx` mounts the display-only `CourseTerrainBlock` under the format GPX panel (terrain correction through `/api/organizer/races/<raceId>/terrain`). No change to this document's subject; see [Organizer Race Management](organizer-race-management.md#course-terrain-correction-2026-11-26).

## Course terrain on the public profile (2026-11-26)

`PublicElevationProfile` gained an optional `footer` slot, used by the public race page to show the display-only OpenStreetMap terrain band inside the profile card. The elevation profile still reads the same downsampled GPX preview; no GPX import, storage or geometry rule changes.

## Programme editor touch (2026-12-17)

`OrganizerDashboard.tsx` mounts the new `ProgrammeEditor` at the top of the event Services module and adds `programme` to the event change list. No change to this document's subject.

## Recomputing stored D+ / D- from existing GPX

When a format has a GPX, the GPX D+ / D- wins over a typed value. After a change of the elevation rule, `/admin/system/maintenance` → « Recalculer le D+/D- des GPX » (`POST /api/admin/race-catalog/gpx-elevation-recompute`, admin only) re-reads every `races.gpx_storage_path` object and rewrites `elevation_gain_m` / `elevation_loss_m` with the current `parseGpx` stats. Rows whose values differ by less than 1 m, and GPX without any elevation sample, are left untouched; `gpx_path`-only legacy rows (placeholders) are ignored. It runs a dry run first, then real batches of 20 ordered by race id (`afterId` cursor). Each real batch that changes something writes one admin audit line holding the previous and new values, which is the way back. Frozen Livret publications and saved plans keep their snapshot values.

Visitor planner catalog course (2026-12-21): the guest planner loads `GET /api/race-catalog/[id]/course` (distance, D+, elevation profile and waypoint aid stations parsed server-side, no coordinates) instead of the raw GPX; the raw `GET /api/race-catalog/[id]/gpx` answers 404 unless `organizer_details.gpxDisplay.allowDownload` is `true`. `POST /api/plans/from-catalog` is unchanged (it now imports `mapWaypointsToAidStations` from `lib/race-gpx-course.ts`).

## Organizer dashboard loading and saving (2026-12-24)

<!-- NEEDS REVIEW: 2026-12-24 — this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

The dashboard and its event-detail read were reorganized (same requests, permissions and fields), see [Organizer Race Management](../03-business-rules/organizer-race-management.md#data-safety-of-the-dashboard-saves-2026-12-24). No change to this document's subject.

## Organizer accessibility fixes (2026-12-26)

<!-- NEEDS REVIEW: 2026-12-26 — this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

Presentation only (loading and error states, field labels, contrast), see [Organizer Race Management](organizer-race-management.md#loading-states-and-field-labels-2026-12-26). No change to this document's subject.

## Organizer mobile header and touch targets (2026-12-26)

<!-- NEEDS REVIEW: 2026-12-26 — this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

Presentation only (text sizes, touch targets, mobile header), see [Organizer Race Management](organizer-race-management.md#organizer-mobile-header-and-touch-targets-2026-12-26). No change to this document's subject.

## Races without a GPX (2026-12-27)

<!-- NEEDS REVIEW: 2026-12-27 — this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

A stored GPX is no longer required to open a catalogue race in the planner. Without one, `POST /api/plans/from-catalog` copies no file and `GET /api/race-catalog/[id]/course` answers an empty profile with the published distance and D+ (409 when one is unknown). No profile is invented and no GPX is generated: the planner hides its GPX export until a file is imported. When a GPX exists, the import rules above are unchanged. See [Plan Storage](plan-storage.md#catalog-plans-without-a-gpx-2026-12-27).

`PublicRaceDetail` now carries the day of each cutoff (2026-12-27), see [Public Race Discovery](public-race-discovery.md#published-cutoffs-in-the-cutoff-calculator-2026-12-27). No change to this document's subject.

`PublicRaceDetail` also carries the start and cutoffs of a catalogue race without organizer (2026-12-27), see [Public Race Discovery](public-race-discovery.md#catalogue-schedule-without-a-livret-2026-12-27). No change to this document's subject.

## One GPX source per race (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

The code reads and writes only `gpx_storage_path` / `gpx_sha256` for the GPX and displays `location_text` for the place. The database keeps `gpx_path` / `gpx_hash` in step. See [Races: one source for the GPX and the place](../02-database/tables/races.md#one-source-for-the-gpx-and-the-place-2026-12-29). Every GPX writer (upload, clone, enrichment, removal) sends the canonical pair only.

## GPX of deleted plans (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

Runners delete a plan straight in the database, so its private copy stayed in the `plan-gpx` bucket. Every day `lib/plan-gpx-cleanup.ts` asks `list_orphan_plan_gpx` for at most 50 files that are older than 7 days and referenced by no `race_plans.plan_gpx_path`, then deletes them through the Storage API. The function names nothing when no plan has a GPX (plans unreadable or being restored). The 7-day delay also covers a copy uploaded just before its plan is saved. The source bucket `race-gpx` is never touched. The database keeps no queue: a failed run is simply done again the next day.

`20261229130000_clean_orphan_plan_gpx.sql` adds `list_orphan_plan_gpx(p_limit)` (`SECURITY DEFINER`, empty search path, service role only) and the daily pg_cron job `plan-gpx-cleanup` (05:07 UTC, `POST /api/cron/plan-gpx-cleanup`). Control script: `supabase/tests/orphan_plan_gpx_checks.sql`.

## Event cover image formats and layout (2026-12-31)

<!-- NEEDS REVIEW: 2026-12-31 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

The organizer event cover accepts PNG, JPEG, WebP and AVIF and its preview is stacked in the side rail, see [Organizer Race Management](organizer-race-management.md). No change to this document's subject.
