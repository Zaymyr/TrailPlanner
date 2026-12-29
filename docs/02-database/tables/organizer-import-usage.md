---
title: organizer_import_usage Table
scope: database
last_verified: 2026-12-02
ai_priority: medium
related_files:
  - supabase/migrations/20261202170000_open_organizer_import_with_daily_quota.sql
  - supabase/tests/organizer_import_usage_checks.sql
  - apps/web/lib/organizer-import-quota.ts
  - apps/web/app/api/organizer/events/[id]/website-import/route.ts
related_tables:
  - organizer_import_usage
  - organizer_import_sessions
  - race_events
  - race_event_editions
---

# `organizer_import_usage`

## Purpose

One row per assisted-import analysis. It carries the daily allowance (3 analyses per account per rolling 24 hours) and doubles as the usage journal of the feature. Service-only.

## Key Concepts

- `status`: `started` while the analysis runs; `completed` once the sources were sent to the model, whether it found formats, found nothing usable, or the organizer cancelled during the reading (the only outcome that counts); `unassisted` when the formats came from the site alone (not counted); `failed` (not counted).
- Counting rule (`organizer_import_quota_status`): rows of the account, `is_exempt = false`, started in the last 24 hours, and either `completed` or `started` for less than 6 minutes (a function killed mid-run stops counting by itself; the route may run 5 minutes).
- Admins are recorded with `is_exempt = true` and never counted.
- `resetsAt` is the oldest counted `started_at` plus 24 hours.
- The session links its row through `organizer_import_sessions.source_manifest.usageId` (no foreign key).

## Columns

| Column | Type | Rules | Meaning |
| --- | --- | --- | --- |
| `id` | `uuid` | primary key, default `gen_random_uuid()` | Usage id. |
| `user_id` | `uuid` | non-null FK | Account that ran the analysis. |
| `event_id` | `uuid` | nullable FK | Event analysed. |
| `edition_id` | `uuid` | nullable FK | Edition analysed. |
| `status` | `text` | non-null, default `started`, check in (`started`, `completed`, `unassisted`, `failed`) | Outcome. |
| `is_exempt` | `boolean` | non-null, default `false` | Admin analysis, never counted. |
| `url_count`, `document_count` | `integer` | non-null, default 0, both `>= 0` | Sources submitted. |
| `input_tokens`, `output_tokens` | `integer` | nullable | Model usage. |
| `model` | `text` | nullable | Model used. |
| `formats_detected` | `integer` | nullable | Formats found. |
| `failure_reason` | `text` | nullable | Truncated to 300 characters by the lib. |
| `started_at` | `timestamptz` | non-null, default now (UTC) | Claim time. |
| `finished_at` | `timestamptz` | nullable | Analysis end. |
| `applied_at` | `timestamptz` | nullable | Set when `apply-fields` succeeds. |

## Foreign Keys

- `user_id -> auth.users(id) on delete cascade`
- `event_id -> race_events(id) on delete set null`
- `edition_id -> race_event_editions(id) on delete set null`

## Indexes

- `organizer_import_usage_user_started_idx` on `(user_id, started_at desc)`
- `organizer_import_usage_event_id_idx`
- `organizer_import_usage_edition_id_idx`

## RLS Policies

RLS is enabled with no policy. All table privileges are revoked from `public`, `anon` and `authenticated`; only `service_role` has select/insert/update/delete.

Functions, both `SECURITY INVOKER`, `search_path = ''`, execute granted to `service_role` only:

- `organizer_import_quota_status(uuid, integer)`: returns `{used, limit, resetsAt}` (default limit 3).
- `claim_organizer_import_usage(uuid, uuid, uuid, boolean, integer, integer, integer)`: takes a per-account advisory transaction lock, checks the allowance, inserts a `started` row and returns the status plus `allowed` and `usageId`. An exempt claim is always allowed.

## Business Invariants

- A claim is atomic per account: two parallel requests cannot both take the last slot.
- Only `completed` consumes the allowance; a failed or unassisted analysis gives its slot back.
- Rows are written by the web route with the service role (`organizer-import-quota.ts`); the browser never reads them. The dialog gets the allowance from the route (`quota` action).

## Common Queries

```sql
select public.organizer_import_quota_status(:user_id, 3);

select status, count(*), sum(input_tokens) as input_tokens, sum(output_tokens) as output_tokens
from public.organizer_import_usage
where started_at > timezone('utc', now()) - interval '7 days'
group by status;
```

## Gotchas

- Rows survive event or edition deletion (`set null`); they disappear only with the account.
- A `started` row older than 6 minutes is stale, not counted, and may never be closed.
- The 24 h window is rolling, not a calendar day.

## Related Docs

- [Organizer Assisted Import](../../05-integrations/organizer-assisted-import.md)
- [organizer_import_sessions](organizer-import-sessions.md)
- [RLS Policies](../rls-policies.md)

## Manual checks

`supabase/tests/organizer_import_usage_checks.sql` (rollback-only, run by hand after the migration) covers RLS and privileges, the three-then-refused sequence, the exempt claim, and which rows count: completed and running ones do, failed, unassisted, stale and older-than-24-hours ones do not.

## One GPX source per race (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

The code reads and writes only `gpx_storage_path` / `gpx_sha256` for the GPX and displays `location_text` for the place. The database keeps `gpx_path` / `gpx_hash` in step. See [Races: one source for the GPX and the place](races.md#one-source-for-the-gpx-and-the-place-2026-12-29). Nothing changes in this table.
