---
# Startup update screen (2026-12-28): the root layout shows the update steps, limits the check to 2.5 s and lets the runner skip a long download (see mobile-app.md); session bootstrap and listeners are unchanged.
title: Auth Flows
scope: auth
last_verified: 2026-12-17
# First-launch language (2026-12-27): on a first launch the root route guard waits for the language choice before creating the guest session; sign-in, conversion and callback logic are unchanged.
# Account deletion (2026-12-24): `DELETE /api/account/delete` keeps shared catalog rows without their creator and can be retried.
# Consent popup (2026-12-17): e-mail sign-ups always send `marketing_email_consent_shown: "true"` so no consent popup follows them; OAuth sign-ups see the popup once.
# Marketing e-mail consent (2026-12-17): web and mobile e-mail sign-up show an optional, unchecked consent checkbox sent as auth metadata; the per-user Resend contact route now mirrors the stored consent instead of subscribing every identified user.
# Supporter onboarding (2026-11-18): the welcome chooser asks « Je cours » / « J’accompagne un coureur » and routes to the Livret coureur or the Livret supporter; a new `supporter` tour (status `user_profiles.supporter_onboarding_status`, migration 20261118200000) runs a spotlight tour on the Livret supporter.
# Welcome onboarding cleanup (2026-11-18): the onboarding route drops the intro plan offer and the Officiel badge copy; presentation only, no auth, session or callback change.
ai_priority: high
related_files:
  - apps/web/components/auth/AuthCard.tsx
  - apps/web/app/forgot-password/page.tsx
  - apps/web/app/sign-in/page.tsx
  - apps/web/app/sign-up/page.tsx
  - apps/web/app/auth/callback/page.tsx
  - apps/web/app/reset-password/page.tsx
  - apps/web/app/reset-password/page.test.ts
  - apps/web/app/sign-in/auth-errors.test.ts
  - apps/web/app/api/auth/signin/route.ts
  - apps/web/app/api/auth/password-reset-request/route.ts
  - apps/web/app/api/auth/password-reset-request/route.test.ts
  - apps/web/app/api/auth/password-update/route.ts
  - apps/web/app/api/auth/session/route.ts
  - apps/web/app/api/account/delete/route.ts
  - apps/web/app/api/account/delete/route.test.ts
  - apps/web/app/api/account/merge-guest/route.ts
  - apps/web/app/api/account/merge-guest/route.test.ts
  - apps/web/lib/guest-merge.ts
  - apps/web/app/api/resend/contact/route.ts
  - apps/web/app/hooks/useVerifiedSession.tsx
  - apps/web/lib/entitlements-client.ts
  - apps/web/lib/auth-storage.ts
  - apps/web/lib/auth-errors.ts
  - apps/web/lib/oauth.ts
  - apps/web/lib/organizer-acquisition.ts
  - apps/web/lib/organizer-acquisition.test.ts
  - apps/web/lib/supabase.ts
  - apps/mobile/app/_layout.tsx
  - apps/mobile/hooks/useSessionSideEffects.ts
  - apps/mobile/app/(app)/onboarding.tsx
  - apps/mobile/app/(auth)/login.tsx
  - apps/mobile/app/(auth)/signup.tsx
  - apps/mobile/hooks/useAppleAuth.ts
  - apps/mobile/hooks/useGoogleAuth.ts
  - apps/mobile/hooks/useGuestAccountPrompt.ts
  - apps/mobile/lib/guestAccountPrompt.ts
  - apps/mobile/lib/guestAccountPrompt.test.ts
  - apps/mobile/lib/authIntent.ts
  - apps/mobile/lib/authIntentAbandon.ts
  - apps/mobile/lib/authIntentAbandon.test.ts
  - apps/mobile/app/(auth)/_layout.tsx
  - apps/mobile/lib/onboardingGate.test.ts
  - apps/mobile/components/account/GuestAccountSheet.tsx
  - apps/mobile/components/account/AuthScreenHeader.tsx
  - apps/mobile/components/account/PasswordField.tsx
  - apps/mobile/app/auth/callback.tsx
  - apps/mobile/hooks/useProfileScreen.ts
  - apps/mobile/hooks/profileScreenHelpers.ts
  - apps/mobile/lib/onboardingGate.ts
  - apps/mobile/lib/offlineCache.ts
  - apps/mobile/lib/runnerPlanIntent.ts
  - apps/mobile/lib/runnerPlanIntent.test.ts
  - apps/mobile/lib/resendContactSync.ts
  - apps/mobile/lib/resendContactSync.test.ts
  - apps/mobile/lib/trial.ts
related_tables:
  - user_profiles
  - user_notifications
---

# Auth Flows

When an anonymous session opens `/share/plan/<token>`, following still requires an identified account. The app keeps only the pending route in memory, sends the user through the existing login flow, and consumes that route after `SIGNED_IN`; it does not persist or send the raw token to analytics.
Runner return paths may target `/race-planner?catalogRaceId=<uuid>` or `/premium?planId=<uuid>` only after strict normalization. Sign-up, sign-in, OAuth and e-mail callback preserve that normalized path; a TTL-bound localStorage copy protects the course context when confirmation opens in another tab.

## Runner plan creation and billing access

The runner launch announcement uses cached `getSession()` identity and a user-scoped launch-information fetch from the root layout, but installs no new Auth listener. Its local once-per-campaign `seen` preference is presentation state, not an access decision. Existing trials and grants retain their recorded dates; the announcement makes no profile or Auth write.

Launch information is fetched by a user-scoped mobile hook only after a cached authenticated session is known and refreshes on foreground at most every ten minutes. It exposes cohort/badge state, not a new authorization source; failures do not grant access.

Guests may browse catalog data but cannot create a runner plan. Plan creation requires a non-anonymous account and the runner profile defaults needed for generation (name, comfortable pace, water capacity and carbohydrate target; body/UTMB values remain optional). New sign-ups do not start a trial; existing trial dates remain honored unchanged. The protected plan-access API resolves global entitlement, a canonical course/edition unlock, or historical read-only detail access server-side. Admin free/premium simulation is trusted `app_metadata` plus current JWT session only.

When an anonymous account is merged into an identified account, `/api/account/merge-guest` moves its owned `user_notifications.user_id` references to the identified user before deleting the source Auth user. Notification UUIDs remain unchanged for idempotency, and `created_by` remains untouched so the original administrative actor is preserved.

## Account Deletion

<!-- NEEDS REVIEW: 2026-12-24 — only this section and its two gotchas were written for the account deletion change; the rest of this doc was not re-read, so last_verified is not bumped. -->

`DELETE /api/account/delete` (mobile Profile) verifies the bearer token, resolves what may be removed, then deletes the user's data and finally the Auth user. Tables with an `on delete cascade` foreign key to `auth.users` or `user_profiles` follow the Auth deletion.

| Data | Outcome |
|---|---|
| Plans and their GPX files, `race_requests`, profile | Deleted |
| Private races (not live, no event, not planned by anyone else) and their GPX files | Deleted; a GPX file still used by a surviving race stays |
| Other races created by the user | Kept, `created_by` set to null |
| Live or archived products created by the user | Kept, `created_by` set to null |
| Other products created by the user | Deleted |

Every step can run again: if one fails, the route answers 500, the Auth user still exists, and a second call finishes the deletion.

## Purpose

This document explains how Pace Yourself verifies Supabase sessions and connects auth state to profile and trial behavior.

## Key Concepts

- Access token: bearer token sent to web API routes.
- Refresh token: token used by `/api/auth/session` to refresh an invalid access token.
- Verified session: client session state after server validation.
- Anonymous user: Supabase user whose app metadata provider is `anonymous`.

## Web Session Verification

`apps/web/app/hooks/useVerifiedSession.tsx` loads stored tokens and calls `apps/web/app/api/auth/session/route.ts`.

The route:

1. Reads the bearer access token.
2. Validates the token through Supabase Auth `/auth/v1/user`.
3. Attempts refresh when access token verification fails and a refresh token is present.
4. Calls `ensureTrialStatus` for the resolved user.
5. Returns normalized user/session data.
6. Sets HTTP-only auth cookies.

After a web session is verified, `useVerifiedSession` exposes the verified session immediately and refreshes premium entitlements in the background through their separate loading state. It also calls `POST /api/resend/contact` once per `userId + email` browser storage marker. That route re-validates the bearer token, skips anonymous users, and only syncs identified users into Resend Contacts.

A session-update event raised while a previous verification is still running queues one verification from the latest stored tokens. The older response cannot clear or overwrite those newer tokens. Browser verification aborts after 10 seconds so an unreachable session endpoint cannot hold the global loading state indefinitely. Password sign-in can therefore navigate directly to `/organizers` without requiring a browser reload to expose the authenticated creation form.

## Web Password Sign-In Errors

`apps/web/app/api/auth/signin/route.ts` converts Supabase password-sign-in failures into a small, stable error-code contract instead of forwarding provider messages. `apps/web/app/sign-in/page.tsx` maps `invalid_credentials` to the active locale and uses the localized generic sign-in error for every other failure. The invalid-credentials wording must stay generic about whether the email address exists.

## Web Auth Pages Presentation (2026-11-23)

`/sign-in`, `/sign-up`, `/forgot-password`, `/reset-password` and `/auth/callback` share `components/auth/AuthCard.tsx`: a `max-w-md` card on light tokens, `OAuthButtons`, `AuthDivider`, readable `AuthError` (semantic danger) / `AuthSuccess` (brand) messages, `AuthNotice` for a blocking state (invalid reset link, failed OAuth return) and `AuthTextLink`. `OAuthButtons` carries the standard decorative brand marks (inline SVG, `aria-hidden`): the Google "G" in its colours on the light button and the Apple glyph in the dark button's text colour. Every string comes from `t.auth` (the former English OAuth labels of `/sign-up`, the OAuth start errors and the whole callback copy, now `t.auth.callback`). Sign-in links to sign-up and back; the link carries `?next=` only when the current URL has an explicit one, read after mount so both pages stay prerendered. Behaviour, endpoints, return-path validation and analytics are unchanged; the callback still shows a provider `error_description` as-is when present.

## Marketing E-mail Consent at Sign-Up (2026-12-17)

`/sign-up` and the mobile signup screen show an optional checkbox, unchecked by default, under the password fields (« J’accepte de recevoir par e-mail les nouveautés de Pace Yourself et ses nouveaux partenariats… »). Checked, the web form sends `marketingEmailOptIn: true` to `/api/auth/signup`, which adds `marketing_email_opt_in: "true"` and `marketing_email_consent_source: "web_signup"` to the Supabase sign-up `data`; mobile adds the same keys with `mobile_signup` (`signupConsentMetadata`). `handle_new_user_profile` turns them into the profile consent, dated by the database. A mobile guest upgrading through `beginAnonymousEmailUpgrade` already has a profile, so the consent is upserted on it directly. Google and Apple sign-ups carry no consent. Unchecked, the account starts without consent. Both e-mail forms always send `marketing_email_consent_shown: "true"`, which sets `marketing_email_prompted_at`: the question was asked, so the one-time consent popup (web dialog, mobile sheet in the root layout) is only shown to accounts never asked, such as Google / Apple sign-ups and accounts created before 2026-12-17. See [user_profiles](../02-database/tables/user-profiles.md).

The session-time Resend contact sync (`POST /api/resend/contact`) is unchanged in timing but now reads the caller's consent and never subscribes a contact on its own ([Resend](../05-integrations/resend.md)).

## Web Return Destinations

The organizer acquisition flow may send `next=/organizers` (event creation) or `next=/organizer` (the authenticated dashboard) through password sign-in, immediate sign-up, or the OAuth callback. `apps/web/lib/organizer-acquisition.ts` accepts only these exact internal pathnames. It retains only the five supported UTM parameters for `/organizers`; for `/organizer`, it retains only one syntactically valid UUID `eventId` so an existing-account assignment e-mail can authenticate first and return to the selected event. It falls back to `/race-planner` for missing, external, protocol-relative, backslash-based, malformed, or unsupported destinations. OAuth providers receive the validated destination nested in the existing `/auth/callback` URL; the callback validates it again before navigation. The `/sign-in` and `/sign-up` pages read `next` from the current URL at action time through `readCurrentReturnPath()` (same validation), so both pages stay statically prerendered.

An admin-created organizer account follows the Supabase invitation flow rather than receiving an application-generated password. The protected admin route passes `/reset-password` through GoTrue's `redirect_to` query parameter and includes the canonical race name as `user_metadata.event_name` (`{{ .Data.event_name }}` in the Supabase invite template). That metadata is display-only and must never authorize access. The password page accepts both `invite` and `recovery` token fragments, updates the password through the anon-key server route, rejects an unsuccessful session response, persists the verified tokens, then waits for the shared session provider to verify that exact stored session before using client-side navigation. When either kind of link is missing, invalid, or expired, the page exposes a prominent action to the existing public password-recovery form; that form collects the address again and lets Supabase Auth send a fresh recovery e-mail without revealing whether the account exists. The recovery API passes `/reset-password` in GoTrue's `redirect_to` query parameter while keeping only the e-mail address in the JSON body, so `{{ .ConfirmationURL }}` returns to the password page instead of falling back to the configured Site URL. An invite flow opens `/organizer`; ordinary password recovery returns to `/race-planner`. The organizer membership is created before the e-mail is sent, so the first verified dashboard load is already authorized without depending on a full-page reload.

## Mobile Auth

When a guest starts a plan, `plan/new` stores what the guest wanted with `authIntent.ts` (`rememberAuthIntent({ kind: 'plan', raceId })`, key `pace.authIntent.v1`, 24-hour TTL, device only) before showing the account wall. `getPostAuthRoute` in `onboardingGate.ts` is the single resume point. For a non-anonymous session it reads the pending intent without clearing it and returns `authIntentDestination(intent)` (plan: `/(app)/plan/new?catalogRaceId=<id>&onboarding=plan`; premium: `/(app)/profile?tab=settings&resume=premium`; favorite: the catalog), so the route guard and the auth callback, which can both run for one sign-in, agree on the destination. The destination consumes the intent once on arrival: `plan/new` clears a `plan` intent when an identified session opens it, and the Profile screen clears a `premium` intent as soon as it opens with `resume=premium` for a non-anonymous session (`lib/premiumIntentArrival.ts`), before billing is ready; relaunching the purchase stays a separate step driven by the screen. A `favorite` intent has no consuming screen, so the gate clears it itself. `auth intent resumed` is reported once per intent. A guest session never reads the intent. `shouldOpenOnboarding` stays quiet while an intent is pending and for 30 minutes after the gate resumed one, so the welcome onboarding does not replace the resumed screen. The legacy `runner.pendingRace` key (`runnerPlanIntent.ts`, no longer written) is read once by the gate, turned into a `plan` intent when no current intent exists, and cleared. E-mail with password and Google reach `getPostAuthRoute` through the root route guard (`(auth)` group with a non-anonymous session), the confirmation link through `app/auth/callback.tsx`. The intent is also cleared when the runner abandons the sign-up: leaving the `(auth)` screens (back, close) without an identified session removes it (`lib/authIntentAbandon.ts`, run from the `(auth)` layout on unmount), so an account created hours later from another entry does not open the store sheet or `plan/new` by itself. The exception is a sign-up that reached the « check your mailbox » state (`markAwaitingEmailConfirmation`): the confirmation link can arrive later through `app/auth/callback.tsx`, so the intent is kept until it expires or is resumed. An intent never authorizes a write; the server and database still require the identified owner and planning defaults, and the guided Plan completion remains tied to the successful insert.

The account wall is a branded bottom sheet (`components/account/GuestAccountSheet.tsx`) hosted once in the root layout; screens open it through `useGuestAccountPrompt` (`{ source, title, message, onDismiss? }`). « Créer mon compte » and « J'ai déjà un compte » close it and push the signup or login screen. « Plus tard », the hardware back button and the backdrop close it once and run `onDismiss`. Plan creation then clears its own `plan` intent and leaves `plan/new` through `resolveGuestPromptExit` (the RaceBook section that opened it when known, else back, else the catalog); the header back button and the hardware back button of `plan/new` use the same exit. A guest never sees the plan form: `plan/new` keeps its loading screen with the race name under the sheet.

Guest conversion keeps the same Supabase user for an e-mail upgrade (`updateUser`, finalized by the confirmation link) and for a Google or Apple `linkIdentity`, so owned rows and `racebook_gear_checks` stay with the account. Only when the identity already belongs to another account does the `merge-guest` fallback run; it moves the tables listed in `apps/web/lib/guest-merge.ts`, which do not include gear checks or race favorites.

The authenticated onboarding catalog accepts source-backed formats whose D+ is still unpublished. It shows the missing value explicitly and does not allow that format to start plan calculation until the elevation is supplied; this does not alter authentication or onboarding-gate state.

`apps/mobile/app/_layout.tsx` listens to Supabase auth state. On active sessions it:

- stores session state;
- initializes trial status;
- handles guest merge/conversion flows;
- identifies analytics users when applicable;
- marks the owner email and trusted `app_metadata` admins as PostHog internal/test users;
- registers push tokens after session is active;
- syncs identified, non-anonymous users to Resend through the web API bridge.

After launch and onboarding overlays have cleared, the same authenticated shell may perform one owner-scoped `race_plans` existence read per active cycle to decide whether a returning identified user is eligible for the native store-review request. This read uses the ordinary authenticated Supabase client and RLS, skips anonymous sessions, and grants no access or entitlement.

The root keeps auth navigation and analytics identity. `useSessionSideEffects` encapsulates only idempotent trial, Resend, and pending account/guest conversion maintenance.

Mobile account entry points live in `apps/mobile/app/(auth)/login.tsx`, `apps/mobile/app/(auth)/signup.tsx`, and the guest onboarding account choice in `apps/mobile/app/(app)/onboarding.tsx`.
Guest-only feature gates reuse `apps/mobile/hooks/useGuestAccountPrompt.ts`, which opens the branded account sheet described above. It presents separate account-creation and existing-account sign-in choices, then routes through those same auth screens so guest conversion/merge behavior remains centralized. Only the plan-creation gate (`plan/new`, source `plan_creation`) invokes it, before any persistence; a guest heart tap no longer opens it, because guest favorites stay on the device and sync to the account once the guest signs up or signs in.
The onboarding route injects the guest account controls into its extracted presentational overview component. Apple/Google callbacks, loading state, guest continuation, and auth errors remain owned by the route so the component split does not create a second authentication lifecycle. The first-run chooser no longer has presentation panels: choosing a role card goes straight to the guided catalog, and the onboarding statuses are written exactly as before.
The password-login inputs and submit action expose stable `auth-login-*` test ids and localized accessibility labels. The Maestro UX journey uses those hooks so translations can change without breaking authentication tests. Credentials enter the process through ignored local environment files or secret EAS `preview` variables; they are never embedded in the app bundle or flow YAML.
Login and signup use the shared `Field`, `ActionButton`, and featured `TopoCard`
primitives, including the signup confirmation surface. This is presentation-only:
password/social handlers, guest merge preparation or conversion, session
ownership, stable login test ids, and localized accessibility labels remain on
their routes. Both screens use the same scrollable keyboard-avoidance layout,
so account actions remain reachable when the iOS keyboard is open or Dynamic
Type enlarges the form. Their content starts near the top instead of vertically
centering a long guest notice, and the social-auth separator is localized.
A compact `AuthScreenHeader` (back blade, brand line, screen heading) replaces the former brand hero; the back blade appears when the stack can go back or a session exists, and opens Courses when there is no history. Google (then Apple, iOS only) comes before the e-mail form. Fields carry visible labels and `autoComplete`/`textContentType` hints; the password uses `PasswordField` (show / hide toggle) and the signup form states the full rule under it. For a guest, the signup notice says the viewed races and gear checks stay with a new account, followed by the login notice (an existing account replaces the guest session), because a Google or Apple identity that already has an account goes through the guest merge, which does not move gear checks; the login screen shows only the second sentence. After an e-mail signup or guest e-mail upgrade that leaves no identified session (confirmation required), the confirmation surface asks the runner to check their inbox; an identified session is routed by the root guard instead. Both screens set dark status-bar icons.
The session shell resolves required onboarding before navigation; otherwise it opens the Courses catalog directly and does not preload the Plans screen. When the post-auth profile read fails with a transport error (offline launch), `getPostAuthRoute` opens Plans instead, where the device copies of plans and RaceBooks are reachable.

Offline launch (2026-11-18): when the access token has expired and its refresh fails for lack of network, supabase-js reports no session while the refresh token stays stored. The root layout then keeps the persisted session read from the Supabase storage key (`readStoredAuthSession` in `apps/mobile/lib/offlineCache.ts`) instead of bootstrapping a guest session or redirecting to login, and ignores a null `INITIAL_SESSION` event. This session is used for routing and to read user-scoped device copies and cached plan capabilities only; it authorizes nothing server-side, and the first successful refresh replaces it through the ordinary `TOKEN_REFRESHED` event. `SIGNED_OUT` purges every device copy. See [Mobile offline access](../03-business-rules/mobile-offline-access.md).
The Profile root may retry its own `getSession()` plus `user_profiles` bootstrap after a recoverable read failure. That retry reuses the existing session and does not create a second auth listener, navigation gate, guest conversion, or onboarding lifecycle.
Profile dirty-state retention, its single save dock, and native birth-date entry remain local form presentation. Changing Profile sub-tabs or root tabs does not write, discard, or create a session; only the existing explicit save path persists the normalized ISO date and validated fields.

The Profile admin access selector sends the current bearer token to the protected web API and never changes Auth metadata. A missing/expired admin session or an API deployment that does not yet expose the selector route produces a localized actionable message instead of silently changing local access state.

Non-auth onboarding steps, such as the extracted race/catalog and nutrition-product presentation components, must not add separate session side effects; their callbacks remain owned by the onboarding route, while session, analytics identity, push registration, and Resend sync behavior stay in `_layout.tsx` or the existing dedicated helpers.
The onboarding race chooser inner-filters event formats to `races.is_live = true`. This visibility filter is catalog behavior only and must not add a new authentication/session side effect.
`apps/mobile/lib/onboardingGate.ts` decides whether the initial chooser or an in-progress tour should reopen after auth. Three durable owner-scoped statuses distinguish Plan, RaceBook and the Livret supporter tour (`supporter_onboarding_status`). The gate shows the chooser only while all three are untouched, resumes a `supporter` stage on the Livret supporter (`?onboarding=supporter`), resumes a stored in-progress stage on cold start, and otherwise opens Courses. The status migration marks Plan completed for existing profiles while leaving RaceBook pending; profiles created afterward start with both tours pending.
When onboarding does reopen for an identified user, `apps/mobile/app/(app)/onboarding.tsx` should hydrate existing `user_profiles` values and favorite products before the runner edits anything, so revisits do not appear empty or overwrite stored profile defaults unintentionally.
The Plan setup route hides the bottom tab bar. Once a tour reaches Courses, Nutrition, Plan, or RaceBook, the real route and ordinary tab navigation remain available with a contextual guide. Skipping persists that tour as `skipped`; dismissing the initial chooser skips all three. While the supporter column is missing (the PR development build reads the production database before the migration is applied), status reads fall back to the two runner columns and the supporter status is kept on the device; no auth or session behavior changes. Neither action is treated as completion.

Social sign-in is split into hooks:

- `apps/mobile/hooks/useAppleAuth.ts` dynamically loads `expo-apple-authentication` on iOS, requests name and email scopes, signs in or links the Apple identity with Supabase ID-token auth, hashes the Apple nonce challenge with `expo-crypto` while passing the raw nonce to Supabase for verification, preserves the guest-merge fallback when anonymous identity linking reports an already-linked or already-existing account, stores the Apple full name when Apple returns it, and initializes trial status.
- `apps/mobile/hooks/useGoogleAuth.ts` exposes Google only on Android. It uses native Google Sign-In when the native client configuration is complete, and non-cancel native failures can fall back to browser OAuth.

Mobile social auth is platform-specific: iOS account surfaces show Sign in with Apple, while Android account surfaces show Google. If Google is ever reintroduced on iOS, Sign in with Apple must remain available as the equivalent privacy-preserving option required by App Store Guideline 4.8.

## Admin Detection

`apps/web/lib/supabase.ts` normalizes admin role from:

- `app_metadata.role`
- `app_metadata.roles`
- normalized `roles` array
- fallback user role shape returned by the helper

Do not use `user_metadata` for new authorization decisions.

Mobile Profile admin/debug presentation follows the same boundary: it accepts only `app_metadata.role` and `app_metadata.roles`. It does not fall back to the user-editable `user_metadata.role` field.

## Gotchas

- `races.created_by` has no `on delete` action: any race still pointing to the user blocks `auth.admin.deleteUser`. A new table that references `auth.users` needs an explicit `on delete` action, or a step in the account deletion route.
- When a table is dropped, search the service-role routes for its name: PostgREST only reports a missing table at runtime.
- Plan onboarding now selects an existing catalog format only; it no longer creates a private race from a GPX, and this removal does not change session conversion or onboarding-status persistence.
- Token storage exists in browser localStorage, but session verification is server-backed.
- Session readiness does not imply that premium entitlements have finished loading; consumers that require the resolved rights must also observe `isEntitlementsLoading`.
- Do not render Supabase Auth `msg` values directly; provider messages are not localized and can expose technical details.
- Never pass an unvalidated `next` value to `router.push`, `router.replace`, or an OAuth callback URL. The sign-in ↔ sign-up cross links rebuild it with `buildAuthHref(readCurrentReturnPath())`, never from the raw query string.
- Only `/organizer` and `/organizers` are valid organizer return destinations; do not expand this allowlist without a dedicated redirect-security review.
- Keep the Supabase invitation redirect allowlist configured for the deployed `/reset-password` URL, and pass that URL as the invite endpoint's `redirect_to` query parameter rather than a JSON-body field. If either condition is missed, Supabase falls back to the project Site URL and the invited organizer cannot reach the password-creation screen directly.
- The password-recovery `/auth/v1/recover` call also requires `redirect_to` in the query string. Putting it in the JSON body is ignored and makes `{{ .ConfirmationURL }}` return to the Site URL.
- Do not recover the invite recipient from an expired URL or expose an Auth-directory lookup. The invalid-link action must collect the address again through the existing password-recovery form, whose response remains account-enumeration safe.
- Guest accounts cannot start Stripe checkout; checkout rejects anonymous Supabase users.
- Guest feature prompts must route through the existing login/signup screens rather than implementing provider or password auth inside the gated screen.
- Trial repair runs during session verification and must stay idempotent.
- Resend contact sync is a session side effect only for identified users; anonymous sessions must continue to be skipped on both web and mobile. The mobile idempotency marker hashes the normalized email and uses only SecureStore-compatible characters.
- Do not key the mobile onboarding gate off a single nullable profile field. Returning users can have partial profiles, and reopening onboarding with empty local state risks resaving nulls over durable defaults.
- A skip action must persist the relevant per-tour status before navigation. AsyncStorage is only a resume cursor, never the durable completion source.
- Do not render Google sign-in on iOS builds; App Review devices should only see the Apple social login path.
- Analytics classification may read admin roles only from trusted `app_metadata.role` / `app_metadata.roles`, never `user_metadata`.
- For Apple ID-token auth, send Apple the hashed nonce challenge and Supabase the raw nonce. The Apple authorization code is not a provider access token for Supabase `signInWithIdToken`.
- Anonymous Apple identity linking can return existing-account wording when the Apple ID was used in an earlier review attempt; keep that path recoverable through direct Apple ID-token sign-in plus the pending guest-merge flow.
- A clean E2E install follows the real anonymous-session bootstrap before opening password login. Do not add a production auth bypass for tests; use a dedicated test account and keep test credentials out of `EXPO_PUBLIC_*` variables.
- Keep Profile fetch retry local to the screen data bootstrap; do not turn it into a new global auth-state subscription or session side effect.
- Keep admin access simulation server-verified. The mobile selector may explain an unavailable route or stale administrator session, but it must not fall back to a client-only Premium/free override.
- The app shell's route-derived light status-bar style for the four branded root headers is presentation-only; it must not become an auth gate, redirect condition, or session listener.
- Use the persisted-session fallback only after `getSession()` returned no session with a network failure (or for a null `INITIAL_SESSION`). Never apply it after `SIGNED_OUT`: the SecureStore removal is asynchronous, so reading the key right after sign-out could resurrect the old session.


## Mobile presentation

The Google fallback `ActionButton` on login and signup no longer adds its own reduced opacity while loading: the shared disabled (closed-trail) look already signals it. Auth logic is unchanged.

The onboarding Google sign-in is a secondary `ActionButton` with the Google icon and a busy state; « continue without account » is a ghost soft exit. Auth logic is unchanged.

The onboarding starts with a two-panel presentation of the Livret coureur and its five tabs before the race choice; auth and onboarding status persistence are unchanged.

The onboarding intro now tells the runner to pick a race or discover with Trail TST; no auth change.

## Related Docs

- [Session Management](session-management.md)
- [Duplicate Events Pattern](duplicate-events-pattern.md)
- [Trial Lifecycle](../03-business-rules/trial-lifecycle.md)
- [RLS Checklist](rls-checklist.md)
- [Mobile offline access](../03-business-rules/mobile-offline-access.md)

The root layout skips unsupported Expo OTA checks only for the development Android package (and ordinary development runtimes). This runtime guard does not alter session bootstrap, authentication listeners, redirects, or production update checks. A production startup check that fails for lack of network continues to the installed version instead of the blocking update-error screen; the foreground check retries later.

Livret-first navigation (2026-11-09): the onboarding tour choice now presents the RaceBook tour as the default and the plan tour as optional below it, and its copy/notification promises changed. Account choice, guest handling, session gates and redirects are unchanged; skipping the plan tour at the products step now returns to Mes courses because Nutrition is no longer a root tab.

Return paths (2026-11-16): `/organizers` and `/organizer` (with a validated event UUID) are now remembered for seven days like the runner catalog and premium returns. `/organizers` remembers its creation path for signed-out visitors, and `AuthCallbackHandler` (tokens in the URL hash, typically when Supabase falls back to the site URL) resumes the remembered destination before defaulting to `/race-planner`. Normalization and the open-redirect allow-list are unchanged.

## Web Auth Rate Limiting (2026-11-22)

`POST /api/auth/signin` and `POST /api/auth/signup` proxy Supabase Auth from Vercel, so Supabase's own per-IP limits only see Vercel egress addresses. After body validation, both routes call `enforceAuthRateLimit` (`apps/web/lib/auth-rate-limit.ts`), which applies the DB-backed `checkRateLimitAsync` twice: once per client IP (first `x-forwarded-for` entry) and once per SHA-256-hashed, lower-cased e-mail (no address is stored in the rate-limit table). A breach returns `429` with `Retry-After` and `{ code: "rate_limited", message }` (French message) before Supabase is contacted. Limits: sign-in 30 per IP and 10 per e-mail per 15 minutes; sign-up 10 per IP and 5 per e-mail per hour. They are deliberately conservative for shared networks. The sign-in and sign-up pages display the route French `message` on a `429`.

`signin` and `signup` still return `access_token` and `refresh_token` in the JSON body in addition to the httpOnly cookies: `apps/web/app/sign-in/page.tsx` and `apps/web/app/sign-up/page.tsx` persist them to browser storage through `persistSessionToStorage`. Do not remove them until that client storage is retired.

## Sign-up attribution (2026-11-22)

`/sign-up` emits `sign up started` (email submit, Google or Apple click) and `sign up completed` (account created, with `email_confirmation_pending`) carrying `source_race`, read from the `catalogRaceId` of the existing return path or the last remembered race. The return path, redirects, rate limiting and session handling are unchanged; no email or name is sent. Web runner funnel analytics (2026-11-22): see [analytics.md](../05-integrations/analytics.md#web-runner-funnel-2026-11-22).

## Sign-up unlock step (2026-11-23)

`/sign-up?next=…&intent=unlock` is opened by the planner's visitor preview when the runner clicks « Débloquer mon plan complet ». `apps/web/app/sign-up/page.tsx` reads `intent` after mount (the page stays prerendered) and only changes the `AuthCard` copy: title « Étape 1/2 : ton compte », description « Ton aperçu est gardé. Juste après : paiement unique pour débloquer tous tes ravitos, sans abonnement. » (English equivalents for the `en` locale). The parameter is presentation only: it grants nothing, is not forwarded to the auth endpoints and changes no endpoint, return-path normalization, rate limit or session handling. The unlock intent itself is stored in the local guest draft, so it survives a switch to sign-in or OAuth; the redirect to `/premium?planId=…` after the plan exists is described in [runner-monetization.md](../03-business-rules/runner-monetization.md#web-free-plan-preview-2026-11-23).

Guest account sheet (2026-11-29): the Premium price now opens the same branded sheet as the plan wall (source `premium`); its `onConvert` stores the Premium auth intent right before sign-up or sign-in opens, and closing the sheet stores nothing. The plan wall opened from a catalog event sheet returns to the catalog with that sheet reopened when dismissed (`catalogOriginHref`).

## Session renewal at token expiry (2026-12-24)

<!-- NEEDS REVIEW: 2026-12-24 — this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

`useVerifiedSession` also checks the session one second after the access token expires, see [Session Management](../04-auth-and-security/session-management.md). No change to this document's subject.

## Race results in the guest merge (2026-12-28)

<!-- NEEDS REVIEW: 2026-12-28 — this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

`/api/account/merge-guest` copies the `race_results` of the guest with `mergeGuestRaceResults` before the guest Auth user, and so its rows, are deleted. When both accounts answered for the same race, the answer of the real account is kept. Results whose race was deleted (`race_id` null) change owner directly. Test: `apps/web/lib/guest-merge.test.ts`. See [race_results](../02-database/tables/race-results.md).

## Notification taps that start the app (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

The target of a tapped notification opens only once a session exists and the runner is past sign-in and onboarding. Sign-in flows are unchanged.

## Tables moved by the guest merge (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

`nutrition_plans` left the list of tables moved from a guest to an account (0 rows ever, to be dropped later).

## Guest season (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

`/api/account/merge-guest` also moves the `user_season_races` of the guest with `mergeGuestSeasonRaces`, before the guest is deleted. When both accounts planned the same format, the row of the target account wins.

## Season announcement and the session (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

`useSeasonAnnouncement` in `app/_layout.tsx` reads the user id and `created_at` of the session already held by the root layout. It adds no Auth listener and no `getSession()` call. Guest sessions are accounts too and follow the same rule.
