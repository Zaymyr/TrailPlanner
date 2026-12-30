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
  - supabase/functions/_shared/push-race-calendar.ts
  - supabase/functions/_shared/push-race-calendar-rules.ts
  - apps/web/lib/push-race-calendar-rules.test.ts
  - apps/web/lib/push-reminder-rules.test.ts
  - supabase/migrations/20260504120000_add_push_notifications.sql
  - supabase/migrations/20260504133000_schedule_push_reminders_with_supabase_cron.sql
  - supabase/migrations/20260504094253_fix_push_reminders_cron_auth.sql
related_tables:
  - push_devices
  - push_notification_events
  - race_plans
  - race_results
  - racebook_gear_checks
  - racebook_publication_states
  - user_favorite_race_events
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
- writes `push_notification_events` **before** sending, then saves the Expo ticket, or removes the row when Expo refuses the message. If the write fails, nothing is sent.

### `_shared/push-race-calendar.ts` and the pure rules

`push-race-calendar.ts` reads the data. `push-race-calendar-rules.ts` and `push-reminder-rules.ts` are pure and tested from the web suite (`apps/web/lib/push-race-calendar-rules.test.ts`, `push-reminder-rules.test.ts`).

| Kind, by priority | Who | When (Paris day) | Opens |
|---|---|---|---|
| `race-result` « tu as mis combien ? » | plan on the race, no result yet | 1 to 3 days after, 2 to 3 from 100 km up | Mes courses |
| `race-gear` « Il te reste 4 objets à cocher » | plan or ticked item on the race, mandatory items of the published Livret still unticked | 3 to 2 days before | Matériel tab |
| `race-fueling` « Il te manque tes ravitos » | plan without any product, unlocked for the runner (`runner_plan_is_unlocked`), untouched for a day | 21 to 8 days before | the plan |
| `next-race` « Trouve ta prochaine course ! » | plan, ticked item or favorite on a past event, and no plan on a race to come | 30 to 75 days after | the event in Courses |
| `season-ready` « Ta saison de trail est prête » | plan on a catalog race or favorite event, demo aside | once, from 2027-01-02 to 2027-01-16 | Ma saison |
| `unfinished-plan` | latest plan without products and without a dated race, unlocked | 1 to 7 days after its last change | the plan |

`next-race` names one race: the best match of `pickNextRace`, same rules as the list shown after a result ([Race Results](../03-business-rules/race-results.md)). A favorite event without any known format uses its format of middle effort.

**Limits** (`limitReminders`, `keepLatestDevices`), all counted per runner and not per phone:

- one message per run, on the phone used last;
- nothing during the 47 hours after another reminder of this function;
- each message once per event and per year, whatever the number of formats prepared, so four at most around a race;
- 200 messages per run.

These limits do not cover the organizer race messages nor the admin campaigns, which are sent by the web. The « Ton prochain plan t'attend » reminder (`inactive-user`) no longer exists.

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
- Keep French reminder copy and punctuation aligned with `apps/mobile/locales/fr.ts`: the mobile client still schedules a local unfinished-plan reminder for guests, who have no server reminder.
- `apps/web/lib/push.ts` and `/api/cron/push-reminders` are an older copy of the sending code that no schedule calls. They still hold the former rules: do not plug them back.
- The two cron migrations are related; the later one repairs auth behavior.

- One failing kind does not block the others: it is logged and listed in `failedKinds` of the run summary.
- `getRequiredGearItemKey` and `pickNextRace` copy app and shared code that an Edge Function cannot import. Their tests compare both versions: change them together.

## Related Docs

- [Infrastructure](../01-architecture/infrastructure.md)
- [Schema Overview](../02-database/schema-overview.md)
- [RLS Policies](../02-database/rls-policies.md)
- [Mobile App](../01-architecture/mobile-app.md)
- [Race Results](../03-business-rules/race-results.md)
