---
title: Premium Entitlement
scope: business-rule
last_verified: 2026-11-23
ai_priority: high
related_files:
  - apps/web/lib/admin-runner-profile.ts
  - apps/web/lib/entitlements.ts
  - apps/mobile/hooks/usePremium.ts
  - apps/mobile/hooks/useRevenueCatBilling.ts
  - apps/mobile/hooks/useProfileScreen.ts
  - apps/mobile/components/premium/PremiumUpsellModal.tsx
  - apps/web/lib/revenuecat.ts
  - apps/web/lib/revenuecat-reconciliation.ts
  - apps/web/app/api/cron/revenuecat-reconciliation/route.ts
  - apps/web/app/api/stripe/webhook/route.ts
related_tables:
  - subscriptions
  - user_profiles
  - premium_grants
  - runner_plan_unlocks
---

# Premium Entitlement

## Purpose

This document explains how Pace Yourself decides whether a runner has global premium access or a course-specific purchase. Web and mobile converge on server-verified billing state; a client checkout result is never sufficient.

## Key Concepts

- Entitlement: effective feature access and limits.
- Premium: annual global access while a verified subscription, legacy trial, or grant is active.
- Course unlock: durable edit/detail access for one format + edition, never global Premium.
- Trial: legacy profile-based 15-day premium access; new accounts do not receive one.
- Subscription: Stripe or RevenueCat row in `subscriptions`.
- Premium grant: manual override in `premium_grants`.

## Web Entitlements

`apps/web/lib/entitlements.ts` defines default free and premium entitlements.

When runner monetisation is enabled, identified runners may create multiple free previews. Free previews expose course facts, total estimate, average pace and aggregate nutrition needs, but not detailed pacing, ravito construction, exports or tracking.

Legacy free defaults:

- `isPremium: false`
- `planLimit: 1`
- `favoriteLimit: Infinity` (serialized as `null` by the backward-compatible API contract; all clients interpret it as unlimited)
- `customProductLimit: Infinity`
- `allowExport: false`
- `allowAutoFill: false`

Premium defaults:

- `isPremium: true`
- unlimited plan/favorite/custom product limits; favorites are also unlimited on Free;
- export enabled;
- autofill enabled.

<!-- CONFLICT: archived docs/app-rules-and-logic.md says free custom products are limited to 0; current code sets customProductLimit to Infinity. -->

## Resolution Order

Global entitlement resolution checks:

1. User subscription row.
2. Existing trial state from profile (no new trial is initialized).
3. Active premium grants.

Important behavior:

- `active` and `trialing` subscription statuses are considered active.
- If a subscription has no `current_period_end`, web active-check code can treat it as active.
- Active premium grants can elevate an otherwise free user to premium.

## Mobile Premium Hook

`apps/mobile/hooks/usePremium.ts` combines:

- `user_profiles` trial fields;
- `subscriptions` rows;
- web `/api/entitlements`;
- active `premium_grants`;
- RevenueCat customer info.

`apps/mobile/hooks/useProfileScreen.ts` consumes this resolved entitlement only for Profile presentation and billing actions; its extracted profile diagnostic helpers do not alter purchase verification or entitlement resolution. The same hook compares editable profile fields with their last persisted values so the single bottom save dock appears only while personal/performance data is dirty; that presentation does not affect Premium resolution. Known grant reasons from the admin contract are mapped to localized runner copy and unknown/missing values use the fallback, so raw technical reason keys are never rendered.
Retrying the Profile row bootstrap after a recoverable read failure reloads only the existing session/profile form data. It does not grant Premium, bypass `usePremium`, or repeat a billing action.
For trusted admins, the Profile access-mode selector remains a server round trip bound to the current bearer session. Its localized 404/auth failure messages are diagnostic only; the hook updates the displayed mode only after the protected API accepts the change.

If RevenueCat reports an active entitlement but the server row is not synced, mobile calls the web RevenueCat sync endpoint.

The server also performs a daily, authenticated reconciliation over Supabase Auth users. It re-reads RevenueCat and repairs the provider ledger plus the compatible legacy projection. A missing credential, transport failure, or invalid provider response must leave the last verified database state unchanged; only a successfully parsed subscriber without an active Premium entitlement may expire an existing mobile subscription.

The hook exposes one shared external-store snapshot. Its Auth, foreground, premium-status, and RevenueCat listeners are installed once across all mounted consumers; overlapping signals are serialized and coalesced before the Supabase, API, and RevenueCat checks run. App foregrounding and `TOKEN_REFRESHED` auth events reuse a completed check younger than five minutes for the same user (each check calls the billed `/api/trial/status` and `/api/entitlements` web routes); sign-in/out, user changes, purchases, and RevenueCat customer-info events always re-check immediately. Equivalent results do not notify screens again.

An SDK purchase return is not sufficient by itself for success UI or purchase analytics. The billing hook resolves the configured Premium entitlement from the returned `CustomerInfo` and requires it to be active and backed by the same product as the completed transaction before returning `purchased`. A guest (anonymous session) never reaches a checkout: `purchase()` returns `account_required` before any API call (a 403 from `purchase-authorization` for an identified account is `unavailable`, not `account_required`), and a store payment left pending or a subscription already owned are reported as `pending` and `already_active` (restored) instead of a failure. A missing, inactive, or mismatched entitlement returns `unverified`, keeps the success alert hidden, and is tracked separately from verified purchases. Sandbox and production purchases can both unlock Premium, but analytics retain their environment distinction.

The mobile Premium upsell sheet identifies its content as a modal accessibility surface and its title as a VoiceOver heading. This is presentation-only: opening, reading, dismissing, or navigating the sheet does not grant Premium and does not bypass the billing hook's verified-purchase requirement.

The sheet receives a bounded placement so pace, nutrition, auto-fill, recap, settings, plan-limit and favorite-limit gates explain the feature that was just requested. A course offer renders no guessed price: the billing hook distinguishes loading, available and unavailable states, records a bounded failure reason, and Retry reloads the RevenueCat snapshot. The annual offer displays the provider's localized total price with its one-year duration, automatic-renewal/cancellation disclosure, restore action, privacy policy, and platform Terms/EULA. Missing store packages disable checkout rather than substituting a hard-coded price.

## Billing Sources

`subscriptions.provider` identifies the billing source:

- `web`: Stripe.
- `google`: RevenueCat/Google Play.
- `apple`: RevenueCat/App Store.

Stripe webhooks store billing metadata on `subscriptions`; entitlement checks do not resolve separate plan-tier tables.

RevenueCat writes a provider-scoped `runner_subscription_accounts` row first. It updates the legacy `subscriptions` projection only when doing so cannot overwrite Stripe customer/subscription identity. New runner-ledger rows with no verified period end are stored expired rather than becoming permanent grants.

Since 2026-11-23 both webhooks also record the price actually paid (course unlock, subscription period, support purchase) on the runner ledgers. These amount columns are informational for the admin sales register: no entitlement check reads them, a missing amount never denies access, and an amount write never creates or extends a subscription row (charge writes are `PATCH`es on existing accounts). See [Runner Billing Tables](../02-database/tables/runner-billing.md) « Sale amounts ».

## Business Invariants

- First-hour supporter badge/cohort and the one-time support product are explicitly non-entitlements: neither may set `isPremium`, unlock a plan, alter trial/grant resolution, or replace the separately authorized grandfathered-plan snapshot.

- Existing trial access remains 15 days and profile-based; it is not created or repaired for new users.
- Annual subscription state can be represented by the legacy `subscriptions` snapshot and the runner billing ledger.
- Premium grants are overrides, not subscriptions.
- Plan creation routes must check effective entitlements before allowing extra saved plans.
- Runner plan purchases are stored in `runner_plan_unlocks` and grant editing only for their canonical course/edition `plan_key`; they never grant global Premium.
- The annual offer is EUR 29.99 TTC; the course offer is EUR 9.99 TTC. Three individual courses cost EUR 29.97, so the annual offer becomes cheaper from a fourth race.
- Subscription expiry keeps historical plan details readable but blocks edits unless that course/edition has a durable unlock.
- Organizer per-edition Visibilité/Essential/Complete/Signature rights are a separate commercial model stored in `organizer_edition_entitlements`; Stripe and manual-payment sources, invoice history, and bank transfers never elevate runner Premium.

## Gotchas

- The Stripe webhook also routes `flyover_video` checkouts (organizer flyover video, [Organizer Flyover Video Orders](flyover-video-orders.md)) to their own table; they grant no Premium and entitlement resolution is unchanged (their admin cancel status included).
- The Premium sheet's top-right 44-point close action and shared button radius are presentation-only. Closing still cancels the modal; it never grants access, records purchase success or bypasses server verification.

- A plan-scoped mobile paywall may prioritize the course purchase, but provider-returned pricing remains authoritative. The annual offer stays secondary there and primary when no plan scope exists; no CTA or modal state grants access.

- Do not use archived 14-day trial docs.
- Do not fork mobile purchases into a new table unless changing the entitlement model deliberately.
- Do not treat the existence of a RevenueCat purchase result as a verified Premium purchase; require the active configured entitlement from the returned `CustomerInfo`.
- Do not turn a RevenueCat API outage into an expiration. Webhook retries, the mobile sync endpoint, and the daily reconciliation are complementary repair paths and remain idempotent.
- Be careful with missing `current_period_end`; code paths differ in how permissive they are.
- Stripe product/price identities are environment/dashboard configuration, not hardcoded repo facts.
- Do not resolve organizer edition capabilities from `subscriptions`, RevenueCat, trial state, or `premium_grants`.
- Do not grant runner plan access from a client purchase result; fulfill only from a verified provider webhook.
- The rollout is disabled by default in `runner_monetization_config`; configuration outage or a missing row must not be interpreted as paid access.
- Mobile asks the server for purchase authorization before opening the annual store sheet. Course purchase uses the exact server-returned product id and refuses a stale client/server product mismatch.
- The annual RevenueCat flow selects only the configured annual package from `EXPO_PUBLIC_REVENUECAT_OFFERING_ID`; it fails closed instead of falling back to shorter or lifetime packages, and checks the server product allowlist plus the 29.99 EUR store metadata before purchase.
- Do not move entitlement listeners back into individual hook instances; tab and detail screens frequently mount `usePremium` at the same time.
- Keep accessibility semantics on the Premium upsell presentation-only. Modal focus and headings must not be treated as checkout progress, purchase success, or evidence of an active entitlement.
- Do not couple Profile bootstrap retry to RevenueCat purchase or restore flows; entitlement verification remains owned by the existing Premium and billing hooks.
- Do not make the mobile admin selector optimistic or client-authoritative. API deployment/auth failures must leave the last verified mode unchanged and cannot grant Premium.

## Related Docs

- [Subscriptions Table](../02-database/tables/subscriptions.md)
- [Premium Grants Table](../02-database/tables/premium-grants.md)
- [Trial Lifecycle](trial-lifecycle.md)
- [Stripe](../05-integrations/stripe.md)

Mobile course-purchase analytics are informational only: `runner course checkout started` records store initiation, while `runner course purchase verified` is emitted solely after the authenticated server confirms the plan unlock. Neither creates access or substitutes for the database entitlement ledger. Public race context can accompany these events, but no personal plan contents or transaction identifiers are tracked.

## Admin runner profile (2026-11-23)

The Accès tab of the admin runner profile (`GET /api/admin/users/[id]`, `lib/admin-runner-profile.ts`, pure and tested) shows the resolution order above read-only: subscription (`active` / `trialing` with a future or missing period end), legacy trial, then grants. Every `premium_grants` row is listed (active, scheduled or ended: explicit `ends_at`, else start + `initial_duration_days`). « Accorder Premium » (POST), « Modifier » (PATCH: start, duration, reason of a running or scheduled grant) and « Révoquer » (DELETE = `ends_at` now) call the unchanged `/api/admin/premium`. Course unlocks and support purchases are listed as purchases and never shown as Premium.

Terms of Use label (2026-11-29): the profile and the Premium modal show « Conditions d'utilisation (EULA) » on iOS only, where the link opens Apple's standard EULA, and « Conditions d'utilisation » elsewhere (`resolveTermsOfUseLabel`).
