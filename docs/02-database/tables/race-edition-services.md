---
title: race_edition_services Table
# Supporter Guide structured access (2026-12-21): `SupporterGuidePayload.practical.access[]` gains optional `parkings` and `shuttleLines` (`SupporterGuideParking`, `SupporterGuideShuttleLine` in @trailplanner/shared, schemaVersion still 1, free text kept for older clients), built by `apps/web/lib/supporter-guide.ts` with the RaceBook rules (format list wins over the event list, hidden when the format switches the section off); the Livret supporter « Pratique » tab (web `SupporterGuideView.tsx`, mobile `courses/supporter-guide/[raceId].tsx` via `buildGuideAccessPresentation`) shows one block per parking and shuttle line like the RaceBook; no migration.
# Structured access display (2026-12-21): the RaceBook Accès sheet and the web Livret « Venir sur place » now render each structured parking (`access.parkings[]`) and shuttle line (`access.shuttleLines[]`) as its own block (address, capacity, free/paid, days, times incl. a lone start or end time, frequency, note, labelled Maps / booking buttons) instead of one flattened text line with raw Maps URLs; helpers `apps/mobile/lib/racebookAccessFormat.ts` and `apps/web/lib/livret-access-format.ts`; legacy free text unchanged; no schema, contract or analytics change.
scope: database

last_verified: 2026-12-21
# Structured runner-info phase (2026-11-15): additive start-area, briefing and key-rule objects coexist with historical strings for old mobile compatibility; equipment control checkpoints and short notes are optional runner guidance.
# Structured bib phase (2026-11-15): required and third-party document kinds are optional JSON lists rendered as runner-facing guidance; historical free text remains visible as conversion source and no persisted runner checklist is introduced.
# Structured access phase (2026-11-15): optional parking and shuttle collections use geocoded locations, bounded notes and edition-day schedules; event inheritance and historical text fallbacks remain intact, while public pages expose summaries only.
# Structured station phase (2026-11-15): optional amenities, supporter access and maximum-stop metadata remain in organizer JSON; runner surfaces prefer them while preserving legacy notes, and planner pauses only warn when they exceed the organizer limit.
# Structured cutoff phase (2026-11-15): optional day offsets make overnight and multi-day aid-station/final cutoffs deterministic; missing offsets preserve the historical clock heuristic, and relay clock columns remain text normalized client-side.

ai_priority: high
related_files:
  - supabase/migrations/20260907160043_add_structured_racebook_content.sql
  - supabase/migrations/20260907170842_fix_structured_racebook_rls_dependencies.sql
  - apps/web/app/api/organizer/editions/[id]/services/route.ts
  - apps/web/lib/organizer-structured-content.ts
  - apps/web/app/organizer/_components/dashboard/structured-content-editors.tsx
  - apps/web/app/organizer/_components/dashboard/structured-content-editors.test.ts
  - apps/mobile/lib/racebook.ts
  - apps/mobile/lib/fetchWithTimeout.ts
  - apps/mobile/app/(app)/race/[id]/racebook.tsx
  - apps/mobile/components/racebook/RacebookServicesSection.tsx
related_tables:
  - race_edition_services
  - race_event_editions
---

# `race_edition_services`

<!-- NEEDS REVIEW: 2026-11-30 — listed here through related_files for presentation-only mobile fixes (PR #952: catalogue cards, RaceBook map preview, loader, plan lookup order; then the Livret coureur Ravitos conditions cards: weather sky band, tronçon terrain); this doc was not re-verified -->

The runner RaceBook no longer shows an « Où encourager » Course sub-tab: supporter points live only in the Livret supporter, and Course sub-tab keys now come from `apps/mobile/lib/racebookCourseTabs.ts` (tested so the tab cannot silently return through a merge). Its « Livret supporter · Partager à mes proches » entry is an interactive `TopoCard` with localized copy. Edition-service reads and visibility are unchanged; the guide's Sur place and Séjour sections render the same rows through `RacebookServicesSection`.

The Supporter Guide groups published `recovery`/`other` rows under On site and `restaurant`/`accommodation` rows under Stay. Empty groups are hidden and the whole source remains subject to the effective `services` module.
Service creation in the organizer now starts as a browser-local draft. Required-field errors appear only after interaction or save intent; no empty service row is sent to this table. Historical free-text service content remains legacy content: it is shown for migration but never counts as a structured service row.

The shared mobile RaceBook screen now also renders additive third-party bib-pickup conditions from organizer JSON. Service categories, edition ownership, structured precedence, publication gates, and RLS remain unchanged.

The organizer service editor removes its redundant section title and uses the global autosave indicator; its local status is simply `À jour`. Adding service cards progressively and preserving historical text do not change this table contract.

The header-attached workspace switch and the full-width Livret profile chart do not change edition-service reads or actions.

Chronological cutoff resolution and plan access gating do not change edition-service reads or actions.

The race-workspace header toolbar/footer layout (lot 10) does not change edition-service reads, grouping, visibility, or actions.

The shared RaceBook identity header and finish-cutoff placement do not change edition-service reads, grouping, visibility, or actions.

Services reste l'un des cinq onglets permanents, même sans contenu. Les icônes et actions interactives utilisent désormais la palette Pace Yourself ; l'identité organisateur n'altère toujours ni les catégories, ni les URL, ni la visibilité des lignes.

RaceBook personal passage-time interpolation is client-only and does not alter this table's service contract.

> CTA scope: the RaceBook plan CTA resolves only the current runner's saved plan for the exact format; it does not read, filter, or change edition-service rows or their external links.

> Terminologie : les textes français destinés aux utilisateurs emploient **Livret coureur** et les textes anglais **Race Book**. Les identifiants techniques stables — routes, événements analytics, objets de base de données et valeurs historiques — conservent `racebook`.

## Purpose

Stores ordered, structured restaurants, accommodation, recovery and other nearby services shared by every format of an annual edition.

The owner-only plan reflection in the mobile Livret is loaded separately from this edition-scoped public services collection and does not affect its cache or visibility.

## Contract

- `service_type` is `restaurant`, `accommodation`, `recovery` or `other`.
- `name` is always required. Restaurant and accommodation rows also require an address and a complete latitude/longitude pair.
- Website and Google Maps values are URLs; phone remains display-oriented text.
- The organizer API replaces the list atomically through `replace_race_edition_services`, preserving submitted ids.
- Deleting the edition cascades to its services. Edition duplication copies the rows with new ids.

The shared web editor file also reports SAS count and earliest time to the format schedule card. That start-wave callback does not change this edition-scoped service contract.

## Access

Preview/paywall presentation and start-time display do not alter effective service-module access.

Catalog plan CTA wording and contextual workspace navigation are presentation-only. They do not alter effective service-module resolution or expose an unpublished edition service.

The Organizer section chooser lists this setting under edition-common sections, making explicit that one switch applies to every format attached to the selected canonical edition.

Service draft writes require membership plus a selected edition `services` module. Complete or Signature is required only for public/mobile visibility. Disabling or downgrading masks rows without deleting them.

Public reads follow the visible, published RaceBook edition. Authorized event organizers can preview rows. Clients cannot mutate the table directly; the service-role Organizer API checks membership and `racebook_content.manage`.

Legacy `organizer_details.services` text remains untouched. Mobile prefers structured rows per matching category and falls back to that category's legacy text only when no structured row exists. Edition accent surfaces remain decorative and do not alter service categories or content.

The structured collection travels in the immutable RaceBook publication on mobile. A missing publication makes the complete RaceBook unavailable rather than falling back to draft service rows or legacy source data.

The two-line clamp applied to bib-pickup address text is isolated from service-card rendering and does not change service addresses or links.

The RaceBook route keeps structured service normalization, distance approximation, link construction and analytics callbacks. `RacebookServicesSection` owns only the grouped mobile presentation and receives normalized rows, the separately resolved global Booking link, the resolved theme, explicit copy and URL callbacks. Decathlon is passed to `RacebookGearSection` instead. Both global links come from `partner_link_settings` through the public server contract and never become edition-service rows.

A sponsor configured for the `services` contextual placement renders after this section in the shared compact, unframed tiered-row surface. That aggregate presentation and its impression counter do not change service rows, categories, links, or visibility.

The format access override that hides saved runner information is likewise independent from edition service rows and their visibility.

The Organizer editor serializes revisioned autosaves: a response for an older revision cannot replace newer local service edits and instead queues the latest revision. Masking a format from the private demo suppresses its whole RaceBook entry without deleting edition service rows.

Published rows travel in the immutable RaceBook snapshot. A successful services replacement marks every format of the edition dirty without invalidating the current public version.

The 2026-09-14 iOS accessibility pass changes only mobile input, gesture, and motion presentation; structured service rows, links, visibility, and API/RLS contracts remain unchanged.

Services always appears directly in the five-item RaceBook contextual bottom bar so the global Booking action has a stable location. Its filled icon and color-only active state align with the global navigation. Organizer-authored rows and their contextual sponsor surface remain hidden when the effective Services module is inactive; the hero's emergency presentation, focus-time scroll reset, and header/system return remain independent.

Service-category and external-action icons now use the published accent surface/graphic variants. This changes no service field, visibility rule, or URL, and personal equipment checks remain isolated in `racebook_gear_checks`.

Confirmed Material check/uncheck analytics and the bounded per-item checked/missing snapshots carry equipment context only; they do not attach service names, addresses, links, or categories and do not mutate edition services.

Per-format GPX map/profile choices affect only the `Tracé` cards and do not change edition-scoped services or their conditional tab.

Fullscreen course visuals and tappable ravito markers do not read, reorder, or replace edition-scoped nearby services.

Format-scoped supporter directions and assistance permissions are not edition services. They are serialized from `race_supporter_points` only when that separate module is effective.

The Livret/Mon plan switch may reuse an already saved owner plan without showing the plan-creation loader. Its owner-specific hero departure/duration/pace and compact ravito passage, segment duration and cutoff warning are not service data; route-local warm state is scoped to the exact plan id and remains separate from the edition-scoped services payload and cache.

Service distance labels now use the shared localized formatter. This changes only rendering and leaves service categories, links, ordering, and edition scope intact.

Progressive plan disclosure (2026-11-09): the plan is optional in the RaceBook. Runners without an owned plan for the format see no `Livret officiel | Mon plan` switch, no `Temps prévu`/`Allure` hero metrics and an unattached hero; the only plan entry is the discreet `RacebookPlanInviteCard` at the end of the Course route/ravitos sub-tabs (hidden in guided RaceBook onboarding, for past races and when D+ is unknown). Once a plan exists, the switch (labelled `Mon plan`) and plan metrics appear and the plan keeps enriching the Livret. This is runner presentation only: it reads and writes no row of this domain.

RaceBook polish (2026-11-09): the runner hero keeps the format/event thumbnail but renders it blurred (`blurRadius` 24) under a 90% organizer-primary veil, so no artwork text is readable behind the identity, omits the default `Solo` participation label, appends a `J-N`/`Aujourd'hui` countdown to the date line (hidden after race day), and moves its expanded block up with the collapse so titles never overlap and metrics are never clipped. Runner wording was simplified (`Où encourager`, `Barrière horaire`, `Sac d'allègement`, `Nourriture`, `Relais {n}`, weather-alert and partial-route sentences). Access transport notes turn pasted URLs into labelled buttons (`Réserver ma navette` / `Ouvrir le lien`) and bib pickup addresses without an organizer maps link fall back to a Google Maps search (`lib/racebookTextLinks.ts`). Profile cumulative tiles show `—` until the runner touches the curve. This is runner presentation only: no row, contract or tracking of this domain changes.

Publication checks and partner slots (2026-11-09): pre-publication checks and the Matériel/hébergement partner slots read the built snapshot and their own table only. They do not read, write or change this domain's rows or contracts.

Trail signature (2026-11-09): the runner RaceBook screen adds presentation only: faint contour lines in the hero derived from the already-loaded course elevation profile (drawn only when the organizer publishes it through `gpxDisplay.showElevationProfile`) and a ridge-line divider inside the course essentials card. It reads and writes no row of this domain and changes no query, payload or analytics event.

Trail signature iteration (2026-11-11): runner presentation only. In-page RaceBook Course, Profile and plan view selectors become trail tabs, map/transport links and the catalog format RaceBook action become signpost buttons, catalog format distance/D+ read as cotes, tab-bar blazes move to the left of the selected icon, the hero contours are lightened and the elevation profile gains a decorative summit flag and iso-line echo. No query, row, payload, navigation target or analytics event changes.

## Mobile presentation

The RaceBook screen (`apps/mobile/app/(app)/race/[id]/racebook.tsx`) renders its last-minute update through `components/racebook/TapeAlertBanner` (orange/white tape strip, 44-point expand toggle) and passes the resolved start time to the plan invitation card; online data loading and writes are unchanged; when the API is unreachable it shows the device copy of the last published RaceBook (see `docs/03-business-rules/mobile-offline-access.md`).

Course weather (2026-11-23, lot 1; inline since 2026-11-25): the RaceBook screen (`apps/mobile/app/(app)/race/[id]/racebook.tsx`) shows a compact display-only MET Norway weather row inside each card of its Course › Ravitos list (start, aid stations, finish) — at the runner's planned passage with a linked plan, over the field's likely passage hours otherwise — and one status/attribution line under the list (`components/course-weather/CourseWeatherPassage.tsx`). It is fed by `GET /api/race-weather`, not by this data; it changes no stored row, no pacing or nutrition calculation and not the organizer weather plan.

Course terrain (2026-11-26, lot 2): the RaceBook Course › Tracé profile card (`apps/mobile/app/(app)/race/[id]/racebook.tsx`, `RacebookElevationProfile` `terrain` prop) draws a display-only OpenStreetMap terrain band under the curve, a class-share summary and « © OpenStreetMap contributors » (`components/course-terrain/`). It is fed by `GET /api/race-terrain`, not by this data; it changes no stored row and no pacing or nutrition calculation.

The RaceBook Course tab (Tracé, Ravitos, Où encourager) uses `TrailTabs` with `stretch` + `scrollable`: tabs share the full width, the active one on a raised painted wooden plank and the others on flat bare-wood planks. The Livret / plan bib switch is 56 points high (`RACE_WORKSPACE_SWITCH_HEIGHT`).

The RaceBook Course map and profile cards open fullscreen through watch `IconAction`s (labels `racebookMapExpand` / `racebookProfileExpand`) instead of ad-hoc square buttons; behaviour unchanged.

The RaceBook weather alert renders through the same `TapeAlertBanner` as the last-minute message (replacing the former inline alert card); data unchanged.

Sheets and modals use the shared `SheetHeader` (dotted trail handle, slender blaze, title, watch close button) and collapsible groups use `AccordionSection` (km borne with a count or icon, forest trail along the open content); UI only, data and queries unchanged.

The RaceBook Course map and profile cards are drawn without the contour corner (`contours={false}`), keeping the course visuals uncluttered.

The RaceBook hero no longer draws the course contour lines behind its header (the published elevation profile is still shown in the Course tab).

RaceBook onboarding guide cards now float above the RaceBook tab bar, and the post-tour « Envie d'aller plus loin ? » offer waits until the runner has opened two other tabs; « Créer mon plan » is a trail sign on the same creation path as the Course invite. Data and events are unchanged.

The RaceBook onboarding tour only switches tabs, scrolls and highlights zones; it changes no data or visibility. Onboarding refers to the Trail TST seed ids, so they must stay stable.
The Organizer shows the historical-content conversion banner only when legacy text exists and keeps structured services in category cards; rows, autosave, and non-destructive conversion remain unchanged.

The Livret quick-return header (`apps/mobile/hooks/useQuickReturnHeader.ts`) is presentation-only: the compact hero and Livret/plan switch hide and reappear on scroll, and nothing about the data, publication, partner, offline or analytics contracts described here changes.

Livret supporter (2026-11-29): when an edition publishes no stay service and only the affiliate lodging link remains, the « Séjour » tab is not shown and the link closes « Pratique » (`isStayMergedIntoPractical` in `apps/mobile/lib/supporterGuide.ts`). On-site and stay service rows are read as before.

Mobile Matériel tab (2026-11-29, phone review of PR #950): the organizer's general instruction (notes) is shown before the affiliate or partner card, which is always the last block, and the « Envie d'aller plus loin ? » offer is hidden while the « Sac prêt ! » celebration is displayed; the display rules of the offer are unchanged.

## Detail sheet (2026-12-18)

<!-- NEEDS REVIEW: 2026-12-18 — only this section and the sentences about the ravito / transport expansion and the Services rows were updated for the detail sheet; the rest of this doc was not re-read, so last_verified is not bumped. -->

Secondary information and organizer free text open in a bottom sheet instead of an inline collapse: `apps/mobile/components/themed/DetailSheet.tsx` (`DetailSheet`, `DetailSheetRow`, `DetailSheetNote`, `useDetailSheetItem`). Primary information stays visible in the list; a row is pressable (discreet forward chevron) only when it has something more to show. Four lists use it, each with one sheet for the whole list: the Livret supporter Programme (animations with a description or a place; « Y aller » builds a Maps search from the place and the edition town), `RacebookServicesSection` (services with a description; directions / website / call as labelled buttons through the same `onOpenUrl`), `RacebookAidStationsSection` (ravitos with organizer details, replacing the single-open inline expansion) and `RacebookAccessSection` (parking and shuttle rows, replacing the accordions; pasted links stay in the list and in the sheet footer). Both Livrets share the three RaceBook sections. `SupporterGuideTimelineEntry` gains an optional `description` (animation entries only, `schemaVersion` still 1): `parseProgramme()` in `apps/web/lib/supporter-guide.ts` now publishes the organizer's programme description, shown in full on the web Livret supporter and in the mobile sheet. No migration, no organizer editor change, no new analytics event: `racebook aid station opened` and `racebook access detail opened` now fire on each sheet opening. The last ravito viewed remains the target passed to the plan hand-off (`targetAidStationId`), but returning to the Livret no longer reopens it.
