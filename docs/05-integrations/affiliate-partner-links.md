---
title: Affiliate Partner Links
# Supporter Guide structured access (2026-12-21): `SupporterGuidePayload.practical.access[]` gains optional `parkings` and `shuttleLines` (`SupporterGuideParking`, `SupporterGuideShuttleLine` in @trailplanner/shared, schemaVersion still 1, free text kept for older clients), built by `apps/web/lib/supporter-guide.ts` with the RaceBook rules (format list wins over the event list, hidden when the format switches the section off); the Livret supporter « Pratique » tab (web `SupporterGuideView.tsx`, mobile `courses/supporter-guide/[raceId].tsx` via `buildGuideAccessPresentation`) shows one block per parking and shuttle line like the RaceBook; no migration.
# Structured access display (2026-12-21): the RaceBook Accès sheet and the web Livret « Venir sur place » now render each structured parking (`access.parkings[]`) and shuttle line (`access.shuttleLines[]`) as its own block (address, capacity, free/paid, days, times incl. a lone start or end time, frequency, note, labelled Maps / booking buttons) instead of one flattened text line with raw Maps URLs; helpers `apps/mobile/lib/racebookAccessFormat.ts` and `apps/web/lib/livret-access-format.ts`; legacy free text unchanged; no schema, contract or analytics change.
scope: integration

# Powder dosing (2026-12-08): the planner reads products at the plan's powder doses (planner_values.powderDoses); no change to this document's subject.
last_verified: 2026-12-21
# Consent popup (2026-12-17): new profile.emailConsent.prompt locale keys (the popup mentions partner promo codes but adds no partner link); no partner-link behavior change.
# E-mail consent copy (2026-12-17): new auth.signUp.marketingConsentLabel and profile.emailConsent locale keys; no partner-link copy, key or behavior changes.
# Product catalogue copy (2026-12-13): new productSettings.catalog and productSettings.selectionBar locale keys for /settings; no partner-link copy, key or behavior changes.
# Structured runner-info phase (2026-11-15): additive start-area, briefing and key-rule objects coexist with historical strings for old mobile compatibility; equipment control checkpoints and short notes are optional runner guidance.
# Structured bib phase (2026-11-15): required and third-party document kinds are optional JSON lists rendered as runner-facing guidance; historical free text remains visible as conversion source and no persisted runner checklist is introduced.
# Structured access phase (2026-11-15): optional parking and shuttle collections use geocoded locations, bounded notes and edition-day schedules; event inheritance and historical text fallbacks remain intact, while public pages expose summaries only.
# Structured cutoff phase (2026-11-15): optional day offsets make overnight and multi-day aid-station/final cutoffs deterministic; missing offsets preserve the historical clock heuristic, and relay clock columns remain text normalized client-side.

ai_priority: medium
related_files:
  - apps/web/lib/racebook-partner-slots.ts
  - apps/web/lib/partner-links.ts
  - apps/web/lib/partner-links.test.ts
  - apps/web/app/api/admin/partner-links/route.ts
  - apps/web/app/api/admin/partner-links/route.test.ts
  - apps/web/app/api/partner-links/route.ts
  - apps/web/app/api/partner-links/route.test.ts
  - apps/web/app/admin/page.tsx
  - apps/web/app/admin/_components/AdminPartnerLinksTab.tsx
  - apps/mobile/lib/partnerLinks.ts
  - apps/mobile/lib/partnerLinks.test.ts
  - apps/mobile/app/(app)/race/[id]/racebook.tsx
  - apps/mobile/components/racebook/RacebookGearSection.tsx
  - apps/mobile/components/racebook/RacebookServicesSection.tsx
  - apps/web/locales/fr.ts
  - apps/web/locales/en.ts
  - apps/web/locales/types.ts
  - supabase/migrations/20260928123934_add_partner_link_settings.sql
  - supabase/tests/partner_link_settings_checks.sql
related_tables:
  - partner_link_settings
  - affiliate_offers
---

# Affiliate Partner Links

<!-- NEEDS REVIEW: 2026-11-30 — listed here through related_files for presentation-only mobile fixes (PR #952: catalogue cards, RaceBook map preview, loader, plan lookup order; then the Livret coureur Ravitos conditions cards: weather sky band, tronçon terrain); this doc was not re-verified -->

The runner RaceBook no longer shows an « Où encourager » Course sub-tab: supporter points live only in the Livret supporter, and Course sub-tab keys now come from `apps/mobile/lib/racebookCourseTabs.ts` (tested so the tab cannot silently return through a merge). Its « Livret supporter · Partager à mes proches » entry is an interactive `TopoCard` with localized copy. The Supporter Guide Séjour section renders the edition `lodging` slot through the same `RacebookServicesSection` partner card (Booking.com affiliate, organizer partner or hidden).

The Supporter Guide Stay section reuses the published lodging slot semantics. V1 identifies the default Booking.com slot but does not expose a raw destination URL; partner destinations remain behind the existing counted redirect boundary.

The shared mobile RaceBook screen now also renders additive third-party bib-pickup conditions. Booking/Decathlon destination resolution, affiliation disclosure, outbound analytics, and URL validation remain unchanged.

The admin page's messaging inbox (bugs, feedback, race requests) and user-message actions are separate operational surfaces. They do not share partner-link configuration, destinations, caches, or the atomic partner settings upsert.

The header-attached workspace switch, full-width profile chart and plan unlock badge do not change partner links or their tracking.

Chronological cutoff resolution, the Courses image placeholder and plan access gating do not change partner links or their tracking.

The race-workspace header toolbar/footer layout (lot 10) does not change partner-link resolution, placement, click tracking, or destinations.

The admin studio (`/admin/content/studio`, formerly `/admin/video-generator`) does not share partner-link configuration, persistence, destinations, or analytics. Neither do the Publications screens (`/admin/content/*`, formerly `/admin/publications`) (Instagram Reels publishing, [instagram-publishing.md](instagram-publishing.md)).

Moving official timing into the shared RaceBook header and removing its duplicate Trace row does not change partner-link resolution, placement, click tracking, or destinations.

La carte Decathlon mobile apparaît après la checklist Matériel et utilise une formulation sans nombre : les données publiées ne permettent pas de distinguer fiablement tout ce qui s'achète. La destination, la mention d'affiliation et l'action analytics bornée restent inchangées. Booking reste dans Services.

RaceBook personal passage interpolation emits no partner click and does not alter affiliate attribution.

> Terminologie : les textes français destinés aux utilisateurs emploient **Livret coureur** et les textes anglais **Race Book**. Les identifiants techniques stables — routes, événements analytics, objets de base de données et valeurs historiques — conservent `racebook`.

## Purpose

RaceBook owner-only plan reflection is separate from affiliate presentation. It must not pass personal timing, products, equipment completion, or official-revision state to a partner link or its analytics.

Centralize Booking and Decathlon outbound destinations, switch each partner from its normal URL to its affiliate URL without changing mobile code, and expose them in the relevant RaceBook preparation surfaces.

## Key Concepts

- The Admin `Liens partenaires` tab is the only current partner-link management surface; the separate `Preuves sociales` tab has no access to these destinations or flags.
- Each partner has a standard URL, optional affiliate URL, affiliate-mode flag, and global enabled flag.
- `resolvePartnerLinkUrl` defines the shared selection rule: disabled means no URL; otherwise use the affiliate URL only when explicitly enabled, falling back to the standard URL.
- `GET /api/partner-links` is the public, read-only consumer contract. It returns only enabled resolved destinations plus the affiliation flag; raw configuration and disabled rows stay private.
- Mobile loads this additive contract with the RaceBook. Booking appears in the permanent Services tab; Decathlon appears after the Matériel checklist with non-numeric copy.

## Admin Flow

`GET /api/admin/partner-links` and `PUT /api/admin/partner-links` require a bearer session whose trusted Auth `app_metadata` grants admin access. The route uses the service credential only after that check. The update validates both partner configurations and performs one PostgREST upsert, recording the admin user id and a shared timestamp.

The UI disables affiliate mode until an affiliate URL exists and previews the URL that would currently resolve. Both partners are seeded disabled, so deployment alone cannot publish outbound links.

## Mobile Consumer Contract

Mobile calls the narrow server endpoint instead of reading `partner_link_settings`. The response is CDN-cached for five minutes and degrades to an empty collection on request or validation failure so partner availability cannot make the RaceBook unavailable. The client accepts one HTTPS destination per known partner and renders the configured URL unchanged. Booking remains in Services with `action_context: services`; Decathlon follows the Matériel checklist with `action_context: equipment` and generic copy because the destination contract cannot reliably distinguish purchasable unchecked items. Analytics records only the bounded partner key/context, never a checklist count or destination. Booking location/date parameters and Decathlon equipment-query parameters remain out of scope until their approved deep-link formats are known.

RaceBook gear-checklist analytics are independent from this contract: loading or toggling gear does not alter partner visibility, destinations, or outbound-link tracking.

## Disclosure

Standard links are not described as affiliate links. Each mobile surface discloses that Pace Yourself may receive a commission without additional cost to the runner only when its rendered destination is actually affiliate-backed.

## Validation

- Route tests cover loading, atomic upsert mapping, trusted actor audit, and rejection of affiliate mode without a URL.
- Public-route tests cover resolved standard/affiliate destinations, enabled-row filtering, cache headers, and upstream failure.
- Mobile normalization tests reject malformed, duplicated, unsupported, or non-HTTPS destinations.
- `supabase/tests/partner_link_settings_checks.sql` verifies RLS, privileges, seed rows, service updates, and database constraints.

## Gotchas

- Course weather (2026-11-23, lot 1; inline since 2026-11-25): the RaceBook screen (`apps/mobile/app/(app)/race/[id]/racebook.tsx`) shows a compact display-only MET Norway weather row inside each card of its Course › Ravitos list (start, aid stations, finish) — at the runner's planned passage with a linked plan, over the field's likely passage hours otherwise — and one status/attribution line under the list (`components/course-weather/CourseWeatherPassage.tsx`). It is fed by `GET /api/race-weather`, not by this data; it changes no stored row, no pacing or nutrition calculation and not the organizer weather plan.
- Course terrain (2026-11-26, lot 2): the RaceBook Course › Tracé profile card (`apps/mobile/app/(app)/race/[id]/racebook.tsx`, `RacebookElevationProfile` `terrain` prop) draws a display-only OpenStreetMap terrain band under the curve, a class-share summary and « © OpenStreetMap contributors » (`components/course-terrain/`). It is fed by `GET /api/race-terrain`, not by this data; it changes no stored row and no pacing or nutrition calculation.
- The Livret quick-return header (`apps/mobile/hooks/useQuickReturnHeader.ts`) is presentation-only: the compact hero and Livret/plan switch hide and reappear on scroll, and nothing about the data, publication, partner, offline or analytics contracts described here changes.
- Shared web locale types also carry the account pages copy (`auth.shared` cross links, `auth.callback`) , the nutrition list copy (`productSettings`) and the profile copy (`profile.eyebrow`, `profile.premiumModal.unavailable`, 2026-11-23). They now also carry the planner race-picker copy (`raceCatalog.clearSearch`, `resultsCount`, `quickFilters`) and navigation and not-found accessibility copy. That extension is unrelated to partner-link resolution and must not change allowlisting, attribution, or outbound click behavior.

- Central plan paywall CTAs are not partner-link surfaces and must not resolve or track affiliate destinations.

- Catalog plan CTAs and the RaceBook/Mon plan workspace switch do not resolve, display, or track a partner link. Partner disclosure remains limited to the existing eligible mobile partner surfaces.

- The RaceBook plan CTA is independent from the partner-link contract. Opening or refining a runner plan never changes a Booking or Decathlon destination.
- Affiliate-network URLs may use a tracking-network host rather than the merchant host, so validation requires HTTPS but does not hard-code Booking or Decathlon hostnames.
- Do not display cached prices or stock from these configuration rows; they store destinations only.
- The older `affiliate_offers` table (product catalog offers) has had no route since 2026-12-29 and is not a replacement for these global partner destinations.
- Admin changes can take up to five minutes to leave the public CDN cache; pull-to-refresh then reloads the mobile partner contract.
- The Services tab remains visible even if the partner request temporarily fails. That failure shows its ordinary empty state and does not re-enable organizer-authored services whose module is inactive.
- Adding another Admin tab must not merge its persistence with the partner-link atomic upsert. Social proofs and partner destinations remain separate service-only contracts.
- The owner-only Livret/Mon plan switch can reuse a saved-plan editor warm state only for the exact plan id; personal duration, pace and departure appear in the Livret hero, while compact ravito passage/segment timing and its late warning remain local presentation. None of those values may become partner-link parameters, destinations, or analytics properties.

Trail signature (2026-11-09): the runner RaceBook screen adds presentation only: faint contour lines in the hero derived from the already-loaded course elevation profile (drawn only when the organizer publishes it through `gpxDisplay.showElevationProfile`) and a ridge-line divider inside the course essentials card. It reads and writes no row of this domain and changes no query, payload or analytics event.

Trail signature iteration (2026-11-11): runner presentation only. In-page RaceBook Course, Profile and plan view selectors become trail tabs, map/transport links and the catalog format RaceBook action become signpost buttons, catalog format distance/D+ read as cotes, tab-bar blazes move to the left of the selected icon, the hero contours are lightened and the elevation profile gains a decorative summit flag and iso-line echo. No query, row, payload, navigation target or analytics event changes.


## Mobile presentation

The RaceBook screen (`apps/mobile/app/(app)/race/[id]/racebook.tsx`) renders its last-minute update through `components/racebook/TapeAlertBanner` (orange/white tape strip, 44-point expand toggle) and passes the resolved start time to the plan invitation card; online data loading and writes are unchanged; when the API is unreachable it shows the device copy of the last published RaceBook (see `docs/03-business-rules/mobile-offline-access.md`).

`RacebookGearSection` presents mandatory gear as a stamped checklist (session-stable stamp rotation, static dotted progress trail, 44-point rows); gear-check storage and partner slots are unchanged.

The RaceBook Course tab (Tracé, Ravitos, Où encourager) uses `TrailTabs` with `stretch` + `scrollable`: tabs share the full width, the active one on a raised painted wooden plank and the others on flat bare-wood planks. The Livret / plan bib switch is 56 points high (`RACE_WORKSPACE_SWITCH_HEIGHT`).

The RaceBook Course map and profile cards open fullscreen through watch `IconAction`s (labels `racebookMapExpand` / `racebookProfileExpand`) instead of ad-hoc square buttons; behaviour unchanged.

The RaceBook weather alert renders through the same `TapeAlertBanner` as the last-minute message (replacing the former inline alert card); data unchanged.

Sheets and modals use the shared `SheetHeader` (dotted trail handle, slender blaze, title, watch close button) and collapsible groups use `AccordionSection` (km borne with a count or icon, forest trail along the open content); UI only, data and queries unchanged.

The RaceBook Course map and profile cards are drawn without the contour corner (`contours={false}`), keeping the course visuals uncluttered.

The RaceBook hero no longer draws the course contour lines behind its header (the published elevation profile is still shown in the Course tab).

RaceBook onboarding guide cards now float above the RaceBook tab bar, and the post-tour « Envie d'aller plus loin ? » offer waits until the runner has opened two other tabs; « Créer mon plan » is a trail sign on the same creation path as the Course invite. Data and events are unchanged.

The RaceBook onboarding tour only switches tabs, scrolls and highlights zones; it changes no data or visibility. Onboarding refers to the Trail TST seed ids, so they must stay stable.

## Related Docs

Supporter `S’y rendre` and `Voir le plan` actions open organizer-authored access URLs directly. They are not affiliate destinations and must not pass through partner redirects or counters.

- [`partner_link_settings`](../02-database/tables/partner-link-settings.md)
- [Web App Architecture](../01-architecture/web-app.md)
- [Analytics](analytics.md)

The labeled RaceBook Maps action, shared distance formatting, and plan-switch visual standardization do not change affiliate destinations, redirect accounting, or partner parameters.

Booking and Decathlon remain outside the versioned RaceBook snapshot. Mobile loads their current server-resolved destinations in parallel with published RaceBook content; restoring a RaceBook version never restores or rewrites a partner destination.

Progressive plan disclosure (2026-11-09): the plan is optional in the RaceBook. Runners without an owned plan for the format see no `Livret officiel | Mon plan` switch, no `Temps prévu`/`Allure` hero metrics and an unattached hero; the only plan entry is the discreet `RacebookPlanInviteCard` at the end of the Course route/ravitos sub-tabs (hidden in guided RaceBook onboarding, for past races and when D+ is unknown). Once a plan exists, the switch (labelled `Mon plan`) and plan metrics appear and the plan keeps enriching the Livret. This is runner presentation only: it reads and writes no row of this domain.

RaceBook polish (2026-11-09): the runner hero keeps the format/event thumbnail but renders it blurred (`blurRadius` 24) under a 90% organizer-primary veil, so no artwork text is readable behind the identity, omits the default `Solo` participation label, appends a `J-N`/`Aujourd'hui` countdown to the date line (hidden after race day), and moves its expanded block up with the collapse so titles never overlap and metrics are never clipped. Runner wording was simplified (`Où encourager`, `Barrière horaire`, `Sac d'allègement`, `Nourriture`, `Relais {n}`, weather-alert and partial-route sentences). Access transport notes turn pasted URLs into labelled buttons (`Réserver ma navette` / `Ouvrir le lien`) and bib pickup addresses without an organizer maps link fall back to a Google Maps search (`lib/racebookTextLinks.ts`). Profile cumulative tiles show `—` until the runner touches the curve. This is runner presentation only: no row, contract or tracking of this domain changes.

## Organizer partner slots (2026-11-09)

The Decathlon (Matériel) and Booking (Services) cards are partner slots. The default remains the resolved affiliate link and its disclosure. When a published Signature RaceBook replaces a slot with an organizer partner, mobile renders the partner name, logo, headline and `Découvrir` action through the counted `/api/racebook-partner-slots/:slot/click` redirect, without the affiliate disclosure and without a `partner_*` RaceBook action; a hidden slot renders no card. The partner-links endpoint and affiliate destinations are unchanged.

Runner copy and saved-plan layout changes do not modify affiliate labels, destinations or partner-slot behavior.

Admin console (2026-11-22, lot 1): the « Liens partenaires » tab is the page `/admin/catalog/partners` (same `AdminPartnerLinksTab`, same API); `/admin?onglet=partenaires` redirects there.

Locale verification (2026-12-13): `apps/web/locales/fr.ts` / `en.ts` add the `/settings` catalogue copy (`productSettings.catalog`: filters, sort, empty states, macro labels; `productSettings.selectionBar`). No partner label, Booking/Decathlon string, disclosure, destination or `productSettings.promo` key is touched; `locales/types.ts` is unchanged.

Locale verification (2026-12-04): `apps/web/locales/types.ts` is now derived from `fr.ts` and both dictionaries gain `navigation.language` (the label of the language picker). No partner-link copy, key or behavior changes.

Locale verification (2026-11-23): the `apps/web/locales/fr.ts` / `en.ts` change of this date only rewrites the planner premium-modal copy (title, description, price fallback, features, subscribe label, pop-up message) and the catalog results count (`{count} événement(s) à venir`). No partner label, Booking/Decathlon string, disclosure or destination is touched, `locales/types.ts` keeps the same shape, and the affiliate contract above is unchanged.

## Admin audit journal (lot 7)

`app/api/admin/partner-links/route.ts` now exports its write handler through `withAdminAudit` (`apps/web/lib/admin-audit-log.ts`): each successful or server-failed call writes one best-effort line (`partner.links`) to the admin action journal ([`admin_audit_log`](../02-database/tables/admin-audit-log.md), shown in `/admin/system/audit`). The request and response contracts, the business rules and the schema described here are unchanged.

Display only (2026-11-29): the Material affiliate card is shown below the checklist, never as the first block, and disappears once every item is ticked; a lodging-only "Séjour" tab of the Livret supporter is merged at the end of "Pratique". Redirects, counted clicks, slots and impressions are unchanged.

Mobile Matériel tab (2026-11-29, phone review of PR #950): the organizer's general instruction (notes) is shown before the affiliate or partner card, which is always the last block, and the « Envie d'aller plus loin ? » offer is hidden while the « Sac prêt ! » celebration is displayed; the display rules of the offer are unchanged.

Brand promo codes (2026-12-08): the `productSettings.promo` locale keys belong to the partner brand promo codes of the product catalogs ([brand_promo_codes](../02-database/tables/brand-promo-codes.md)), managed on the same `/admin/catalog/partners` page under the Booking/Decathlon cards. They are a separate table and route (`/api/brand-promos`) and never share the partner-link atomic upsert, destinations or disclosure.

## Detail sheet (2026-12-18)

<!-- NEEDS REVIEW: 2026-12-18 — only this section and the sentences about the ravito / transport expansion and the Services rows were updated for the detail sheet; the rest of this doc was not re-read, so last_verified is not bumped. -->

Secondary information and organizer free text open in a bottom sheet instead of an inline collapse: `apps/mobile/components/themed/DetailSheet.tsx` (`DetailSheet`, `DetailSheetRow`, `DetailSheetNote`, `useDetailSheetItem`). Primary information stays visible in the list; a row is pressable (discreet forward chevron) only when it has something more to show. Four lists use it, each with one sheet for the whole list: the Livret supporter Programme (animations with a description or a place; « Y aller » builds a Maps search from the place and the edition town), `RacebookServicesSection` (services with a description; directions / website / call as labelled buttons through the same `onOpenUrl`), `RacebookAidStationsSection` (ravitos with organizer details, replacing the single-open inline expansion) and `RacebookAccessSection` (parking and shuttle rows, replacing the accordions; pasted links stay in the list and in the sheet footer). Both Livrets share the three RaceBook sections. `SupporterGuideTimelineEntry` gains an optional `description` (animation entries only, `schemaVersion` still 1): `parseProgramme()` in `apps/web/lib/supporter-guide.ts` now publishes the organizer's programme description, shown in full on the web Livret supporter and in the mobile sheet. No migration, no organizer editor change, no new analytics event: `racebook aid station opened` and `racebook access detail opened` now fire on each sheet opening. The last ravito viewed remains the target passed to the plan hand-off (`targetAidStationId`), but returning to the Livret no longer reopens it.

Public tools navigation (2026-12-27): `locales/fr.ts` and `locales/en.ts` gain only `navigation.tools` (« Outils » / « Tools »). No change to this document's subject.

Partners page copy (2026-12-31): `locales/fr.ts` and `locales/en.ts` only change `partners.about` and `partners.appearance`. No change to this document's subject.

Plans of races without a GPX (2026-12-27): `locales/fr.ts` and `locales/en.ts` only change planner texts (`racePlanner.raceCatalog`, `racePlanner.sections.courseProfile.empty`). No change to this document's subject.
