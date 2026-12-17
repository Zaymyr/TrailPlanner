---
title: user_marketing_email_consent_events Table
scope: database
last_verified: 2026-12-17
ai_priority: medium
related_files:
  - supabase/migrations/20261217140000_add_marketing_email_consent.sql
  - supabase/migrations/20261217170000_add_marketing_email_prompt.sql
  - supabase/tests/marketing_email_consent_checks.sql
related_tables:
  - user_marketing_email_consent_events
  - user_profiles
---

# `user_marketing_email_consent_events`

## Purpose

Append-only proof of the marketing e-mail consent (GDPR): one row each time `user_profiles.marketing_email_opt_in` changes, and one row when a profile is created with consent (sign-up checkbox). The current state lives on [`user_profiles`](user-profiles.md); this table answers "when, from where and under which wording did this user agree or withdraw".

## Columns

| Column | Type | Constraints/default | Purpose |
| --- | --- | --- | --- |
| `id` | `bigint` | identity primary key | Row id. |
| `user_id` | `uuid` | not null, FK `auth.users` on delete cascade | User. Deleting the account deletes its journal. |
| `opted_in` | `boolean` | not null | `true` for a consent, `false` for a withdrawal. |
| `source` | `text` | nullable | `web_signup`, `mobile_signup`, `web_settings`, `mobile_settings`, `web_prompt` or `mobile_prompt`, copied from the profile. |
| `wording_version` | `text` | not null | Version of the consent text shown, from `public.marketing_email_consent_wording_version(source)`: `2026-12-17-prompt` for the popup (promos and deals wording), `2026-12-17` otherwise. Bump the matching value when that wording changes. |
| `created_at` | `timestamptz` | not null, default UTC `now()` | Date of the change. |

Index: `(user_id, created_at desc)`.

## RLS

RLS enabled. Authenticated users can read their own rows; nothing else is granted to clients. Rows are written only by the SECURITY DEFINER trigger `log_marketing_email_consent_event` on `user_profiles`. Service role can read, insert and delete (support, data export).

## Gotchas

- Never insert rows by hand to "fix" a consent: change `user_profiles.marketing_email_opt_in` and let the trigger journal it.
- A Resend-side unsubscribe (link in a Broadcast) is not journaled here yet.
