---
# Startup update screen (2026-12-28): the root layout shows the update steps, limits the check to 2.5 s and lets the runner skip a long download (see mobile-app.md); no session side effect is added.
title: Duplicate Events Pattern
scope: auth
last_verified: 2026-12-17
# First-launch language (2026-12-27): whether the app opened without a session is read once in the initial `getSession()`, so later auth events (sign-out included) never bring the language question back.
# Consent popup (2026-12-17): the mobile consent sheet reads the consent once per launch and account (ref guard), so session refreshes do not reopen it or send duplicate requests.
# Powder dosing (2026-12-08): the planner reads products at the plan's powder doses (planner_values.powderDoses); no change to this document's subject.
ai_priority: high
related_files:
  - apps/web/app/onboarding/account/page.tsx
  - apps/web/app/api/onboarding/save-plan/route.ts
  - apps/web/app/(planner)/race-planner/hooks/useRacePlan.ts
  - apps/mobile/app/_layout.tsx
  - apps/mobile/hooks/useSessionSideEffects.ts
related_tables:
  - race_plans
---

# Duplicate Events Pattern

The pending shared-plan deep link is consumed exactly once after authentication. Follow creation is idempotent through the unique `(share_link_id, follower_user_id)` key and service upsert, so repeated link opens reactivate rather than duplicate membership.

## Onboarding plan save

The runner launch announcement is not an Auth-event side effect. Its presentation writes one idempotent campaign/user/device `seen` marker; route changes, foreground refreshes and repeated bootstrap/Auth events must not clear it or present the campaign again. It neither invokes onboarding plan save nor creates another business persistence path.

Foreground launch-info refresh is scoped to the current cached user and must not replay an acknowledgement or billing mutation across repeated app/session events.

The onboarding save route verifies the bearer token and requires its user id to match the body before it performs its existing idempotent save. It may not use a client-provided user id with service-role access. With runner monetisation enabled, the same identified-account and profile-default requirement applies to every plan-creation route.

## Purpose

Supabase auth flows can emit multiple session-related events for one user action. This document records the guard pattern used to prevent duplicate onboarding plan saves.

## Key Concepts

- Duplicate auth event: repeated sign-in/profile events around email confirmation or session refresh.
- `useRef` guard: in-memory React guard for the current mounted component.
- Module guard: module-level flag that survives component remount in the same runtime.
- Storage flag: session/local storage guard that survives redirects or page reloads.

## Problem

Signup and email-confirmation flows can cause the app to observe more than one session transition for the same user. Without guards, onboarding could save the same plan more than once.

The user-requested pattern is:

- `useRef` guard;
- `sessionStorage` flag;
- optionally `localStorage` flag for redirect/reload survival.

## Current Web Application

`apps/web/app/onboarding/account/page.tsx` applies this pattern:

- module-level `_planSaved`;
- component-level `hasSavedPlan` ref;
- `sessionStorage.getItem('onboarding_plan_saved')`;
- `localStorage.getItem('onboarding_plan_saved')`.

After a successful save it sets:

- `trailplanner.pendingPlanId`;
- `sessionStorage.setItem('onboarding_plan_saved', '1')`;
- `localStorage.setItem('onboarding_plan_saved', '1')`.

`apps/web/app/(planner)/race-planner/hooks/useRacePlan.ts` later removes `trailplanner.pendingPlanId` and both onboarding save flags after loading the pending plan.

`useRacePlan.ts` also exposes `loadCatalogRaceLocally` (2026-11-23) for the visitor plan preview: it only fills the local form from the catalog GPX, the public catalog aid-station route and the catalog D+ (three read-only GETs, no auth event involved) and never saves, so it adds no write that needs this pattern; the plan is still created once by `POST /api/plans/from-catalog` after authentication. Its product load (`/api/products?archivedFavorites=true`) is a read as well.

## Server-Side Backstop

`apps/web/app/api/onboarding/save-plan/route.ts` adds idempotency:

- with a catalog race id, it checks existing `user_id + race_id`;
- without a race id, it checks plans created within the last 60 seconds.

This is the last line of defense if the browser guard fails.

## Mobile Auth Events

Mobile listens to `supabase.auth.onAuthStateChange` in `apps/mobile/app/_layout.tsx` and other auth screens. The audited code tracks `SIGNED_IN` and sign-out analytics; no direct `USER_UPDATED` handling was found in the same onboarding-save pattern. Offline, the layout keeps the persisted session, ignores a null `INITIAL_SESSION` and clears the on-device offline copies on `SIGNED_OUT` (see `docs/03-business-rules/mobile-offline-access.md`).

The same pattern applies to post-auth routing: for one sign-in, `getPostAuthRoute` can run several times (the route guard re-runs on session and segment changes, and `app/auth/callback.tsx` calls it too). It therefore only reads the pending account intent, returns the same destination each time and reports `auth intent resumed` once per intent; the destination screen consumes the intent on arrival.

The layout retains push registration and delegates trial, Resend contact sync, and pending account/guest conversion to `useSessionSideEffects`. These are not onboarding plan saves, but they follow the same idempotency principle because Supabase sessions can refresh or be observed more than once.
Repeated PostHog identification is also safe: it refreshes the same person's properties and marks owner/admin identities as internal without creating a second application record.
Presentation-only route configuration in the layout, such as hiding the bottom tab bar for required onboarding, is not part of this duplicate-event guard pattern.
Likewise, the layout's light-system appearance and dark status-bar presentation are device UI configuration only; they must not be coupled to session listeners or auth-event guards.
The four root tabs now switch to light status-bar icons over their forest collapsible header and restore dark icons on other routes; that route-derived styling still must not add or replay an auth event.
Likewise, routing returning sessions to the Courses catalog without a Plans preload does not alter the session-event guards.
The full-screen onboarding-to-plan loading transition is also presentation-only: changing its copy, animation, or determinate/indeterminate indicator must not add another auth listener, repeat plan creation, or alter the guarded transition state.
The native store-review check is likewise not an Auth-event mutation. The root shell limits its saved-plan existence read to one per foreground cycle, the review helper shares one in-flight request, and durable local cooldown/attempt counters prevent repeated AppState or route events from launching duplicate requests.

## Gotchas

- A `useRef` guard alone does not survive redirects.
- A storage flag alone can stale-lock a user if never cleared.
- Server idempotency is still needed because clients can retry or double-submit.
- Keep `trailplanner.pendingPlanId` cleanup near plan hydration.
- New session side effects in `_layout.tsx` should use the same guard mindset: skip anonymous users when required and make retries safe.
- Do not use route presentation changes, such as onboarding tab-bar visibility, as a substitute for idempotency guards.

## Related Docs

- [Plan Storage](../03-business-rules/plan-storage.md)
- [Session Management](session-management.md)
- [Auth Flows](auth-flows.md)
- [race_plans](../02-database/tables/race-plans.md)

The development-client OTA guard is evaluated before each startup or foreground update request and performs no persistence or session side effect. It therefore adds no retryable business mutation and does not replace existing idempotency guards.

Restoring a saved planner selection from `planId` is a read/navigation concern and does not add a retryable mutation or bypass existing plan ownership checks.

## Funnel analytics touch (2026-11-22)

`useRacePlan` only adds the `source_race` property to the existing `plan created` and `plan saved` analytics call; plan creation, idempotency guards and retry behaviour are unchanged. Web runner funnel analytics (2026-11-22): see [analytics.md](../05-integrations/analytics.md#web-runner-funnel-2026-11-22).

## New plan fill touch (2026-11-30)

`POST /api/plans/from-catalog` adds `created: true` only when it inserts a row; the runner's existing plan for the race is still returned as before, without the flag, so the catalog plan is created once (the `user_id + race_id` backstop and the unique index are unchanged). `useRacePlan.handleUseCatalogRace` resolves to the id of a newly created plan, `null` otherwise. The planner arms its one-shot new-plan automatic fill (`pendingNewPlanFill`) only from that id: local form state, not an auth event or a persistence path, cleared once it runs or is skipped, so repeated session events or a re-picked race cannot fill an existing plan.

Visitor planner catalog course (2026-12-21): the guest planner loads `GET /api/race-catalog/[id]/course` (distance, D+, elevation profile and waypoint aid stations parsed server-side, no coordinates) instead of the raw GPX; the raw `GET /api/race-catalog/[id]/gpx` answers 404 unless `organizer_details.gpxDisplay.allowDownload` is `true`. `POST /api/plans/from-catalog` is unchanged (it now imports `mapWaypointsToAidStations` from `lib/race-gpx-course.ts`).

Plans of races without a GPX (2026-12-27): `POST /api/plans/from-catalog` keeps the same `user_id + race_id` guard and unique index when the race has no GPX; there is simply no Storage object to clean up when the insert loses the race. See [Plan Storage](../03-business-rules/plan-storage.md#catalog-plans-without-a-gpx-2026-12-27).

## App reminders touch (2026-12-28)

<!-- NEEDS REVIEW: 2026-12-28 — this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

The foreground effect of `apps/mobile/app/_layout.tsx` no longer schedules the inactivity reminder; it only clears local reminders. The auth listeners and their deduplication are unchanged.

## Notification taps that start the app (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

`useNotificationOpen` handles a notification tap once: a key made of the notification id, its date and the action is kept in memory and on the device, because a tap can be delivered again after a reload. The auth listeners and their deduplication are unchanged.

## Season announcement (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

`season announcement shown` is captured once: the hook keeps a per-session set and writes the seen mark at presentation, so a re-render or a session refresh does not present or count it twice.
