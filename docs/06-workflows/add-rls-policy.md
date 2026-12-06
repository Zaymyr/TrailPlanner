---
title: Add RLS Policy
scope: workflow
last_verified: 2026-09-30
ai_priority: high
related_files:
  - supabase/migrations
  - supabase/migrations/20260914055319_harden_privileged_database_access.sql
  - supabase/migrations/20260930104930_remove_personal_race_creation.sql
  - supabase/tests/privileged_database_access_checks.sql
  - supabase/migrations/20260824114439_add_organizer_import_sessions_and_drafts.sql
  - supabase/migrations/20260828161008_add_race_slug_redirects.sql
  - supabase/migrations/20260829080943_update_amazeaunes_2026_final_roadbook.sql
  - supabase/migrations/20260910144806_seed_trail_ton_chateau_2026.sql
  - supabase/migrations/20260911110037_fix_organizer_publication_and_manual_payment_consistency.sql
  - supabase/migrations/20260911114106_expose_private_formats_in_visible_catalog.sql
  - supabase/migrations/20260911120508_fix_single_format_publication_admin_check.sql
  - supabase/migrations/20260923070437_separate_web_and_mobile_race_visibility.sql
  - supabase/migrations/20260915100443_add_generated_organizer_invoices.sql
  - supabase/tests/organizer_rls_checks.sql
  - supabase/tests/organizer_import_sessions_checks.sql
  - supabase/tests/race_slug_redirects_checks.sql
  - supabase/tests/web_race_visibility_checks.sql
  - supabase/tests/organizer_generated_invoice_checks.sql
  - supabase/migrations/20260915104528_add_organizer_edition_capability_grants.sql
  - supabase/tests/organizer_edition_capability_grants_checks.sql
  - supabase/migrations/20260924140119_add_racebook_gear_checks.sql
  - supabase/tests/racebook_gear_checks.sql
  - apps/web/lib/supabase.ts
related_tables:
  - race_slug_redirects
  - organizer_edition_capability_grants
  - racebook_gear_checks
---

# Add RLS Policy

`organizer_invoices` and `organizer_feature_catalog` are examples where no client policy is intentional: RLS is enabled, client privileges are revoked, and service-role routes expose only authorized projections. Their issuance, correction, settlement, catalog and gift RPCs must explicitly revoke `PUBLIC`, `anon` and `authenticated` execution.

## Purpose

Use this workflow when adding or changing row-level security policies.

For column-only migrations on existing RLS-protected tables, first verify that the existing row policies cover the new data sensitivity. Add or change policies only when the new column changes who should be able to read or mutate the row. The organizer edition-grouping columns on `races` and the owner-only `user_profiles.onboarding_completed_at` marker are current examples that required verification but no new policy.

The same rule applies to data-only showcase seeds and final-roadbook corrections: do not add a policy merely because rows are inserted or updated. Verify that the affected rows satisfy the existing visibility predicates and that no draft-only organizer detail becomes reachable unintentionally. The Les Amaz’Eaunes 2026 synchronization changes no grants, policies, ownership, or publication state.

## Key Concepts

- Owner check: `auth.uid() = user_id`.
- Parent check: `exists` query through a parent table.
- Admin check: trusted app metadata or server-side role check.
- Service role: server-only bypass for trusted operations.
- Secret-link access: public viewers resolve unguessable tokens through server code; table rows still use owner RLS.
- Public child mapping: a directly readable row whose policy repeats every public visibility gate of its parent resource.
- Boolean visibility helper: a private fixed-search-path security-definer function may check an otherwise service-only parent without exposing parent rows; revoke `PUBLIC`, grant only the evaluating API roles, and return no sensitive data.

## Steps

1. Read [../02-database/rls-policies.md](../02-database/rls-policies.md).
2. Identify the table access model: owner, parent-owned, public catalog, admin, or service-only.
3. Locate existing policies:

```bash
rg -n "create policy|drop policy|enable row level security" supabase/migrations
```

4. Write a migration that drops/recreates or adds the policy explicitly.
5. For owner policies, use `auth.uid()`.
6. For admin checks, use trusted `app_metadata` or a server-side Auth lookup; never use `user_profiles.role`.
7. Add `with check` for insert/update policies.
8. Add or update a manual SQL check when the policy has relationship logic.
9. Update [../02-database/rls-policies.md](../02-database/rls-policies.md).

## Validation

Manual RLS context pattern:

```sql
begin;
set local role authenticated;
set local request.jwt.claim.sub = '<user-id>';
select * from public.some_table;
rollback;
```

Use `supabase/tests/organizer_rls_checks.sql` as the event-membership example for relationship-based policy checks. It also covers owner-scoped favorites, format/event consistency on updates, live-event visibility, and owner-only read receipts.
Use `supabase/tests/organizer_import_sessions_checks.sql` when the intended design is a service-only table with RLS enabled, no client policy, revoked client grants, and narrowly granted invoker RPCs. `supabase/tests/organizer_import_usage_checks.sql` is a shorter example of the same design for a table that only a counting function writes.
Use `supabase/tests/race_slug_redirects_checks.sql` when a public child mapping needs explicit anon/authenticated select grants, parent-visibility RLS, and service-only mutation functions.
Use `supabase/tests/web_race_visibility_checks.sql` when a new publication column deliberately leaves client RLS unchanged; verify the server-visible state, direct-client denial for a masked row, and the application filter that must continue excluding it from mobile.
Use `supabase/tests/organizer_edition_entitlements_checks.sql` with organizer offer route tests when a public child read depends on a service-only commercial entitlement.
Use `supabase/tests/organizer_racebook_module_settings_checks.sql` to keep service-only publication functions restricted while verifying that trusted admins are resolved from app metadata, never user metadata, and that a service-role invoker RPC does not query `auth.users` directly.
Use `supabase/tests/privileged_database_access_checks.sql` for global privileged-RPC grants, legacy profile-role self-promotion, trusted admin metadata, and administrator-only race insertion.
Use `supabase/tests/organizer_generated_invoice_checks.sql` for a service-role-only invoice-issuance RPC and a trigger that prevents mutation or deletion of issued financial facts without exposing the ledger to clients.
Use `supabase/tests/organizer_edition_capability_grants_checks.sql` for a service-only grant projection whose invoker RPC allowlists capability keys and retains active/revoked audit state.
Use `supabase/tests/racebook_gear_checks.sql` for a direct mobile owner table that grants authenticated select/insert/delete, denies `anon`, and keeps every operation scoped to `auth.uid()`.

## Do Not

- Do not use `user_metadata` for new auth decisions.
- Do not rely on service-role route behavior to prove RLS works.
- Do not leave a table with RLS enabled but no reachable select policy unless it is intentionally write-only/service-only.
- Do not forget SQL grants; a policy does not grant `select`, `insert`, `update`, or `delete` privileges by itself.
- Do not grant `anon` to secret-link tables unless public direct table access is explicitly intended and documented.
- Do not add separate policies for columns such as organizer detail JSONB when row-level access on the existing table is still the intended boundary.
- Do not add a separate policy for owner-only profile markers such as `onboarding_completed_at`; preserve the existing profile row ownership boundary.
- Do not weaken catalog or Racebook policies to expose demo rows; seed only rows that deliberately satisfy the existing public/live/approval gates.
- Do not add or weaken policies for a data-only catalog integration such as Trail Ton Château; publish catalog rows through the existing live gates and keep Racebook/branding publication independently closed.
- Do not treat a redirect/mapping row as independent public authority. A hidden target or hidden parent must make the mapping unreadable, and application code must revalidate the target before responding.
- Do not expose payment or grant rows just to evaluate a public capability. Prefer a fixed-output, fixed-search-path helper and keep the sensitive tables service-only.

## Related Docs

- [RLS Policies](../02-database/rls-policies.md)
- [RLS Checklist](../04-auth-and-security/rls-checklist.md)
- [Add New Table](add-new-table.md)
- [Debug Supabase Auth](debug-supabase-auth.md)
- [Race Slug Redirects](../02-database/tables/race-slug-redirects.md)
