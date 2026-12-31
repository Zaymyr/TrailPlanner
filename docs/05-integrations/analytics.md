---
# Courses date scrubber (2026-12-29): the mobile catalog list gains a date handle on its right edge (`CatalogDateScrubber`) and computed row heights; new event `catalog date scrubber used`, see below.
# Startup measure (2026-12-28): `app session started` gains `startup_ms` and `update_outcome`; no new event, no personal data.
title: Analytics
# Supporter Guide structured access (2026-12-21): `SupporterGuidePayload.practical.access[]` gains optional `parkings` and `shuttleLines` (`SupporterGuideParking`, `SupporterGuideShuttleLine` in @trailplanner/shared, schemaVersion still 1, free text kept for older clients), built by `apps/web/lib/supporter-guide.ts` with the RaceBook rules (format list wins over the event list, hidden when the format switches the section off); the Livret supporter « Pratique » tab (web `SupporterGuideView.tsx`, mobile `courses/supporter-guide/[raceId].tsx` via `buildGuideAccessPresentation`) shows one block per parking and shuttle line like the RaceBook; no migration.
# Structured access display (2026-12-21): the RaceBook Accès sheet and the web Livret « Venir sur place » now render each structured parking (`access.parkings[]`) and shuttle line (`access.shuttleLines[]`) as its own block (address, capacity, free/paid, days, times incl. a lone start or end time, frequency, note, labelled Maps / booking buttons) instead of one flattened text line with raw Maps URLs; helpers `apps/mobile/lib/racebookAccessFormat.ts` and `apps/web/lib/livret-access-format.ts`; legacy free text unchanged; no schema, contract or analytics change.
scope: integration
last_verified: 2026-12-21
# First-launch language (2026-12-27): the language screen emits no event; `app session started` is sent after the choice, so its `locale` is the chosen language.
# Consent popup (2026-12-17): web and mobile consent popups send no analytics event; the answer is journaled in `user_marketing_email_consent_events` (source web_prompt / mobile_prompt).
# Mobile session replay (2026-12-17): PostHog session replay on iOS/Android through the native `posthog-react-native-session-replay` 1.6.0 module (matches posthog-react-native 4.45); `lib/posthogSessionReplay.ts` enables it only when that module is linked, so the OTA bundle stays inert on older binaries; text inputs, images and WebViews masked, the profile birth date wrapped in `PostHogMaskView`. Needs a new native binary, no runtime bump.
# Organizer field search (2026-12-17): the organizer dashboard gains « Rechercher un paramètre » (button atop the section navigation, Ctrl+K / ⌘K, the shared CommandPalette) that opens the right tab and module after the usual background save, then scrolls to, focuses and highlights the field; editor field wrappers carry `data-organizer-field` anchors (dashboard/field-anchor.ts, field-search-index.ts, field-search-reveal.ts); no data, table, RLS or contract change.
# Supporter onboarding (2026-11-18): the welcome chooser asks « Je cours » / « J’accompagne un coureur » and routes to the Livret coureur or the Livret supporter; a new `supporter` tour (status `user_profiles.supporter_onboarding_status`, migration 20261118200000) runs a spotlight tour on the Livret supporter.
# Livret supporter private preview (2026-11-18): the catalog Livret supporter entry admits active organizers of a private event (preview only); runner badge, data and contracts unchanged.
# Crew follow UX (2026-11-17): passed checkpoints collapse, confirmed passages can be corrected or undone, the crew handover is a device-local checklist, aid-station directions match supporter points by place name within 2 km, and phones without the app get an app-first gate on the public page; no column, RLS or crew_state shape change.
# Assisted legacy conversion (2026-11-15): server logs contain identifiers and block type, never source text; analytics contracts are unchanged.
# Structured runner-info phase (2026-11-15): additive start-area, briefing and key-rule objects coexist with historical strings for old mobile compatibility; equipment control checkpoints and short notes are optional runner guidance.
# Structured bib phase (2026-11-15): required and third-party document kinds are optional JSON lists rendered as runner-facing guidance; historical free text remains visible as conversion source and no persisted runner checklist is introduced.
# Structured access phase (2026-11-15): optional parking and shuttle collections use geocoded locations, bounded notes and edition-day schedules; event inheritance and historical text fallbacks remain intact, while public pages expose summaries only.
# Structured station phase (2026-11-15): optional amenities, supporter access and maximum-stop metadata remain in organizer JSON; runner surfaces prefer them while preserving legacy notes, and planner pauses only warn when they exceed the organizer limit.
# Structured cutoff phase (2026-11-15): optional day offsets make overnight and multi-day aid-station/final cutoffs deterministic; missing offsets preserve the historical clock heuristic, and relay clock columns remain text normalized client-side.
ai_priority: medium
# Organizer UI note (2026-11-13): the completion rail no longer duplicates an analytics button; analytics tracking and aggregation contracts are unchanged.
# Organizer analytics entry (2026-11-17): the organizer analytics view is opened from the header Actions menu (Statistiques), since the 2026-11-13 rail change left it unreachable; tracking and aggregation contracts are unchanged.
# Loading UI note (2026-11-13): neutral organizer skeletons emit no additional analytics events.
# Header/navigation note (2026-11-13): visual hierarchy changes emit no additional analytics events.
# Dense module note (2026-11-13): logo-grid navigation and same-place access emit no new analytics events.
# Mobile finish note (2026-11-13): collapsing Course media emits no new analytics events.
# Layout polish note (2026-11-13): organizer presentation changes (aid-station detail, format metrics row, media rail visibility, equipment status action) do not alter stored data or contracts.
# Fill-flow note (2026-11-13): organizer form ergonomics (ravito services, Enter-to-add, slot undo, sponsor ordering) do not alter stored data or contracts.
related_files:
  - apps/web/app/admin/_components/runners/RunnerProfileDrawer.tsx
  - apps/web/app/admin/_components/messaging/MessagesHistory.tsx
  - apps/web/lib/race-funnel-source.ts
  - apps/web/lib/race-funnel-source.test.ts
  - apps/web/lib/checkout-return.ts
  - apps/web/lib/checkout-return.test.ts
  - apps/web/app/checkout-return-tracker.tsx
  - apps/web/app/courses/_components/RaceFunnelTracker.tsx
  - apps/mobile/components/feedback/FeedbackSurveyForm.tsx
  - apps/web/lib/feedback-surveys.ts
  - apps/web/lib/posthog-organizer-analytics.ts
  - apps/web/lib/posthog-organizer-analytics.test.ts
  - apps/web/app/api/organizer/editions/[id]/sponsor-report/route.ts
  - apps/web/app/api/organizer/editions/[id]/analytics/route.ts
  - apps/web/app/api/organizer/editions/[id]/analytics/route.test.ts
  - apps/web/app/organizer/_components/dashboard/analytics-panel.tsx
  - apps/web/app/organizer/_components/dashboard/analytics-panel.test.ts
  - apps/web/components/ui/TimeSeriesLineChart.tsx
  - apps/web/app/admin/components/TimeSeriesLineChart.test.ts
  - apps/web/lib/posthog-config.ts
  - apps/web/lib/posthog-browser.ts
  - apps/web/lib/posthog-browser.test.ts
  - apps/web/app/posthog-provider.tsx
  - apps/web/app/analytics.tsx
  - apps/web/app/organisateurs/organizer-landing-page.tsx
  - apps/web/app/organisateurs/organizer-landing-page.test.ts
  - apps/web/lib/organizer-social-proof.ts
  - apps/web/lib/organizer-social-proof-server.ts
  - apps/web/app/api/admin/organizer-social-proofs/route.ts
  - apps/web/app/api/admin/organizer-social-proofs/route.test.ts
  - apps/web/app/admin/_components/AdminOrganizerSocialProofsTab.tsx
  - apps/web/app/admin/_components/AdminOrganizerSocialProofsTab.test.ts
  - supabase/migrations/20260930115641_add_organizer_social_proofs.sql
  - supabase/tests/organizer_social_proofs_checks.sql
  - apps/web/app/organizers/page.tsx
  - apps/web/app/organizer/_components/OrganizerDashboard.tsx
  - apps/web/app/organizer/_components/dashboard/website-import-analytics.ts
  - apps/web/app/organizer/_components/dashboard/field-search-analytics.ts
  - apps/web/lib/google-analytics.ts
  - apps/web/lib/organizer-acquisition.ts
  - apps/web/app/api/admin/growth/route.ts
  - apps/web/app/api/admin/growth/schema.ts
  - apps/web/app/admin/components/AdminGrowthSection.tsx
  - apps/web/app/admin/components/AdminRaceFavoritesCard.tsx
  - apps/web/app/admin/analytics/page.tsx
  - apps/web/app/api/admin/race-favorites/route.ts
  - apps/web/app/api/admin/race-favorites/route.test.ts
  - apps/web/lib/admin-race-favorites.ts
  - apps/web/lib/admin-race-favorites.test.ts
  - apps/web/app/admin/components/AdminTrendChart.tsx
  - apps/web/app/admin/_components/AdminUsersTab.tsx
  - apps/web/app/admin/_components/AdminNotificationDialog.tsx
  - apps/web/app/api/admin/user-notifications/route.ts
  - apps/web/app/api/admin/users/route.ts
  - apps/web/app/api/admin/users/route.test.ts
  - apps/web/app/admin/_components/admin-types.ts
  - apps/web/lib/product-analytics.ts
  - apps/web/lib/product-analytics.test.ts
  - apps/mobile/lib/posthog.ts
  - apps/mobile/lib/posthogSessionReplay.ts
  - apps/mobile/components/profile/ProfilePersonalSection.tsx
  - apps/mobile/app/_layout.tsx
  - apps/mobile/hooks/useSessionSideEffects.ts
  - apps/mobile/hooks/useProfileScreen.ts
  - apps/mobile/hooks/profileScreenHelpers.ts
  - apps/mobile/hooks/useRevenueCatBilling.ts
  - apps/mobile/components/premium/PremiumUpsellModal.tsx
  - apps/mobile/app/(app)/catalog.tsx
  - apps/mobile/components/catalog/RacebookRequestCard.tsx
  - apps/mobile/hooks/useGuestAccountPrompt.ts
  - apps/mobile/app/(app)/race/[id]/racebook.tsx
  - apps/mobile/app/(app)/plan/[id]/edit.tsx
  - apps/mobile/components/racebook/RacebookAccessSection.tsx
  - apps/mobile/components/racebook/RacebookAidStationsSection.tsx
  - apps/mobile/components/racebook/RacebookElevationProfile.tsx
  - apps/mobile/lib/racebookGearAnalytics.ts
  - apps/mobile/lib/racebookGearAnalytics.test.ts
  - apps/mobile/lib/racebookGearItemKey.ts
  - apps/mobile/lib/racebookGearItemKey.test.ts
  - scripts/backfill-racebook-gear-posthog.mjs
  - scripts/backfill-racebook-gear-state-posthog.mjs
  - apps/mobile/lib/racebookOnboarding.ts
  - apps/web/app/api/racebook-sponsors/[id]/click/route.ts
  - apps/web/app/api/racebook-sponsors/impression/route.ts
  - apps/web/app/api/racebook-sponsors/impression/route.test.ts
  - supabase/migrations/20260924093224_add_racebook_sponsor_presentation_analytics.sql
  - supabase/migrations/20260903095451_add_admin_kpi_aggregates.sql
  - supabase/migrations/20260912172415_decommission_affiliate_engagement_analytics.sql
related_tables:
  - user_favorite_race_events
  - race_event_edition_sponsors
  - race_event_edition_branding
  - organizer_edition_entitlements
  - organizer_social_proofs
---

# Analytics

<!-- NEEDS REVIEW: 2026-11-30 — listed here through related_files for presentation-only mobile fixes (PR #952: catalogue cards, RaceBook map preview, loader, plan lookup order; then the Livret coureur Ravitos conditions cards: weather sky band, tronçon terrain; then the plan conditions cards: passage times and weather sky band in the plan Ravitos cards and recap, terrain in the Allures cards); this doc was not re-verified -->

Catalog query fix (2026-11-15): the mobile `EVENT_CATALOG_SELECT` requests `slug` on the embedded `races` rows (used to open `/courses/<slug>` deep links), not on `race_event_updates`, which has no such column. The misplaced column made PostgREST reject the whole catalog request (42703), so the development build showed no races.

The runner RaceBook no longer shows an « Où encourager » Course sub-tab: supporter points live only in the Livret supporter, and Course sub-tab keys now come from `apps/mobile/lib/racebookCourseTabs.ts` (tested so the tab cannot silently return through a merge). Its « Livret supporter · Partager à mes proches » entry is an interactive `TopoCard` with localized copy. With the sub-tab gone the runner RaceBook no longer emits `supporter_directions_opened` / `supporter_plan_opened`; Supporter Guide interactions are not tracked yet. The catalog event sheet opens the Livret supporter from an interactive `TopoCard` placed before the distance list, and the guide's back action reopens that sheet through the existing `eventId` parameter plus a `sheet` nonce.
The retired multi-screen web onboarding and its `onboarding-analytics-tracker` are no longer mounted. Runner acquisition now preserves the validated planner return path; no synthetic completion event is emitted for the permanent `/onboarding/*` redirects.

Organizer analytics access is checked against the active plan plus the exact `capability.racebook_analytics` feature grant. A different Signature feature gift must not authorize analytics, and manual invoice creation or settlement has no analytics effect.

Organizer course-point autosave now waits for the active-format sidecars and no longer resets them after a same-format response. Successful save analytics retain their existing event names and fields; blocked pre-load saves emit no false successful-update event.

Additive third-party bib-pickup conditions are runner-visible content only. They are never attached to analytics events; existing RaceBook navigation, equipment-state, linked-workspace, and organizer-save event schemas remain unchanged.

The organizer analytics upsell and access copy use tutoiement consistently. Event-wide favorite counts and PostHog query semantics are unchanged.

Progressive organizer form expansion, inherited summaries, and runner-preview links add no analytics event in this lot. Existing organizer update and RaceBook reader metrics remain unchanged.

The header-attached workspace switch, full-width profile chart and plan unlock badge add no analytics event and do not change existing payloads.

The Courses image placeholder, chronological RaceBook cutoffs and the plan access loading gate add no analytics event and do not change existing payloads.

Lot 10 removes the tappable header location, so the RaceBook no longer emits `racebook action clicked` with `action: map_opened` and source `header_location`; map opening from Accès keeps its existing payload. The shared header layout adds no event.

The shared workspace header, quantity stepper, cutoff placement, and tri-state access presentation add no analytics event and do not change existing event payloads.

Le regroupement des liens organisateur, la suppression des sorties de barre basse et le retour contextuel vers Courses ou Plans ne créent aucun nouvel événement. Les ouvertures de liens conservent leurs actions bornées existantes et les clics Booking/Decathlon gardent leur contexte sans URL ni contenu libre. La présentation compacte des alertes, horaires, listes et couleurs n'ajoute aucune propriété analytics.

The compact aligned passage/cutoff reflection, late-warning disclosure, plan-derived segment duration, hero departure clock, title-aligned supporter permissions, icon-only supporter map actions, and route-scoped plan warm starts contain no additional analytics payload or event.

The organizer form kit (local repeatable-list drafts, field-level validation, inherited-state controls, file controls, and the sticky save state) is presentation and client-validation infrastructure. It does not add an event, change existing successful-update categories, or send field errors, draft text, file names, URLs, coordinates, or save timestamps to PostHog.

## Runner monetisation events

## Runner course purchase funnel (2026-11-08)

Mobile runner one-time course payments have a dedicated funnel, separate from annual Premium subscriptions:

- `premium paywall viewed` continues to measure actual modal impressions, adding `purchase_type: course|subscription` and, when a saved course plan is linked, its `plan_id`, public `race_id`, and public `race_name`. A mounted sheet is counted once, including when billing data refreshes. `paywall_type: modal|inline` continues to distinguish presentation.
- `runner course checkout started` is emitted after the server accepts the purchase intent as store-started and immediately before invoking the native store purchase API. It includes `purchase_type: course`, the selected public course context, provider/store and product id, but no transaction id or private plan contents.
- `runner course purchase verified` is emitted only when the authenticated purchase sync endpoint confirms a grant, never merely when RevenueCat reports a transaction. It includes the same bounded course metadata and `verification_source: server_sync`.
- Restoring an already granted purchase or reconciling an interrupted intent does not emit another successful purchase event from this immediate checkout path. Provider webhooks and the database purchase ledger remain the authoritative accounting and entitlement sources; PostHog's device-side capture is best-effort and may miss a purchase when the application closes during verification.

For commercial dashboards, keep the two funnels separate: annual subscriptions use `premium purchase verified`, while one-time course purchases use `runner course purchase verified`. The `premium checkout started` subscription event is not a measure of one-time course checkouts. Neither PostHog event is a billing ledger. Non-identifying public course names and IDs are acceptable; do not send plan text, financial transaction identifiers, customer data, or share tokens.


The informational runner launch announcement creates no new analytics subscription or purchase event. Its local once-per-campaign `seen` marker is not checkout, revenue, an entitlement, or an analytics identity transition; do not include campaign markers, price strings, or stored plan details in telemetry.

Opening Plans from the announcement is ordinary navigation, not purchase attribution. A support preview alert is likewise informational and must not be recorded as a verified support purchase.

The read-only preview veil, its scroll position, and CTA stickiness are presentation state. Do not send plan values, section identifiers, start times, or modal display as a purchase/entitlement event; only verified provider fulfillment is revenue.

Analytics may record a paywall impression only when its sheet is actually shown and a purchase result only after server verification. It must distinguish annual subscription from a per-course unlock, and must never include provider transaction ids, secret share tokens, health/profile values, exact scroll offsets, preview-boundary station ids, or a simulated admin mode as a real purchase. The locked preview's read-only cards, its boundary, and manual dismissal create no plan mutation event. Opening an account prompt or profile retry is not an entitlement event.

When a plan-specific RevenueCat price cannot be loaded, mobile emits `premium course price unavailable` once per mounted sheet with only bounded `billing_provider`, `placement`, `reason`, and `store` properties. It never includes price text, plan content, user profile values, transaction data, or raw provider errors. Retry itself is not a revenue event.

> Terminologie : les textes français destinés aux utilisateurs emploient **Livret coureur** et les textes anglais **Race Book**. Les identifiants techniques stables — routes, événements analytics, objets de base de données et valeurs historiques — conservent `racebook`.

## Purpose

This document describes analytics integrations used by the web and mobile apps. Do not commit real analytics keys into docs.

## Key Concepts

- PostHog: product analytics on web and mobile.
- Consent gate: web analytics only load after cookie consent.
- Sanitized path: web pageviews remove sensitive query parameters.
- Acquisition context: UTM values and referring domains are stored as bounded properties, never as full referrer URLs.
- Vercel Analytics: web analytics/speed insights loaded after consent.

## Web PostHog

Web configuration lives in:

- `apps/web/lib/posthog-config.ts`
- `apps/web/lib/posthog-browser.ts`
- `apps/web/app/posthog-provider.tsx`

Environment variables:

- `NEXT_PUBLIC_POSTHOG_KEY`
- `NEXT_PUBLIC_POSTHOG_TOKEN`
- `NEXT_PUBLIC_POSTHOG_HOST`

Default host:

- `https://us.i.posthog.com`

Sensitive query parameters are removed from analytics paths:

- `access_token`
- `code`
- `email`
- `id_token`
- `invite_token`
- `refresh_token`
- `token`

The browser client enables PostHog autocapture and page-leave capture after analytics consent. Manual `$pageview` events add a stable `page_group`, the path without dynamic query data, and acquisition properties. A consented browser session also emits `web session started` once with its landing area and attribution. Attribution distinguishes campaign, organic search, social, referral, and direct traffic; only the referring domain is retained.

Identified Web and mobile users are marked with PostHog's `$internal_or_test_user` person property when their normalized email is `faustinbertrand1990@gmail.com` or their trusted Supabase `app_metadata.role` / `app_metadata.roles` contains `admin`. The PostHog project must keep its internal/test-user exclusion enabled (or exclude the matching cohort) on product dashboards. Because this is a person property, the filter also applies to earlier events already attached to the same identified PostHog person after that person identifies again.

## Web Consent

`apps/web/app/posthog-provider.tsx` and `apps/web/app/analytics.tsx` listen for the cookie consent event and only load analytics when consent allows it.

`posthog-js` is not part of the page bundles: `lib/posthog-browser.ts` downloads it once consent is known. Calls made through `getPostHogBrowserClient()` during the download are queued (200 at most) and replayed in order with their original timestamp; withdrawing consent empties the queue. Consent is checked again before `init`, and a refusal stored by an earlier visit is lifted by a new consent. Autocapture and page-leave start with the library, so an interaction made before it is there is not autocaptured; the named product events are.

Vercel analytics are loaded through:

- `@vercel/analytics`
- `@vercel/speed-insights/next`

## Organizer Acquisition

The homepage exposes a direct audience route to the French `/organisateurs` explanation page and, since 2026-11-29, one to the runner landing page `/coureurs`; ordinary consent-gated pageview tracking measures those navigations without a new custom event. `/coureurs` emits no custom event of its own. That landing page forwards only `utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, and `utm_term` to `/organizers`. CTA clicks emit `organizer_landing_cta_clicked` with the CTA kind, placement, destination, and available attribution. Primary clicks target the organizer creation flow; secondary clicks target the App Store or Google Play listing from the TST demonstration or final section (one tracked link per store), the in-page TST demo from the hero, or the demo request form from the Signature pricing CTA. Since 2026-12-08 the pricing CTAs sit in the offers comparison table (and, below the `lg` breakpoint, in one creation CTA plus the Signature CTA under it); placement and payloads are unchanged. The placement property now also accepts `pricing` (the Essentiel and Complet pricing CTAs are primary clicks toward the creation flow). The authenticated `/organizer` dashboard is a valid post-auth return path; it may retain one validated event UUID for post-login navigation but never retains arbitrary query values or acquisition parameters, and that UUID is not added to acquisition analytics. `/sign-in` and `/sign-up` read that `next` value from the URL at submission time, so making them static changed no analytics payload. The four TST screens are a scroll story since 2026-11-29 (the pinned phone follows the chapter being read); chapter changes, scroll progress, reveals and count-ups on the landing pages are deliberately not tracked. A successful event creation emits `organizer_event_created` with the same attribution before redirecting to the selected event; renaming its card to `Créer mon événement` changes no event name or payload. Both tracked events use the existing consent-gated `trackGoogleAnalyticsEvent` bridge, so PostHog and Google Analytics receive nothing before analytics consent.

The authenticated organizer dashboard adds a separate commercial funnel: `organizer offer viewed` when the pricing dialog opens with a valid edition context and at least one locally publishable format, `organizer checkout started` only after the server creates a Stripe Checkout URL, and `organizer purchase verified` only after the normal dashboard refresh observes the requested active edition entitlement. These events contain tier and edition-year context, not amounts or payment identifiers; Stripe and `organizer_edition_payments` remain the financial source of truth.

Organizer content analytics use `organizer_event_created` for the initial event, then `organizer race created`, `organizer event updated`, and `organizer race updated` for successful dashboard writes. The creation event includes the edition year and calendar days remaining before its start. Update events expose only technical ids, edition year, calendar `days_until_race`, manual/background save mode, and a comma-separated allowlist of changed field categories. They never send field values, event/race names, contact details, locations, URLs, or announcement copy. Aid-station replacement is counted as the `aid_stations` category. PostHog dashboards must exclude `$internal_or_test_user = true`; newly added update insights remain empty until the updated Web client is deployed and consented organizers save content.

Supporter-point replacement uses the aggregate `supporter_points` changed-field category. Mobile route openings emit only the aggregate action and technical context; supporter names, addresses, coordinates, access notes, Maps URLs, and plan URLs are prohibited analytics properties.


Opening, replaying, stepping through, or closing the Organizer spotlight guide emits no organizer content event. The guide waits for a cookie decision before presentation and suppresses the mobile-app prompt while active; this UI coordination must not be interpreted as analytics consent or as a saved organizer action.

## Web Runner Purchase Funnel (PostHog)

Every Web product event, including the whole runner funnel, goes through `trackGoogleAnalyticsEvent`, which sends the same event name and properties to Google Analytics and to PostHog (project `176628`), where the product dashboards and internal/test-user exclusion live. PostHog capture and the lazy browser init happen only after cookie consent (`canLoadAnalytics()`); without consent, without a PostHog browser key, or on the server, nothing is captured. Web events carry the registered `surface: web` super property (mobile uses `surface: app`). PostHog failures are swallowed and never break the UI. The PostHog client is initialised lazily at the first consented event, because tracker effects run before the `PostHogProvider` init effect and the earliest events (such as `race page viewed`) would otherwise reach GA only. Organizer analytics reads PostHog server-side only (`posthog-organizer-analytics.ts` never captures), so there is no double capture.

Ordered runner funnel, all in PostHog:

1. `race page viewed`
2. `quick estimate completed`
3. `quick estimate open plan` / `visitor plan opened`
4. `visitor plan unlock` (primary CTA) / `visitor plan save` (secondary link) / `sign up started`
5. `sign up completed`
6. `visitor unlock redirected` (only after a `visitor plan unlock`: the new, still locked plan is sent to `/premium?planId=…`) / `premium paywall viewed`
7. `premium checkout started` (annual) / `runner course checkout started` (one-time course)
8. `premium purchase verified` / `runner course purchase verified`

Side events: `race estimate cta clicked`, `plan sample locked action`, `plan exported`, `quick estimate app click`, `plan created`, `plan saved`. Keep annual and course funnels separate, and exclude `$internal_or_test_user = true` persons.

## Web Plan Value Events

`apps/web/lib/product-analytics.ts` centralizes consent-gated Web product events and keeps core plan names aligned with mobile:

- `plan created` and `plan saved` are emitted only after successful server persistence, with source and aggregate plan-shape properties;
- `plan exported` records GPX download or assistance-print initiation, with saved/draft state;
- public crew links emit `plan crew link opened` and `plan crew state updated` with aggregate checkpoint counts and a bounded action. They never include the secret URL token, plan name, or another direct identifier.

- `plan crew state updated` actions also include `checkpoint_corrected` and `checkpoint_cleared`. On phones the public page emits `plan crew app gate` with a bounded `action` (`viewed`, `download`, `open_app`, `continue_web`) and `platform` (`android`, `ios`, `other`), never the token or plan identity.
- Mobile followed plans add `plan crew passage corrected in app`, `plan crew passage cleared in app` and `followed plan handover checked`, each with only `source: followed_plan`.

Mobile additionally emits `race favorite updated` after a favorite is persisted, with the public `event_id` and `event_name` of the catalog event (resolved from the loaded catalog or the open event sheet; omitted only if the event is in neither) (`storage: account` once the server returns the saved set, `storage: local` for a guest whose favorites stay on the device in `pace.guestFavorites.v1`), `guest favorites synced` with `{ count }` when those device favorites are sent to the account after the guest signs up or signs in, and `push notification opened` after a notification interaction with a bounded notification kind/action. The optimistic heart animation, stable current ordering, in-memory quick-filter changes, and catalog month grouping and the upcoming-race banner emit no additional analytics event. A guest heart tap no longer opens the account gate. Guest account gates emit `guest account prompt viewed` with a bounded `source` (only `plan_creation` is sent today: the `race_favorite` value stays in the type, but no screen sends it since favorites stopped gating), then `guest account conversion started` only when the runner chooses account creation or existing-account sign-in. Notification hrefs, message bodies, and guest-prompt copy are excluded.

The branded guest account sheet also emits `guest account prompt dismissed` with the same `source` and a bounded `method` (`later`, `back` or `backdrop`) when the guest closes it without an account action, at most once per opening. After sign-in or sign-up, `getPostAuthRoute` emits `auth intent resumed` with only the intent `kind` (`plan` or `premium`; the `favorite` kind stays in the type but no screen stores it since favorites stopped gating), once per stored intent even when the gate runs several times. Neither event carries a race id, an e-mail or the prompt copy.

The linked mobile race workspace emits `race workspace switched` only after the user chooses a direction. Its payload is limited to `racebook_to_plan` or `plan_to_racebook` and, for the former, the bounded `open|create` action. In the Livret the switch is rendered only for an owned plan, so `create` there only occurs if the owner row disappeared between lookups. It never contains plan values, an address, coordinates, notes, or free text.

Courses root loading, retry, empty-result presentation, and pull-to-refresh emit no additional analytics event. A reload may update the ordinary catalog snapshot, but it must not be interpreted as a race selection, favorite mutation, or plan-creation click.
Pinned search/quick-filter presentation, native date-filter entry, and the revised format action layout also emit no new event. The shared root `?` menu reuses the existing help, feedback, and race-request handlers so their established analytics boundaries remain unchanged.

Releasing the Courses date scrubber after a drag emits `catalog date scrubber used` once with `from_month` and `to_month` (`YYYY-MM`, omitted when the row has no date). Ordinary scrolling, showing the handle and a tap without movement emit nothing; no race id or name is sent.

Pressing an enabled `Créer un plan` action in Courses emits `catalog create plan clicked` before navigation. The event uses the bounded `create_plan` action and `event_formats|personal_races` catalog section, includes the selected race id/name, and includes the public parent event id/name only when the format belongs to a catalog event. `onboarding_kind` distinguishes guided Plan selection from ordinary use. This is a click-intent metric; keep `plan created` as the separate persisted-outcome metric.

The event sheet emits `racebook request clicked` from « Demander le Livret coureur » with the public `event_id` and `event_name`, `has_contact_email`, and a bounded `action`: `requested` (button pressed), then `site_opened`, `mail_opened` or `text_shared`. The address and the mail text are never sent. The app cannot know whether the mail was really sent, so count distinct persons with `action = requested` as interest, not as sent mails.

## Mobile PostHog

Displaying a catalog format with an unavailable D+ does not emit a synthetic selection or plan-start event: the plan action is disabled until the metric is supplied.

Mobile configuration lives in `apps/mobile/lib/posthog.ts`.

Environment variables:

- `EXPO_PUBLIC_POSTHOG_KEY`
- `EXPO_PUBLIC_POSTHOG_TOKEN`
- `EXPO_PUBLIC_POSTHOG_HOST`

Default host:

- `https://us.i.posthog.com`

The mobile PostHog client:

- disables itself when no key/token exists;
- captures app lifecycle events;
- supports identify, reset, event capture, and screen tracking helpers.
- registers `surface: app` on custom events and screen views;
- groups screens into stable product areas so analysis does not depend on individual route names.

Session replay (2026-12-17): native iOS and Android sessions are recorded in PostHog session replay (project `176628`, "Record user sessions" already on). It relies on the native `posthog-react-native-session-replay` module (version 1.6.0, the one that matches `posthog-react-native` 4.45; the package was renamed `@posthog/react-native-plugin` from SDK 4.47, so both move together on the next SDK upgrade). `apps/mobile/lib/posthogSessionReplay.ts` sets `enableSessionReplay` only when `NativeModules.PosthogReactNativeSessionReplay` is linked: the same OTA bundle reaches binaries built before the module, where replay stays off and analytics is unchanged. Recordings therefore start only from the first EAS binary built with the module (Expo Go cannot record). Masking: every text input (emails, names, weight, height, search), every image and every sandboxed view (Leaflet WebView maps) is masked, password fields always are; Android console logs are not captured; iOS network timing (URL and duration, never bodies) is kept. Personal values rendered as plain text are wrapped in `PostHogMaskView` (today the profile birth date in `ProfilePersonalSection.tsx`). Like the rest of mobile analytics, replay has no consent prompt.

The root layout emits `app session started` once per process with the landing screen group, locale, auth state, Premium state, and update channel. Since 2026-12-28 it also carries `startup_ms` (milliseconds from the start of the JavaScript to the end of the launch screen, before any first-launch question; native start-up is not included) and `update_outcome`: `none` (no update to apply, or the session that follows an update restart), `deferred` (no answer within 2.5 s, or the runner opened the app without waiting for the download) or `error`. It also emits `deep link opened` for initial and in-app links. Deep-link analytics retain only the scheme, host, and the explicit UTM allowlist; paths and arbitrary query values are not captured.

Native store-review eligibility and request attempts are deliberately not PostHog events. Google Play and the App Store may suppress a requested dialog without reporting whether it was displayed or whether a rating was submitted, so neither the owner-scoped existing-plan read nor the local attempt marker may be interpreted as a review impression or conversion.

The mobile Premium funnel uses explicit events instead of treating a store callback as accounting truth:

- `premium paywall viewed` is emitted when the inline Profile offer or a feature-gate modal is actually displayed. `paywall_type` distinguishes `inline` from `modal`, and `placement` distinguishes `profile`, `feature_gate`, and the locked-plan preview boundary. The automatic preview sheet may appear once per plan-workspace visit only at the third-ravito boundary; a short-course finish has a manual CTA only. Neither display is a successful unlock.
- `premium checkout started` is emitted when the runner presses the upgrade CTA. RevenueCat attempts use `billing_provider: revenuecat`; browser fallbacks use `billing_provider: web_fallback`.
- `premium purchase verified` is emitted only after RevenueCat returns an active Premium entitlement whose product matches the completed transaction. It includes the product/package and transaction identifiers, purchase date, RevenueCat store, entitlement id, period/ownership types, expiration, and `environment: sandbox|production`.
- `premium checkout account required` `{ placement }` is emitted instead of `premium checkout started` when an anonymous (guest) session touches the purchase button, (a 403 from `purchase-authorization` for an identified account is `premium checkout unavailable` with `reason: purchase_not_authorized`, not this event). The guest is sent to sign-up and the purchase resumes once from the profile (`resume=premium`), which then emits `premium checkout started` with a non-anonymous session. A store payment left pending emits `premium checkout pending` and an already-owned subscription emits `premium checkout already active` (followed by a restore); neither is revenue.
- `premium purchase unverified` records a returned purchase result whose Premium entitlement is inactive or missing. Cancellation, unavailable checkout, and thrown failures use `premium checkout cancelled`, `premium checkout unavailable`, and `premium purchase failed` respectively.
- A server purchase-preflight denial (rollout disabled or admin free/premium simulation) emits `premium checkout unavailable` with `purchase_not_authorized`; it never opens the store UI and is not revenue.

The former `premium purchased` event is legacy data and is no longer emitted. Do not combine it with `premium purchase verified` in revenue reporting. PostHog remains product analytics; RevenueCat/App Store or Stripe remains authoritative for recognized transactions.

`apps/mobile/app/_layout.tsx` retains push registration while `useSessionSideEffects` runs Resend and other session maintenance. Both remain separate from PostHog identify/reset calls.
Route-presentation choices in the same layout, such as hiding the bottom tab bar for required onboarding, must stay separate from analytics identity and screen tracking behavior.
The premium modal's VoiceOver isolation and labeled dismissal controls are presentation-only; they do not emit analytics events or change the Premium funnel.
The normal cold-start destination is the Courses catalog; that routing decision does not change analytics identity initialization.
The Profile debug/admin presentation uses the same pure trusted-role helper: `app_metadata.role` or `app_metadata.roles` only. User-editable `user_metadata` never marks a mobile user as internal/admin.
Profile dirty-state detection, the conditional bottom save dock, native birth-date entry, and moving runner onboarding shortcuts from personal information to Settings are presentation changes only. They emit no new analytics event; `profile saved` still fires only after a successful persisted profile mutation.
Initial Profile loading and an explicit retry after a recoverable profile fetch failure are also presentation/data-retrieval actions. They emit no profile or Premium funnel event and do not repeat a persisted mutation.

The Livret coureur plan entry emits racebook action clicked with the bounded create_plan or refine_plan action after resolving the current owned plan, plus the bounded `entry_point: course_invite` (Course-tab invite card) or `entry_point: plan_offer` (the optional "Envie d'aller plus loin ?" card, shown from the second opening of a livret, never in a session where a guide was displayed, hidden 7 days after "Plus tard"; that dismissal emits `racebook action clicked` with `action: plan_offer_dismissed`; the former `onboarding_end` entry point no longer exists). These are navigation intents only; neither an existing-plan lookup, a blurred placeholder, nor an admin simulation is a persisted plan or purchase outcome.

## RaceBook Engagement

The guided RaceBook catalog emits explicit selection events before the RaceBook screen opens, plus an optional search event:

- `racebook onboarding search performed` after an optional deliberate search of at least two characters, with query length and result counts but never the search text;
- `racebook onboarding race selected` when the runner opens an event from either the initial list or filtered results;
- `racebook onboarding racebook selected` when the runner chooses an accessible published format;
- `supporter onboarding guide selected` when a supporter opens an event (or the Trail TST demo) in the guided `supporter` catalog; it carries `event_id`, `event_name`, `race_id`, `query_length` and `selection_method`, never the search text. The supporter funnel is `onboarding started` with `onboarding_kind = supporter`, then this event, then `onboarding completed` or `onboarding skipped` with the same kind. `racebook onboarding search performed` now reports `onboarding_kind` `racebook` or `supporter`.

The ordered funnel is `onboarding started` filtered to `onboarding_kind = racebook`, `racebook onboarding race selected`, `racebook onboarding racebook selected`, then `racebook opened`. Search is an optional behavior metric and is not a required conversion step. Both selection events expose `selection_method: browse|search`, based on whether a valid search was active. A `$screen` Catalog view is navigation only and must not be interpreted as course selection.

The mobile RaceBook emits `racebook opened` only after an accessible RaceBook has finished loading, the edition sponsor/module/branding bootstrap has resolved, and the loading composition has exited. Every RaceBook engagement event carries the stable `race_id`, optional parent `event_id`, public race/event names, race date, local-calendar `days_before_race`, a bounded proximity window, and whether the screen was opened by the guided tour or standard navigation. This supports per-RaceBook unique-reader trends and same-RaceBook retention without adding an analytics table to Supabase.

The screen also emits `racebook tab viewed`, `racebook refreshed`, `racebook aid station opened`, `racebook access detail opened`, and `racebook action clicked` for Maps, official-site, social, emergency-call, Booking, and Decathlon actions. Partner presses use only the bounded `partner_booking` or `partner_decathlon` action; Booking uses the `services` context and Decathlon uses `equipment`. Neither the resolved destination, affiliation parameters, nor the derived missing-required count enters identified analytics. `racebook closed` summarizes foreground-only active duration, visited tab counts, action count, and an engagement flag when the focused screen is left. Force-closing the process may prevent that final summary from being delivered, so opening/retention analysis must use `racebook opened` as its durable base event. Resolved inaccessible routes emit `racebook unavailable viewed` with the requested race id.

Linked-workspace navigation stays aggregate: the switch records only its direction and whether it opened or created the linked plan. The targeted personal-ravito edit carries the official station id, not name, kilometer, products, timing, or free text. `official plan revision acknowledged` carries only the stable `race_id`; it must never include the revision timestamp, the runner's plan contents, equipment state, or organizer-authored notes.

After an owner-scoped Material insert/delete succeeds, mobile emits `racebook gear item toggled` with `checked`, `action: checked|unchecked`, `gear_group`, nullable organizer item id, a trimmed 160-character public item label, required state, and bounded weather context. It inherits the stable RaceBook event/race context. Failed optimistic writes emit nothing, and the event never includes the durable `item_key`, organizer note, or total checked count. The general RaceBook usage dashboard counts unique people from successful checks.

When the runner ticks the last remaining item of the Material checklist (never on load), mobile emits `racebook gear completed` with `race_id` and `total` (item count) plus the stable RaceBook context, once per race and per app session; it opens the `SummitCelebration` reward. Sharing the Livret supporter emits `supporter guide shared` with `race_id` and `has_time` (whether the start time was in the message), next to the existing `racebook action clicked` / `supporter_guide_shared`. Both are sent for guests too, who are not flagged internal.

For organizer reporting, mobile additionally emits one `racebook gear item state synced` event per currently published item after a successful non-empty checklist load and after persisted modifications settle. Each event carries `checked`, `state: checked|missing`, the same bounded public metadata, and a label-free `item_analytics_id`; it never carries the durable persistence key or organizer note. A zero-state load is not emitted until the runner has successfully interacted, so merely opening the Material tab does not classify every item as missing. The two organizer rankings take the latest observed state per person, race, and analytics item, then count unique people by item. They therefore describe checklist starters observed in the selected PostHog period, not every RaceBook reader or a transactional live snapshot.

The one-time `racebook_gear_checks_2026_09_28` historical import uses `scripts/backfill-racebook-gear-posthog.mjs`. It maps the current owner-scoped Supabase rows to the same public event contract, preserves `checked_at`, and marks every event with `backfill_id` and `backfill_source`. Before executing it, query PostHog for that marker and require a zero count because historical imports are not automatically deduplicated. The source table contains only currently checked items, so this import must not be described as recovered toggle history. Its stdin parser tolerates the optional UTF-8 BOM produced by PowerShell pipelines.

The companion `racebook_gear_state_2026_09_28` import uses `scripts/backfill-racebook-gear-state-posthog.mjs` to seed a complete checked/missing snapshot for the 48 users and 445 published items represented by existing checklist rows at import time. It is likewise marker-guarded, accepts the same optional stdin BOM, and intentionally excludes users who had never started a checklist. Supabase remains authoritative for current state; the import only lets PostHog initialize the organizer rankings before new mobile state-sync events arrive.

Access and ravito UI now delegate interaction callbacks to focused presentational components. The route remains the analytics boundary: those components receive callbacks and must not import PostHog or attach organizer-authored content to events.

The always-visible ravito chronology, full-width departure/arrival cards, hero-only departure clock, equally spaced distance/elevation/plan-duration connectors, identity duration/pace, aligned owner-only passage/cutoff rows, and late-warning disclosure are presentation-only. Pressing the personal passage row uses the existing bounded targeted-edit action, without a second CTA event; pressing the warning adds no event. Opening a station's detail sheet emits the existing `racebook aid station opened` event, on each opening and only when organizer details make that station pressable; endpoint, connector, and personal timing visibility add no new analytics event or property.

Ravito points on the map/profile, their local detail selection or cursor-hover state, the below-chart cumulative distance/D+/D- cards, the compact fullscreen ravito-detail row, the map/profile fullscreen controls, the taller rotated landscape profile, and incomplete-GPX coverage warnings are presentation-only. They add no station name, note, cutoff, geometry, cursor position/totals, fullscreen state, or GPX completeness property to identified analytics events.

Sponsor presentation and clicks are intentionally excluded from these person-level RaceBook engagement events. Compacting the stable surface into unframed tiered rows changes neither viewability measurement nor placement names. Sponsor click reporting keeps its separate aggregate redirect counter and must not be joined to runner analytics identities.

The two-line visual truncation of a bib-pickup address is presentation-only: opening the link still emits the existing Maps action with the same bounded context and never sends the full address.

Edition branding is presentation state only. Logo URLs, the temporary logo feature flag, custom color values, and derived accent-surface usage are not attached to identified RaceBook analytics events; existing race/event identifiers remain the comparison dimensions across default and customized editions.

### Organizer-facing RaceBook statistics

`GET /api/organizer/editions/[id]/analytics` is the only application bridge from an organizer session to PostHog. It first verifies the Supabase bearer session, the edition's parent-event membership (trusted admins retain their existing bypass), the effective `racebook_analytics.view` capability, and an optional `raceId` against the edition. The browser never receives a PostHog API key and never calls PostHog directly. The same authorized request also reads an exact Supabase count from `user_favorite_race_events` and adds `summary.favoriteCount`; this KPI is event-scoped, remains unchanged by the optional format or date-range filters, and never exposes follower identities.

The route accepts `range=7d|30d|90d` (30 days by default) and an optional edition-owned `raceId`. It passes one named Endpoint the parent event id, edition id and dates, the complete allowlisted edition format ids, the optional selected format, and bounded UTC reporting dates. Filtering by the edition's format-id allowlist is mandatory because mobile RaceBook events carry `event_id` and `race_id`, but no `edition_id`; filtering on the event alone could mix yearly editions.

The named Endpoint is `organizer-racebook-analytics` by default and must return this stable contract. PostHog SQL Endpoints currently return positional rows alongside a `columns` array; the client also accepts equivalent object rows so the application contract remains stable across both response representations:

- exactly one `kind = summary` row containing non-negative `unique_readers` and `total_opens`, plus nullable `average_active_seconds` and `engagement_rate` (0–1);
- zero or more `kind = daily` rows containing `YYYY-MM-DD` `date`, non-negative `unique_readers`, and non-negative `total_opens`;
- the standard PostHog Endpoint envelope with `results` as positional or object rows and `columns` whenever rows are positional.

The exact HogQL source of truth is `ORGANIZER_RACEBOOK_ANALYTICS_HOGQL` in `apps/web/lib/posthog-organizer-analytics.ts`. The active SQL Endpoint uses that query and eight String variables: `event_id`, `edition_id`, `edition_start_date`, `edition_end_date`, `race_ids_csv`, `race_id`, `date_from`, and `date_to`. The route always sends every variable and uses an empty string for the optional `race_id`. Keep it published under `organizer-racebook-analytics`, active, and at **900 seconds** data freshness. Any query change must start in the checked-in constant, then be republished and validated for both an all-format request and a selected-format request in the Endpoint Playground.

The same query with representative variables substituted as literals was executed read-only against the connected project on 2026-09-15. On 2026-09-16, Endpoint version 1 was then executed with the real Trail Ton Château edition and format allowlist; it returned the expected summary plus seven daily rows. PostHog accepted its `UNION ALL`, array allowlist, optional format filter, UTC date conversion, current-person exclusion, conditional aggregates, duration average, and engagement ratio. PostHog does not support `grouping()` for a rollup discriminator, so preserve the validated `UNION ALL` form.

Unique readers and daily trends use `racebook opened`. Duration and engagement use `racebook closed`, so both are nullable when no completed close summary exists and remain estimates when the app is force-closed. The Endpoint must exclude current persons marked `$internal_or_test_user = true`, constrain `race_id` to the supplied edition allowlist, apply the selected race when non-empty, and constrain event timestamps to the supplied reporting dates. Its data freshness is 900 seconds; the application requests `refresh: cache` and exposes that TTL in the response.

The admin social-proof route reuses the same server-only Endpoint with a wider edition-specific window. The admin's searchable edition field filters the already fetched authorized list locally by trail name, year, and location; typing in it neither queries PostHog nor emits a product event. The analytics window starts at the earliest attached format's durable RaceBook publication timestamp and ends at the earlier of the current UTC date or fourteen days after the edition end. Only the summary's `uniqueReaders` and `totalOpens` are persisted to `organizer_social_proofs`; the landing reads that snapshot from Supabase and never queries PostHog. The first published snapshot may be summarized under the acquisition hero and the complete selection remains in the proof section; both placements, including removal of decorative phone callouts, viewport-height media sizing, compact mobile grids, the organizer-space race logo, the testimonial-first layout and the count-up of the two stored figures, are presentation-only and emit no additional proof-view event. These values must be presented as estimated unique readers and successful opens, not registered participants. Refresh failure blocks publication instead of persisting a manufactured zero, and a successful save invalidates the five-minute public proof cache.

The organizer partner report (`/api/organizer/editions/:id/sponsor-report`) reuses the same Endpoint for all formats of the edition over its campaign window (first RaceBook publication to the edition end + 30 days, capped at today) and only when `racebook_analytics.view` is effective. It reads the summary row only, emits no product event, and degrades to an « Indisponible » reader block on any upstream failure instead of failing the report.

The server uses `POSTHOG_API_KEY` with only `endpoint:read`, or the existing server-only alias `POSTHOG_PERSONAL_API_KEY`, together with `POSTHOG_PROJECT_ID` and the API origin in `POSTHOG_API_HOST`; `POSTHOG_ORGANIZER_ANALYTICS_ENDPOINT` optionally overrides the default endpoint name. `POSTHOG_API_HOST` is the private API application origin such as `https://eu.posthog.com`, not the public ingestion host ending in `.i.posthog.com`. Missing configuration, non-2xx responses, network failures, and malformed rows all become a generic 502 without returning upstream bodies or credentials.

The production-connected PostHog project is id `176628`. Endpoint `organizer-racebook-analytics` was provisioned there on 2026-09-16 as active version 1 with a 900-second freshness target and validated against real edition-scoped events. Vercel already exposes `POSTHOG_PROJECT_ID`, `POSTHOG_API_HOST`, and the server secret under `POSTHOG_PERSONAL_API_KEY`; the application accepts that existing secret name without copying or exposing its value.

## Admin Growth Dashboard

The admin Growth tab is operational and uses Supabase only:

- Supabase is authoritative for accounts, plans, subscriptions, organizer memberships, editions, formats, and RaceBook publication state.
- Web/App product behavior, acquisition, funnels, and retention are analyzed directly in the PostHog product and are not queried by the application.

The Growth dashboard and the Users management tab consume a shared Supabase daily trend series for account creation, mature 24-hour activation cohorts, plan creation, and plan activity. Every user/plan/subscription/activity total excludes accounts whose Auth `raw_app_meta_data.role` or `roles` contains `admin`. `get_admin_growth_metrics` calculates the bounded Europe/Paris reporting range inside Postgres, so the application no longer downloads whole operational tables or depends on the Data API row cap.

The Users table keeps its global email/id/role search and adds column-typed filters for email text, role membership, account-creation date range, and last-sign-in date range. The protected admin route applies every filter to the complete normalized Supabase Auth collection before sorting and 20-row pagination; date upper bounds include the complete selected UTC calendar day. Premium is intentionally not offered as a column filter because grants, trials, and subscriptions are enriched only after the Auth result page has been selected.

The Users table also exposes an operational `Envoyer un message` action. Its required in-app notification and optional e-mail/push delivery are audited in Supabase/provider delivery records, not emitted as PostHog product events; message titles, bodies, recipient identifiers, and provider errors must stay out of analytics payloads.

Activation uses only identified accounts whose complete 24-hour observation window has elapsed. The eligible denominator is exposed separately from all new accounts. Effective Premium is the distinct union of active subscription rows, active application trials, and active manual grants; the detail separates paid subscriptions, trials, grants, and paid providers so overlapping access sources do not inflate the unique total.

Organizer activity uses non-admin organizers' Auth `last_sign_in_at`, because edition and format `updated_at` timestamps do not identify the actor and can therefore be moved by trusted-admin maintenance. New-organizer and event-creation totals additionally require a self-created membership (`created_by = user_id`); unknown or admin-delegated membership creation is not interpreted as organic acquisition. The follow-up inactivity timestamp uses the non-admin owner’s last sign-in, falling back to membership creation only when no sign-in exists.

RaceBook commercial entitlement KPIs are current stock counts by eligible edition, not selected-period flows:

- active: `organizer_edition_entitlements.status = active` and tier `racebook` or `pro`;
- gifted: active access whose source is `admin` or `legacy_admin`;
- paid: active access whose current source is `stripe`.

Only editions attached to an event with an active non-admin organizer membership are eligible, so admin-only demos and maintenance do not inflate these totals. “RaceBooks published” remains a selected-period format count based on publication approval, not an edition entitlement count. Growth summary projections normalize the selected period's observed pace to 30 days; they are directional run-rate context, not forecasts.

The organizer conversion table is a real event cohort: events self-created during the selected range are followed through edition existence, complete-format existence, and live RaceBook publication. Every row therefore uses the same event grain and cannot exceed its previous step.

Commercial flows come from `organizer_edition_payments`: checkout attempts created in the range, cohort attempts that later received `paid_at`, payments received in the range, gross tax-inclusive revenue, refunds/open-or-lost disputes invalidated in the range, net cash movement, and RaceBook/direct-Pro/upgrade mix. These one-time organizer sales must not be mixed with runner subscription MRR.

Affiliate offers and their outbound redirect route remain available, but the application no longer records popup or affiliate-click engagement. The former admin Engagement tab, its collection endpoint, both Supabase event tables, and `get_admin_affiliate_metrics` were removed together by `20260912172415_decommission_affiliate_engagement_analytics.sql`.

## PostHog KPI Dashboards

The pinned `Pace Yourself — Vue produit (Web + App)` dashboard contains the weekly value North Star, DAU/WAU/MAU, DAU/MAU stickiness, daily D1–D30 retention, onboarding-to-first-plan activation, plan usage, acquisition, and RaceBook outcomes. All 27 standard insights enable PostHog's internal/test-account filter. The custom same-RaceBook recurrence HogQL insight applies the equivalent current-person `$internal_or_test_user` exclusion explicitly. The dedicated onboarding and RaceBook dashboards retain their deeper diagnostic views.

Three ordered 90-day funnels complete the P1 scorecard: verified Premium (`pDeN3ulx`), plan creation through crew-link sharing (`SVhGjmv1`), and organizer offer through active entitlement (`WGkPaanv`). A weekly engagement trend (`etCvzzZk`) compares plan exports, crew-link opens and updates, race favorites, and push opens. Newly instrumented Web, mobile, and organizer events show data only after deployment; saved insights may exist before their first event arrives.

The pinned `Organisateurs — Création & évolution des courses` dashboard (`949037`) is the dedicated 90-day content-operations view. Its nine insights cover weekly event/format creation, unique creators, update volume and active editors, weekly event-vs-format saves, most-edited field categories, time remaining before the race, manual-vs-background saves, activity by edition, and creation-to-first-edit follow-up. Its three pre-ingestion event definitions remain unverified until production traffic arrives. SQL insights explicitly exclude current persons with `$internal_or_test_user = true`; the standard creation trend uses PostHog's equivalent test-account filter.

The `RaceBook — Rapport organisateur par événement` dashboard (`951836`) owns the `Équipements cochés` and `Équipements manquants` rankings. Both honor its event and date filters, exclude internal/test users, and count unique checklist starters from their latest observed state per format and item. The general `RaceBook — Usage & rétention` dashboard keeps the checklist-user adoption KPI but no longer owns the item-state rankings.

## RaceBook Sponsor Clicks

Sponsor reporting is deliberately separate from PostHog and Google Analytics. A press opens the server redirect, which rate-limits counting by sponsor plus a transient hashed network identifier and atomically increments `race_event_edition_sponsors.click_count`. After a sponsor logo has loaded and at least half of its surface (capped at an 80-point threshold) enters the viewport, the mobile surface posts to the dedicated impression endpoint with a random per-RaceBook-view UUID and an exact `loading`, `hero`, `aid_stations`, `equipment`, `access`, or `services` placement. The endpoint uses ephemeral in-process sponsor/placement/view deduplication and a global anti-abuse ceiling, validates the active module and configured placement, and atomically increments `impression_count` only for a published, preview-visible matching race/edition. Organizers see aggregate raw totals; neither counter is a unique-visitor metric. No user id, network value, view UUID, or individual click/impression history is persisted.

Selecting a source ravito, deriving a same-course GPX access coordinate, and hiding nutrition products in the mobile ravito chronology are presentation/editor details only and add no analytics properties.

## Gotchas

- Course weather (2026-11-23, lot 1; inline since 2026-11-25): the display-only weather rows inside the RaceBook Course › Ravitos cards, the Livret supporter "Suivre" stops and the plan recap passages emit no analytics event. There is no per-card view convention on mobile; `racebook tab viewed` still covers the tab.
- Course terrain (2026-11-26, lot 2): the RaceBook Course › Tracé profile card (`apps/mobile/app/(app)/race/[id]/racebook.tsx`, `RacebookElevationProfile` `terrain` prop) draws a display-only OpenStreetMap terrain band under the curve, a class-share summary and « © OpenStreetMap contributors » (`components/course-terrain/`). It is fed by `GET /api/race-terrain`, not by this data; no analytics event is emitted for it and existing events are unchanged; it changes no stored row and no pacing or nutrition calculation.
- The Livret quick-return header (`apps/mobile/hooks/useQuickReturnHeader.ts`) is presentation-only: the compact hero and Livret/plan switch hide and reappear on scroll, and nothing about the data, publication, partner, offline or analytics contracts described here changes.
- The Courses quick-return header (`apps/mobile/hooks/useQuickReturnHeader.ts`) is presentation-only: it hides and reveals the header and sticky search card on scroll and does not change the catalog reads, favorites, unread updates or analytics described here.
- Organizer analytics selectors and reader helper copy changed presentation only; event names and aggregation semantics are unchanged.

- Header collapse, shared gutters/control geometry, plan-card action layout, protected event dates and modal close styling add no analytics event or property. Existing presses must continue through their established handlers and bounded event names.
- A local draft, its validation error, a cancelled removal, or the six-second organizer undo notice is not a successful organizer mutation and must not emit `organizer event updated` or `organizer race updated`. Existing update telemetry remains limited to successful normal persistence.

- Moving the existing Courses race-request trigger into the persistent action of the shared collapsible root header is presentation-only. Header expansion/collapse adds no PostHog event or scroll property; a submitted request keeps the existing Supabase mutation behavior.
- Removing the runner-owned race section from Courses removes that source from catalog interactions; catalog plan analytics now describe event formats only.
- Exposing preview-selected private formats in the runner mobile catalog, then removing masked formats before presentation, is a visibility/read change rather than a new analytics event. Existing course and RaceBook events keep stable event/race ids and must not record membership ids or private visibility state; masked rows must emit no selection or opening event because they have no mobile entry point.
- Retiring an older edition from Courses after its 14-day display window is likewise presentation-only. It emits no rollover event and must not rewrite the stable event/race identifiers on later interactions with the newer edition.
- Never paste real PostHog keys into docs.
- Do not include sensitive URL tokens in analytics paths.
- Keep the PostHog internal/test-user exclusion enabled. The app marks the owner email and trusted Supabase admins; it does not delete their raw events.
- Keep every mobile admin/internal classification on trusted `app_metadata`; never restore the removed `user_metadata.role` fallback in Profile presentation.
- Web analytics are consent-gated; mobile analytics default opt-in is configured in the native PostHog client.
- PostHog covers only consented Web traffic. Do not compare its visitor totals directly with all Supabase accounts as if both sources had equal coverage.
- Do not present the 30-day run rate as a predictive model; short ranges such as today can be volatile.
- Do not divide activation by accounts whose 24-hour observation window is incomplete.
- Keep Users column filters server-authoritative and before pagination. Filtering only the visible 20 rows would produce incorrect totals and inaccessible matches on other pages.
- Keep the organizer publication funnel cohort-based and event-grained; do not divide user, event, and format flow totals as if they were the same population.
- Treat organizer gross/net revenue as tax-inclusive minor currency units converted for display. It is period cash-movement reporting, not recurring revenue.
- `last_sign_in_at` proves a non-admin organizer connection, not a content edit. Exact non-admin edit metrics would require actor-aware audit rows on every organizer mutation.
- Do not expand organizer attribution beyond the explicit UTM allowlist or persist campaign parameters in browser storage.
- Use environment variable names, not values.
- Do not use analytics identity as proof that a user should be synced to marketing contacts; Resend sync must validate the Supabase session separately.
- Do not interpret paywall or checkout events as revenue. For mobile conversion funnels, count only `premium purchase verified` with `environment: production`, then reconcile against RevenueCat/App Store transactions.
- Do not couple onboarding tab-bar visibility to analytics identity; it is a navigation-shell concern only.
- Do not reinterpret sponsor click or impression counts as unique people or join them to runner analytics identities.
- Do not reinterpret an organizer social-proof `unique_readers` snapshot as official participation. It is a distinct PostHog-person estimate over a documented window; only the trusted admin route may refresh it.
- Keep the favorite KPI event-scoped and sourced from the current Supabase relationship count. It is a stock total, not a period flow or a format-specific metric.
- Do not send edition logo URLs or arbitrary organizer colors as analytics properties.
- Measure RaceBook recurrence from repeated `racebook opened` events for the same `race_id`; do not treat a visit to a different RaceBook as retention for the first one.
- Do not use `$screen` with `$screen_name = catalog` as a RaceBook onboarding conversion step. Require event selection, format selection, and successful-open events; search is optional because the initial eligible-course list is directly selectable.
- Primary section selections from the contextual RaceBook bottom bar keep emitting `racebook tab viewed`. The hero return action and Android hardware back share a deterministic replacement and emit `racebook action clicked` with bounded `exit_to_catalog` or `exit_to_plans`; they carry no organizer-authored content or sponsor identity.
- RaceBook useful-action dashboards must exclude `racebook action clicked.action = exit_to_catalog`. They may include `catalog create plan clicked.action = create_plan` as the higher-value Courses follow-up, while retaining `plan created` for successful persistence rather than button intent.
- Do not turn a source-revision acknowledgement into a content telemetry event. It is limited to a race identifier and proves neither that the runner altered their plan nor that an organizer change was accepted.
- The scroll-driven identity hero height/collapse, focus-time scroll reset, title clipping, single-line emergency label/number layout, and persistent emergency/social-action placement are presentation state only. They emit no event and add no scroll offset, phone number, image URL, color, or logo property to RaceBook analytics; an actual emergency or social press keeps its existing bounded action event.
- Material checklist state sync is limited to one bounded event per currently published item for users who started the checklist. Never attach persistence keys, notes, arbitrary organizer text, or aggregate checked totals. PostHog's latest observed state is period reporting, not the authoritative current state in `racebook_gear_checks`; users with no checklist row are intentionally absent from both organizer rankings. Expanded use of the published accent color across decorative RaceBook surfaces remains presentation-only.

Clearing the Courses search and omitting an empty card image rail emit no event. An owned-format press keeps the existing `catalog create plan clicked` contract with `action: refine_plan`; changing its visible label to “Open my plan” does not rename the historical bounded action or the successful `plan created` event.

## Lot 8 feedback

Favorite toasts and decorative haptics remain presentation-only. Existing successful favorite and gear interaction events retain their names and payloads; failed retries do not emit a false success event.

Trail signature (2026-11-09): the visual signature (trail blazes, cotes, ridge loader/divider, course skyline, dotted ravito rail, RaceBook hero contours) and the one-off summit celebration shown when a new plan opens emit no analytics event and change no existing event payload; the celebration's route parameter is not tracked.

Trail signature iteration (2026-11-11): runner presentation only. In-page RaceBook Course, Profile and plan view selectors become trail tabs, map/transport links and the catalog format RaceBook action become signpost buttons, catalog format distance/D+ read as cotes, tab-bar blazes move to the left of the selected icon, the hero contours are lightened and the elevation profile gains a decorative summit flag and iso-line echo. No query, row, payload, navigation target or analytics event changes. Map opens still emit the existing map-open tracking through the same handlers.

Trail signature iteration 3 (2026-11-11): presentation only. The active-state accent becomes a tri-color line (light green, amber, dark green in fixed 2:1:4 proportions) under the selected tab-bar label, the active in-page tab and the active Livret/plan segment, and RaceBook map/transport links plus catalog RaceBook actions are drawn as textured direction signs. No query, row, route, purchase gate or analytics event changes.


## Mobile presentation

The mobile catalog (`apps/mobile/app/(app)/catalog.tsx`) now shows its quick filters as kilometre-milestone `ChoiceChip`s behind a compass filter button (Favoris first, heart variant) and the race sheet favourite as a forest `HeartMark`; this is presentation only — queries, favourite writes and analytics events are unchanged. Since 2026-12-31 its search is the shared `SearchField` (magnifier, clear button); behavior is unchanged.

The RaceBook screen (`apps/mobile/app/(app)/race/[id]/racebook.tsx`) renders its last-minute update through `components/racebook/TapeAlertBanner` (orange/white tape strip, 44-point expand toggle) and passes the resolved start time to the plan invitation card; online data loading and writes are unchanged; when the API is unreachable it shows the device copy of the last published RaceBook (see `docs/03-business-rules/mobile-offline-access.md`).

Catalog search, sheet header and header buttons were restyled (`Field`, `IconAction`); analytics events and their properties are unchanged.

The RaceBook Course map and profile cards open fullscreen through watch `IconAction`s (labels `racebookMapExpand` / `racebookProfileExpand`) instead of ad-hoc square buttons; behaviour unchanged.

Weather alert, NEW markers, profile, nutrition and onboarding controls were restyled with themed components; analytics events and properties are unchanged.

Sheets and modals use the shared `SheetHeader` (dotted trail handle, slender blaze, title, watch close button) and collapsible groups use `AccordionSection` (km borne with a count or icon, forest trail along the open content); UI only, data and queries unchanged.

RaceBook access transport rows open a detail sheet (accordions with an expandable trail until 2026-12-18); the `racebook access detail opened` event is unchanged and fires on each opening.

The RaceBook Course map and profile cards are drawn without the contour corner (`contours={false}`), keeping the course visuals uncluttered.

The RaceBook hero no longer draws the course contour lines behind its header (the published elevation profile is still shown in the Course tab).

Catalog race cards no longer draw or fetch format elevation profiles; no analytics event changes.

The plan workspace bottom bar has a fourth « Nutrition » tab next to Mon plan, Récap and Paramètres. It is a shortcut, not a workspace view: it saves the current draft and pushes the existing Nutrition screen (product favourites), whose back action returns to the plan.

<!-- NEEDS REVIEW: 2026-11-30 — Mon plan polish lot: only the plan-workspace event paragraphs were re-checked; the rest of this doc was not re-read. -->
Mon plan polish (2026-11-30): the official-revision notice moved into the plan views' scroll content and still sends `official plan revision acknowledged` (race id only) from the same acknowledgement; the Nutrition push adds a `from=plan` route parameter, and the editor error screen uses `ErrorState`. No event or property is added, removed or renamed.

RaceBook onboarding guide cards now float above the RaceBook tab bar, and the post-tour « Envie d'aller plus loin ? » offer waits until the runner has opened two other tabs; « Créer mon plan » is a trail sign on the same creation path as the Course invite. Data and events are unchanged.

Guided screens never auto-open the keyboard; a guide card's acknowledgement is a secondary ticket when a ground-arrow skip sits beside it, and onboarding copy must match the real layout (RaceBook tabs are at the bottom).

The guided catalog's Trail TST shortcut reuses `racebook onboarding racebook selected` with `selection_method: 'demo_race'` (alongside `browse` and `search`) and skips `racebook onboarding race selected`, since no event sheet is opened; tabs switched by the onboarding tour do not fire `racebook tab viewed`. <!-- TODO: verify with maintainer -->

## Related Docs

Selecting or masking a private-demo format is configuration, not a runner RaceBook open or publication analytics event.

Likewise, hiding the GPX map or elevation profile is format presentation state only; do not attach these organizer choices to identified RaceBook analytics events.

- [Mobile App](../01-architecture/mobile-app.md)
- [Web App](../01-architecture/web-app.md)
- [Infrastructure](../01-architecture/infrastructure.md)
- [Auth Flows](../04-auth-and-security/auth-flows.md)

## Lot 6 presentation changes

Shared distance and clock formatting, hero sizing, neutral incomplete checklist progress, broken-image fallback, and the removal of the duplicate RaceBook plan card emit no new analytics events. Existing navigation and checklist events retain their names and bounded properties.

Versioned publication does not snapshot analytics counters. Sponsor click and impression routes accept an event only when the sponsor and placement exist in the current publication and remain effectively entitled; counter-only updates are excluded from draft-revision triggers.

Opening the organizer publication confirmation, its changed-field list, or the `…` version menu emits no runner analytics event and does not alter sponsor counters.

The admin "Messagerie" tab (bugs, feedback, race requests) and the prefilled greeting and signature of the Users tab message add no PostHog event; replies are audited in `user_notifications` and its delivery columns. The mobile inbox contact buttons reuse the existing feedback and race-request forms, and hiding a message emits no event.

RaceBook polish (2026-11-09): the runner hero keeps the format/event thumbnail but renders it blurred (`blurRadius` 24) under a 90% organizer-primary veil, so no artwork text is readable behind the identity, omits the default `Solo` participation label, appends a `J-N`/`Aujourd'hui` countdown to the date line (hidden after race day), and moves its expanded block up with the collapse so titles never overlap and metrics are never clipped. Runner wording was simplified (`Où encourager`, `Barrière horaire`, `Sac d'allègement`, `Nourriture`, `Relais {n}`, weather-alert and partial-route sentences). Access transport notes turn pasted URLs into labelled buttons (`Réserver ma navette` / `Ouvrir le lien`) and bib pickup addresses without an organizer maps link fall back to a Google Maps search (`lib/racebookTextLinks.ts`). Profile cumulative tiles show `—` until the runner touches the curve. Opening an access-note link reuses the existing external-URL path and bib pickup directions reuse the existing `map_opened` action with `bib_<location>` context; no new event or property is added.

Livret-first navigation (2026-11-09): the new `Mes courses` followed-race cards, the plan-card `Livret coureur` action, the profile `Pour mon plan` shortcuts and the reordered onboarding choice add no analytics event and change no payload; existing catalog, RaceBook and onboarding events keep their names and properties.

## Partner slot reporting (2026-11-09)

Organizer partner slots report only aggregate counters: `POST /api/racebook-partner-slots/impression` (one per reader session and slot once its tab is shown) and the counted click redirect. Presses on an organizer partner card do not emit `racebook action clicked`; default affiliate presses keep `partner_decathlon` / `partner_booking`. The publish dialog checks add no analytics event.

Catalog scroll performance (2026-11-09): the Courses list renders memoized `CatalogEventRow` rows (stable callbacks through a handler ref) over a memoized `RaceEventSummaryCard`, tunes FlatList virtualization (`initialNumToRender` 6, `maxToRenderPerBatch` 4, `windowSize` 9, `removeClippedSubviews` on Android), downsamples rail images (`resizeMethod="resize"`) and reads reduce-motion on favorite press instead of subscribing one accessibility listener per card. Presentation only: no query, payload, analytics event or favorite/update-read behavior changes.

Catalog end date (2026-11-14): `catalog.tsx` visibility/sorting now uses the event's last format day; no analytics event or property changed.

Shared-plan follow and Supporter Guide surfaces keep analytics bounded to aggregate navigation or preparation actions. They must not send a share token, plan snapshot, follower identity, supporter name, precise location, access instruction, emergency contact, or private checklist value to PostHog.
The organizer and runner follow-up changes reuse existing actions and do not introduce, rename or remove analytics events.

Moving Organizer statistics from a top-level tab to the completion rail changes navigation presentation only; the existing analytics panel, access gates, requests, and event names are unchanged.

Organizer finishing layouts do not introduce or rename analytics events.

Organizer demo request (2026-11-16): a successful « Demander une démo » submission on `/organisateurs` emits `organizer_demo_requested` (category `organizer_acquisition`, `has_phone`, and the same validated UTM attribution) through the consent-gated bridge; no e-mail, phone or race link is sent to analytics. Organizer return paths (`/organizers`, `/organizer`) are now remembered like runner returns, so an OAuth or e-mail-confirmation round-trip that lands on the site root resumes event creation instead of the planner.

## Feedback surveys

The mobile survey form emits `feedback survey answered` (`notification_id`, `found_useful`, `has_useful_text`, `has_missing_text`; never the free text) after the answer is stored, and `feedback survey review clicked` (`notification_id`) when the runner taps "Laisser un avis". The answers themselves live in `feedback_survey_responses`. The admin audience reads PostHog `racebook opened` (`event_id`, `event_name`) through the HogQL query API, excluding `$internal_or_test_user` and `role = admin` persons, and keeps only distinct ids that are Supabase Auth UUID v4. A single-user test send (one chosen account) does not query PostHog.

Organizer pricing (2026-11-22): the `/organisateurs` offer cards now show 199 / 349 / 499 € HT. No analytics event, property or consent rule changes; price strings stay out of telemetry.

Admin (2026-11-22): the « Croissance » tab (renamed from « Croissance & Utilisateurs ») opens on 30 days and shares its `/api/admin/growth?range=last30` query with the user trend of the Utilisateurs tab (same react-query key, `staleTime` 60 s).

Admin console (2026-11-22, lot 1): the Users tab is the page `/admin/runners`; `AdminUsersTab` accepts `initialSearch`, filled from `?recherche=` (the ⌘K palette sends a runner's e-mail there). The palette's user lookup reuses `GET /api/admin/users?search=`. No PostHog event is added by the console shell, its palette or its pages; the growth section is shown on `/admin` and `/admin/analytics` with the same `/api/admin/growth` query key.

Admin console (2026-11-22, lot 2): the RPC call moved to `fetchGrowthMetrics` (`lib/admin-growth.ts`, with the « RaceBook » → « Livret coureur » rename of the funnel step), shared by `/api/admin/growth` (same contract, now only on `/admin/analytics`) and `/api/admin/overview`, which calls it for the selected period, the previous period of the same length and the last 30 days (reused when the period is 30 days) to feed the dashboard KPI tiles, the runner funnel (accounts, 24 h window over, first plan within 24 h) and the activity curve. `TimeSeriesLineChart` gained optional `framed` (no card nor title, legend kept), `interactive` (hover / touch tooltip with the values of the day) and `minWidthClassName`; existing callers are unchanged. Planner visitors (PostHog) are not part of the dashboard funnel yet.

Admin console (2026-11-23, lot 4): `/admin/billing` (Ventes & facturation) and the `/organizer` « Gérer le pack dans l’admin » link emit no PostHog event; the removed « Offrir une offre partenaire » buttons emitted none either.

Admin console (2026-11-23, lot 5): `AdminUsersTab` reads and writes its own URL (`?recherche=` of the ⌘K palette, filters, sort, page, `?coureur=` profile) and no longer takes `initialSearch`; the runner profile drawer (`GET /api/admin/users/[id]`), the message history (`GET /api/admin/user-notifications`) and the organizer edition panel emit no PostHog event. The edition panel's « Activité » tab shows the reader statistics already stored by Preuves sociales; it runs no PostHog query.

## Admin audit journal (lot 7)

`app/api/admin/organizer-social-proofs/route.ts`, `app/api/admin/user-notifications/route.ts`, `app/api/admin/users/route.ts` now export their write handlers through `withAdminAudit` (`apps/web/lib/admin-audit-log.ts`): each successful or server-failed call writes one best-effort line (`organizer.social-proof`, `message.send`, `user.role`) to the admin action journal ([`admin_audit_log`](../02-database/tables/admin-audit-log.md), shown in `/admin/system/audit`). The request and response contracts, the business rules and the schema described here are unchanged.
## Web runner funnel (2026-11-22)
Product events for the organic runner path: race page, estimate, signup, checkout, purchase. All go through `trackGoogleAnalyticsEvent` (consent-gated PostHog + GA, `$internal_or_test_user` identification unchanged). The helpers live in `apps/web/lib/product-analytics.ts`.
**Naming.** The runner events already emitted by web and mobile use lowercase words with spaces (`plan created`, `quick estimate completed`, `premium checkout started`); the funnel stays in that style instead of the snake_case used by the organizer acquisition events (`organizer_landing_cta_clicked`). Existing events are reused, with added properties, where one already fired at the step; the new web-only events are `race page viewed`, `race estimate cta clicked`, `sign up started` and `sign up completed`. Web now also emits the mobile names `premium paywall viewed`, `premium checkout started`, `runner course checkout started`, `premium purchase verified` and `runner course purchase verified`, with `store: web` and `billing_provider: stripe` to separate them from RevenueCat data.
| Order | Event | Where | Properties |
|---|---|---|---|
| 1 | `race page viewed` | `RaceFunnelTracker` mounted by `PublicHeroShell` (format and event pages) | `page_type` (format or event), `slug`, `race_id`, `event_id`, `has_gpx` (route preview present), `is_upcoming`, `is_demo` |
| 2 | `race estimate cta clicked` | delegated click on any link to `/race-planner?catalogRaceId=` | `placement` (hero, sticky_bar, estimates_section, format_list, other), `page_type`, `race_id`, `source_race`, `slug` |
| 3a | `quick estimate completed` | `QuickRaceEstimate` (anonymous estimate) | existing `source: web_catalog`, `input`, plus `source_race` |
| 3b | `plan created` | `useRacePlan` (`trackPlanPersisted`) | existing properties plus `source_race` (the plan's catalog race id) |
| 4 | `sign up started` / `sign up completed` | `/sign-up` | `method` (email, google, apple), `source_race`; completed adds `email_confirmation_pending` |
| 5a | `premium paywall viewed` | `/premium` | `placement: premium_page`, `has_plan_context`, `source_race` |
| 5b | `premium checkout started` (annual) / `runner course checkout started` (course) | `/premium`, planner upgrade modal, profile | `offer` (annual or course), `purchase_type`, `placement`, `billing_provider: stripe`, `store: web`, `source_race` |
| 5c | `premium purchase verified` / `runner course purchase verified` | `CheckoutReturnTracker` (mounted in `Analytics`) | same as 5b plus `verification_source: web_entitlement_check` |
Attribution (`source_race`) is a public catalog race id only. At signup it is read from the `catalogRaceId` of the existing return path (`readCurrentReturnPath`), else from the last race remembered in `localStorage` (`runner.funnelSourceRace`, 7 days, written only after analytics consent, by `lib/race-funnel-source.ts`). `/premium` and the planner modal read the same value. No return-path normalisation, API route or Supabase column changed.
Purchase verification: starting a checkout stores the offer, source race and plan id in `localStorage` (`runner.pendingCheckout`, 2 hours, consent-gated, `lib/checkout-return.ts`). On the Stripe success return (`?billing=success`) `CheckoutReturnTracker` polls up to 6 times, 2.5 s apart, because the webhook can land after the redirect: annual requires `/api/entitlements` to report premium with an active or trialing subscription, course requires `/api/plans/:id/access` to report `source: plan_unlock`. The event is never emitted from the URL alone and the pending record is cleared after emission.
Funnel reading: `race page viewed` -> `race estimate cta clicked` -> `quick estimate completed` / `plan created` -> `sign up completed` -> `premium paywall viewed` -> checkout started -> purchase verified. Break down by `source_race` or `page_type`. Admin and internal users are excluded with the usual `$internal_or_test_user` and `role = admin` filters.
The event and hub pages pass `page_type: event`, the featured edition `slug`, `event_id`, `is_upcoming` and `is_demo` (no `race_id` or `has_gpx`, which are format-level). Known gaps: CTAs outside the hero, sticky bar, estimates section and event format list report `placement: other`; OAuth sign-up completion happens on `/auth/callback` and is not tracked; the verified-purchase return only works when Stripe returns to a page where `Analytics` is mounted with `?billing=success` (the default `/settings?billing=success`; `STRIPE_CHECKOUT_SUCCESS_URL` overrides it); the planner modal opens Stripe in a new tab, which shares the same `localStorage`.


## Course terrain touch (2026-11-26)

`OrganizerDashboard.tsx` mounts the display-only `CourseTerrainBlock` under the format GPX panel (terrain correction through `/api/organizer/races/<raceId>/terrain`). No change to this document's subject; see [Organizer Race Management](../03-business-rules/organizer-race-management.md#course-terrain-correction-2026-11-26).

Livret supporter share (2026-11-29): the shared text now names the event then the format; the `supporter guide shared` event still carries only `race_id` and `has_time`, with no personal data, and the Material tab changes (notes before the affiliate card, plan offer hidden during the celebration) add no event.

The guest account sheet events (`guest account prompt viewed`, `guest account prompt dismissed`, `guest account conversion started`) also carry `source: premium` when the sheet is opened by the Premium price (Profil › Réglages or the Premium modal); no personal data is added.

## Organizer field search (2026-12-17)

The organizer dashboard field search (« Rechercher un paramètre », Ctrl+K) emits two events through the consent-gated `trackGoogleAnalyticsEvent` bridge, from `apps/web/app/organizer/_components/dashboard/field-search-analytics.ts`. Both carry `event_category: organizer_navigation` and `edition_year`; they never carry the typed query, a format name or a field value.

| Event | When | Properties |
|---|---|---|
| `organizer field search selected` | the organizer opens a result | `field_key` (stable key of `field-search-index.ts`, `station` for an aid station), `module` (`OrganizerModuleId`) |
| `organizer field search no result` | the palette closes after a non-empty query that matched nothing | `query_length` |

Reading: frequent `field_key` values point at parameters that are hard to reach through the navigation; `no result` volume says when synonyms are missing from the index.

## Organizer assisted import (2026-12-02)

The organizer dashboard's assisted import (`Importer les informations`, open to every organizer of the event within three analyses per 24 hours) emits five events through the same consent-gated `trackGoogleAnalyticsEvent` bridge, from `apps/web/app/organizer/_components/dashboard/website-import-analytics.ts`. They follow the organizer product naming (lowercase words with spaces) and all carry `event_category: organizer_import`, `event_id` and `edition_year`. They never carry a URL, a file name, a field value or a server message.

| Event | When | Properties |
|---|---|---|
| `organizer import started` | the organizer launches a discovery | `url_count` (main URL plus additional pages), `document_count` |
| `organizer import formats found` | the discovery returns its formats | `format_count`, `assisted` (true when the sources were read by the assistant, false when only the scraper's findings are proposed) |
| `organizer import failed` | a step returns an error or the network fails; a user cancel is not a failure | `step` (`discover`, `confirm`, `analyze`, `apply`), `http_status` (0 for a network failure) |
| `organizer import allowance exhausted` | the dialog shows a used-up allowance, at most once per opening | `trigger` (`dialog_opened`, or `launch_refused` for a `429` carrying the allowance), `limit` |
| `organizer import applied` | the reviewed values are written | `event_updated`, `formats_updated` |

Funnel reading: `organizer import started` -> `organizer import formats found` -> `organizer import applied`. Admins are exempt from the allowance but still tracked; exclude them with the usual `$internal_or_test_user` filter.

## Programme editor touch (2026-12-17)

`OrganizerDashboard.tsx` adds `programme` to the field list compared by `getChangedFieldNames`, so an organizer event update that edits the programme reports `programme` among its changed fields. No new event.

Admin race favorites (2026-12-17): `/admin/analytics` shows « Top courses en favoris » under the growth section. `GET /api/admin/race-favorites` (admin gate `authorizeVideoAdmin`, service role) reads every row of `user_favorite_race_events` with its `race_events` name, date and slug (paged by `Range`), and `summarizeRaceFavorites` (`lib/admin-race-favorites.ts`) returns the totals (favorites, distinct runners, events, additions over the last 30 days) and the top 20 events by favorites. Supabase is the source of truth: the PostHog event `race favorite updated` only carries `event_id`, mixes additions and removals and is app-only, so it is not used to rank races. No PostHog event is added.

## Detail sheet (2026-12-18)

<!-- NEEDS REVIEW: 2026-12-18 — only this section and the sentences about the ravito / transport expansion and the Services rows were updated for the detail sheet; the rest of this doc was not re-read, so last_verified is not bumped. -->

Secondary information and organizer free text open in a bottom sheet instead of an inline collapse: `apps/mobile/components/themed/DetailSheet.tsx` (`DetailSheet`, `DetailSheetRow`, `DetailSheetNote`, `useDetailSheetItem`). Primary information stays visible in the list; a row is pressable (discreet forward chevron) only when it has something more to show. Four lists use it, each with one sheet for the whole list: the Livret supporter Programme (animations with a description or a place; « Y aller » builds a Maps search from the place and the edition town), `RacebookServicesSection` (services with a description; directions / website / call as labelled buttons through the same `onOpenUrl`), `RacebookAidStationsSection` (ravitos with organizer details, replacing the single-open inline expansion) and `RacebookAccessSection` (parking and shuttle rows, replacing the accordions; pasted links stay in the list and in the sheet footer). Both Livrets share the three RaceBook sections. `SupporterGuideTimelineEntry` gains an optional `description` (animation entries only, `schemaVersion` still 1): `parseProgramme()` in `apps/web/lib/supporter-guide.ts` now publishes the organizer's programme description, shown in full on the web Livret supporter and in the mobile sheet. No migration, no organizer editor change, no new analytics event: `racebook aid station opened` and `racebook access detail opened` now fire on each sheet opening. The last ravito viewed remains the target passed to the plan hand-off (`targetAidStationId`), but returning to the Livret no longer reopens it.

GPX download (2026-12-21): `races.organizer_details.gpxDisplay.allowDownload` (default `false`, organizer switch beside the route/profile switches) only adds or removes the public GPX download icon of `/courses/[slug]` and the web Livret (`PublicRaceDetail.gpxDownloadUrl`, `GET /api/race-catalog/[id]/gpx/download`, 404 when not allowed). No schema, RLS, visibility or publication change for this table or flow.

## Organizer dashboard and landing (2026-12-24)

<!-- NEEDS REVIEW: 2026-12-24 — this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

The organizer dashboard changes how it loads and saves; event names and properties are unchanged, including the assisted-import events now sent from `dashboard/website-import-dialog.tsx`. The analytics panel receives the shared request headers instead of a token. On `/organisateurs`, the UTM properties come from the browser URL.

## Organizer accessibility fixes (2026-12-26)

<!-- NEEDS REVIEW: 2026-12-26 — this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

Presentation only (loading and error states, field labels, contrast), see [Organizer Race Management](../03-business-rules/organizer-race-management.md#loading-states-and-field-labels-2026-12-26). No change to this document's subject.

## Organizer mobile header and touch targets (2026-12-26)

<!-- NEEDS REVIEW: 2026-12-26 — this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

Presentation only (text sizes, touch targets, mobile header), see [Organizer Race Management](../03-business-rules/organizer-race-management.md#organizer-mobile-header-and-touch-targets-2026-12-26). No change to this document's subject.

## Public tools (2026-12-27)

<!-- NEEDS REVIEW: 2026-12-27 — this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

Helpers in `apps/web/lib/product-analytics.ts`, consent-gated like the other web events. The values typed by the runner (distance, D+, pace, index, start time, cutoffs) are never sent.

| Event | Where | Properties |
|---|---|---|
| `tool calculated` | `/calculateur-temps-trail`, `/calculateur-km-effort`, `/calculateur-barrieres-horaires` and `/calculateur-glucides-trail`, each displayed result (not the embedded widget, nor a shared result that opens already calculated) | `tool` (trail_time, km_effort, cutoffs, carbs), `input` (trail_time and cutoffs: pace, flat10k, utmb; km_effort: race, figures; carbs: preset, figures), `source_race` when a catalogue race was chosen |
| `tool cta clicked` | the links under the result, and « Tu ne connais pas ton temps ? » in the carb form | `tool`, `target` (planner, race_page, carb_calculator, trail_time_calculator, cutoff_calculator), `source_race` |

Reading: `tool calculated` (km_effort) -> `tool cta clicked` (trail_time_calculator) -> `tool calculated` (trail_time) -> `tool cta clicked` (planner) -> `quick estimate completed` -> `sign up completed`.

## Race results (2026-12-28)

<!-- NEEDS REVIEW: 2026-12-28 — this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

Mobile, in « Mes courses ». The time typed by the runner is never sent, only its gap with the plan in percent.

| Event | When | Properties |
|---|---|---|
| `race result question viewed` | the question is shown for a race, once per screen life | `race_id` |
| `race result answered` | the answer is saved | `race_id`, `status` (finished, dnf, dns), `gap_percent` (finished only) |
| `race result nearby races viewed` | the list of races is shown | `race_id`, `nearby_race_count` |
| `race result pace accepted` | the profile pace was changed | `race_id`, `previous_pace_seconds_per_km`, `new_pace_seconds_per_km` |
| `race result next race clicked` | « Préparer » | `race_id`, `next_race_id`, `position`, `away_km` |

`plan created` gains the source `race_result`. Reading: question viewed -> answered -> next race clicked -> `plan created` (source `race_result`). Rules: [Race Results](../03-business-rules/race-results.md).

## Notification taps that start the app (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

`push notification opened` now also counts the taps that start the app, which were missing on iOS and Android, so its numbers before and after this version are not comparable. Two bounded properties are added: `reminder_kind` (`race-result`, `race-gear`, `race-fueling`, `next-race` or `unfinished-plan`, absent otherwise) and `started_app` (boolean). Hrefs, race ids and message texts stay excluded.

## Runner season (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

Mobile only. No race name, time, pace or index is sent.

| Event | When | Properties |
|---|---|---|
| `season distance chosen` | a distance is chosen for an event | `event_id`, `race_id`, `source` (season, catalog), `changed` |
| `season race status updated` | Favori, À inscrire or Inscrit is chosen | `event_id`, `race_id`, `status` |
| `season announcement shown` | the one-time popup is presented | `has_races` |
| `season announcement opened` | its button is pressed | `has_races` |
| `season goal updated` | the goal level of a race is chosen | `event_id`, `race_id`, `is_goal` (main goal), `goal_level` (`main`, `secondary`, `training`) |
| `season race removed` | a race is removed | `event_id`, `race_id` |
| `season time estimated` | the runner answers once to get times | `source` (pace, utmb, itra, past_race) |
| `season race added` | a race missing from the catalog is added | `source` (manual), `status`, `has_course` |

Reading: `season time estimated` -> `plan created`. Rules: [Runner Season](../03-business-rules/runner-season.md).

## Courses around a town and map events (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

Four mobile events, all sent from `catalog.tsx`:

| Event | Properties |
| --- | --- |
| `catalog place selected` | `radius_km` |
| `catalog map opened` | `event_count`, `has_place` |
| `catalog map marker opened` | `event_count` |
| `catalog map event opened` | `event_id`, `event_name` |

Never add the town, its coordinates or the typed text: they say where the runner lives.

## Event cover image formats and layout (2026-12-31)

<!-- NEEDS REVIEW: 2026-12-31 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

The organizer event cover accepts PNG, JPEG, WebP and AVIF and its preview is stacked in the side rail, see [Organizer Race Management](../03-business-rules/organizer-race-management.md). No change to this document's subject.

## « À emporter » (2026-12-31)

<!-- NEEDS REVIEW: 2026-12-31 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

`race pack opened` is emitted when a runner presses « Voir la répartition » in the mobile Nutrition tab, before navigation. Properties: `source`, `has_plan`, `race_id`. `plan created` gains the source `race_pack`. Products, quantities and ticks are never sent. Nutrition ticks are left out of the gear events (`loadRacebookGearChecks` ignores their prefix), so `racebook gear item state synced` keeps its meaning.

Reading: `race pack opened` -> `premium paywall viewed` -> course checkout -> purchase verified. Rules: [Mobile app](../01-architecture/mobile-app.md#à-emporter-2026-12-31).
