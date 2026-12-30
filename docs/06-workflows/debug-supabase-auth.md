---
# Startup update screen (2026-12-28): the root layout shows the update steps, limits the check to 2.5 s and lets the runner skip a long download (see mobile-app.md); session bootstrap is unchanged, but a phone may run the previous version for one more session.
title: Debug Supabase Auth
scope: workflow
last_verified: 2026-12-17
# First-launch language (2026-12-27): a fresh install with no guest session yet is normal while the language screen is displayed; the session is created after the choice.
# Consent popup (2026-12-17): a consent popup that keeps reopening means `marketing_email_prompted_at` was not written: check the `PUT /api/account/email-consent` response, not the auth session.
# Marketing e-mail consent (2026-12-17): a contact that stays unsubscribed after sign-in is expected without consent; check `user_profiles.marketing_email_opt_in` and `user_marketing_email_consent_events` before debugging the sync.
ai_priority: high
related_files:
  - apps/web/app/api/auth/session/route.ts
  - apps/web/app/api/resend/contact/route.ts
  - apps/web/app/hooks/useVerifiedSession.tsx
  - apps/web/lib/entitlements-client.ts
  - apps/web/lib/supabase.ts
  - apps/web/lib/auth-storage.ts
  - apps/mobile/app/_layout.tsx
  - apps/mobile/hooks/useSessionSideEffects.ts
  - apps/mobile/lib/resendContactSync.ts
  - apps/mobile/lib/resendContactSync.test.ts
related_tables:
  - user_profiles
  - subscriptions
---

# Debug Supabase Auth

For shared-plan deep-link debugging, distinguish anonymous Supabase sessions from identified sessions: preview/follow APIs intentionally reject anonymous users, and the app resumes the pending `/share/plan/<token>` route only after identified sign-in.

## Runner access diagnostics

The launch announcement does not diagnose or repair Auth/trial state. If it is unexpectedly absent, inspect the cached-session user, authenticated launch-endpoint cohort/window projection, and local campaign/user/device `seen` preference (including migrated legacy preferences) before changing a session, trial, grant, or subscription. It must not add an Auth listener.

For cohort state, inspect the authenticated launch endpoint and cached-user-scoped launch-info hook; do not infer a badge from Auth metadata or repair it through client writes.

For a plan-access issue, first verify the bearer user owns the plan and is non-anonymous, then inspect the server access response: rollout enabled, active global entitlement, canonical plan-key unlock, and historical read-only detail are distinct outcomes. Do not repair missing trial fields. An admin test mode is valid only if the verified JWT contains a trusted app-metadata admin and the exact current `session_id` has a mode row.

## Purpose

Use this workflow when a user cannot sign in, a session is stale, trial state is wrong, or RLS behavior differs between client and server.

## Key Concepts

- Bearer token: access token passed to web API routes.
- Refresh token: token used to refresh invalid access tokens.
- Verified session: server-confirmed user state.
- RLS context: database role and JWT claims used in policy evaluation.

## Steps

1. Read [../04-auth-and-security/auth-flows.md](../04-auth-and-security/auth-flows.md).
2. Check the web session context path in `apps/web/app/hooks/useVerifiedSession.tsx`.
   Tab focus/visibility does not re-verify within five minutes of the last successful verification of the same stored token; a change made elsewhere may take up to that long to appear unless the page reloads or a session-update event fires.
3. Check `/api/auth/session` response handling in `apps/web/app/api/auth/session/route.ts`.
   If sign-in succeeds but the destination still looks signed out, verify that `trailplanner:session-updated` waits for any older in-flight refresh, that the older response cannot clear the new token, and that the provider then verifies the latest stored token.
   For an invite that remains on `Vérification de session...`, confirm the password page rejects non-200 session responses, awaits `refresh({ afterCurrent: true })`, and navigates client-side only after that refresh succeeds. In production logs, a successful password update and session endpoint followed by no second client verification indicates a redirect/hydration race rather than invalid credentials.
   For an existing-account assignment e-mail, confirm the CTA opens `/sign-in` with a URL-encoded `/organizer?eventId=<uuid>` return path. A direct Organizer visit whose verification endpoint stalls must leave the loading state after the 10-second browser timeout.
4. Distinguish verified-session readiness from the asynchronous entitlement state: `isLoading` can be false while `isEntitlementsLoading` is still true.
5. Verify whether the user is anonymous with `isAnonymousUser`.
6. Confirm `ensureTrialStatus` can read/write `user_profiles`.
7. If the issue is RLS, reproduce with authenticated JWT context or a manual SQL check.
8. If service routes work but client queries fail, inspect policies and grants.
9. If mobile differs, inspect `apps/mobile/app/_layout.tsx` for listener/navigation behavior and `apps/mobile/hooks/useSessionSideEffects.ts` for trial, Resend, and pending-conversion maintenance. A phone that is offline at launch must keep its persisted session and open `/(app)/plans` rather than redirect to login; if it does not, see `docs/03-business-rules/mobile-offline-access.md`.
   For PostHog internal-user classification, confirm admin roles come from `session.user.app_metadata.role` / `roles` and that the owner email is normalized before comparison.
10. If the issue is Resend contact sync, confirm the session is not anonymous and then inspect `POST /api/resend/contact`. On mobile, an `Invalid key provided to SecureStore` error means the local idempotency marker regressed: its key must remain the safe `resend-contact-synced.<user-id>.<sha256-email>` form and must never contain the raw address or colon separators.
11. If the symptom is only bottom-tab availability during onboarding, inspect route options in `apps/mobile/app/(app)/_layout.tsx`; that is navigation-shell configuration, not an auth/session failure.
    The saved-plan `edit` and `summary` dynamic routes intentionally hide the global bar and replace it with their contextual workspace navigation; seeing both bars is a route-option/focus-cleanup regression, not an auth failure.
12. If a completed session opens the wrong root tab, verify that `getPostAuthRoute` and the tab navigator both use `catalog`; this is routing behavior, not an auth failure. If it opens `plan/new` or `profile?resume=premium` instead, a device-local account intent (`pace.authIntent.v1`, 24 hours) is pending: the gate only reads it, and the destination screen is expected to clear it on arrival.
13. If a RaceBook cannot return to its previous screen or course search, or a header exposes a route template, inspect the nested race stack and the explicit hidden-screen options in `apps/mobile/app/(app)/_layout.tsx`; the header should use history when available and replace with Courses otherwise. These are navigation-shell issues, not session failures.
14. If login controls are obscured only with the iOS keyboard or enlarged text, inspect the login `ScrollView`/`KeyboardAvoidingView` layout; that is a presentation issue, not failed authentication.
15. If only the status-bar icon contrast changes between a branded root tab and another route, inspect the route-derived `StatusBar` style in `apps/mobile/app/_layout.tsx`; it does not indicate a session transition. Screens kept mounted by the Tabs navigator can still hold a light entry, which is why the auth screens and `plan/new` declare their own dark `StatusBar`.
16. If the native rating dialog is absent, first confirm an identified non-anonymous session, at least one owner-visible `race_plans` row, a second recorded foreground session, and an elapsed local review cooldown. Store quota suppression is not an Auth or RLS failure, and the absence of a dialog must not trigger a profile, session, or plan repair. The localized `Mes plans` / `My plans` tab and header still use the technical `plans` route and stable test id, so the copy change is not evidence of an auth or navigation change.

## Useful Searches

```bash
rg -n "onAuthStateChange|SIGNED_IN|USER_UPDATED" apps
rg -n "ensureTrialStatus|trial_ends_at|trial_started_at" apps supabase
rg -n "create policy|auth.uid|app_metadata|user_metadata" supabase/migrations
rg -n "resend/contact|syncResendContact|resendContactSynced" apps
```

## Do Not

- Do not treat localStorage tokens as proof of auth.
- Do not diagnose a still-loading entitlement request as a failed session when the verified session is already available.
- Do not query `auth.users` from client code.
- Do not use service-role success as proof that RLS is correct.
- Do not add `user_metadata` admin checks.
- Do not debug Resend contact sync from the mobile secret layer; mobile should only send the Supabase access token to the web bridge.
- Do not treat hidden onboarding tabs as proof that auth or RLS is working; verify the actual session and policy path.

## Related Docs

- [Session Management](../04-auth-and-security/session-management.md)
- [Duplicate Events Pattern](../04-auth-and-security/duplicate-events-pattern.md)
- [RLS Policies](../02-database/rls-policies.md)
- [Trial Lifecycle](../03-business-rules/trial-lifecycle.md)

An Expo development client may intentionally skip OTA update checks based on its development package identifier. Do not diagnose that expected absence as a Supabase session failure; production builds retain the normal update path and auth must still be verified independently.

## Session renewal at token expiry (2026-12-24)

<!-- NEEDS REVIEW: 2026-12-24 — this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

`useVerifiedSession` also checks the session one second after the access token expires, see [Session Management](../04-auth-and-security/session-management.md). No change to this document's subject.

## App reminders touch (2026-12-28)

<!-- NEEDS REVIEW: 2026-12-28 — this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

`apps/mobile/app/_layout.tsx` no longer schedules the inactivity reminder and reads the race dates of the plans before the store review prompt. The session bootstrap and the auth debugging steps are unchanged.

## Notification taps that start the app (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

`apps/mobile/app/_layout.tsx` waits for the session before it opens the target of a notification. The session bootstrap and the auth debugging steps are unchanged.

## Season announcement (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

If the « Ma saison » popup does not appear while debugging a session: it needs `session.user.created_at` before `SEASON_ANNOUNCEMENT_RELEASED_AT` and no `paceyourself.season-announcement.v1:<user id>` key in AsyncStorage.
