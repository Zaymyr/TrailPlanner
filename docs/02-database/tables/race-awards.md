---
title: race_awards Table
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
  - apps/web/app/api/organizer/races/[id]/awards/route.ts
  - apps/web/lib/organizer-structured-content.ts
  - apps/web/app/organizer/_components/dashboard/structured-content-editors.tsx
  - apps/web/app/organizer/_components/dashboard/structured-content-editors.test.ts
  - apps/mobile/lib/racebook.ts
  - apps/mobile/lib/fetchWithTimeout.ts
  - apps/mobile/app/(app)/race/[id]/racebook.tsx
  - apps/mobile/components/racebook/RacebookStructuredCourseSections.tsx
related_tables:
  - race_awards
  - races
---

# `race_awards`

<!-- NEEDS REVIEW: 2026-11-30 — listed here through related_files for presentation-only mobile fixes (PR #952: catalogue cards, RaceBook map preview, loader, plan lookup order; then the Livret coureur Ravitos conditions cards: weather sky band, tronçon terrain); this doc was not re-verified -->

The runner RaceBook no longer shows an « Où encourager » Course sub-tab: supporter points live only in the Livret supporter, and Course sub-tab keys now come from `apps/mobile/lib/racebookCourseTabs.ts` (tested so the tab cannot silently return through a merge). Its « Livret supporter · Partager à mes proches » entry is an interactive `TopoCard` with localized copy. Award rows, ordering and visibility are unchanged; the Supporter Guide programme still reads published awards only.

Published awards are also rendered in the Supporter Guide Programme timeline. They remain format-scoped, require the effective `awards` module, and are never read from draft rows by the public guide.
The organizer form-kit and section-navigation changes do not alter award rows, their ordering, their module gate, or their snapshot publication behavior.

The shared mobile RaceBook screen now also renders additive third-party bib-pickup conditions from organizer JSON. That presentation change does not alter award rows, replacement semantics, ordering, module gates, or RLS.

The shared structured-editor status now uses the compact `À jour` label because autosave is explained globally. Award persistence, validation, ordering, and schema are unchanged.

The header-attached workspace switch and the full-width Livret profile chart are presentation only and do not change award rows.

Chronological cutoff resolution and plan access gating do not read or change award rows.

The race-workspace header toolbar/footer layout (lot 10) is presentation-only and does not change award rows, visibility, ordering, or the conditional Podiums tab.

The shared RaceBook identity header and finish-cutoff placement are presentation-only and do not change award rows, visibility, ordering, or podium timing.

Le Livret affiche toujours Podiums comme sous-onglet conditionnel de Course. La barre basse ne contient plus de sortie et les cartes de podium utilisent l'identité principale organisateur plutôt que son accent ; ces changements de navigation et de présentation ne modifient ni les lignes, ni l'ordre, ni les règles de visibilité.

RaceBook personal passage-time interpolation is client-only and does not alter this table's awards contract.

> CTA scope: the RaceBook plan CTA resolves only the current runner's saved plan for the exact `race_id`; it does not read, reorder, or change award rows or Podiums visibility.

> Terminologie : les textes français destinés aux utilisateurs emploient **Livret coureur** et les textes anglais **Race Book**. Les identifiants techniques stables — routes, événements analytics, objets de base de données et valeurs historiques — conservent `racebook`.

## Purpose and invariants

Mobile preview veiling, CTA placement, and normalized start-time display are read-only presentation; they do not change award rows or access.

Catalog plan CTAs and the RaceBook/Mon plan workspace switch do not affect award selection, publication, or row access; awards remain read-only course context.

Awards require Complete or Signature plus an active `awards` format module. Disabling masks published rows and blocks organizer writes without deleting them.

Stores the podium programme for a format, not finisher results. A row records a preset (`scratch`, `u18`, `u20`, `u23`, `senior`, `master`) or custom category, its persisted display label, audience, inclusive rewarded-place range, required podium time, optional location and reward/note.

The owner-only plan reflection in the mobile Livret does not personalize, reorder, or otherwise change the public awards collection.

Rows are ordered, replaced atomically with stable submitted ids, cascade with their format and are copied during Pro edition duplication. Public and organizer-preview reads use RLS; mutations only pass through the Organizer API after `racebook_content.manage` authorization.

The shared web editor file also reports SAS count and earliest time to the surrounding schedule card. That callback is start-wave-only and does not change award persistence or completion.

The collection travels only in the immutable RaceBook publication on mobile: a missing publication makes the RaceBook unavailable instead of querying the draft table or rendering a mixed version. Published edition primary surfaces and borders style podium cards only; they never change award ordering or meaning, while semantic states remain independent.

The typed `RacebookStructuredCourseSections` component owns only podium-card presentation; the route continues to group awards by time and enforce the active module/tab contract.

The image-backed identity hero, edition logo, compact tiered sponsor rows, and Ravitos endpoint timing layout are presentation-only and do not change award ordering, visibility, or the conditional Podiums tab.

The two-line clamp applied to bib-pickup address text is isolated from podium rendering and does not change award data or visibility.

The format access override that hides saved runner information is likewise independent from award rows and their visibility.

The Organizer editor serializes revisioned autosaves: a response for an older revision cannot replace newer local award edits and instead queues the latest revision. Masking a format from the private demo suppresses its whole RaceBook entry without deleting awards.

Published rows travel in the immutable RaceBook snapshot. A successful atomic awards replacement increments the parent draft revision and requires explicit publication before runners see it.

The 2026-09-14 iOS accessibility pass changes only mobile input, gesture, and motion presentation; award rows, ordering, visibility, and read/write contracts remain unchanged.

The RaceBook contextual bottom navigation exposes five primary sections without a duplicated exit and mirrors the global bar's color-only active treatment. Podiums remains a conditional Course sub-tab, so the hero's emergency action, focus-time scroll reset, header/system return, and navigation presentation do not alter award visibility or persistence.

Award cards now use the published accent surface and contrast-safe accent text. This is presentation-only; personal equipment checks live separately in `racebook_gear_checks` and do not alter award rows.

Confirmed Material check/uncheck analytics and the bounded per-item checked/missing snapshots remain isolated from Podiums: they neither read nor mutate award rows and carry no award category or reward content.

Per-format GPX map/profile choices affect only the `Tracé` cards and remain independent from award rows, ordering, and module visibility.

Fullscreen course visuals and tappable ravito markers remain presentation-only and do not change podium grouping, ordering, or persistence.

Global Booking and Decathlon actions are loaded through their own server-mediated contract. Booking renders in the permanent Services tab, while Decathlon renders after the Matériel checklist with generic copy. Neither action reads, filters, or alters award rows or the conditional Podiums view.

Supporter points are an independent Course collection and module. Their presence does not enable, hide, reorder, or otherwise modify award rows or the Podiums sub-tab.

Switching from the Livret to an already saved personal plan can pass an owner-scoped plan identifier and reuse a short-lived editor warm state scoped to that exact plan id. The plan's duration, pace and resolved departure render in the owner-specific hero, while ravito passage, segment duration and late-cutoff warning remain Course presentation; none enters the public awards snapshot or changes Podiums availability.

Shared localized distance/elevation formatting and RaceBook hero/control polish do not read, derive, reorder, or mutate award rows.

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
The services-only conversion-banner presentation change shares the structured editor file but does not change award rows or autosave.

The Livret quick-return header (`apps/mobile/hooks/useQuickReturnHeader.ts`) is presentation-only: the compact hero and Livret/plan switch hide and reappear on scroll, and nothing about the data, publication, partner, offline or analytics contracts described here changes.

Course sub-tabs (2026-11-29): the runner RaceBook offers the awards sub-tab only when that content is published (`resolveRacebookCourseTabKeys`), and the sub-tab bar itself appears only when at least two Course sub-tabs have content (`shouldShowRacebookCourseTabBar`), so a format whose only Course content is its awards shows it without a bar. Rows, reads and publication rules are unchanged.

Mobile Matériel tab (2026-11-29, phone review of PR #950): the organizer's general instruction (notes) is shown before the affiliate or partner card, which is always the last block, and the « Envie d'aller plus loin ? » offer is hidden while the « Sac prêt ! » celebration is displayed; the display rules of the offer are unchanged.

## Detail sheet (2026-12-18)

<!-- NEEDS REVIEW: 2026-12-18 — only this section and the sentences about the ravito / transport expansion and the Services rows were updated for the detail sheet; the rest of this doc was not re-read, so last_verified is not bumped. -->

Secondary information and organizer free text open in a bottom sheet instead of an inline collapse: `apps/mobile/components/themed/DetailSheet.tsx` (`DetailSheet`, `DetailSheetRow`, `DetailSheetNote`, `useDetailSheetItem`). Primary information stays visible in the list; a row is pressable (discreet forward chevron) only when it has something more to show. Four lists use it, each with one sheet for the whole list: the Livret supporter Programme (animations with a description or a place; « Y aller » builds a Maps search from the place and the edition town), `RacebookServicesSection` (services with a description; directions / website / call as labelled buttons through the same `onOpenUrl`), `RacebookAidStationsSection` (ravitos with organizer details, replacing the single-open inline expansion) and `RacebookAccessSection` (parking and shuttle rows, replacing the accordions; pasted links stay in the list and in the sheet footer). Both Livrets share the three RaceBook sections. `SupporterGuideTimelineEntry` gains an optional `description` (animation entries only, `schemaVersion` still 1): `parseProgramme()` in `apps/web/lib/supporter-guide.ts` now publishes the organizer's programme description, shown in full on the web Livret supporter and in the mobile sheet. No migration, no organizer editor change, no new analytics event: `racebook aid station opened` and `racebook access detail opened` now fire on each sheet opening. The last ravito viewed remains the target passed to the plan hand-off (`targetAidStationId`), but returning to the Livret no longer reopens it.
