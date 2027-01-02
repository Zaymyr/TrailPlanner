---
title: racebook_gear_checks Table
# Supporter Guide structured access (2026-12-21): `SupporterGuidePayload.practical.access[]` gains optional `parkings` and `shuttleLines` (`SupporterGuideParking`, `SupporterGuideShuttleLine` in @trailplanner/shared, schemaVersion still 1, free text kept for older clients), built by `apps/web/lib/supporter-guide.ts` with the RaceBook rules (format list wins over the event list, hidden when the format switches the section off); the Livret supporter « Pratique » tab (web `SupporterGuideView.tsx`, mobile `courses/supporter-guide/[raceId].tsx` via `buildGuideAccessPresentation`) shows one block per parking and shuttle line like the RaceBook; no migration.
# Structured access display (2026-12-21): the RaceBook Accès sheet and the web Livret « Venir sur place » now render each structured parking (`access.parkings[]`) and shuttle line (`access.shuttleLines[]`) as its own block (address, capacity, free/paid, days, times incl. a lone start or end time, frequency, note, labelled Maps / booking buttons) instead of one flattened text line with raw Maps URLs; helpers `apps/mobile/lib/racebookAccessFormat.ts` and `apps/web/lib/livret-access-format.ts`; legacy free text unchanged; no schema, contract or analytics change.
scope: database

last_verified: 2026-12-21
# Structured runner-info phase (2026-11-15): additive start-area, briefing and key-rule objects coexist with historical strings for old mobile compatibility; equipment control checkpoints and short notes are optional runner guidance.
# Structured bib phase (2026-11-15): required and third-party document kinds are optional JSON lists rendered as runner-facing guidance; historical free text remains visible as conversion source and no persisted runner checklist is introduced.
# Structured access phase (2026-11-15): optional parking and shuttle collections use geocoded locations, bounded notes and edition-day schedules; event inheritance and historical text fallbacks remain intact, while public pages expose summaries only.
# Structured cutoff phase (2026-11-15): optional day offsets make overnight and multi-day aid-station/final cutoffs deterministic; missing offsets preserve the historical clock heuristic, and relay clock columns remain text normalized client-side.

ai_priority: high
related_files:
  - supabase/migrations/20260924140119_add_racebook_gear_checks.sql
  - supabase/tests/racebook_gear_checks.sql
  - apps/mobile/lib/racebookGearChecklist.ts
  - apps/mobile/hooks/useRacePack.ts
  - apps/mobile/components/racebook/RacebookGearSection.tsx
  - apps/mobile/app/(app)/race/[id]/racebook.tsx
  - apps/mobile/lib/racebookGearAnalytics.ts
  - apps/mobile/lib/racebookGearAnalytics.test.ts
  - apps/mobile/lib/racebookGearItemKey.ts
  - apps/mobile/lib/racebookGearItemKey.test.ts
  - scripts/backfill-racebook-gear-state-posthog.mjs
related_tables:
  - racebook_gear_checks
  - user_profiles
  - races
---

# `racebook_gear_checks`

<!-- NEEDS REVIEW: 2026-11-30 — listed here through related_files for presentation-only mobile fixes (PR #952: catalogue cards, RaceBook map preview, loader, plan lookup order; then the Livret coureur Ravitos conditions cards: weather sky band, tronçon terrain); this doc was not re-verified -->

The runner RaceBook no longer shows an « Où encourager » Course sub-tab: supporter points live only in the Livret supporter, and Course sub-tab keys now come from `apps/mobile/lib/racebookCourseTabs.ts` (tested so the tab cannot silently return through a merge). Its « Livret supporter · Partager à mes proches » entry is an interactive `TopoCard` with localized copy. Gear-check rows and their RLS are unchanged.

Removing the supporter subtab and adding the Supporter Guide share entry do not change runner gear-check storage, ownership or synchronization.

The shared RaceBook screen now also renders additive bib-pickup conditions. Material checklist keys, optimistic persistence, account/race ownership, and organizer-equipment immutability remain unchanged.

The header-attached workspace switch does not read or mutate checklist rows.

Chronological cutoff resolution does not read or mutate checklist rows.

The race-workspace header toolbar/footer layout (lot 10) does not read or mutate checklist rows.

The shared RaceBook identity header and finish-cutoff placement do not read or mutate checklist rows; equipment completion remains independent owner state.

La checklist conserve ses clés et mutations owner-scoped. Une ligne prête reste lisible sans texte barré et les cases utilisent la palette Pace Yourself. La carte Decathlon se place après la checklist et n'affiche plus de nombre, car le contrat ne distingue pas de façon fiable les objets achetables ; son ouverture ne crée ni ne modifie une coche.

RaceBook personal passage-time interpolation does not affect the independent gear-check persistence flow.

> CTA scope: the RaceBook plan CTA resolves a runner-owned plan independently of the gear checklist. It never reads or mutates `racebook_gear_checks`.

> Terminologie : les textes français destinés aux utilisateurs emploient **Livret coureur** et les textes anglais **Race Book**. Les identifiants techniques stables — routes, événements analytics, objets de base de données et valeurs historiques — conservent `racebook`.

## Purpose

`racebook_gear_checks` stores the runner's per-format RaceBook equipment checklist. A signed-in account sees the same checked items on every device using that account.

The Livret may read this durable completion when no linked plan is available to offer creation, but it never copies completion into `race_plans.planner_values` or treats a source-revision acknowledgement as an equipment update. A linked plan instead contributes its duration and pace to the course identity metrics; it does not restore a separate equipment summary card.

## Columns

| Column | Type | Constraints/default | Purpose |
| --- | --- | --- | --- |
| `user_id` | `uuid` | primary-key part, references `user_profiles(user_id)` on delete cascade | Checklist owner. |
| `race_id` | `uuid` | primary-key part, references `races(id)` on delete cascade | Exact course format whose equipment is being prepared. |
| `item_key` | `text` | primary-key part, 1–320 characters | Stable organizer item id, or deterministic group-and-label fallback. |
| `checked_at` | `timestamptz` | not null, UTC `now()` | First persisted check time. |

## RLS Policies

- `anon` has no table grant.
- `authenticated` may select, insert, and delete only rows whose `user_id` equals `auth.uid()`.
- Rows are append/remove state; authenticated clients receive no update grant or policy.
- `service_role` retains explicit full access for administration and cleanup.

## Business Invariants

- Preview scrolling and paywall CTAs do not mutate a gear checklist.

- Catalog plan CTAs, preview scrolling, and the RaceBook/Mon plan switch do not mutate a gear check. Gear rows remain a deliberate owner checklist interaction only.

- State is isolated by both user and exact `race_id`; two formats of one event never share completion.
- Organizer equipment changes do not rewrite runner rows. The UI counts only keys that still match currently published items, so removed items become harmless dormant rows.
- Items with a persisted organizer id use it. Legacy items without an id use a deterministic normalized-label key scoped by required/recommended/weather group.
- Toggling is optimistic in the app and rolls back visibly if the owner-scoped database write fails.
- After a confirmed insert/delete, mobile emits `racebook gear item toggled`. The event includes the bounded published item label/id, required/recommended/weather group, weather context, and checked state, but never `item_key`, notes, or total checklist state. Failed writes emit nothing.
- After a successful non-empty load, and after persisted changes settle, mobile emits `racebook gear item state synced` once per currently published item. This bounded snapshot distinguishes checked from missing items only for runners who started the checklist; a plain RaceBook open with no saved or successful interaction state emits no missing-item snapshot.
- Leaving a RaceBook replaces it with Courses instead of another previously opened format; persisted checks remain keyed by account and exact `race_id` across navigation.
- Compact sponsor rows and the Ravitos endpoint timing/spacing presentation do not read or mutate equipment-check rows.
- Fullscreen route/profile presentation and tappable ravito points do not read or mutate equipment-check rows.
- Global Booking and Decathlon destinations are read independently through the web API. Decathlon renders after the checklist with generic, non-numeric copy because the source does not classify purchasable items. Opening either partner action does not create, complete, or mutate a personal equipment-check row.

When a saved plan exists, the Livret shows planned duration, pace and departure in the identity hero; matched ravito passage/segment timing and late-cutoff disclosure stay separate from equipment state. Warm state is accepted only for the exact plan id, and none of these display/navigation values changes a checked row.

Trail signature (2026-11-09): the runner RaceBook screen adds presentation only: faint contour lines in the hero derived from the already-loaded course elevation profile (drawn only when the organizer publishes it through `gpxDisplay.showElevationProfile`) and a ridge-line divider inside the course essentials card. It reads and writes no row of this domain and changes no query, payload or analytics event.

Trail signature iteration (2026-11-11): runner presentation only. In-page RaceBook Course, Profile and plan view selectors become trail tabs, map/transport links and the catalog format RaceBook action become signpost buttons, catalog format distance/D+ read as cotes, tab-bar blazes move to the left of the selected icon, the hero contours are lightened and the elevation profile gains a decorative summit flag and iso-line echo. No query, row, payload, navigation target or analytics event changes.


## Mobile presentation

The RaceBook screen (`apps/mobile/app/(app)/race/[id]/racebook.tsx`) renders its last-minute update through `components/racebook/TapeAlertBanner` (orange/white tape strip, 44-point expand toggle) and passes the resolved start time to the plan invitation card; online data loading and writes are unchanged; when the API is unreachable it shows the device copy of the last published RaceBook (see `docs/03-business-rules/mobile-offline-access.md`).

Course weather (2026-11-23, lot 1; inline since 2026-11-25): the RaceBook screen (`apps/mobile/app/(app)/race/[id]/racebook.tsx`) shows a compact display-only MET Norway weather row inside each card of its Course › Ravitos list (start, aid stations, finish) — at the runner's planned passage with a linked plan, over the field's likely passage hours otherwise — and one status/attribution line under the list (`components/course-weather/CourseWeatherPassage.tsx`). It is fed by `GET /api/race-weather`, not by this data; it changes no stored row, no pacing or nutrition calculation and not the organizer weather plan.

Course terrain (2026-11-26, lot 2): the RaceBook Course › Tracé profile card (`apps/mobile/app/(app)/race/[id]/racebook.tsx`, `RacebookElevationProfile` `terrain` prop) draws a display-only OpenStreetMap terrain band under the curve, a class-share summary and « © OpenStreetMap contributors » (`components/course-terrain/`). It is fed by `GET /api/race-terrain`, not by this data; it changes no stored row and no pacing or nutrition calculation.

`RacebookGearSection` presents mandatory gear as a stamped checklist (session-stable stamp rotation, static dotted progress trail, 44-point rows); gear-check storage and partner slots are unchanged.

The RaceBook Course tab (Tracé, Ravitos, Où encourager) uses `TrailTabs` with `stretch` + `scrollable`: tabs share the full width, the active one on a raised painted wooden plank and the others on flat bare-wood planks. The Livret / plan bib switch is 56 points high (`RACE_WORKSPACE_SWITCH_HEIGHT`).

The RaceBook Course map and profile cards open fullscreen through watch `IconAction`s (labels `racebookMapExpand` / `racebookProfileExpand`) instead of ad-hoc square buttons; behaviour unchanged.

The RaceBook weather alert renders through the same `TapeAlertBanner` as the last-minute message (replacing the former inline alert card); data unchanged.

Sheets and modals use the shared `SheetHeader` (dotted trail handle, slender blaze, title, watch close button) and collapsible groups use `AccordionSection` (km borne with a count or icon, forest trail along the open content); UI only, data and queries unchanged.

The RaceBook Course map and profile cards are drawn without the contour corner (`contours={false}`), keeping the course visuals uncluttered.

The RaceBook hero no longer draws the course contour lines behind its header (the published elevation profile is still shown in the Course tab).

RaceBook onboarding guide cards now float above the RaceBook tab bar, and the post-tour « Envie d'aller plus loin ? » offer waits until the runner has opened two other tabs; « Créer mon plan » is a trail sign on the same creation path as the Course invite. Data and events are unchanged.

The RaceBook onboarding tour only switches tabs, scrolls and highlights zones; it changes no data or visibility. Onboarding refers to the Trail TST seed ids, so they must stay stable.

The Livret quick-return header (`apps/mobile/hooks/useQuickReturnHeader.ts`) is presentation-only: the compact hero and Livret/plan switch hide and reappear on scroll, and nothing about the data, publication, partner, offline or analytics contracts described here changes.

## Related Docs

This table remains the source of truth for current checked state. PostHog organizer rankings use the latest observed state per person, race, and published analytics item inside the selected reporting window; they exclude runners who never started the checklist and must not be presented as a live table snapshot. The marker-guarded `racebook_gear_state_2026_09_28` import seeded checked and missing states only for users represented by existing rows.

Opening supporter directions or an external access plan does not read or mutate personal equipment checks. Both datasets remain owner- and purpose-specific.


- [Schema Overview](../schema-overview.md)
- [Relationships](../relationships.md)
- [RLS Policies](../rls-policies.md)
- [Mobile App](../../01-architecture/mobile-app.md)

Checklist progress remains visually neutral until every required item is checked, then becomes successful. This state styling does not alter row ownership, checked persistence, or analytics snapshots.

Versioned RaceBook publication changes only the source equipment payload. Owner-scoped checked rows remain live user state and are never copied into, restored from, or exposed through a public publication.

Progressive plan disclosure (2026-11-09): the plan is optional in the RaceBook. Runners without an owned plan for the format see no `Livret officiel | Mon plan` switch, no `Temps prévu`/`Allure` hero metrics and an unattached hero; the only plan entry is the discreet `RacebookPlanInviteCard` at the end of the Course route/ravitos sub-tabs (hidden in guided RaceBook onboarding, for past races and when D+ is unknown). Once a plan exists, the switch (labelled `Mon plan`) and plan metrics appear and the plan keeps enriching the Livret. This is runner presentation only: it reads and writes no row of this domain.

RaceBook polish (2026-11-09): the runner hero keeps the format/event thumbnail but renders it blurred (`blurRadius` 24) under a 90% organizer-primary veil, so no artwork text is readable behind the identity, omits the default `Solo` participation label, appends a `J-N`/`Aujourd'hui` countdown to the date line (hidden after race day), and moves its expanded block up with the collapse so titles never overlap and metrics are never clipped. Runner wording was simplified (`Où encourager`, `Barrière horaire`, `Sac d'allègement`, `Nourriture`, `Relais {n}`, weather-alert and partial-route sentences). Access transport notes turn pasted URLs into labelled buttons (`Réserver ma navette` / `Ouvrir le lien`) and bib pickup addresses without an organizer maps link fall back to a Google Maps search (`lib/racebookTextLinks.ts`). Profile cumulative tiles show `—` until the runner touches the curve. This is runner presentation only: no row, contract or tracking of this domain changes.

Publication checks and partner slots (2026-11-09): pre-publication checks and the Matériel/hébergement partner slots read the built snapshot and their own table only. They do not read, write or change this domain's rows or contracts.

Ticking the last remaining Material item (2026-11-29) opens a one-off on-device celebration and hides the affiliate card, and each tick or untick plays a light haptic; the row model, the owner-scoped insert/delete and the item keys are unchanged. Event: `racebook gear completed` (see [Analytics](../../05-integrations/analytics.md)).

Mobile Matériel tab (2026-11-29, phone review of PR #950): the organizer's general instruction (notes) is shown before the affiliate or partner card, which is always the last block, and the « Envie d'aller plus loin ? » offer is hidden while the « Sac prêt ! » celebration is displayed; the display rules of the offer are unchanged.

## Detail sheet (2026-12-18)

<!-- NEEDS REVIEW: 2026-12-18 — only this section and the sentences about the ravito / transport expansion and the Services rows were updated for the detail sheet; the rest of this doc was not re-read, so last_verified is not bumped. -->

Secondary information and organizer free text open in a bottom sheet instead of an inline collapse: `apps/mobile/components/themed/DetailSheet.tsx` (`DetailSheet`, `DetailSheetRow`, `DetailSheetNote`, `useDetailSheetItem`). Primary information stays visible in the list; a row is pressable (discreet forward chevron) only when it has something more to show. Four lists use it, each with one sheet for the whole list: the Livret supporter Programme (animations with a description or a place; « Y aller » builds a Maps search from the place and the edition town), `RacebookServicesSection` (services with a description; directions / website / call as labelled buttons through the same `onOpenUrl`), `RacebookAidStationsSection` (ravitos with organizer details, replacing the single-open inline expansion) and `RacebookAccessSection` (parking and shuttle rows, replacing the accordions; pasted links stay in the list and in the sheet footer). Both Livrets share the three RaceBook sections. `SupporterGuideTimelineEntry` gains an optional `description` (animation entries only, `schemaVersion` still 1): `parseProgramme()` in `apps/web/lib/supporter-guide.ts` now publishes the organizer's programme description, shown in full on the web Livret supporter and in the mobile sheet. No migration, no organizer editor change, no new analytics event: `racebook aid station opened` and `racebook access detail opened` now fire on each sheet opening. The last ravito viewed remains the target passed to the plan hand-off (`targetAidStationId`), but returning to the Livret no longer reopens it.

## Nutrition products (2026-12-31)

<!-- NEEDS REVIEW: 2026-12-31 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

The « À emporter » list of the mobile Nutrition tab stores its ticks here under `nutrition:<productId>:<quantity>`. The quantity is in the key, so a product is to tick again when its quantity changes; old keys stay dormant. `loadRacebookGearChecks` leaves this prefix out, so the gear list and its analytics are unchanged, and the gear reminder only counts mandatory gear keys. No schema or RLS change.
