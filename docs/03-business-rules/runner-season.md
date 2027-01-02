---
title: Runner Season
scope: business-rules
last_verified: 2026-12-29
ai_priority: high
related_files:
  - apps/mobile/lib/season.ts
  - apps/mobile/lib/season.test.ts
  - apps/mobile/lib/seasonApi.ts
  - apps/mobile/hooks/useSeason.ts
  - apps/mobile/lib/racePack.ts
  - apps/web/lib/season-request-link.ts
  - apps/web/app/api/admin/race-requests/link/route.ts
  - apps/web/app/admin/_components/AdminRaceRequestLinkDialog.tsx
  - apps/mobile/components/season/SeasonTimeline.tsx
  - apps/mobile/components/season/SeasonBib.tsx
  - apps/mobile/components/season/SeasonSheets.tsx
  - apps/mobile/components/season/SeasonRacePanel.tsx
  - apps/mobile/components/season/SeasonDistancePanel.tsx
  - apps/mobile/components/season/SeasonEstimatePanel.tsx
  - apps/mobile/components/season/SeasonAddPanels.tsx
  - apps/mobile/components/season/FavoriteDistanceSheet.tsx
related_tables:
  - user_season_races
  - user_favorite_race_events
  - race_plans
  - race_results
  - race_requests
  - user_profiles
---

# Runner Season

## Purpose

The mobile « Ma saison » screen (tab « Je cours ») shows the races of a runner as bibs along a dated trail, and always proposes the next step: choose a distance, estimate a time, prepare the race. It plans a season; it is not an activity log. Mobile only.

## What is in the season

`buildSeason` merges three sources, one bib per race: the favorite events, the rows of [`user_season_races`](../02-database/tables/user-season-races.md), and the plans linked to a catalog race.

- The heart stays on the event. A favorite event with one open format takes that format; with several, its bib asks for the distance. « Je ne sais pas encore » is a valid answer.
- The status and the goal concern a distance: `interested` (Favori), `to_register` (À inscrire), `registered` (Inscrit). Each race has a goal level, chosen in the opened bib under « Dans ma saison »: the main goal (« Objectif », one per runner: choosing another makes the previous one a training race), a secondary goal (« Secondaire », as many as wanted) or a training race (« Entraînement », the default). The trail shows the full flag on the main goal, a small hollow flag on a secondary one and a dot otherwise.
- The distance can change until a plan exists for it.
- Plans without a race stay below the timeline, in their own section.

Order: the latest race run, « Aujourd'hui », then the upcoming races from the nearest to the furthest. The next race is large. Older races are in « Courses passées ».

## The time on a bib

One time, never a range, in this order:

1. the real result ([Race Results](race-results.md));
2. the time of the plan. It does not move when the pace of the profile changes;
3. an estimate from the flat pace of the runner, rounded to 5 minutes and without stops;
4. otherwise the bib asks for what is missing. A relay, or a race without distance or elevation, shows no time.

The runner gives one answer: a flat pace, a UTMB or ITRA index, or a race already run. Every answer ends as `user_profiles.comfortable_flat_pace_min_per_km`, so the last one wins and nothing is averaged. An index is also kept in its own column (`utmb_index`, `itra_index`). `flatPaceFromRating` (3200 / index) is the web formula, now shared. A past race is solved by `solveFlatPace`.

## A race missing from the catalog

« Ajouter une course » creates a normal bib at once, visible to its runner only, and a `race_requests` row for the admin. The bib never says "requested". If the request cannot be sent, the race is still added.

When the race exists in the catalog, the admin presses « Relier » on the request (Messages > Demandes de course). The dialog proposes the visible events that look like it, best match first. `link_season_race_request` then turns the bib into a catalog one: the livret and the plan become available, and the status and the goal are kept. If the typed distance is not clearly one of the formats, the bib asks « Quelle distance ? ». The admin is then offered to close the request with a message to the runner. The link is never made without that press: two races often share a name.

## Gotchas

- A race outside the catalog cannot receive a real time nor a plan until an admin links it.
- Adding a race to the catalog does not link it by itself, and « Clôturer » does not either: only « Relier » does.
- A runner with only an index and no pace sees estimates, but the plan wizard still asks for the pace.
- Removing the heart deletes the `interested` rows of the event only. A race marked `to_register` or `registered`, or a goal (main or secondary), stays.
- iOS cannot open a modal over another one: `SeasonSheets` is one sheet with several views. Do not open a second one from it.
- The season has an offline copy ([Mobile Offline Access](mobile-offline-access.md)); every change needs the network.
- Rows are personal data: organizers may only ever receive anonymous totals, after the privacy page says so.

## Related Docs

- [user_season_races](../02-database/tables/user-season-races.md)
- [Analytics](../05-integrations/analytics.md#runner-season-2026-12-29)

## Opened past bib (2026-12-29)

A past bib with a plan and a finished or abandoned result has a first row « Voir mon résultat en détail »: see [Race Results](race-results.md). It is hidden offline.

## Demo race (2026-12-29)

Trail TST (`DEMO_EVENT_ID`) never enters the season, whether it has a heart, a season row or a plan. Its date moves to today every day, so it would always be the next race. `buildSeason` skips it. Its plans stay available below the season, in the folded « Course de démonstration » section, with the Livret and « Démarrer ».

## Status band (2026-12-29)

The status of a bib (Favori, À inscrire, Inscrit) is a coloured band down its right edge, full height, with the label reading downwards (`SeasonTape`). It replaced the corner tape after the first phone test.

Colours of the band (2026-12-29, after the phone test): grey for Favori (planned, nothing done yet; red read as a problem), yellow for À inscrire, forest for Inscrit.

## Presentation to returning runners (2026-12-29)

A runner whose account existed before the season sees one popup at the next opening: « Mes courses devient Ma saison », three short points, and one button that opens the tab (« Voir ma saison » when a plan or a favorite exists, « Commencer ma saison » otherwise). It never comes back, whatever the way it was closed. New accounts do not see it.

## Next race in the Nutrition tab (2026-12-31)

« À emporter » uses the first upcoming bib a plan can be made for (`pickRacePackItem`): it has a date, is in the catalog, and has a distance, a D+ and no relay, or lacks only the answer of the runner. When the pace or the distance is missing, its button opens this tab with `ask=estimate` or `ask=distance&askKey=<bib key>`, which opens the matching sheet once.
