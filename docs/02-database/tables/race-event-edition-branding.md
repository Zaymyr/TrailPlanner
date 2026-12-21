---
title: race_event_edition_branding
# Supporter Guide structured access (2026-12-21): `SupporterGuidePayload.practical.access[]` gains optional `parkings` and `shuttleLines` (`SupporterGuideParking`, `SupporterGuideShuttleLine` in @trailplanner/shared, schemaVersion still 1, free text kept for older clients), built by `apps/web/lib/supporter-guide.ts` with the RaceBook rules (format list wins over the event list, hidden when the format switches the section off); the Livret supporter « Pratique » tab (web `SupporterGuideView.tsx`, mobile `courses/supporter-guide/[raceId].tsx` via `buildGuideAccessPresentation`) shows one block per parking and shuttle line like the RaceBook; no migration.
# Structured access display (2026-12-21): the RaceBook Accès sheet and the web Livret « Venir sur place » now render each structured parking (`access.parkings[]`) and shuttle line (`access.shuttleLines[]`) as its own block (address, capacity, free/paid, days, times incl. a lone start or end time, frequency, note, labelled Maps / booking buttons) instead of one flattened text line with raw Maps URLs; helpers `apps/mobile/lib/racebookAccessFormat.ts` and `apps/web/lib/livret-access-format.ts`; legacy free text unchanged; no schema, contract or analytics change.
scope: database
last_verified: 2026-12-21
# Structured runner-info phase (2026-11-15): additive start-area, briefing and key-rule objects coexist with historical strings for old mobile compatibility; equipment control checkpoints and short notes are optional runner guidance.
# Structured bib phase (2026-11-15): required and third-party document kinds are optional JSON lists rendered as runner-facing guidance; historical free text remains visible as conversion source and no persisted runner checklist is introduced.
# Structured access phase (2026-11-15): optional parking and shuttle collections use geocoded locations, bounded notes and edition-day schedules; event inheritance and historical text fallbacks remain intact, while public pages expose summaries only.
# Structured station phase (2026-11-15): optional amenities, supporter access and maximum-stop metadata remain in organizer JSON; runner surfaces prefer them while preserving legacy notes, and planner pauses only warn when they exceed the organizer limit.
# Structured cutoff phase (2026-11-15): optional day offsets make overnight and multi-day aid-station/final cutoffs deterministic; missing offsets preserve the historical clock heuristic, and relay clock columns remain text normalized client-side.
ai_priority: high
# Organizer UI note (2026-11-13): branding preview uses the contextual rail on wide screens; logo and color draft/publish contracts are unchanged.
related_files:
  - supabase/migrations/20260907171043_add_racebook_edition_branding.sql
  - supabase/migrations/20260928192654_update_default_racebook_accent_color.sql
  - supabase/tests/racebook_branding_checks.sql
  - apps/web/lib/racebook-branding.ts
  - apps/web/lib/racebook-branding.test.ts
  - apps/web/app/api/organizer/editions/[id]/branding/route.ts
  - apps/web/app/api/organizer/editions/[id]/branding/route.test.ts
  - apps/web/app/api/racebook-sponsors/route.ts
  - apps/web/app/api/racebook-sponsors/route.test.ts
  - apps/web/app/organizer/_components/dashboard/branding-editor.tsx
  - apps/mobile/lib/racebookSponsorPresentation.ts
  - apps/mobile/lib/racebookSponsors.ts
  - apps/mobile/lib/racebookBranding.test.ts
  - apps/mobile/app/(app)/race/[id]/racebook.tsx
  - apps/mobile/components/racebook/RacebookAccessSection.tsx
  - apps/mobile/components/racebook/RacebookAidStationsSection.tsx
  - apps/mobile/components/racebook/RacebookBibSection.tsx
  - apps/mobile/components/racebook/RacebookGearSection.tsx
  - apps/mobile/components/racebook/RacebookServicesSection.tsx
  - apps/mobile/components/racebook/RacebookStructuredCourseSections.tsx
  - apps/mobile/components/racebook/RacebookCollapsibleHero.tsx
  - packages/design-system/src/branding.ts
related_tables:
  - race_event_edition_branding
  - race_event_editions
  - organizer_edition_entitlements
---

# `race_event_edition_branding`

<!-- NEEDS REVIEW: 2026-11-30 — listed here through related_files for presentation-only mobile fixes (PR #952: catalogue cards, RaceBook map preview, loader, plan lookup order; then the Livret coureur Ravitos conditions cards: weather sky band, tronçon terrain); this doc was not re-verified -->

The runner RaceBook no longer shows an « Où encourager » Course sub-tab: supporter points live only in the Livret supporter, and Course sub-tab keys now come from `apps/mobile/lib/racebookCourseTabs.ts` (tested so the tab cannot silently return through a merge). Its « Livret supporter · Partager à mes proches » entry is an interactive `TopoCard` with localized copy. The Livret supporter reuses `RacebookCollapsibleHero` (new optional `metricsOverride` for races / distances / days) with the default Pace Yourself theme, never organizer branding.

The initial Supporter Guide keeps Pace Yourself design tokens and does not expose draft edition branding. Existing RaceBook branding publication and module rules are unchanged.

Branding availability can be supplied by the exact `module.branding` feature grant. A manual invoice line describing branding is only a legal/commercial snapshot and does not itself create that grant.

The shared RaceBook screen accepts additive bib-pickup conditions, but branding resolution and its primary/accent ownership remain unchanged. The new Dossard copy continues to use app-owned semantic and control colors.

Valid organizer color changes autosave to the private draft after an 800 ms debounce and expose a local save state. Publication remains a separate explicit action and still copies the complete draft atomically to published fields.

The Livret / plan switch now uses the published primary and on-primary colors in the Livret (application brand green in the plan) as part of the header; no branding field changes.

The Courses image placeholder uses application brand colors, not edition branding; chronological cutoff display keeps the application semantic colors.

The published edition logo (44×36 neutral surface) sits at the right end of the RaceBook title row (lot 10 had put it in a footer row after the metrics, removed on 2026-11-30); the hero keeps the organizer image, primary veil and on-primary text colors. No branding field or fallback changes.

The shared Plan/RaceBook header changes layout only: RaceBook still resolves published primary/on-primary colors and keeps its organizer image, logo (title row) and additional actions (links and emergency call in the top row). No branding field or fallback changes.

La présentation mobile limite la couleur principale publiée à l'en-tête et aux repères d'identité, et la couleur d'accent au tracé et aux repères de ravito. Les cases, liens, sélecteurs et boutons utilisent la palette Pace Yourself. En mode compact, l'image disparaît sous un fond principal uni ; en mode déplié, un voile renforcé protège le contraste. Les liens sociaux sont regroupés dans une feuille ouverte par un unique contrôle de 44 points.

RaceBook ravito cards continue to consume the resolved edition theme, but no longer render official or personal nutrition product lists. This presentation change does not alter the branding contract or its fallback rules.

RaceBook personal passage-time interpolation preserves the edition branding contract and requires no new branding field. Its compact green passage/segment timing, red official cutoff, and late-warning icon keep application-owned semantic colors. The prominent departure clock and emergency-dependent hero height are layout-only.

> CTA scope: the RaceBook plan CTA uses the resolved published theme only for presentation. Its runner-owned plan lookup neither reads nor changes edition branding.

> Terminologie : les textes français destinés aux utilisateurs emploient **Livret coureur** et les textes anglais **Race Book**. Les identifiants techniques stables — routes, événements analytics, objets de base de données et valeurs historiques — conservent `racebook`.

## Purpose

Owner-specific plan duration and pace in the Livret hero, plus the tappable personal reflection on an official ravito, use the existing published RaceBook presentation context; they introduce no edition branding field or separate runner-specific branding state.

Stores one draft and one published RaceBook identity for a canonical event edition. Every format attached to that edition uses the same published colors and module switch; no per-format activation is required. A valid published logo is runner-visible in the RaceBook hero and loading composition.

## Key Concepts

- The organizer portal edits the draft and previews it locally.
- Publication atomically copies all draft values to the published fields.
- Runner and mobile preview payloads expose only published values, including a valid HTTPS logo, and return no RaceBook payload for a format explicitly masked from the organizer demo. The shared resolver remains the final URL and color validation boundary.
- Editing the draft requires active event membership and a selected `branding` module. Branding has no independent publish action: the draft logo and colors are copied into each format snapshot by the normal format or edition publication. A downgrade masks the published identity without deleting history.
- Pace Yourself keeps typography, neutral surfaces, navigation, layout, sponsor placements, the compact unframed partner-row geometry, and semantic danger/warning/info colors.
- Focused Matériel, Dossard, access, ravito, Services and structured Course components receive the already-resolved theme explicitly; they neither fetch nor resolve draft branding themselves. Accent surfaces and contrast-safe accent foreground/graphic variants identify checklist completion, decorative location/service actions, partner actions, structured course cards, and the ravito chronology rail/segments; cutoff warnings, late-passage disclosure, owner-only personal timing, and other semantic copy retain app-owned meaning.
- Branding can recolor the linked bib address, but its two-line clamp and complete accessibility label remain app-owned presentation behavior.
- The published primary identity also colors the scroll-driven hero that replaces the native RaceBook header. Its persistent top row (quiet back with the event name, 44-point social action, emergency call as a pill with its number or a danger round, all in the same place expanded and collapsed), long-title clipping, safe-area handling, focus-time expansion reset, and system-status icon style remain app-owned and store no additional branding state. The mounted hero chooses light or dark system icons from the resolver's `onPrimaryColor`; light loading/error surfaces keep the application default.

## Columns

| Column | Rules | Meaning |
| --- | --- | --- |
| `edition_id` | UUID primary key, edition FK with cascade | Shared edition scope and one-row uniqueness. |
| `draft_logo_url` | nullable HTTPS URL | Organizer working logo. |
| `draft_primary_color` | `#RRGGBB`, default `#2D5016` | Working interaction color. |
| `draft_accent_color` | `#RRGGBB`, default `#3F6F8F` | Working graphic and decorative-surface accent. |
| `published_logo_url` | nullable HTTPS URL | Runner-visible published edition logo. |
| `published_primary_color` | nullable `#RRGGBB` | Runner-visible interaction color after publication. |
| `published_accent_color` | nullable `#RRGGBB` | Runner-visible graphic accent after publication. |
| `published_at` | nullable timestamp | Explicit publication marker. |
| `created_at`, `updated_at` | UTC timestamps | Audit fields. |

The published-state constraint keeps all published values null before first publication and requires both colors when `published_at` is present.

## Foreign Keys

- `edition_id -> race_event_editions.id on delete cascade`

Edition and event deletion routes collect branding Storage paths before the database cascade, then delete the orphaned objects after a successful database mutation.

## Indexes

The primary key on `edition_id` is the only lookup required and enforces one branding row per edition.

## RLS Policies

RLS is enabled with no client policies. `PUBLIC`, `anon`, and `authenticated` have no table privileges or publish-function execution. Only `service_role` can read or mutate the row and execute the invoker-security publication function. Organizer routes verify session, membership, edition ownership, and module selection for drafts, then additionally verify Signature for publication.

## Business Invariants

- Colors accept exactly six hexadecimal digits and are normalized to uppercase at the API boundary.
- The Pace Yourself fallback identity uses forest green `#2D5016` and alpine blue `#3F6F8F`. The follow-up accent migration updates stored rows only when their matching primary/accent pair still equals the former application defaults, preserving organizer-customized palettes.
- Logos accept PNG, JPEG, WebP, or AVIF only, must match their binary signature and declared MIME type, and cannot exceed 5 MB.
- Logos live in `race-images/organizer-branding/{editionId}/`.
- Replaced unpublished logos, superseded published logos, and logos belonging to deleted editions/events are removed from Storage when no draft or published field still references them.
- `publish_racebook_edition_branding(uuid)` copies logo and both colors in one SQL update and timestamps the publication.
- After publication, the organizer response resolves the copied HTTPS logo while `RACEBOOK_EDITION_LOGO_ENABLED` is enabled; the route test also verifies cleanup of the superseded published object.
- The additive public sponsors payload always includes defaults when no valid published identity exists.
- The shared design-system resolver chooses contrasting text for both solid colors, derives light surfaces/borders, and derives WCAG-oriented text and graphic variants for use on white. Accent covers route/progress graphics plus related non-semantic cards and positive information highlights; warning, danger and information semantics keep Pace Yourself colors.

## Common Queries

```sql
select draft_logo_url, draft_primary_color, draft_accent_color,
       published_logo_url, published_primary_color, published_accent_color, published_at
from race_event_edition_branding
where edition_id = :edition_id;
```

## Gotchas

- Course weather (2026-11-23, lot 1; inline since 2026-11-25): the RaceBook screen (`apps/mobile/app/(app)/race/[id]/racebook.tsx`) shows a compact display-only MET Norway weather row inside each card of its Course › Ravitos list (start, aid stations, finish) — at the runner's planned passage with a linked plan, over the field's likely passage hours otherwise — and one status/attribution line under the list (`components/course-weather/CourseWeatherPassage.tsx`). It is fed by `GET /api/race-weather`, not by this data; it changes no stored row, no pacing or nutrition calculation and not the organizer weather plan.
- Course terrain (2026-11-26, lot 2): the RaceBook Course › Tracé profile card (`apps/mobile/app/(app)/race/[id]/racebook.tsx`, `RacebookElevationProfile` `terrain` prop) draws a display-only OpenStreetMap terrain band under the curve, a class-share summary and « © OpenStreetMap contributors » (`components/course-terrain/`). It is fed by `GET /api/race-terrain`, not by this data; it changes no stored row and no pacing or nutrition calculation.
- The Livret quick-return header (`apps/mobile/hooks/useQuickReturnHeader.ts`) is presentation-only: the compact hero and Livret/plan switch hide and reappear on scroll, and nothing about the data, publication, partner, offline or analytics contracts described here changes.
- The light preview veil and sticky CTA are app-owned presentation and do not expose or modify edition branding.

- The restored RaceBook/Mon plan workspace switch uses app-owned contextual navigation styling and does not read, write, or expose edition branding beyond the existing RaceBook contract.

- Do not reduce hero icon actions to their compact glyph dimensions: social and emergency controls keep a 44-point hit target while the title reserves their full horizontal footprint.
- Material check/uncheck analytics and bounded per-item checked/missing snapshots contain no logo URL or color value. Checklist theming stays presentation-only even though confirmed checklist state emits bounded equipment metadata.

- The 2026-09-14 iOS accessibility pass changes only mobile input, gesture, and motion presentation; it does not alter the resolved published-branding payload, service-only access boundary, or color semantics.
- The Organizer preview uses optimized image rendering and explicit form labels. Logo constraints are available through keyboard- and pointer-accessible contextual help instead of a permanent helper paragraph; these presentation details do not broaden the service-only draft access contract.

- Never return draft columns from a runner-facing route.
- Do not grant direct mobile/browser access to this table; the existing server route is the compatibility and authorization boundary.
- Public resolved branding shares the tagged sponsor response and publication identity. Draft writes only increment edition format revisions; publication/restoration invalidates the edition tag. Draft data must never enter the shared CDN cache.
- Do not delete a logo still referenced by either the draft or the published state.
- Sponsor logos and organizer-branding logos use separate Storage prefixes. Keep edition-logo rendering behind the shared `RACEBOOK_EDITION_LOGO_ENABLED` release switch so it can be disabled without deleting stored URLs.
- Invalid/missing branding and image load failures must fall back silently to the Pace Yourself theme.
- Mobile waits for the edition bootstrap before revealing RaceBook content; do not reintroduce a short presentation timeout that permanently replaces a valid slow response with default colors.
- Hero, contextual, and Android back actions replace the active route with Courses rather than exposing an earlier RaceBook; this navigation rule does not change the published branding payload or resolver.
- Branding draft mutation does not require a paid entitlement. Publication does require active Signature; inactive or draft-only branding remains stored while runner bootstrap returns Pace Yourself defaults.

Trail signature (2026-11-09): the RaceBook hero may draw faint course contour lines in the resolved `onPrimaryColor` (only when the organizer publishes the elevation profile), and the ravito chronology rail becomes a dotted trail line in the contrast-safe `accentGraphicColor` variant. Hero metrics typeset their unit as a map-style cote. The contextual tab bar keeps the app-owned forest selection and adds a trail blaze above the selected icon. No branding field, resolver or color precedence changes.

Trail signature iteration (2026-11-11): runner presentation only. In-page RaceBook Course, Profile and plan view selectors become trail tabs, map/transport links and the catalog format RaceBook action become signpost buttons, catalog format distance/D+ read as cotes, tab-bar blazes move to the left of the selected icon, the hero contours are lightened and the elevation profile gains a decorative summit flag and iso-line echo. No query, row, payload, navigation target or analytics event changes. Organizer colors keep their roles: the signposts and trail tabs use app-owned forest, the hero contours use the resolved `onPrimaryColor`, and the profile curve, echo and markers keep the edition accent.


## Mobile presentation

The RaceBook screen (`apps/mobile/app/(app)/race/[id]/racebook.tsx`) renders its last-minute update through `components/racebook/TapeAlertBanner` (orange/white tape strip, 44-point expand toggle) and passes the resolved start time to the plan invitation card; online data loading and writes are unchanged; when the API is unreachable it shows the device copy of the last published RaceBook (see `docs/03-business-rules/mobile-offline-access.md`).

`RacebookGearSection` presents mandatory gear as a stamped checklist (session-stable stamp rotation, static dotted progress trail, 44-point rows); gear-check storage and partner slots are unchanged.

The RaceBook hero's top-row controls (quiet back chevron + event name, links round, emergency pill) are drawn in `onPrimaryColor` (10 % fill, 38 % ring), so their contrast follows the organizer branding pair; until 2026-11-30 they were an `onPrimaryColor` back blade and watch `IconAction`s.

The RaceBook Course map and profile cards open fullscreen through watch `IconAction`s (labels `racebookMapExpand` / `racebookProfileExpand`) instead of ad-hoc square buttons; behaviour unchanged.

The RaceBook weather alert renders through the same `TapeAlertBanner` as the last-minute message (replacing the former inline alert card); data unchanged.

Sheets and modals use the shared `SheetHeader` (dotted trail handle, slender blaze, title, watch close button) and collapsible groups use `AccordionSection` (km borne with a count or icon, forest trail along the open content); UI only, data and queries unchanged.

The RaceBook instructions accordion paints its borne cap, chevron and trail with the organizer `accentGraphicColor`; the links card uses `SheetHeader` without handle.

The RaceBook Course map and profile cards are drawn without the contour corner (`contours={false}`), keeping the course visuals uncluttered.

The RaceBook hero no longer draws the course contour lines behind its header (the published elevation profile is still shown in the Course tab).

RaceBook onboarding guide cards now float above the RaceBook tab bar, and the post-tour « Envie d'aller plus loin ? » offer waits until the runner has opened two other tabs; « Créer mon plan » is a trail sign on the same creation path as the Course invite. Data and events are unchanged.

The RaceBook onboarding tour only switches tabs, scrolls and highlights zones; it changes no data or visibility. Onboarding refers to the Trail TST seed ids, so they must stay stable.

## Related Docs

Format-owned GPX visibility may omit a branded route or profile card; it does not change edition color resolution or the branding table contract.

The same resolved accent colors decorate fullscreen route/profile visuals and ravito point markers. Marker details and incomplete-GPX warnings keep application-owned semantic and accessibility behavior and add no branding state.

The supporter chronology inherits the published RaceBook theme like other Course content, but branding configuration neither controls supporter visibility nor stores supporter access data.

- [race_event_editions](race-event-editions.md)
- [Organizer Commercial Offers](../../03-business-rules/organizer-commercial-offers.md)
- [Organizer Race Management](../../03-business-rules/organizer-race-management.md)
- [Mobile App](../../01-architecture/mobile-app.md)
- [Design Tokens](../../07-design-system/tokens.md)

The measured two-line RaceBook hero, standardized segmented controls, and labeled Maps action continue to consume the resolved edition theme. They add no branding fields and do not change color precedence.

Progressive plan disclosure (2026-11-09): the plan is optional in the RaceBook. Runners without an owned plan for the format see no `Livret officiel | Mon plan` switch, no `Temps prévu`/`Allure` hero metrics and an unattached hero; the only plan entry is the discreet `RacebookPlanInviteCard` at the end of the Course route/ravitos sub-tabs (hidden in guided RaceBook onboarding, for past races and when D+ is unknown). Once a plan exists, the switch (labelled `Mon plan`) and plan metrics appear and the plan keeps enriching the Livret. This is runner presentation only: it reads and writes no row of this domain.

RaceBook polish (2026-11-09): the runner hero keeps the format/event thumbnail but renders it blurred (`blurRadius` 24) under a 90% organizer-primary veil, so no artwork text is readable behind the identity, omits the default `Solo` participation label, appends a `J-N`/`Aujourd'hui` countdown to the date line (hidden after race day), and moves its expanded block up with the collapse so titles never overlap and metrics are never clipped. Runner wording was simplified (`Où encourager`, `Barrière horaire`, `Sac d'allègement`, `Nourriture`, `Relais {n}`, weather-alert and partial-route sentences). Access transport notes turn pasted URLs into labelled buttons (`Réserver ma navette` / `Ouvrir le lien`) and bib pickup addresses without an organizer maps link fall back to a Google Maps search (`lib/racebookTextLinks.ts`). Profile cumulative tiles show `—` until the runner touches the curve. Branding is now carried by the published primary color and logo only; no branding field changes.

Publication checks and partner slots (2026-11-09): pre-publication checks and the Matériel/hébergement partner slots read the built snapshot and their own table only. They do not read, write or change this domain's rows or contracts.

The branding logo control now uses the shared file field and exposes the existing preview, replace and remove actions; the branding row and publication lifecycle are unchanged.

Branding preview surfaces now use theme tokens in light and dark mode; stored colors, logo, draft state, and publication lifecycle are unchanged.

Branding on the mobile loading states (2026-11-29): the light loading and unavailable RaceBook screens force dark status-bar icons, while a loaded hero still follows the edition theme's `onPrimaryColor`; the back blade (since 2026-11-30 used only outside the RaceBook hero) carries a chevron that is dark on light or organizer-coloured blades (`apps/mobile/lib/bladeChevron.ts`). Stored branding is unchanged.

Calmer hero chrome (2026-11-30, presentation only): the RaceBook / Livret supporter hero drops the back blade and the watch buttons for quiet controls drawn in the resolved `onPrimaryColor` (10 % fill, 38 % ring, icon and text in that colour, so a light organizer theme with dark text keeps its contrast); the emergency call, when shown icon-only, uses the semantic danger colour, never an organizer colour. The published logo moves from the former footer row to the right end of the title row (same 44×36 neutral surface) and relay participation joins the departure line. No branding field, resolver rule or fallback changes.

Mobile Matériel tab (2026-11-29, phone review of PR #950): the organizer's general instruction (notes) is shown before the affiliate or partner card, which is always the last block, and the « Envie d'aller plus loin ? » offer is hidden while the « Sac prêt ! » celebration is displayed; the display rules of the offer are unchanged.

## Detail sheet (2026-12-18)

<!-- NEEDS REVIEW: 2026-12-18 — only this section and the sentences about the ravito / transport expansion and the Services rows were updated for the detail sheet; the rest of this doc was not re-read, so last_verified is not bumped. -->

Secondary information and organizer free text open in a bottom sheet instead of an inline collapse: `apps/mobile/components/themed/DetailSheet.tsx` (`DetailSheet`, `DetailSheetRow`, `DetailSheetNote`, `useDetailSheetItem`). Primary information stays visible in the list; a row is pressable (discreet forward chevron) only when it has something more to show. Four lists use it, each with one sheet for the whole list: the Livret supporter Programme (animations with a description or a place; « Y aller » builds a Maps search from the place and the edition town), `RacebookServicesSection` (services with a description; directions / website / call as labelled buttons through the same `onOpenUrl`), `RacebookAidStationsSection` (ravitos with organizer details, replacing the single-open inline expansion) and `RacebookAccessSection` (parking and shuttle rows, replacing the accordions; pasted links stay in the list and in the sheet footer). Both Livrets share the three RaceBook sections. `SupporterGuideTimelineEntry` gains an optional `description` (animation entries only, `schemaVersion` still 1): `parseProgramme()` in `apps/web/lib/supporter-guide.ts` now publishes the organizer's programme description, shown in full on the web Livret supporter and in the mobile sheet. No migration, no organizer editor change, no new analytics event: `racebook aid station opened` and `racebook access detail opened` now fire on each sheet opening. The last ravito viewed remains the target passed to the plan hand-off (`targetAidStationId`), but returning to the Livret no longer reopens it.
