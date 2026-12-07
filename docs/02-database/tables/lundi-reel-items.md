---
title: lundi_reel_items Table
scope: database
last_verified: 2026-12-06
ai_priority: low
related_files:
  - supabase/migrations/20261206210000_add_lundi_reel_automation.sql
  - supabase/migrations/20261206210100_schedule_lundi_reel_automation_cron.sql
  - supabase/tests/lundi_reel_checks.sql
  - apps/web/lib/lundi-reel/lundi-automation.ts
  - apps/web/lib/lundi-reel/lundi-planner.ts
  - apps/web/app/api/admin/lundi-reel/automation/items/[id]/route.ts
related_tables:
  - lundi_reel_items
  - reel_automation_settings
  - video_render_jobs
  - social_posts
  - races
---

# `lundi_reel_items`

## Purpose

One Monday of the automatic « La course du lundi » reel: its race and its progress through the executor. See [« La course du lundi » Reel](../../05-integrations/lundi-reel.md) (« Planning »).

## Columns

| Column | Type | Constraints/default | Purpose |
| --- | --- | --- | --- |
| `id` | `uuid` | primary key | Slot id (« Exclure », « Rétablir », « Changer de course »). |
| `planned_publish_date` | `date` | not null, a Monday (`isodow = 1`), unique | Paris day of the publication: one slot per Monday. |
| `race_id` | `uuid` | references `races(id)` on delete set null | Race of the Monday; null for a Monday without a race. |
| `edition_key` | `text` | 1-200 or null | Edition of the race (same key as the reels): never two Mondays on one edition. |
| `pinned` | `boolean` | not null, default `false` | The admin chose the race: the planner keeps it, even inside the lead time, and the duplicate guard is skipped. |
| `status` | `text` | `planned`, `generating`, `rendering`, `drafted`, `scheduled`, `skipped`, `failed` | Lifecycle. |
| `step` | `text` | null, `content`, `render` | Next step while generating. |
| `attempts` | `integer` | ≥ 0 | Failed attempts of the step (fails at 3). |
| `error` | `text` | ≤ 1,000 | Last error or reason detail. |
| `reason` | `text` | `too_late`, `no_candidate`, `occupied`, `duplicate`, `excluded`, `ineligible` | Why a slot is skipped. |
| `work` | `jsonb` | object or null | Label, title, chapters, caption, hashtags, cover text and research sources handed to the render step. No audio. |
| `render_job_id` | `uuid` | references `video_render_jobs(id)` on delete set null | Render launched. |
| `social_post_id` | `uuid` | references `social_posts(id)` on delete set null | Automatic draft of the render. |
| `locked_until` | `timestamptz` | nullable | Lease of the step in progress (10 minutes). |
| `created_at`, `updated_at` | `timestamptz` | not null, `updated_at` refreshed by trigger | Timestamps. |

Indexes: `(status, planned_publish_date)` and one per foreign key (`race_id`, `render_job_id`, `social_post_id`).

## Access

RLS on, no policy, every privilege revoked from `public`, `anon` and `authenticated`, granted to `service_role`, like `carousel_automation_items`. Written by the cron route `/api/cron/lundi-reel-automation` (`CRON_SECRET`) and the admin routes `/api/admin/lundi-reel/automation` (`authorizeVideoAdmin`, audit lines `automation.lundi-reel-settings`, `automation.lundi-reel-run`, `automation.lundi-reel-item`).

## Business rules

- `planned` rows and `skipped` rows with reason `too_late`, `no_candidate` or `occupied` are recomputed by every plan refresh (updated, or deleted when the series is off); all other rows are kept as they are. `pinned` is only written by the admin route.
- A refresh that changes the race of a slot clears its `work`, `step` and `attempts`: the generation restarts from the text.
- Status changes are guarded by the expected status in the update filter; a step runs only under a free lease.
- `supabase/tests/lundi_reel_checks.sql` checks RLS, grants, the cron job, the default of the two switches and their check, the Monday check, the unique day and the status and `work` checks.

## Gotchas

- The code reads a missing table as an empty list (`createLundiItemRepository().list`), so a deployment ahead of this migration shows no slot instead of failing.
- The reel of a slot is an ordinary `video_render_jobs` row; what tells it from a 3D reel is the `series` key of its stored text, not a column.
