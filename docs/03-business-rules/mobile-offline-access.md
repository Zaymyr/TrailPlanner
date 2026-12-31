---
# Startup update screen (2026-12-28): the root layout shows the update steps, limits the check to 2.5 s and lets the runner skip a long download (see mobile-app.md); on a very slow network the runner reaches the device copies without waiting for the check, and can skip a long download.
title: Mobile offline access (RaceBook, Supporter Guide, plans)
# Supporter Guide structured access (2026-12-21): `SupporterGuidePayload.practical.access[]` gains optional `parkings` and `shuttleLines` (`SupporterGuideParking`, `SupporterGuideShuttleLine` in @trailplanner/shared, schemaVersion still 1, free text kept for older clients), built by `apps/web/lib/supporter-guide.ts` with the RaceBook rules (format list wins over the event list, hidden when the format switches the section off); the Livret supporter « Pratique » tab (web `SupporterGuideView.tsx`, mobile `courses/supporter-guide/[raceId].tsx` via `buildGuideAccessPresentation`) shows one block per parking and shuttle line like the RaceBook; no migration.
# Structured access display (2026-12-21): the RaceBook Accès sheet and the web Livret « Venir sur place » now render each structured parking (`access.parkings[]`) and shuttle line (`access.shuttleLines[]`) as its own block (address, capacity, free/paid, days, times incl. a lone start or end time, frequency, note, labelled Maps / booking buttons) instead of one flattened text line with raw Maps URLs; helpers `apps/mobile/lib/racebookAccessFormat.ts` and `apps/web/lib/livret-access-format.ts`; legacy free text unchanged; no schema, contract or analytics change.
scope: business-rule
last_verified: 2026-12-21
# First-launch language (2026-12-27): the language question needs no network and never shows when a session is stored on the device, so an offline launch still goes straight to Plans.
# Consent popup (2026-12-17): the root layout's e-mail consent sheet only opens after a successful `/api/account/email-consent` read; offline it stays closed and nothing is queued.
# Recent races (2026-12-08): Mes courses « Consultées récemment » shows 3 races (device keeps 10); still device-local, never required offline.
# Powder dosing (2026-12-08): the plan share/recap product select also reads products.serving_size_g; offline launch and cached reads are unchanged.
# Supporter onboarding (2026-11-18): the onboarding gate reads the new supporter tour status through a tolerant select (device-local fallback while the column is missing); the offline launch route to Plans and the Livret supporter device copy are unchanged.
# Livret supporter private preview (2026-11-18): the 404 that deletes the Supporter Guide copy is evaluated after the authenticated organizer retry.
ai_priority: high
related_files:
  - apps/mobile/hooks/useSeason.ts
  - apps/mobile/lib/seasonApi.ts
  - apps/mobile/lib/offlineCache.ts
  - apps/mobile/lib/offlineCacheFormat.ts
  - apps/mobile/lib/offlineCacheFormat.test.ts
  - apps/mobile/lib/offlineFollowedPlans.ts
  - apps/mobile/lib/racebook.ts
  - apps/mobile/lib/racebook.published.test.ts
  - apps/mobile/lib/plansScreenBootstrap.ts
  - apps/mobile/lib/onboardingGate.ts
  - apps/mobile/hooks/usePlansScreen.ts
  - apps/mobile/hooks/useFollowedPlans.ts
  - apps/mobile/app/_layout.tsx
  - apps/mobile/app/(app)/plans.tsx
  - apps/mobile/app/(app)/race/[id]/racebook.tsx
  - apps/mobile/app/(app)/courses/supporter-guide/[raceId].tsx
  - apps/mobile/app/(app)/plan/[id]/edit.tsx
  - apps/mobile/app/(app)/plan/followed/[id].tsx
  - apps/mobile/components/plan-workspace/PlanRecapContent.tsx
  - apps/mobile/components/plan-workspace/usePlanDeparture.ts
  - apps/mobile/components/plans/FollowedPlansList.tsx
  - apps/mobile/lib/courseWeather.ts
  - apps/mobile/components/course-weather/useCourseWeather.ts
  - apps/mobile/lib/courseTerrain.ts
  - apps/mobile/components/course-terrain/useCourseTerrain.ts
related_tables:
  - race_plans
  - plan_share_follows
---

# Mobile offline access

<!-- NEEDS REVIEW: 2026-11-30 — listed here through related_files for presentation-only mobile fixes (PR #952: catalogue cards, RaceBook map preview, loader, plan lookup order; then the Livret coureur Ravitos conditions cards: weather sky band, tronçon terrain; then the plan conditions cards: passage times and weather sky band in the plan Ravitos cards and recap, terrain in the Allures cards); this doc was not re-verified -->

## Purpose

Trail races start and run where the network is weak or absent. The mobile app keeps, on the device, a copy of the last successfully loaded **Livret coureur** (RaceBook), **Livret supporter** (Supporter Guide), the runner's **plans** and the **followed (supporter) plans**, and shows that copy when the server cannot be reached. Lot 1 covers the "last loaded version" copy; an explicit "download for race day" action and offline queuing of crew actions are not implemented.

## Key Concepts

- **Device copy**: a JSON file in the app document directory (`<document>/offline-cache/<kind>--<key>.json`), written by `apps/mobile/lib/offlineCache.ts`. The envelope (`{ v, savedAt, data }`) and every pure rule live in `apps/mobile/lib/offlineCacheFormat.ts`. AsyncStorage is not used because its per-entry size limit on Android is too small for course profiles.
- **Unreachable vs answered**: a copy is shown only when the server could not answer — transport failure (no network, timeout, abort, PostgREST `status: 0`) or HTTP 5xx (`isNetworkFailure`, `isPostgrestNetworkFailure`, `isServerUnavailableStatus`). An authoritative HTTP answer (404, 403, 410…) never falls back to a copy.
- **Saved at**: each copy records the time of the network load that produced it. Screens showing a copy display it (`t.common.offlineTitle` / `offlineCopy` via `TapeAlertBanner`, or `offlineToast` via `BriefToast` on the plan workspace).

## Copies kept

| Kind | Key | Written when | Read when |
|---|---|---|---|
| `racebook` | race id | the RaceBook screen loads a published, openable RaceBook from `/api/racebook-data` (and again when its sponsors arrive) | `fetchRaceRacebookDataOutcome` reports `reachable: false` |
| `supporter-guide` | race id | `/api/supporter-guide` answers 200 | the request throws or answers 5xx (initial load only) |
| `plans-list` | user id | `fetchPlansScreenBootstrap` succeeds | the `race_plans` list query fails with a transport error |
| `plan` | user id + plan id | the plan workspace loads the plan row, and after every successful save | the plan row query fails with a transport error |
| `plan-race-start` | plan id | the plan departure (`usePlanDeparture`, shared by the recap and the plan Ravitos cards) resolves the race date, official start time, start waves and linked race id | the `race_plans` query of that hook fails with a transport error |
| `followed-plans` | user id | `GET /api/plan-share-follows` succeeds | the call throws without HTTP status or with 5xx |
| `followed-plan` | user id + follow id | the followed plan loads, and after each successful crew-state update | same as above |
| `course-weather` | race id | `/api/race-weather` answers a forecast or a "too early" status (deleted on a 4xx or an `unavailable` answer other than `provider_error`) | the request fails, answers 5xx or `provider_error`, or the copy is still fresh (before the forecast `expiresAt`) |
| `course-terrain` | race id | `/api/race-terrain` answers `ready` (deleted on a 4xx or an `unavailable` / `no_route` answer; a `pending` or `failed` answer leaves the copy untouched) | the request fails or answers 5xx, or the copy is still fresh (saved less than 24 h ago) |

A plan copy stores the raw `race_plans` row, the best elevation profile and only the products the plan references (`collectPlanProductIdsFromValues`), so the summary keeps product names offline.

## Rules

1. **Only published content is copied.** The RaceBook copy is the screen snapshot of an API-published RaceBook (`publicationId`), never source tables, so the "no draft fallback" rule of `fetchRaceRacebookData` still holds. When the API answers that the RaceBook (404 → `reachable: true`, `data: null`) or the Supporter Guide (404, after the authenticated organizer retry) is no longer published, the copy is deleted. An organizer preview of a private Supporter Guide is still a published snapshot, so it may be copied on that organizer's device like any other guide load.
2. **Access ends the copy.** A followed plan answered with an HTTP status below 500 (unfollowed, revoked share, 410) deletes its copy.
3. **Copies belong to the account.** Plan and followed-plan copies are keyed by user id; every copy is deleted on `SIGNED_OUT` (`clearOfflineCache` in `apps/mobile/app/_layout.tsx`).
4. **A copy never refreshes its own timestamp.** Only a network load (or a successful save / crew-state update) rewrites a copy; showing a copy, or the in-memory warm snapshot of the RaceBook screen, does not.
5. **Offline launch keeps the account.** When the access token has expired and the refresh fails for lack of network, supabase-js reports no session although the refresh token is still stored. The root layout then uses the persisted session (`readStoredAuthSession`) instead of creating a guest session or sending the runner to login, and ignores a null `INITIAL_SESSION`. Plan rights come from the cached capabilities (`readCachedRunnerPlanCapabilities`) of that account.
6. **Offline launch opens the plans.** `getPostAuthRoute` routes to `/(app)/plans` when the profile query fails with a transport error. A pending account intent (device-local, identified session only) is read before that query and takes precedence, so it does not depend on the network. A startup OTA check that fails for lack of network continues to the installed version instead of the "Mise à jour indisponible" screen; the foreground check retries later.
7. **Edits made offline are not queued.** Plan saves and crew passage confirmations still need the network; they fail as before and are not replayed.
8. **Weather copies are explicit about their age.** The course-weather copy is not account data (keyed by race id, still purged on `SIGNED_OUT` with the rest of the directory). It is read first and reused without network until the forecast `expiresAt`; every display shows "Prévision du {fetchedAt}", plus a stale note when a refresh failed. A copy whose race window ended more than 24 h ago is no longer shown. The cached copy keeps every forecast hour: the per-row weather of the Livret coureur and Livret supporter (runner passage, field likely passage window, supporter arrival-to-cutoff window, all in `apps/mobile/lib/courseWeather.ts`) is recomputed at display time from that copy, so an offline copy never needs a refetch when the departure clock or the linked plan changes.
9. **Terrain copies are long-lived.** The course-terrain copy (`apps/mobile/lib/courseTerrain.ts`, `components/course-terrain/useCourseTerrain.ts`) is not account data either (keyed by race id, purged on `SIGNED_OUT`). Only a `ready` terrain is written; it is reused without network for 24 h, then refreshed. A `pending` answer is shown (« Analyse du terrain en cours ») but never overwrites the last good copy; a `failed` computation keeps showing the last good terrain; `no_route` or a 4xx deletes it. In memory, `pending` is re-asked after 15 min and `unavailable` after 6 h. The copy keeps the GPX-axis segments; scaling to the Livret profile or to the plan km is done at display time.

## Gotchas

- The Livret quick-return header (`apps/mobile/hooks/useQuickReturnHeader.ts`) is presentation-only: the compact hero and Livret/plan switch hide and reappear on scroll, and nothing about the data, publication, partner, offline or analytics contracts described here changes.
- The calmer hero chrome of 2026-11-30 (emergency call moved into the hero's top row, so the Livret supporter's initial hero estimate no longer adds a footer row for it) is presentation-only: the supporter-guide device copy, its emergency number and the offline banner are unchanged.
- The Mes courses tab selector now follows the collapsing root header on scroll; this is presentation-only and does not change the offline banner, device copies or offline launch described here.
- The calmer Mes courses plan cards of 2026-11-30 (« ⋯ » manage sheet holding recap / share / rename / delete, outline plan action beside the Livret sign, « À compléter » wristband, count-aware « Sans course » subtitle) are presentation-only: `plans.tsx` only passes new localized labels; the plans-list device copy, the offline banner and the offline launch are unchanged.
- `fetchRaceRacebookData` still returns `null` for both "not published" and "offline"; screens that need the difference use `fetchRaceRacebookDataOutcome`.
- RaceBook images (logos, sponsor visuals) are not copied: they rely on the platform image cache populated by `Image.prefetch` and may be missing offline. Map tiles need the network.
- The copy format version is `OFFLINE_CACHE_FORMAT_VERSION`; bump it when a stored shape changes incompatibly — older copies are then ignored, not migrated.
- `SIGNED_OUT` is the only purge trigger: an anonymous-to-account upgrade keeps the guest copies, but they stay keyed by the guest user id and are never read for the new account.
- The followed plan screen and the plan workspace keep their existing offline behaviour for writes (error alert / `saveStatus: 'error'`).
- The Mon plan polish of 2026-11-30 is presentation-only: the official-revision notice moved into the scroll content of the plan views (`topNotice`) and the editor's load failure (timeout or no copy) now renders the themed `ErrorState` (primary Retry, ghost back to plans). The plan device copy, its read-after-transport-failure rule and the offline toast are unchanged.

## Related Docs

- `docs/01-architecture/mobile-app.md`
- `docs/03-business-rules/plan-storage.md`
- `docs/02-database/tables/plan-share-follows.md`
- `docs/04-auth-and-security/auth-flows.md`
- `docs/03-business-rules/organizer-race-management.md`

The Livret polish of 2026-11-29 adds only device-local, non-critical state (`pace.racebookPlanOffer.v1` open counts and "Plus tard" dates, recent races): it is never required offline, losing it only shows the plan offer or the recent-races list differently, and nothing is synchronised.

Mobile Matériel tab (2026-11-29, phone review of PR #950): the organizer's general instruction (notes) is shown before the affiliate or partner card, which is always the last block, and the « Envie d'aller plus loin ? » offer is hidden while the « Sac prêt ! » celebration is displayed; the display rules of the offer are unchanged.

## Programme types in the supporter timeline (2026-12-17)

Event `organizer_details.programme[].type` gains `podium` (animation/concert/kids_race/briefing/village/podium/other), accepted by the organizer schema, the programme editor (« Podium »), the assisted import and the supporter-guide payload (`animationType`). In the Livret supporter timeline (web `SupporterGuideView.tsx`, mobile `courses/supporter-guide/[raceId].tsx`), a programme entry is labelled by its own type (Concert, Course enfants, Briefing, Village, Podium, « Programme » for other) instead of a generic « Animation », reminders reuse that label, concerts use a mic icon, and `podium` items use the trophy and sit under the Podiums filter (`guideTimelineKindOf` in `apps/mobile/lib/supporterGuide.ts`). Unknown types fall back to a generic icon and label for older clients. No migration: the type lives in JSON.

## Detail sheet (2026-12-18)

<!-- NEEDS REVIEW: 2026-12-18 — only this section and the sentences about the ravito / transport expansion and the Services rows were updated for the detail sheet; the rest of this doc was not re-read, so last_verified is not bumped. -->

Secondary information and organizer free text open in a bottom sheet instead of an inline collapse: `apps/mobile/components/themed/DetailSheet.tsx` (`DetailSheet`, `DetailSheetRow`, `DetailSheetNote`, `useDetailSheetItem`). Primary information stays visible in the list; a row is pressable (discreet forward chevron) only when it has something more to show. Four lists use it, each with one sheet for the whole list: the Livret supporter Programme (animations with a description or a place; « Y aller » builds a Maps search from the place and the edition town), `RacebookServicesSection` (services with a description; directions / website / call as labelled buttons through the same `onOpenUrl`), `RacebookAidStationsSection` (ravitos with organizer details, replacing the single-open inline expansion) and `RacebookAccessSection` (parking and shuttle rows, replacing the accordions; pasted links stay in the list and in the sheet footer). Both Livrets share the three RaceBook sections. `SupporterGuideTimelineEntry` gains an optional `description` (animation entries only, `schemaVersion` still 1): `parseProgramme()` in `apps/web/lib/supporter-guide.ts` now publishes the organizer's programme description, shown in full on the web Livret supporter and in the mobile sheet. No migration, no organizer editor change, no new analytics event: `racebook aid station opened` and `racebook access detail opened` now fire on each sheet opening. The last ravito viewed remains the target passed to the plan hand-off (`targetAidStationId`), but returning to the Livret no longer reopens it.



## Supporter Guide hero labels (2026-12-28)

<!-- NEEDS REVIEW: 2026-12-28 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

The Livret supporter hero uses singular labels when a figure is one (`racesMetricOne`, `distancesMetricOne`, `daysMetricOne`): « 1 Jour », not « 1 Jours ». The offline copy is unchanged.

## Notification taps that start the app (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

The target of a tapped notification is kept on the device for five minutes at most (`pace.notificationOpen.v1`), offline included. It holds a route of the app, no race content. Offline copies are unchanged.

## Season copy (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

`offlineCacheFormat.ts` gains the kind `season`: the last season loaded (favorite events, planned races, results, pace) is kept per account and read when the network fails, like the plans list. The changes (distance, status, goal, estimate, added race) need the network and show an error without it. Recently viewed races are now inside « Ajouter une course ». Rules: [Runner Season](runner-season.md).

## Ma saison screen name (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

« Mes courses » is now « Ma saison » in the app. What stays readable offline is unchanged; the result details of a past race need the network, so their row is hidden offline.

A season cached before the goal levels existed has no `is_secondary_goal`: it reads as a training race, or the main goal when `is_goal` is set.

## Season announcement offline (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

The one-time « Ma saison » popup reads its seen mark from the device. Offline, the check for existing plans and favorites fails and the generic wording (« Commencer ma saison ») is shown.

## « À emporter » offline (2026-12-31)

<!-- NEEDS REVIEW: 2026-12-31 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

The Nutrition card reads the same offline plans and season as Ma saison. A plan that already has products gives its totals offline; when the course cannot be read, the card is not shown and the products stay usable. Ticks need the network and roll back with a message.
