---
title: Session Management
scope: auth
last_verified: 2026-12-17
# Marketing e-mail consent (2026-12-17): the post-verification Resend contact sync now mirrors `user_profiles.marketing_email_opt_in` (no consent = unsubscribed, never re-subscribes); timing and idempotency marker unchanged.
ai_priority: high
related_files:
  - apps/web/app/hooks/useVerifiedSession.tsx
  - apps/web/lib/access-token-expiry.ts
  - apps/web/lib/entitlements-client.ts
  - apps/web/lib/auth-storage.ts
  - apps/web/app/api/auth/session/route.ts
  - apps/web/app/api/resend/contact/route.ts
  - apps/web/app/api/auth/signout/route.ts
  - apps/web/lib/trial-server.ts
related_tables:
  - user_profiles
  - subscriptions
---

# Session Management

## Billing session state

Trial lookup is read-only: absence of trial dates is not a reason to write a profile row or grant access. The optional runner admin simulation is stored by current Supabase `session_id`, belongs only to an Auth-app-metadata administrator, and resets to `real` when absent. It must not be represented in user metadata, persistent entitlement records, or a client-only flag.

## Purpose

This document describes how the web app stores, verifies, refreshes, and clears user sessions. Use it before changing auth storage keys or session refresh behavior.

## Key Concepts

- Stored session: localStorage access/refresh/email values.
- Verified session context: React context consumed by web app routes/components.
- Session update event: browser event used to notify tabs/components.
- Entitlements load: premium status fetched after session verification.

## Browser Storage Keys

`apps/web/lib/auth-storage.ts` uses:

- `trailplanner.accessToken`
- `trailplanner.refreshToken`
- `trailplanner.sessionEmail`
- `trailplanner.resendContactSynced:<userId>:<email>`

Persisting a session dispatches:

- `trailplanner:session-updated`

## Refresh Triggers

`useVerifiedSession` refreshes verification on:

- initial mount;
- page visibility/focus, only when the last successful verification of the current stored token is older than five minutes (each verification costs two serverless calls: `/api/auth/session` and `/api/entitlements`);
- browser storage changes;
- `trailplanner:session-updated`;
- periodic interval around 30 minutes;
- one second after the `exp` of the current access token (`lib/access-token-expiry.ts`, read without verification, never used as an access decision): `/api/auth/session` renews a token only once it is rejected, so an open page would otherwise keep sending an expired token until the next focus or interval.

When `trailplanner:session-updated` arrives during an older verification request, the provider waits for that request and starts a fresh verification from the newly stored tokens. An older 401 or successful response is not allowed to clear or replace a newer stored access token. This prevents a successful sign-in from leaving the next organizer page in its signed-out state until a manual reload.

The in-flight promise is registered before verification work begins, including the synchronous no-token path, and is cleared only by that same promise. Each browser call to `/api/auth/session` has a 10-second abort boundary; a stalled network or server request therefore releases the loading state instead of leaving protected pages indefinitely on `Vérification de session...`. Password creation persists the server-verified invite session, awaits a queued provider refresh, and navigates only after the provider reports success.

After successful verification, the context calls `POST /api/resend/contact` for identified, non-anonymous users that have not already been marked in localStorage with `trailplanner.resendContactSynced:<userId>:<email>`. The route mirrors the user's marketing e-mail consent and never subscribes a contact by itself ([Resend](../05-integrations/resend.md)).

Successful verification sets the session loading state to ready before starting the entitlement refresh. Entitlements continue loading asynchronously and expose their own `isEntitlementsLoading` state, so authenticated surfaces that do not depend on premium rights are not held behind a second network request.

## Sign Out

Clearing a session:

- posts to `/api/auth/signout`;
- clears stored auth tokens;
- clears race planner storage;
- resets entitlements to default free state.

## Server Verification

`/api/auth/session` returns:

- user id;
- email;
- role/roles;
- anonymous status;
- access and refresh tokens when refreshed;
- trial status through `ensureTrialStatus`.

The route also sets HTTP-only cookies for web requests.

## Gotchas

- Do not read localStorage values as proof of authentication. They are input to verification.
- Session refresh can race across tabs; handlers must be idempotent.
- Never let a synchronously completed no-token refresh leave a settled promise in the in-flight slot; later `afterCurrent` refreshes would otherwise reuse it without verifying newly stored tokens.
- Keep the browser verification timeout bounded. A timeout may preserve stored tokens for a later focus/manual retry, but it must always release `isLoading`.
- Clearing planner storage on sign-out is intentional because anonymous/onboarding state can leak otherwise.
- Keep access-token and refresh-token handling synchronized with mobile/web session expectations.
- Do not use the verified-session `isLoading` flag as an entitlement-readiness signal; premium-gated consumers must observe `isEntitlementsLoading` as well.
- Resend contact sync is best-effort and must not block session verification, entitlements refresh, or sign-out cleanup.
- The organizer dashboard also replays a request once after a 401: it awaits `refresh({ afterCurrent: true })`, reads the renewed token from storage and sends the same request again (`useOrganizerSession`). No other page does.

## Related Docs

- [Auth Flows](auth-flows.md)
- [Duplicate Events Pattern](duplicate-events-pattern.md)
- [Plan Storage](../03-business-rules/plan-storage.md)
- [Trial Lifecycle](../03-business-rules/trial-lifecycle.md)
