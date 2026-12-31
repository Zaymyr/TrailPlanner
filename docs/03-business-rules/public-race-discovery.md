---
# Targeted cache purge (2026-12-28): `public-races` stays on list and slug reads only; an organizer save that leaves the public lists unchanged purges only its race, edition and event; the supporter guide is asked only for formats with a public Livret.
title: Public Race Discovery
# Supporter Guide structured access (2026-12-21): `SupporterGuidePayload.practical.access[]` gains optional `parkings` and `shuttleLines` (`SupporterGuideParking`, `SupporterGuideShuttleLine` in @trailplanner/shared, schemaVersion still 1, free text kept for older clients), built by `apps/web/lib/supporter-guide.ts` with the RaceBook rules (format list wins over the event list, hidden when the format switches the section off); the Livret supporter « Pratique » tab (web `SupporterGuideView.tsx`, mobile `courses/supporter-guide/[raceId].tsx` via `buildGuideAccessPresentation`) shows one block per parking and shuttle line like the RaceBook; no migration.
# Structured access display (2026-12-21): the RaceBook Accès sheet and the web Livret « Venir sur place » now render each structured parking (`access.parkings[]`) and shuttle line (`access.shuttleLines[]`) as its own block (address, capacity, free/paid, days, times incl. a lone start or end time, frequency, note, labelled Maps / booking buttons) instead of one flattened text line with raw Maps URLs; helpers `apps/mobile/lib/racebookAccessFormat.ts` and `apps/web/lib/livret-access-format.ts`; legacy free text unchanged; no schema, contract or analytics change.
scope: business-rule
last_verified: 2026-12-21
# One catalogue template (2026-12-28): `/courses` and every distance, region and month page render the same `CatalogPage` (same search, « Liste / Carte », cards, three closed lists of links); event and course pages end with the same « Autres courses » block. No read, schema, URL or indexation change.
# Catalogue map (2026-12-27): `/courses?vue=carte` shows the filtered events that have a position on a Leaflet map, one marker per town; the list stays the default and the only indexed view.
# « Près de moi » catalogue search (2026-12-27): `/courses` can be searched around a town or the visitor (radius 25/50/100/200 km, nearest first, straight-line distance to the town of the event). Coordinates come from the daily position job; URLs with a location are `noindex` and excluded in `robots.ts`.
# Collapsed catalogue formats (2026-12-27): event cards on `/courses` and the distance/region/month landing pages collapse every format behind a native `<details>` (« Voir les N formats » + distance range and highest D+); rows stay in the server HTML with their links; a single-format event keeps its row visible. The card header (date, title, place) is white on the veiled image or on the brand colour with a relief drawing, links to the event hub as a whole, and carries « S’inscrire »; the bottom « Voir l’événement » row is gone. Display only: no read, schema, RLS or visibility change.
# Complete catalogue reads (2026-12-24): PostgREST cuts any response at 1,000 rows, so catalogue lists are read page by page on `id` (`lib/supabase-paged-read.ts`) and sorted in code; `getPublicRaces` throws `PublicRacesUnavailableError` instead of returning a partial or empty list. No schema, RLS or visibility rule changes.
# AI-citable answers (2026-12-15): every course page renders a server-side answer summary under the hero and a visible « Questions fréquentes » block (distance/D+, cutoffs, finishing time, aid stations, date and start) mirrored in FAQPage JSON-LD (`race-faq.ts`); `/llms.txt` maps the site for AI assistants.
# Supabase outage handling (2026-12-15): public race reads time out after 8 s (GPX 15 s); when Supabase is unreachable or answers 5xx, slug resolution and the course detail throw `PublicRacesUnavailableError` so ISR keeps the last good page instead of caching a 404 or an empty page; the catalogue list was lenient until 2026-12-24.
# Search-intent metadata (2026-12-15): the course title hook names only the sections the page shows, led by « parcours » (« · parcours, temps & ravitos », shortened from the end); the meta description names « barrières horaires » when the page shows a finish or aid-station cutoff and no longer promises a trace or aid stations the format lacks.
# Thin catalogue races (2026-12-04): publication minimum is name + date + distance (+ location and source URL enforced in base); a format without D+, GPX or aid station stays listed but its course page is noindex, out of the sitemap, and its meta description promises nothing it does not show.
# Event hubs and landing pages (2026-11-22): permanent year-free event hubs (race_events.slug) are the indexable event pages and edition pages canonicalize to them; region (INSEE code) and month landing pages join the distance pages, all upcoming-only, paginated, ItemList, five-format minimum.
# Business card QR (2026-11-18): ?src=carte on the guide page redirects to /carte-visite (app on Android, Google Play / App Store listing otherwise).
# Livret supporter private preview (2026-11-18): the client guide page retries with the stored session token so an active organizer previews a private edition; public behavior unchanged.
# Shared-plan app gate (2026-11-17): app-store.ts gains detectMobileAppPlatform for the public crew page; course-page app bridge behavior is unchanged.
# Structured access phase (2026-11-15): public race pages summarize parking and shuttle collections without exposing each logistics record; historical text remains the fallback.
ai_priority: high
related_files:
  - apps/web/lib/public-catalogue-schedule.ts
  - apps/web/lib/race-seo-quality.ts
  - apps/web/lib/race-seo-quality.test.ts
  - apps/web/app/courses/evenements/[slug]/suivre/page.tsx
  - apps/web/lib/public-supporter-guide.ts
  - apps/web/lib/public-supporter-guide.test.ts
  - apps/web/app/livret-coureur/page.tsx
  - scripts/demo-gpx/generate-trail-tst-gpx.mjs
  - scripts/demo-gpx/upload-trail-tst-gpx.mjs
  - apps/web/app/livret-supporter/page.tsx
  - apps/web/components/landing/LivretProductPage.tsx
  - apps/web/app/courses/supporter-guide/[raceId]/page.tsx
  - apps/web/app/courses/supporter-guide/[raceId]/SupporterGuideView.tsx
  - apps/web/lib/public-racebook.ts
  - apps/web/lib/public-racebook-view.ts
  - apps/web/lib/public-racebook-view.test.ts
  - apps/web/lib/public-racebook-text.ts
  - apps/web/app/courses/_components/livret/RaceLivret.tsx
  - apps/web/app/courses/_components/livret/LivretTabs.tsx
  - apps/web/app/courses/_components/livret/LivretPanels.tsx
  - apps/web/app/courses/_components/livret/LivretLive.tsx
  - apps/web/app/courses/_components/livret/icons.tsx
  - apps/web/components/course-weather/CourseStationWeather.tsx
  - supabase/migrations/20260824164101_manage_organizer_edition_visibility_and_deletion.sql
  - supabase/migrations/20260828161008_add_race_slug_redirects.sql
  - supabase/migrations/20260910074418_add_normalized_race_event_geography.sql
  - supabase/migrations/20260910082051_backfill_catalog_race_event_geography.sql
  - supabase/migrations/20260910083131_correct_translantau_country_code.sql
  - supabase/migrations/20260910103118_enrich_catalog_through_may_2027.sql
  - supabase/migrations/20260923070437_separate_web_and_mobile_race_visibility.sql
  - supabase/migrations/20260923064926_backfill_public_race_event_website_urls.sql
  - supabase/tests/race_slug_redirects_checks.sql
  - supabase/tests/web_race_visibility_checks.sql
  - supabase/migrations/20261113200326_add_race_event_edition_slugs.sql
  - supabase/tests/race_event_edition_slug_redirects_checks.sql
  - apps/web/lib/public-races.ts
  - apps/web/lib/supabase-paged-read.ts
  - apps/web/lib/supabase-paged-read.test.ts
  - apps/web/lib/public-race-cache.ts
  - apps/web/lib/public-catalog-state.ts
  - apps/web/lib/public-catalog-state.test.ts
  - apps/web/lib/public-race-cache.test.ts
  - apps/web/lib/public-race-events.ts
  - apps/web/lib/public-race-events.test.ts
  - apps/web/lib/public-race-detail.ts
  - apps/web/lib/public-race-detail.test.ts
  - apps/web/lib/race-discovery.ts
  - apps/web/app/courses/page.tsx
  - apps/web/app/courses/catalog-query.ts
  - apps/web/app/courses/catalog-location.ts
  - apps/web/app/courses/catalog-choices.ts
  - apps/web/app/courses/catalog-choices.test.ts
  - apps/web/app/courses/_components/CatalogChoiceFields.tsx
  - apps/web/app/courses/_components/CatalogChoiceFields.test.ts
  - apps/web/app/courses/_components/CatalogLocationField.tsx
  - apps/web/app/courses/_components/CatalogMap.tsx
  - apps/web/app/courses/_components/CatalogMapClient.tsx
  - apps/web/app/courses/_components/catalog-map.ts
  - apps/web/app/courses/_components/catalog-map.test.ts
  - apps/web/app/courses/_components/CatalogLocationField.test.ts
  - apps/web/lib/geo-distance.ts
  - apps/web/app/courses/catalog-query.test.ts
  - apps/web/app/courses/[slug]/page.tsx
  - apps/web/app/courses/[slug]/race-structured-data.ts
  - apps/web/app/courses/[slug]/race-structured-data.test.ts
  - apps/web/app/courses/[slug]/race-time-estimates.ts
  - apps/web/app/courses/[slug]/race-time-estimates.test.ts
  - apps/web/app/courses/[slug]/race-faq.ts
  - apps/web/app/courses/[slug]/race-faq.test.ts
  - apps/web/app/llms.txt/route.ts
  - apps/web/app/llms.txt/llms-content.ts
  - apps/web/app/llms.txt/llms-content.test.ts
  - apps/web/app/courses/_components/RaceTimeEstimates.tsx
  - apps/web/app/courses/_components/RaceSectionTabs.tsx
  - apps/web/app/courses/_components/PublicHeroShell.tsx
  - apps/web/app/api/race-estimate/route.ts
  - apps/web/app/api/race-estimate/route.test.ts
  - apps/web/app/api/race-estimate/races/route.ts
  - apps/web/app/api/race-estimate/races/route.test.ts
  - apps/web/app/api/race-estimate/cutoffs/route.ts
  - apps/web/app/api/race-estimate/cutoffs/route.test.ts
  - apps/web/lib/race-cutoffs.ts
  - apps/web/lib/race-cutoffs.test.ts
  - apps/web/lib/race-cutoffs-contract.ts
  - apps/web/lib/finish-cutoff-day.ts
  - apps/web/lib/finish-cutoff-day.test.ts
  - apps/web/lib/race-estimate-course.ts
  - apps/web/lib/race-estimate-search.ts
  - apps/web/lib/race-estimate-search.test.ts
  - apps/web/lib/km-effort.ts
  - apps/web/lib/km-effort.test.ts
  - apps/web/app/calculateur-km-effort/page.tsx
  - apps/web/app/courses/evenements/[slug]/page.tsx
  - apps/web/app/courses/evenements/[slug]/event-structured-data.ts
  - apps/web/app/courses/evenements/[slug]/event-structured-data.test.ts
  - apps/web/app/courses/evenements/[slug]/event-edition-status.ts
  - apps/web/app/courses/evenements/[slug]/event-edition-status.test.ts
  - apps/web/app/courses/_components/RaceCatalogFilter.tsx
  - apps/web/app/courses/_components/RaceCatalogFilter.test.ts
  - apps/web/app/courses/_components/catalog-display.ts
  - apps/web/app/courses/_components/catalog-display.test.ts
  - apps/web/app/courses/_components/DemoRaceBadge.tsx
  - apps/web/app/courses/_components/StickyEstimateBar.tsx
  - apps/web/lib/demo-race.ts
  - apps/web/lib/public-sitemap.ts
  - apps/web/app/sitemap.xml/route.ts
  - apps/web/app/sitemaps/[section]/route.ts
  - apps/web/app/courses/_components/RaceCards.tsx
  - apps/web/app/courses/_components/LandingLinkLists.tsx
  - apps/web/app/courses/_components/CourseDiscoveryLinks.tsx
  - apps/web/app/courses/_components/PublicRaceShare.tsx
  - apps/web/app/courses/_components/PublicElevationProfile.tsx
  - apps/web/app/courses/_components/RaceHeroSummary.tsx
  - apps/web/app/courses/_components/RaceRouteExplorer.tsx
  - apps/web/app/courses/_components/RaceAidStationsTimeline.tsx
  - apps/web/app/courses/_components/RunnerAppBridge.tsx
  - apps/web/app/courses/_components/OtherRaces.tsx
  - apps/web/components/ui/accordion.tsx
  - apps/web/app/courses/PublicRaceShare.test.ts
  - apps/web/app/courses/distances/[category]/[[...page]]/page.tsx
  - apps/web/app/courses/regions/[region]/[[...page]]/page.tsx
  - apps/web/app/courses/mois/[month]/[[...page]]/page.tsx
  - apps/web/app/courses/_components/CatalogPage.tsx
  - apps/web/app/courses/catalog-selection.ts
  - apps/web/app/courses/catalog-selection.test.ts
  - apps/web/lib/race-landing-pages.ts
  - apps/web/lib/race-landing-pages.test.ts
  - apps/web/app/courses/evenements/[slug]/EventEditionSections.tsx
  - apps/web/app/courses/evenements/[slug]/event-hub.ts
  - apps/web/app/courses/evenements/[slug]/event-hub.test.ts
  - supabase/migrations/20261122230000_add_race_event_slugs_and_region_codes.sql
  - supabase/tests/race_event_slugs_checks.sql
  - apps/web/app/courses/race-discovery.test.ts
  - apps/web/lib/public-races.test.ts
  - apps/web/app/courses/[slug]/page.test.ts
  - apps/web/app/courses/[slug]/race-metadata.ts
  - supabase/migrations/20261125090000_fix_accent_stripped_race_slugs.sql
  - apps/web/lib/app-store.ts
  - scripts/audit-public-race-slugs.mjs
  - scripts/audit-public-race-slugs.test.mjs
  - scripts/optimize-supabase-race-images.mjs
related_tables:
  - race_events
  - races
  - race_slug_redirects
  - race_event_editions
  - race_event_edition_slug_redirects
---

Supabase outage (2026-12-15): a course page never answers 404 or renders an empty detail because Supabase was unreachable. Reads time out after 8 s; slug resolution (`resolvePublicRaceSlug`) and `getPublicRaceDetail` throw `PublicRacesUnavailableError` on a network failure, timeout or 5xx, so the render fails and Next keeps serving the last generated page. A genuine miss (empty answer) still gives a 404.

# Public Race Discovery

Supporter Guide format identification (2026-11-15): each format gets a colour from the `colors.formats` token, assigned by increasing distance (same rule on app and web). Programme rows show a round badge in the format colour with a type icon (start ▶, expected arrival / last runner clock, podium trophy, animation by type), the moment label in that colour and a coloured dot before the race name; past rows turn grey with a check. The « Je suis » checkboxes and the Suivre / Pratique race tabs carry the same colour, acting as the legend. Animations keep the brand colour.

Supporter Guide course line endpoints (2026-11-15): `addCourseEndpoints` opens every `formats[].stops` line with a start stop (`endpoint: "start"`, km 0, `startTimes` — wave names only when there are several SAS — and start-area directions) and closes it with the finish (`endpoint: "finish"`: the organizer « Arrivée » checkpoint is enriched, otherwise a finish stop is added) carrying `expectedArrivals`, the resolved finish cutoff and finish directions. A single wave is never labelled (no « Départ commun ») in the programme either.

On the public Supporter Guide page the « Courses suivies » checkboxes (labelled « Je suis » before 2026-12-02) filter the programme only; fully past days are dimmed and collapsed (expandable) by default.

The Supporter Guide timeline adds `arrival_estimate` entries (official start + estimated winning time, `audience` men/women, multi-day aware) and event-wide `animation` entries (`eventWide`, `endTime`, `animationType`) shown whatever races are followed; Programme gains an Animations tab and the Arrivées tab groups expected first arrivals with the last-runner finish cutoff.

The public Supporter Guide page offers type tabs, a « Courses suivies » race filter (« Je suis » before 2026-12-02), the live race-day markers and one card per place (ravito + cheering points merged).

Course page time estimates (2026-11-16): `/courses/[slug]` shows « Combien de temps pour finir … ? » with three reference levels (comfortable flat pace 5:00, 6:30 and 8:00 /km) computed by `buildReferenceEstimates` with the planner effort model (`quick-estimate.ts`, see Pacing Algorithm). They are published only when the format has a known distance **and** D+, are labelled as Pace Yourself estimates excluding pauses, and never replace official cutoffs. The fastest–slowest range is reused in the meta description and the `SportsEvent.description`, so the snippet and the page show the same figures. This is the only derived duration the page may show; difficulty, weather and other facts still must not be generated.

Account-free estimate (2026-11-16): `POST /api/race-estimate` (`catalogRaceId` + comfortable flat pace and/or UTMB Index, IP rate-limited 20/min) re-resolves the race through `getPublicRaces` and `getPublicRaceDetail`, so the same web-public gates apply. It returns only aggregated times (total, average pace, per-ravito elapsed time) — never route points, coordinates or the GPX. The planner uses it for anonymous visitors arriving from a course page in runner mode.

Event JSON-LD references (2026-11-16): Search Console reported nested Events missing `startDate`, `organizer`, `eventStatus`, `offers`, `endDate` and `image`. The nested Events were first reduced to bare `{"@id": "<canonical url>#event"}` references, which did not solve it: the Search Console export of 2026-12-30 still counted 9 invalid items for 9 valid ones, each missing every field (`name`, `startDate`, `location`, `image`, `description`, `organizer`). Google does not follow an `@id` to another page and reads the nested node as an empty Event. Since 2026-12-31 a page publishes exactly one Event: no `superEvent` on a format, no `subEvent` on an edition or hub (neither is a property Google uses). The breadcrumb and the page links carry the relation. Every emitted `SportsEvent` has an `image` (format/event image, otherwise the absolute shared social image), and the edition `Place` adds a `PostalAddress` from the formats' normalized parent-event city/region/country when available. `performer` stays absent: no verified performer exists for a race.

Catalog and event page layout (2026-11-16): `/courses` uses a compact header, a compact GET form (sticky only from `lg` on screens at least 900 px high) and a 1/2/3-column grid of event cards. Each card shows a header, then the formats. Since 2026-12-27 the header (`CardHeader`, shared with standalone races) is about 110 px high and always white on dark: on the event image under a veil dark enough for a white poster, or on the brand colour with a decorative relief when there is no image (most events). It carries the date and « S’inscrire » (official site, new tab) on the first line, then the event name and the place; the name is the only link to the event hub and its hit area covers the whole header, under the registration button. There is no bottom action row any more. Since 2026-12-27 an event with several formats shows one closed native `<details>` line (« Voir les N formats », distance range and highest D+ from `getFormatsRangeLabel`) that opens onto every format row (distance badge, label, D+, date when formats differ); an event with one format shows its row directly. The collapsed rows must stay in the server HTML (no client-side conditional render) so every format link remains crawlable. The same card (`RaceCards.tsx`) is used by the distance, region and month landing pages, and since 2026-12-28 by the similar races of a course page. Inside an event context the row label drops a leading copy of the event name (`getFormatLabelWithinEvent`, display only; the link `title` keeps the full name). `/courses/evenements/[slug]` reuses `PublicHeroShell` (formats, distance range, max D+, day count), lists formats sorted by distance with a stopwatch link to the account-free estimate for each, then common information, app bridge and the factual overview.

Course page layout (2026-11-16, metric strip and sticky bar updated 2026-11-22, section order and folded blocks superseded by [Shorter course page](#shorter-course-page-2026-12-27)): (Layout of a format without a published Livret coureur since 2026-12-02; with one, see « Web Livret coureur and Livret supporter aligned on the app ».) app-style hero (the event image as a blurred, veiled backdrop carrying event/name/date/location, with the whole image shown contained on a light plate (organizer logos are often dark artwork on a transparent background) below the title on phones and beside it from `sm`, under a forest-dark veil, so posters with text never sit under the title, metric strip — distance, D+, D−, departure, cutoff, ravitos, max altitude — then the estimate CTA and the registration link), a sticky section tab bar (`RaceSectionTabs`), the reference times, route/profile, ravitos, practical information, app bridge, a compact carbohydrate-calculator link, « À propos » overview, discovery and official links. A fixed bottom estimate CTA (`StickyEstimateBar`) is used below `lg`; it stays hidden while the hero estimate button is on screen (IntersectionObserver on `HERO_ESTIMATE_CTA_ID`) and slides in once it has scrolled away. On phones the `PublicHeroShell` metric strip wraps into rows (3 + 2 for five metrics, 2 + 2 for four) instead of scrolling, so no label is cut at the screen edge; from `sm` it is a single scrollable row. `RaceMetricsDetails` is removed: its D−/altitude values live in the hero strip. On mobile the page relies on the RootChrome horizontal padding only.

The web Supporter Guide programme is grouped by calendar day from the server `timeline`, with localized dates/distances and cutoffs labelled with their weekday when they fall after the race day.

`/courses/supporter-guide/[raceId]` is the public, mobile-first Livret supporter route. It is intentionally `noindex`, uses the same publication cache tags as RaceBook output, and returns unavailable when no visible format has a current immutable publication. Its UUID selects the edition; the payload may include every public, preview-visible published format in that edition. An active organizer of the event also opens it for a private edition: the client retries with the stored session token and shows the organizer preview banner; anonymous visitors still get unavailable. A visit tagged `?src=plaquette` (the printed organizer brochure QR code, see `apps/web/lib/demo-app-link.ts`) is redirected to `/demo` before rendering, which opens the app on Android or the organizer landing page otherwise. A visit tagged `?src=carte` (the printed business card QR code) is redirected to `/carte-visite`, which opens the app on Android or sends the visitor to the Google Play / App Store listing (`/links` on desktop). Any other `src` value renders the guide normally.

The public course practical section (and, since 2026-12-02, the Dossard tab of a published Livret) may show `thirdPartyPickupConditions` only when the bib-pickup module is public and third-party pickup is allowed. This additive copy does not participate in catalog eligibility, search, canonical identity, slug resolution, ISR visibility, or structured-data selection.

## Purpose

This document defines which public race pages Pace Yourself may expose to search engines and how the catalog creates useful internal links without inventing missing race facts.

## Key Concepts

- Web-public race: a `races` row where both `web_catalog_is_live` and `is_public` are true, under a live optional parent event.
- Mobile-visible edition: a `race_event_editions` row whose `is_visible` flag permits attached formats to participate in mobile course/RaceBook discovery; it does not remove an already published web page.
- Event edition format: another public race attached to the same non-null `event_id + edition_id`; legacy rows without an edition fall back to `event_id`.
- Similar race: an upcoming or undated race from another event ordered by distance difference, then elevation difference when both elevations exist.
- Demo event: the fixed Trail TST event (`DEMO_EVENT_ID`, `isDemoRaceEventId` in `apps/web/lib/demo-race.ts`), the target of the printed brochure and business card QR codes.
- Indexable selection: a deterministic landing page based only on structured fields and containing at least five public races.
- Normalized geography: explicit country, region, department and city fields, not a region guessed from `location` or `location_text`.
- Former slug: a durable `race_slug_redirects.old_slug` mapping to the stable race id.
- App bridge: the public course page may promise the Livret coureur only when `racebook_is_live` is true and the attached edition is mobile-visible; otherwise it uses generic app preparation copy.
- `lib/app-store.ts` also exports `detectMobileAppPlatform`, used by the shared-plan app gate; course-page store resolution (`resolveAppStoreTarget`) is unchanged.
- Former slug: a durable format or event-edition redirect mapping to a stable row id.

## Public Race Detail Pages

Grouped event cards use the earliest and latest valid format dates for a compact French date range. A single shared valid date keeps the full date; a partially undated group stays explicit instead of implying that every format is dated. Different format locations collapse to the normalized common event city when one is available, otherwise to the number of distinct known departure labels. Each format row still prints its own date and location, including an explicit confirmation placeholder for missing facts.

The lightweight catalog contract allowlists the parent event's canonical `race_events.website_url` alongside the format's `races.external_site_url`. The primary `S’inscrire` action uses the event website first, falls back to the format URL for a standalone or missing-event link, opens in a new tab, and is omitted unless the selected value is HTTP(S). The same rule applies to the course hero and the existing official-source list without exposing raw organizer JSON.

Each current public slug resolves to `/courses/[slug]`. A known former slug reloads the target through the same current visibility checks, emits canonical metadata for the current URL, then returns a permanent redirect. Unknown mappings and targets that are no longer public remain not found and noindex.

The dynamic route returns no build-time parameters. The first request for a current or former slug generates the route through ISR, then the normal 15-minute page revalidation applies. This prevents a deployment from replaying every public race detail query and private GPX read while the sitemap continues to expose the canonical URL of every upcoming format.

The lightweight `PublicRace` catalog contract contains identity, `eventId`, `editionId`, format/event image URLs, date, display location, normalized city/department/region/country labels, an allowlisted array of searchable location labels, distance, D+, slug, the format official URL, and the parent event website used by the registration CTA. Searchable labels come only from the format's two public location strings and the parent event's public location, city, department, region, and country; codes, organizer JSON and operational fields stay outside the client DTO. Since 2026-12-27 the server contract also carries the event's town-centre `latitude` / `longitude` (nullable), used on the server for the distance filter. Only the map view sends them to the browser, one pair per town. Its server-only, explicit-column service read requires `races.web_catalog_is_live`, `races.is_public`, and a live optional parent event; it deliberately does not consult mobile edition visibility or broaden direct client RLS. The separate server-only `PublicRaceDetail` repeats those web gates before reading organizer details, edition dates, ravitos, or the private GPX. It maps only the runner-facing fields required by the page and never serializes either raw organizer JSON object. In particular, the event emergency contact and `services.lastMinuteMessage` are excluded from the DTO even when present in the stored event data.

The detail page applies the established event/format inheritance parser for schedule, equipment, bib pickup, access, runner information and services. Since 2026-12-02 this live-table contract feeds the hero, metadata, structured data and the layout of a format without a published Livret; a published Livret is rendered from its publication instead (`getPublicRacebook`), so the page shows what the organizer published, like the app, not unpublished draft edits. Before serializing practical content, it also requires `racebook_is_live` and applies the effective edition/module entitlement, including active edition capability grants. Those public entitlement, grant, and module-setting reads participate in the same 15-minute ISR data-cache window as the other detail reads; they must never reuse the private Organizer `no-store` loaders and turn an already static course route dynamic during revalidation. Higher-tier drafts and disabled modules therefore remain private even while the catalog identity page stays public.

Aid stations have a narrower public summary contract. Every web-public format may expose only station id, name, kilometer, and the water/solid flags, even without an Organizer offer or a published Livret coureur. Detailed cutoff, altitude, cumulative elevation, assistance, drop-bag, note, relay, and product information remains absent from the server payload unless the Livret is published and the effective `aid_stations` module is active, with one exception for start times and cutoffs, see [Catalogue schedule without a Livret](#catalogue-schedule-without-a-livret-2026-12-27). An explicit race-level `aid_stations = false` setting removes both summary and details. When only the summary is available, the page keeps the route/profile markers and ordered timeline, then links to the app without promising unpublished detail.

Outside that summary exception, the loader exposes only available covered values, D+/D-, altitude bounds, participation mode, format then event official websites, and event social profiles. It must not generate course difficulty, expected duration, weather, aid-station values, or other claims from absent source data.

When a private GPX object exists, the server downloads and parses it only after every visibility gate succeeds. The browser receives a bounded route/elevation preview of about 600 points, never the GPX file or Storage path. Invalid or absent GPX degrades to a detail page without map/profile, and the public page offers no GPX download action.

The page always exposes `BreadcrumbList` structured data and exposes `SportsEvent` only when the format has a valid calendar `startDate` in strict `YYYY-MM-DD` form. Its `Place` may use the verified start label, start coordinates, start-address string, and normalized parent city/region/country; unavailable postal components are omitted and a place name is never inserted into `PostalAddress`. `eventStatus` is `EventScheduled` only while the format (its `endDate` when emitted, otherwise its `startDate`) has not passed in Europe/Paris, because the current schema has no cancellation/postponement status. schema.org has no "finished" `EventStatusType`, so a past format keeps its factual `SportsEvent` (the edition page references its `@id`) but omits `eventStatus` and the registration `Offer`, which both describe an event still to come. The edition `SportsEvent` applies the same rule to its inclusive `end_date`. The organizer is the known event identity (falling back to the format identity) with its official HTTP(S) website when available. The registration action becomes an `Offer` containing only its URL; price, currency, and availability remain absent because the catalog does not store them.

`endDate` remains the same date for a single-day edition. A later canonical edition end is emitted only when unambiguous stored start and finish-cutoff clocks prove an overnight format by wrapping past midnight; prose or incomplete clocks cannot establish that fact. Open Graph and Twitter use the format image first, the event image second, and the shared Pace Yourself social image last. SEO titles are capped at 60 characters and reserve a factual distance/year suffix; when the full name fits, a distance already present in the name is not repeated and a hook naming the sections the page shows is appended if it still fits (since 2026-12-15: « parcours » when a GPX exists, « temps » when D+ gives reference times, « ravitos » when aid stations exist, in that order, the longest variant that fits, dropping the last facts first; before, « · temps & ravitos » was appended unconditionally). A format name that does not contain its parent event name is prefixed as `Event — Format` in the title and description, so generic names (« 10 km ») stay unique across events. Names are cleaned of ®/™ and underscores, and a leading part of the format name that repeats the event is dropped. When `<identity> | <distance> · <year>` is too long, `buildShorterIdentities` tries, in order: the format with the full event, the format with the event minus « by UTMB », the format alone when it is distinctive (a non-generic word such as « Ultra-Trail des Chevaliers » or « OCC », never « Trail 22 km »), then the format with the leading words of the event; the last resort is a word-boundary cut with « … ». A title is never cut inside a word (the former head…tail cut is gone; on the 843 live public races of 2026-11-25, titles ending with « … » went from 300 to 7, none over 60 characters, no duplicate). Name matching (`normalizeForMatch`) ignores accents, spaces and punctuation (’ and '). Event-edition titles keep `Event Year` within 60 characters by shortening the « formats, parcours et ravitos » suffix before truncating the name. Descriptions are capped at 160 characters and end with the reference time range (or a generic estimate invitation when no range can be computed); they prefer a complete sentence, dropping the long hook, then the location, then trying the shorter identities before any truncation (`truncateSeoText` cuts at the last space; none of the 843 live descriptions ends with « … »). It links to:

- other published formats sharing the same event edition, with the legacy event-only fallback when `edition_id` is absent;
- up to three published, upcoming or undated races from other events with the nearest distance, using elevation only as a tie-breaker (a finished format and the Trail TST demo are never suggested);
- the planner at `/race-planner?catalogRaceId=<race-id>` (hero, reference-times block, desktop aside and mobile fixed bar) and the carbohydrate calculator;
- distinct format/event official sources and available official event social profiles.

Sharing uses the native Web Share sheet when available, which lets installed mobile apps such as Instagram participate. Facebook remains a direct action, copy is always explicit, and the main action falls back to copy when Web Share is unavailable. Native cancellation does not trigger a surprise copy. Missing Clipboard support falls back to the browser copy command and reports success/failure through an accessible live status.

### Answers for search engines and AI assistants (2026-12-15)

Runners ask search engines and AI assistants « barrière horaire de X », « temps pour finir X », « parcours X ». The course page answers in server-rendered text, not only in metric tiles and accordions:

- in « À propos » (right under the hero until 2026-12-27), `buildRaceAnswerSummary` prints one or two sentences: name, distance and D+, date, place, start time, then the reference time range, the finish cutoff (or the Livret maximum time) and the aid-station count;
- before « À propos », a visible « Questions fréquentes sur X » block built by `buildRaceFaq` (questions phrased « X : quelle est la barrière horaire ? », so no French elision issue with the course name): distance and D+/D−/max altitude, cutoff (finish clock with start clock, Livret maximum time, intermediate aid-station cutoffs sorted by km, cutoff note), finishing time per reference level with its flat pace, aid stations (first 12 listed by km), date, place and start;
- each question is a native `<details>`, folded, whose visible title drops the course name (`getShortFaqQuestion`, the block title carries it); the answer stays in the server HTML;
- the same questions, with the course name, are emitted as `FAQPage` JSON-LD (`@id` `<canonical>#faq`), except on the Trail TST demo.

A published Livret's start, finish cutoff and maximum duration win over the live-table schedule, as in the hero. A question whose facts are missing is omitted, never answered vaguely; intermediate cutoffs only appear when the detailed aid-station contract is public (published Livret with the `aid_stations` module) or when they belong to the catalogue schedule below.

`/llms.txt` (`app/llms.txt/route.ts`, same 15-minute revalidation as the sitemap) is a Markdown map of the site following llmstxt.org: product summary, how a course page answers, tools (planner, `/outils` hub, km-effort, trail time, cutoff and carbohydrate calculators, methodology), the catalogue with the indexable distance, region and month landing pages (same five-format threshold, demo excluded), Livret and organizer pages, French blog guides, then an Optional section with the sitemap.

### Catalogue schedule without a Livret (2026-12-27)

<!-- NEEDS REVIEW: 2026-12-27 — this section and the sentences it changes were checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

A web-public format without a published Livret exposes `schedule.startTime`, `finishCutoffTime` (with its day), `cutoffNote`, and the cutoff of each aid station. They feed the hero, summary, FAQ, JSON-LD, metadata and cutoff calculator through the existing components. `getPublicRaceDetail` applies the conditions with `lib/public-catalogue-schedule.ts`; all must hold:

- the event has no `race_event_organizers` row, active or revoked, since a stored schedule may then be an unpublished draft. A refused lookup hides the schedule; an unreachable Supabase fails the render so ISR keeps the last good page;
- the race has no explicit `aid_stations = false` setting;
- the schedule, or the station for its own cutoff, is not `provisional`, and its edition key (`sourceEdition`, `source_edition`, `edition`, `edition_year`), when present, contains the race year.

Doubtful values are left out: a finish clock and note when the note names another year (the start stays), a note that only says the cutoffs are unknown or unconfirmed, and a finish clock without a day that would require more than 12 km/h on the race day (it belongs to a later day; the note stays). Altitude, assistance, drop bags, notes, products and every other practical module stay behind the Livret. A published Livret is unchanged.

### Shorter course page (2026-12-27)

On a phone the page of a format with cutoffs was about 6,000 px long and gave the start time six times. Each fact now has one place, and secondary content is folded, never removed from the server HTML:

- order: hero, tabs, reference times, route, « Ravitos et barrières horaires », weather, practical information, FAQ, app bridge, « À propos », related guides, similar races, official links;
- `RaceAidStationsTimeline` carries the start time, each station cutoff and the finish cutoff on the right of its row, with the cutoff note below. « Horaires et barrières » in the practical block only remains for a format without aid stations;
- the route section and its tab exist only with a trace. The « Parcours » tab never opens an empty section;
- the UTMB Index times are folded; on phones the « Et toi ? » estimate block is hidden, since the hero button then the fixed bar carry the same action (the `estimates_section` placement therefore only counts from `sm`);
- sibling formats are linked once, by the hero chips. « Autres courses » only shows similar races from other events, then the ways back into the catalogue (see [One template for the whole catalogue](#one-template-for-the-whole-catalogue-2026-12-28));
- the carbohydrate calculator link is the first line of « Pour préparer cette course »;
- `CourseRaceDayWeather` renders nothing, and calls nothing, more than 14 days before the race (the forecast opens 9 days before);
- a cutoff on a later day shows it: « J+1 · 03:30 » in the hero and timeline (`formatCutoffClock`), « 03:30 le lendemain » in sentences.

The Livret tabs are unchanged; a page with a Livret gets the shared changes (folded index times and FAQ, « À propos », guides, no sibling format in « Autres courses »).

## Catalog Event Grouping

Every public edition with at least one web-public format has one `/courses/evenements/<edition-slug>` page. Since 2026-11-22 its canonical is the permanent event hub (see below) whenever the event has a slug; the edition page stays reachable, keeps its own content and JSON-LD, and its breadcrumb goes through the hub. It lists only that edition's public formats (sorted by distance), their factual distance, D+, date and ravito count, and sanitized practical information inherited from the event. It emits one `SportsEvent` for the edition, without `subEvent` (see the 2026-12-31 rule above). Former edition slugs permanently redirect after the current event and format visibility gates are rechecked. The sitemap lists the event hub instead of edition URLs (an edition URL only when its event has no hub slug) and uses the newest format timestamp available; station rows currently have no `updated_at`, so station-only changes cannot improve `<lastmod>` evidence.

After the inclusive `end_date` has passed in Europe/Paris, an edition page shows an “Édition terminée” banner; if the same event has a later edition with at least one web-public format, the banner links directly to it, otherwise to the hub (« Toutes les éditions »). An already-published later edition is also highlighted from a non-past page. A finished edition no longer shows the « S’inscrire » action (the official-site link stays in the overview).

## Permanent Event Hubs (2026-11-22)

Event edition copy (2026-11-30): `buildEventEditionDescription` states a single distance once (`1 format de 5,47 km`, also when min and max are equal) and a range only when distances differ; an elevation gain of 0 is treated as unknown and omitted from the format facts and the `D+ max` metric. Hub and edition pages share `EventEditionSections`, which also hands the edition funnel context to the hero analytics tracker (no visible change).

Every yearly edition used to be its own indexable URL (`hoka-utmb-mont-blanc-2026`, then `-2027`), so authority and queries split every year. Each event now has a durable year-free slug (`race_events.slug`, generated on insert, immutable, trailing edition year stripped) and a hub at `/courses/evenements/<event-slug>` in the same route as the edition pages. The database keeps event slugs disjoint from edition slugs and reserved edition redirects, so the route resolves the edition namespace first (current slug, then former slug with a 301), then the hub; nothing that resolved before changes.

- Indexation: the hub is the only indexable event page; every edition page (upcoming or past) canonicalizes to it but stays reachable with a 200, so inbound links, the Livret supporter follow page (`/<edition-slug>/suivre`) and printed links keep working. No edition URL is redirected: a 301 of past editions would remove the history the hub links to. Canonicalizing the upcoming edition too avoids two near-identical pages competing for the event query; its yearly facts are on the hub.
- Content: the featured edition is the earliest public edition whose inclusive `end_date` has not passed (Europe/Paris), otherwise the latest finished one (then a « Prochaine édition pas encore publiée » banner). The hub reuses the edition sections (`EventEditionSections`: hero, Livret supporter entry, formats linking to their pages, common information, app bridge, overview), adds « Livret coureur disponible » when a featured format has `racebook_is_live` on a mobile-visible edition (same rule as the course app bridge), and lists every edition with a web-public format, newest first, linking to each edition page.
- Titles: `buildEventHubMetadataTitle` uses the event name without a trailing year and appends the featured year only while that edition is upcoming; the description (≤ 160) gives the next (or last) edition date, format count and distance range.
- Structured data: the hub publishes the featured edition's `SportsEvent` under the edition `@id` with the hub as `url`/`mainEntityOfPage`, plus a `BreadcrumbList`. No `EventSeries`: it is an Event subtype that Google validates for `startDate`/`location` like any partial nested Event. Past featured editions keep the no-`eventStatus`/no-`Offer` rule.
- Links: the course page breadcrumb, a « Toutes les éditions et formats de … » link, and the catalog/landing card title point to the hub. Format URLs keep their yearly slugs (follow-up: a year-free format pattern would need a format-series identity and is not attempted).
- Resilience: event slugs are read by a separate query; if the column is missing (web deployed before the migration) hub links fall back to edition URLs and edition pages stay self-canonical.
- Since 2026-12-31 `/sitemap.xml` is an index of four child sitemaps (`pages`, `selections`, `evenements`, `formats`, built by `lib/public-sitemap.ts`). `formats` leaves out a finished format (race date before today in France) when its event has a hub slug; the page stays online and indexable. `selections` lists only the first page of each distance, region and month selection. Undated formats and finished formats without a hub stay listed.
- Besides race pages, the sitemap lists the tools hub (`/outils`), the public tools of `PUBLIC_TOOLS` (km-effort, trail time, cutoffs, carbs) and the embed guide of the carb calculator (`/calculateur-glucides-trail/integrer`); shared-result links (`/resultat`) and `/embed/*` widgets are `noindex` and stay out of it.
- The Trail TST demo hub is reachable, `noindex,follow`, without `SportsEvent`, and absent from the sitemap.

Each event-edition header exposes one registration action (« S’inscrire sur le site officiel ») sourced from the shared event website, after the primary « Estimer mon temps » jump to the format list. Distance-selection cards use the same target, while standalone cards fall back to the format URL and retain a separate internal course-detail link.

The `/courses` catalog groups published formats by stable non-null `event_id + edition_id`. Historical rows with an event but no edition fall back to `event_id`; a display name is never an identity and two homonymous events remain separate. Each standalone race with no event id stays in its own card. Formats are ordered by numeric distance with unknown values last.

The default temporal filter contains upcoming/current formats followed by undated formats. Past formats are available separately and sorted newest first; the `Toutes` view keeps upcoming, undated, then past. Search is accent- and punctuation-insensitive, matches every entered token regardless of order, and covers format/event names plus every allowlisted format and normalized parent-event locality. It combines with distance and temporal filters through a server GET form. Visible result counters and a reset action describe the active state.

Filtering happens before grouping, so an event-edition card disappears when none of its formats matches. Every visible format remains a normal HTML link to `/courses/[slug]`, including formats collapsed behind the card's « autres formats » disclosure. Event-edition cards use the shared event image and year/date where available; standalone formats use their own image. A format image remains the first detail-page image choice. Missing images reserve no empty visual area. The responsive card layout stacks at narrow widths, keeps controls at least 44 px high and avoids horizontal tables.

The catalog paginates on the server at 12 event-edition groups per response and emits an `ItemList` only for the visible page, with positions continuing across pages. The full public race collection is never serialized into a client component. Unfiltered numbered pages have self-canonicals and crawlable previous/next links; out-of-range pages return not found. Search, distance, region, date and period query combinations are `noindex,follow` and canonicalize to `/courses`, preventing a filter-index explosion while preserving discovery links.

## Trail TST Demo And Catalogue Data Quality (2026-11-22)

The Trail TST demo stays publicly reachable because the printed QR codes lead to it, but it is not a real race. Its format and edition pages show a « Course de démonstration » pill (`DemoRaceBadge`) in the hero, have no « S’inscrire sur le site officiel » action, no official-links block and no `SportsEvent` JSON-LD (its websites are placeholders), are `noindex,follow`, and the sitemap leaves out its formats, editions and their effect on distance-page dates. It is identified only by the fixed event id; there is no schema flag. Its current edition is moved to today every day by the demo refresh job, edition year included, with its programme and its bib pickup slots (the last pickup day becomes the race day, an eve pickup stays on the eve; before 2026-11-29 the slots stayed on the seed days and the Livret showed « Dim. 26 sept. ») (see [Infrastructure](../01-architecture/infrastructure.md#demo-race-refresh)); the 2025 demo edition keeps its past dates.

Mobile catalog (lot C, 2026-11-29): the app labels the demo with a « Démo » badge on its card and in the format sheet header (fixed id copied in `apps/mobile/lib/demoRace.ts`). The list is chronological with month headers, favorites are no longer pinned, and an event whose formats are all before today leaves the main list (D10); it stays reachable from « Mes courses » (past group) and deep links. Order uses the next upcoming format date, so a retained previous edition cannot pull an event to the top. A favorite or recently viewed race within 7 days shows an upcoming-race banner. Guest favorites are kept on the device and synced to the account after sign-up.

Demo GPX realism (2026-11-23): the original seed GPX files were 13-point tracks that measured about 24 km for the 42 km demo race, so the planner preview contradicted the catalog row (an estimate for 42,6 km, then a plan of 23,8 km / 4h20). `scripts/demo-gpx/generate-trail-tst-gpx.mjs` regenerates `supabase/demo-assets/trail-tst-{18,42,82}.gpx` as dense closed loops (one point every 50 m) starting and finishing at Samoëns, scaled so the haversine length equals the catalog distance (18,4 / 42,6 / 82,3 km), with an altitude profile that passes through every seeded aid-station altitude and sums to the catalog D+ (860 / 2450 / 5120 m). `node scripts/demo-gpx/generate-trail-tst-gpx.mjs` rewrites the three files and prints their stats; keep its constants in sync with the seed migration `20260827093348_seed_trail_tst_demo_event.sql`. The repository files are only the source: production reads the objects under `race-gpx/trail-tst/2026/` and the organizer copies made by the demo refresh. `scripts/demo-gpx/upload-trail-tst-gpx.mjs` replaces them (`SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` required, `--backup-dir <dir>` required, `--dry-run` available): it selects the `races` rows whose `gpx_sha256` is still one of the old 13-point files, downloads each current object into the backup directory, uploads the new file (`x-upsert`), then updates `races.gpx_sha256` and `gpx_hash`.

The upload ran in production on 2026-11-23 with the maintainer's go: six `races` rows were updated (the three 2025 seed formats under `race-gpx/trail-tst/2026/` and the three organizer copies of the current demo edition), and `GET /api/race-catalog/[id]/gpx` now serves the dense tracks (853 points for the 42 km). Because the script matches on the old hashes only, running it again is a no-op.

Livret coureur after the upload (found on 2026-11-29): the catalog route served the dense tracks, but the Livret still showed the old 11-point track of the 18,4 km format (13,86 km, hence « Tracé partiel : 13,9 km sur 18,4 km » and the octagon). The Livret reads `/api/racebook-gpx`, which loads `content.assets.gpxStoragePath` of the current publication; the upload replaced the objects in place under the same paths, and that route fetched Storage with `cache: "force-cache"`, so the Next data cache kept the old body indefinitely (production check: publication v13 of 2026-11-28 23:05, `X-Vercel-Cache: MISS`, 11 points, last point at 13,862 km, while Storage holds the 25 436-byte dense file). Since 2026-11-29 that read and the one of `/api/onboarding/race-profile` revalidate every hour, and the changed fetch options also give them a new data-cache key. The demo stays a synthetic loop; a realistic route (for example from OpenStreetMap paths with `scripts/course-terrain/osm-route-to-gpx.mjs`) is a follow-up. To restore the previous files, upload the backed-up objects to the same paths and set `gpx_sha256` / `gpx_hash` back to the old values listed in the script.

Course detail display rules:

- D− in the hero: catalogue imports store `elevation_loss_m = 0` when the source gives no descent (649 of 826 web-public formats on 2026-11-22, only 5 of them with a GPX). A stored 0 is therefore hidden unless the GPX preview confirms it; the GPX descent replaces a missing or 0 value (`getDisplayedElevationLossM`). A positive stored value always wins.
- Distances in the meta description and the overview use the French decimal comma (« 158,68 km »), like the title and the hero.
- Aid-station timeline: an organizer row that already is the start (named Départ, or at km ≤ 0.1) or the finish (named Arrivée, or within 0.1 km of the format distance) is merged into that endpoint with its services instead of being listed twice (`buildAidStationTimelineEntries`).
- « Autres formats » chips show the format label within the event plus the distance unless the label already carries it (`getSiblingFormatLabel`), so formats of equal length (solo / relais / marche) stay distinguishable.

## Catalogue Publication Minimum And Thin Races (2026-12-04)

Publication rule (decided 2026-12-04): a catalogue format goes on the web as soon as it has a name, a date and a distance. The base already requires a location and a source URL (`enforce_race_catalog_completeness` forces `data_status = 'draft'` and `is_live = false` otherwise). D+, GPX, aid stations and practical information enrich the page but never block publication. The goal is catalogue coverage on the web; on 2026-12-04, 451 hidden upcoming formats were published under this rule.

A format is **thin** when it has no D+ (`elevation_gain_m` null or 0), no stored GPX (`gpx_storage_path` null) and no aid station (`has_aid_stations = false`) — `isThinRace` in `apps/web/lib/race-seo-quality.ts`. A thin format:

- stays listed in `/courses`, on its event hub and on the landing pages (it still counts toward their five-format threshold);
- has a `noindex,follow` course page (`generateMetadata`) and is left out of the sitemap course URLs; its event hub stays in the sitemap;
- becomes indexable on its own as soon as one of the three facts is filled in (15-minute public revalidation window).

`getPublicRaces` therefore reads `has_aid_stations` and `gpx_storage_path` and exposes only two booleans, `hasAidStations` and `hasRoute` (the Storage path never leaves the server loader).

Meta description: with reference times it keeps « Temps estimé de … », followed (since 2026-12-15) only by the sections the page shows — « parcours », « barrières horaires » (a finish cutoff in the schedule or an aid-station cutoff, passed as `hasCutoffs` by `generateMetadata`) and « ravitos » — then « infos pratiques »; the former fixed « Parcours, ravitos, infos pratiques » is gone. Without them (no D+) it only mentions what the page shows: « Parcours » when a GPX exists, « Ravitos » when aid stations exist, otherwise « Infos pratiques et liens officiels de l’organisateur. » (`buildFactualHooks` in `race-metadata.ts`). Before 2026-12-04 every page without estimates promised « Parcours, ravitos et temps estimé ».

Time estimates: the three reference times need distance and D+, not a GPX. When D+ is missing and the distance is known, `RaceTimeEstimates` shows « Estimation disponible dès que le dénivelé est publié par l’organisateur. » instead of nothing. The « Estimer mon temps » CTA stays: the planner opens with D+ shown as « — ».

Under the same condition the block also states the km-effort of the course (distance + D+ ÷ 100, linked to `/calculateur-km-effort`, left out when D+ is 0) and the times for the UTMB Indexes 300, 350, 400, 450, 500, 600, 700 and 800 (`buildUtmbIndexEstimates`). They use the flat pace the trail time calculator derives from an index, so the course page and the calculator give the same time; the note says it is an approximation. No ITRA points are shown on a race: only the organizer's certification gives them. The note under the block opens the cutoff calculator on this course (`ToolCourseLink`), and says so differently when the course publishes a cutoff the calculator can read.

## Prefiltered Landing Pages

Landing pages share one contract (`lib/race-landing-pages.ts`, `loadLandingPage` in `app/courses/catalog-selection.ts`): they list only dated upcoming formats (today included, Europe/Paris; never the Trail TST demo), exist and are indexable only with at least five such formats (`MIN_INDEXABLE_RACES`), group formats into the `/courses` event cards, paginate 12 groups per page like `/courses` (`CATALOG_GROUPS_PER_PAGE`; `/page/<n>`, self-canonical, `prev`/`next`; `/page/1` and out-of-range pages are not found), emit a page-scoped `ItemList` and a breadcrumb, keep titles ≤ 60 and descriptions ≤ 160 characters (page number included), and link to every indexable distance, region and month page. Regions are `/courses/regions/<slug>` for the 18 French INSEE regions; months are `/courses/mois/<mois>-<année>` (`mai-2027`), so a month page disappears (404) once its formats have passed.

Distance pages use three mutually exclusive structured ranges:

- `trail-court`: less than 30 km;
- `trail-30-79-km`: at least 30 km and less than 80 km;
- `ultra-trail`: at least 80 km.

A page is generated and indexable only while at least five upcoming public races have a numeric distance in its range. Below that threshold it is omitted from navigation and the sitemap, and the route returns not found.

### One template for the whole catalogue (2026-12-28)

<!-- NEEDS REVIEW: 2026-12-28 — this section and the sentences it changes were checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

A visitor often lands on a region, distance or month page from a search engine, then moves to `/courses`, an event and a course. Every one of these pages must look and work the same, so nobody has to learn a second layout or reaches a dead end.

- **One component**: `CatalogPage` renders `/courses` and every landing page: breadcrumb, heading, search, « Liste / Carte », cards, « Explorer le calendrier », then the plan block. A landing page route only names its choice (`loadLandingPage({ region })`). Never build a second template for a catalogue page.
- **The choice is in the search**: `/courses/regions/bretagne` opens with « Région : Bretagne » already set. Any other choice, and the map, go to `/courses?…`. « Liste » and the pagination stay on the landing page.
- **Same heading both ways**: `getCatalogSelection` recognises a search about one distance, one region or one month only, so `/courses?region=bretagne&vue=carte` keeps the heading and breadcrumb of the Bretagne page. Two choices, a text, a place, a weekend, a past period, « Hors de France » or fewer than five formats give the ordinary `/courses` heading. These URLs stay `noindex,follow`.
- **No rows of pills**: links to the landing pages are three closed `<details>` lists, « Par distance », « Par région » and « Par mois » (`LandingLinkLists`), on the catalogue, the home page and the blog articles. The links and their counts stay in the server HTML, and the current page is marked.
- **No dead end**: event hubs, edition pages and course pages end with « Autres courses » (`OtherRaces`): the region page and the month page when they exist, then « À moins de 100 km, sur la carte » when the event has a position (a `nofollow` search around the town). A course page shows its similar races above, with the catalogue cards.
- **Wording**: these pages address the visitor with « tu », like the rest of the site.

## Geographic Landing-Page Guardrail

`race_events` now has explicit normalized city, department, region and country names/codes plus an anchor-city coordinate pair. All current live events have a verified country; after the March–May 2027 organizer-source batch, 46 French events have complete commune, department, region and coordinate enrichment. The 50 remaining official UTMB international events intentionally stay country-only until one unambiguous locality is verified.

The 2027 extension publishes 15 organizer-verified formats across the Trail du Petit Ballon, Grand Trail des Cadourques, and Volvic Volcanic Experience. It reuses the existing Volvic event, corrects its parent anchor while preserving the 2026 XGTV route label, creates canonical visible 2027 editions, and keeps unpublished D+ values null.

Regional landing pages are enabled for French regions (2026-11-22). A format belongs to a region only through its live parent event's `location_country_code = 'FR'` and `location_region_code` (INSEE); migration `20261122230000` backfilled the code from the exact normalized `location_region` name for the 87 French events that had the name but no code. The derived `PublicRace.regionSlug` is the only region value added to the catalog DTO; since 2026-12-27 it also carries `countryCode`, for the « Hors de France » choice. Departmental and city pages are still not enabled; they must follow the same rules. Free-text `location`/`location_text`, postal-code guesses and runtime city-to-region lookup remain unacceptable sources of truth.

Nearby-city discovery may use the stored event anchor coordinates as an approximate straight-line prefilter. It must be labelled accordingly and must not imply route distance or that a multi-city trail lies wholly inside the anchor municipality.

### Near me search (2026-12-27)

<!-- NEEDS REVIEW: 2026-12-27 — this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

`/courses?lieu=Annecy&lat=45.9&lng=6.13&rayon=50` keeps the events whose town centre is within the radius, nearest first, whatever the period. It combines with the text, distance, region and date filters.

- **Where the centre comes from**: a town picked in « Autour d'une ville » (or typed, then resolved when the form is submitted), or the browser position after a click on « Près de moi ». Nothing asks for the position on page load.
- **Privacy**: the browser position is rounded to 0.1 degree (about 10 km) in the browser, before it enters the URL, because URLs reach logs and analytics. Its label is « Ma position ». A town keeps two decimals: its name is in the URL anyway. The server rounds any value to two decimals and stores nothing.
- **Radius**: `rayon` is 25, 50, 100 or 200; anything else gives the default, 100. An incomplete or invalid `lat` / `lng` pair is ignored and the ordinary catalogue is shown.
- **What a distance means**: a straight line between two town centres. The page says so, and shows « à moins de 10 km » below 10 km because nothing finer is known. Never present it as a road distance. The same line credits the sources of the positions, geo.api.gouv.fr and GeoNames (CC BY 4.0).
- **Events without coordinates** cannot be placed: they are left out, and the page says how many match the other filters.
- **Search engines**: any location parameter makes the page `noindex,follow` with `/courses` as canonical, like the other filters.
- The place travels as hidden fields of the same GET form, so the search is one plain URL rendered by the server. Without JavaScript the rest of the form still works, but a new place cannot be chosen.

### Region and date choices (2026-12-27)

<!-- NEEDS REVIEW: 2026-12-27 — this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

The form has a « Région » and a « Dates » field, each opening a panel (`CatalogChoiceFields.tsx`, native `<details>` whose inputs belong to the GET form). They replace the period select and work on the list and on the map. Parsing, matching and counts are in `catalog-choices.ts`.

- **Regions** add up: `region=bretagne&region=corse`. The values are the slugs of the region landing pages, plus `etranger` (« Hors de France ») for every event with another country code. A French event without `location_region_code` is in no region. The daily job `event-geography` writes the code with the coordinates, but does not read events that already have coordinates; migration `20261227230000` completed the last six.
- **Months** add up too: `mois=mai-2027&mois=juin-2027`, with the slugs of the month landing pages.
- **One weekend**: `weekend=2027-05-15`, always the Saturday. It keeps the formats run from Friday to Sunday, because about one format in ten starts on a Friday. Any other date is ignored.
- **One kind of date at a time**: a weekend replaces the months, and either one replaces `period`, which goes back to upcoming. The panel clears the other choices the same way.
- **Formats, not whole events**: like the distance filter, the choice keeps the matching formats, so the card of a four-day event only shows those of the chosen weekend.
- **Lists and counts**: only choices with an upcoming event are offered, with their number of events, whatever the other filters. The current choice always stays in the list, even at 0.
- **Search engines**: these pages are `noindex,follow` like the other filters, and `robots.ts` excludes `region`, `mois` and `weekend`. The indexable pages remain `/courses/regions/*` and `/courses/mois/*`: « Explorer le calendrier », under the results, links them all, with the distance pages, from closed `<details>` lists. Keep these links in the server HTML.

### Map view (2026-12-27)

<!-- NEEDS REVIEW: 2026-12-27 — this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

« Liste / Carte » switches between the paginated list and `/courses?vue=carte`, with the same filters. On a distance, region or month page « Carte » opens `/courses` with that choice already set. Switching keeps them, and so does a new search.

- **What it shows**: every matching event that has a position, not one page of them. Without a position an event is left out and counted, so the map and the list agree apart from that count.
- **One marker per town**: positions are town centres, so the events of one town share a marker and its card lists them all (name, dates, distances, link to the event page). The page says that a point is not a start line, and the map does not zoom closer than level 13.
- **Groups**: markers that would overlap at the current zoom become one numbered group; a tap zooms on it. Regrouping happens on zoom only (`clusterPlaces`), without an extra library.
- **First view**: the search radius when there is one, otherwise the results in mainland France when they are the majority, with a line that says how many events are further away; otherwise all the results.
- **Payload**: `getMapPlaces` sends only what a marker and its card show. Never pass `PublicRace` rows to the client component.
- **Loading**: Leaflet is a separate chunk (`next/dynamic`, no server render), downloaded only when the map is open.
- **Credits**: the attribution must keep OpenStreetMap (tiles), geo.api.gouv.fr and GeoNames (CC BY 4.0, foreign towns). Tiles come from the public OpenStreetMap servers, like the GPX map: fair use only, no SLA.
- **Search engines**: `vue` makes the page `noindex,follow` with `/courses` as canonical; the link is `nofollow` and `robots.ts` excludes it.

Country filters may include country-only rows. City, department, region and nearby-city filters must require their corresponding normalized code or coordinate fields and must never fall back to the display label.

## Slug Stability

Existing race slugs remain canonical until a rename is explicitly approved. Exception (2026-11-25): migration `20261125090000_fix_accent_stripped_race_slugs.sql` renamed the three public slugs broken by an accent-blind generator (`pa-ens`, `m-tropole`, `m-tis`); their old URLs answer with a 301 through `race_slug_redirects`, and new slugs are generated with accents stripped (see [GPX Import](gpx-import.md)). The durable mapping and permanent redirect contract now exists: the database trigger records every former slug against the stable race id, and the web route resolves directly to the current canonical slug without redirect chains.

Edition slugs follow the same no-chain rule through `race_event_edition_slug_redirects`, but remain a separate namespace and service-only table. `rename_race_event_edition_slug` is the trusted atomic rename boundary.

`scripts/audit-public-race-slugs.mjs` is the review-only preparation step. It reads published catalog data with an anon/publishable key, refuses elevated keys, reports technical slugs and deterministic French-readable proposals, resolves candidate collisions with location then a stable id suffix, and performs zero writes. A proposal is not authorization to rename; approved changes must use the service-only atomic RPC after the migration is deployed.

## Web Livret coureur and Livret supporter aligned on the app (2026-12-02)

<!-- NEEDS REVIEW: 2026-12-02 — the course page, practical contract, Supporter Guide and Gotchas parts were re-read and updated for the web Livret change; the rest of this doc (catalog, landing pages, event hubs, structured data) was not re-verified, so last_verified is not bumped -->

Founder request: on the web, the Livret coureur and the Livret supporter must show the same information in the same place as the app, so nobody moving between the two is lost. The audit was run on the Trail TST demo (Ultra des Cimes).

### Livret coureur on `/courses/[slug]`

- Source: when the format has a current public publication, `getPublicRacebook` (`apps/web/lib/public-racebook.ts`) loads it under the same gate as `/api/racebook-data` (live format, live Livret, live event, preview visible) and with the same module mask (`moduleMask` over the edition tier and capability grants). `buildPublicRacebook` (`public-racebook-view.ts`, pure and tested) turns the publication into the view the page renders. Every read uses the 15-minute public window and the race / edition / event tags that `invalidateRacebookCache` purges on publication, so the route stays ISR (a `no-store` read would make it dynamic).
- Layout: `RaceLivret` replaces the « Parcours et profil », « Ravitaillements », « Météo prévue » and « Informations pratiques » sections with the app's five tabs, in the app's order and with the app's French labels (`LIVRET_COPY`): **Matériel, Dossard, Course, Accès, Services**. Course keeps the app's sub-tabs in the same order (Tracé, SAS, Ravitos, Relais, Podiums; a sub-tab without content is not offered), the « Livret supporter » entry, « Contraintes de course » and the plan invite (« Estime tes heures de passage », to the planner). The forecast is shown inside each ravito row, as in the app (`CourseStationWeather`: a tinted band per row over the hours the field passes it, « Hors prévision » when those hours are outside the forecast, status above the list and attribution below it); the separate « Météo prévue » list is no longer rendered on a Livret page. `RaceSectionTabs` is not rendered when a Livret is shown.
- Content, as in the app: gear in three groups (obligatoire, conseillé, selon les conditions with the cold/heat tag) and the organizer note; bib pickup by place then by day, documents to bring, rules; the ravito chronology from Départ to Arrivée with official cutoffs resolved by the shared `resolveOfficialCutoffSchedule` (« J+1 · 01:00 » past midnight), distance / D+ / D− since the previous point, services and amenities, official products, maximum stop, supporter access and notes; SAS, relay legs and podiums; access as « À retenir », « Départ et arrivée » (one row when both addresses match) and « Venir sur place » with every parking and shuttle line; services by category with straight-line distance, directions, website and phone, then the organizer's free-text sections; « Infos coureur » and the weather alert above the tabs.
- Hero: the app header items are added when a Livret is shown — « Urgence » call, organizer links (never for the Trail TST demo), a J-x countdown computed on the device, and « Temps max » (official time limit) instead of the cutoff clock.
- SEO: the five panels are server-rendered and stay in the HTML for crawlers (inactive ones carry `hidden`); `LivretTabs` only toggles visibility and syncs the fragment (`#materiel`, `#dossard`, `#course`, `#acces`, `#services`; the former `#route`, `#ravitos` and `#infos-pratiques` still open the right tab). The page opens on **Course** (the app opens on Matériel) so the route stays the first thing a search visitor sees; the tab order is the app's. The Leaflet map mounts when its panel is first shown (`MountWhenShown`).
- Emergency contact and last-minute message are still absent from the server output: `LivretLive` reads them after hydration from `/api/racebook-data` (already public, CDN-cached, purged on publication) and shows the hero « Urgence » action and the « Dernière minute » banner.
- A format without a public publication keeps the previous factual layout, including the summary-only ravito contract.
- This supersedes, for a published Livret, the 2026-11-15 rule that public pages only summarize parkings and shuttles: each line is listed as in the app.

Not carried over to the web race page: gear checklist ticks, the linked personal plan and its passage times, the animated sky of the weather band and the terrain inside each ravito row (the web shows a still band and keeps the terrain on the profile), the offline copy and the onboarding tour (app-only by nature); sponsor banners, partner slots (Decathlon / Booking cards) and the organizer's branding colours (their aggregate impression counting only exists for the app — a product decision is needed first). The route and profile still come from the live `races.gpx_storage_path` while the app reads the publication's GPX asset.

### Livret supporter on `/courses/supporter-guide/[raceId]`

- Header like the app hero: event image under the forest veil, « Urgence » call and organizer links in the top row (they used to be rows of Pratique), then a metric strip Courses / Distances / Jours / Premier départ.
- Tabs carry the app icons and the app's visibility rules: « Séjour » needs stay services of its own; a lone lodging link moves to the end of « Pratique » (« Se loger sur place »). The Programme filter is labelled « Courses suivies ».
- « Suivre » and « Pratique » show one race at a time behind race tabs (the race the guide was opened from first), with the distance · D+ · Départ heading and the « Points de suivi et ravitos, dans l’ordre du parcours » lead.
- « Pratique » uses the same blocks as the runner Livret (`LivretAccessPanel`: « À retenir », « Départ et arrivée », « Venir sur place ») and the « Retirer le dossard pour un coureur » card; « Sur place » and « Séjour » list services by category (`LivretServicesPanel`).
- Still web-specific: no reminders (unreliable in mobile browsers) and no per-stop weather line.

### Targeted cache purge (2026-12-28)

Every `/courses` page reads the catalogue, so purging `public-races` recomputes all of them at their next visit. Before this change each organizer save did it, even for a detail no list shows (58 % of course page requests waited on a recomputation between 14 and 23 December, 2.0 s at p75).

- The organizer writes of a format, its ravitos, its event, its edition and its publications, and the hourly demo refresh, read what the lists show of the event before and after the write (`readPublicCatalogState`, `hasPublicCatalogChanged`). The shared tag is purged only when that state differs, so a rename, a new date, a publication or a hidden format still refreshes the lists at once.
- The state covers the columns of the public lists, without `updated_at`: a sitemap date may lag by the 15-minute TTL. Add a column to `public-catalog-state.ts` when a list starts reading it.
- A failed or slow state read (5 s) counts as a change: the purge is then the full one, never a missed one.
- Admin catalogue writes, image uploads, deletions and the daily event positions keep the full purge.
- `getPublicRaceDetail` waits for the race row, then reads event, edition, modules, organizer check and GPX in parallel; only the ravitos wait for them. The 15-minute TTL is unchanged: it is what brings in rows written directly in SQL.

## Gotchas

- Never read a whole catalogue table in one Supabase request: PostgREST silently cuts the response at 1,000 rows. Until 2026-12-24 this hid every format past the first 1,000 by date from `/courses`, the landing pages and the sitemap, and turned event hubs whose formats were all past the cut into 404. Use `readAllRowsById` (`lib/supabase-paged-read.ts`): it pages on `id` (offsets could skip or repeat rows between cached pages of different ages), stops only on an empty page and fails as a whole.
- `getPublicRaces` throws `PublicRacesUnavailableError` when any page fails. Let it propagate in ISR pages, the sitemap and `/llms.txt` so the last good version stays online; catch it only where the catalogue is secondary (related races on `/courses/[slug]`) or where the route must answer JSON (`/api/race-estimate`, 503).
- Do not add `Prefer: count=exact` to these reads: a partial range answers 206, which Next does not store in its data cache.
- Do not index a thin format (no D+, no GPX, no aid station) or list its course URL in the sitemap, and never let a meta description promise a time estimate, a route or aid stations the page does not display. Keep it listed: publication is not blocked by missing D+ or GPX.

- Never nest an Event in another one: no `subEvent`, no `superEvent`, not even as a bare `@id` reference. Google validates the nested node as a separate Event and Search Console flags it (missing `name`, `startDate`, `location`, …).

- Reference times and the account-free estimate are derived from distance/D+/D− and the downsampled preview profile scaled to the official totals. Do not show them when distance or D+ is missing, and never return preview points from `/api/race-estimate`.
- `generateMetadata` reads the same cached detail as the page to build the snippet range; a failed detail read falls back to the generic description, it must not 404 the metadata.

- The `/courses` index renders inside the single `RootChrome` main landmark. Its route root is a `<div>`; this semantic cleanup does not change catalog visibility, grouping, query canonicalization or ISR.

- Keep the registration target event-first and HTTP(S)-only. Do not expose raw organizer JSON or silently turn an unvalidated string into an outbound link.
- Keep catalog/detail visibility on the 15-minute public window. The raw GPX object may remain in the persistent data cache for one year only because every replacement writes a new Storage path; never overwrite or reuse a published GPX path.
- Public list and slug reads must retain the `public-races` cache tag, and detail reads must not carry it: they use the applicable `public-race:*`, `public-edition:*`, and `public-event:*` tags. Successful organizer/admin writes always invalidate those entity tags, and `public-races` unless the public lists are known to be unchanged (see [Targeted cache purge](#targeted-cache-purge-2026-12-28)); failed writes invalidate nothing.
- Web course discovery uses `races.web_catalog_is_live` / `races.is_public` and live parent events. Mobile discovery continues to use `is_live`, `racebook_preview_is_visible`, and edition visibility; `racebook_is_live` independently protects practical RaceBook modules.
- First public/mobile publication promotes `web_catalog_is_live`. Later format-private, masked, or edition-hidden transitions may clear the mobile/RaceBook flags but preserve the factual web page and its slug redirects. Setting `is_public = false` clears web visibility, and deleting an edition still cascades its formats.
- Keep catalog, slug resolution, sitemap, detail, and private-GPX preview on the shared 15-minute public-race revalidation window. A longer negative detail cache can otherwise outlive a catalog refresh and expose a temporary crawlable 404.

- Do not count races with missing distance toward a distance landing page.
- Do not present another format from the same event as a similar independent race.
- Do not suggest a finished format as a similar race, and never suggest, index or list the Trail TST demo in the sitemap; keep it reachable for the printed QR codes.
- Do not show a D− of 0 that only comes from an import placeholder; trust a 0 only when the GPX gives it.
- Do not emit `EventScheduled` or a registration `Offer` for a finished format or edition.
- Do not group catalog rows by `eventName`, course name, or location; only stable `eventId + editionId`, with the documented legacy `eventId` fallback, may merge formats.
- Do not serialize raw organizer JSON, emergency phone data, `lastMinuteMessage`, GPX Storage paths, or full GPX content into public client components. The « Urgence » action and the « Dernière minute » banner of a published Livret are read by `LivretLive` from the public `/api/racebook-data` endpoint after hydration; they never enter the ISR output.
- Do not load the Livret publication on the race page with a `no-store` read (`loadPublishedRacebookData`): use `getPublicRacebook`, whose reads are cached and tagged, or the route stops being ISR.
- Keep the web Livret tab order and labels in step with the app (`LIVRET_COPY`, `resolveLivretCourseTabs` vs `apps/mobile/lib/racebookCourseTabs.ts`): the point of the layout is that both show the same thing in the same place.
- Similarity is a navigation aid, not a statement that courses have comparable terrain or difficulty.
- Do not expose a thin landing page merely because its URL pattern exists; the five-race threshold is part of the indexation contract.
- Do not derive regions or departments from display-location strings; exclude null normalized values from exact geographic filters.
- Do not link or list a landing page without checking its five-format threshold (`getIndexable*Pages`): the route returns 404 below it.
- Do not give an event slug to an edition or the other way round: the triggers reject it, and the route would serve the edition first.
- Do not change `race_events.slug`: it is immutable (no event-slug redirect table yet). Renaming an event changes neither slug.
- Do not publish thin region/city SEO pages merely because a normalized field exists. Geographic indexation still requires the five-race threshold and useful unique content.
- Keep all public queries restricted to explicit columns and published rows.
- Never reuse a former slug for another race. It remains reserved in `race_slug_redirects` while the target race exists.
- Do not run a slug migration from the dry-run script; it deliberately has no write path.
- Never cut a title or description inside a word, and keep sibling formats distinct: when shortening, the format name (not the event prefix) is what must survive.
- Keep the FAQ answers and the FAQPage JSON-LD built from the same `buildRaceFaq` items: Google requires the marked-up questions to be visible on the page. Never add a question whose answer would come from absent data (no « environ » duration without D+, no cutoff without an organizer clock).

## Related Docs

- [Web App](../01-architecture/web-app.md)
- [race_events](../02-database/tables/race-events.md)
- [race_slug_redirects](../02-database/tables/race-slug-redirects.md)
- [Organizer Race Management](organizer-race-management.md)

## Livret supporter follow pages (2026-11-16)

`/courses/evenements/[slug]/suivre` is an indexable, server-rendered summary of the public Livret supporter of an edition: programme by day, supporter points and aid stations open to supporters (allowed or restricted) per format, deduplicated access, parking and shuttle rows, and links to the full client guide (`/courses/supporter-guide/[raceId]`, still `noindex`). It reads the public `/api/supporter-guide` endpoint (never organizer preview) through `getPublicSupporterGuide`, with an ISR-compatible fetch cache of 15 minutes and the RaceBook edition cache tag, trying up to three formats among those with a public Livret (`supporterGuideFormatIds`, since 2026-12-28; the endpoint answers 404 for the others, and that answer is never cached) (calling the `no-store` service loader inside a statically regenerated page made Next.js abort with DYNAMIC_SERVER_USAGE and return 404 in production); when no format is live with an effective `supporter_guide` module the route returns 404 and is never indexed. The event page shows a « Suivre la course » link only for upcoming editions with such a guide. Follow pages are not listed in the sitemap (discovery is through the event page link) to avoid loading every guide at sitemap build.

`/sitemaps/pages.xml` also lists `/survol` (2026-11-22), the organizer flyover video order page ([Organizer Flyover Video Orders](flyover-video-orders.md)); its order pages `/survol/commande/<id>` are noindex and not listed. Since 2026-11-29 it also lists `/coureurs`, the indexable runner landing page reached from the home page (self-canonical, French metadata, `WebPage` + `BreadcrumbList` JSON-LD); it adds no race selection and changes no catalog rule.

`/livret-coureur` and `/livret-supporter` are static, indexable product pages for runners and for supporters (family, friends, public), listed in the sitemap and the footer; they describe only existing surfaces and route organizers to `/organisateurs`.

The `/livret-coureur` product page mentions the organizer entry price (« dès 199 € HT par édition », since 2026-11-22); it stays a static copy aligned with `ORGANIZER_TIER_PRICE_EUR`.

## Funnel analytics (2026-11-22)

The hero shell mounts `RaceFunnelTracker`, which emits `race page viewed` and `race estimate cta clicked` (the hero, sticky bar and estimates-section links carry `data-estimate-placement`). Navigation, links, SEO output and the estimate flow are unchanged. Web runner funnel analytics (2026-11-22): see [analytics.md](../05-integrations/analytics.md#web-runner-funnel-2026-11-22).

## Internal links for crawl discovery (2026-11-23)

A 2026-11-23 URL Inspection pass found 392 of 830 format URLs never crawled and most blog articles unknown to Google. To shorten crawl paths, format pages link to distance-matched blog guides (« Pour préparer cette course »), and the home page and every blog article link to the indexable distance, region and month landing pages (in closed lists since 2026-12-28). These links follow the landing-page eligibility rules (upcoming formats, `MIN_INDEXABLE_RACES`), so they never point to a 404 selection. No route, canonical or structured-data change.

Since 2026-12-27 these blocks always show every indexable region, sorted by name; only the months are limited (8 on the home page, 6 under an article). The former cap applied to every group in INSEE code order, which left the last regions out: Occitanie, Provence-Alpes-Côte d’Azur and Auvergne-Rhône-Alpes, the three largest of the catalogue, had no link from these pages. Never cap distances or regions again.

## Course weather touch (2026-11-23)

The public race page mounts `CourseRaceDayWeather` (client component, fetched from `GET /api/race-weather`, so the ISR page output is unchanged) before « Informations pratiques ». It shows nothing for past races, more than 14 days before the race (since 2026-12-27), or when the forecast is unavailable. No data model change. See [Design Components](../07-design-system/components.md) "Course weather".

## Course terrain on the race page (2026-11-26)

The `/courses/[slug]` page shows a terrain band and legend under the elevation profile, client-fetched from `GET /api/race-terrain` after hydration (ISR and SEO output unchanged). Display-only and free; it carries the « © OpenStreetMap contributors » attribution. See `docs/01-architecture/web-app.md`. On the public page the band and legend render inside the elevation profile card, through the optional `footer` slot of `PublicElevationProfile` (below the km axis, same 50/720 and 20/720 insets); the card is unchanged while terrain is not ready.

## Programme types in the supporter timeline (2026-12-17)

Event `organizer_details.programme[].type` gains `podium` (animation/concert/kids_race/briefing/village/podium/other), accepted by the organizer schema, the programme editor (« Podium »), the assisted import and the supporter-guide payload (`animationType`). In the Livret supporter timeline (web `SupporterGuideView.tsx`, mobile `courses/supporter-guide/[raceId].tsx`), a programme entry is labelled by its own type (Concert, Course enfants, Briefing, Village, Podium, « Programme » for other) instead of a generic « Animation », reminders reuse that label, concerts use a mic icon, and `podium` items use the trophy and sit under the Podiums filter (`guideTimelineKindOf` in `apps/mobile/lib/supporterGuide.ts`). Unknown types fall back to a generic icon and label for older clients. No migration: the type lives in JSON.

## Detail sheet (2026-12-18)

<!-- NEEDS REVIEW: 2026-12-18 — only this section and the sentences about the ravito / transport expansion and the Services rows were updated for the detail sheet; the rest of this doc was not re-read, so last_verified is not bumped. -->

Secondary information and organizer free text open in a bottom sheet instead of an inline collapse: `apps/mobile/components/themed/DetailSheet.tsx` (`DetailSheet`, `DetailSheetRow`, `DetailSheetNote`, `useDetailSheetItem`). Primary information stays visible in the list; a row is pressable (discreet forward chevron) only when it has something more to show. Four lists use it, each with one sheet for the whole list: the Livret supporter Programme (animations with a description or a place; « Y aller » builds a Maps search from the place and the edition town), `RacebookServicesSection` (services with a description; directions / website / call as labelled buttons through the same `onOpenUrl`), `RacebookAidStationsSection` (ravitos with organizer details, replacing the single-open inline expansion) and `RacebookAccessSection` (parking and shuttle rows, replacing the accordions; pasted links stay in the list and in the sheet footer). Both Livrets share the three RaceBook sections. `SupporterGuideTimelineEntry` gains an optional `description` (animation entries only, `schemaVersion` still 1): `parseProgramme()` in `apps/web/lib/supporter-guide.ts` now publishes the organizer's programme description, shown in full on the web Livret supporter and in the mobile sheet. No migration, no organizer editor change, no new analytics event: `racebook aid station opened` and `racebook access detail opened` now fire on each sheet opening. The last ravito viewed remains the target passed to the plan hand-off (`targetAidStationId`), but returning to the Livret no longer reopens it.

GPX download (2026-12-21): `races.organizer_details.gpxDisplay.allowDownload` (default `false`, organizer switch beside the route/profile switches) only adds or removes the public GPX download icon of `/courses/[slug]` and the web Livret (`PublicRaceDetail.gpxDownloadUrl`, `GET /api/race-catalog/[id]/gpx/download`, 404 when not allowed). No schema, RLS, visibility or publication change for this table or flow.

## Race search of the public tools (2026-12-27)

<!-- NEEDS REVIEW: 2026-12-27 — this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

- `GET /api/race-estimate/races?q=&offset=` (up to 80 characters, 120 requests per minute and IP) lists the cached web-public catalogue, filtered with the same text rules as `/courses` (`searchEstimableRaces`), 40 formats per page plus the total. Without a text it lists every race, soonest first. The filter works from the first letter: events are ranked by their best match, the exact format name (« utmb », « occ »), then a name that starts with the text, then a word of a name (« ma » in « Trail des Maures »), then a word of the place, then, from 3 letters, a text inside a word (« lyon » in « SaintéLyon »). A shorter text inside a word is not a match: « ma » does not give « Romagnatoise ». The formats of an event stay together, those named like the text first (« templiers » gives the Grand Trail des Templiers before the others), then by distance. Inside a rank come the upcoming events, soonest first, then the last edition (12 months at most) of the events that have no upcoming format in the catalogue, because a runner prepares a race before its next date is published. Formats without a distance or a D+, other past formats and the Trail TST demo are left out. Fields: id, slug, name, event name, date, distance and D+; no organizer data, no storage path.
- Every format of this search can open the planner: it has a distance and a D+, which is enough for a plan without a GPX (see [Pacing Algorithm](pacing-algorithm.md#plans-of-races-without-a-gpx-2026-12-27)). On 2026-12-27 only 75 of the 1,213 upcoming formats with a distance and a D+ had a stored GPX.
- Reference times on course pages now count the descent when the stored D− is 0 (see [Pacing Algorithm](pacing-algorithm.md)). The hero still hides that D−: an assumed descent is used for the time, never displayed as a fact.
- `/calculateur-km-effort` reads the same cached catalogue on the server (`getPublicRaces`) for two aggregates: the D+ per kilometre percentiles of the formats with a distance and a D+ (needs 100 of them), and 11 well-known courses found by event slug and distance. Relays, duos and multi-day versions are skipped because they share the distance of the solo race, not its effort. Renaming one of these event slugs removes the course from the table without an error.
- `/llms.txt` describes the carb calculator by what it really uses, the duration and the digestive tolerance (not the intensity), with its table from 30 min to 24 h and its sources.

## Course page figures by UTMB Index (2026-12-27)

<!-- NEEDS REVIEW: 2026-12-27 — this section and the sentences it changes were checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

- The FAQ adds the km-effort to the distance answer and the time for an index of 500 to the finishing-time answer, both also in the `FAQPage` JSON-LD. Neither appears without its facts (no D+, no estimate).
- `getSiblingFormatLabel` compares labels with their spaces removed. A faulty pattern removed the letter « s » instead, so a label written without a space, such as « Trail 25km », showed its distance twice (« Trail 25km · 25 km »).

## Published cutoffs in the cutoff calculator (2026-12-27)

<!-- NEEDS REVIEW: 2026-12-27 — this section and the sentences it changes were checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

- `GET /api/race-estimate/cutoffs?raceId=` (60 requests per minute and IP) returns the start time and the cutoffs of one web-public race. `readPublishedCutoffs` reads `PublicRaceDetail` only, so the same gates apply (published Livret, or catalogue schedule of an event without organizer): a cutoff the course page hides is never returned, and the calculator then asks the runner to copy the rules.
- Organizer cutoffs are free text. One without a readable clock is left out, and a day is returned only when the organizer chose it (`cutoffDayOffset` of the station, `schedule.finishCutoffDayOffset`), wrote a date or, for the finish, a maximum time in `schedule.cutoffNote` (« 66 h max »). `readFinishCutoffDay` (`lib/finish-cutoff-day.ts`) keeps that duration only when it ends at the finish clock, within 5 minutes. The published Livret view and the Livret supporter use the same order through `resolveOfficialCutoffSchedule`, whose `dayOffset` now matches the runner RaceBook of the app: a start at 22:00 and a finish at 16:00 with « 66 h max » read « J+3 · 16:00 » and 66 hours, not « J+1 · 16:00 » and 18 hours. The app reads the chosen day, not yet the maximum time. The finish comes from the schedule, otherwise from the last station within 0.2 km of the published distance.
- `POST /api/race-estimate/cutoffs` (20 requests per minute and IP) computes the margins on the real profile. Like `POST /api/race-estimate`, it returns times only: never route points, elevations or the GPX. Both answer 404 for a race that is not web-public and 503 when the catalogue cannot be read.

## Shared distance helper (2026-12-28)

<!-- NEEDS REVIEW: 2026-12-28 — this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

`apps/web/lib/geo-distance.ts` re-exports `calculateDistanceKm` from `@trailplanner/shared`, so the mobile « courses proches » use the same formula. The results of « près de moi » are unchanged.

## One GPX source per race (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

The code reads and writes only `gpx_storage_path` / `gpx_sha256` for the GPX and displays `location_text` for the place. The database keeps `gpx_path` / `gpx_hash` in step. See [Races: one source for the GPX and the place](../02-database/tables/races.md#one-source-for-the-gpx-and-the-place-2026-12-29). `hasRoute` is true only when `gpx_storage_path` is set.

## Same search around a town in the app (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

The mobile Courses tab applies the rules of `/courses`: same radii, straight-line distance to the town of the event, town rounded to two decimals, events without a position left out and counted. One difference is deliberate: the app keeps the date order, the web lists the nearest first. The rules are shared in `packages/shared/src/catalog-map.ts` and `geo-distance.ts`.
