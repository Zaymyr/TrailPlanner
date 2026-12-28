---
title: Supabase Edge Functions
scope: integration
last_verified: 2026-12-28
ai_priority: high
related_files:
  - supabase/functions/push-register/index.ts
  - supabase/functions/push-reminders/index.ts
  - supabase/functions/_shared/push.ts
  - supabase/functions/_shared/push-reminder-rules.ts
  - apps/web/lib/push-reminder-rules.test.ts
  - supabase/migrations/20260504120000_add_push_notifications.sql
  - supabase/migrations/20260504133000_schedule_push_reminders_with_supabase_cron.sql
  - supabase/migrations/20260504094253_fix_push_reminders_cron_auth.sql
related_tables:
  - push_devices
  - push_notification_events
  - race_plans
  - race_results
---

# Supabase Edge Functions

The added mobile locale strings are client presentation only; no Edge Function request, response, secret, or deployment contract changes.

## Purpose

This document describes the Supabase Edge Functions currently present in the repo. They support Expo push registration and scheduled push reminders.

## Key Concepts

- Edge Function: Supabase Deno function under `supabase/functions`.
- Expo push token: device token stored in `push_devices`.
- Cron secret: Vault-backed secret used by pg_cron to authorize scheduled calls.
- Dedupe key: event key used to avoid repeated reminder sends.

## Functions

### `push-register`

Path: `supabase/functions/push-register/index.ts`

Purpose:

- authenticate the user;
- accept Expo push token/device metadata;
- upsert a `push_devices` row.

Expected data includes:

- Expo token;
- platform;
- locale;
- app version;
- notifications enabled flag.

### `push-reminders`

Path: `supabase/functions/push-reminders/index.ts`

Purpose:

- validate `x-cron-secret`;
- call shared reminder logic;
- send scheduled Expo push notifications.

The function validates the cron secret through a Supabase RPC before doing reminder work.

### `_shared/push.ts`

Shared implementation:

- sends push messages through the Expo Push API, in batches of 100;
- reads its candidates page by page and splits every id filter in groups of 50;
- writes `push_notification_events` for send logging and dedupe.

### `_shared/push-reminder-rules.ts`

Pure rules, tested from the web test suite (`apps/web/lib/push-reminder-rules.test.ts`):

| Kind | Who | When |
|---|---|---|
| `race-result` | runner with a plan on a race that has no result yet | 1 to 3 days after the race, 2 to 3 days from 100 km up (Paris day) |
| `unfinished-plan` | runner whose latest incomplete plan has no fueling and no past race | 1 to 7 days after the last change of the plan |

A run sends one reminder per device at most, `race-result` first, and 200 reminders at most. The « Ton prochain plan t'attend » reminder (`inactive-user`) no longer exists on the server.

## Cron Scheduling

Migrations schedule the daily job:

- `20260504133000_schedule_push_reminders_with_supabase_cron.sql`
- `20260504094253_fix_push_reminders_cron_auth.sql`

The job name is `push-reminders-daily` and runs at `0 9 * * *` in the migration SQL.

## Environment Variables

Important names:

- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `EXPO_ACCESS_TOKEN` optional for Expo push API.

## Gotchas

- The Edge Function service role must not be exposed to clients.
- Cron auth depends on Supabase Vault setup, not just SQL files.
- Push dedupe behavior depends on `push_notification_events`; do not remove logging as "noise."
- `release.yml` does not deploy Edge Functions. After a merge that touches `supabase/functions`, `push-reminders` must be deployed by hand, once the `race_results` migration is applied.
- PostgREST filters travel in the URL. From 27 September to the 28 December 2026 fix, a filter holding every user id made the function answer 500 each day, while pg_cron still reported a success: check `push_notification_events`, not the cron status.
- After an interruption, the windows above and the run limit prevent a mass send of old reminders. Keep both.
- Keep French reminder copy and punctuation aligned with `apps/mobile/locales/fr.ts`: the mobile client still schedules its own local unfinished-plan and inactivity reminders.
- `apps/web/lib/push.ts` and `/api/cron/push-reminders` are an older copy of the sending code that no schedule calls. They still hold the former rules: do not plug them back.
- The two cron migrations are related; the later one repairs auth behavior.

## Related Docs

- [Infrastructure](../01-architecture/infrastructure.md)
- [Schema Overview](../02-database/schema-overview.md)
- [RLS Policies](../02-database/rls-policies.md)
- [Mobile App](../01-architecture/mobile-app.md)
- [Race Results](../03-business-rules/race-results.md)
