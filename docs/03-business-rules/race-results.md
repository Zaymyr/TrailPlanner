---
title: Race Results and Next Race
scope: business-rules
last_verified: 2026-12-29
ai_priority: high
related_files:
  - packages/shared/src/race-result.ts
  - packages/shared/src/geo-distance.ts
  - apps/mobile/lib/raceResult.ts
  - apps/mobile/lib/raceResultApi.ts
  - apps/mobile/lib/raceResult.test.ts
  - apps/mobile/hooks/useRaceResult.ts
  - apps/mobile/components/plans/RaceResultSection.tsx
  - apps/mobile/components/plans/RaceResultForm.tsx
  - apps/mobile/components/plans/RaceResultSheet.tsx
related_tables:
  - race_results
  - race_plans
  - user_profiles
  - races
  - race_events
---

# Race Results and Next Race

## Purpose

After a race, the mobile app asks « Tu as mis combien ? », compares the answer with the plan, proposes a corrected flat pace, and shows what that pace gives on three nearby upcoming races. Mobile only.

## Who is asked

`pickRaceForResult` looks at the runner's own plans linked to a catalogue race (`race_id`). The question stays at the top of « Ma saison » from the day after the race to 90 days after it, one race at a time. The onboarding demo race is never asked about. The section is hidden offline and without a user, and when the results cannot be read (it never asks again for a race already answered).

The runner gives a time and the length of their stops, or answers « Je n'ai pas fini » or « Je n'ai pas couru ». Only a finished race gives a pace. An answer can be corrected. A format named only by its distance (« 60 km ») is shown under the name of its event.

## Corrected flat pace

1. Real moving time = finish time − stops.
2. `solvePlanFlatPace` looks for the flat pace, from 3:00 to 15:00 /km, with which the plan engine (`buildPlanSectionSummary`: profile, fatigue) returns that moving time. The runner's per-section adjustments are left out, because they belong to one course.
3. A gap under 5 s/km proposes no change. A time outside the pace range is refused (too fast) or gives no corrected pace (too slow).

`user_profiles.comfortable_flat_pace_min_per_km` changes only when the runner accepts. Existing plans are never recalculated.

## Three nearby races

`fetchNearbyRaces` reads the public catalogue around the position of the event just run. **The position of the phone is never read.** A race is a candidate when it takes place 14 to 270 days ahead, is live, is not relay-only, has a distance and a D+, and belongs to another event. `rankNearbyRaces` keeps 250 km at most and an effort (flat-equivalent distance) between 0.4 and 1.6 times the race just run, one format per event, then the three best by place and effort, shown in date order.

Each time is an estimate from distance and elevation only (`estimateRaceMovingMinutes`), shown as a ±10 % range without stops. « Préparer » opens plan creation with the race and the pace; that pace replaces the profile pace for this plan only.

## Gotchas

- The real times are not used to calibrate the pace engine, and no organizer or other runner can read them.
- Deleting a format, an edition or an event keeps the runner's result, with the name, date, distance and D+ of the race. The app does not show these detached results yet.
- `race_results.planned_minutes` freezes the planned time at the answer: the plan can change later.
- A race without a position, or without a similar race around it, shows no list.
- The day-after push and the « Trouve ta prochaine course ! » push are described in [Supabase Edge Functions](../05-integrations/supabase-edge-functions.md).
- Merging a guest account keeps the answers of the real account when both answered (`mergeGuestRaceResults`).

## Related Docs

- [race_results](../02-database/tables/race-results.md)
- [Pacing Algorithm](pacing-algorithm.md)
- [Analytics](../05-integrations/analytics.md#race-results-2026-12-28)
- [Mobile App](../01-architecture/mobile-app.md)

## Season (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

The real time is also shown on the bib of the race in « Ma saison », as soon as it is saved (`RaceResultSection` gains `onSaved` and `onClosed`); the question is asked by its own card above the timeline, and that card leaves once answered. The comparison with the plan, the corrected pace, the nearby races and « Corriger mon résultat » then open from the bib of the race, « Voir mon résultat en détail », for every past race with a plan and a finished or abandoned result. `flatPaceFromRating` joins the shared module; the solver and the estimate are unchanged. Rules: [Runner Season](runner-season.md).
