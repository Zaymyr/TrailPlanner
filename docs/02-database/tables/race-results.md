---
title: race_results Table
scope: database
last_verified: 2026-12-29
ai_priority: high
related_files:
  - supabase/migrations/20261228100000_add_race_results.sql
  - supabase/migrations/20261229110000_keep_race_results_after_race_deletion.sql
  - supabase/tests/race_results_checks.sql
  - apps/mobile/lib/raceResultApi.ts
  - apps/web/lib/guest-merge.ts
related_tables:
  - race_results
  - user_profiles
  - races
---

# `race_results`

## Purpose

The real result a runner types after a race. One row per runner and race format. The row outlives the format: deleting a race detaches the result and keeps a snapshot. See [Race Results and Next Race](../../03-business-rules/race-results.md).

## Columns

| Column | Type | Constraints/default | Purpose |
| --- | --- | --- | --- |
| `id` | `uuid` | primary key, `gen_random_uuid()` | Row identity once the race is gone. |
| `user_id` | `uuid` | unique with `race_id`, references `user_profiles(user_id)` on delete cascade | Runner. |
| `race_id` | `uuid` | nullable, unique with `user_id`, references `races(id)` on delete set null | Exact course format. Null only when that format was deleted after the answer. |
| `status` | `text` | `finished`, `dnf` or `dns` | Finished, did not finish, did not start. |
| `finish_minutes` | `integer` | 1–20160, only and always for `finished` | Total time, stops included. |
| `stop_minutes` | `integer` | 0 or more, below `finish_minutes`, only and always for `finished` | Time spent stopped. |
| `planned_minutes` | `integer` | nullable, 1–20160 | Time the plan announced when the runner answered. |
| `race_name`, `event_name`, `race_date`, `distance_km`, `elevation_gain_m` | `text`, `text`, `date`, `numeric`, `numeric` | nullable | Snapshot of the format, written by the trigger `snapshot_race_results_before_race_delete` when it is deleted. Null while `race_id` is set. |
| `created_at`, `updated_at` | `timestamptz` | UTC `now()` | First answer and last correction (written by the client). |

## RLS Policies

- `anon` has no table grant.
- `authenticated` (guest sessions included) may select, insert, update and delete only rows whose `user_id` equals `auth.uid()`. An insert or an update must name a `race_id`.
- `service_role` reads the table to skip the reminder of a race already answered, and moves the rows of a merged guest account.

## Gotchas

- Installed apps upsert with `on_conflict=user_id,race_id`: keep the unique constraint `race_results_user_race_key`.
- Read the race when `race_id` is set and the snapshot otherwise. Two detached rows of one runner have no unique key but `id`.
- Deleting the account deletes its results by cascade. A guest merge must therefore copy the rows before deleting the guest.
- A result is personal data. Do not expose it to organizers or in a public page without a new decision and new consent.

## Related Docs

- [Schema Overview](../schema-overview.md)
- [RLS Policies](../rls-policies.md)
- [Relationships](../relationships.md)

## Guest merge (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

`guest-merge.ts` no longer moves `nutrition_plans`, a table that never had a row. The merge of race results is unchanged.

## Season (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

`fetchRaceResults` also feeds the bibs of « Ma saison ». An off-catalog season race has no `race_id`, so it cannot receive a result until an admin links it to the catalog. `guest-merge.ts` gains the merge of [user_season_races](user-season-races.md); the merge of results is unchanged.
