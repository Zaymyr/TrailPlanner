---
# Targeted public cache (2026-12-28): public pages reuse more cached reads and organizer saves purge the public lists only when they changed; the publication flow is unchanged.
title: race_event_publication_requests Table
scope: database
last_verified: 2026-12-17
# Organizer field search (2026-12-17): the organizer dashboard gains « Rechercher un paramètre » (button atop the section navigation, Ctrl+K / ⌘K, the shared CommandPalette) that opens the right tab and module after the usual background save, then scrolls to, focuses and highlights the field; editor field wrappers carry `data-organizer-field` anchors (dashboard/field-anchor.ts, field-search-index.ts, field-search-reveal.ts); no data, table, RLS or contract change.
# Livret supporter note (2026-11-16): the public name of the supporter_guide surface is now "Livret supporter" (formerly "Livret accompagnateur"); aid-station access wording ("Accompagnateurs autorisés") is unchanged; no data, contract or offer change.
# Assisted legacy conversion (2026-11-15): Apply updates only the local organizer form; publication rules evaluate the subsequently saved draft.
# Structured access phase (2026-11-15): optional parking and shuttle collections use geocoded locations, bounded notes and edition-day schedules; event inheritance and historical text fallbacks remain intact, while public pages expose summaries only.
# Structured cutoff phase (2026-11-15): optional day offsets make overnight and multi-day aid-station/final cutoffs deterministic; missing offsets preserve the historical clock heuristic, and relay clock columns remain text normalized client-side.
ai_priority: high
# Organizer nav fixes (2026-11-17): Statistiques and Gérer les sections move into the header Actions menu, and sticky/clipping fixes keep the left-nav button and ⋯ menus on screen; presentation only, no data or contract change.
# Organizer UI note (2026-11-13): publication controls keep their behavior in the wider shell; the contextual rail is presentation-only.
# Validation UI note (2026-11-13): Requis badges expose existing prerequisites and do not change publication request rules.
# Action-menu note (2026-11-13): moving destructive actions does not alter publication requests.
# Dense module note (2026-11-13): access and sponsor presentation do not alter publication requests.
# Mobile finish note (2026-11-13): collapsed media does not alter publication requests.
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
  - supabase/migrations/20260729110000_add_race_event_publication_requests.sql
  - supabase/migrations/20260820135823_add_racebook_publication_control.sql
  - supabase/migrations/20260820164141_target_racebook_publication_requests.sql
  - supabase/migrations/20260826090000_allow_event_level_publication_requests.sql
  - apps/web/lib/organizer-publication.ts
  - apps/web/app/api/organizer/publication-requests/route.ts
  - apps/web/app/api/organizer/editions/[id]/route.ts
  - apps/web/app/api/organizer/publication-requests/route.test.ts
  - apps/web/app/api/organizer/publication-requests/readiness.test.ts
  - apps/web/app/api/admin/event-publication-requests/route.ts
  - apps/web/app/api/admin/event-publication-requests/route.test.ts
  - apps/web/app/api/organizer/claims/route.ts
  - apps/web/app/organizer/_components/OrganizerDashboard.tsx
  - apps/web/app/organizer/_components/dashboard/types.ts
  - apps/web/app/organizer/_components/dashboard/website-import-review-details.tsx
  - apps/web/app/organizer/_components/dashboard/shell.tsx
  - apps/web/app/admin/_components/AdminOrganizerClaimsTab.tsx
related_tables:
  - race_event_publication_requests
  - race_event_editions
  - race_event_organizers
  - race_events
  - races
---

# `race_event_publication_requests`

Supporter Guide output follows immutable RaceBook publication and adds no separate publication request. Organizer preview and QR controls do not approve or publish a format.
Current per-format publication dirty state is derived from versioned RaceBook snapshots, not from this legacy review table. Reverting a draft to the exact published content clears the organizer publication CTA without creating, approving or changing a request row.

Publication approval remains independent from manual invoicing. The admin publication route now returns exact active feature grants and independent invoice summaries for the same edition, but neither dataset changes a request status or implicitly publishes a format.

The Organizer dashboard now preserves loaded course-point sidecars across same-format refreshes and gates their autosave until loading completes. This prevents transient empty ravito/supporter replacements without changing publication readiness, entitlement checks, or legacy request history.

Publication readiness no longer requires a format website/source. It still requires a non-empty name, date, effective location, positive distance, complete persisted status, membership, and the applicable edition entitlement.

The organizer header distinguishes a published edition from a draft and replaces the primary publish action with a runner preview when every selected-edition format is already public. This is derived presentation and does not insert or reopen a legacy publication-request row.

Supporter points remain publishable content only when their module is effective and their required public fields are complete. Selecting a source ravito does not bypass publication readiness: a same-course point still needs a resolvable persisted GPX coordinate.

> Terminologie : les textes français destinés aux utilisateurs emploient **Livret coureur** et les textes anglais **Race Book**. Les identifiants techniques stables — routes, événements analytics, objets de base de données et valeurs historiques — conservent `racebook`.

## Purpose

This table is retained publication-review history. New organizer publication uses a paid/admin edition entitlement and does not create a request. Courses remain visible in the catalog. Existing event-level and per-format rows remain reviewable for compatibility; approving a legacy row also grants Pro to the relevant edition.

## Columns

| Column | Type | Purpose |
| --- | --- | --- |
| `id` | `uuid` | Request identifier. |
| `created_at`, `updated_at` | `timestamptz` | Audit timestamps. |
| `user_id` | `uuid` | Organizer who requested publication. |
| `event_id` | `uuid` | Event to publish. |
| `race_id` | nullable `uuid` | Always null for current requests (event/current-edition-level). A non-null value is only ever produced by the retired per-format flow and is still honored by the review function for any leftover rows. |
| `status` | `text` | `pending`, `approved`, or `rejected`. |
| `reviewed_by`, `reviewed_at`, `reviewer_notes` | nullable audit fields | Admin review metadata. |

## Authorization

- An authenticated user may insert and read their own request only when they have an active `race_event_organizers` membership for the event.
- Only one pending request may exist per event (unique index on `event_id` where `race_id is null`); the retired per-format unique index on `race_id` still applies to any legacy row.
- Admin review is performed by a service-role API after trusted `app_metadata` admin authentication.
- Admin access to every event through the Organizer selector does not synthesize publication requests; `/api/organizer/claims` still returns only the signed-in user's request rows, and the dedicated admin review route remains authoritative.
- Direct admin e-mail assignment creates or reactivates an organizer membership only. It does not create a publication request or modify event/format live state.
- New paid RaceBook publication bypasses this queue after the webhook activates the edition entitlement; no additional admin approval is required.
- `review_race_event_publication_request` is invoker-security and executable only by `service_role`. When `race_id` is null, approval publishes every complete format of the event's current edition at once (`is_live`, `racebook_is_live`, approval provenance) and closes the request atomically. A non-null `race_id` (legacy rows only) still publishes just that one format.
- `set_race_event_racebook_visibility` is also service-role-only. The admin event switch can publish complete current-edition Racebooks (granting approval and closing a pending request) or hide every Racebook under the event.

## Business Invariants

- Organizer event/race routes never accept direct catalog `is_live` changes. Publishing with `racebookIsLive = true` uses the membership- and entitlement-checked RPC. Hiding with `racebookIsLive = false` is a targeted service update performed only after the shared route has authorized event membership or trusted admin access; it clears one format and cannot publish content.
- A directly delegated organizer receives the same event membership and therefore the edition capability purchased or granted for that event.
- The paid checkout validates event name/location, the selected edition range, and at least one complete format before creating a Stripe session.
- From Visibilité, the current dashboard publication action opens the edition offer dialog and never creates a publication-request row. A format-route `403` may reopen that dialog only while the displayed tier is also Visibilité. With Essential, Complete, or Signature already active, single-format and bulk publication never upsell; operational failures stay visible and higher-tier sections remain filtered from runner output. A trusted admin may grant RaceBook from the offer dialog without payment through the current edition-grant RPC; the grant is edition-scoped and leaves this legacy table unchanged.
- Detailed format visibility starts collapsed while the primary publication action remains visible. Expanding it does nothing by itself; explicitly choosing Masqué, Privé, or Public updates the authorized format state without creating a publication-request row.
- The adjacent admin purchase/invoice dialog is not part of this legacy queue. Its customer SIREN is optional and has no effect on publication-request state.
- The authorized format navigation mirrors that state without writing it: masked formats remain editable but appear grey with `Course masquée pour le public`, while private/public formats show compact status text. These labels neither publish a RaceBook nor create a publication-request row.
- The dashboard guide only explains those visibility states. It temporarily opens the real controls without selecting one; completing, skipping, or replaying it does not create a publication request.
- Staged section switches affect publication and completion only after their single module-settings PATCH succeeds; their edition-common/per-format grouping never inserts a row in this legacy publication queue.
- `supporter_points` is an Essential format module, presented as **Suivi coureur**. Its selected/default-enabled state is included in the persisted module set used to calculate the publication recommendation, but it cannot raise that recommendation above Essential and never creates a legacy publication request.
- Legacy pending requests remain reviewable in admin. Their approval grants a permanent Pro admin entitlement to the corresponding edition for backward compatibility.
- A newly created empty edition is therefore editable but not publishable until the organizer adds at least one complete format.
- The busy spinner and locked controls shown while a new edition is created or duplicated are creation feedback only. They do not create, approve, or consult a publication-request row.
- Organizer GPX replacement persists parsed distance and elevation on `races` and immediately mirrors those exact values into the active form, so readiness shown before a publication request matches the stored format row.
- Organizer GPX deletion clears only the source and GPX-only metadata, turns off both RaceBook GPX visuals, and preserves distance/D+/D-; it does not create or mutate a publication-request row.
- Organizer Ravitos saves persist start/finish times through the race details route before saving `race_aid_stations`, so navigating away cannot leave the client schedule ahead of the stored draft.
- Starting checkout always saves any dirty foreground scope before the server readiness check runs.
- The checkout popup captures and displays the selected event and canonical edition when it opens. It never substitutes a transient year string for the billed `edition_id`.
- Rejecting a legacy request leaves hidden Racebook rows unchanged.
- Every authorized organizer may move a format between Masqué and Privé without an offer. Masqué clears both preview and runner visibility; Privé preserves organizer preview while clearing runner visibility. With a paid or complimentary edition offer, Public uses the existing membership-, readiness-, and entitlement-checked format publication path. The primary edition CTA publishes all private-selected complete formats atomically without demanding an upgrade merely because higher-tier drafts exist. None of these operations creates a legacy request.
- Publication does not send runner notifications automatically.
- Sending or deleting a manual organizer announcement does not create, approve, reject, or reopen a Racebook publication request.
- Format-specific manual notifications are available only for already-live formats in the selected edition. Draft formats must pass the publication workflow before they can be selected as runner notification context.
- Removing the organizer-side runner preview and format quick actions does not alter readiness: publication still validates persisted event, edition, and format rows.
- A normally created or saved format persists its effective inherited event location on `races`; an explicitly different format location replaces that snapshot. Both paths satisfy the same server-side publication check.
- The dashboard checks name, date, effective location, positive distance, and official source before opening pricing. The checkout route remains authoritative and revalidates persisted rows before creating a payment attempt.
- The Organizer's single format-name control persists the same non-empty value to `races.name` and `races.series_name`; publication readiness continues to validate the canonical `name` field.
- Publishing an edition's visual identity is a separate Pro-only draft-to-published operation. It does not publish a format, change `racebook_is_live`, or insert/update this legacy review table.

## Gotchas

- The compact Organizer publication CTA still uses the existing request contract and authorization checks.

- The shared admin organizer screen may configure non-monetized gifted features and manual invoices, but neither action approves or closes a publication request.

- Current admin pack changes, Visibilité downgrades, and direct-virement recording do not create or reopen legacy publication-request rows.
- The admin rights search, offer filter, and ten-event pagination are client-side presentation controls; they do not change or narrow the dedicated pending-request review queue.
- The access-tab assignment card is positioned above the following active-access card because the shared blur creates a stacking context; its autocomplete listboxes therefore remain visible, and this visual fix does not read or mutate publication requests.
- The separate access-tab e-mail/event autocompletes are also presentation and bounded lookup controls. They do not create, approve, reject, or narrow publication requests.
- Canonical direct-virement pricing, article 293 B zero VAT, invoice preview/issuance (including customers without a SIREN), and same-day payment-date normalization occur in protected payment routes without touching this legacy request table.
- On-demand issuance for an older paid virement reuses its stored ledger facts and changes no publication request, payment entitlement, or RaceBook visibility.

- The current admin publication manager writes the edition entitlement origin, not a legacy publication-request row. Admin and Offert are distinct, while Stripe/virement require matching paid history.

- Abortable dashboard reloads prevent stale UI state but do not cancel or weaken a publication request already accepted by the server; entitlement and readiness remain server-authoritative.

- This is a publication review, not an ownership claim. Legacy claims may still protect access to pre-existing catalog events.
- Keep assignment and publication review independent in the admin Organizer area: publication controls belong to `Publier le RaceBook`, while membership assignment and active access belong to `Accès organisateurs`.
- Recheck readiness during admin approval because organizers can edit source data while a request is pending.
- For current (null `race_id`) requests, the review function always targets the event's current edition (`race_event_editions.is_current`), not whichever edition happens to be selected in the organizer UI at request time.
- Edition deletion cascades any targeted legacy request tied to its deleted format. Edition hiding preserves durable approval/history but clears the live Racebook flag, which must be republished explicitly after the edition is shown again.
- Keep publication readiness sourced from persisted race values; client-side GPX form synchronization is only immediate feedback and does not bypass server-side revalidation.
- New public-schema tables require explicit grants as well as RLS.
- Do not use `races.is_live` as the Racebook publication source of truth. Use `racebook_is_live`; approval provenance is `racebook_publication_approved_at` / `racebook_publication_approved_by`.
- Roadbook preview uploads use temporary private Storage and may be 25 MB each; they do not establish publication readiness or approval.
- Assisted-import claim reconciliation (open to every organizer of the event since 2026-12-02) and the signed per-field import snapshot are pre-publication controls. Confirming formats may create hidden incomplete drafts, and applying selected claims may complete source fields, but neither action establishes Racebook readiness or approval; the publication route revalidates persisted data independently.
- Source-role classification for additional URLs and PDFs is likewise review evidence only. It cannot publish a course, approve a Racebook, or create a publication request.
- Do not treat `published_at` on edition branding as RaceBook content approval; it records only which visual snapshot runner payloads may use.
- An absent `supporter_points` key in a legacy settings payload retains the default-enabled module for authorized organizer loading and Essential accounting; it is not evidence of publication approval.
- Current publication history and dirty state live in the versioned RaceBook tables. These legacy request rows neither select the current snapshot nor authorize restoration.
- The organizer's per-format `Publier les modifications` confirmation and `…` history menu do not mutate this legacy review table; server membership, readiness, and entitlement checks remain authoritative.

## Related Docs

- [Organizer Race Management](../../03-business-rules/organizer-race-management.md)
- [race_event_organizers](race-event-organizers.md)
- [race_event_editions](race-event-editions.md)
- [RLS Policies](../rls-policies.md)

Publication checks and partner slots (2026-11-09): pre-publication checks and the Matériel/hébergement partner slots read the built snapshot and their own table only. They do not read, write or change this domain's rows or contracts.

Local organizer validation no longer surfaces a background autosave failure, and an incomplete required scope is capped below 100%; publication-request state remains server-owned.

The compact Organizer banner and completion rail expose the same publication actions and readiness state; publication-request persistence and review remain server-owned.

Organizer finishing layouts do not change publication-request persistence or review.

Organizer header (2026-11-16): the dashboard header no longer shows the « Aperçu coureur » and « Aperçu accompagnateur » web preview links (« Voir le Livret coureur » and « Télécharger le QR » remain), and its row wraps instead of letting the actions block overlap the edition selector. Presentation only; no data, contract or offer change.

Organizer pricing (2026-11-22): pack prices are now Essentiel 199 €, Complet 349 € and Signature 499 € HT, read from `ORGANIZER_TIER_PRICE_EUR` (see [Organizer Commercial Offers](../../03-business-rules/organizer-commercial-offers.md)). Copy and default amounts only; no table, contract or state change.

`pending` rows are counted by `GET /api/admin/inbox-counts` (`publicationRequests`) for the Organisateurs badges of `/admin`.

Admin console (2026-11-23, lot 4): invoices and bank transfers are handled in « Ventes & facturation » (`/admin/billing`) instead of the Organisateurs edition cards, and the admin-only « Offrir une offre partenaire » action of `/organizer` became a link to `/admin/organizers?edition=<id>`. This table, its review workflow and its states are unchanged.

Admin console (2026-11-23, lot 5): Organisateurs is split into domain components (`app/admin/_components/organizers/`: giftable module catalog, pending requests, rights per edition, organizer assignment, active accesses; data and review actions in `useOrganizerAdminData`, same requests). An edition opens a side panel (`?edition=<id>&fiche=resume|pack|facturation|demandes|activite`; a `?edition=` link from Ventes & facturation or `/organizer` still narrows the list to that edition): Résumé (event, edition, member organizers, Racebook state per format, links to `/organizer?eventId=` and to `/courses/evenements/<slug>`), Pack & modules (the former « Gérer le pack et les accès » dialog, same fields and same PATCH `setEditionGrant` then `setEditionCapabilityGrant` calls), Facturation (summary, filtered register, invoice and bank-transfer dialogs), Demandes (this edition's publication requests, claims and new-edition requests with the same review actions) and Activité (the stored social-proof reader statistics). `GET /api/admin/event-publication-requests` also returns `editionSlug` per edition (read from `race_event_editions.slug`). No rule, state or attribution route changes.

## Admin audit journal (lot 7)

`app/api/admin/event-publication-requests/route.ts` now exports its write handler through `withAdminAudit` (`apps/web/lib/admin-audit-log.ts`): each successful or server-failed call writes one best-effort line (`edition.publication`, `edition.pack`) to the admin action journal ([`admin_audit_log`](./admin-audit-log.md), shown in `/admin/system/audit`). The request and response contracts, the business rules and the schema described here are unchanged.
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

## Event cover image formats and layout (2026-12-31)

<!-- NEEDS REVIEW: 2026-12-31 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

The organizer event cover accepts PNG, JPEG, WebP and AVIF and its preview is stacked in the side rail, see [Organizer Race Management](../../03-business-rules/organizer-race-management.md). No change to this document's subject.
