---
# RaceBook request short links (2026-12-28): `apps/web/next.config.mjs` gains the temporary redirects `/livret` and `/livret/:slug`; see web-app.md. No package or architecture change.
title: Packages Architecture
# Supporter Guide structured access (2026-12-21): `SupporterGuidePayload.practical.access[]` gains optional `parkings` and `shuttleLines` (`SupporterGuideParking`, `SupporterGuideShuttleLine` in @trailplanner/shared, schemaVersion still 1, free text kept for older clients), built by `apps/web/lib/supporter-guide.ts` with the RaceBook rules (format list wins over the event list, hidden when the format switches the section off); the Livret supporter « Pratique » tab (web `SupporterGuideView.tsx`, mobile `courses/supporter-guide/[raceId].tsx` via `buildGuideAccessPresentation`) shows one block per parking and shuttle line like the RaceBook; no migration.
scope: architecture
last_verified: 2026-12-21
# Mobile session replay (2026-12-17): PostHog session replay on iOS/Android through the native `posthog-react-native-session-replay` 1.6.0 module (matches posthog-react-native 4.45); `lib/posthogSessionReplay.ts` enables it only when that module is linked, so the OTA bundle stays inert on older binaries; text inputs, images and WebViews masked, the profile birth date wrapped in `PostHogMaskView`. Needs a new native binary, no runtime bump.
# Crew follow UX (2026-11-17): passed checkpoints collapse, confirmed passages can be corrected or undone, the crew handover is a device-local checklist, aid-station directions match supporter points by place name within 2 km, and phones without the app get an app-first gate on the public page; no column, RLS or crew_state shape change.
ai_priority: medium
related_files:
  - packages/shared/src/supporter-guide.ts
  - packages/shared/src/racebook-cutoffs.ts
  - package.json
  - apps/web/next.config.mjs
  - packages/shared/src/index.ts
  - packages/shared/src/locales.ts
  - packages/shared/src/units.ts
  - packages/shared/src/plan-share-tracking.ts
  - packages/shared/src/plan-timeline/index.ts
  - packages/shared/src/course-weather/index.ts
  - packages/shared/src/course-terrain/index.ts
  - packages/shared/src/course-terrain/types.ts
  - packages/shared/src/course-terrain/presentation.ts
  - apps/web/package.json
  - apps/mobile/package.json
  - packages/design-system/package.json
  - packages/design-system/src/index.ts
  - packages/design-system/src/index.d.ts
  - packages/design-system/src/branding.ts
  - packages/tanstack-react-query/package.json
  - packages/fuel-planner/computeFuelPlan.ts
related_tables: []
---

# Packages Architecture

Supporter Guide course line endpoints (2026-11-15): `addCourseEndpoints` opens every `formats[].stops` line with a start stop (`endpoint: "start"`, km 0, `startTimes` — wave names only when there are several SAS — and start-area directions) and closes it with the finish (`endpoint: "finish"`: the organizer « Arrivée » checkpoint is enriched, otherwise a finish stop is added) carrying `expectedArrivals`, the resolved finish cutoff and finish directions. A single wave is never labelled (no « Départ commun ») in the programme either.

`SupporterGuideTimelineEntry` gains `arrival_estimate` / `animation` kinds with `audience`, `eventWide`, `endTime`, `animationType`; formats gain `estimatedWinners`.

`@trailplanner/shared` `SupporterGuideStop` types the server-grouped Supporter Guide places; timeline entries gain an optional `mapsUrl`.

`@trailplanner/shared` exports `racebook-cutoffs`: organizer cutoff parsing, the official in-order multi-day resolution and race-day clock conversion. An optional `dayOffset`, the day chosen by the organizer, wins over the written date and the course order. It mirrors `apps/mobile/lib/racebookPlanReflection.ts`; mobile keeps its local copy and receives already-resolved cutoffs in the Supporter Guide payload.

`@trailplanner/shared` exports the transport-only `SupporterGuidePayload` contract consumed by web and mobile. Practical access entries may carry structured `parkings` and `shuttleLines` (optional, additive). The web-only `qrcode` dependency renders organizer download SVGs and is not shipped to the mobile bundle.

## Shared followed-plan helpers

`@trailplanner/shared` exports followed-plan kilometer interpolation, confirmed-passage recalibration, preparation aggregation and multi-day completion calculation. Web lifecycle logic/tests and the Expo assistant view use this pure module; it has no storage, analytics or network side effects.

`@trailplanner/shared` now owns the pure shared-plan tracking calculations used by the public web timeline and native crew screen: clock parsing, midnight resolution, trackable-point selection, passage normalization and downstream ETA recalculation. UI, persistence and locale formatting remain app-specific.

`plan-share-tracking.ts` also exports `resolvePlanSharePassageCorrection` (crew-entered clock → elapsed minute near the planned passage), `isPlanShareCheckpointPassed` (collapse rule), `formatPlanShareClockInput` and `buildPlanShareCheckpointHandover` (products then bladder refill). The native adapter `apps/mobile/lib/followedPlanTimeline.ts` mirrors them because the native dependency pre-check forbids importing this package.
`@trailplanner/shared` owns the canonical runner profile field order, localized labels, units, required flags and readiness predicate used by web and mobile. It contains no UI or provider-specific access logic.

`@trailplanner/shared` owns the language registry (`locales.ts`): `LOCALE_DEFINITIONS`, the `Locale` type, `isLocale`, `matchLocale`, `LOCALE_OPTIONS`, and the dictionary fallback (`mergeDictionary`, `buildLocaleTranslations`: language, then English, then French; lists taken whole). `createLocaleRegistry` builds the same helpers for another set of languages and is what the tests use to add a throwaway language. `units.ts` exports the display-unit helpers (`UnitSystem`, `formatDistance`, `formatElevation`); stored values stay metric and nothing calls them yet. Mobile bundles `locales.ts` through the relative re-export `apps/mobile/lib/localeRegistry.ts`, so the file must stay free of React, DOM, Node and network imports. The Supabase Edge Functions cannot import this package and keep their own copy of the push copy.

## Purpose

This document describes the local packages and shared modules in the monorepo. Use it when deciding whether a change belongs in an app or a shared package.

## Key Concepts

- Workspace package: a package included by the root npm workspace list.
- Package manager pin: the root `packageManager` field fixes npm 10.9.2 so Turbo can resolve workspaces in local and CI commands.
- Shared logic: code intended to be used across app surfaces.
- Design system: tokens, fonts, and icons exported by `@pace-yourself/design-system`.
- Local shim: repository-owned package that satisfies an import path without external package behavior.

## Workspace Packages

### `@trailplanner/shared`

Location: `packages/shared`

Exports from `packages/shared/src/index.ts`. Current shared logic includes alert scheduling:

- `buildAlertSchedule`
- `getAlertsToFire`
- related alert types

This package contains runtime-neutral logic. The web app imports it by package name (Supporter Guide, followed plan, plan share tracking, runner profile, plan timeline). For alert scheduling, mobile intentionally imports its narrower local `apps/mobile/lib/shared.ts` implementation and tests that implementation directly; treat consolidation as a deliberate compatibility change, not as a mechanical import rewrite.

### Plan-timeline module (2026-11-23)

`packages/shared/src/plan-timeline/` (re-exported by `src/index.ts`) is the single implementation of the plan-editor section summary and intake chronology used by both apps: `types.ts` (plan-form contracts), `profile-utils.ts` (profile slices, sub-segments, effort/fatigue duration), `section-summary.ts`, `plan-values.ts` (planner-values normalization), `continuous-nutrition.ts` (continuous intake chronology), `presentation.ts` (`compactPlanTimeline`) and `powder-dosing.ts` (weight dosing of powders, 2026-12-08: imported by web through the package name and by mobile through `../../../packages/shared/src/plan-timeline/powder-dosing`). Rules: [Nutrition Algorithm](../03-business-rules/nutrition-algorithm.md#intake-chronology-engine-shared-web--mobile-2026-11-23), [Pacing Algorithm](../03-business-rules/pacing-algorithm.md).

- Web imports it from `@trailplanner/shared` (adapter `apps/web/lib/plan-chronology.ts`).
- Mobile does **not** import the package by name (the Mobile Pre-Check workflow `.github/workflows/main.yml` rejects `@trailplanner/shared` under `apps/mobile/app` and `apps/mobile/lib`). Its former modules — `lib/continuousNutrition.ts`, `lib/planTimelinePresentation.ts`, `components/plan-form/profile-utils.ts`, `section-summary.ts`, and parts of `contracts.ts` / `helpers.ts` — re-export the source files through relative paths (`../../../packages/shared/src/plan-timeline/...`). Metro bundles them because `apps/mobile/metro.config.js` watches the workspace root (as for `packages/design-system`); `tsc` and vitest follow the relative imports.
- Mobile-only pieces stay in the app: the fallback `buildSectionIntakeTimelineV2` and gauges (`components/plan-form/metrics.ts`), carryover and auto-fill, and all rendering.

### Course-weather module (2026-11-23)

`packages/shared/src/course-weather/` (re-exported by `src/index.ts`) holds the `GET /api/race-weather` contract (`types.ts`: `CourseWeatherResponse`, `COURSE_WEATHER_HORIZON_DAYS`) and pure display helpers (`presentation.ts`: nearest forecast hour, feels-like, alerts and thresholds, summaries, weather at planned passages). Runtime-neutral, no network. The MET Norway client and point selection stay server-side in `apps/web/lib/course-weather/`. Rules: [MET Norway Course Weather](../05-integrations/met-norway-weather.md).

`packages/shared/src/course-terrain/` (re-exported by `src/index.ts`) holds the course terrain contract (`types.ts`: `CourseTerrainResponse` of `GET /api/race-terrain`, `OrganizerCourseTerrain` and `CourseTerrainOverridesInput` of `/api/organizer/races/[id]/terrain`, classes, attribution, `COURSE_TERRAIN_CLASS_COLORS`) and pure helpers (`presentation.ts`: normalize, `applyCourseTerrainOverrides`, `summarizeCourseTerrain`, segment at km, rescale, km range shares). Runtime-neutral, display-only. Overpass, matching and the resumable job stay server-side in `apps/web/lib/course-terrain/`. Rules: [Course Terrain](../03-business-rules/course-terrain.md).

### `@pace-yourself/design-system`

Location: `packages/design-system`

Exports tokens, fonts, signature icons, and the runtime-neutral RaceBook branding resolver. The brand tokens define forest green as primary and alpine blue `#3F6F8F` as secondary; the resolver consumes those shared defaults and derives primary/accent surfaces, borders, contrasting solid-surface text, and accessible foreground/graphic variants for use on white. It also owns the enabled edition-logo release switch used consistently by web and mobile. The web app transpiles this package in `apps/web/next.config.mjs`.

Primary source files:

- `packages/design-system/src/tokens/colors.ts`
- `packages/design-system/src/tokens/typography.ts`
- `packages/design-system/src/tokens/spacing.ts`
- `packages/design-system/src/tokens/radius.ts`
- `packages/design-system/src/tokens/shadows.ts`
- `packages/design-system/src/icons/index.ts`
- `packages/design-system/src/branding.ts`

### `@tanstack/react-query`

Location: `packages/tanstack-react-query`

This local package uses the public `@tanstack/react-query` name. Treat it as an intentional local shim until verified otherwise. Do not upgrade or replace it without reading its implementation and callers.

### `packages/fuel-planner`

Location: `packages/fuel-planner`

This directory contains `computeFuelPlan.ts` but no package metadata was found during this audit. Treat it as source code, not a published workspace package, unless package metadata is added later.

## Dependency Direction

Preferred dependency direction:

```text
apps/web ─┐
          ├─> packages/shared
apps/mobile ┘

apps/web ─┐
          ├─> packages/design-system
apps/mobile ┘
```

Avoid importing app-specific code from packages. Packages should not depend on Next.js route handlers, Expo modules, local storage, or service-role configuration.

The diagram is the target direction for genuinely shared behavior, not proof that every package currently has both consumers. `@pace-yourself/design-system` is shared by web and mobile today; of `@trailplanner/shared`, mobile bundles only the `plan-timeline` module and `locales.ts`, by relative path.

## When to Move Code Into a Package

Move logic into `packages/shared` only when:

- both web and mobile need the same behavior;
- the logic can run without DOM, Next.js, Expo, or React Native APIs;
- the data contracts can be kept stable through tests.

Keep logic inside an app when:

- it depends on route handlers, cookies, local storage, navigation, or UI state;
- it is still changing rapidly in one product surface;
- the mobile and web flows intentionally differ.

## Gotchas

- When editing `apps/web/next.config.mjs`, preserve both shared-package transpilation and the browser/locale header rules. Vercel builds skip the type check (`typescript.ignoreBuildErrors` when `VERCEL=1`), so type errors in shared packages are caught by GitHub CI's `npm run typecheck`, not by the Vercel deployment. The initial CSP is deliberately report-only and is not an authorization to remove required service origins before observing production reports.

- `packages/shared/src/plan-timeline/` is bundled into the Expo app: keep it free of React, React Native, DOM, Node and network imports, never import the package root (`src/index.ts`) from it or from mobile, and remember any change ships to mobile as an OTA on merge. Mobile golden snapshots (`apps/mobile/lib/continuousNutrition.test.ts`) must change only deliberately.
- In a parallel-agent worktree whose `node_modules` is a junction to the primary checkout, `@trailplanner/shared` resolves to the primary checkout's `packages/shared`: new shared exports then fail web `tsc`/vitest locally until merged or aliased; CI and fresh installs are unaffected.
- Keep the RaceBook branding resolver runtime-neutral: both Next.js and Expo import it, so it must not depend on DOM, Node, React, or React Native APIs.
- Keep color contrast derivation in this shared resolver; app surfaces must not independently darken bright organizer colors.
- The package name `@trailplanner/shared` still uses the old TrailPlanner naming. Do not rename it casually; workspace package names affect imports.
- Alert scheduling currently has a broader package implementation and a time-only mobile implementation. Preserve their explicit tests and reconcile their product contract before removing either copy.
- `apps/web/next.config.mjs` also exports `temporaryPathRedirects` (bare `/en` to `/`, 307), separate from the permanent list.
- `apps/web/next.config.mjs` also exports `staticPathRedirects` (served through `redirects()` instead of middleware). Edit it together with `lib/legacy-redirects.ts` / `lib/blog/redirects.ts`.
- `apps/web/next.config.mjs` transpiles `@trailplanner/shared` and `@pace-yourself/design-system` and owns route-scoped response headers such as the English subtree's `Content-Language` and the frameable `/embed/*` widgets (browser security headers without `X-Frame-Options`, CSP `frame-ancestors *`). Preserve both responsibilities when editing the config; a new package that exports TS/TSX directly may need a matching transpile entry.
- The local `@tanstack/react-query` package can mask assumptions about the upstream package. Inspect it before changing data-fetching code.
- Keep the root `packageManager` field present when upgrading npm/Turbo; current Turbo versions refuse to resolve this workspace graph without it.
- Keep root `build`, `test`, and `verify` scripts delegated through Turbo so new workspace scripts automatically join the repository gate.

## Related Docs

- [Overview](overview.md)
- [Design Tokens](../07-design-system/tokens.md)
- [Design Icons](../07-design-system/icons.md)
- [Pacing Algorithm](../03-business-rules/pacing-algorithm.md)

`apps/video-render-worker` is a standalone Node package outside the npm workspaces (its own `package-lock.json`, Playwright only) built into the Cloud Run render image. The web CSP (`next.config.mjs`, report-only) allows `https://storage.googleapis.com` for signed render uploads and downloads.

The runner follow-up keeps plan selection, renaming and URL restoration inside the existing web workspace; it adds no shared-package contract or dependency.

Blog runtime bundling (2026-11-23): `next.config.mjs` gained `experimental.outputFileTracingIncludes` for `content/blog/**`; package boundaries are unchanged.

Catalogue slug redirects (2026-11-23): `next.config.mjs` exports `catalogSlugRedirects`; package boundaries are unchanged.

Catalogue slug redirects (2026-11-23, follow-up): `catalogSlugRedirects` gained two format entries; package boundaries are unchanged.

## Programme types in the supporter timeline (2026-12-17)

Event `organizer_details.programme[].type` gains `podium` (animation/concert/kids_race/briefing/village/podium/other), accepted by the organizer schema, the programme editor (« Podium »), the assisted import and the supporter-guide payload (`animationType`). In the Livret supporter timeline (web `SupporterGuideView.tsx`, mobile `courses/supporter-guide/[raceId].tsx`), a programme entry is labelled by its own type (Concert, Course enfants, Briefing, Village, Podium, « Programme » for other) instead of a generic « Animation », reminders reuse that label, concerts use a mic icon, and `podium` items use the trophy and sit under the Podiums filter (`guideTimelineKindOf` in `apps/mobile/lib/supporterGuide.ts`). Unknown types fall back to a generic icon and label for older clients. No migration: the type lives in JSON.

## Detail sheet (2026-12-18)

<!-- NEEDS REVIEW: 2026-12-18 — only this section and the sentences about the ravito / transport expansion and the Services rows were updated for the detail sheet; the rest of this doc was not re-read, so last_verified is not bumped. -->

Secondary information and organizer free text open in a bottom sheet instead of an inline collapse: `apps/mobile/components/themed/DetailSheet.tsx` (`DetailSheet`, `DetailSheetRow`, `DetailSheetNote`, `useDetailSheetItem`). Primary information stays visible in the list; a row is pressable (discreet forward chevron) only when it has something more to show. Four lists use it, each with one sheet for the whole list: the Livret supporter Programme (animations with a description or a place; « Y aller » builds a Maps search from the place and the edition town), `RacebookServicesSection` (services with a description; directions / website / call as labelled buttons through the same `onOpenUrl`), `RacebookAidStationsSection` (ravitos with organizer details, replacing the single-open inline expansion) and `RacebookAccessSection` (parking and shuttle rows, replacing the accordions; pasted links stay in the list and in the sheet footer). Both Livrets share the three RaceBook sections. `SupporterGuideTimelineEntry` gains an optional `description` (animation entries only, `schemaVersion` still 1): `parseProgramme()` in `apps/web/lib/supporter-guide.ts` now publishes the organizer's programme description, shown in full on the web Livret supporter and in the mobile sheet. No migration, no organizer editor change, no new analytics event: `racebook aid station opened` and `racebook access detail opened` now fire on each sheet opening. The last ravito viewed remains the target passed to the plan hand-off (`targetAidStationId`), but returning to the Livret no longer reopens it.

## Plan timeline without a profile (2026-12-27)

<!-- NEEDS REVIEW: 2026-12-27 — this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

`packages/shared/src/plan-timeline/unknown-profile.ts`, exported from the `plan-timeline` index, holds the rule for courses without an elevation profile: `buildElevationSpread`, `resolveUnknownElevationLossM`, `estimateEvenLegSeconds`, `FATIGUE_STEP_KM` and `UPHILL_ONLY_GAIN_PER_KM`. The web planner, the public quick estimate and the mobile plan import it, so do not copy these constants in an app. `buildPlanSectionSummary` returns empty `profilePoints` in that case. See [Pacing Algorithm](../03-business-rules/pacing-algorithm.md#plans-of-races-without-a-gpx-2026-12-27).

## Race result and distance helpers (2026-12-28)

<!-- NEEDS REVIEW: 2026-12-28 — this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

`@trailplanner/shared` gains `race-result.ts` (flat pace solver, time estimate, nearby race ranking) and `geo-distance.ts` (haversine, moved from the web). Mobile reads them by relative path through `apps/mobile/lib/raceResultShared.ts`. See [Race Results](../03-business-rules/race-results.md).

## Index to pace (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

`race-result.ts` also exports `flatPaceFromRating` and the bounds of an index and a flat pace, used by the web quick estimate and the mobile season.

## Shared catalogue map helpers (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

`packages/shared/src/catalog-map.ts` holds the search radii (`CATALOG_RADII_KM`, default 100 km), the map framing (`getBoundsAround`, `getInitialMapView`) and the grouping of markers (`clusterPlaces`), generic over the event type. The web files `catalog-map.ts` and `catalog-location.ts` re-export them; the mobile Courses tab imports them by relative path through `apps/mobile/lib/catalogMapShared.ts`, never by package name (see the Mobile Pre-Check rule above).
