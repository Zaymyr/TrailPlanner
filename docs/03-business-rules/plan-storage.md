---
title: Plan Storage
scope: business-rule
last_verified: 2026-12-08
# Crew follow UX (2026-11-17): passed checkpoints collapse, confirmed passages can be corrected or undone, the crew handover is a device-local checklist, aid-station directions match supporter points by place name within 2 km, and phones without the app get an app-first gate on the public page; no column, RLS or crew_state shape change.
# Structured station phase (2026-11-15): optional amenities, supporter access and maximum-stop metadata remain in organizer JSON; runner surfaces prefer them while preserving legacy notes, and planner pauses only warn when they exceed the organizer limit.
# Structured cutoff phase (2026-11-15): optional day offsets make overnight and multi-day aid-station/final cutoffs deterministic; missing offsets preserve the historical clock heuristic, and relay clock columns remain text normalized client-side.
ai_priority: high
related_files:
  - apps/web/app/onboarding/account/page.tsx
  - apps/web/app/api/onboarding/save-plan/route.ts
  - apps/web/app/(planner)/race-planner/hooks/useRacePlan.ts
  - apps/web/app/(planner)/race-planner/utils/catalog-preview.ts
  - apps/web/app/(planner)/race-planner/utils/__tests__/catalog-preview.test.ts
  - apps/web/app/api/race-catalog/[id]/aid-stations/route.ts
  - apps/web/app/(planner)/race-planner/utils/plan-sanitizers.ts
  - apps/web/app/(planner)/race-planner/utils/__tests__/plan-sanitizers.test.ts
  - apps/web/app/api/plans/route.ts
  - apps/web/app/api/plans/from-catalog/route.ts
  - apps/web/app/api/plans/from-catalog/route.test.ts
  - apps/web/lib/organizer-aid-station-products.ts
  - apps/web/app/api/plan-shares/route.ts
  - apps/web/app/api/plan-shares/crew-state/route.ts
  - apps/web/app/share/plan/[token]/page.tsx
  - apps/web/app/share/plan/[token]/PlanShareCrewTimeline.tsx
  - apps/web/lib/plan-share.ts
  - apps/web/lib/race-planner-storage.ts
  - apps/web/lib/auth-storage.ts
  - apps/mobile/app/(app)/plan/[id]/edit.tsx
  - apps/mobile/lib/planPreviewBoundary.ts
  - apps/mobile/lib/planPreviewBoundary.test.ts
  - apps/mobile/app/(app)/plan/[id]/summary.tsx
  - apps/mobile/components/plan-workspace/PlanRecapContent.tsx
  - apps/mobile/lib/planWorkspace.ts
  - apps/mobile/lib/planWorkspace.test.ts
  - apps/mobile/lib/planEditSession.ts
  - apps/mobile/lib/planEditSession.test.ts
  - apps/mobile/lib/planShareLinks.ts
  - apps/mobile/lib/planShareLinks.test.ts
  - apps/mobile/app/(app)/plan/new.tsx
  - apps/mobile/lib/planSummary.ts
  - apps/mobile/lib/racebookPlanReflection.ts
  - apps/mobile/lib/racebookPlanReflection.test.ts
  - apps/mobile/lib/planSourceRevision.ts
  - apps/mobile/lib/planSourceRevision.test.ts
  - apps/mobile/components/racebook/RacebookPersonalPlanCard.tsx
  - apps/mobile/lib/raceLivePlan.ts
  - apps/mobile/lib/planSummary.test.ts
  - apps/mobile/lib/planDeparture.ts
  - apps/mobile/lib/planDeparture.test.ts
  - apps/mobile/lib/planPersistence.ts
  - apps/mobile/lib/planPersistence.test.ts
  - apps/mobile/lib/webApi.ts
  - apps/mobile/lib/onboardingDemoPlan.ts
  - apps/mobile/lib/plansScreenBootstrap.ts
related_tables:
  - race_plans
  - plan_share_links
  - race_aid_station_products
---

# Plan Storage

<!-- NEEDS REVIEW: 2026-11-30 — listed here through related_files for presentation-only web fixes (PR #952); this doc was not re-verified -->

<!-- NEEDS REVIEW: 2026-11-30 — listed here through related_files for presentation-only mobile fixes (PR #952: catalogue cards, RaceBook map preview, loader, plan lookup order; then the plan conditions cards: passage times and weather sky band in the plan Ravitos cards and recap, terrain in the Allures cards); this doc was not re-verified -->

Saved catalog plans are grouped by the top-level `race_id` returned by the plans API. The web mapper keeps a defensive legacy fallback to `planner_values.catalogRaceId`; it must not classify a valid catalog-linked plan as “Sans course”.

Powder doses (2026-12-08) are stored in `planner_values.powderDoses` (`{ [productId]: grams per unit }`), written by web save and mobile `buildPersistedPlannerValues` only when at least one dose differs from the label serving. Read paths sanitize it (`sanitizePowderDoses`: finite positive whole grams) and older plans without the key keep the label serving. See [Nutrition Algorithm](nutrition-algorithm.md#powder-dosing-by-weight-2026-12-08).

The plan unlock badge is derived from the access response at runtime; nothing is added to `planner_values` or the saved plan row.

The plan workspace header now reports its measured expanded height (lot 10); offsets are local UI state and nothing is added to `planner_values` or the saved row.

The mobile editor keeps the plan loading screen until the server has resolved the plan capabilities for the current plan id; it no longer renders the workspace from cached capabilities first. The access request times out after 6 seconds; only then (or on a network error) is the user-and-plan cache used as a fallback, and without a cache the editor shows the access error with Retry. Returning to an already checked plan refreshes access in the background without the loading screen. Access remains tri-state: a missing response is never interpreted as free access, and neither the free nor the Premium presentation is shown before resolution.

La réflexion du plan dans le Livret arrondit désormais chaque minute de passage avec `Math.round` avant de calculer le jour, l'heure affichée, l'occurrence de barrière et l'alerte de retard. Un arrondi qui franchit minuit produit donc le même `J+N` pour l'affichage et la comparaison. Les barres contextuelles Livret et plan ne portent plus d'action de sortie ; les retours d'en-tête et Android conservent les destinations Courses ou Plans sans modifier la persistance.

## Purpose

This document explains where planner state lives before signup, during onboarding account creation, and after a user has a verified session.

## Key Concepts

- Onboarding state: browser-local planner state before account persistence.
- Pending plan: saved server plan id that should be auto-loaded after sign-in.
- `planner_values`: JSONB planner state in `race_plans`.
- Hydration: mapping saved JSON back into form state.
- Idempotency guard: client and server duplicate-save protection.
- Aid station service flags: `waterRefill`, `solidRefill`, and `assistanceAllowed` are stored per station. Missing flags hydrate as enabled for backward compatibility on intermediate stations.
- Organizer station products: optional source suggestions stored in planner JSON as a fallback snapshot, refreshed from the source race on read for plans linked to a `race_id`, and separate from station supplies until explicitly selected or auto-filled with the web opt-in.
- RaceBook passage reflection: exact official-source matches and compatible interpolated stations expose the estimated `HH:mm` clock passage plus pause-excluded expected segment durations in the Livret; later race days add `J+N ·`, standalone organizer clocks normalize to 24-hour display, and rich/non-parseable cutoff wording is preserved and excluded from automatic late-passage comparison. Pauses and products remain available in the plan workspace and are not duplicated in the ravito chronology.

## Onboarding Stage

Before signup, planner state is local to the browser. The onboarding account page reads onboarding plan data and prepares a server save after account creation.

Local/session keys involved in the flow include:

- `onboarding_plan_saved`
- `trailplanner.pendingPlanId`
- session tokens under `trailplanner.accessToken`, `trailplanner.refreshToken`, and `trailplanner.sessionEmail`

## Signup Save

`apps/web/app/onboarding/account/page.tsx` saves the onboarding plan after signup.

Duplicate protection exists at multiple levels:

- module-level `_planSaved`;
- component `hasSavedPlan` ref;
- `sessionStorage.getItem('onboarding_plan_saved')`;
- `localStorage.getItem('onboarding_plan_saved')`.

On successful save, the flow stores `trailplanner.pendingPlanId`, marks `onboarding_plan_saved`, and clears onboarding local storage.

## Server Save

`apps/web/app/api/onboarding/save-plan/route.ts` uses the service role to save an onboarding plan for a known user id.

Idempotency behavior:

- if `catalogRaceId` exists, it checks for an existing plan by `user_id + race_id`;
- the partial unique database index is the final concurrency guard, and a conflicting insert reloads the winning plan;
- without a race id, it checks plans created in the last 60 seconds;
- it inserts `race_plans` with `user_id`, `name`, `planner_values`, `elevation_profile`, and optional `race_id`.

## Visitor plan preview draft (2026-11-23)

The web free plan preview (see [runner-monetization.md](./runner-monetization.md#web-free-plan-preview-2026-11-23)) is never written to `race_plans` before an account exists. The primary « Débloquer mon plan complet » (locked-plan card, and « Débloquer » in the sticky bar) and the secondary link « ou garder l’aperçu gratuitement » both store it in `localStorage` under `runner.guestPlanDraft` (`catalogRaceId`, sanitized planner values, elevation profile, plan name, and an `intent` of `unlock` or `save` that only drives the post-sign-up redirect to `/premium?planId=…`, never what is persisted). When the authenticated planner loads a plan whose `catalogRaceId` matches, it moves that payload to the plan draft key (`getRacePlannerDraftKey(planId)`, `updatedAt` newer than the plan row) and removes the guest key; the existing draft restore then applies it. For a free plan the save keeps that draft (the free row is sanitized server-side), so the first aid station survives until the course is unlocked; a paid save clears it as before. `loadCatalogRaceLocally` (useRacePlan) is the only loader of the preview and creates no row.

`loadCatalogRaceLocally(raceId, { elevationGainM })` builds the preview from three public sources: the catalog GPX (`GET /api/race-catalog/[id]/gpx`), the catalog aid stations (`GET /api/race-catalog/[id]/aid-stations`, public, reading `race_aid_stations`: `name`, `km`, `water_available`, `solid_available`, `assistance_allowed`, `order_index`; the two requests run in parallel. The anon read only sees the stations of a race whose Livret coureur is live with its ravitos module on; when it returns none, the route serves the public course-page summary of a web-public race (`getPublicRaceDetail`: `id`, `name`, `km`, `water_available`, `solid_available`, `order_index` by position), the same stations the quick estimate counts, so the preview no longer falls back to a departure → finish plan (fix 2026-12-08, La Dualinette)) and the D+ passed by the page from the race summary (the value the quick estimate used). Aid stations come from the catalog first, mapped by the pure `mapCatalogAidStations` (`utils/catalog-preview.ts`) like `POST /api/plans/from-catalog` does for an account: ordered by `order_index` then km, finish excluded (`km` strictly inside the course distance), `sourceAidStationId` kept, and `waterRefill` / `solidRefill` / `assistanceAllowed` enabled unless the source says `false`. They win over stations embedded in the GPX planner values; only when the catalog has none does the preview fall back to the GPX stations, then to a single finish entry. `elevationGain` is resolved by `resolvePreviewElevationGain`: catalog D+, else the positive gain of the GPX elevation profile, else the planner default (which the preview used to keep, losing the real D+). A failed or empty aid-station request is non-blocking. Organizer ravito products (`race_aid_station_products`) are not loaded for a visitor; the preview is filled by the automatic fill from the visitor's own product list (see [nutrition-algorithm.md](./nutrition-algorithm.md)).

## Post-Signup Storage

After signup, `race_plans` is the source of truth:

- `planner_values` stores form/planner JSON.
- `elevation_profile` stores elevation points separately.
- `race_id` links to source race when applicable.
- `plan_gpx_path` and `plan_course_stats` store catalog GPX import metadata.
- `organizerAidStationProducts` can store organizer-provided product suggestions by source ravito key as a fallback snapshot.

Aid station entries in `planner_values.aidStations` persist service flags:

- `waterRefill: false` means the station cannot refill water.
- A plan stores product ids, not product values. The web planner loads the catalogue plus the runner's archived favorites (`/api/products?archivedFavorites=true`), so a favorite deleted by its creator keeps its values in the plan.
- `solidRefill: false` means the official ravito does not provide solid carb/sodium products.
- `assistanceAllowed: false` means the runner's crew cannot hand over personal/favorite products there. Persisted runner supplies hydrate as empty at that station, but supplies with `source: "organizer"` may remain because they represent official ravito products.

Catalog imports copy source `race_aid_stations` service flags into `planner_values.aidStations` and preserve source station ids as `sourceAidStationId` when available. Organizer ravito suggestions imported from catalog source data live outside `planner_values.aidStations` in `planner_values.organizerAidStationProducts`. They should survive plan hydration as suggestions and act as a fallback if a live refresh cannot be loaded. They become `supplies` with `source: "organizer"` only when the runner explicitly selects them or enables the web ravito-products auto-fill option.

`apps/web/app/api/plans/route.ts` creates, updates, fetches, and deletes saved plans. On GET, plans with `race_id` receive the current `race_aid_station_products` mapped into `planner_values.organizerAidStationProducts` in the response only. This read-time overlay does not update the database row.

The saved-plan mobile workspace keeps Mon plan, Récap, and Paramètres on one in-memory draft. Entering Récap flushes pending changes and derives the summary from the current values and elevation profile; it does not create a parallel editable state. The legacy summary route redirects into that tab. The contextual Plans exit and native back both reuse the canonical save-and-leave path. Mon plan's tab-only Ravitos/Chronologie/Allures switcher retains one parent scroll and repositions that scroll to the corresponding focused ravito; the pinned controls and permanently expanded settings cards are presentation only and do not create another draft or persistence path. The workspace header reads linked `races.elevation_loss_m` as its official display value so it agrees with the Livret coureur; if that relation or value is missing, it falls back to descent derived from `elevation_profile`. This is a read-only presentation lookup and does not add another durable plan field.

In the legacy wording below, “recap reload” now means the workspace's initial/direct entry load. After the workspace has loaded, its live canonical draft remains authoritative across tab changes.

Mobile plan editing keeps a local draft and autosaves after edits. Every mobile persistence exit (debounced autosave, backgrounding, explicit save, back navigation, recap, and share) uses the same canonical planner payload: `Départ` and `Arrivée` are editor-only system stations and only intermediate ravitos are stored in `planner_values.aidStations`. Dirty-state snapshots include both that canonical JSON and `elevation_profile`, because a different profile changes section timing even when every form field is unchanged. Only genuinely unsaved drafts may warm-start the editor; a draft already matching its last durable snapshot is discarded so reopening the screen reloads `race_plans` instead of treating a stale local duration as authoritative. A mobile update succeeds only when Supabase returns the updated plan id, preventing a zero-row result from being shown as `Enregistré`. The compact header status reflects the durable write (`Enregistrement…`, `Enregistré`, or `Erreur`) without adding another save path. The Plans list groups linked plans under their parent `race_events` event, with a race-level fallback for legacy/private formats that have no event; default format names remove the repeated event name in either position, exact duplicates use a neutral localized plan label, and custom runner names are preserved. Each plan card exposes one labelled action—Edit before race day, Start on race day, Recap afterward—plus contextual Recap/Edit and Share icons. A red top-right trash action and the long-press management sheet both use the same confirmed plan-row deletion. The main content divides Total time, Ravitos, and the departure countdown into three cells. Its ravito count uses the same canonical intermediate-station filter, including for legacy rows that accidentally contain system stations. The list selects `elevation_profile` and derives Total time from the same saved-plan summary sections as recap/live, including terrain, the persisted `fatigueLevel`, stored segment adjustments, and pauses; reconstructing stored values must copy that fatigue level instead of falling back to the default `0.5`. It must not fall back to a separate flat `distance / speed` estimate. Renaming updates `race_plans.name` and `updated_at`, clears the stale local edit draft, and leaves `planner_values` untouched. Deleting `race_plans` does not delete a course purchase: `runner_plan_unlocks.plan_id` uses `ON DELETE SET NULL`, while its stable `plan_key` grants a recreated same-course/same-edition plan. Share builds the saved recap directly from the list, creates or refreshes the crew link, and invokes the native share sheet without navigating through the recap. If no dated departure can be resolved, sharing instead explains what is missing and offers to open the recap to set it. Recap generation still derives from `race_plans.planner_values` plus `elevation_profile`, and the recap reloads that saved source whenever the screen regains focus after editing. Its total duration is calculated explicitly as movement time plus every intermediate-ravito pause. Checkpoint passages represent arrival: a station's own pause affects every later passage and the finish, but not the arrival at that station. These values use the same unrounded section durations as the plan editor; the five-minute nutrition timeline rounding is not a second source for the displayed estimate.
The manually selected in-app recap departure time is stored locally per plan and restored when the recap screen is recreated. On the plan list, that runner override has priority over a single parseable `races.organizer_details.schedule.startTime`, which itself has priority over the first ordered `race_start_waves.start_time`; legacy values such as `9h`, `10h15`, and `11:10:00` normalize to `HH:mm`, but multi-time prose is rejected rather than silently choosing one value. The selected clock is combined with `races.race_date` for countdown and sharing. Regenerating the recap after a plan edit refreshes the plan-derived duration, checkpoints, and products without replacing that manual departure time. This local preference is separate from `race_plans.planner_values` and from the departure time copied into a public share link.
Numeric fields in mobile editors and recap-time controls attach to the shared iOS keyboard accessory. Their audited modals also move above the keyboard, provide a bounded scroll area on compact screens, retain intended taps, respect safe-area insets where needed, and expose modal controls to VoiceOver. The inline custom water-capacity input asks the canonical parent scroll to reveal it after the keyboard opens, while retaining automatic keyboard insets on platforms that support them. Dismissing the keyboard, scrolling, closing a modal, or using the native modal-close request does not save, discard, or otherwise change the durable planner state.

Successful Web persistence emits the consent-gated `plan created` or `plan saved` event only after the server response has been parsed. GPX download and assistance printing emit `plan exported`; these analytics events carry aggregate shape/source fields and never become a second persistence source of truth.

The mobile Plan onboarding now uses the ordinary Courses and Nutrition screens, then calls the standard `plan/new` catalog import. A successful `race_plans` insert marks the Plan tour completed and opens the existing editor tutorial; a failed insert leaves the tour in progress and does not create a false completion.



A guest never creates a mobile plan: `plan/new` opens the shared account sheet (separate account-creation and existing-account sign-in actions) before any insert, so no guest-owned or inaccessible `race_plans` row is created. It stores only a device-local `plan` intent (`pace.authIntent.v1`, race id and timestamp, 24 hours) that brings the new account back to `plan/new` for that race; `plan/new` clears it on arrival with an identified session, and leaving the sheet without an account clears it too.

When the in-app recap opens, mobile sends the regenerated recap snapshot to `apps/web/app/api/plan-shares/route.ts`; an explicit share reuses the same synchronization result. The web API verifies the Supabase bearer token, checks ownership of the parent `race_plans` row, stores the snapshot in `plan_share_links`, and returns a public `/share/plan/[token]` URL for the crew. New shares use a stable server-derived token. Later recap refreshes update the existing snapshot and return the same URL, so previously distributed links immediately resolve to the latest regenerated values instead of becoming stale or requiring redirects. The mobile synchronizer deduplicates an in-flight or already completed request for an unchanged recap and retries after failure. The public snapshot includes each checkpoint's assistance state so the crew can see where it may be present. Recap UIs should emphasize assistance checkpoints and visually mute no-assistance checkpoints; no-assistance checkpoints should not render a "to give" product block. This public snapshot remains separate from editable plan state and changes only when the authenticated recap is opened/refreshed or deliberately shared.

The public shared page can persist limited crew-side tracking data through `apps/web/app/api/plan-shares/crew-state/route.ts`. That route validates the secret URL token, hashes it server-side, and updates only `plan_share_links.departure_time` plus `plan_share_links.crew_state`. The crew marks assistance points as done; the page records the current clock time, recalculates the next crew point from that confirmed passage, and treats no-assistance checkpoints as planned-time passages by default. If the crew validates too early, the tracking card can clear confirmed passages and return calculations to the planned snapshot values while keeping the entered departure time.

A single confirmed passage can also be corrected afterwards: the crew types the real clock time, which is resolved to the day nearest the planned passage (overnight safe) and replaces that checkpoint's `actualMinute`, or it can undo only that passage. Passed checkpoints (confirmed, or before the last confirmation) are collapsed by default and reopen on tap. The handover list is a device-local checklist that never feeds `crew_state` or `race_plans`.

Linked plan creation first resolves the existing `(user_id, race_id)` row before applying the free-plan limit. This applies to identified and anonymous Supabase sessions. A concurrent uniqueness conflict reloads that row instead of surfacing a creation failure. The mobile Livret and linked-plan editor share a persistent `Livret officiel | Mon plan` switch below their collapsing headers; in the Livret it is rendered only once the owner row exists. Both directions use route replacement; entering the plan preserves the Livret tab/course-tab context, leaving the plan flushes the current draft first, and native back/exit still targets Courses or Plans rather than the opposite workspace. The editor may include its plan id as a return-route hint so the Livret can open that row immediately, but the Livret still reloads the `(user_id, race_id)` owner row on every focus and clears an invalid hint instead of entering the creation route.

The general rule that a saved local draft must not bypass a fresh database read still applies to entries from Plans and other unrelated routes. The workspace switch is a narrow, one-use exception: after the plan-to-Livret save succeeds, mobile stages the current draft and product bootstrap in memory for the immediate return to that same plan. When the Livret was instead opened directly, it first reloads the owner-scoped row and then stages the persisted values, best available elevation profile and product bootstrap. Consuming either handoff avoids a second loading screen; the handoff is never persisted and its token plus returned `planId` must both match the current dynamic editor route. A route change therefore discards the previous format's warm start before any draft state or autosave target is initialized.

Loading a locked free preview still reads the plan and server/cached access result, but skips the editable nutrition-product bootstrap and does not wait for global Premium resolution. The editor invalidates a stale request after 20 seconds, exposes Retry, and always provides a route back to Plans; a late response from the invalidated request cannot hydrate or autosave state.

The Livret keeps its public snapshot cache independent from owner data. In parallel, it may load the runner's linked plan to add expected duration and average pace, derived from the same total duration as the plan workspace, to the course identity metrics. The resolved personal/common/SAS departure appears once in the hero. The larger creation card remains only while no linked plan is known; an official-revision warning may still offer the explicit review action without recreating the removed summary card. Each matched official ravito shows a green `Passage prévu à : HH:mm` row aligned immediately above the official cutoff when a departure can be resolved; passages after the departure day add `J+N ·`. The day prefix derives from elapsed plan minutes and not from `Date`/device timezone. Consecutive plan arrival values also provide the blue connector's expected moving duration after subtracting the previous matched pause. For standalone cutoff clocks, late passage comparison chooses the recurring cutoff occurrence closest to the planned passage, while never selecting one before the first cutoff after departure; rich or incomplete organizer wording remains untouched and does not produce an inferred warning. Pressing the passage row is the targeted edit action and returns to the same Livret Course/Ravitos context; pause and product details remain only in the plan. Matching uses `sourceAidStationId` first; legacy plans may only fall back to a normalized name/kilometer match.

Each source race has an official revision timestamp. When it is newer than the linked plan's `source_revision_at_last_review`, the Livret and plan editor warn the owner to review their choices. The explicit acknowledgement saves the durable draft before the owner-scoped `acknowledge_race_plan_source_revision` RPC atomically copies the linked race's current revision. Opening the Livret, opening the editor, or a normal autosave cannot acknowledge it; no organizer update automatically changes a runner's pace, pause, quantities, selected products, or `racebook_gear_checks` progress.

Locked mobile plans retain one ordinary, scrollable workspace. The departure station and first following section are clear; later real course content is read-only, non-interactive and accessibility-hidden under the implemented light veil. There is no preview cutoff or automatic popup. Visible sample edit/add/split actions and the inline/sticky CTA all open the same paywall and never save, alter supplies, create a crew link, or record a successful save.

The locked Recap reads existing calculation results only. Total estimated time and average pace stay in the persistent workspace header and are not duplicated in the body; the body adds only a public-point passage preview (departure plus following names/distances, never paid times). Its two paywall CTAs do not write `race_plans`, create a public share link, or become paid access. Historical detailed recap remains separately access-controlled.

For a linked plan, source course facts remain immutable in the mobile editor: distance, elevation gain, station name, station kilometer and official service flags are read-only; station deletion is absent. Runner-owned pause, products and per-section pacing remain editable. The pure `planRaceEditing` guard preserves official station fields even if a UI event proposes different values. Detached “Sans course” plans keep full editing. This client-side rule complements the existing persistence/ownership boundary and does not refresh older saved plan JSON from later organizer edits.

## Hydration on Read

`apps/web/app/(planner)/race-planner/hooks/useRacePlan.ts` maps saved rows into planner state.

It:

- reads `planner_values` and `elevation_profile`;
- handles `race_id` and old `catalog_race_id` naming;
- sanitizes aid stations, start supplies, finish plan, segments, and elevation;
- resolves the opening aid stations with `resolveLoadedAidStations` (`plan-sanitizers.ts`, 2026-11-30): stored stations are deduplicated; a plan with none but a course distance opens with only its finish (`{ name: finish, distanceKm }`, like a GPX import) so no ravito is invented (plans created in the mobile app and catalog races without stations store `aidStations: []`); the planner defaults (10/20/30/40/45 km) remain only for a plan without a distance;
- preserves `sourceAidStationId` so official ravito products can match by station id before falling back to `name|km`;
- refreshes only `organizerAidStationProducts` in the active form when the saved-plan list is refreshed and the active plan appears in the response;
- auto-loads `trailplanner.pendingPlanId` after signup;
- removes pending/duplicate-save flags after loading.

## Business Invariants

- Onboarding state stays local until signup.
- After signup, `race_plans.planner_values` is the durable planner JSON.
- `planner_values.aidStations` contains intermediate ravitos only; mobile injects the system start and finish stations after hydration.
- `elevation_profile` is stored outside `planner_values`.
- Email confirmation or duplicated auth events must not create duplicate plans.
- A catalog plan import should not recreate a plan repeatedly while the same URL/action is still active.
- At most one non-detached plan exists for a user and source race; pre-index duplicates retain the most recently updated linked row and are detached without content deletion.
- Mobile persistence preserves `sourceAidStationId` through creation, hydration, editing, and canonical saves.
- Source organizer edits after import do not mutate existing saved plans.
- Source station service-flag, GPX, pacing, and distance edits affect only future catalog imports, not already-saved plan JSON.
- The RaceBook personal reflection must not join a legacy station by name/kilometer when that checkpoint already carries a different `sourceAidStationId`; source identity wins over fuzzy compatibility matching.
- Source station-product link edits are the exception: `/api/plans` overlays current official ravito product suggestions at read time for plans with `race_id`, with the stored planner JSON as fallback.
- Public crew recap links are snapshots. Opening the in-app recap after meaningful changes recalculates the plan and refreshes the reusable crew URL; an explicit share uses that same synchronized snapshot.
- Public crew tracking state is intentionally separate from the plan snapshot. It may persist confirmed assistance passages and corrected departure time, but it must not feed back into `race_plans.planner_values`.

## Gotchas

- Course weather (2026-11-23, lot 1): the plan recap (`components/plan-workspace/PlanRecapContent.tsx`) also shows the forecast at each planned passage of a plan linked to a catalog race (`components/course-weather/`, display-only, from the runner's departure). The stored plan, its share snapshot and every calculation are unchanged; the `plan-race-start` device copy now also keeps the linked `raceId`.
- Course terrain (2026-11-26, lot 2): the plan workspace (`apps/mobile/app/(app)/plan/[id]/edit.tsx` → `PlanForm` `catalogRaceId`) shows a display-only terrain band and class split in the Chronologie section cards of a plan linked to a catalog race, from `GET /api/race-terrain` (device copy `course-terrain`, keyed by race id); nothing is stored in `race_plans`, `planner_values` and `elevation_profile` are unchanged.
- The visitor preview must show the catalog aid stations, not only GPX waypoints (a GPX may carry none). Keep `mapCatalogAidStations` aligned with the `from-catalog` mapping, and keep the public aid-station GET additive: it also selects `solid_available` and `assistance_allowed` (nullable; missing means enabled).
- Refresh organizer aid-station product overlays only for Pro source editions; entitlement changes must not mutate durable `planner_values`.

- Do not save twice on Supabase email confirmation or duplicate session events.
- Do not assume every saved plan has current planner JSON shape.
- Legacy mobile rows may contain `Départ` or `Arrivée`; normalize them on the next write and exclude them from intermediate-ravito counts meanwhile.
- Treat missing `solidRefill`, `waterRefill`, and `assistanceAllowed` values as enabled on intermediate aid stations.
- Do not copy required-equipment checklist completion into `planner_values`: it remains owner-scoped state in `racebook_gear_checks`.
- Clearing auth/session state should clear race planner local storage.
- Do not fall back to the planner default aid stations when a saved plan has an empty `aidStations` and a distance: use `resolveLoadedAidStations` (finish only), or a 28 km course shows ravitos at 30/40/45 km.
- `useRacePlan.handleUseCatalogRace` returns `Promise<string | null>`: the id of a newly created plan (`POST /api/plans/from-catalog` answers `created: true` only when it inserts a row), `null` when the runner's existing plan for the race is reopened, for a guest local load, a 402 plan limit or any error. The planner uses it to arm the new-plan automatic fill (`pendingNewPlanFill`, see [nutrition-algorithm.md](./nutrition-algorithm.md)); that fill only dirties the local form, the row changes only when the runner saves, a free row still strips the supplies server-side (they stay in the local draft until unlock), and it is skipped when a local draft was restored for the plan id (adopted visitor preview) or the plan already has supplies.
- A GPX imported with no saved plan open now sets `elevationGain` from the imported profile (`resolvePreviewElevationGain`) instead of the planner default 2 200 m; a planner-exported GPX keeps its own value.
- Updating by plan name in `/api/plans` can patch an existing plan rather than creating a new one.
- Missing `organizerAidStationProducts` should be treated as no organizer suggestions. Older plans may not have this field, and plans without `sourceAidStationId` must keep matching official products by the legacy `name|km` key.
- Mobile recap/share should save or read the current draft before deriving the checklist. Persist only the deliberate `plan_share_links.snapshot` public share record, not another editable plan-summary source of truth.
- Do not compare mobile draft dirtiness from `planner_values` alone. A changed `elevation_profile` must trigger the same durable save, and a saved local cache must not bypass a fresh database load on the next editor opening. The offline device copy is consulted only after that load failed for lack of network, and must never be written from a copy shown offline.
- Never reuse a workspace warm start after the route plan id changes. The token and returned `planId` are a pair; accepting content scoped to another plan can display and then autosave one format over another.
- The in-app recap must reload the saved plan when it regains focus, then synchronize the recalculated public snapshot while keeping the stable share URL.
- Do not derive recap totals or checkpoint passage times from the five-minute-rounded nutrition reminder timeline; use the exact section durations shared with the plan editor.
- When rebuilding a stored mobile plan, preserve `planner_values.fatigueLevel`; defaulting it changes cards and recaps without changing the editor.
- Do not reset a manually selected in-app departure time when the recap regenerates. Its per-plan local value remains separate from editable plan JSON and public crew tracking state.
- Public crew recap URLs should use the canonical site domain. Configure `PLAN_SHARE_BASE_URL`, `NEXT_PUBLIC_SITE_URL`, or `APP_URL`; `.vercel.app` values are ignored and the helper falls back to `https://pace-yourself.com`.
- Legacy random-token share links remain readable, but the next re-share creates a new stable reusable URL because the old raw token cannot be reconstructed from `token_hash`.
- Crew start-time and passage confirmations persist on the share row as `departure_time` and `crew_state`. Resetting the public tracking state should clear only crew confirmations and should not alter `snapshot`. These mutations should stay narrow public-link mutations and never become a general plan editing API.
- Public crew analytics must never include the raw share token, plan name, or snapshot content. They record only aggregate checkpoint state after a successful public mutation.
- Keyboard avoidance, safe-area padding, VoiceOver semantics, reduced animation, and gesture arbitration in the mobile planner are presentation concerns. They must not introduce an additional autosave path or change `planner_values`, `elevation_profile`, `plan_aid_stations`, or public recap snapshots.
<!-- NEEDS REVIEW: 2026-11-30 — finding from the Mon plan audit, not fixed: confirm on the affected plan before changing the Livret. -->
- The Livret header's `Temps prévu` / `Allure` come from `buildPlanSummary(buildStoredRacePlanFromRow(row))`, i.e. the stored `elevation_profile` only, while the editor (and the warm start the Livret itself stages) uses `pickBestElevationProfile([stored, race profile])`. Without a usable stored profile, section timing spreads D+ and D− evenly over the distance (see [Pacing Algorithm](pacing-algorithm.md#plans-of-races-without-a-gpx-2026-12-27)), so the two headers can still disagree. When the picked profile differs from the stored one, the editor's dirty snapshot differs from its last-saved snapshot and the debounced autosave writes the picked `elevation_profile` and `updated_at` without a user edit (only when the plan is editable); `planner_values` are untouched. Because `fetchRaceElevationProfile` reads the race's current profile, an organizer GPX change can therefore reach a saved plan's timing on the next editor opening, without the runner's acknowledgement. The Livret (and the Mes courses cards, which also read the stored profile) should build their summary with the same picked profile.
- Official D− in the mobile workspace header is a current linked-race display value. Keep the profile-derived fallback for legacy/unlinked plans, and do not persist that display lookup into `planner_values` or use it as a second timing source.

## Lot 8 recap presentation

The recap keeps the local runner departure authoritative, displays its official delta, and can replace it from an ordered SAS or reset it to the organizer clock. Checkpoint passage labels display clock time before elapsed time. These actions update only the existing local departure key and never alter `planner_values` or `race_start_waves`.

Trail signature (2026-11-09): a standard plan creation opens the editor with a one-use `created=1` route parameter that shows the summit celebration once and is then cleared; the onboarding handoff (`showHelp=1`) never sets it. The recap pack list shows its existing carbohydrate and sodium totals as metric tiles. Neither adds a write, a column or a change to the persisted plan snapshot.

## Followed shared plans

An authenticated follower never receives the editable `race_plans` row: it reads the server-projected shared snapshot and the narrow published race context through the share API. `plan_share_follows` records membership and archive/restore state only; the device-local preparation checklist and last-viewed revision are not shared-plan persistence. Revocation, expiry, or follower removal must make the native detail unavailable rather than falling back to owner data.


## Offline device copy (mobile)

`race_plans` stays the source of truth. Mobile additionally keeps a read-only device copy, keyed by user id and plan id, of the last plan row it loaded or saved successfully (raw row, best elevation profile, and only the products the plan references), plus the plans list and the summary's official start (race date, start time, waves). These copies are read only when the `race_plans` query fails with a transport error (PostgREST `status: 0`); a fresh database read always runs first, so they never act as a warm start. The offline workspace shows a `BriefToast` with the save time; edits made offline still go through the ordinary autosave, which fails without network and is not queued. Copies are purged on sign-out. See [Mobile offline access](mobile-offline-access.md).

## Mobile presentation

<!-- NEEDS REVIEW: 2026-11-30 — Mes courses calmer cards lot: only the readiness labels and the plan-card actions paragraph were re-checked; the rest of this doc was not re-read. -->

The RaceBook plan invitation card shows the race start time on its dashed aid-station trail. Plan status in Mes courses (`apps/mobile/lib/planReadiness.ts`, presentation only, nothing stored):

- **Brouillon**: no planned time (race distance plus a stored pace or speed) or no intermediate aid station.
- **À compléter** (`inProgress`; « En construction » until 2026-11-30, « En cours » before that): planned time and aid stations exist, but at least one section of the plan has a carbohydrate, sodium or water gauge in red (below 88 % of the tolerated minimum) or empty while it has a target.
- **Prêt**: planned time, aid stations, and every carbohydrate, sodium and water gauge of every section at least orange.

Thresholds and section combination are those of the editor gauges (`components/plan-form/metrics.ts`, `PlanForm`); a gauge whose target is 0 is not applicable. The list loads the nutrition of the products its plans use in one `products` query; until it answers a complete plan shows « À compléter ».

Plan cards in Mes courses (calmer layout, 2026-11-30) carry the « Livret coureur » sign followed by the plan action as an `outline` `ActionButton` (or that action alone as a full-width sign without a Livret) and a flat « ⋯ »; recap or edit, share, rename and delete live in the manage sheet (delete as `ActionButton variant="destructive-outline"`, same confirmation).

The plan workspace bottom bar has a fourth « Nutrition » tab next to Mon plan, Récap and Paramètres. It is a shortcut, not a workspace view: it saves the current draft and pushes the existing Nutrition screen (product favourites) with `from=plan`, which hides the root tab bar; its back action returns to the plan.

Mon plan polish (2026-11-30, presentation only): the editor's official-revision alert is the Livret's `PlanRevisionNotice` rendered at the top of each plan view's scroll content; its acknowledgement path (save the draft, then `acknowledge_race_plan_source_revision`) is unchanged. A failed or timed-out editor load renders the themed `ErrorState` with the same Retry and back-to-Plans actions. No write, column or `planner_values` field is added.

## Related Docs

- [race_plans](../02-database/tables/race-plans.md)
- [Duplicate Events Pattern](../04-auth-and-security/duplicate-events-pattern.md)
- [GPX Import](gpx-import.md)
- [Organizer Race Management](organizer-race-management.md)
- [Premium Entitlement](premium-entitlement.md)
- [Mobile offline access](mobile-offline-access.md)

The RaceBook workspace switch is the only plan opening entry in the RaceBook header area and exists only for an owned plan; creation without a plan goes through the Course-tab invite card, which reuses the same existing-row check before routing to `/plan/new`. Removing the duplicate creation card, localizing its remaining revision warning, and sharing distance/clock presentation do not add writes or alter the persisted plan snapshot. Official station locks remain display-only constraints over organizer-owned fields.

The web planner now restores `?planId=` on mount and updates it with `router.replace` when a saved plan is opened. Plans with no course identifier remain grouped under “Sans course”; no database repair is performed by the client.

## Plan creation analytics (2026-11-22)

`plan created` and `plan saved` now carry `source_race` (the plan's catalog race id) through `trackPlanPersisted`. Storage, payload and save semantics are unchanged. Web runner funnel analytics (2026-11-22): see [analytics.md](../05-integrations/analytics.md#web-runner-funnel-2026-11-22).

Plan creation route (2026-11-29): `plan/new` accepts an optional `catalogEventId` param only to know which catalog event sheet to reopen when a guest leaves the account wall; it is not stored and does not change how plans are created or saved.

Visitor planner catalog course (2026-12-21): the guest planner loads `GET /api/race-catalog/[id]/course` (distance, D+, elevation profile and waypoint aid stations parsed server-side, no coordinates) instead of the raw GPX; the raw `GET /api/race-catalog/[id]/gpx` answers 404 unless `organizer_details.gpxDisplay.allowDownload` is `true`. `POST /api/plans/from-catalog` is unchanged (it now imports `mapWaypointsToAidStations` from `lib/race-gpx-course.ts`).

## Catalog plans without a GPX (2026-12-27)

<!-- NEEDS REVIEW: 2026-12-27 — this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

`POST /api/plans/from-catalog` creates the plan of a race without a stored GPX from `races.distance_km`, `races.elevation_gain_m` and `race_aid_stations`: `elevation_profile` is `[]`, `plan_gpx_path` is null, `plan_course_stats` holds `distanceKm` and `elevationGainM` (the column is not null), and nothing is written to Storage. It answers 409 when the distance or the D+ is null or 0. The visitor preview (`loadCatalogRaceLocally`) follows the same rule through `GET /api/race-catalog/[id]/course`. Timing: [Pacing Algorithm](pacing-algorithm.md#plans-of-races-without-a-gpx-2026-12-27). A plan created before the race receives its GPX is not updated on the web: the runner imports the file in the plan, which keeps the catalogue aid stations when the file only holds a finish.



## Passage clock rounding (2026-12-28)

<!-- NEEDS REVIEW: 2026-12-28 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

`formatCheckpointTime` (`apps/mobile/lib/planSummary.ts`) rounds a passage to the nearest minute before writing its clock, as the elapsed time and `formatPersonalPassageClock` of the Livret already do. The same passage therefore has the same clock in the plan and in the Livret coureur (it could differ by one minute). Stored plan values are unchanged.

## One copy of the plan's aid stations (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

Since 2026-12-29 `/api/plans/from-catalog` writes the aid stations of a new plan only in `race_plans.planner_values.aidStations`. The copy it also wrote to `plan_aid_stations` was never read back; the table is retired ([plan_aid_stations](../02-database/tables/plan-aid-stations.md)).

## First distribution of a mobile plan (2026-12-31)

<!-- NEEDS REVIEW: 2026-12-31 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

A locked mobile plan without products shows a first distribution of the favorites. It lives in memory only: no save, no draft, and `sanitize_runner_free_plan` would drop it anyway. The locked editor therefore loads the product bootstrap, which it skipped before. When the plan is unlocked in the same visit, or opened with `distribute=1` and edit rights, the distribution enters the draft and follows the normal autosave, once. Products already stored are never replaced.
