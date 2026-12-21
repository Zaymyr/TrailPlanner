---
title: race_event_edition_sponsors Table
# Supporter Guide structured access (2026-12-21): `SupporterGuidePayload.practical.access[]` gains optional `parkings` and `shuttleLines` (`SupporterGuideParking`, `SupporterGuideShuttleLine` in @trailplanner/shared, schemaVersion still 1, free text kept for older clients), built by `apps/web/lib/supporter-guide.ts` with the RaceBook rules (format list wins over the event list, hidden when the format switches the section off); the Livret supporter « Pratique » tab (web `SupporterGuideView.tsx`, mobile `courses/supporter-guide/[raceId].tsx` via `buildGuideAccessPresentation`) shows one block per parking and shuttle line like the RaceBook; no migration.
# Structured access display (2026-12-21): the RaceBook Accès sheet and the web Livret « Venir sur place » now render each structured parking (`access.parkings[]`) and shuttle line (`access.shuttleLines[]`) as its own block (address, capacity, free/paid, days, times incl. a lone start or end time, frequency, note, labelled Maps / booking buttons) instead of one flattened text line with raw Maps URLs; helpers `apps/mobile/lib/racebookAccessFormat.ts` and `apps/web/lib/livret-access-format.ts`; legacy free text unchanged; no schema, contract or analytics change.
scope: database

last_verified: 2026-12-21
# Structured runner-info phase (2026-11-15): additive start-area, briefing and key-rule objects coexist with historical strings for old mobile compatibility; equipment control checkpoints and short notes are optional runner guidance.
# Structured bib phase (2026-11-15): required and third-party document kinds are optional JSON lists rendered as runner-facing guidance; historical free text remains visible as conversion source and no persisted runner checklist is introduced.
# Structured access phase (2026-11-15): optional parking and shuttle collections use geocoded locations, bounded notes and edition-day schedules; event inheritance and historical text fallbacks remain intact, while public pages expose summaries only.
# Structured cutoff phase (2026-11-15): optional day offsets make overnight and multi-day aid-station/final cutoffs deterministic; missing offsets preserve the historical clock heuristic, and relay clock columns remain text normalized client-side.
# Organizer UI note (2026-11-13): sponsors are surfaced in a responsive logo grid whose tiles scroll to the existing direct editor; sponsor records and limits are unchanged.

ai_priority: high
# UI note (2026-11-13): the add-sponsor form is shown first (open when no sponsor exists); sponsor rows and API are unchanged.
related_files:
  - apps/web/lib/racebook-partner-slots.ts
  - supabase/migrations/20260829204018_add_racebook_edition_sponsors.sql
  - supabase/migrations/20260924093224_add_racebook_sponsor_presentation_analytics.sql
  - supabase/migrations/20260829204032_seed_trail_tst_sponsors.sql
  - supabase/tests/racebook_sponsors_checks.sql
  - supabase/migrations/20260910081049_add_atomic_organizer_course_collections.sql
  - apps/web/lib/racebook-sponsors.ts
  - apps/web/lib/organizer-entitlements.ts
  - apps/web/app/api/organizer/editions/[id]/sponsors/route.ts
  - apps/web/app/api/organizer/editions/[id]/sponsors/[sponsorId]/route.ts
  - apps/web/app/api/organizer/editions/[id]/sponsors/route.test.ts
  - apps/web/app/api/organizer/editions/[id]/sponsors/[sponsorId]/route.test.ts
  - apps/web/app/api/racebook-sponsors/route.ts
  - apps/web/app/api/racebook-sponsors/[id]/click/route.ts
  - apps/web/app/api/racebook-sponsors/route.test.ts
  - apps/web/app/api/racebook-sponsors/[id]/click/route.test.ts
  - apps/web/app/api/racebook-sponsors/impression/route.ts
  - apps/web/app/api/racebook-sponsors/impression/route.test.ts
  - apps/web/app/organizer/_components/dashboard/sponsors-editor.tsx
  - apps/mobile/app/(app)/race/[id]/racebook.tsx
  - apps/mobile/components/racebook/RacebookSponsorExperience.tsx
  - apps/mobile/lib/racebookSponsors.ts
  - apps/mobile/lib/racebookSponsorPresentation.ts
  - apps/web/lib/racebook-branding.ts
  - apps/web/lib/organizer-sponsor-report.ts
  - apps/web/lib/organizer-sponsor-report.test.ts
  - apps/web/lib/organizer-sponsor-report-document.ts
  - apps/web/app/api/organizer/editions/[id]/sponsor-report/route.ts
  - apps/web/app/api/organizer/editions/[id]/sponsor-report/route.test.ts
related_tables:
  - race_event_edition_sponsors
  - race_event_edition_branding
  - race_event_editions
  - races
---

# race_event_edition_sponsors

<!-- NEEDS REVIEW: 2026-11-30 — listed here through related_files for presentation-only mobile fixes (PR #952: catalogue cards, RaceBook map preview, loader, plan lookup order; then the Livret coureur Ravitos conditions cards: weather sky band, tronçon terrain); this doc was not re-verified -->

The runner RaceBook no longer shows an « Où encourager » Course sub-tab: supporter points live only in the Livret supporter, and Course sub-tab keys now come from `apps/mobile/lib/racebookCourseTabs.ts` (tested so the tab cannot silently return through a merge). Its « Livret supporter · Partager à mes proches » entry is an interactive `TopoCard` with localized copy. Sponsor rows, placements and counters are unchanged.

Supporter Guide v1 does not add a sponsor placement. It reuses only the already-published lodging partner slot, preserving the effective `sponsors` gate and counted-redirect privacy boundary.
Sponsor authoring now shares the organizer form-kit interaction rules (local validation and accessible destructive confirmation where applicable). This is UI-only: row validation, ordering, authorization and aggregate reporting remain server-authoritative.

Sponsor authoring and public sponsor endpoints accept the exact `module.sponsors` gift when Signature is not active. Other feature gifts and all invoice states remain insufficient; sponsor storage, counters and RLS are unchanged.

The shared RaceBook screen accepts additive bib-pickup conditions. Sponsor eligibility, placement, stable presentation, click tracking, and protected draft reads are unchanged.

Existing sponsor text fields persist on blur and switches persist immediately, so the redundant per-row **Enregistrer** action is no longer shown. Sponsor creation, deletion, ordering, validation, authorization, and aggregate reporting contracts are unchanged.

The header-attached workspace switch and the profile chart are not sponsor surfaces.

Chronological cutoff display and the Courses image placeholder are not sponsor surfaces.

The race-workspace header toolbar/footer layout (lot 10) is not a sponsor surface and does not change sponsor loading, placement, impressions, or reporting.

The shared RaceBook identity block remains ahead of RaceBook-only sponsor/emergency content and does not change sponsor selection, impression, click, or placement contracts.

Le bouton unique de liens organisateur dans l'en-tête n'est pas une surface sponsor. Son ouverture et les retours contextuels n'émettent aucune impression sponsor et ne modifient ni les placements, ni l'ordre, ni les compteurs agrégés.

RaceBook personal passage-time interpolation is client-only and does not alter sponsor selection or presentation.

> CTA scope: the RaceBook plan CTA is independent from sponsor loading and impression tracking. Its runner-owned plan lookup never changes sponsor selection or visibility.

> Terminologie : les textes français destinés aux utilisateurs emploient **Livret coureur** et les textes anglais **Race Book**. Les identifiants techniques stables — routes, événements analytics, objets de base de données et valeurs historiques — conservent `racebook`.

## Purpose

Owner-specific plan duration, pace and departure in the mobile Livret hero, plus compact ravito passage/segment timing and its late-cutoff disclosure, are independent from sponsor surfaces and must not alter sponsor loading, placement, or reporting.

`race_event_edition_sponsors` stores sponsor presentation plus aggregate click and viewable-impression counters for a canonical event edition. Every format attached to the edition reuses the same ordered sponsors.

## Columns

| Column | Rules | Meaning |
| --- | --- | --- |
| `id` | UUID primary key | Sponsor identifier. |
| `edition_id` | FK to `race_event_editions`, cascade delete | Shared edition scope. |
| `name` | trimmed, 1–80 characters | Native UI label; logos do not need embedded text. |
| `logo_url` | required HTTP(S) URL | Public raster logo in `race-images`. |
| `website_url` | nullable HTTP(S) URL | Redirect target; absent means non-clickable. |
| `is_active` | boolean | Master visibility switch. |
| `show_on_loading` | boolean | Eligible for the sponsor loading composition. |
| `show_in_banner` | boolean | Eligible for the compact RaceBook banner. |
| `position` | integer 0–9 | Edition display order. |
| `click_count` | non-negative bigint | Aggregate raw redirect openings only. |
| `impression_count` | non-negative bigint | Accepted aggregate viewable presentations only. |
| `partnership_level` | `principal`, `official`, or `service` | Visual and commercial hierarchy. |
| `category` | nullable trimmed text, 1-60 characters | Optional organizer-authored partner role. |
| `contextual_placement` | `none`, `aid_stations`, `equipment`, `access`, or `services` | Optional exact RaceBook section placement. |
| `created_at`, `updated_at` | timestamps | Audit fields. |

An active row needs at least one loading, hero/banner, or contextual placement. A transaction-serialized trigger enforces at most ten rows per edition and at most two active loading rows, including concurrent writes.

## Security and Access

RLS is enabled and `anon` / `authenticated` receive no table privileges or policies. Organizer and mobile clients use Next.js routes, then the routes use `service_role`. Organizer draft reads and mutations require active parent-event membership plus a selected sponsor module; Signature remains required for runner-visible placements and partner behavior.

The public presentation route returns only active rows after the normal public RaceBook gate, with an active organizer preview exception. A format explicitly masked through `racebook_preview_is_visible = false` receives no payload even for an organizer. It exposes hierarchy, category, contextual placement, and a server redirect URL instead of `website_url`; aggregate counters stay organizer-only. The redirect route validates the sponsor/race edition pair, rate-limits counting by sponsor plus a hashed network identifier, invokes `increment_racebook_sponsor_click` atomically, and redirects even when counting fails.

`POST /api/racebook-sponsors/impression` accepts a race id, sponsor id, random view UUID, and exact `loading`, `hero`, `aid_stations`, `equipment`, `access`, or `services` placement. It verifies the active module and configured placement, applies ephemeral in-process sponsor/placement/view deduplication plus a global anti-abuse ceiling, then invokes the service-only `increment_racebook_sponsor_impression` RPC. The RPC repeats the sponsor/race-edition, explicit-preview, publication, and placement checks before incrementing. Only aggregate counters persist: no runner id, network identifier, view id, or individual click/impression history is stored. Counts are raw accepted presentations/openings, not unique visitors.

### Partner report (2026-11-22)

`GET /api/organizer/editions/:id/sponsor-report` reads `impression_count`, `click_count`, hierarchy, category, activation and placement flags through `service_role` after membership and the effective sponsors gate (Signature or `module.sponsors` grant). It exposes neither `website_url` nor `logo_url`, writes nothing, and keeps counts as raw cumulative totals rather than unique visitors. See [Organizer Commercial Offers](../../03-business-rules/organizer-commercial-offers.md#rapport-partenaires-2026-11-22).

## Storage

Organizer logos use `race-images/organizer-sponsors/{editionId}/` and accept PNG, JPEG, WebP, or AVIF up to 5 MB. Replacement, sponsor deletion, edition deletion, and event deletion remove the prior Storage object after the database mutation succeeds.

The fictitious Trail TST assets are reproducible under `supabase/demo-assets/sponsors/`, uploaded to `race-images/trail-tst/2026/sponsors/`, and seeded idempotently for edition `7a110000-0000-4000-8000-000000000002`.

## Mobile Presentation

The backward-compatible `/api/racebook-sponsors` response carries branding and sponsor arrays from one requested immutable publication. The edition logo remains independent from sponsor slots and click reporting. A snapshot without branding resolves to Pace Yourself forest green `#2D5016` and alpine blue `#3F6F8F` defaults.

The Courses sheet starts a short-lived, account-scoped sponsor request and logo warmup immediately before navigating to a RaceBook. The destination reuses that in-flight/cached request, holds visible progress at its initial position until loading logos are ready, then starts the normal animation with sponsors already displayed. Direct links keep the same lookup and logo-prefetch fallback. The RaceBook reserves one unified loading panel with two vertical logo slots while that preparation is pending. The slots share one surface with a subtle divider and occupy roughly one third of the available viewport beneath a compact localized title and animated runner trail. An empty or failed lookup removes the panel and does not activate the 2.5-second sponsor gate. This loading state temporarily hides feedback and the bottom tab bar, but keeps the native back/title header and restores normal navigation before content appears.

The former 44dp carousel is replaced by a stable `Partenaires officiels` surface. It keeps ordered active placements visible simultaneously without an enclosing advertising-style card: principal partners use compact 72-point horizontal rows with 48-point logos, official partners use two-column 56-point rows with 30-point logos, and service partners use 58-point horizontal rows. Linked principal and service rows retain the visible `DÃ©couvrir` affordance, and the optional `principal`, `official`, and `service` hierarchy remains intact. The public payload can also provide `contextualSponsors`: composable RaceBook sections filter that collection by `aid_stations`, `equipment`, `access`, or `services`; older responses safely fall back to `bannerSponsors`. The title-partner surface derives its fill, border, and CTA from the resolved edition theme rather than Pace Yourself green.

RaceBook product analytics now measure reader opens, tabs, non-sponsor actions, and foreground active duration. Sponsor identities and redirect presses remain excluded from that person-level stream. Sponsor surfaces report aggregate viewability through the dedicated endpoint only after the surface is actually presented; the per-mount callback carries sponsor id, exact placement, and tier, while the transport adds race id and one random view UUID. A caller must not attach a runner identity or destination URL.

The two-line clamp for bib-pickup address links is independent from sponsor layouts, timing, redirects, and click counting.

## Gotchas

- Course weather (2026-11-23, lot 1; inline since 2026-11-25): the RaceBook screen (`apps/mobile/app/(app)/race/[id]/racebook.tsx`) shows a compact display-only MET Norway weather row inside each card of its Course › Ravitos list (start, aid stations, finish) — at the runner's planned passage with a linked plan, over the field's likely passage hours otherwise — and one status/attribution line under the list (`components/course-weather/CourseWeatherPassage.tsx`). It is fed by `GET /api/race-weather`, not by this data; it changes no stored row, no pacing or nutrition calculation and not the organizer weather plan.
- Course terrain (2026-11-26, lot 2): the RaceBook Course › Tracé profile card (`apps/mobile/app/(app)/race/[id]/racebook.tsx`, `RacebookElevationProfile` `terrain` prop) draws a display-only OpenStreetMap terrain band under the curve, a class-share summary and « © OpenStreetMap contributors » (`components/course-terrain/`). It is fed by `GET /api/race-terrain`, not by this data; it changes no stored row and no pacing or nutrition calculation.
- The Livret quick-return header (`apps/mobile/hooks/useQuickReturnHeader.ts`) is presentation-only: the compact hero and Livret/plan switch hide and reappear on scroll, and nothing about the data, publication, partner, offline or analytics contracts described here changes.
- Preview/paywall interactions do not create sponsor impressions, clicks, or mutations.

- Catalog create/refine actions and the workspace switch are outside sponsor presentation and do not count an impression, redirect, or click.

- Material check/uncheck analytics and bounded per-item checked/missing snapshots remain separate from aggregate sponsor impressions and clicks. They carry no sponsor id, tier, placement, or URL.

- The 2026-09-14 iOS accessibility pass changes only mobile input, gesture, and motion presentation; sponsor placement eligibility, redirect counting, payload filtering, and storage contracts remain unchanged.
- Sponsor eligibility depends on the effective Signature tier, not whether its origin is Admin, Offert, Stripe, or virement.
- The separate `racebook_analytics.view` complimentary capability never unlocks sponsor authoring or presentation; `sponsors.manage` remains Signature-only.

- Sponsor ordering sends the complete edition list to `reorder_racebook_sponsors`. The function locks the edition and rejects partial lists, foreign ids, duplicate ids or duplicate positions before updating any row.
- Public placement responses are edge-cached only for fully published RaceBooks. Sponsor create, edit, reorder, logo replacement, and delete increment every format draft revision but leave the current cache intact until publication. The mobile 2.5-second loading placement remains intentional even on a cache hit.

- The destination waits for the lightweight sponsor/module/branding response before revealing RaceBook content. Do not restore a short UI timeout that commits defaults while the valid edition response is still in flight.
- The RaceBook onboarding guide is layered over the existing screen after loading; it does not replay, bypass, or alter sponsor lookup, timing, placement, or click counting.
- Do not merge organizer branding with sponsor rows, placements, or click counters merely because the lightweight payload transports both.

- Do not query this table directly from mobile or browser code.
- Do not expose `website_url` through the presentation payload; preserve the counted redirect boundary.
- Sponsor configuration is available as a private draft without Signature. The runner bootstrap returns no placements while the module is inactive or `draftOnly`; stored rows and aggregate click totals remain intact for restoration.
- Sponsor eligibility depends on the effective Signature tier, not whether its entitlement source is Stripe, a manual payment, or a complimentary admin grant.
- Keep loading sponsors ordered and capped at two on both the route and mobile normalization layers even though the database trigger also enforces the invariant.
- Keep the mobile loading panel and its two slots reserved until the lightweight lookup settles so logo arrival does not reflow the whole loading screen.
- Keep the sponsor handoff cache short-lived and scoped by authenticated user id plus race id. It may share one in-flight request across the catalog and destination, but must not reuse an organizer-only draft response after a session change.
- Treat loading as bonus visibility. The stable hero/partner block is the principal sponsor surface and must not depend on the transient loading interstitial.
- Keep sponsor timing independent from route-local expansion state; opening a parking, shuttle, or ravito detail sheet must not restart the banner or sponsor gate.
- The extracted access, ravito and structured Course components remain below the route-owned sponsor gate and do not read or mutate sponsor presentation state.
- Do not add sponsor ids or names to identified RaceBook engagement events. Sponsor performance remains a separate aggregate click/impression contract.
- Keep `contextualSponsors` fallback-compatible with `bannerSponsors`; a partner configured only for a contextual surface must not disappear for clients that receive the new collection.
- Keep impression placement exact: `hero` maps to `show_in_banner`; contextual values must equal `contextual_placement`; `loading` maps only to `show_on_loading`.
- The transactional SQL fixture must select a format whose race, RaceBook preview, RaceBook publication, and parent event are already live before exercising the impression RPC. Do not try to publish an arbitrary fixture row with direct updates: catalog-completeness and edition-visibility triggers may correctly keep it private.
- The RaceBook contextual bottom bar and hero social rail are app navigation/contact surfaces, not sponsor placements. They do not emit sponsor impressions or alter the stable hero partner block.
- Replacing a RaceBook with Courses, including through Android hardware back, closes the current reader session but does not create a sponsor click or impression.
- The emergency number/action added to the expanded hero and its compact telephone icon are event contact surfaces, not sponsor placements. They neither affect viewability measurement nor share sponsor click/impression reporting.
- Official partners use compact two-column horizontal rows in the stable partner block. This density change does not alter ordering, tier eligibility, click redirects, viewability thresholds, or aggregate impression counting.
- The loading runner has no opaque backing tile: it moves directly above the progress track, including for a customized edition theme. This polish change does not affect the sponsor gate or impression timing.
- The account-owned Material checklist and broader decorative use of edition accent colors do not create sponsor impressions or mutate sponsor placement.
- The global Booking action in Services and Decathlon action in Matériel are not edition sponsor placements. Their presses use bounded RaceBook action analytics and must not increment sponsor click/impression counters or inherit sponsor redirect behavior.
- Returning from the Livret to an already saved owner plan can reuse the editor's short-lived warm state only for that exact plan id. It must not replay the sponsor gate or create a sponsor view/click event.

Trail signature (2026-11-09): the runner RaceBook screen adds presentation only: faint contour lines in the hero derived from the already-loaded course elevation profile (drawn only when the organizer publishes it through `gpxDisplay.showElevationProfile`) and a ridge-line divider inside the course essentials card. It reads and writes no row of this domain and changes no query, payload or analytics event.

Trail signature iteration (2026-11-11): runner presentation only. In-page RaceBook Course, Profile and plan view selectors become trail tabs, map/transport links and the catalog format RaceBook action become signpost buttons, catalog format distance/D+ read as cotes, tab-bar blazes move to the left of the selected icon, the hero contours are lightened and the elevation profile gains a decorative summit flag and iso-line echo. No query, row, payload, navigation target or analytics event changes.


## Mobile presentation

The RaceBook screen (`apps/mobile/app/(app)/race/[id]/racebook.tsx`) renders its last-minute update through `components/racebook/TapeAlertBanner` (orange/white tape strip, 44-point expand toggle) and passes the resolved start time to the plan invitation card; online data loading and writes are unchanged; when the API is unreachable it shows the device copy of the last published RaceBook (see `docs/03-business-rules/mobile-offline-access.md`).

The RaceBook Course tab (Tracé, Ravitos, Où encourager) uses `TrailTabs` with `stretch` + `scrollable`: tabs share the full width, the active one on a raised painted wooden plank and the others on flat bare-wood planks. The Livret / plan bib switch is 56 points high (`RACE_WORKSPACE_SWITCH_HEIGHT`).

The RaceBook Course map and profile cards open fullscreen through watch `IconAction`s (labels `racebookMapExpand` / `racebookProfileExpand`) instead of ad-hoc square buttons; behaviour unchanged.

The RaceBook weather alert renders through the same `TapeAlertBanner` as the last-minute message (replacing the former inline alert card); data unchanged.

Sheets and modals use the shared `SheetHeader` (dotted trail handle, slender blaze, title, watch close button) and collapsible groups use `AccordionSection` (km borne with a count or icon, forest trail along the open content); UI only, data and queries unchanged.

The RaceBook Course map and profile cards are drawn without the contour corner (`contours={false}`), keeping the course visuals uncluttered.

The RaceBook hero no longer draws the course contour lines behind its header (the published elevation profile is still shown in the Course tab).

RaceBook onboarding guide cards now float above the RaceBook tab bar, and the post-tour « Envie d'aller plus loin ? » offer waits until the runner has opened two other tabs; « Créer mon plan » is a trail sign on the same creation path as the Course invite. Data and events are unchanged.

The RaceBook onboarding tour only switches tabs, scrolls and highlights zones; it changes no data or visibility. Onboarding refers to the Trail TST seed ids, so they must stay stable.

## Related Docs

Format-owned GPX route/profile choices do not change sponsor loading, placement, redirect counting, or edition scope.

Opening a course visual fullscreen or selecting a ravito marker is not a sponsor presentation, click, or impression and does not restart the sponsor gate.

The first supporter-points version has no dedicated sponsor placement. Showing or opening a supporter point must not create a sponsor impression or click.

- [race_event_editions](race-event-editions.md)
- [RLS Policies](../rls-policies.md)
- [Organizer Race Management](../../03-business-rules/organizer-race-management.md)
- [Mobile App Architecture](../../01-architecture/mobile-app.md)

RaceBook hero sizing, plan-switch deduplication, and shared numeric formatting do not create sponsor impressions, alter placement, or change sponsor loading.

Progressive plan disclosure (2026-11-09): the plan is optional in the RaceBook. Runners without an owned plan for the format see no `Livret officiel | Mon plan` switch, no `Temps prévu`/`Allure` hero metrics and an unattached hero; the only plan entry is the discreet `RacebookPlanInviteCard` at the end of the Course route/ravitos sub-tabs (hidden in guided RaceBook onboarding, for past races and when D+ is unknown). Once a plan exists, the switch (labelled `Mon plan`) and plan metrics appear and the plan keeps enriching the Livret. This is runner presentation only: it reads and writes no row of this domain.

RaceBook polish (2026-11-09): the runner hero keeps the format/event thumbnail but renders it blurred (`blurRadius` 24) under a 90% organizer-primary veil, so no artwork text is readable behind the identity, omits the default `Solo` participation label, appends a `J-N`/`Aujourd'hui` countdown to the date line (hidden after race day), and moves its expanded block up with the collapse so titles never overlap and metrics are never clipped. Runner wording was simplified (`Où encourager`, `Barrière horaire`, `Sac d'allègement`, `Nourriture`, `Relais {n}`, weather-alert and partial-route sentences). Access transport notes turn pasted URLs into labelled buttons (`Réserver ma navette` / `Ouvrir le lien`) and bib pickup addresses without an organizer maps link fall back to a Google Maps search (`lib/racebookTextLinks.ts`). Profile cumulative tiles show `—` until the runner touches the curve. This is runner presentation only: no row, contract or tracking of this domain changes.

## Partner slots (2026-11-09)

[`race_event_edition_partner_slots`](race-event-edition-partner-slots.md) reuses sponsor rows as the organizer partner of the Matériel and hébergement slots. The new `unique (edition_id, id)` constraint backs its same-edition composite FK; deleting a sponsor cascades to its slot row. Slot views/clicks are counted on the slot row, not on the sponsor counters, so a sponsor also shown in the banner keeps separate reporting. A slot-only sponsor may stay inactive.

Sponsor active/loading/banner settings now share the Organizer switch-row presentation; sponsor limits, rows, counters, and persistence are unchanged.

Sponsor creation is now collapsed until requested and the edition count is visible; the ten-sponsor/loading limits, rows, ordering, counters, and API behavior are unchanged.

Material partner placement (2026-11-29): the equipment partner card sits below the Material checklist, never as its first block, and is hidden once every item is ticked; sponsor rows, normalization and impression counting are unchanged.

Mobile Matériel tab (2026-11-29, phone review of PR #950): the organizer's general instruction (notes) is shown before the affiliate or partner card, which is always the last block, and the « Envie d'aller plus loin ? » offer is hidden while the « Sac prêt ! » celebration is displayed; the display rules of the offer are unchanged.

## Detail sheet (2026-12-18)

<!-- NEEDS REVIEW: 2026-12-18 — only this section and the sentences about the ravito / transport expansion and the Services rows were updated for the detail sheet; the rest of this doc was not re-read, so last_verified is not bumped. -->

Secondary information and organizer free text open in a bottom sheet instead of an inline collapse: `apps/mobile/components/themed/DetailSheet.tsx` (`DetailSheet`, `DetailSheetRow`, `DetailSheetNote`, `useDetailSheetItem`). Primary information stays visible in the list; a row is pressable (discreet forward chevron) only when it has something more to show. Four lists use it, each with one sheet for the whole list: the Livret supporter Programme (animations with a description or a place; « Y aller » builds a Maps search from the place and the edition town), `RacebookServicesSection` (services with a description; directions / website / call as labelled buttons through the same `onOpenUrl`), `RacebookAidStationsSection` (ravitos with organizer details, replacing the single-open inline expansion) and `RacebookAccessSection` (parking and shuttle rows, replacing the accordions; pasted links stay in the list and in the sheet footer). Both Livrets share the three RaceBook sections. `SupporterGuideTimelineEntry` gains an optional `description` (animation entries only, `schemaVersion` still 1): `parseProgramme()` in `apps/web/lib/supporter-guide.ts` now publishes the organizer's programme description, shown in full on the web Livret supporter and in the mobile sheet. No migration, no organizer editor change, no new analytics event: `racebook aid station opened` and `racebook access detail opened` now fire on each sheet opening. The last ravito viewed remains the target passed to the plan hand-off (`targetAidStationId`), but returning to the Livret no longer reopens it.
