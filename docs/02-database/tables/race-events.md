---
# Courses date scrubber (2026-12-29): the mobile catalog list gains a date handle on its right edge (`CatalogDateScrubber`) and computed row heights; same `race_events` query, dates read as before; no schema change.
# Targeted public cache (2026-12-28): public pages reuse more cached reads and organizer saves purge the public lists only when they changed; same columns and visibility filters, no schema change.
title: race_events Table
# Supporter Guide structured access (2026-12-21): `SupporterGuidePayload.practical.access[]` gains optional `parkings` and `shuttleLines` (`SupporterGuideParking`, `SupporterGuideShuttleLine` in @trailplanner/shared, schemaVersion still 1, free text kept for older clients), built by `apps/web/lib/supporter-guide.ts` with the RaceBook rules (format list wins over the event list, hidden when the format switches the section off); the Livret supporter « Pratique » tab (web `SupporterGuideView.tsx`, mobile `courses/supporter-guide/[raceId].tsx` via `buildGuideAccessPresentation`) shows one block per parking and shuttle line like the RaceBook; no migration.
# Structured access display (2026-12-21): the RaceBook Accès sheet and the web Livret « Venir sur place » now render each structured parking (`access.parkings[]`) and shuttle line (`access.shuttleLines[]`) as its own block (address, capacity, free/paid, days, times incl. a lone start or end time, frequency, note, labelled Maps / booking buttons) instead of one flattened text line with raw Maps URLs; helpers `apps/mobile/lib/racebookAccessFormat.ts` and `apps/web/lib/livret-access-format.ts`; legacy free text unchanged; no schema, contract or analytics change.
scope: database

last_verified: 2026-12-21
# One catalogue template (2026-12-28): `/courses` and the distance, region and month pages share one page component, and event and course pages link to a map search around the event position; no new column read, no schema, RLS or visibility change.
# Catalogue region and date choices (2026-12-27): `/courses` filters by several `location_region_code`, by country code for « Hors de France », and by weekend or months of the format date. Migration `20261227230000` fills the region code of the last six French events that only had the region name. No schema, RLS or visibility change.
# Catalogue map (2026-12-27): `/courses?vue=carte` places events at `location_latitude` / `location_longitude`; an event without coordinates is left out and counted. Read only: no schema, RLS or visibility change.
# « Près de moi » catalogue search (2026-12-27): `/courses` filters and sorts events by straight-line distance to `location_latitude` / `location_longitude` (see [Public Race Discovery](../../03-business-rules/public-race-discovery.md)); an event without coordinates is left out of such a search and counted. Read only: no schema, RLS or visibility change.
# Collapsed catalogue formats (2026-12-27): event cards on `/courses` and the distance/region/month landing pages collapse every format behind a native `<details>` (« Voir les N formats » + distance range and highest D+); rows stay in the server HTML with their links; a single-format event keeps its row visible. The card header (date, title, place) is white on the veiled image or on the brand colour with a relief drawing, links to the event hub as a whole, and carries « S’inscrire »; the bottom « Voir l’événement » row is gone. Display only: no read, schema, RLS or visibility change.
# Complete catalogue reads (2026-12-24): PostgREST cuts any response at 1,000 rows, so catalogue lists are read page by page on `id` (`lib/supabase-paged-read.ts`) and sorted in code; `getPublicRaces` throws `PublicRacesUnavailableError` instead of returning a partial or empty list. No schema, RLS or visibility rule changes.
# Favorite analytics (2026-12-17): mobile `race favorite updated` now also sends the catalog `event_name`; no read, schema or RLS change.
# Supabase outage handling (2026-12-15): public race reads time out after 8 s (GPX 15 s); when Supabase is unreachable or answers 5xx, slug resolution and the course detail throw `PublicRacesUnavailableError` so ISR keeps the last good page instead of caching a 404 or an empty page; the catalogue list was lenient until 2026-12-24.
# Shorter course page (2026-12-27): presentation only (section order, folded blocks, cutoff day shown, weather block and its request only within 14 days of the race); no read, schema, slug or redirect change.
# Course FAQ (2026-12-15): the course page adds a server-rendered answer summary and a visible FAQ mirrored in FAQPage JSON-LD, built from the already loaded detail after slug resolution; no read, schema, slug, redirect or RLS change.
# Course metadata (2026-12-15): the course page title and description now name only the sections the page shows (route, reference times, cutoffs, aid stations); no schema, slug or redirect change.
# Event hub slug (2026-11-22): `slug` (not null, unique, immutable, year-free, disjoint from edition slugs) generated on insert by `assign_race_event_slug`; French `location_region_code` backfilled from the exact normalized region name.
# Supporter onboarding (2026-11-18): the mobile guided catalog gains a `supporter` mode over the same public event list; no read, table or RLS change here (the only schema change is `user_profiles.supporter_onboarding_status`).
# Inbox push badge (2026-11-18): apps/web/lib/push.ts adds an iOS badge only to admin inbox pushes (unread user_notifications count); race event update pushes, schema and RLS are unchanged.
# Reel hook short name (2026-11-19): nullable `short_name` (1-40 characters once trimmed, no ellipsis) edited by admins and read only by admin service-role routes; RLS, grants and public reads unchanged.
# Livret supporter private preview (2026-11-18): the catalog Livret supporter entry admits active organizers of a private event (preview only); runner badge, data and contracts unchanged.
# Assisted legacy conversion (2026-11-15): legacy event-level text can become a review-only proposal; the endpoint does not update race_events.
# Structured runner-info phase (2026-11-15): additive start-area, briefing and key-rule objects coexist with historical strings for old mobile compatibility; equipment control checkpoints and short notes are optional runner guidance.
# Structured bib phase (2026-11-15): required and third-party document kinds are optional JSON lists rendered as runner-facing guidance; historical free text remains visible as conversion source and no persisted runner checklist is introduced.
# Structured access phase (2026-11-15): optional parking and shuttle collections use geocoded locations, bounded notes and edition-day schedules; event inheritance and historical text fallbacks remain intact, while public pages expose summaries only.
# Structured station phase (2026-11-15): optional amenities, supporter access and maximum-stop metadata remain in organizer JSON; runner surfaces prefer them while preserving legacy notes, and planner pauses only warn when they exceed the organizer limit.
# Structured cutoff phase (2026-11-15): optional day offsets make overnight and multi-day aid-station/final cutoffs deterministic; missing offsets preserve the historical clock heuristic, and relay clock columns remain text normalized client-side.

ai_priority: high
related_files:
  - supabase/migrations/20260331000000_add_thumbnail_to_race_events.sql
  - supabase/migrations/20260528120000_add_organizer_portal.sql
  - supabase/migrations/20260618160000_add_organizer_dashboard_details.sql
  - supabase/migrations/20260629123858_add_race_event_favorites_and_updates.sql
  - supabase/migrations/20260820130930_add_format_targeted_race_updates.sql
  - supabase/migrations/20260804152041_add_race_event_editions.sql
  - supabase/migrations/20260729110000_add_race_event_publication_requests.sql
  - supabase/migrations/20260820135823_add_racebook_publication_control.sql
  - supabase/migrations/20260820164141_target_racebook_publication_requests.sql
  - supabase/migrations/20260824114439_add_organizer_import_sessions_and_drafts.sql
  - supabase/migrations/20260824164101_manage_organizer_edition_visibility_and_deletion.sql
  - supabase/migrations/20260828161008_add_race_slug_redirects.sql
  - supabase/migrations/20260829080943_update_amazeaunes_2026_final_roadbook.sql
  - supabase/migrations/20260907111600_integrate_la_tourun_2026.sql
  - supabase/migrations/20260909192326_seed_verified_seo_races_2026_2027.sql
  - supabase/migrations/20260909200153_enrich_verified_seo_races_batch_2.sql
  - supabase/migrations/20260910061433_import_utmb_world_series_catalog_2026_2027.sql
  - supabase/migrations/20260910074418_add_normalized_race_event_geography.sql
  - supabase/migrations/20260910082051_backfill_catalog_race_event_geography.sql
  - supabase/migrations/20260910103118_enrich_catalog_through_may_2027.sql
  - supabase/migrations/20260923064926_backfill_public_race_event_website_urls.sql
  - supabase/migrations/20260911114106_expose_private_formats_in_visible_catalog.sql
  - supabase/migrations/20260923070437_separate_web_and_mobile_race_visibility.sql
  - supabase/migrations/20260910083131_correct_translantau_country_code.sql
  - supabase/tests/organizer_import_sessions_checks.sql
  - supabase/tests/race_slug_redirects_checks.sql
  - supabase/tests/web_race_visibility_checks.sql
  - supabase/migrations/20261119150000_add_race_events_short_name.sql
  - supabase/tests/race_events_short_name_checks.sql
  - apps/web/app/api/admin/video-generator/races/[id]/route.ts
  - apps/web/lib/video-generator-race.ts
  - apps/web/app/api/race-catalog/route.ts
  - apps/web/app/api/admin/race-events/[id]/thumbnail/route.ts
  - scripts/optimize-supabase-race-images.mjs
  - apps/web/app/api/admin/race-catalog/route.ts
  - apps/web/app/api/admin/race-catalog/route.test.ts
  - apps/web/app/api/admin/race-events/[id]/route.ts
  - apps/web/app/api/organizer/events/[id]/route.ts
  - apps/web/app/api/organizer/events/[id]/route.test.ts
  - apps/web/app/api/organizer/editions/[id]/route.ts
  - apps/web/app/api/organizer/events/route.ts
  - apps/web/app/api/organizer/events/route.test.ts
  - apps/web/app/api/organizer/events/[id]/website-import/route.ts
  - apps/web/app/api/organizer/events/[id]/website-import/route.test.ts
  - apps/web/app/api/organizer/events/[id]/website-import/parser.test.ts
  - apps/web/app/api/organizer/events/[id]/updates/route.ts
  - apps/web/app/api/organizer/events/[id]/image/route.ts
  - apps/web/app/api/organizer/events/[id]/image/route.test.ts
  - apps/web/app/api/organizer/publication-requests/route.ts
  - apps/web/app/api/admin/event-publication-requests/route.ts
  - apps/web/lib/organizer-publication.ts
  - apps/web/app/api/race-favorites/route.ts
  - apps/web/app/api/race-events/[id]/updates/route.ts
  - apps/web/lib/organizer-dashboard-details.ts
  - apps/web/lib/organizer-website-import.ts
  - apps/web/lib/organizer-import-engine.ts
  - apps/web/lib/organizer-import-extraction.ts
  - apps/web/lib/organizer-import-workflow.ts
  - apps/web/lib/push.ts
  - apps/web/lib/public-races.ts
  - apps/web/lib/public-race-events.ts
  - apps/web/lib/public-race-detail.ts
  - apps/web/lib/public-race-detail.test.ts
  - apps/web/app/courses/page.tsx
  - apps/web/app/courses/catalog-query.ts
  - apps/web/app/courses/catalog-location.ts
  - apps/web/app/courses/catalog-choices.ts
  - apps/web/app/courses/catalog-query.test.ts
  - apps/web/app/courses/[slug]/page.tsx
  - apps/web/app/courses/[slug]/race-metadata.ts
  - apps/web/app/courses/_components/RaceCatalogFilter.tsx
  - apps/web/app/courses/_components/RaceCatalogFilter.test.ts
  - apps/web/app/courses/_components/catalog-display.ts
  - apps/web/app/courses/_components/RaceCards.tsx
  - apps/web/app/courses/_components/OtherRaces.tsx
  - apps/web/app/courses/distances/[category]/[[...page]]/page.tsx
  - apps/web/app/courses/regions/[region]/[[...page]]/page.tsx
  - apps/web/lib/race-landing-pages.ts
  - supabase/migrations/20261122230000_add_race_event_slugs_and_region_codes.sql
  - supabase/tests/race_event_slugs_checks.sql
  - apps/web/app/courses/race-discovery.test.ts
  - apps/web/lib/race-discovery.ts
  - apps/web/lib/demo-race.ts
  - apps/web/app/api/organizer/claims/route.ts
  - apps/web/app/api/admin/organizer-claims/route.ts
  - apps/mobile/app/(app)/catalog.tsx
  - apps/mobile/app/(app)/race/[id]/racebook.tsx
  - apps/mobile/components/racebook/RacebookAccessSection.tsx
  - apps/mobile/components/race/RaceEventSummaryCard.tsx
  - apps/mobile/lib/racebook.ts
  - apps/mobile/lib/fetchWithTimeout.ts
related_tables:
  - race_events
  - race_event_claims
  - race_event_organizers
  - race_event_publication_requests
  - race_event_updates
  - race_event_update_reads
  - user_notifications
  - race_event_editions
  - races
  - organizer_import_sessions
  - user_favorite_race_events
  - race_slug_redirects
---

# `race_events`

<!-- NEEDS REVIEW: 2026-11-30 — listed here through related_files for presentation-only mobile fixes (PR #952: catalogue cards, RaceBook map preview, loader, plan lookup order; then the Livret coureur Ravitos conditions cards: weather sky band, tronçon terrain); this doc was not re-verified -->

Supporter Guide programme data (2026-11-15): race `organizer_details.schedule` accepts optional `estimatedWinnerMen` / `estimatedWinnerWomen` durations (`H:MM`, hours may exceed 23); event `organizer_details.programme` holds up to 60 programme items (`id`, `type` animation/concert/kids_race/briefing/village/other, `title`, `date`, `startTime`, `endTime`, `location`, `description`). Both are additive JSON validated by `apps/web/lib/organizer-dashboard-details.ts`, so organizer saves preserve them; no column or migration. No organizer form edits them yet (TODO: organizer schedule card and programme editor).

Catalog query fix (2026-11-15): the mobile `EVENT_CATALOG_SELECT` requests `slug` on the embedded `races` rows (used to open `/courses/<slug>` deep links), not on `race_event_updates`, which has no such column. The misplaced column made PostgREST reject the whole catalog request (42703), so the development build showed no races.

Catalog event cards (`RaceEventSummaryCard`, 2026-11-15) stack the format count and the distance range on the left in `Cote` size `xs`, rounded to whole kilometres (13–185 km; exact distances stay in the format sheet), so the fixed-width (172 pt) « Voir les distances » sign always fits on the right. No `race_events` read changes.

The runner RaceBook no longer shows an « Où encourager » Course sub-tab: supporter points live only in the Livret supporter, and Course sub-tab keys now come from `apps/mobile/lib/racebookCourseTabs.ts` (tested so the tab cannot silently return through a merge). Its « Livret supporter · Partager à mes proches » entry is an interactive `TopoCard` with localized copy. The catalog event sheet opens the Livret supporter from an interactive `TopoCard` placed before the distance list, and the guide's back action reopens that sheet through the existing `eventId` parameter plus a `sheet` nonce. No `race_events` read changes.

The edition Supporter Guide reuses the published event identity, emergency contact and official/social links already frozen inside format publications. It does not broaden direct `race_events` reads or add event columns.

Admin organizer responses may aggregate independent invoice summaries and exact feature grants through an event's editions. Those projections do not alter event publication, membership, dates or catalog visibility.

Event-level `organizer_details.bibPickup` may now include nullable `thirdPartyPickupConditions`. It is preserved when the organizer selects Non, rendered only when third-party pickup is allowed, and inherited by formats unless their complete bib-pickup override is enabled. No relational column or event visibility rule changes.

The organizer event form now validates its date range, HTTPS links, and emergency phone before autosave. These client safeguards do not change the `race_events` schema or server authorization contract.

The header-attached workspace switch and the full-width profile chart read no new event field.

Both workspace headers now show the event location before the format location as plain text (no header map link); the itinerary link remains in Accès. No event column, write, or publication rule changes.

The Plan and RaceBook headers may read the existing event name, date, and location for one common identity row. This is presentation-only and introduces no event column, write, or publication rule.

La sortie du Livret se fait uniquement par le retour d'en-tête ou système. Elle rejoint Courses par défaut et Plans lorsque l'ouverture provient de l'éditeur ; cette origine de navigation ne modifie aucun champ d'événement. L'en-tête compact utilise un fond organisateur uni et regroupe les URL officielles dans une feuille sans changer leur source dans `organizer_details`.

RaceBook personal passage-time interpolation uses the existing event date for clock labels and introduces no event column.

> CTA scope: the RaceBook plan CTA resolves a runner-owned plan by exact format `race_id`; it does not alter event metadata, visibility, or organizer ownership.

> Terminologie : les textes français destinés aux utilisateurs emploient **Livret coureur** et les textes anglais **Race Book**. Les identifiants techniques stables — routes, événements analytics, objets de base de données et valeurs historiques — conservent `racebook`.

## Purpose

The mobile Livret may separately load an owner's linked plan for personal reflection. That owner-specific read never changes event visibility, publication, or the shared public RaceBook snapshot contract.

`race_events` groups races that share an event identity, location, image, and live status. Canonical yearly dates now live in `race_event_editions`; the visible migrations do not include the original `race_events` create-table migration.

## Key Concepts

- Event grouping: multiple `races` can belong to one event.
- Event image: `thumbnail_url` can be used as a shared event thumbnail; organizer and admin uploads pass through server routes that store a bounded, versioned WebP public Storage URL here.
- RaceBook identity hero: mobile no longer draws the format or event thumbnail behind the identity (solid published primary color); thumbnails remain catalog imagery and their ownership or visibility is unchanged.
- Event liveness: mobile and onboarding use event/race live state for course catalog visibility; it no longer determines Racebook visibility.
- Edition liveness: `race_event_editions.is_visible` can hide one year by forcing only that edition's formats and Racebooks off while leaving the parent event and other years unchanged.
- Organizer event: created catalog-visible, while its Racebook formats remain hidden until approved.
- Organizer dashboard details: nullable JSONB for event end date, official website, Instagram URL, Facebook URL, structured emergency contact name/phone, common equipment, common bib pickup locations and dated time slots, access, services, partners, and runner notes.
- Canonical event website: nullable `website_url` is the narrow public catalog source for the registration CTA. A data-only backfill fills the 13 live public events that lacked it on 23 September 2026, mirrors it into an empty `organizer_details.officialWebsiteUrl`, and preserves any newer non-empty value.
- Event favorite target: runners follow the whole event, not an individual race format.
- Organizer announcement source: manual `race_event_updates` rows can concern the whole event or one child format and are pushed to event followers.
- Direct admin notifications target one Auth user through `user_notifications`; they do not use event favorites, mutate `race_events`, or create `race_event_updates` rows.
- Organizer contact shown to runners (2026-12-28): the mobile event sheet reads `slug`, `website_url`, `organizer_details.contactEmail`, then `organizer_details.organizerContact.email` / `contactPage`, to prepare the mail a runner sends to ask for a Livret coureur. Both addresses are therefore runner-facing: store only an address the organizer publishes, never a private prospecting contact. `registrationEmail` is not used.
- Mobile Racebook contract: the mobile Courses tab reads `organizer_details`, `races.racebook_preview_is_visible`, and `races.racebook_is_live`. Ordinary runners require a live format plus RaceBook publication. Active `race_event_organizers` membership keeps managed private formats in Courses, grants an unpublished preview only when preview selection is true, and dims that private RaceBook action. Masked formats are removed from the mobile catalog for every role.
- Public web catalog contract: `/courses` uses a server-only service read with explicit safe columns from `web_catalog_is_live` public race formats and their live parent events. Mobile edition visibility does not remove already published web formats, and the service boundary avoids exposing masked rows through direct client RLS. Its server search projection includes public format/event locations plus normalized city, department, region, and country names, but excludes codes, coordinates, organizer JSON, and operational fields; each response serializes at most 12 grouped event editions plus any formats inside those groups. The richer server-only detail read repeats the web race/event gates before loading organizer JSON, canonical edition dates, or private GPX, then returns only allowlisted runner-facing values. Its metadata helper limits titles to 60 characters and descriptions to 160, reserves a distance/year suffix, preserves the distinguishing end of long format names, and uses the shared social image only when neither format nor event supplies one. Descriptions may add reference finishing times derived from format distance/D+ (see Public Race Discovery); no event column is involved.
- Public web grouping: `/courses` groups current formats by stable `races.event_id + races.edition_id`, with an `event_id` fallback only for historical rows without an edition; event names are presentation labels and never grouping keys.
- Group headers derive compact date ranges from child format dates. When format location labels differ, the header may display the same non-null normalized `location_city` shared by every child; otherwise it counts distinct known format location labels. This presentation never parses `race_events.location` or writes inferred geography.
- Curated SEO seeds create or refresh a canonical visible edition per verified upcoming event, publish only source-backed formats, and may enrich existing event rows without duplicating their formats.
- The second curated batch adds four verified event identities, refreshes the existing Foulée des Ducs edition, and enriches Nice UTMB and Terres de Saône event provenance while preserving existing format metrics.
- The official UTMB World Series import creates or refreshes 55 event identities from their tenant-specific official domains. It stores the UTMB tenant in `organizer_details.catalogSource`, rejects ambiguous legacy matches, and keeps each event linked to one canonical upcoming edition.
- The organizer-source March–May 2027 batch creates the Trail du Petit Ballon and Grand Trail des Cadourques events, reuses and canonicalizes the existing Volvic Volcanic Experience event, and leaves all three with verified French commune-level geography and visible 2027 editions.
- Geocoded event metadata: organizer-managed `organizer_details.eventLocation` can now mirror the plain `location` text with optional coordinates and Google Maps URL for preview/share surfaces, without changing the main event column contract.
- Normalized catalog geography: explicit city, department, region and country names/codes plus an anchor-city coordinate pair support reliable search and future exact geographic filters without parsing `location`. The first backfill covers eight Search Console-priority events and refreshes eleven format location labels; the catalog-wide backfill adds 36 complete French anchors and country-level coverage for 50 international events; the March–May 2027 batch brings complete French anchors to 46.
- Website-import target: the assisted organizer information import (open to every organizer of the event, see [Organizer Assisted Import](../../05-integrations/organizer-assisted-import.md)) enriches only the selected `race_events` row and must never create a different event. It first confirms the number and identity of child formats, then reviews field-level source claims. Candidate existence is independent from completeness, distance alone never merges or binds formats, and the model can only recommend an already extracted applicable claim for scalar conflicts or abstain. Roadbooks remain temporary analysis sources and never become event-row data.
- Two-pass import scope: `organizer_import_sessions.event_id` binds discovery, format confirmation, and field application to this exact event; the session trigger also requires its edition to belong here.
- Missing provenance: table creation must be verified outside the visible migrations.
- Organizer creation target: direct creators receive an active owner membership and can manage all formats under their new event immediately.
- Admin delegation target: the admin Organizer tab lists event ids/names after trusted admin verification so an existing Auth account can receive an event-scoped `organizer` membership without changing the event row.

## Columns Observed From Code

| Column | Type | Constraints/default | Purpose |
| --- | --- | --- | --- |
| `id` | `uuid` | inferred primary key | Event id used by `races.event_id`. |
| `name` | `text` | required by API schemas | Event display name. |
| `location` | `text` | nullable in API schemas | Event location. |
| `race_date` | `text` or date-like | nullable in API schemas | Compatibility mirror of the current edition start date for catalog/mobile reads. |
| `thumbnail_url` | `text` | nullable, added by migration | Shared event thumbnail URL. |
| `website_url` | `text` | nullable, verified from the live schema | Canonical public event website used by catalog registration actions. |
| `is_live` | `boolean` | nullable/boolean in API schemas | Visibility flag used by onboarding/profile routes. |
| `organizer_details` | `jsonb` | nullable, added by `20260618160000_add_organizer_dashboard_details.sql` | Organizer-managed progressive common dashboard details. |
| `location_city`, `location_city_code` | nullable `text` | city code is a stable locality identifier; French rows use INSEE | Normalized anchor city for exact city filters. |
| `location_department`, `location_department_code` | nullable `text` | paired curated values | Normalized French department or equivalent second-level area. |
| `location_region`, `location_region_code` | nullable `text` | paired curated values | Normalized French region or equivalent first-level area. |
| `location_country`, `location_country_code` | nullable `text` | country code is checked as two uppercase letters | Normalized country identity. |
| `location_latitude`, `location_longitude` | nullable `double precision` | valid ranges; both null or both present | Approximate event anchor used for nearby-city discovery. Since 2026-12-27 the daily job `event-geography` fills missing French values, see [Geocoding](../../05-integrations/geocoding.md#daily-job-missing-coordinates-2026-12-27). |
| `slug` | `text` not null | unique `race_events_slug_key`; `race_events_slug_format_check` (lowercase ASCII words joined by single hyphens, 1-160 characters); added by `20261122230000_add_race_event_slugs_and_region_codes.sql` | Durable year-free public slug of the event hub `/courses/evenements/<slug>`. Generated on insert by `build_race_event_slug(name)` (accents folded, trailing edition year stripped), suffixed with the first 8 hex characters of the id on a collision; never changed afterwards. |
| `short_name` | nullable `text` | `race_events_short_name_check`: null, or 1-40 characters once trimmed and no « … »; added by `20261119150000_add_race_events_short_name.sql` | Short event name shown by the admin reel hook (« Nom court (vidéo) »). Null: the reel derives one from `name` (`getReelShortName`). |

<!-- TODO: verify with maintainer: confirm exact race_events column types, constraints, indexes, and RLS policies in the live Supabase project. -->

Reel hook short name (2026-11-19): `short_name` is edited only in the admin catalog event dialog (`PATCH /api/admin/race-events/:id`, trusted `app_metadata` admin check, service-role write; an empty value clears it, an absent key leaves it unchanged) and read by the admin catalog list and the admin video-generator race read (`race_events(id,name,short_name,organizer_details)`, now in `loadVideoGeneratorDetail`, `apps/web/lib/video-generator-race.ts`, also used by the automatic reel cron with the service role). No public, organizer or mobile read selects it, and the migration adds no policy, grant, view or function. `supabase/tests/race_events_short_name_checks.sql` checks the column, the constraint and its bounds inside a rolled-back transaction. A deployment reading a database that lacks the column (for instance a preview before the merge) fails those admin reads; production is safe because the release applies migrations before the web deploy.

Event hub slug (2026-11-22): the `assign_race_event_slug` invoker trigger (`before insert or update of slug`) generates the slug when none is given, rejects an explicit slug already used by an event, an edition or a reserved edition redirect (23505), and rejects any later change of the slug (22023): there is no event-slug redirect table, so a hub URL is permanent. The edition trigger `record_race_event_edition_slug_redirect` was replaced with the same body plus a check that an edition slug never equals an event slug, so both kinds share the `/courses/evenements/` namespace without ambiguity (one advisory-lock namespace for both). The backfill assigned base slugs to 215 of the 216 events present on 2026-11-22 (one duplicate name got the id suffix); no base slug collided with an edition slug. Writes are service-role only (organizer/admin API routes, migrations); the column is readable wherever `race_events` already is, and public web reads select it through a separate lenient query in `lib/public-races.ts`. The same migration backfilled `location_region_code` (INSEE) for French events whose `location_region` matched one of the 18 region names exactly (typographic apostrophe normalized); it changes no `location` label. Checks: `supabase/tests/race_event_slugs_checks.sql` (rolled back).

## Foreign Keys

Current code expects `races.event_id` to reference `race_events.id`, but the visible migrations do not show the column creation or FK declaration.

Event-scoped child tables added later include:

- `user_favorite_race_events.event_id` (`PUT /api/race-favorites` checks new ids against `race_events` first and ignores unknown ones instead of failing on this foreign key)
- `race_event_updates.event_id`
- `race_event_update_reads` reaches the event through its parent update

<!-- CONFLICT: apps/web and apps/mobile query races.event_id and race_events joins; visible migrations do not create races.event_id or race_events. -->

## Indexes

The original event-table indexes remain unproven. `20260910074418_add_normalized_race_event_geography.sql` adds partial B-tree indexes for non-null region, department and city codes, plus a partial coordinate-pair index for bounded nearby-city queries.

## RLS Policies

No `race_events` RLS policy migration was found in this repo. A read-only live-environment check on 2026-08-20 confirmed that the anon Data API can read the explicit public catalog columns used by `apps/web/lib/public-races.ts`; migration provenance is still missing.

Because API routes use service role for event writes, client/mobile read access must be verified against the live policies before changing catalog access.

Organizer portal writes also go through web service routes after checking `race_event_organizers`. The organizer portal migration adds RLS for claims and memberships, but it does not add a `race_events` table policy. The organizer details migration adds only a nullable JSONB column and comments; it adds no grants or new policies.

## Business Invariants

- Event rows are created by admin catalog import routes when `event_name` is supplied.
- New admin event-thumbnail writes are normalized to a maximum-1024 px WebP with long-cache metadata. The reference migration script conditionally swaps current database URLs to optimized objects and preserves the old objects for rollback.
- Geographic catalog filtering must use the explicit normalized columns. The plain `location` label remains display text and `organizer_details.eventLocation` remains runner-navigation metadata.
- Latitude/longitude identify an event anchor city, not every point crossed by a route. Multi-city formats keep their sourced departure-arrival wording in `races.location_text`.
- Changing `race_events.location` without updating the normalized geography in the same statement clears all normalized fields through `clear_stale_race_event_geography()`, preventing stale regional filters.
- Public web pages must require `races.web_catalog_is_live = true` and `races.is_public = true`; related event enrichment must also require `race_events.is_live = true`. `races.is_live` remains the mobile course-publication flag.
- Public web details deliberately exclude `organizer_details.emergencyContact`, `services.lastMinuteMessage`, and both raw organizer JSON objects even though the mobile Racebook contract may expose emergency calling. Since 2026-12-02 the web race page of a published Livret shows the « Urgence » action and the « Dernière minute » banner, but through a client read of the public `/api/racebook-data` contract (`LivretLive`), never through the server-rendered page data. Their effective entitlement and module-setting lookups share the public 15-minute ISR cache boundary rather than the private Organizer `no-store` policy.
- A public event-edition page exists only when the parent event is live and the edition has at least one web-public format. It exposes the event identity and only explicitly sanitized common practical fields; format-specific overrides remain on format pages.
- Public web aid-station summaries come from child `race_aid_stations`, not event JSON. They may expose only name, kilometer, water, and solid-food availability without an Organizer offer; exact capability grants still participate in effective public modules, and an explicit format-level aid-station opt-out suppresses the summary.
- Former course slugs use the same rule: `race_slug_redirects` is readable and the canonical race is returned only while the optional parent event remains live.
- Event rows can also be created by `POST /api/organizer/events`; those rows are inserted with `is_live = true`, then linked to their creator through an active owner membership. Their Racebooks stay separately hidden.
- Admin catalog/event creation flows should also default new event rows to `is_live = false` unless the operator explicitly publishes them.
- Race rows can refer to an existing or newly created event; a newly inserted catalog format still initializes `edition_group_id` from its own id and `series_name` from its name when no prior series exists.
- Approved organizer membership is event-scoped and grants access to all race formats linked by `races.event_id`.
- Trusted admins can select every event, including drafts, from the existing Organizer header and use the same server mutation routes. This admin catalog read is service-role-backed after `app_metadata` verification and does not create organizer memberships.
- The separate `Accès organisateurs` admin sub-tab also reads the complete event list only after the same trusted admin check. Its single event combobox filters that authorized list by name, location, or date and stores the selected event id without another public lookup. Submitting an existing e-mail creates/reactivates membership, then sends a transactional notice containing the canonical event name and a `/sign-in` link with a validated `/organizer?eventId=...` return target. If the account is absent, only explicit confirmation creates membership and sends an invitation with the canonical event name in `data.event_name` and the password-creation page in the `redirect_to` query parameter; completion redirects the authenticated user to `/organizer`. Both paths leave every `race_events` field, including `is_live`, unchanged.
- Organizer yearly editions are normalized in `race_event_editions`. Formats attach through `races.edition_id`; `races.edition_group_id` and `series_name` continue to group the same format series across years.
- Runner favorites are event-scoped and are used by the mobile catalog to pin the whole event card above normal ordering when the catalog is loaded or refreshed.
- The mobile Courses summary card may omit its decorative flag, fill a full-height left rail with the event/format image (or a brand-surface placeholder with the Courses icon when no image loads), place the independent heart in the trailing header action, open format selection from the remaining card surface, and render its compact format action on the same row as the format and distance pills. Quick favorites and distance filters operate on the already-loaded rows. These presentation choices change neither the event/format relationship nor its visibility query.
- Organizer history reads expose only the aggregate follower total, obtained from Supabase with `count=exact` and a one-row range; individual follower ids are not part of that response contract.
- Organizer runner notifications are manual. Saves and publication review must not auto-create announcements.
- Mobile Courses now preloads only a short organizer-update preview per event from the `race_event_updates` relation so the sheet can open without a second visible loading pass. After every format row, one light-green panel shows only the newest or targeted announcement while collapsed; tapping `View more` reveals the other messages and loads the longer history from the dedicated updates route when needed.
- Organizer event details are saved through `/api/organizer/events/[id]` after active membership checks and selected-module checks, not paid-tier checks. This permits private drafts for services and other higher-tier sections; public/mobile serializers still apply the effective entitlement. The JSON includes structured geocoded location metadata, official/social links, emergency contact, and the progressive module subtrees.
- The organizer bootstrap/event detail reads embed only child ids or narrow status columns needed to derive completion summaries: per-format ravito/SAS/podium counts and per-edition service/sponsor/branding state. They also resolve the same bounded per-edition Analytics access decision from the commercial tier plus an optional active grant. Raw nested rows are removed from the API response, so opening a lazy editor is not required to refresh a tile and editable collection payloads remain module-scoped.
- Those authorized reads also attach one sanitized effective-purchase summary per edition. Whole-event deletion gathers manual invoice paths before the database cascade and removes their private Storage objects only after the event deletion succeeds.
- Generic discovery may use a newer regulation to reject old-edition candidates and may consolidate detections only from compatible normalized identity evidence. Explicit format headings on the main page are eligible candidates, including KMS-style event-prefixed labels; repeated registration links do not demote a page that exposes several named distances. Up to two same-origin PDF links explicitly identified as PDFs may join the evidence set after bounded text extraction, without becoming database writes by themselves. Additional official URLs are classified by role and remain evidence sources rather than asserted formats; ambiguous event JSON-LD cannot collapse named page-specific identities. Anonymous same-distance detections stay separate for admin confirmation. Missing values such as D+ remain explicit and do not invalidate confirmed format existence.
- Import field provenance and confidence are represented as transient source claims. Current values and previous-edition context are claims too, but historical claims remain reference-only. Only explicitly selected applicable claim ids, including an optional `officialWebsiteUrl`, may enter the row.
- During website-import review, an organizer may replace the detected edition start date with another valid ISO date. The server validates it after membership/hash checks, upserts the corresponding `race_event_editions` row, and attaches imported formats to it. Matching rows in another year are not overwritten, while a missing format series reuses its `edition_group_id` when possible.
- Two-pass import confirmation persists every admin-confirmed new format immediately, even when distance or D+ is unknown. Those child rows remain hidden drafts until the allowlisted field RPC clears their explicit missing-field list; the parent event itself is never created, moved, or published by that confirmation.
- Organizer event writes remain edition-aware for selecting child rows, but no date-based cutoff blocks event or format maintenance.
- The canonical event start/end range is stored in `race_event_editions`. The current edition is mirrored into `race_date` and `organizer_details.dateRange.endDate` for compatibility with catalog/mobile queries.
- The Les Amaz’Eaunes 2026 final-roadbook migration keeps that mirror aligned to the single race day, 13 September 2026, and updates only organizer details explicitly supported by the supplied roadbook; absent GPX, D+, and ravito-location facts remain untouched.
- The La Tou’Run 2026 integration enriches the existing event in place from its KMS page and official regulation, attaches all five announced formats to the existing edition, and preserves unknown geometry, GPX, exact ravito distance, and the 6 km walk D+ as explicit gaps instead of inferred values.
- Event organizer details are common defaults. Bib pickup stores `bibPickup.locations[]`, each containing one canonical/geocoded address and `slots[]` with date, start time, and end time; the legacy `location`, `locationDetails`, and free-text `schedule` fields remain compatibility fallbacks. Bib pickup, equipment, and access are inherited until a format enables the corresponding complete override in `races.organizer_details`.
- Event equipment is inherited unless race JSON explicitly sets `mandatoryEquipment.overrideEnabled = true`. An explicit `false` wins over stale race items; only historical JSON where the flag is absent may infer an override from those differences.
- Mobile RaceBook uses event defaults only through the immutable server publication contract in `apps/mobile/lib/racebook.ts`. The server enforces visibility and organizer membership; an organizer may read the last publication of a private format but never draft event JSON. Without a first publication, the RaceBook is unavailable. An emergency phone is published as a conditional `tel:` action together with the official website and social links.
- Mobile RaceBook product analytics attach the stable public `race_events.id` and `races.id` to successful open and engagement events so internal reporting can compare formats and same-format return visits. These client events add no table, RLS policy, organizer-visible counter, or new public database field.
- Removing the organizer cover sets `thumbnail_url` to null through the event PATCH and keeps the Storage object, which published RaceBook snapshots may still reference.
- Organizer event image uploads (PNG, JPEG, WebP or AVIF, 5 MB maximum) pass through the service route, which validates the raster payload, converts it to a maximum-1024 px WebP, writes a versioned object with `cacheControl: max-age=31536000` metadata to public `race-images`, then patches `thumbnail_url`; organizers should not write directly to Storage from client code.
- Mobile catalog groups event races and also displays standalone races with no event. Its nested event relation is explicitly inner-filtered to live formats, so hidden editions do not leak rows and events with no visible format do not render empty cards. Current, future, and undated events remain visible by default; an event whose formats are all before today leaves the main list (D10) even when favorited; it stays reachable from "Mes courses". The 14-day edition retention of past formats next to a newer edition is unchanged, and events are ordered by their next upcoming format date. After a confirmed favorite mutation, mobile emits `race favorite updated`; the optimistic heart pulse preserves the current order and viewport, and the chronological order is reapplied on the next catalog load or refresh.
- If that nested relation contains several preview-visible `edition_id` values, mobile keeps an older edition through the fourteenth local calendar day after its latest visible format date, then retains only the newest dated edition from day 15. Rows without a stable edition or parseable date are preserved, and this filter never mutates the event, edition, or format visibility flags.
- Web catalog grouping is edition-aware: one event-edition card contains its currently filtered formats, legacy rows without an edition fall back to an event-only group, standalone race rows remain independent, and every format retains its canonical detail link.
- Guided Plan and RaceBook onboarding reuse the ordinary mobile catalog route and its `RaceEventSummaryCard`. RaceBook guidance requires a two-character in-memory search, keeps only child formats that pass the ordinary runner `canShowRacebook` gate, and removes plan creation from that sheet; it adds no database assumption or visibility exception.
- The ordinary mobile catalog places its existing race-request action in the trailing target of the shared collapsible root header and omits the floating ellipsis; guided routes hide the request shortcut. Search and quick filters remain the first scrolling controls below it. This is presentation-only and does not change the observed event grouping query shape.
- Mobile Racebook presentation keeps access locations and bib values responsive, groups bib pickup by location and then by day, shows each pickup address without a redundant numbered location heading, and caps its visible text at two lines with a trailing ellipsis while preserving the complete stored address and accessible Maps-link label. It stacks same-day ranges beneath one localized short weekday/day/month label with locale-specific hours. In `Accès`, the existing JSON contract is only reorganized: notes and enabled restrictions appear first, equal start/finish labels collapse into one location, map URLs become labeled actions, and parking/navette rows start collapsed with shuttle schedules separated on expansion. Organizer edits the same fields in matching visual groups, so no database migration is required. The identity hero's flexible metadata row uses calendar/location/participation icons and presents the resolved personal/common/SAS departure once as a prominent value. Saved parking, shuttle, road-restriction, and map values remain hidden unless their corresponding format-level access flags are enabled, while effective event services render in the permanent Services tab. `Course` does not repeat that departure in its summaries or Ravitos start card; the schedule finish cutoff remains in the arrival card. Station rows retain distance, services, aligned passage/cutoff timing and notes, while segment connectors show D+/D- plus optional pause-excluded plan duration. A late passage warning is owner-only presentation and changes no event query or storage contract. The identity conditionally exposes official website, Instagram, and Facebook links as accessible icon-only outlined actions beside the race name and the emergency phone below a divider; the emergency row keeps `Urgence - nom - téléphone` on one line beside a localized outlined call action. Pull-to-refresh repeats the existing read-only event, format, route, profile, and ravito reads so newly published organizer data appears without restarting the app.
- Each populated effective event service field is displayed as plain text in its own localized titled card inside the permanent mobile Racebook `Services` tab; this is presentation-only and does not change `organizer_details` storage. Booking occupies the partner card in Services, while Decathlon is shown after the Matériel checklist with generic copy and no unreliable count. Both destinations come from `partner_link_settings` through a separate server route and are never copied into event JSON.
- The compact mobile RaceBook loader, its animated runner trail, unified two-slot sponsor panel, temporary navigation chrome hiding, and pre-navigation sponsor warmup are presentation-only; they do not change the event read, visibility gate, or `organizer_details` contract. The warmup reuses the same authorized sponsor API result through an ephemeral account/race key and adds no event query field.
- A saved owner plan is rechecked when the Livret regains focus, and the Livret/Mon plan navigation can carry its id only as an owner-scoped route hint. Reusing editor warm state requires the exact plan id, so changing format cannot hydrate another format's plan. The linked plan's hero departure/duration/pace, compact ravito clock, segment duration and late warning remain owner-specific and do not alter event reads, visibility, or public caches.
- That loader waits for the lightweight edition response before revealing content, so a slow request cannot freeze one format on default module visibility or colors while sibling formats use the published edition settings.
- The post-load sponsor surface is also presentation-only: its unframed heading and compact simultaneous tiered rows show edition-scoped sponsors without changing event grouping, queries, or visibility.
- Relay display is format-scoped: the Racebook reads `races.participation_mode` and published `race_relay_points`, then derives legs inside the conditional `Relais` course sub-tab without changing event or nutrition data.
- Visual identity is edition-scoped rather than event-scoped. Mobile resolves the published colors and valid HTTPS logo through the format's edition while keeping the event name/content contract unchanged; the enabled shared presentation flag still provides the release boundary.
- Event thumbnails can be copied from the first related race by `20260331000000_add_thumbnail_to_race_events.sql`.

## Racebook Identity Presentation

For the read-only mobile Racebook, render `races.race_date` as the compact calendar metadata beneath the race name rather than the event date range. Keep that metadata compact with calendar/location icons, dot separators, and participation badges. The emergency contact phone remains a normalized `tel:` action value: the card displays only the emergency label and optional name beside the localized outlined call action.

## Common Queries

Observed admin/mobile query shape:

```sql
select id, name, location, race_date, thumbnail_url, is_live
from public.race_events
order by name asc;
```

Observed organizer detail shape:

```sql
select id, name, location, race_date, thumbnail_url, is_live, organizer_details
from public.race_events
where id = '<event-id>';
```

The organizer service routes additionally embed narrow child projections and map them to per-format/edition completion summaries; they do not expose the nested editable rows in their response.

Observed mobile Racebook event shape:

```sql
select id, name, location, race_date, thumbnail_url, is_live, organizer_details
from public.race_events
where is_live = true;
```

Observed race join shape:

```sql
select id, name, event_id, race_events(id, name, location, race_date, thumbnail_url, is_live)
from public.races;
```

Future geographic catalog reads should select only the required safe fields and filter by stable codes:

```sql
select id, name, location, location_city, location_department,
       location_region, location_country_code,
       location_latitude, location_longitude
from public.race_events
where is_live = true
  and location_country_code = 'FR'
  and location_region_code = '84';
```

## Gotchas

- Catalogue publication (2026-12-04): a catalogue event goes live (`is_live = true`) with its first format that has a name, a date and a distance; missing D+, GPX or aid stations no longer keep it hidden. Its event hub stays indexable even when all its formats are thin (noindex). See [Public Race Discovery](../../03-business-rules/public-race-discovery.md#catalogue-publication-minimum-and-thin-races-2026-12-04).

- Course weather (2026-11-23, lot 1; inline since 2026-11-25): the RaceBook screen (`apps/mobile/app/(app)/race/[id]/racebook.tsx`) shows a compact display-only MET Norway weather row inside each card of its Course › Ravitos list (start, aid stations, finish) — at the runner's planned passage with a linked plan, over the field's likely passage hours otherwise — and one status/attribution line under the list (`components/course-weather/CourseWeatherPassage.tsx`). It is fed by `GET /api/race-weather`, not by this data; it changes no stored row, no pacing or nutrition calculation and not the organizer weather plan.
- Course terrain (2026-11-26, lot 2): the RaceBook Course › Tracé profile card (`apps/mobile/app/(app)/race/[id]/racebook.tsx`, `RacebookElevationProfile` `terrain` prop) draws a display-only OpenStreetMap terrain band under the curve, a class-share summary and « © OpenStreetMap contributors » (`components/course-terrain/`). It is fed by `GET /api/race-terrain`, not by this data; it changes no stored row and no pacing or nutrition calculation.
- The Livret quick-return header (`apps/mobile/hooks/useQuickReturnHeader.ts`) is presentation-only: the compact hero and Livret/plan switch hide and reappear on scroll, and nothing about the data, publication, partner, offline or analytics contracts described here changes.
- The Courses quick-return header (`apps/mobile/hooks/useQuickReturnHeader.ts`) is presentation-only: it hides and reveals the header and sticky search card on scroll and does not change the catalog reads, favorites, unread updates or analytics described here.
- The public `GET /api/race-catalog` (planner race picker, anon key, `is_live=eq.true`) also returns `event_id`, `race_date` and the embedded parent event `race_events(id,name,location,race_date,thumbnail_url)` (null when the race has no event or the anon key cannot read it). The change is additive: existing fields and the `search` parameter are unchanged, and the write handlers are untouched. The picker groups formats by that event and keeps only the latest edition of a format name repeated in the same event.
- `race_events.slug` is immutable and shares the public URL namespace with edition slugs: never write it from a client, never reuse an edition slug, and do not rename it without first adding an event-slug redirect table.
- Region landing pages trust only `location_region_code` with `location_country_code = 'FR'`; a new French event without the code is absent from its region page.

- The web catalog index's single-main-landmark cleanup is presentation-only and does not change event visibility gates, projections or table ownership.

- The mobile event card protects the localized date with non-breaking spaces and truncates the location first. This is formatting over the loaded `location` and `race_date`; it never rewrites either field.

- Keeping Courses search and quick filters sticky, entering date bounds through native pickers, and placing format actions below the full-width format name are presentation-only. They do not alter event/format relationships, visibility, or stored dates.
- Catalog create/refine wording and RaceBook start-time rendering are presentation only; they do not alter event data or visibility.

- Showing `Voir mon plan` (catalog) or the `Mon plan` switch (RaceBook) for a runner-owned format instead of another create CTA is a catalog/RaceBook presentation decision. It does not change event visibility, event ownership, or organizer content.

- The shared Courses bootstrap, recoverable-error, empty-result, and pull-to-refresh presentation repeats the existing event/format query and visibility filters. It must not persist an empty result, alter event liveness, or turn a failed request into a catalog-empty conclusion.
- Expanding or compacting the Courses root header changes only layout. It must not re-run, widen, or reorder the event query outside the existing scroll/list behavior.

- Mobile Courses and onboarding now select only catalog event formats; the retired personal-race section does not change event grouping, visibility, favorites, or update behavior.
- Event-backed `Créer un plan` clicks include the public event id/name in PostHog for reporting, but do not mutate `race_events`; personal-race clicks intentionally omit parent-event context.
- Confirmed Material toggles and bounded per-item checked/missing snapshots reuse the existing public event/race analytics context but do not mutate `race_events`. Only published equipment identity/classification and item state accompany the event; persistence keys and notes stay out of PostHog.

- The 2026-09-14 iOS accessibility pass changes only mobile input, gesture, and motion presentation; it does not alter event fields, organizer JSON, visibility gates, or RaceBook read contracts.
- Publication origin is edition-scoped rather than event-scoped. Admin, Offert, Stripe, and virement changes must target the selected canonical edition and do not rewrite the parent event.
- The admin publication response may project generated invoice number/source beside an edition payment. Those fields come from the service-only payment ledger and do not add invoice or billing columns to `race_events`.

- Organizer bootstrap and event-detail reads must include all three nested format visibility flags. Masked/private formats use `is_live = false`; preview false/true distinguishes a format absent from the mobile app from a runner-visible course format. Private formats support plan creation for runners, while only active organizers receive the dimmed functional RaceBook preview. Both remain editable in the authorized web workspace.
- Organizer bootstrap and event-detail reads must also include the same edition-level effective Analytics decision. An event reload replaces the prior snapshot and must not reduce a complimentary grant to a tier-only fallback.
- Organizer payment invalidation must hide attached RaceBooks through edition rights without setting `race_events.is_live = false`; the event remains in free catalog discovery.
- Public RaceBook snapshots are tagged by event as well as race and edition. Event metadata/image edits mark every format draft dirty without invalidating the published version; effective visibility and publication changes invalidate the event tag. Private organizer publication reads remain uncached.
- The server-rendered public catalog uses a separate `public-races` tag. Successful organizer/admin event metadata, date, image, publication, visibility, and deletion writes invalidate it after persistence, except an organizer save that leaves the public lists unchanged (2026-12-28, see [public race discovery](../../03-business-rules/public-race-discovery.md#targeted-cache-purge-2026-12-28)); the 15-minute TTL covers invalidation failures.

- Keep event bib pickup as the default source. A format-level pickup is active only when `overrideEnabled` is explicitly true; absent/false values preserve the event fallback, and the format variant does not require geocoded metadata.

- Treat this table as live-schema-dependent until its create migration is found.
- Keep public web selects explicit. Do not expose `organizer_details`, ownership, membership, or other operational fields through the SEO catalog without a deliberate runner-facing contract.
- The deliberate public detail exception must stay server-only and sanitize parsed organizer details before rendering; never forward raw JSON, emergency contacts, last-minute messages, or private GPX identifiers.
- Never let a slug redirect bypass event visibility. A mapping under a hidden parent must resolve as not found until that event is public again.
- Do not add docs that claim exact constraints for `race_events` without verification.
- Code paths are real even though migration provenance is incomplete.
- Keep shared mobile event-row UI changes separate from race event query or schema changes.
- The focused mobile access section receives normalized event/format locations from the RaceBook route and must not query `race_events` directly.
- Do not group web catalog formats by `race_events.name`; two different event ids may legitimately share a display name, and different editions of one event must stay separate when `edition_id` exists.
- Do not use `races.created_by` to represent event organizer ownership for claimed public events.
- Organizer events remain public catalog rows independently from the admin Racebook publication review.
- Do not set `race_events.is_live = false` to hide one edition; that would hide every year. Use the edition visibility route, which scopes changes to attached formats.
- Do not persist the mobile 14-day edition rollover as event or format visibility. It is an in-memory selection over stable `races.edition_id` values and must leave organizer publication controls authoritative.
- Keep favorites event-scoped. Organizer updates always retain an event id and may additionally carry a child format id for title and navigation context.
- Keeping the mobile heart visible for guests is an account-conversion presentation rule only; it must not broaden event-favorite writes or event visibility.
- Keep the event-level catalog query narrow even with update previews: mobile should embed only the short recent history needed for instant sheet rendering, not the full announcement archive for every event.
- Deleting a manual announcement is an organizer-history action scoped by event membership; it must not mutate the parent event, its formats, or its favorite audience.
- Do not include `organizer_details` in public/mobile event queries unless the runner-facing contract is explicitly designed. The current exception is the live-format mobile Racebook flow, which still stays hidden for aid-station-only formats.
- Treat the emergency contact phone as published operational information: keep it inside the Racebook contract, normalize French values to `+33 X XX XX XX XX` on web parsing and mobile compatibility reads, and remove separators from the `tel:` action value.
- Keep website and social fields as validated HTTP(S) URLs. The shared parser may add `https://` only when the entered value is already a valid domain link; it must not turn arbitrary text into a URL.
- Organizer event/race mutation routes cannot set catalog live state. Organizer checkout requires event name/location, the selected edition range, and at least one complete format; an active edition RaceBook or Pro entitlement then permits publishing each complete Racebook without admin review.
- Organizer format visibility is an explicit three-state exception to independent catalog/RaceBook flags: masked is false/false/false, private is false/true/false, and public is true/true/true for `is_live` / preview / RaceBook live. Other code must not infer one flag from another outside this transition contract.
- Do not infer organizer write authorization from edition age; `/api/organizer/events/[id]` and child mutation routes rely on active event membership for past and future editions.
- Event deletion must collect edition sponsor logo paths before the edition cascade, then remove those `race-images` objects after the database delete succeeds.
- Event deletion must also collect draft and published edition-branding logo paths before the cascade and remove each distinct unreferenced object afterward.
- Do not store per-format equipment, dossard, or access differences on the event row; keep them in `races.organizer_details` behind their explicit override flags.
- GPX route/profile display preferences are also format-scoped in `races.organizer_details.gpxDisplay`; do not copy them onto `race_events` or treat them as event visibility.
- Stored format `runnerInfo` values remain in `races.organizer_details`, but mobile exposes them only while the format access override and runner-info section flag are both enabled.
- Do not move the canonical event location text out of `race_events.location`; geocoded location JSON is additive metadata for preview/navigation only.
- Do not infer city, department or region from `location` at read time. Unnormalized rows stay outside exact geographic filters until a trusted source populates their explicit fields.
- A country-only international row is intentional partial enrichment, not a failed commune lookup. Do not expose it in city/region/nearby filters until its anchor and stable locality identifiers are verified.
- Use territory-specific ISO country keys where they exist; TransLantau is catalogued under Hong Kong (`HK`), not mainland China (`CN`).
- Do not treat an anchor-city coordinate as course geometry or exact road distance. Nearby-city discovery is approximate until a dedicated geospatial route model exists.
- Do not edit the legacy event date fields as canonical organizer dates; update `race_event_editions` and let its trigger mirror the current range.
- Keep image decoding, size validation, WebP normalization, and long-cache upload in the server route; the database stores only the resulting versioned URL.
- Keep admin organizer review tolerant of missing yearly-edition joins: a failed `race_event_edition_requests -> race_events` read should not prevent the base event-claim review data from loading.
- Keep the full event list used by direct organizer assignment behind the admin service route; do not expose draft events through a public or ordinary authenticated selector.
- Keep generic website crawling bounded to prioritized same-origin pages. External registration, social, and activity-platform links are source references, not additional event pages to crawl into the `race_events` preview.
- Treat organizer-supplied `additionalUrls` as sources to classify, not authoritative candidates. Registration, results/archive, other, and unusable roles may appear in the audit but cannot create a format or event-field claim. Legacy one-pass `formatUrls` input remains a compatibility exception inside the parser.
- Expired import sessions cascade with event deletion, but normal cleanup must remove their temporary Storage objects before deleting session rows.

- The membership rule has one server-verified admin exception. Do not turn the complete Organizer selector into an unfiltered authenticated or public `race_events` read.
- Mobile may render validated event website/social links and the validated emergency contact in the image-backed RaceBook hero. The expanded hero displays the emergency number and call action; its compact safe-area state keeps a telephone icon before social links and clips long titles before those actions. This is presentation-only, and the values remain event-scoped validated links/contact data that never affect catalog or publication state.
- RaceBook exits replace the active route with Courses instead of reopening a previously viewed format. This route-stack behavior does not change event visibility, ownership, or publication state.
- Decorative location and access actions now use published edition accent variants. Personal Material completion is stored by exact `race_id` in `racebook_gear_checks`; neither change mutates event organizer metadata.
- Interactive ravito points and fullscreen map/profile presentation are derived from format-scoped GPX and station data. They do not use the event anchor coordinates as route geometry and do not mutate event metadata.

A format with at least one complete, effective supporter point counts as meaningful Livret coureur content. The runner `Où encourager` Course sub-tab (organizer module `Suivi coureur`) is driven by that normalized public point collection rather than a separate module response, so a newer published snapshot cannot hide a valid point. The points remain owned by the child `races` row and are removed through its cascade, not stored in event organizer JSON.

The mobile catalog may hide the image rail when no event/format thumbnail exists and may warn before creating a plan for a past `race_date`. Both are derived presentation; they do not rewrite the event date, image, edition visibility, or publication state.

## Mobile format sheet

The mobile sheet retains stable distance ordering, adds distance-range typography and equal outline actions, and hides plan creation for past formats unless the runner already owns a plan. These are presentation rules and do not mutate event or race rows.

Trail signature (2026-11-09): the runner RaceBook screen adds presentation only: faint contour lines in the hero derived from the already-loaded course elevation profile (drawn only when the organizer publishes it through `gpxDisplay.showElevationProfile`) and a ridge-line divider inside the course essentials card. It reads and writes no row of this domain and changes no query, payload or analytics event.

Trail signature iteration (2026-11-11): runner presentation only. In-page RaceBook Course, Profile and plan view selectors become trail tabs, map/transport links and the catalog format RaceBook action become signpost buttons, catalog format distance/D+ read as cotes, tab-bar blazes move to the left of the selected icon, the hero contours are lightened and the elevation profile gains a decorative summit flag and iso-line echo. No query, row, payload, navigation target or analytics event changes.


## Mobile presentation

The mobile catalog (`apps/mobile/app/(app)/catalog.tsx`) now shows its quick filters as kilometre-milestone `ChoiceChip`s behind a compass filter button (Favoris first, heart variant) and the race sheet favourite as a forest `HeartMark`; this is presentation only — queries, favourite writes and analytics events are unchanged. Since 2026-12-31 its search is the shared `SearchField` (magnifier, clear button); behavior is unchanged.

`RaceEventSummaryCard` (catalog race card) shows the RaceBook availability as a `StatusPill` wristband, counts and distances as `Cote`s, the favourite heart on the title line and a « Voir les distances » sign. It draws no course profile (removed on 2026-11-11) and the catalog no longer fetches format profiles. No data contract changes.

The RaceBook screen (`apps/mobile/app/(app)/race/[id]/racebook.tsx`) renders its last-minute update through `components/racebook/TapeAlertBanner` (orange/white tape strip, 44-point expand toggle) and passes the resolved start time to the plan invitation card; online data loading and writes are unchanged; when the API is unreachable it shows the device copy of the last published RaceBook (see `docs/03-business-rules/mobile-offline-access.md`).

The RaceBook Course map and profile cards open fullscreen through watch `IconAction`s (labels `racebookMapExpand` / `racebookProfileExpand`) instead of ad-hoc square buttons; behaviour unchanged.

The RaceBook weather alert renders through the same `TapeAlertBanner` as the last-minute message (replacing the former inline alert card); data unchanged.

The unread organizer-update marker (« NEW ») is a brand `StatusPill` wristband on event cards and in the update list; reads and writes are unchanged.

Sheets and modals use the shared `SheetHeader` (dotted trail handle, slender blaze, title, watch close button) and collapsible groups use `AccordionSection` (km borne with a count or icon, forest trail along the open content); UI only, data and queries unchanged.


The RaceBook Course map and profile cards are drawn without the contour corner (`contours={false}`), keeping the course visuals uncluttered.

The RaceBook hero no longer draws the course contour lines behind its header (the published elevation profile is still shown in the Course tab).

RaceBook onboarding guide cards now float above the RaceBook tab bar, and the post-tour « Envie d'aller plus loin ? » offer waits until the runner has opened two other tabs; « Créer mon plan » is a trail sign on the same creation path as the Course invite. Data and events are unchanged.

Guided screens never auto-open the keyboard; a guide card's acknowledgement is a secondary ticket when a ground-arrow skip sits beside it, and onboarding copy must match the real layout (RaceBook tabs are at the bottom).

## Related Docs



- [Schema Overview](../schema-overview.md)
- [Relationships](../relationships.md)
- [race_slug_redirects](race-slug-redirects.md)
- [GPX Import](../../03-business-rules/gpx-import.md)
- [Mobile App](../../01-architecture/mobile-app.md)

The mobile summary card now removes its image rail after an image load failure and uses the shared localized distance/range formatter. Neither behavior mutates event media, distances, dates, or visibility.

RaceBook polish (2026-11-09): the runner hero keeps the format/event thumbnail but renders it blurred (`blurRadius` 24) under a 90% organizer-primary veil, so no artwork text is readable behind the identity, omits the default `Solo` participation label, appends a `J-N`/`Aujourd'hui` countdown to the date line (hidden after race day), and moves its expanded block up with the collapse so titles never overlap and metrics are never clipped. Runner wording was simplified (`Où encourager`, `Barrière horaire`, `Sac d'allègement`, `Nourriture`, `Relais {n}`, weather-alert and partial-route sentences). Access transport notes turn pasted URLs into labelled buttons (`Réserver ma navette` / `Ouvrir le lien`) and bib pickup addresses without an organizer maps link fall back to a Google Maps search (`lib/racebookTextLinks.ts`). Profile cumulative tiles show `—` until the runner touches the curve.

Livret-first navigation (2026-11-09): catalog cards add a `Livret disponible` badge computed from the existing format publication flags, upcoming events sort before past ones, and the event sheet makes the RaceBook the primary format action. `Mes courses` reads `id,name,location,race_date,thumbnail_url` plus format publication flags for followed live events. Presentation only: no column, RLS or visibility rule changes.

Publication checks and partner slots (2026-11-09): pre-publication checks and the Matériel/hébergement partner slots read the built snapshot and their own table only. They do not read, write or change this domain's rows or contracts.

Catalog scroll performance (2026-11-09): the Courses list renders memoized `CatalogEventRow` rows (stable callbacks through a handler ref) over a memoized `RaceEventSummaryCard`, tunes FlatList virtualization (`initialNumToRender` 6, `maxToRenderPerBatch` 4, `windowSize` 9, `removeClippedSubviews` on Android), downsamples rail images (`resizeMethod="resize"`) and reads reduce-motion on favorite press instead of subscribing one accessibility listener per card. Presentation only: no query, payload, analytics event or favorite/update-read behavior changes.

Catalog end date (2026-11-14): `race_events.race_date` is the event start date. Mobile catalog visibility/sorting and `Mes courses` use the latest of this date and the formats' `races.race_date` (`getCatalogEventEndDate`), so a multi-day event stays visible and ongoing until its last format day ends.

Public course metadata prefixes a format name that does not contain the parent event name (`races` → `race_events.name`) as `Event — Format`, so generic format names stay unique in search titles; event-edition titles stay within 60 characters by shortening their suffix. No schema change.

Public web catalogue data quality (2026-11-22): web presentation only, no column or read change. Similar-race suggestions (`getSimilarRaces` in `apps/web/lib/race-discovery.ts`) keep only upcoming or undated formats and never the Trail TST demo event (`isDemoRaceEventId` in `apps/web/lib/demo-race.ts`, matched on this table's fixed id). The demo event's pages are `noindex` and stay out of the sitemap, and its placeholder `website_url` is never shown as a registration or official link. See [Public Race Discovery](../../03-business-rules/public-race-discovery.md#trail-tst-demo-and-catalogue-data-quality-2026-11-22).

Admin console (2026-11-23, lot 5): `GET /api/admin/event-publication-requests` also selects `race_event_editions.slug` (`editionSlug`) to link the admin edition panel to `/courses/evenements/<slug>`. Read-only addition; no column or rule changes.

## Admin audit journal (lot 7)

`app/api/admin/event-publication-requests/route.ts`, `app/api/admin/organizer-claims/route.ts`, `app/api/admin/race-events/[id]/route.ts`, `app/api/admin/race-events/[id]/thumbnail/route.ts`, `app/api/organizer/events/[id]/website-import/route.ts`, `app/api/race-catalog/route.ts` now export their write handlers through `withAdminAudit` (`apps/web/lib/admin-audit-log.ts`): each successful or server-failed call writes one best-effort line (`edition.publication`, `edition.pack`, `organizer.claim`, `catalog.event-update`, `catalog.image`, `catalog.event-import`, `catalog.race-create`) to the admin action journal ([`admin_audit_log`](./admin-audit-log.md), shown in `/admin/system/audit`). The request and response contracts, the business rules and the schema described here are unchanged.

Format pages (2026-11-23) also render distance-matched blog guides; no `race_events` read or contract change.

## Duplicate event merges (2026-11-23)

Course page titles and descriptions (`race-metadata.ts`, 2026-11-25) are cut on word boundaries and read only existing event/format names; no column or rule changes. Cleaning a stored name (migration `20261125090000`: `224km_XGTV` to `224km XGTV`) is a data fix on `races.name`, not on this table.

Event slugs are immutable (`assign_race_event_slug`), so merging two rows that describe the same event is a one-off migration: move editions, formats and every `event_id` reference to the kept event, fill its missing fields from the merged one, delete the merged row, then rename the kept slug to the clean base slug with the trigger disabled for that statement only, and add the retired hub slugs to `catalogSlugRedirects` in `apps/web/next.config.mjs`. First case: migration `20261123200000_merge_duplicate_marathon_du_mont_blanc_event.sql` kept `d1472716…` (2027 edition, 12 formats) and merged `08a81d9c…` (2026 edition, 2 formats) into `marathon-du-mont-blanc`. Do not dry-run such merges through the Supabase connector: write statements open a confirmation dialog that some clients cannot display.

## Course weather touch (2026-11-23)

The public race page mounts `CourseRaceDayWeather` (client component, fetched from `GET /api/race-weather`, so the ISR page output is unchanged) before « Informations pratiques ». It shows nothing for past races, more than 14 days before the race (since 2026-12-27), or when the forecast is unavailable. No data model change. See [Design Components](../../07-design-system/components.md) "Course weather".

No schema change from the course terrain web display (2026-11-26): the planner and public race page only read `races` through `/api/race-terrain`; on the public page the band sits inside the elevation profile card (`PublicElevationProfile` `footer` slot).

Mobile Matériel tab (2026-11-29, phone review of PR #950): the organizer's general instruction (notes) is shown before the affiliate or partner card, which is always the last block, and the « Envie d'aller plus loin ? » offer is hidden while the « Sac prêt ! » celebration is displayed; the display rules of the offer are unchanged.

Web Livret coureur (2026-12-02): the public race page of a format with a current public publication renders the app's five Livret tabs from that publication (`apps/web/lib/public-racebook.ts`, same gate and module mask as `/api/racebook-data`, cached and tagged reads). It reads the event defaults frozen in the publication, not live `race_events.organizer_details`; no event column, read path or RLS rule changes. Details: [Public Race Discovery](../../03-business-rules/public-race-discovery.md).

## Programme types in the supporter timeline (2026-12-17)

Event `organizer_details.programme[].type` gains `podium` (animation/concert/kids_race/briefing/village/podium/other), accepted by the organizer schema, the programme editor (« Podium »), the assisted import and the supporter-guide payload (`animationType`). In the Livret supporter timeline (web `SupporterGuideView.tsx`, mobile `courses/supporter-guide/[raceId].tsx`), a programme entry is labelled by its own type (Concert, Course enfants, Briefing, Village, Podium, « Programme » for other) instead of a generic « Animation », reminders reuse that label, concerts use a mic icon, and `podium` items use the trophy and sit under the Podiums filter (`guideTimelineKindOf` in `apps/mobile/lib/supporterGuide.ts`). Unknown types fall back to a generic icon and label for older clients. No migration: the type lives in JSON.

## Detail sheet (2026-12-18)

<!-- NEEDS REVIEW: 2026-12-18 — only this section and the sentences about the ravito / transport expansion and the Services rows were updated for the detail sheet; the rest of this doc was not re-read, so last_verified is not bumped. -->

Secondary information and organizer free text open in a bottom sheet instead of an inline collapse: `apps/mobile/components/themed/DetailSheet.tsx` (`DetailSheet`, `DetailSheetRow`, `DetailSheetNote`, `useDetailSheetItem`). Primary information stays visible in the list; a row is pressable (discreet forward chevron) only when it has something more to show. Four lists use it, each with one sheet for the whole list: the Livret supporter Programme (animations with a description or a place; « Y aller » builds a Maps search from the place and the edition town), `RacebookServicesSection` (services with a description; directions / website / call as labelled buttons through the same `onOpenUrl`), `RacebookAidStationsSection` (ravitos with organizer details, replacing the single-open inline expansion) and `RacebookAccessSection` (parking and shuttle rows, replacing the accordions; pasted links stay in the list and in the sheet footer). Both Livrets share the three RaceBook sections. `SupporterGuideTimelineEntry` gains an optional `description` (animation entries only, `schemaVersion` still 1): `parseProgramme()` in `apps/web/lib/supporter-guide.ts` now publishes the organizer's programme description, shown in full on the web Livret supporter and in the mobile sheet. No migration, no organizer editor change, no new analytics event: `racebook aid station opened` and `racebook access detail opened` now fire on each sheet opening. The last ravito viewed remains the target passed to the plan hand-off (`targetAidStationId`), but returning to the Livret no longer reopens it.

GPX download (2026-12-21): `races.organizer_details.gpxDisplay.allowDownload` (default `false`, organizer switch beside the route/profile switches) only adds or removes the public GPX download icon of `/courses/[slug]` and the web Livret (`PublicRaceDetail.gpxDownloadUrl`, `GET /api/race-catalog/[id]/gpx/download`, 404 when not allowed). No schema, RLS, visibility or publication change for this table or flow.

## Organizer dashboard loading and saving (2026-12-24)

<!-- NEEDS REVIEW: 2026-12-24 — this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

The dashboard and its event-detail read were reorganized (same requests, permissions and fields), see [Organizer Race Management](../../03-business-rules/organizer-race-management.md#data-safety-of-the-dashboard-saves-2026-12-24). No change to this document's subject.

Public tools race search (2026-12-27): `GET /api/race-estimate/races` returns the formats of the web catalogue that have a distance and a D+. `PublicRace` carries no stored-GPX flag: the planner opens a race without a GPX from these two values. The same search ranks formats by name, then offers the last edition of an event without an upcoming one. No schema, RLS, visibility or slug change. See [Public Race Discovery](../../03-business-rules/public-race-discovery.md#race-search-of-the-public-tools-2026-12-27).

Course page figures by UTMB Index (2026-12-27): `/courses/[slug]` computes the km-effort and times per UTMB Index from the distance and D+ already read, and the home page and blog articles link every indexable region. No schema, RLS, visibility or slug change. See [Public Race Discovery](../../03-business-rules/public-race-discovery.md#course-page-figures-by-utmb-index-2026-12-27).

Cutoff calculator link (2026-12-27): `/courses/[slug]` links to `/calculateur-barrieres-horaires`, which reads the start and cutoffs the page already publishes through `GET /api/race-estimate/cutoffs`. No schema, RLS, visibility or slug change. See [Public Race Discovery](../../03-business-rules/public-race-discovery.md#published-cutoffs-in-the-cutoff-calculator-2026-12-27).

Day of a cutoff (2026-12-27): the web now reads the day of a cutoff in the existing `organizer_details` JSON of the races and aid stations (`finishCutoffDayOffset`, `cutoffDayOffset`). `PublicRaceDetail` carries both. No schema, RLS, visibility or slug change. See [Public Race Discovery](../../03-business-rules/public-race-discovery.md#published-cutoffs-in-the-cutoff-calculator-2026-12-27).

Catalogue schedule without a Livret (2026-12-27): `PublicRaceDetail` exposes the stored start and cutoffs of a format when its event has no `race_event_organizers` row, active or revoked. No schema, RLS or slug change. See [Public Race Discovery](../../03-business-rules/public-race-discovery.md#catalogue-schedule-without-a-livret-2026-12-27).

## One GPX source per race (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

The code reads and writes only `gpx_storage_path` / `gpx_sha256` for the GPX and displays `location_text` for the place. The database keeps `gpx_path` / `gpx_hash` in step. See [Races: one source for the GPX and the place](races.md#one-source-for-the-gpx-and-the-place-2026-12-29). Nothing changes in this table.

## Clones no longer announce a missing GPX (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

The clone of an approved edition request no longer invents a GPX path. No event column, RLS or slug change. See [Organizer Race Management](../../03-business-rules/organizer-race-management.md#clones-no-longer-announce-a-missing-gpx-2026-12-29).

## Season (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

« Ma saison » and the « Quelle distance ? » sheet of the catalog read the event and its formats under the existing policies. Nothing is written. Rules: [Runner Season](../../03-business-rules/runner-season.md).

## Mobile Courses around a town and map (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

The mobile catalogue now selects `location_city`, `location_latitude` and `location_longitude` (`EVENT_CATALOG_SELECT`) with the anonymous key. The app compares them with the chosen town on the device. An event without a position is hidden while a town is chosen and never drawn on the map: the `event-geography` job fills it the next day. No schema, RLS or write change.
