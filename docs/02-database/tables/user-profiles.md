---
title: user_profiles Table
scope: database
last_verified: 2026-12-17
# Marketing e-mail consent (2026-12-17): adds opt-in `marketing_email_*` columns, database-stamped dates and the `user_marketing_email_consent_events` journal; `handle_new_user_profile` reads the sign-up checkbox from auth metadata.
# Supporter onboarding (2026-11-18): adds `supporter_onboarding_status` (pending/in_progress/skipped/completed, default pending), written by its owner under the existing profile policies.
ai_priority: high
related_files:
  - supabase/migrations/20261229160000_add_user_season_races.sql
  - supabase/migrations/20261217140000_add_marketing_email_consent.sql
  - supabase/migrations/20261217170000_add_marketing_email_prompt.sql
  - supabase/tests/marketing_email_consent_checks.sql
  - apps/web/lib/marketing-email-consent.ts
  - apps/web/app/api/account/email-consent/route.ts
  - supabase/migrations/20261118200000_add_supporter_onboarding_status.sql
  - supabase/migrations/20250624103000_add_user_profiles.sql
  - supabase/migrations/20260201090000_add_trial_fields_to_user_profiles.sql
  - supabase/migrations/20260408100000_initialize_trial_profile_on_user_created.sql
  - supabase/migrations/20260414160000_add_plan_defaults_to_user_profiles.sql
  - supabase/migrations/20260414173000_add_body_metrics_to_user_profiles.sql
  - supabase/migrations/20260525094919_add_sign_in_metrics_to_user_profiles.sql
  - supabase/migrations/20260618145940_remove_coach_features.sql
  - supabase/migrations/20260914055319_harden_privileged_database_access.sql
  - supabase/tests/privileged_database_access_checks.sql
  - supabase/migrations/20260804143259_add_onboarding_completion_to_user_profiles.sql
  - supabase/migrations/20260830154837_add_mobile_onboarding_statuses.sql
  - supabase/migrations/20261030115828_stop_automatic_runner_trials.sql
  - apps/web/lib/trial-server.ts
  - apps/web/lib/entitlements.ts
related_tables:
  - user_profiles
  - user_marketing_email_consent_events
---

# `user_profiles`

Runner profile readiness is shared across clients and requires first name, comfortable flat pace, water capacity and carbohydrate target. Birth date, height, weight and UTMB index remain optional. Web UI uses birth date rather than a separately entered age; no schema migration is introduced by this alignment.

## Purpose

`user_profiles` stores app-level profile data for each Supabase auth user. It is also the durable source for onboarding completion, trial dates, default nutrition targets, sign-in metrics, and athlete metrics.

## Key Concepts

- Profile row: app-owned companion to `auth.users`.
- Trial fields: legacy 15-day premium trial lifecycle state.
- Defaults: user-level planner target defaults.
- Onboarding completion: explicit timestamp set after completion or deliberate skip.

## Columns

| Column | Type | Constraints/default | Purpose |
| --- | --- | --- | --- |
| `user_id` | `uuid` | primary key, default `auth.uid()` | Auth user/profile id. |
| `created_at` | `timestamptz` | not null, default UTC `now()` | Creation time. |
| `updated_at` | `timestamptz` | not null, trigger-maintained | Last update time. |
| `onboarding_completed_at` | `timestamptz` | nullable | Legacy timestamp retained for completed Plan onboarding. |
| `plan_onboarding_status` | `text` | not null, default `pending`, checked enum | Plan guided-tour state. |
| `racebook_onboarding_status` | `text` | not null, default `pending`, checked enum | RaceBook guided-tour state. |
| `supporter_onboarding_status` | `text` | not null, default `pending`, checked enum | Livret supporter guided-tour state (migration `20261118200000`). Clients that predate it ignore it; the mobile app falls back to a device-local value while the column is missing. |
| `full_name` | `text` | nullable | User display name. |
| `role` | `text` | nullable, server-managed | Legacy display value; never an authorization source. |
| `age` | `integer` | nullable, check `age >= 0` | Legacy age field. |
| `birth_date` | date-like | nullable | Birth date added after age. |
| `water_bag_liters` | `numeric` | nullable, check `>= 0` | Water carrying capacity. |
| `utmb_index` | `numeric` | nullable, check `0..2000` | UTMB index. |
| `itra_index` | `numeric` | nullable, check `0..2000` | ITRA index, typed in « Ma saison » (2026-12-29). |
| `comfortable_flat_pace_min_per_km` | `numeric` | nullable, check positive | User comfort pace. |
| `trial_started_at` | `timestamptz` | nullable, server-managed | Trial start time. |
| `trial_ends_at` | `timestamptz` | nullable, server-managed | Trial end time. |
| `trial_welcome_seen_at` | `timestamptz` | nullable | Welcome modal/banner acknowledgement. |
| `trial_expired_seen_at` | `timestamptz` | nullable | Expired notice acknowledgement. |
| `default_carbs_g_per_hour` | `numeric` | nullable | Default carb target. |
| `default_water_ml_per_hour` | `numeric` | nullable | Default water target. |
| `default_sodium_mg_per_hour` | `numeric` | nullable | Default sodium target. |
| `weight_kg` | `numeric` | nullable | Athlete body weight. |
| `height_cm` | `numeric` | nullable | Athlete height. |
| `sign_in_count` | `integer` | not null, default `0`, server-managed | Number of successful app sign-ins recorded by server routes. |
| `first_sign_in_at` | `timestamptz` | nullable, server-managed | Timestamp of first recorded sign-in. |
| `last_sign_in_at` | `timestamptz` | nullable, server-managed | Timestamp of latest recorded sign-in. |
| `marketing_email_opt_in` | `boolean` | not null, default `false` | Opt-in consent to marketing e-mails (product updates, partnerships). Owner-writable. |
| `marketing_email_opt_in_at` | `timestamptz` | nullable, database-managed | Date of the latest opt-in. |
| `marketing_email_opt_out_at` | `timestamptz` | nullable, database-managed | Date of the latest withdrawal. |
| `marketing_email_consent_source` | `text` | nullable, check `web_signup` / `mobile_signup` / `web_settings` / `mobile_settings` / `web_prompt` / `mobile_prompt` | Where the latest consent change was made. |
| `marketing_email_prompted_at` | `timestamptz` | nullable, owner-writable | When the consent question was asked (e-mail sign-up checkbox, popup answer, settings change). Null = the one-time popup is still to show (migration `20261217170000`). |

## Foreign Keys

No profile-specific foreign keys are documented in the active schema. `user_profiles.user_id` is treated as the app profile key for the matching Supabase auth user.

## Indexes

The base migration creates profile primary key and related favorite product indexes. Later profile-specific indexes were not found for the fields above.

## RLS Policies

See [../rls-policies.md](../rls-policies.md).

Summary:

- Users can select, insert, and update their own profile.
- Service-role routes and SECURITY DEFINER auth trigger can create/repair rows.
- Authenticated clients cannot set or change `role`, trial dates, or sign-in metrics; a database trigger reserves those fields for trusted server/database/Auth roles while preserving owner writes to ordinary athlete preferences.
- The hardening migration clears stale `admin` profile labels unless the matching Auth user independently has trusted admin app metadata.

## Business Invariants

- Existing trial rows retain their original 15-day period. New accounts do not receive trial dates.
- `handle_new_user_profile` creates the profile but does not initialize trial fields.
- `ensureTrialStatus` is read-only; it reports existing trial state and does not repair or extend it.
- Sign-in metrics are updated by `public.increment_user_sign_in(...)`, called from server auth sign-in flow.
- Marketing e-mail consent is opt-in only (default `false`). The trigger `stamp_marketing_email_consent` (before insert/update) sets `marketing_email_opt_in_at` / `marketing_email_opt_out_at` itself and ignores any client value for them or for the source unless `marketing_email_opt_in` actually changes. `log_marketing_email_consent_event` appends one row per change to [`user_marketing_email_consent_events`](user-marketing-email-consent-events.md) (proof of consent, with the wording version).
- E-mail sign-ups pass the checkbox in auth metadata (`marketing_email_opt_in: "true"`, `marketing_email_consent_source: web_signup|mobile_signup`); `handle_new_user_profile` copies it into the new profile. OAuth sign-ups start without consent. A mobile guest upgrading to an e-mail account writes the consent on its existing profile. Settings changes and popup answers go through `PUT /api/account/email-consent`, which also sets `marketing_email_prompted_at` and aligns the Resend contact ([Resend](../../05-integrations/resend.md)).
- Each mobile tour uses `pending`, `in_progress`, `skipped`, or `completed`. The Profile dot disappears only when both are `completed`.
- `onboarding_completed_at` is retained for legacy Plan completion and is no longer written by skip actions.

<!-- CONFLICT: archived docs/app-rules-and-logic.md says trial duration is 14 days; current code and migration use 15 days. -->

## Common Queries

Fetch a user's trial state:

```sql
select user_id, trial_started_at, trial_ends_at, trial_welcome_seen_at, trial_expired_seen_at
from public.user_profiles
where user_id = auth.uid();
```

Fetch sign-in metrics:

```sql
select user_id, sign_in_count, first_sign_in_at, last_sign_in_at
from public.user_profiles
where user_id = '<user-id>';
```

## Gotchas

- The shared privileged-access SQL test, run after `20260930104930_remove_personal_race_creation.sql`, also verifies administrator-only race insertion; profile ownership and protected server-field behavior are unchanged.
- Do not read `auth.users` from client code to get profile fields.
- Use `birth_date` for new age-related work unless maintaining legacy `age`.
- Trial fields can be missing for new or older users; missing values mean no trial and must not be repaired client- or server-side.
- Trial dates and sign-in metrics are entitlement/audit inputs. Never add them to a client profile mutation payload or weaken their server-managed trigger guard.
- Legacy onboarded profiles can have a null `onboarding_completed_at`; the mobile gate keeps recognizing existing onboarding profile fields and favorite products for backward compatibility.
- The status migration marks Plan completed for every existing profile and intentionally leaves RaceBook pending; profiles created afterward default both tours to pending.
- Profile `role` exists only for legacy presentation compatibility. All authorization must use trusted `app_metadata` or a server-side Auth lookup.
- Sign-in metrics are best-effort and currently incremented on credential sign-in route; include this caveat in admin analytics interpretation.

## Related Docs

- [Trial Lifecycle](../../03-business-rules/trial-lifecycle.md)
- [Premium Entitlement](../../03-business-rules/premium-entitlement.md)
- [Auth Flows](../../04-auth-and-security/auth-flows.md)
- [RLS Policies](../rls-policies.md)

## Season estimate (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

« Ma saison » writes `comfortable_flat_pace_min_per_km`, and the index when the runner answers with one, under the existing owner policy. Rules: [Runner Season](../../03-business-rules/runner-season.md).
## Inactive empty guests are deleted (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

The app opens a guest account for every visitor. Every day at 04:43 UTC the pg_cron job `inactive-guests-purge` calls `purge_inactive_empty_guests()` (`20261229170000_purge_inactive_empty_guests.sql`), which deletes at most 200 accounts from `auth.users`; the profile follows by cascade. An account is deleted only when all of this is true:

- it is anonymous and has no e-mail;
- it was not created, signed in or refreshed (`auth.sessions`) in the last 6 months;
- no row of any public table is linked to it, except `user_profiles`, `race_event_update_reads` and `runner_launch_cohorts`. A guest who has or had a plan (`race_plans`, `runner_plan_history`), a favorite, a gear check, a season race, a result or a request is always kept. Settings typed in the profile alone do not keep the account.

The tables are read from the foreign keys at run time, so a new runner table protects its accounts by itself. **A new table that stores an account id without a foreign key must be added to the function**, like `race_requests`. A returning runner whose guest was deleted simply gets a new guest account. Checks: `supabase/tests/purge_inactive_empty_guests_checks.sql`.
