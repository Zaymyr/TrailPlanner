---
title: race_results Table
scope: database
last_verified: 2026-12-28
ai_priority: high
related_files:
  - supabase/migrations/20261228100000_add_race_results.sql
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

The real result a runner types after a race. One row per runner and race format. See [Race Results and Next Race](../../03-business-rules/race-results.md).

## Columns

| Column | Type | Constraints/default | Purpose |
| --- | --- | --- | --- |
| `user_id` | `uuid` | primary-key part, references `user_profiles(user_id)` on delete cascade | Runner. |
| `race_id` | `uuid` | primary-key part, references `races(id)` on delete cascade | Exact course format. |
| `status` | `text` | `finished`, `dnf` or `dns` | Finished, did not finish, did not start. |
| `finish_minutes` | `integer` | 1–20160, only and always for `finished` | Total time, stops included. |
| `stop_minutes` | `integer` | 0 or more, below `finish_minutes`, only and always for `finished` | Time spent stopped. |
| `planned_minutes` | `integer` | nullable, 1–20160 | Time the plan announced when the runner answered. |
| `created_at`, `updated_at` | `timestamptz` | UTC `now()` | First answer and last correction (written by the client). |

## RLS Policies

- `anon` has no table grant.
- `authenticated` (guest sessions included) may select, insert, update and delete only rows whose `user_id` equals `auth.uid()`.
- `service_role` reads the table to skip the reminder of a race already answered, and moves the rows of a merged guest account.

## Gotchas

- Deleting the account deletes its results by cascade. A guest merge must therefore copy the rows before deleting the guest.
- A result is personal data. Do not expose it to organizers or in a public page without a new decision and new consent.

## Related Docs

- [Schema Overview](../schema-overview.md)
- [RLS Policies](../rls-policies.md)
- [Relationships](../relationships.md)

## Guest merge (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

`guest-merge.ts` no longer moves `nutrition_plans`, a table that never had a row. The merge of race results is unchanged.
