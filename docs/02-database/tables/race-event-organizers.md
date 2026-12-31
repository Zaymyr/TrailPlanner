---
# Targeted public cache (2026-12-28): public pages reuse more cached reads and organizer saves purge the public lists only when they changed; authorization of the organizer routes is unchanged; the organizer check of the public page now runs in parallel with the other reads.
title: race_event_organizers Table
scope: database
last_verified: 2026-12-17
# Livret supporter note (2026-11-16): the public name of the supporter_guide surface is now "Livret supporter" (formerly "Livret accompagnateur"); comment-only change, no data or contract change.
# Structured runner-info phase (2026-11-15): additive start-area, briefing and key-rule objects coexist with historical strings for old mobile compatibility; equipment control checkpoints and short notes are optional runner guidance.
# Structured bib phase (2026-11-15): required and third-party document kinds are optional JSON lists rendered as runner-facing guidance; historical free text remains visible as conversion source and no persisted runner checklist is introduced.
# Structured access phase (2026-11-15): optional parking and shuttle collections use geocoded locations, bounded notes and edition-day schedules; event inheritance and historical text fallbacks remain intact, while public pages expose summaries only.
# Structured station phase (2026-11-15): optional amenities, supporter access and maximum-stop metadata remain in organizer JSON; runner surfaces prefer them while preserving legacy notes, and planner pauses only warn when they exceed the organizer limit.
# Structured cutoff phase (2026-11-15): optional day offsets make overnight and multi-day aid-station/final cutoffs deterministic; missing offsets preserve the historical clock heuristic, and relay clock columns remain text normalized client-side.
ai_priority: high
related_files:
  - supabase/migrations/20260528120000_add_organizer_portal.sql
  - supabase/migrations/20260618160000_add_organizer_dashboard_details.sql
  - supabase/migrations/20260820135823_add_racebook_publication_control.sql
  - supabase/migrations/20260820164141_target_racebook_publication_requests.sql
  - supabase/migrations/20260910204823_add_organizer_dashboard_onboarding.sql
  - supabase/migrations/20260910210621_align_organizer_format_visibility_states.sql
  - supabase/migrations/20260911110037_fix_organizer_publication_and_manual_payment_consistency.sql
  - supabase/migrations/20260911120508_fix_single_format_publication_admin_check.sql
  - supabase/tests/organizer_dashboard_onboarding_checks.sql
  - apps/web/lib/organizer.ts
  - apps/web/lib/organizer-dashboard-details.ts
  - apps/web/app/api/admin/organizer-claims/route.ts
  - apps/web/app/api/organizer/events/route.ts
  - apps/web/app/api/organizer/events/route.test.ts
  - apps/web/app/api/organizer/events/[id]/route.ts
  - apps/web/app/api/organizer/events/[id]/route.test.ts
  - apps/web/app/api/organizer/events/[id]/onboarding/route.ts
  - apps/web/app/api/organizer/events/[id]/onboarding/route.test.ts
  - apps/web/app/api/organizer/bootstrap/route.ts
  - apps/web/app/api/organizer/invoices/route.ts
  - apps/web/app/api/organizer/invoices/[paymentId]/download/route.ts
  - apps/web/app/organizer/_components/dashboard/types.ts
  - apps/web/app/organizer/_components/dashboard/onboarding.ts
  - apps/web/app/organizer/_components/dashboard/onboarding.test.ts
  - apps/web/app/api/organizer/editions/[id]/route.ts
  - apps/web/app/api/organizer/editions/[id]/route.test.ts
  - apps/web/app/api/organizer/events/[id]/image/route.ts
  - apps/web/app/api/organizer/events/[id]/image/route.test.ts
  - apps/web/app/api/organizer/publication-requests/route.ts
  - apps/web/app/api/admin/event-publication-requests/route.ts
  - apps/web/app/api/organizer/races/route.ts
  - apps/web/app/api/organizer/races/[id]/route.ts
  - apps/web/app/api/organizer/races/[id]/route.test.ts
  - apps/web/app/api/organizer/races/[id]/image/route.ts
  - apps/web/app/api/organizer/races/[id]/image/route.test.ts
  - apps/web/app/api/organizer/races/[id]/gpx/route.ts
  - apps/web/app/api/organizer/races/[id]/gpx/route.test.ts
  - apps/web/app/api/organizer/races/[id]/aid-stations/route.ts
  - apps/web/app/api/organizer/races/[id]/aid-stations/route.test.ts
  - apps/web/app/api/organizer/races/[id]/aid-station-products/route.ts
related_tables:
  - race_event_organizers
  - race_event_editions
  - race_event_claims
  - race_event_publication_requests
  - race_events
  - races
---

# `race_event_organizers`

Supporter Guide programme data (2026-11-15): race `organizer_details.schedule` accepts optional `estimatedWinnerMen` / `estimatedWinnerWomen` durations (`H:MM`, hours may exceed 23); event `organizer_details.programme` holds up to 60 programme items (`id`, `type` animation/concert/kids_race/briefing/village/other, `title`, `date`, `startTime`, `endTime`, `location`, `description`). Both are additive JSON validated by `apps/web/lib/organizer-dashboard-details.ts`, so organizer saves preserve them; no column or migration. No organizer form edits them yet (TODO: organizer schedule card and programme editor). Membership rules are unchanged.

Active organizer membership authorizes the unified invoice list/download routes for the edition's parent event. Membership does not grant access to the service-only invoice/catalog tables and is not created, revoked or otherwise changed by invoice issuance or settlement.

The organizer-details schema now preserves additive third-party bib-pickup conditions and supports glanceable equipment/bib editors. Membership authorization, onboarding state, role semantics, admin trust, and organizer preview access remain unchanged.

The organizer editor's autosave and revised tutoiement copy do not change membership authorization. Every event and format write still requires the same active organizer relationship.

The Organizer dashboard may assist supporter-point entry from the selected format's ravitos and GPX, but every read/write remains constrained by the caller's active event membership and the existing route authorization checks.

> Terminologie : les textes français destinés aux utilisateurs emploient **Livret coureur** et les textes anglais **Race Book**. Les identifiants techniques stables — routes, événements analytics, objets de base de données et valeurs historiques — conservent `racebook`.

## Purpose

`race_event_organizers` grants organizer access to a whole `race_events` row and all of its `races` formats. This is the authorization source for organizer access, whether it came from a legacy approved claim or direct draft creation.

## Key Concepts

- Event membership: organizer access is event-scoped, not race-row ownership.
- Source edit access: active memberships authorize event, edition date range, format, GPX, aid station, organizer detail, and station-product edits through server routes.
- Revocation: `revoked_at` disables membership without deleting audit history.
- Membership provenance: `claim_id` links membership back to an approved legacy claim when available; direct creators use `claim_id = null`.
- Admin assignment: searchable e-mail and event comboboxes help an admin choose an existing account and event. E-mail autocomplete starts at two characters and receives at most eight matching Auth identities from the protected route; final assignment still uses an exact case-insensitive e-mail match. If it is absent, an explicit UI confirmation lets the server create it through a Supabase invitation whose `redirect_to` query parameter targets `/reset-password` and whose `data.event_name` contains the canonical race label for the e-mail template. The membership exists before the recipient chooses a password, and the completed invite session opens `/organizer`. When the Auth account already exists, the server sends a separate transactional notice after the membership is created or reactivated; its CTA targets `/sign-in` and carries a validated return to `/organizer?eventId=<event-id>`. New delegated memberships use `role = 'organizer'` and `claim_id = null`.
- Public catalog preservation: claimed public races are not tied to `races.created_by`.
- Dashboard onboarding: completion is personal to one organizer/event membership rather than shared by the event or edition.

## Columns

| Column | Type | Constraints/default | Purpose |
| --- | --- | --- | --- |
| `id` | `uuid` | primary key, default `gen_random_uuid()` | Membership id. |
| `created_at` | `timestamptz` | not null, default UTC `now()` | Creation time. |
| `event_id` | `uuid` | not null, references `race_events(id)` on delete cascade | Managed event. |
| `user_id` | `uuid` | not null, references `auth.users(id)` on delete cascade | Organizer user. |
| `claim_id` | `uuid` | nullable, references `race_event_claims(id)` on delete set null | Legacy approved claim that created the membership, or null for direct creation. |
| `role` | `text` | not null, default `owner` | Event role label. |
| `created_by` | `uuid` | nullable, references `auth.users(id)` on delete set null | Admin that granted access. |
| `revoked_at` | `timestamptz` | nullable | Revocation timestamp. |
| `revoked_by` | `uuid` | nullable, references `auth.users(id)` on delete set null | Admin that revoked access. |
| `revoke_reason` | `text` | nullable | Internal revocation reason. |
| `dashboard_onboarding_completed_at` | `timestamptz` | nullable, default null | First completion or explicit skip of the Organizer dashboard guide for this membership. |

## Foreign Keys

- `event_id -> public.race_events(id) on delete cascade`
- `user_id -> auth.users(id) on delete cascade`
- `claim_id -> public.race_event_claims(id) on delete set null`
- `created_by -> auth.users(id) on delete set null`
- `revoked_by -> auth.users(id) on delete set null`

## Indexes

- `race_event_organizers_user_idx` on `user_id`
- `race_event_organizers_event_idx` on `event_id`
- `race_event_organizers_active_user_event_idx` unique on `(user_id, event_id)` where `revoked_at is null`

## RLS Policies

See [../rls-policies.md](../rls-policies.md).

Summary:

- Users can read their own organizer memberships.
- Admins can read and manage memberships using trusted `app_metadata`.
- Child organizer policies check active membership with `revoked_at is null`.

## Business Invariants

- Approved organizer writes must check an active membership for the parent event.
- A membership grants access to all formats under the event.
- The membership-gated bootstrap/event detail reads may aggregate narrow persisted ravito, SAS, podium, service, sponsor and branding summaries plus the selected edition's effective Analytics decision; this does not widen access beyond the managed event, expose editable child collections, or expose PostHog data.
- A membership grants access to source ravito service flags (`water_available`, `solid_available`, `assistance_allowed`) for all formats under the event.
- A membership grants service-route access to organizer detail JSONB on the event, its formats, and its source ravitos. Event JSONB stores common defaults, the event end date, official website, Instagram and Facebook URLs, display-normalized emergency contact phone, additive geocoded location metadata, and event-level bib pickup as several locations with independent dated time slots. Valid domain links pasted without a protocol are normalized to HTTPS before persistence; invalid and non-HTTP(S) values are rejected. Race JSONB stores active-format differences or additions, including the current access-section toggles and geocoded format/access location metadata used by the organizer dashboard.
- A membership grants service-route access to upload the event thumbnail (PNG, JPEG, WebP or AVIF), upload a format thumbnail, preview/replace format GPX files, and delete a format for every race under the event. Image routes decode and normalize accepted files to a bounded WebP with a versioned URL and `cacheControl: max-age=31536000` Storage metadata before persisting the URL.
- That same membership also authorizes organizer edition-grouping flows on `races`: creating a brand-new format series, renaming `series_name`, duplicating a format into a new `edition_group_id`, or cloning a new yearly edition inside an existing `edition_group_id`.
- Active membership authorizes maintenance of both past and future editions; organizer mutation routes no longer apply an additional cutoff derived from `race_date`.
- Active membership also authorizes edition visibility changes and confirmed edition deletion. The route scopes the edition back to its parent event before mutating it; unlike whole-event deletion, this action is not owner-only.
- Active membership authorizes the sanitized invoice history, generated invoice number, and invoice downloads for every edition of the parent event. Gifted features are returned as labels only, without standalone values. It does not expose Stripe identifiers, legal billing snapshots, or private Storage paths, and revocation blocks both list and download routes immediately.
- That same membership-gated GPX preview now drives organizer ravito cumulative D+ / D- autofill in the approved dashboard; changing a station km does not widen authorization, it only recomputes station details from the already-authorized format trace.
- New organizer-created formats default to private (`is_live = false`, `racebook_preview_is_visible = true`, `racebook_is_live = false`) so active organizers can inspect the course and RaceBook before publication.
- Import formats confirmed in the assisted import (by any organizer of the event since 2026-12-02, previously admins only) may start as incomplete drafts. The same membership-gated race and GPX routes may complete their required-field markers later while keeping the format private until an explicit Public transition.
- A membership authorizes organizer station-product edits, including catalog-product picker attachments and organizer-scoped product creation, only for stations under the managed event.
- Claimed public races should keep `races.created_by = null` unless they were user-private races for another flow.
- Revocation should set `revoked_at` instead of deleting the row.
- Direct admin assignment grants edit access only. It does not change catalog or Racebook visibility, approval provenance, or publication-review history.
- The dashboard guide auto-opens only while this membership's completion timestamp is null. Its idempotent service route checks the active membership before stamping the first completion; replay does not clear or replace that timestamp.
- Active membership is the first branding-route gate, but the selected edition must also grant Pro `branding.manage`; trusted admins retain the existing membership bypass implemented by the shared server authorization helper.

## Common Queries

Membership-gated bootstrap and event-detail reads return each managed format's persisted `is_live`, `racebook_preview_is_visible`, and `racebook_is_live` flags so the three-state Organizer control survives event reloads. Mobile uses the same active membership to merge preview-selected private formats into that organizer's catalog only.

Check active membership for an event:

```sql
select 1
from public.race_event_organizers
where event_id = '<event-id>'
  and user_id = auth.uid()
  and revoked_at is null;
```

Fetch active organizers for an event:

```sql
select id, user_id, role, created_at
from public.race_event_organizers
where event_id = '<event-id>'
  and revoked_at is null
order by created_at asc;
```

## Gotchas

- Public cache invalidation is a post-write freshness concern, not an authorization boundary. Organizer routes still validate the authenticated active event membership before every mutation, and an invalidation failure never broadens access or rolls back the durable write.

- Organizer membership and publication origin are independent. The admin may change an edition between Admin, Offert, Stripe, and virement without adding or revoking a membership; paid origins remain ledger-backed.

- Atomic Organizer RPCs are executable only by `service_role`; the calling route must still complete the normal active-membership/admin and entitlement checks before invoking them. The format-publication RPC repeats active membership or trusted Auth `raw_app_meta_data` admin authorization so an admin does not need an artificial membership row. Its admin lookup uses a private service-only boolean helper rather than granting `service_role` direct `auth.users` reads.
- The consolidated RaceBook endpoint may use service credentials only after applying the public publication/content gate or an authenticated active-organizer check. Organizer preview responses are always `private, no-store`.

- Membership is event-scoped, but commercial rights are edition-scoped. Every active member shares the selected edition's entitlement; membership alone does not unlock paid capabilities.
- Bootstrap and event-detail reloads must resolve edition capabilities identically. A complimentary module belongs to the edition and must survive event selection or mutation reloads for every active event member.
- Module mutation also requires the edition/format setting to be effective. Full legacy JSON saves preserve subtrees whose module is inactive or locked.

- Do not authorize organizer edits with `races.created_by`; claimed catalog races deliberately avoid user ownership.
- Do not physically delete public race/event rows when an organizer account is deleted or revoked.
- JWT admin checks must use `app_metadata`, not `user_metadata`.
- New organizer-facing fields on child source tables should continue to check active membership for the parent event.
- Organizer dashboard JSONB fields do not change the membership model; keep using active `race_event_organizers` checks instead of field-level shortcuts.
- `POST /api/organizer/events` creates an owner membership immediately after inserting a catalog-visible event. If membership insertion fails, the route deletes that newly created event.
- Common-vs-format detail splitting is an application convention, not a new authorization boundary.
- Format equipment uses a tri-state compatibility rule inside that convention: explicit `true` replaces event equipment, explicit `false` inherits it, and an absent legacy flag may infer an override from historical differences. This does not change membership authorization.
- The current organizer UI inherits event bib pickup, equipment, and access by default. Each format can explicitly enable its own full override from the module header; those overrides, access-section toggles, and ravito start/finish timing cards remain ordinary race-detail edits behind the same active event-membership check.
- Product picker UI does not grant access by itself; station-product API routes must keep checking active event membership before replacing product links.
- Event image, race image, race delete, and GPX routes are also source mutations/reads and must keep checking active event membership.
- Event PATCH/image and race PATCH/delete/image/GPX/ravito/product routes must all retain the same active membership check even though edition age no longer changes editability.
- Edition PATCH/DELETE must retain that same membership check. The browser's year retyping is a destructive-action guard, not an authorization boundary.
- Edition sponsor reads and writes use the same active parent-event membership check. Public RaceBook presentation is a separate gated server read and grants no organizer mutation authority.
- Edition branding reads and writes use that membership check plus Pro. The runner route exposes only the published snapshot and never turns public visibility into draft mutation authority.
- Membership authorizes event maintenance and entitlement-free writes to each managed format's `racebook_preview_is_visible`, but never direct catalog liveness writes. Masking a format also clears its `racebook_is_live`; selecting it again restores only private preview. The edition publication route and service-only atomic function are the sole current path that sets runner visibility, after membership/admin and active-offer checks.
- Format deletion must still preserve saved runner plans through the `race_plans.race_id` foreign-key behavior; organizer membership grants source delete access, not plan deletion rights.
- Admin access review should remain usable even when organizer-identity enrichment fails; active memberships must still be visible with fallback ids or emails.
- Supabase Auth e-mail lookup, bounded autocomplete, invitation, and existing-account notification for direct assignment must remain in the admin-only server route. Return only the current query's small matching subset, never the complete Auth Admin user list or service credentials, and never invite an absent address before the admin confirms the not-found dialog. The deployed `/reset-password` URL must remain allowlisted and must be passed as GoTrue's `redirect_to` query parameter. Invitation metadata such as `event_name` and notification copy are untrusted display context, never authorization sources. Send the existing-account notice only after persistence; delivery failure must not roll back an already active membership.
- A newly delegated `organizer` can edit the event and its formats but cannot use the owner-only permanent event deletion action.
- Synthetic admin selector entries have no persisted onboarding timestamp and must never be inserted solely to remember a guide replay; trusted admins are excluded from automatic display.

## Related Docs

Changing `races.organizer_details.gpxDisplay` uses the existing membership-checked race-details save path; it grants no additional access and does not alter GPX Storage authorization.

Publication history, publish, restore, and private-publication reads repeat the same active event-membership check in server routes. The actor id stored on a publication is always taken from that verified session; clients cannot nominate another actor.

- [race_event_claims](race-event-claims.md)
- [race_events](race-events.md)
- [Relationships](../relationships.md)
- [Organizer Race Management](../../03-business-rules/organizer-race-management.md)

Admin console (2026-11-23, lot 5): `GET /api/admin/event-publication-requests` also selects `race_event_editions.slug` (returned as `editionSlug`) for the public-page link of the admin edition panel; the member organizers shown there come from the existing `/api/admin/organizer-claims` memberships. Membership rules are unchanged.

## Admin audit journal (lot 7)

`app/api/admin/event-publication-requests/route.ts`, `app/api/admin/organizer-claims/route.ts` now export their write handlers through `withAdminAudit` (`apps/web/lib/admin-audit-log.ts`): each successful or server-failed call writes one best-effort line (`edition.publication`, `edition.pack`, `organizer.claim`) to the admin action journal ([`admin_audit_log`](./admin-audit-log.md), shown in `/admin/system/audit`). The request and response contracts, the business rules and the schema described here are unchanged.

## Programme types in the supporter timeline (2026-12-17)

Event `organizer_details.programme[].type` gains `podium` (animation/concert/kids_race/briefing/village/podium/other), accepted by the organizer schema, the programme editor (« Podium »), the assisted import and the supporter-guide payload (`animationType`). In the Livret supporter timeline (web `SupporterGuideView.tsx`, mobile `courses/supporter-guide/[raceId].tsx`), a programme entry is labelled by its own type (Concert, Course enfants, Briefing, Village, Podium, « Programme » for other) instead of a generic « Animation », reminders reuse that label, concerts use a mic icon, and `podium` items use the trophy and sit under the Podiums filter (`guideTimelineKindOf` in `apps/mobile/lib/supporterGuide.ts`). Unknown types fall back to a generic icon and label for older clients. No migration: the type lives in JSON.

GPX download (2026-12-21): `races.organizer_details.gpxDisplay.allowDownload` (default `false`, organizer switch beside the route/profile switches) only adds or removes the public GPX download icon of `/courses/[slug]` and the web Livret (`PublicRaceDetail.gpxDownloadUrl`, `GET /api/race-catalog/[id]/gpx/download`, 404 when not allowed). No schema, RLS, visibility or publication change for this table or flow.

## Organizer dashboard loading and saving (2026-12-24)

<!-- NEEDS REVIEW: 2026-12-24 — this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

The dashboard and its event-detail read were reorganized (same requests, permissions and fields), see [Organizer Race Management](../../03-business-rules/organizer-race-management.md#data-safety-of-the-dashboard-saves-2026-12-24). No change to this document's subject.

## One GPX source per race (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

The code reads and writes only `gpx_storage_path` / `gpx_sha256` for the GPX and displays `location_text` for the place. The database keeps `gpx_path` / `gpx_hash` in step. See [Races: one source for the GPX and the place](races.md#one-source-for-the-gpx-and-the-place-2026-12-29). Nothing changes in this table.

## Clones no longer announce a missing GPX (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

The clone of an approved edition request no longer invents a GPX path. No change to memberships. See [Organizer Race Management](../../03-business-rules/organizer-race-management.md#clones-no-longer-announce-a-missing-gpx-2026-12-29).
