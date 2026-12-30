---
title: Pacing Algorithm
scope: business-rule
last_verified: 2026-12-27
# Structured station phase (2026-11-15): optional amenities, supporter access and maximum-stop metadata remain in organizer JSON; runner surfaces prefer them while preserving legacy notes, and planner pauses only warn when they exceed the organizer limit.
ai_priority: high
related_files:
  - apps/web/app/(planner)/race-planner/utils/segments.ts
  - apps/web/app/(planner)/race-planner/utils/pacing.ts
  - apps/web/app/(planner)/race-planner/utils/section-recompute.ts
  - apps/web/app/(planner)/race-planner/utils/segmentation.ts
  - apps/web/app/(planner)/race-planner/utils/quick-estimate.ts
  - apps/web/app/(planner)/race-planner/utils/quick-estimate-storage.ts
  - apps/web/lib/trail-time-calculator.ts
  - apps/web/lib/trail-time-calculator.test.ts
  - apps/web/lib/cutoff-calculator.ts
  - apps/web/lib/cutoff-calculator.test.ts
  - apps/web/lib/km-effort.ts
  - apps/web/lib/km-effort.test.ts
  - apps/web/app/(planner)/race-planner/utils/__tests__/quick-estimate.test.ts
  - apps/web/app/(planner)/race-planner/utils/__tests__/planner-utils.test.ts
  - apps/web/app/(planner)/race-planner/utils/__tests__/section-recompute.test.ts
  - packages/fuel-planner/computeFuelPlan.ts
  - packages/shared/src/index.ts
  - packages/shared/src/plan-timeline/profile-utils.ts
  - packages/shared/src/plan-timeline/section-summary.ts
  - packages/shared/src/plan-timeline/unknown-profile.ts
  - apps/web/app/(planner)/race-planner/utils/segments.test.ts
  - apps/mobile/lib/planSectionWithoutProfile.test.ts
  - apps/mobile/components/plan-form/profile-utils.ts
  - apps/mobile/components/plan-form/section-summary.ts
  - apps/web/lib/nutrition.ts
related_tables:
  - race_plans
---

# Pacing Algorithm

`packages/shared/src/index.ts` also re-exports `racebook-cutoffs` (official cutoff resolution for the Supporter Guide); pacing exports are unchanged.

`packages/shared/src/index.ts` also re-exports `course-weather` (MET Norway forecast contract and display helpers, see [met-norway-weather.md](../05-integrations/met-norway-weather.md)). It is display-only: weather never feeds pace, ETA or nutrition until a calibration on several real races has been done (founder decision, 2026-11-23). `courseWeatherAtPassages` reads plan ETAs and never writes them.

`packages/shared/src/index.ts` also re-exports `course-terrain` (OpenStreetMap terrain classes along the GPX, organizer overrides and display helpers, see [course-terrain.md](course-terrain.md)). It is display-only as well: terrain never changes pace, ETA or nutrition until it has been calibrated on several real races (founder decision, 2026-11-26); no pacing function imports it.

`packages/shared/src/index.ts` also re-exports `locales` (language registry and dictionary fallback) and `units` (metric/imperial display helpers, no caller yet). Both are display-only: pace, ETA and nutrition inputs and outputs stay metric and unchanged.

The additional `@trailplanner/shared` Supporter Guide export is a transport DTO only. It does not calculate, persist or modify pacing, ETA interpolation or nutrition inputs.

## Assistant timeline interpolation

Supporter points between saved checkpoints use linear kilometer interpolation over plan arrival minutes. After a confirmed passage, points at or beyond the latest preceding confirmation receive that checkpoint's signed actual-versus-planned delta. This presentation calculation does not rewrite pacing sections or the snapshot. Completion uses the greatest plan duration or published cutoff/day offset, followed by a six-hour margin.

The new `@trailplanner/shared` export does not change pace calculation. It only recalculates crew-facing absolute ETAs from immutable checkpoint `arrivalMinute` values after a confirmed passage; it never rewrites section pace or the stored plan.

## Quick estimate and UTMB Index (2026-11-16)

`utils/quick-estimate.ts` computes an account-free finishing time with the same `estimateEffortDurationSeconds` model and default fatigue (0.5) as the planner, start → each public ravito → finish, without pauses or per-section adjustments. The downsampled public route preview supplies the D+/D− shape and is scaled to the official distance, D+ and D− totals; without a profile, elevation is spread linearly. Stations outside `(0, distance)` are ignored.

Two rules keep the figure independent of what the catalogue happens to know (2026-12-27):

- **Unknown D−.** Most catalogue races store `elevation_loss_m = 0`, an import placeholder. `resolveElevationLossM` reads null or 0 as unknown: the descent equals the D+, except from 120 m of D+ per km (`UPHILL_ONLY_GAIN_PER_KM`: vertical kilometers, summit finishes), where it stays 0. The loop rule itself is `resolveUnknownElevationLossM`, shared with the plans (see below). With a profile, the descent drawn by the GPX is used at the D+ scale. Before, those races ignored the descent and their times were about 10 % too short.
- **Fatigue in steps.** Each leg is computed in steps of 5 km at most (`FATIGUE_STEP_KM`). Before, a course without published aid stations was one single leg, judged at its mid-time, so an ultra changed time with the number of stations known.

Calibration check (2026-12-27): with one constant flat pace of 6:21 /km, the model lands between −1 % and +9 % of the median finishing time of five 2026 ultras from 42 to 174 km (third-party aggregates, not checked against primary results: do not publish race-by-race claims from them). This supports the « Régulier » level (6:30 /km) as a median finisher and the ±10 % range of the public calculator.

The UTMB Index is converted to a comfortable flat pace as `3.2 × 1000 / index` min/km (index clamped to 150–1000, pace to 3–15 min/km): 800 → 4:00, 520 → 6:09, 400 → 8:00. The 3.2 reference is a calibration assumption (an index around 950 lands near elite times on long mountain ultras with this model), not a published UTMB formula. <!-- TODO: verify with maintainer — UTMB Index → flat pace calibration --> When both inputs are given, the flat pace drives the main estimate and the UTMB figure is shown as a comparison. Public course pages reuse the module for three reference levels (5:00, 6:30, 8:00 /km).

The public trail time calculator (`/calculateur-temps-trail`, `lib/trail-time-calculator.ts`) runs the same `estimateCourseTime` in the browser from a typed distance and D+, with a flat pace, a 10 km time or a UTMB Index, and shows a ±10 % range rounded outwards to 5 minutes (to the minute under two hours). `getKmEffort` (`lib/km-effort.ts`, also behind `/calculateur-km-effort`) is the common km-effort (distance + D+ / 100), display only: the engine also counts the descent. Its explanations are mirrored on `/methodologie#temps-trail`: change both with the formula. The inputs of the last estimate stay in `sessionStorage` (`quick-estimate-storage.ts`, `runner.quickEstimate`) so that the planner prefills them.

## Cutoff margins (2026-12-27)

<!-- NEEDS REVIEW: 2026-12-27 — this section was checked against the code; the rest of the document was not re-read in full -->

`lib/cutoff-calculator.ts` (behind `/calculateur-barrieres-horaires`) never changes the pace model: each cutoff becomes a checkpoint of `estimateCourseTime`, and the margin is the limit minus the estimated passage, in whole minutes, before any stop. The calculator and the course page agree, because added checkpoints move the total by less than a minute (17 seconds at most when measured).

- **Status.** `late` below zero, `tight` under 10 % of the time already run (`TRAIL_TIME_RANGE_RATIO`, the range of the time calculator), `ok` above.
- **Day of a cutoff.** Rules give a clock, rarely a day. Without a day, the first one after the start and after the previous cutoff is used. From 100 km-effort (`MULTI_DAY_KM_EFFORT`) a cutoff can fall more than 24 hours after the start, so days nobody could make are skipped: under 7 minutes per km-effort for the finish, 4 for an intermediate cutoff. « 05:00 → 12:00 » on 170 km and 11,000 m therefore means 55 hours. On 19 long races with a known limit the guess was right for 18; it fails on very generous limits (the Diagonale des Fous gives 66 hours and 42 would be guessed). The day chosen by the organizer, a date or a maximum time (« 66 h max ») therefore wins over the guess (see [Public Race Discovery](public-race-discovery.md#published-cutoffs-in-the-cutoff-calculator-2026-12-27)), and the runner can always change the day.
- **Slowest pace.** The slowest flat pace, by steps of 5 seconds, that passes every cutoff without a stop. It is null when no accepted pace does.
- **Usual cutoffs.** `USUAL_FINISH_CUTOFF` (8 to 10.5 minutes per km-effort, median 9.4) comes from 53 catalogue formats with a published start and finish cutoff, read on 2026-12-27. Fixed-time loops and formats that share the cutoff of a longer race are left out. The table and the example of the page are computed from it: change the constant and its reading date together, on the page and on `/methodologie#barrieres-horaires`.

## Plans of races without a GPX (2026-12-27)

Most catalogue races have no GPX (1,138 of the 1,213 upcoming formats with a distance and a D+). Their plan starts from the distance, the D+ and the published aid stations, with an empty elevation profile. The rule lives in `packages/shared/src/plan-timeline/unknown-profile.ts` and serves the web planner, the mobile plan and the public quick estimate, so the same race gives the same time everywhere:

- `buildElevationSpread(raceDistanceKm, elevationGainM)` gives one D+ and one D− per kilometre. D− is never the catalogue value: it equals the D+, or 0 from 120 m of D+ per km. When the catalogue knows a different D−, the plan can differ from the quick estimate (more than 5 % on 19 of the 1,138 formats, 16 % at most).
- `estimateEvenLegSeconds` computes each leg in steps of 5 km at most (`FATIGUE_STEP_KM`), like the quick estimate: the total does not depend on the number of aid stations known.
- On the web, `buildSegments` rounds D+ and D− on the cumulated value, so the sections add up to the race D+ exactly.
- **No profile is ever invented.** The profile stays empty, charts and the GPX export are hidden, estimated figures carry « ≈ » and the plan says « Profil inconnu ». The former mobile fallback, which drew a steady climb through each section and ignored the descent, is removed: mobile plans without a profile are about 10 % longer than before.
- As soon as a profile is present, nothing above applies: D+ and D− of each section come from the profile.

`segments.test.ts` checks that the web plan, the mobile engine and `estimateCourseTime` agree, with and without aid stations.

## Purpose

This document records how Pace Yourself estimates segment timing and converts pacing into nutrition planning inputs. The main implementation is in the race-planner utilities under `apps/web/app/(planner)/race-planner/utils`.

## Key Concepts

- Pace: minutes per kilometer.
- Speed: kilometers per hour.
- Segment: course interval between start, aid stations, and finish.
- ETA: estimated elapsed time at a checkpoint.
- Target intake: carbs, water, and sodium scaled by segment duration.

## Web Segment Computation

`apps/web/app/(planner)/race-planner/utils/segments.ts` builds a checkpoint list:

1. Start.
2. Aid stations before the race distance.
3. Finish.

For each segment it computes:

- distance delta;
- elevation influence from the elevation profile;
- estimated duration;
- ETA;
- target carbs;
- target water;
- target sodium;
- carried water shortfall when capacity is insufficient.

Moving duration uses an equivalent-distance model: each `100 m` of D+ adds one flat-equivalent kilometer and each `300 m` of D- adds one. A smooth fatigue slowdown starts only after a threshold derived from `fatigueLevel` and uses elapsed race time. Per-segment pace adjustments are added after that effort estimate.

Sub-section recomputation accepts either an elevation-aware `estimateSeconds` callback or a simpler flat `secondsPerKm` / `speedKph` fallback. The fallback deliberately multiplies physical distance only; callers that need D+, D- and fatigue must supply the estimator, as the planner and social-template builder do.

Water capacity is based on `waterBagLiters * 1000`. Available water is reduced by segment demand and refilled at stations unless water refill is disabled. Segment objects also carry station service metadata such as `solidRefill`, `assistanceAllowed`, and optional `sourceAidStationId`; these fields support nutrition inventory, recap, and official ravito product matching rather than ETA computation. When assistance is disabled, `segments.ts` keeps only supplies marked `source: "organizer"` because they represent official ravito products rather than crew handoffs.

## Shared mobile pacing model (plan-timeline, 2026-11-23)

The mobile plan editor's section pacing now lives in `packages/shared/src/plan-timeline/` so the web « Chronologie » tab runs the same timing as the mobile Chronologie:

- `profile-utils.ts` (moved from `apps/mobile/components/plan-form/profile-utils.ts`): elevation slices, section sub-segments, `estimateEffortDurationSeconds` (same equivalent-distance + fatigue formula as the web `utils/pacing.ts`) and `recomputeSectionFromSubSections`.
- `section-summary.ts` (moved from `apps/mobile/components/plan-form/section-summary.ts`): `getBaseSpeedKph` and `buildPlanSectionSummary` — per section, movement ETA from `sectionSegments["section-N"]` (the outgoing station's `pauseMinutes` added), targets scaled by duration, D+/D− from sub-segment stats. Without an elevation profile, a section receives a pro-rata D+ fallback profile.

The mobile files are one-line re-exports; behavior is unchanged (golden test `apps/mobile/lib/continuousNutrition.test.ts`). This model reads only `sectionSegments` adjustments, not the web per-station `segmentMinutesOverride` / `paceAdjustmentMinutesPerKm` fields used by `segments.ts`, so a web plan that relies on those station-level overrides can show Chronologie section times that differ from its web timeline ETAs.

## Fuel Planner Module

`packages/fuel-planner/computeFuelPlan.ts` is a smaller computation module. It:

- validates distance, pace, and speed as positive;
- sorts aid stations within the race distance;
- computes segment duration as distance times minutes per kilometer;
- scales carb/water/sodium targets by segment duration;
- aggregates totals.

Use it as a simple domain reference, but verify app behavior in `segments.ts` before changing planner UI.

## Shared Alert Schedule

`packages/shared/src/index.ts` builds race alerts from plan inputs. It:

- creates waypoints from start, sorted aid stations, and finish;
- computes cumulative minutes from pace;
- supports time, GPS, or auto trigger modes;
- avoids firing alerts that are confirmed or skipped;
- can re-fire snoozed alerts after their snooze time expires.

## Onboarding Estimate Logic

`apps/web/lib/nutrition.ts` contains simpler onboarding estimates:

- base carbs: 60 g/hour;
- extra carbs for elevation above 1000 m or performance goal;
- base water: 500 ml/hour;
- extra water for elevation above 800 m;
- sodium: 400 mg/hour;
- pace adjusted from a base value by elevation and goal.

This is onboarding guidance, not the full planner segment model.

## Business Invariants

- Segment nutrition targets are time-proportional.
- Aid stations are sorted by distance before segment computation.
- Finish is always a checkpoint.
- Water refill behavior affects carried water availability, not product schema.
- Shared alert logic should stay app-runtime agnostic.

## Gotchas

- Never read a stored D− of 0 as a course without descent: go through `estimateCourseTime`, which resolves it.
- Guard against zero or negative speed before dividing.
- Old plans may have aid station or segment data in older shapes inside `planner_values`.
- Segment timing and alert scheduling are related but not identical systems.
- Do not expect `secondsPerKm` alone to apply elevation equivalence during sub-section recomputation; that field is the explicit flat fallback.
- Do not move UI-dependent planner code into `packages/shared`.
- The web planner (`segments.ts`) and the shared plan-timeline section summary are two pacing paths over the same effort formula. Change the formula in both, or consolidate them deliberately; the shared one also drives mobile live mode and recaps (OTA on merge).

## Related Docs

- [Nutrition Algorithm](nutrition-algorithm.md)
- [Plan Storage](plan-storage.md)
- [race_plans](../02-database/tables/race-plans.md)
- [Packages](../01-architecture/packages.md)

## From a real time to a flat pace (2026-12-28)

<!-- NEEDS REVIEW: 2026-12-28 — this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

`solveFlatPace` runs the pace engine backwards: it searches the flat pace that gives the real moving time. The engine itself is unchanged and is not calibrated with the real times. See [Race Results](race-results.md).

## Pace from an index, shared (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

The formula 3200 / index moved from `quick-estimate.ts` to `packages/shared/src/race-result.ts` (`flatPaceFromRating`), so that the mobile season uses the same one. The web function keeps its name and its results. The formula was not calibrated: on the profiles with both values, the index gives a slower pace than the declared one.

## Shared catalogue map helpers (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

`packages/shared/src/index.ts` now also exports `catalog-map.ts`, used by the catalogue maps. No pacing formula or type changes.
