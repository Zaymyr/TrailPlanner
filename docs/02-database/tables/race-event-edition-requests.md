---
# Targeted public cache (2026-12-28): public pages reuse more cached reads and organizer saves purge the public lists only when they changed; the edition route writes are unchanged.
title: race_event_edition_requests Table
scope: database
last_verified: 2026-12-17
# Organizer field search (2026-12-17): the organizer dashboard gains « Rechercher un paramètre » (button atop the section navigation, Ctrl+K / ⌘K, the shared CommandPalette) that opens the right tab and module after the usual background save, then scrolls to, focuses and highlights the field; editor field wrappers carry `data-organizer-field` anchors (dashboard/field-anchor.ts, field-search-index.ts, field-search-reveal.ts); no data, table, RLS or contract change.
# Livret supporter note (2026-11-16): the public name of the supporter_guide surface is now "Livret supporter" (formerly "Livret accompagnateur"); aid-station access wording ("Accompagnateurs autorisés") is unchanged; no data, contract or offer change.
# Assisted legacy conversion (2026-11-15): review targets an existing selected edition; edition-request behavior and persistence are unchanged.
# Structured access phase (2026-11-15): optional parking and shuttle collections use geocoded locations, bounded notes and edition-day schedules; event inheritance and historical text fallbacks remain intact, while public pages expose summaries only.
# Structured cutoff phase (2026-11-15): optional day offsets make overnight and multi-day aid-station/final cutoffs deterministic; missing offsets preserve the historical clock heuristic, and relay clock columns remain text normalized client-side.
ai_priority: medium
# Organizer nav fixes (2026-11-17): Statistiques and Gérer les sections move into the header Actions menu, and sticky/clipping fixes keep the left-nav button and ⋯ menus on screen; presentation only, no data or contract change.
# Organizer UI note (2026-11-13): responsive shell changes do not alter edition request creation, selection, or status handling.
# Form UI note (2026-11-13): responsive social fields and loading skeletons do not alter edition requests.
# Navigation note (2026-11-13): organizer hierarchy does not alter edition requests.
# Course-date presentation note (2026-11-13): localized display does not alter edition request dates.
# Mobile finish note (2026-11-13): wrapping inherited labels does not alter edition requests.
# Layout polish note (2026-11-13): organizer presentation changes (aid-station detail, format metrics row, media rail visibility, equipment status action) do not alter stored data or contracts.
# Fill-flow note (2026-11-13): organizer form ergonomics (ravito services, Enter-to-add, slot undo, sponsor ordering) do not alter stored data or contracts.
# Organizer UX pass (2026-11-14): format sections nest under the selected format in the left nav, ravito type is Ravito / Base de vie, and equipment uses a top quick-add with per-row Obligatoire switch; no stored data or contract changes.
# Course timeline note (2026-11-14): timeline filters, point markers and cutoff chips in the aid-station editor are presentation-only; stored data and contracts are unchanged.
related_files:
  - apps/web/app/admin/_components/organizers/organizer-admin-model.ts
  - apps/web/app/admin/_components/organizers/useOrganizerAdminData.ts
  - apps/web/app/admin/_components/organizers/EditionDrawer.tsx
  - apps/web/app/admin/_components/organizers/EditionPackForm.tsx
  - apps/web/app/admin/_components/organizers/OrganizerRequestItems.tsx
  - supabase/migrations/20260721110000_add_race_event_edition_requests.sql
  - supabase/migrations/20260729110000_add_race_event_publication_requests.sql
  - apps/web/app/api/organizer/claims/route.ts
  - apps/web/app/api/organizer/edition-requests/route.ts
  - apps/web/app/api/organizer/editions/[id]/route.ts
  - apps/web/app/api/organizer/edition-requests/route.test.ts
  - apps/web/app/api/admin/organizer-claims/route.ts
  - apps/web/app/organizer/_components/OrganizerDashboard.tsx
  - apps/web/app/organizer/_components/dashboard/website-import-review-details.tsx
  - apps/web/app/organizer/_components/dashboard/shell.tsx
  - apps/web/app/admin/_components/AdminOrganizerClaimsTab.tsx
related_tables:
  - race_event_edition_requests
  - race_event_editions
  - race_events
  - races
---

# `race_event_edition_requests`

Edition duplication continues to copy all edition module settings, including the new default-enabled `supporter_guide` key. Request authorization and cloning semantics otherwise remain unchanged.
The organizer editor's unified controls, local list drafts and accessible confirmation dialogs are presentation-only. They do not create, advance, cancel or retarget an edition request.

Edition creation requests remain operational workflow records. The admin organizer screen may display them beside the new billing and rights controls, but issuing, correcting or settling an invoice never approves a request or changes an edition entitlement.

The Organizer dashboard now preserves loaded course-point sidecars across same-format refreshes and blocks their autosave while loading. This client integrity guard does not revive or mutate the retired edition-request workflow.

Debounced organizer autosave applies only to editable event/format content. Edition creation remains an explicit confirmed action and therefore keeps the existing request lifecycle unchanged.

The progressive form layout and revised publication status do not create edition requests. Creating or duplicating an edition remains the only action in this screen that enters the edition-request workflow.

Supporter-point authoring remains format-scoped after an edition is selected. The ravito-source and same-course access helpers do not change edition-request lifecycle or selection rules.

> Terminologie : les textes français destinés aux utilisateurs emploient **Livret coureur** et les textes anglais **Race Book**. Les identifiants techniques stables — routes, événements analytics, objets de base de données et valeurs historiques — conservent `racebook`.

## Purpose

This is a retained legacy audit table. It previously gated yearly edition creation behind admin review. Since `20260729110000_add_race_event_publication_requests.sql`, new organizer editions are cloned directly as drafts and validation occurs only when publication is requested.

## Retired Workflow

- Existing pending rows are closed as rejected by the transition migration with an explanatory reviewer note.
- `authenticated` insert/update grants and the organizer insert policy are removed.
- `POST /api/organizer/edition-requests` keeps its historical URL for compatibility but now creates a canonical `race_event_editions` range. Its `duplicatePreviousEdition` input defaults to `true` for backward compatibility; when false, the route creates the edition without cloning source-year formats. It does not insert this table.
- While that compatibility request is pending, the new-edition dialog stays open, exposes an accessible creation/duplication status, and disables its controls. This is client presentation state only and does not insert or revive a row in this table.
- Newly created canonical editions use the database's visible-by-default state. Later visibility changes or confirmed year-typed deletion use `/api/organizer/editions/[id]`, not this retired request table.
- The compact edition/format summary starts collapsed; expanding it or selecting a format through the mobile selector is local presentation state and neither action creates nor consults this retired request table.
- Batching section-switch drafts into one explicit module-settings save likewise does not create or consult this retired request table. The chooser's edition-common and per-format groups only expose the existing settings scopes.
- `supporter_points` remains a default-enabled, Essential format module and is labelled **Suivi coureur** in the dashboard. A missing key in a legacy settings payload uses that default for its organizer sidecar, without creating or consulting this retired request table.
- The per-event Organizer dashboard guide, its responsive spotlight, and its temporary visibility-panel expansion are presentation state on the organizer membership; none consults or recreates an edition request.
- Legacy rows remain readable for audit and may still be returned by compatibility APIs.
- `/api/organizer/claims` continues to return only the current user's legacy edition-request rows even when its event selector is expanded to the full catalog for an admin; selector access does not revive or broaden this retired workflow.
- Ordinary format saves, including checked format-specific bib-pickup, equipment, or access overrides, Ravitos schedule/station saves, image uploads, and GPX replacements preserve the active `races.race_date` year; they do not read or write this retired table. Edition selection changes immediately while the previous scope saves silently in the background. Ravitos saves PATCH race-level schedule details before PUTting station rows and do not reload the previous edition over the new selection.
- Confirmed GPX source deletion is likewise a format-level mutation and never creates or consults an edition request; it preserves the format's edition and its existing ravitaillements.
- Per-format `Masqué` / `Privé` / `Public` controls stay independent from this retired workflow and other dirty scopes. Masqué and Privé require organizer/admin access but no offer; Public additionally requires the paid or complimentary edition entitlement. None creates an edition-request row.
- Bulk or single-format publication with an already-active Essential, Complete, or Signature entitlement bypasses checkout and never creates or consults an edition-request row; out-of-tier drafts remain private and operational publication failures do not reopen the offer dialog.
- The organizer/admin workspace retains masked formats as grey, explicitly labelled choices and adds compact private/public state labels. This navigation-only status display does not consult or recreate an edition-request row.
- Removing the standalone `Dupliquer ce format` action does not affect edition duplication, but the compatibility route now requires the source edition's Pro capability when `duplicatePreviousEdition` is enabled. Creating an empty edition remains free.
- The format location override is independent from edition selection and does not read or write this retired request table.
- Persisting an inherited event location and an official format source for publication readiness does not read or write this retired request table.
- Consolidating the Organizer format name input keeps `name` and `series_name` synchronized but does not change edition creation or the stable `edition_group_id` copied across years.
- The runner-notification format selector reads live formats from the currently selected canonical edition; it does not create, reactivate, or consult legacy edition requests.
- Deleting a previously sent organizer announcement is likewise event-membership scoped and does not read, restore, or mutate this retired table.
- Direct admin assignment creates or reactivates only `race_event_organizers`; it never creates, reactivates, or reviews a legacy edition request. A newly invited Auth account completes `/reset-password`, while an existing account receives a post-persistence transactional notice with the canonical event name and a sign-in link returning to the selected Organizer event.
- Searching an e-mail or event in the direct-assignment comboboxes is read-only and likewise never creates, reactivates, or reviews an edition request. Elevating their parent assignment card above the following access card only fixes listbox painting across the shared blurred-card stacking contexts.
- Saving or publishing `race_event_edition_branding` targets an already-created canonical edition and never creates or reactivates this retired request type.

## Historical Columns

The table retains `id`, timestamps, `user_id`, `event_id`, `source_year`, `requested_start_date`, review status, reviewer identity, review timestamp, and reviewer notes. Foreign keys continue to preserve historical user/event relationships according to the original migration.

## Gotchas

- The compact Organizer edition selector is presentation-only; edition-request creation and status values are unchanged.

- The shared admin organizer screen may configure non-monetized gifted features and manual invoices, but neither action changes edition-request review state.

- The current admin rights dialog may return the selected current edition to Visibilité, but this does not revive or mutate the retired edition-request workflow.
- Searching, filtering, or paginating the admin publication-rights list does not read or mutate this retired request workflow.
- Its direct-virement fields derive canonical pack HT, zero VAT under article 293 B CGI, and a generated invoice from the required client name/address plus an optional validated SIREN; this payment behavior remains independent from edition-request review history.
- The shared invoice renderer omits the customer SIREN line when that optional value is absent; this remains unrelated to the retired request state.
- Generating a missing invoice for an older paid virement updates only that payment's invoice metadata and likewise never creates or reactivates an edition request.

- Admin publication-origin changes are edition-entitlement updates, not edition requests. They never revive this retired workflow.

- The dashboard now aborts stale event loads and dynamically loads heavy editors; neither behavior changes the canonical edition request payload or its server-side validation.

- Do not restore organizer inserts or add new review UI for this table.
- Do not interpret old `approved` rows as current publication approval; publication uses `race_event_publication_requests`.
- When optional edition duplication is enabled, cloned `races` rows must attach through `edition_id`, preserve their cross-year `edition_group_id`, and start with hidden/unapproved Racebook publication state even though the course row is catalog-visible. An empty edition legitimately has no attached format until the organizer adds one.
- Dated service-side format inserts that arrive without `edition_id` are attached by the canonical-edition trigger; this safety net does not revive the retired edition-request workflow.
- Hiding or deleting an already-created edition is not a review request. Both are immediate membership-checked organizer actions, while deleting the event's only edition is rejected.
- Do not pass a race id where the dashboard refresh expects an edition year; media and GPX refreshes must retain the year derived from `races.race_date` without reviving edition-review state.
- Do not couple direct organizer delegation to this retired workflow. Membership assignment and yearly edition creation remain separate operations.
- Roadbook preview uploads may be 25 MB each because they use temporary private Storage and remain review-only; they do not create or reactivate an edition request.
- The two-pass assisted import (open to every organizer of the event since 2026-12-02) binds its session directly to a canonical edition id. Format confirmation and signed field selections can affect only explicitly confirmed current rows under that edition; neither operation revives this retired request workflow.
- Classifying additional official URLs or text PDFs may surface a date claim, but it never retargets the import session or creates a legacy edition request.
- Do not couple the new edition branding tile or its completion signal to this retired workflow.
- Do not reintroduce edition review merely because a legacy settings row lacks `supporter_points`: the default only controls the authorized format editor and its publication-module accounting.
- Versioned edition publication uses `racebook_publication_states` and immutable snapshots; it does not revive this retired request workflow.
- Moving publication and restoration actions into each visibility row does not revive or write an edition request; it only targets the selected canonical format.

## Related Docs

- [race_event_publication_requests](race-event-publication-requests.md)
- [race_event_editions](race-event-editions.md)
- [Organizer Race Management](../../03-business-rules/organizer-race-management.md)

Publication checks and partner slots (2026-11-09): pre-publication checks and the Matériel/hébergement partner slots read the built snapshot and their own table only. They do not read, write or change this domain's rows or contracts.

Compact edition selectors and corrected completion presentation do not change edition-request writes or approval state.

Repositioning the edition selector inside the compact Organizer banner does not change edition-request creation, duplication, or approval state.

Organizer section-header finishing does not change edition-request state.

Organizer header (2026-11-16): the dashboard header no longer shows the « Aperçu coureur » and « Aperçu accompagnateur » web preview links (« Voir le Livret coureur » and « Télécharger le QR » remain), and its row wraps instead of letting the actions block overlap the edition selector. Presentation only; no data, contract or offer change.

Organizer pricing (2026-11-22): pack prices are now Essentiel 199 €, Complet 349 € and Signature 499 € HT, read from `ORGANIZER_TIER_PRICE_EUR` (see [Organizer Commercial Offers](../../03-business-rules/organizer-commercial-offers.md)). Copy and default amounts only; no table, contract or state change.

`pending` rows are counted by `GET /api/admin/inbox-counts` (`editionRequests`) for the Organisateurs badges of `/admin`.

Admin console (2026-11-23, lot 4): invoices and bank transfers are handled in « Ventes & facturation » (`/admin/billing`) instead of the Organisateurs edition cards, and the admin-only « Offrir une offre partenaire » action of `/organizer` became a link to `/admin/organizers?edition=<id>`. This table, its review workflow and its states are unchanged.

Admin console (2026-11-23, lot 5): Organisateurs is split into domain components (`app/admin/_components/organizers/`: giftable module catalog, pending requests, rights per edition, organizer assignment, active accesses; data and review actions in `useOrganizerAdminData`, same requests). An edition opens a side panel (`?edition=<id>&fiche=resume|pack|facturation|demandes|activite`; a `?edition=` link from Ventes & facturation or `/organizer` still narrows the list to that edition): Résumé (event, edition, member organizers, Racebook state per format, links to `/organizer?eventId=` and to `/courses/evenements/<slug>`), Pack & modules (the former « Gérer le pack et les accès » dialog, same fields and same PATCH `setEditionGrant` then `setEditionCapabilityGrant` calls), Facturation (summary, filtered register, invoice and bank-transfer dialogs), Demandes (this edition's publication requests, claims and new-edition requests with the same review actions) and Activité (the stored social-proof reader statistics). `GET /api/admin/event-publication-requests` also returns `editionSlug` per edition (read from `race_event_editions.slug`). No rule, state or attribution route changes.

## Admin audit journal (lot 7)

`app/api/admin/organizer-claims/route.ts` now exports its write handler through `withAdminAudit` (`apps/web/lib/admin-audit-log.ts`): each successful or server-failed call writes one best-effort line (`organizer.claim`) to the admin action journal ([`admin_audit_log`](./admin-audit-log.md), shown in `/admin/system/audit`). The request and response contracts, the business rules and the schema described here are unchanged.
Partner report note (2026-11-22): the Organizer dashboard adds a « Rapport partenaires » card under the Sponsors editor and the /organisateurs Signature card lists « Rapport partenaires »; neither touches this document's domain, data or contracts.


## Course terrain touch (2026-11-26)

`OrganizerDashboard.tsx` mounts the display-only `CourseTerrainBlock` under the format GPX panel (terrain correction through `/api/organizer/races/<raceId>/terrain`). No change to this document's subject; see [Organizer Race Management](../03-business-rules/organizer-race-management.md#course-terrain-correction-2026-11-26).

## Programme editor touch (2026-12-17)

`OrganizerDashboard.tsx` mounts the new `ProgrammeEditor` at the top of the event Services module and adds `programme` to the event change list. No change to this document's subject.

GPX download (2026-12-21): `races.organizer_details.gpxDisplay.allowDownload` (default `false`, organizer switch beside the route/profile switches) only adds or removes the public GPX download icon of `/courses/[slug]` and the web Livret (`PublicRaceDetail.gpxDownloadUrl`, `GET /api/race-catalog/[id]/gpx/download`, 404 when not allowed). No schema, RLS, visibility or publication change for this table or flow.

## Organizer dashboard loading and saving (2026-12-24)

<!-- NEEDS REVIEW: 2026-12-24 — this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

The dashboard and its event-detail read were reorganized (same requests, permissions and fields), see [Organizer Race Management](../../03-business-rules/organizer-race-management.md#data-safety-of-the-dashboard-saves-2026-12-24). No change to this document's subject.

## Organizer accessibility fixes (2026-12-26)

<!-- NEEDS REVIEW: 2026-12-26 — this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

Presentation only (loading and error states, field labels, contrast), see [Organizer Race Management](../../03-business-rules/organizer-race-management.md#loading-states-and-field-labels-2026-12-26). No change to this document's subject.

## Organizer checklist and actions menu (2026-12-26)

<!-- NEEDS REVIEW: 2026-12-26 — this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

Presentation only (checklist, grouped Actions menu), see [Organizer Race Management](../../03-business-rules/organizer-race-management.md#organizer-checklist-and-actions-menu-2026-12-26). No change to this document's subject.

## Organizer mobile header and touch targets (2026-12-26)

<!-- NEEDS REVIEW: 2026-12-26 — this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

Presentation only (text sizes, touch targets, mobile header), see [Organizer Race Management](../../03-business-rules/organizer-race-management.md#organizer-mobile-header-and-touch-targets-2026-12-26). No change to this document's subject.

## One GPX source per race (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

The code reads and writes only `gpx_storage_path` / `gpx_sha256` for the GPX and displays `location_text` for the place. The database keeps `gpx_path` / `gpx_hash` in step. See [Races: one source for the GPX and the place](races.md#one-source-for-the-gpx-and-the-place-2026-12-29). Nothing changes in this table.

## Clones no longer announce a missing GPX (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

A format cloned on approval has no GPX columns until its file is copied. See [Organizer Race Management](../../03-business-rules/organizer-race-management.md#clones-no-longer-announce-a-missing-gpx-2026-12-29).

## Event cover image formats and layout (2026-12-31)

<!-- NEEDS REVIEW: 2026-12-31 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

The organizer event cover accepts PNG, JPEG, WebP and AVIF and its preview is stacked in the side rail, see [Organizer Race Management](../../03-business-rules/organizer-race-management.md). No change to this document's subject.
