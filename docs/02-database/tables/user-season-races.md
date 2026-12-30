---
title: user_season_races Table
scope: database
last_verified: 2026-12-29
ai_priority: high
related_files:
  - supabase/migrations/20261229160000_add_user_season_races.sql
  - supabase/migrations/20261229180000_add_season_secondary_goal.sql
  - supabase/tests/user_season_races_checks.sql
  - apps/mobile/lib/seasonApi.ts
  - apps/web/lib/guest-merge.ts
  - apps/web/app/api/admin/race-requests/link/route.ts
related_tables:
  - user_season_races
  - user_profiles
  - races
  - race_requests
  - race_events
---

# `user_season_races`

## Purpose

The races a runner plans, with the chosen format, the registration status and the goal flag. One row per runner and race format, or per race missing from the catalog. See [Runner Season](../../03-business-rules/runner-season.md).

## Columns

| Column | Type | Constraints/default | Purpose |
| --- | --- | --- | --- |
| `id` | `uuid` | primary key, `gen_random_uuid()` | Row identity, the only one of an off-catalog race. |
| `user_id` | `uuid` | references `user_profiles(user_id)` on delete cascade | Runner. |
| `race_id` | `uuid` | nullable, unique with `user_id`, references `races(id)` on delete set null | Chosen format. Null for a race outside the catalog, or when the format was deleted. |
| `event_id` | `uuid` | nullable, references `race_events(id)` on delete set null | Catalog event of a requested race, set when an admin links it. |
| `status` | `text` | `interested` (default), `to_register` or `registered` | Favorite with a chosen distance, to register, registered. |
| `is_goal` | `boolean` | default `false` | Main goal of the season. Several are allowed by the table; the app keeps one. |
| `is_secondary_goal` | `boolean` | default `false`, never true with `is_goal` | Secondary goal; a runner may have several. Neither flag means a training race. The app writes both flags together when the runner chooses a level. |
| `event_name` | `text` | required, 1–200 characters | Copy of the name. |
| `race_name`, `race_date`, `location`, `distance_km`, `elevation_gain_m` | `text`, `date`, `text`, `numeric`, `numeric` | nullable, bounded | Copy of the race, or what the runner typed. |
| `race_request_id` | `bigint` | nullable, references `race_requests(id)` on delete set null | Request created with an off-catalog race. |
| `created_at`, `updated_at` | `timestamptz` | UTC `now()` | First choice and last change (written by the client). |

## Linking a requested race

`link_season_race_request(p_request_id, p_event_id)` (service role only) turns the race a runner typed into the catalog one. It keeps the status and the goal (the main one wins over a secondary one when two rows merge), and picks the format of the same edition (45 days around the typed date): the only one, or the closest within 10 % of the typed distance (2 km for short races). It returns:

- `linked`: `race_id` and `event_id` are set. If the runner already had that format, both rows become one, with the most advanced status;
- `linked_without_distance`: only `event_id` is set, the runner must choose the distance;
- `no_season_race`: the request does not come from a season.

An event that is not live is refused. Calling it again with another event corrects a wrong link.

## RLS Policies

- `anon` has no table grant.
- `authenticated` (guest sessions included) may select, insert, update and delete only rows whose `user_id` equals `auth.uid()`. A `race_request_id` must name a request of the same runner.
- `service_role` moves the rows of a merged guest account.

## Gotchas

- Read the race while `race_id` is set, and the copy otherwise. The copy is refreshed by `snapshot_season_races_before_race_delete` when the format is deleted, so a runner never loses a planned race.
- "Finished" is not a status: it is read from [race_results](race-results.md). "Requested" is not a status either: it only concerns the catalog.
- The heart stays on the event ([user_favorite_race_events](user-favorite-race-events.md)). A favorite event without a row is a race whose distance is not chosen yet.
- A result needs a `race_id`, so an off-catalog race cannot receive a real time yet.
- Rows are personal data. Never expose one to an organizer.

## Related Docs

- [Schema Overview](../schema-overview.md)
- [RLS Policies](../rls-policies.md)
- [Relationships](../relationships.md)
