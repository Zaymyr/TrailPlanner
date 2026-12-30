---
# Startup update screen (2026-12-28): the root layout shows the update steps, limits the check to 2.5 s and lets the runner skip a long download (see mobile-app.md); the contact sync is unchanged.
title: Resend Integration
# GPX D+/D- recompute (2026-12-21): /admin/system/maintenance gains « Recalculer le D+/D- des GPX » (MaintenancePanel `GpxElevationCard`) on `POST /api/admin/race-catalog/gpx-elevation-recompute` (lib/gpx-elevation-recompute.ts): dry run then real run by batches of 20 races ordered by id, re-parses each private `race-gpx` object with `parseGpx` and patches only `elevation_gain_m` / `elevation_loss_m` when they differ by 1 m or more; real runs are audited (`maintenance.gpx-elevation-recompute`) with previous values; frozen Livret versions and saved plans are untouched.
scope: integration
last_verified: 2026-12-21
# First-launch language (2026-12-27): the root layout's language screen does not change contact sync or consent; the consent popup still follows Google / Apple sign-ups.
ai_priority: medium
related_files:
  - apps/web/lib/admin-messages.ts
  - apps/web/lib/admin-messages-server.ts
  - apps/web/lib/feedback-surveys.ts
  - package.json
  - apps/web/package.json
  - emails/resend/production-launch.html
  - emails/resend/production-launch.txt
  - apps/web/public/landing/mobile-app-plan-screen.jpeg
  - apps/web/lib/resend.ts
  - apps/web/lib/resend.test.ts
  - apps/web/lib/admin-user-notifications.ts
  - apps/web/app/api/admin/race-requests/route.ts
  - apps/web/app/api/admin/race-requests/route.test.ts
  - apps/web/app/api/admin/user-notifications/route.ts
  - apps/web/app/api/admin/user-notifications/route.test.ts
  - apps/web/app/api/resend/contact/route.ts
  - apps/web/app/api/resend/contact/route.test.ts
  - apps/web/app/api/admin/resend/sync/route.ts
  - apps/web/app/api/admin/resend/sync/route.test.ts
  - apps/web/app/hooks/useVerifiedSession.tsx
  - apps/mobile/app/_layout.tsx
  - apps/mobile/hooks/useSessionSideEffects.ts
  - apps/mobile/lib/resendContactSync.ts
  - apps/mobile/lib/resendContactSync.test.ts
  - apps/web/app/api/auth/session/route.ts
  - apps/web/lib/transactional-email-log.ts
  - apps/web/lib/transactional-email-log.test.ts
  - apps/web/app/admin/_components/system/MaintenancePanel.tsx
  - apps/web/app/admin/_components/system/maintenance-plan.ts
  - apps/web/lib/marketing-email-consent.ts
  - apps/web/app/api/account/email-consent/route.ts
related_tables:
  - user_profiles
  - user_marketing_email_consent_events
  - transactional_email_log
---

# Resend Integration

Supporter Guide sharing uses the native mobile share sheet and a downloadable organizer QR; it sends no email and does not alter Resend configuration or delivery paths.

The shared-plan follow flow adds no email, broadcast, Resend template or delivery event. Its mobile layout and workspace dependency changes are navigation/package wiring only.

## Purpose

This document records the current Resend integration in the repo. Resend is used to sync Supabase Auth users into Resend Contacts through an admin bulk route and a per-user authenticated route, and to send transactional notifications for organizer assignment and optional admin-to-user messages. A static production-launch Broadcast template also lives in the repo.

## Key Concepts

- Resend: external email API provider.
- Resend Contacts: global contacts database used by Resend Broadcasts, Segments, and Topics.
- Resend Broadcasts: marketing/product emails managed from Resend, not from app runtime routes.
- Supabase Auth email: email delivery managed by Supabase Auth configuration.
- Admin sync: server-side route that reads Supabase Auth users with the service role and upserts matching Resend contacts.
- Identified-user sync: authenticated route used by web and mobile after a non-anonymous Supabase session is active.

## Current Status

The mobile runner launch announcement is local presentation only. It does not trigger Resend contact sync, email, audience updates, or another session side effect; its once-per-campaign `seen` marker remains device-local and is written when the eligible announcement is presented.

Fetching authenticated launch cohort information and showing its cosmetic badge does not broaden this boundary.

The repo has one checked-in Broadcast template and two server-side Resend Contacts sync surfaces:

- `emails/resend/production-launch.html` is a static HTML template for the Google Play production launch Broadcast. Its support ask mentions both a Google Play rating and the `@pace_your.self` Instagram account.
- `emails/resend/production-launch.txt` is the matching plain-text copy.
- `apps/web/lib/resend.ts` wraps the Resend Contacts REST API with `fetch`; no `resend` npm dependency is installed.
- Admin messages and race-request status notices may opt into a transactional Resend e-mail. Their durable in-app `user_notifications` row is created first, the notification UUID becomes the provider `Idempotency-Key`, and the delivery result is persisted as `sent`, `failed`, or `unavailable` without undoing the in-app message or race-request review. The e-mail includes escaped, accessible HTML and matching plain text. Because the inbox is currently mobile-only and no universal link is configured, it truthfully directs the recipient to the app's Notifications tab without rendering a broken web CTA. A missing recipient e-mail or server configuration is recorded as unavailable rather than treated as a successful send. Feedback survey campaigns (`lib/feedback-surveys.ts`) reuse the same per-recipient delivery path when the admin ticks e-mail, including single-user test sends; push is their default channel.
- The same REST helper sends an existing organizer account a transactional e-mail only after its direct membership assignment or reactivation succeeds. The message names the canonical event and links to `/sign-in?next=...`, whose validated internal destination is `/organizer?eventId=...`; this makes an e-mail opened in a browser without the original local session authenticate before entering the selected event. Newly created accounts receive the Supabase invitation instead and do not receive this second message. Its checked-in HTML reuses the production-launch visual language (logo, beige canvas, bordered white card, green responsive CTA, and fallback URL) while remaining a transactional message without a marketing unsubscribe link or a Resend Dashboard template dependency. Since 2026-12-17 it also carries a « Voir le livret comme vos coureurs » block with the Google Play (`ANDROID_APP_STORE_URL`) and App Store (`PUBLIC_IOS_APP_STORE_URL`) links from `lib/app-store.ts`, in the HTML and text versions, so a newly attached organizer knows where to install the app. The Supabase invitation sent to brand-new accounts is a Supabase Dashboard template and is not covered by this change.
- The web package also contains `tus-js-client` for Organizer Storage uploads, server-only `pdf-lib` for invoice PDFs, and server-only `sharp` for public thumbnail normalization; all are unrelated to Resend, which remains a direct REST integration without the Resend SDK.
- The web package's route-local `mapbox-gl` dependency powers only the admin 3D viewer, the server-only `@anthropic-ai/sdk` dependency only writes its narration, and `mediabunny` / `html-to-image` only export its MP4; none changes Resend Contacts, Broadcasts or transactional delivery.
- The Testing Library and jsdom packages added for the admin 3D animation UI are development-only; they do not enter Resend routes, provider payloads, or the deployed e-mail integration.
- The root npm version is pinned for reliable Turbo/CI workspace discovery. Its `docs:check` and `verify` quality gates do not add a Resend SDK or change the REST contract.
- `apps/web/app/api/resend/contact/route.ts` exposes `POST /api/resend/contact` for the current authenticated user.
- Since lot 3 of the admin console (2026-11-23), every transactional send (`sendTransactionalEmail`, `sendOrganizerAssignmentEmail`, `sendAdminUserNotificationEmail`) is journaled in [`transactional_email_log`](../02-database/tables/transactional-email-log.md) by `recordTransactionalEmail` (`lib/transactional-email-log.ts`): date, category, `sent` / `skipped` (no configuration) / `failed`, HTTP code, a 300-character message and the masked recipient (`fa***@gmail.com`), never the subject, body or full address. The category is the new optional `category` argument of `sendTransactionalEmail`, else the idempotency key without its ids (`flyover/paid/<id>` → `flyover/paid`, `organizer-demo/admin/<id>` → `organizer-demo/admin`; a key without `/` → `transactional`); the two dedicated senders use `organizer-assignment` and `admin-user-notification`. The write is best-effort (2.5 s timeout, errors logged and swallowed): it never changes the send result; a network error of Resend is journaled as `failed` and rethrown as before. Rows are purged after 90 days (pg_cron `transactional-email-log-purge`). The journal feeds the « E-mails (Resend) » health line of the admin dashboard and the Resend card of `/admin/system/integrations`.
- `/admin/system/maintenance` gives the admin bulk sync a screen: a dry run by 10 pages of 100 users, then, after a confirmation that states the number of contacts, the real sync page by page (`maxPages: 1`), waiting out the route's `429` (4 calls per minute) before retrying the same page. The route contract is unchanged.
- `apps/web/app/api/resend/contact/route.test.ts` covers anonymous-user skipping, identified-user syncing (stored consent mirrored, unreadable profile = no consent), and Resend failure handling.

## Marketing e-mail consent (2026-12-17)

Every Resend subscription state follows the opt-in consent stored on `user_profiles.marketing_email_opt_in` (migration `20261217140000`, see [user_profiles](../02-database/tables/user-profiles.md)). No consent means `unsubscribed: true`.

- Consent is given by the sign-up checkbox (web and mobile, unchecked by default), the toggle in the profile (web `/profile`, mobile Profile > Settings) or the one-time popup « Les promos et bons plans, direct dans ta boîte mail ? » (web dialog `components/email-consent/EmailConsentPrompt.tsx`, mobile sheet `components/account/EmailConsentPromptSheet.tsx`, both in the root layout), and withdrawn by the toggle. The popup opens 4 s after load for identified accounts with `prompted: false` (never asked); « Non merci » is saved and closes it for good, « Plus tard » only hides it until the next browser session / app launch.
- `GET`/`PUT /api/account/email-consent` (`apps/web/app/api/account/email-consent/route.ts`, helpers in `apps/web/lib/marketing-email-consent.ts`) reads and writes the caller's consent under RLS, then aligns Resend with `explicit: true`: it is the **only** path that re-subscribes a contact (`unsubscribed: false` on update). Anonymous callers get "no consent" on `GET` and `403` on `PUT`. A Resend failure is logged and does not undo the saved consent.
- Passive syncs (the per-user session route and the admin bulk sync) create a contact with `unsubscribed = !consent`, but on an **existing** contact they only ever send `unsubscribed: true` (no consent) and otherwise omit the field (`upsertResendContact(..., { updateUnsubscribed: false })`), so a contact who used a Resend unsubscribe link is never re-subscribed by a session start.
- A Resend-side unsubscribe is **not** written back to `user_profiles` yet (no webhook). Until then, sending to a segment must rely on Resend's own subscription state, which already excludes those contacts.
- `apps/web/app/api/admin/resend/sync/route.ts` exposes `POST /api/admin/resend/sync`.
- `apps/web/app/api/admin/resend/sync/route.test.ts` covers dry-run, create, and duplicate-update behavior.

The per-user contact route:

- requires a valid Supabase bearer access token;
- skips anonymous users and users without an email;
- rate-limits by Supabase user id;
- upserts the Resend contact without custom properties;
- reads the caller's `marketing_email_opt_in` with the caller's token and mirrors it (passive sync: see the consent section above);
- is called by `apps/web/app/hooks/useVerifiedSession.tsx` after web session verification;
  verification on tab focus/visibility is skipped when the last success is under five minutes old, so contact sync is attempted on load and on genuine re-verifications only;
- runs independently from the background entitlement refresh and does not extend the verified-session loading state;
- is called by `apps/mobile/lib/resendContactSync.ts` from `apps/mobile/hooks/useSessionSideEffects.ts` after a mobile non-anonymous session is active.
- stores its successful mobile idempotency marker under a SecureStore-safe key made from the user id and a SHA-256 digest of the normalized email; an email change therefore triggers a new sync without putting the address itself in the key.

`apps/mobile/app/_layout.tsx` also owns navigation-shell route options, including hiding the bottom tab bar during required onboarding and the light-system/dark-status-bar presentation. Keep those device presentation changes independent from the Resend sync trigger.
Its returning-plan store-review check is another independent client-side presentation effect: it sends no e-mail, changes no contact subscription, and must never be coupled to Resend configuration or delivery success.
Its normal post-auth destination is the Courses catalog, or the screen a stored account intent resumes (plan creation, Premium in the profile); changing that destination must not move or delay the identified-user contact sync.
It also mounts the branded guest account sheet (`GuestAccountSheetHost`). Opening or closing that sheet sends no e-mail and starts no contact sync: a guest is synced to Resend only once sign-up or sign-in produces a non-anonymous session, through the same `useSessionSideEffects` path.
The same layout marks owner/admin PostHog identities as internal, but that analytics classification remains independent from Resend contact eligibility and subscription state.

The admin bulk sync route:

- requires an admin bearer token;
- authorizes admin users through trusted Supabase `app_metadata` role/roles via `isAdminUser`;
- uses `SUPABASE_SERVICE_ROLE_KEY` server-side to page through `/auth/v1/admin/users`;
- reads `user_profiles.full_name` and `marketing_email_opt_in` with the service role to populate contact names and the subscription state (`summary.contactsOptedIn` counts consenting users);
- upserts Resend contacts through the `/contacts` API;
- supports dry-runs and bounded pagination.

Request options:

```json
{
  "dryRun": true,
  "startPage": 1,
  "pageSize": 100,
  "maxPages": 5,
  "includeAnonymous": false,
  "includeProperties": false,
  "resendRequestDelayMs": 250
}
```

The former `defaultUnsubscribed` option was removed on 2026-12-17 (ignored if sent): the subscription state now comes from each user's stored consent.

`includeProperties` defaults to `false` because Resend rejects unknown custom properties with `422 One or more properties do not exist`. If properties are enabled and Resend rejects them, the route retries that contact without properties and counts it in `summary.propertiesDropped`.

`resendRequestDelayMs` defaults to `250` to stay under Resend's request rate limits. Use `startPage`, `pageSize`, and `maxPages` to run smaller batches when a deployment has a short function timeout.

The app still has:

- Supabase Auth flows for login/signup/password-related behavior;
- no React Email templates or public/browser Resend email-sending route. Transactional sends remain inside protected server routes through the REST helper.

The production-launch template is intended for Resend Broadcasts or manual dashboard use. It references public HTTPS assets served by the web app:

- `https://pace-yourself.com/branding/logo-horizontal-v2.png`
- `https://pace-yourself.com/landing/mobile-app-plan-screen.jpeg`

Keep those image paths stable while a Broadcast is live, or update the template before sending.

For future Broadcast creation and dashboard draft updates, use [Resend Broadcasts](resend-broadcasts.md). That playbook records the REST `segment_id` field name, verified sender-domain constraint, UTF-8-safe update path, and validation checklist.

## Environment Variables

- `RESEND_API_KEY`: server-only Resend API key used by `apps/web/lib/resend.ts`.
- `RESEND_FROM`: optional transactional sender override. When absent, the app uses the account's verified `Pace Yourself <hello@mail.pace-yourself.com>` sender.
- `SUPABASE_SERVICE_ROLE_KEY` or `SUPABASE_SERVICE_ROLE`: server-only Supabase service role key used by the admin bulk route to list Auth users.

## Gotchas

- Do not expose `RESEND_API_KEY` or the Supabase service role key to client/mobile code.
- Resend Audiences are deprecated in the current Resend API navigation; use Contacts, Segments, and Topics for new sync work.
- Proof of consent is the database journal `user_marketing_email_consent_events`, not Resend. Never set a contact subscribed from anything else than `PUT /api/account/email-consent`.
- Contacts synced before 2026-12-17 were sent `unsubscribed: false` by the per-user route without any consent. Clients keep a per-device "already synced" marker, so they are not corrected by themselves: run the admin bulk sync once after the consent migration is live to unsubscribe every contact without consent.
- The authenticated web/mobile sync route is only for identified, non-anonymous users.
- The production-launch template is marketing/product-announcement copy. Use it only for contacts with the appropriate consent/subscription status and keep the `{{{RESEND_UNSUBSCRIBE_URL}}}` link.
- For French or other non-ASCII Broadcast copy, upload with UTF-8-safe tooling such as Node `JSON.stringify`; avoid Windows PowerShell `ConvertTo-Json` for long email bodies.
- Email images should be public HTTPS PNG/JPG assets or Resend CID attachments for API sends. Avoid local file paths, SVGs, and large base64 data URIs in Broadcast HTML.
- Web and mobile keep a local "already synced" marker, but Resend upsert behavior must remain idempotent because sessions can refresh or clients can retry. Mobile marker keys may contain only alphanumeric characters, `.`, `-`, and `_`.
- A login-time session update may deliberately perform a second verification after an older request. Resend contact sync remains fire-and-forget and protected by the same per-user/e-mail marker.
- Invitation password creation waits for the shared verified-session refresh before entering `/organizer`; any resulting Resend contact sync remains fire-and-forget and cannot hold that navigation or session readiness open.
- Keep web contact sync fire-and-forget after session verification; neither contact sync nor the independent entitlement refresh should delay verified-session readiness.
- Do not tie Resend contact sync to onboarding tab-bar visibility; sync still depends on an identified, non-anonymous session.
- Do not tie Resend contact sync to the route-derived status-bar style used by branded mobile root headers; that layout decision is visual only.
- Resend custom contact properties must exist in Resend before syncing them. Keep `includeProperties: false` unless those fields are created in Resend.
- Resend can return `429` during large syncs. Keep the default request delay or run batches with `startPage`/`maxPages`.
- Do not add a Resend dependency unless SDK-specific behavior is needed; current code uses REST through `fetch`.
- Keep browser-component test dependencies out of `apps/web/lib/resend.ts` and its route tests; the Resend integration remains testable in the default Node environment.
- Do not reuse the Organizer TUS upload client for email assets or contacts; Resend payloads continue through the bounded server-side REST helpers.
- Supabase Auth invitation e-mail behavior remains separate from Resend Contact syncing and the existing-account assignment notice. Never send both invitation variants for the same direct assignment.
- The e-mail journal must never store content or a full address: keep `maskEmailAddress` and `truncateLogMessage` (which also masks addresses quoted in a provider message) on every write path, and never make a send wait on or fail because of the journal.
- The organizer assignment notice is best-effort after membership persistence. Log a missing configuration or delivery failure without rolling back access that was already granted.

## Related Docs

- [Auth Flows](../04-auth-and-security/auth-flows.md)
- [Resend Broadcasts](resend-broadcasts.md)
- [Session Management](../04-auth-and-security/session-management.md)
- [Infrastructure](../01-architecture/infrastructure.md)
- [RLS Policies](../02-database/rls-policies.md)

The mobile root-layout guard for unsupported development-client OTA checks is independent from Resend contact synchronization and email delivery. It neither reads Resend configuration nor changes authenticated contact-sync behavior.

The web package now also depends on `@mediabunny/aac-encoder` for the admin reel export; this integration is unaffected.

Replies to bugs and feedback (`PATCH /api/admin/feedback` with a notification) follow the same contract: the in-app row is created first by `review_app_feedback_with_notification`, then the optional e-mail and push are delivered by `deliverAdminUserNotification` with the notification UUID as idempotency key. A status change without a notification sends nothing.

A one-click close ("Clôturer") of a bug, feedback or race request changes only the status: no in-app notification, e-mail or push is created.

`sendTransactionalEmail` (2026-11-16) sends a prebuilt HTML/text e-mail with optional `reply_to` and idempotency key, returning `sent` / `skipped` (missing configuration) / `failed`. It is used by organizer demo requests: a team notification (`ORGANIZER_DEMO_NOTIFY_EMAIL`, default the support mailbox) and a receipt to the organizer; visitor input is HTML-escaped.

Admin console (2026-11-23, lot 5): `GET /api/admin/user-notifications` lists the history of the admin messages (Communication › Messages & notifications, runner profile) with the requested channels and their delivery state (`email_status`, `push_status`); it never returns `email_error`, `push_error` nor the Resend id, and sends nothing. All sends still go through POST of the same route, now from one helper (`sendAdminUserNotification`) and the one dialog `AdminNotificationDialog`.

## Admin audit journal (lot 7)

`app/api/admin/race-requests/route.ts`, `app/api/admin/resend/sync/route.ts`, `app/api/admin/user-notifications/route.ts` now export their write handlers through `withAdminAudit` (`apps/web/lib/admin-audit-log.ts`): each successful or server-failed call writes one best-effort line (`race-request.status`, `maintenance.resend-sync`, `message.send`) to the admin action journal ([`admin_audit_log`](../02-database/tables/admin-audit-log.md), shown in `/admin/system/audit`). The request and response contracts, the business rules and the schema described here are unchanged.

## Session renewal at token expiry (2026-12-24)

<!-- NEEDS REVIEW: 2026-12-24 — this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

`useVerifiedSession` also checks the session one second after the access token expires, see [Session Management](../04-auth-and-security/session-management.md). No change to this document's subject.

## App reminders touch (2026-12-28)

<!-- NEEDS REVIEW: 2026-12-28 — this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

`apps/mobile/app/_layout.tsx` no longer schedules the inactivity reminder and delays the store review prompt after a race. No e-mail, template or deep link changes.

## Notification taps that start the app (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

`apps/mobile/app/_layout.tsx` delegates notification taps to `useNotificationOpen`. No e-mail, template or e-mail link changes.

## Race request link (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

« Relier » sends no e-mail. It opens the existing notification dialog afterwards, where the e-mail stays an unchecked choice of the admin.

## E-mail consent prompt and the season announcement (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

`EmailConsentPromptSheet` now also waits for the « Ma saison » popup to close (`!seasonAnnouncement.visible` in `app/_layout.tsx`). Nothing changes in what is sent.
