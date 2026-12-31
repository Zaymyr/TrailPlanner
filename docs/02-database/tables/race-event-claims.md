---
title: race_event_claims Table
scope: database
last_verified: 2026-12-17
# Organizer field search (2026-12-17): the organizer dashboard gains « Rechercher un paramètre » (button atop the section navigation, Ctrl+K / ⌘K, the shared CommandPalette) that opens the right tab and module after the usual background save, then scrolls to, focuses and highlights the field; editor field wrappers carry `data-organizer-field` anchors (dashboard/field-anchor.ts, field-search-index.ts, field-search-reveal.ts); no data, table, RLS or contract change.
# Product images (2026-12-13): product thumbnails (planner product table and detail, organizer ravito product picker) render through `ProductImage`, which falls back to the fuel-type icon and brand initial when an image is missing or broken; presentation only, no change to this document's subject.
# Livret supporter note (2026-11-16): the public name of the supporter_guide surface is now "Livret supporter" (formerly "Livret accompagnateur"); aid-station access wording ("Accompagnateurs autorisés") is unchanged; no data, contract or offer change.
# Assisted legacy conversion (2026-11-15): organizer membership is verified for the event before conversion; claim records and transitions are unchanged.
# Structured runner-info phase (2026-11-15): additive start-area, briefing and key-rule objects coexist with historical strings for old mobile compatibility; equipment control checkpoints and short notes are optional runner guidance.
# Structured bib phase (2026-11-15): required and third-party document kinds are optional JSON lists rendered as runner-facing guidance; historical free text remains visible as conversion source and no persisted runner checklist is introduced.
# Structured access phase (2026-11-15): optional parking and shuttle collections use geocoded locations, bounded notes and edition-day schedules; event inheritance and historical text fallbacks remain intact, while public pages expose summaries only.
# Structured station phase (2026-11-15): optional amenities, supporter access and maximum-stop metadata remain in organizer JSON; runner surfaces prefer them while preserving legacy notes, and planner pauses only warn when they exceed the organizer limit.
# Structured cutoff phase (2026-11-15): optional day offsets make overnight and multi-day aid-station/final cutoffs deterministic; missing offsets preserve the historical clock heuristic, and relay clock columns remain text normalized client-side.
ai_priority: high
# Organizer nav fixes (2026-11-17): Statistiques and Gérer les sections move into the header Actions menu, and sticky/clipping fixes keep the left-nav button and ⋯ menus on screen; presentation only, no data or contract change.
# Organizer UI note (2026-11-13): workspace sizing is presentation-only; claim and membership authorization remain unchanged.
# Aid-station UI note (2026-11-13): timeline/detail presentation does not alter organizer membership authorization.
# Loading/form UI note (2026-11-13): skeletons and required badges do not change claim authorization.
# Navigation note (2026-11-13): active-state and overflow-menu changes do not change claim authorization.
# Dense module note (2026-11-13): access, equipment, course, and sponsor layout changes do not alter membership authorization.
# Mobile finish note (2026-11-13): compact editor layout does not alter membership authorization.
# Regression-test note (2026-11-13): organizer source guards follow the new layout without changing claim authorization.
# Layout polish note (2026-11-13): organizer presentation changes (aid-station detail, format metrics row, media rail visibility, equipment status action) do not alter stored data or contracts.
# Fill-flow note (2026-11-13): organizer form ergonomics (ravito services, Enter-to-add, slot undo, sponsor ordering) do not alter stored data or contracts.
# Organizer UX pass (2026-11-14): format sections nest under the selected format in the left nav, ravito type is Ravito / Base de vie, and equipment uses a top quick-add with per-row Obligatoire switch; no stored data or contract changes.
# Course timeline note (2026-11-14): timeline filters, point markers and cutoff chips in the aid-station editor are presentation-only; stored data and contracts are unchanged.
related_files:
  - supabase/migrations/20260528120000_add_organizer_portal.sql
  - apps/web/app/api/organizer/claims/route.ts
  - apps/web/app/api/organizer/claims/route.test.ts
  - apps/web/app/api/admin/organizer-claims/route.ts
  - apps/web/app/organizers/page.tsx
  - apps/web/app/organizer/page.tsx
  - apps/web/app/organizer/_components/OrganizerDashboard.tsx
  - apps/web/app/organizer/_components/dashboard/shell.tsx
  - apps/web/app/organizer/_components/dashboard/address-autocomplete-field.tsx
  - apps/web/app/organizer/_components/dashboard/event-format-editors.tsx
  - apps/web/app/organizer/_components/dashboard/detail-editors.tsx
  - apps/web/app/organizer/_components/dashboard/aid-stations-editor.tsx
  - apps/web/app/organizer/_components/dashboard/utf8-copy.test.ts
  - apps/web/app/organizer/_components/dashboard/website-import-review-details.tsx
  - apps/web/app/organizer/_components/dashboard/products-editor.tsx
  - apps/web/app/api/organizer/events/[id]/updates/route.ts
related_tables:
  - race_event_claims
  - race_event_editions
  - race_event_organizers
  - race_events
---

# `race_event_claims`

The organizer header’s Supporter Guide preview and QR actions are presentation-only and do not alter claim review, membership grants or ownership transfer.
The 2026-11-13 organizer form-kit, accessible confirmations, inline validation and compact section navigation are client presentation changes. They use the existing membership-checked routes and do not create, approve, reject or mutate a claim.

Claim review remains separate from organizer billing and edition rights. The shared admin surface may expose all three workflows, but invoice issuance/settlement does not approve a claim or create an organizer membership.

The Organizer dashboard now preserves loaded course-point sidecars across same-format refreshes and gates their autosave until loading completes. This client integrity guard does not create, review, approve, or otherwise mutate organizer claims.

The organizer Matériel and Dossard editors now keep saved rows visible and editable without nested accordions, including read-first address autocomplete for pickup locations. This presentation change and the additive third-party pickup conditions field do not alter claim review, membership creation, authorization, or publication.

The organizer dashboard now autosaves claimed event content and closes its secondary Actions menu on selection, outside click, or Escape. These interaction changes do not create or mutate ownership claims.

Progressive organizer forms, inherited-content summaries, and compact repeated rows are presentation only. Personalizing an inherited section still writes through the existing authorized event membership and never creates a new claim.

The `Suivi coureur` editor remains inside the existing Organizer dashboard authorization boundary. Seeding a supporter point from a ravito or deriving its GPX access coordinate does not broaden claim ownership or grant access to another event.

> Terminologie : les textes français destinés aux utilisateurs emploient **Livret coureur** et les textes anglais **Race Book**. Les identifiants techniques stables — routes, événements analytics, objets de base de données et valeurs historiques — conservent `racebook`.

## Purpose

`race_event_claims` stores legacy organizer requests to manage a `race_events` row. A claim does not grant access by itself; access starts only after an admin approves it and creates a `race_event_organizers` membership. New `/organizers` creation bypasses claims and creates a draft event, its initial canonical edition range, and an owner membership directly.

## Key Concepts

- Claim: user-submitted request for one event.
- Legacy manual event claim: the previous claim route could create `race_events.is_live = false` first, then insert the claim with that new `event_id`.
- Reviewer: admin user that approves or rejects the request.
- Status: `pending`, `approved`, or `rejected`.
- Membership handoff: approved claims are linked to `race_event_organizers`.
- Direct admin delegation: an admin can create an organizer membership without creating or approving a claim. An absent Auth account may first be created and invited after an explicit admin confirmation.
- Edition age: once membership is active, past and future editions share the same organizer edit authorization; claims do not impose a date cutoff.

## Columns

| Column | Type | Constraints/default | Purpose |
| --- | --- | --- | --- |
| `id` | `uuid` | primary key, default `gen_random_uuid()` | Claim id. |
| `created_at` | `timestamptz` | not null, default UTC `now()` | Creation time. |
| `updated_at` | `timestamptz` | not null, trigger-maintained | Last update time. |
| `user_id` | `uuid` | not null, references `auth.users(id)` on delete cascade | User asking to claim the event. |
| `event_id` | `uuid` | not null, references `race_events(id)` on delete cascade | Event being claimed. |
| `organization_name` | `text` | not null | Organizer organization name. |
| `role_title` | `text` | not null | User role in the organization. |
| `contact_email` | `text` | not null | Contact email for verification. |
| `official_site_url` | `text` | nullable | Official site supplied by the organizer. |
| `message` | `text` | nullable | Free-form verification note. |
| `status` | `text` | not null, default `pending`, check constraint | Review status. |
| `reviewed_by` | `uuid` | nullable, references `auth.users(id)` on delete set null | Admin reviewer. |
| `reviewed_at` | `timestamptz` | nullable | Review timestamp. |
| `reviewer_notes` | `text` | nullable | Internal admin note. |

## Foreign Keys

- `user_id -> auth.users(id) on delete cascade`
- `event_id -> public.race_events(id) on delete cascade`
- `reviewed_by -> auth.users(id) on delete set null`
- Referenced by `race_event_organizers.claim_id`

## Indexes

- `race_event_claims_user_idx` on `(user_id, created_at desc)`
- `race_event_claims_event_idx` on `(event_id, status)`
- `race_event_claims_open_user_event_idx` unique on `(user_id, event_id)` where `status in ('pending', 'approved')`

## RLS Policies

See [../rls-policies.md](../rls-policies.md).

Summary:

- Authenticated users can insert pending claims for themselves.
- Users can read their own claims.
- Admins can read and update claims using trusted `app_metadata`.

## Business Invariants

- A pending claim is not authorization.
- Claims are retained for historical audit and existing admin workflows, but the current organizer onboarding UI does not create new claims or allow taking control of an existing catalog event.
- The post-membership dashboard guide is tracked on the resulting `race_event_organizers` row. Waiting for cookie consent, suppressing another prompt, expanding visibility controls, completing, or skipping it never creates, approves, rejects, or reopens a claim.
- The homepage's `Je suis organisateur` route and the public `/organisateurs` landing do not write this table. Their UTM/auth return flow reaches only the existing `/organizers` direct-creation route after authentication. That page calls the action `Créer mon événement`, does not expose the admin-only URL importer, and redirects a successful creation directly to the selected event without an import bootstrap parameter.
- One user cannot keep multiple pending/approved claims for the same event.
- Manual claims still require a non-null `event_id`; the draft event row is created before the pending claim.
- Legacy claimed events with dated formats but no canonical edition are repaired by the edition backfill; claim membership alone is never used as a substitute checkout edition id.
- Admin approval should create or reactivate a matching `race_event_organizers` row.
- Approved claims should leave the admin pending-review queue once that membership handoff succeeds; the admin tab shows those rows only through the active-access membership list.
- The admin review queue should resolve organizer identity when possible (`user_profiles.full_name`, otherwise auth email, otherwise `user_id`) so reviewers are not triaging UUIDs alone.
- Once membership exists, yearly editions may be created directly as drafts. Empty creation is free; cloning requires Pro. Claims remain only an access-control exception for pre-existing catalog events, while publication rights come from the edition entitlement.
- The new-edition dialog keeps a duplicated creation visibly busy and non-dismissible until its request and refresh settle. That client-only feedback neither creates a claim nor substitutes for the active membership and duplication-capability checks.
- The organizer dashboard is available only after membership handoff for legacy claims. Membership unlocks event, format, image, GPX, ravito, product, edition visibility/deletion, geocoded-location maintenance, and private-demo selection for each format. That selection is available before purchase and never publishes by itself; disabling it also clears public visibility. Racebook publication remains a separate edition action requiring a paid or admin-granted entitlement. Hiding an edition forces all of its format and public Racebook flags off; deleting it requires retyping the year and cannot remove the last edition.
- Trusted admins do not need claim or membership handoff: the claims dashboard endpoint returns all events as selector entries after its `app_metadata` admin check, while preserving membership-only selector data for ordinary users.
- The same membership dashboard exposes `Notifier les coureurs`, but history, follower count, send, and delete operations additionally require the selected edition's Pro capability.
- After that membership check, the follower total is returned only as an exact aggregate count; the organizer route does not expose or transfer the individual favorite-owner ids.
- The two-pass website-import review is open to every organizer of the event (and trusted admins) since 2026-12-02, within three analyses per account and rolling 24 hours. Its `additionalUrls` are classified official evidence sources, not claimed formats; even a grounded source classification cannot bypass event membership. Confirming discovered formats may atomically create hidden drafts for the selected edition; field claims, evidence, GPX status, and LLM recommendations remain review-only until the organizer selects claim ids from an unexpired event/edition/session-bound signed snapshot. Neither existence confidence, completeness, signature, nor LLM confidence replaces authorization.
- Roadbook selection is preview-only. Each document may be 25 MB because it is uploaded directly to a private, owner-folder-scoped Storage location, analyzed server-side, then deleted; it does not alter this membership boundary.
- Inside that approved-only dashboard shell, the local "Avancement global" heading/helper line above the tabs is intentionally absent. The task-first header keeps a compact combined search/select event combobox, edition selector, completion, and publication visible; it groups rare/destructive operations under `Actions` and starts three-state format visibility collapsed without changing claim or membership state. Its content navigation visually separates edition-wide information from individual format tabs, and tile status is carried by grey/amber/green card treatments plus an independent active-selection ring; this hierarchy remains presentation-only. The combobox filters only the already-authorized selector entries and never broadens membership or admin access.
- Once an edition entitlement is already Essential or above, the primary publication action proceeds without an upgrade prompt; higher-tier draft questions remain filtered from runner output and this behavior does not broaden claim-based access.
- Authorized format navigation keeps masked formats visible but greyed, with an explicit `Course masquée pour le public` label; private and public formats receive equally compact state labels. Mobile applies the same membership boundary: every managed format remains listed, a masked row is dimmed without RaceBook, and a private RaceBook action is dimmed but functional. These organizer/admin cues do not expose a masked format to runners or broaden claim authorization.
- Secondary dashboard explanations are exposed through hover/focus contextual help instead of permanent helper paragraphs. This presentation-only disclosure does not change membership checks; errors, required-field warnings, and saved values remain visible.
- The dashboard distinguishes `Créer un autre événement` from `Ajouter un format`; both still require the same authenticated membership boundaries and neither creates a legacy claim.
- The responsive section chooser may stage several module switches before one save, but the eventual PATCH still requires the same active membership; pending browser drafts never grant claim or module authorization.
- Grouping that chooser into edition-common and format-specific sections is presentation-only. It does not broaden a claim, and the server still authorizes the edition plus every targeted race id.
- Inside a relay-capable format's `Ravito / relais` editor, the local `Ravitos` / `Relais` views remain presentation-only, with `Ravitos` selected by default on entry and after a format or participation-mode change. The title-aligned contextual add action, compact derived-leg row, and reduced handover fields do not change the membership boundary or grant a separate mutation path; the existing organizer routes continue to authorize every save.
- Moving the common departure/arrival cards above the SAS, ravito and relay views does not change authorization. The native departure-time input and safe legacy-clock normalization are presentation/form-shaping only; they still persist through the membership-checked race-details route. SAS replacement remains membership-checked, and its earliest time takes precedence over the disabled common departure input.
- Inside that approved-only dashboard, the event equipment editor is allowed to fan out shared-item updates to every format, and a format equipment save may shrink the event-level shared subset when an item is no longer present on all races.
- Completion percentages and initial tile summaries remain presentation data inside that approved dashboard: they do not grant membership, and the lightweight bootstrap aggregates stay behind the same claim-to-membership authorization boundary.
- The default-enabled `supporter_points` format module is presented as **Suivi coureur**. Its sidecar is loaded for an authorized format even when a legacy module-settings payload has no explicit `supporter_points` key; that compatibility fallback is presentation/data loading only and does not broaden membership or claim authorization.
- Inside that approved-only dashboard, editing the event's official website, Instagram URL, or Facebook URL remains an ordinary membership-checked event-details write; it does not create or approve a claim.
- Inside that approved-only dashboard, the format-specific bib-pickup, equipment, and access overrides are right-aligned in their main `<module> - <format>` headers. Checked overrides are saved through the same race-details autosave queue; changing scope must not clear a checkbox or its fields. This presentation and inheritance behavior does not change the authorization boundary.
- The grouped access editor (`Lieux et itinéraire`, `À retenir`, `Venir sur place`) is presentation-only and continues to save through the same membership-checked event/race detail routes; it does not add claim permissions or a new database structure.
- Optional GPX selection during new-format creation follows the same authorization boundary: the organizer can queue the file in the approved-only dashboard, but the actual import still happens after the `races` row is created and must stay behind the organizer server routes. Replacing an existing GPX may synchronize its returned metrics into the active client form, but this presentation refresh does not replace the membership check or grant claim-based access.
- Rejection stores review metadata but does not create membership.
- Direct e-mail assignment is not a synthetic claim: it leaves this table unchanged and stores `claim_id = null` on a new delegated membership.
- RaceBook visual identity is not claim state. Once membership exists, its organizer route still requires the selected edition's Pro `branding.manage` capability before returning or mutating a draft; the temporary edition-logo presentation flag does not alter this authorization boundary.

## Common Queries

Fetch current user's claims:

```sql
select id, event_id, organization_name, status, created_at, reviewed_at
from public.race_event_claims
where user_id = auth.uid()
order by created_at desc;
```

Admin review queue:

```sql
select id, event_id, user_id, organization_name, contact_email, status, created_at
from public.race_event_claims
where status = 'pending'
order by created_at asc;
```

## Gotchas

- Organizer copy/accessibility regression tests are presentation safeguards only and do not modify claim authorization or schema behavior.

- Organizer navigation and form-control harmonization do not change claim membership checks or persisted claim state.

- Changing an edition publication origin between Admin, Offert, Stripe, and virement does not create, approve, or modify a management claim. Paid origins still require matching payment history.

- Dashboard code-splitting, accessible form controls and abortable event loads do not alter claim authorization or lifecycle; a late event response must never retarget the currently selected claim/event.

- Client-side GPX metric synchronization is presentation state only; organizer authorization must continue to come from active `race_event_organizers` membership on the server route.
- Do not treat `status = 'approved'` as the only authorization check. Organizer write access should check an active `race_event_organizers` row.
- Do not use `user_metadata` for reviewer/admin checks.
- Do not persist the synthetic admin selector entries as `race_event_organizers`; they are response-only navigation data backed by the existing server-side admin authorization exception.
- Deleting an auth user removes their claims, but public race/event data remains owned by catalog tables.
- Rejected manual claims should keep their claim audit trail; deleting the draft event would cascade-delete the claim.
- Pending claims should show request status only, not the organizer dashboard modules.
- Keep legacy access claims visually distinct from content publication requests. Claims prove management access; publication requests validate going live.
- Publication requests validate Racebook visibility, not whether the course exists in the catalog.
- Keep direct admin delegation visually and structurally distinct from legacy claims in the `Accès organisateurs` sub-tab. Its e-mail and event comboboxes are presentation/search controls only; bounded e-mail suggestions must come from the protected admin route and must not create a claim. Assignment grants membership immediately but must not add a fabricated claim audit row. An existing Auth account receives a post-persistence transactional notice with the selected event name and a sign-in link returning to that event's dashboard. A missing e-mail requires a cancel/create confirmation before the server sends an invitation with the same event name as display metadata and `/reset-password` as GoTrue's `redirect_to` query parameter for the eventual organizer dashboard.
- Keep organizer request-state copy aligned across `/organizers` and `/organizer`: pending/rejected cards are status-only French UI and must not imply edit access before membership approval.
- Keep organizer-dashboard French copy under UTF-8 regression coverage when editing route-local labels; approval-gated screens should not ship mojibake after a component rewrite.
- Do not treat an absent legacy `supporter_points` setting as authorization to skip its organizer sidecar: it means the default-enabled **Suivi coureur** module, while every read and write still uses the ordinary membership-checked route.
- Do not block the admin claim queue on auxiliary enrichment reads. If edition-request loading or organizer-identity enrichment fails, or if an auth-user email is malformed, keep serving the base claim rows with contact-email or UUID fallbacks.
- Claim approval grants membership, not a bypass around edition deletion confirmation or the server-side membership check.
- Claim approval alone does not unlock edition branding; membership and the active Pro entitlement are checked independently.

## Related Docs

The GPX route/profile switches are ordinary format-detail edits available only after membership handoff; they neither create nor approve a claim.

Versioned RaceBook publication starts only after claim approval has established normal organizer membership. Publishing or restoring a snapshot never mutates claim status or reviewer evidence.

The per-format publication confirmation and version-history menu are presentation over the normal membership-checked publication routes; they never create, approve, or update an access claim.

- [race_event_organizers](race-event-organizers.md)
- [race_events](race-events.md)
- [RLS Policies](../rls-policies.md)
- [Organizer Race Management](../../03-business-rules/organizer-race-management.md)



The address autocomplete popup now credits OpenStreetMap and its suggestions merge two OpenStreetMap providers; claims, memberships and authorization are unaffected.

Publication checks and partner slots (2026-11-09): pre-publication checks and the Matériel/hébergement partner slots read the built snapshot and their own table only. They do not read, write or change this domain's rows or contracts.

The compact organizer header, file fields and local validation follow-up do not change claims, memberships or authorization.

The Organizer three-column layout and compact selector banner do not change claim, membership, or authorization reads and writes.

Shared Organizer field groups are presentation-only and do not change claim or membership authorization.

Compact Course/GPX media and inheritance actions do not change claims or organizer authorization.

Shared Organizer switches do not change claim or membership authorization.

The course timeline is a client presentation of authorized sidecars and does not change claims or membership checks.

Organizer finishing layouts do not change claims, memberships, or authorization.

Organizer header (2026-11-16): the dashboard header no longer shows the « Aperçu coureur » and « Aperçu accompagnateur » web preview links (« Voir le Livret coureur » and « Télécharger le QR » remain), and its row wraps instead of letting the actions block overlap the edition selector. Presentation only; no data, contract or offer change.

- The `/organizers` creation page addresses organizers with « vous » and no longer mentions claims or drafts to the user (2026-11-22); this is copy only and the direct-creation behavior described above is unchanged.

Admin console (2026-11-23, lot 4): invoices and bank transfers are handled in « Ventes & facturation » (`/admin/billing`) instead of the Organisateurs edition cards, and the admin-only « Offrir une offre partenaire » action of `/organizer` became a link to `/admin/organizers?edition=<id>`. This table, its review workflow and its states are unchanged.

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

The clone of an approved edition request no longer invents a GPX path. No change to claims. See [Organizer Race Management](../../03-business-rules/organizer-race-management.md#clones-no-longer-announce-a-missing-gpx-2026-12-29).

## Event cover image formats and layout (2026-12-31)

<!-- NEEDS REVIEW: 2026-12-31 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

The organizer event cover accepts PNG, JPEG, WebP and AVIF and its preview is stacked in the side rail, see [Organizer Race Management](../../03-business-rules/organizer-race-management.md). No change to this document's subject.
