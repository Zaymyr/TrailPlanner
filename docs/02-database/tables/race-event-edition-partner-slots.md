---
title: race_event_edition_partner_slots Table
scope: database
last_verified: 2026-11-13
ai_priority: high
# Demo race refresh (2026-11-18): publishRacebookSnapshot now accepts a null actor for the daily Trail TST republication; partner slot resolution and storage are unchanged.
# UI note (2026-11-13): partner slots now render after the sponsor form; slot storage is unchanged.
related_files:
  - supabase/migrations/20261109140000_add_racebook_edition_partner_slots.sql
  - supabase/tests/racebook_partner_slots_checks.sql
  - apps/web/lib/racebook-partner-slots.ts
  - apps/web/lib/racebook-partner-slots.test.ts
  - apps/web/lib/racebook-partner-slot-target.ts
  - apps/web/lib/racebook-publications.ts
  - apps/web/app/api/organizer/editions/[id]/partner-slots/route.ts
  - apps/web/app/api/racebook-partner-slots/[slot]/click/route.ts
  - apps/web/app/api/racebook-partner-slots/impression/route.ts
  - apps/web/app/api/racebook-sponsors/route.ts
  - apps/web/app/organizer/_components/dashboard/partner-slots-editor.tsx
  - apps/mobile/lib/racebookSponsorPresentation.ts
  - apps/mobile/lib/racebookSponsors.ts
  - apps/mobile/components/racebook/RacebookGearSection.tsx
  - apps/mobile/components/racebook/RacebookServicesSection.tsx
related_tables:
  - race_event_edition_partner_slots
  - race_event_edition_sponsors
  - race_event_editions
  - racebook_publication_states
---

# race_event_edition_partner_slots

The published `lodging` slot is reused in the Supporter Guide Stay section with the same affiliate/partner/hidden semantics and effective `sponsors` gate. The guide never reads draft slot rows or exposes partner destination URLs directly.
The shared organizer form controls and sponsor/partner slot editor cleanup do not change this table's slot modes, effective-module gate, counters, or snapshot publication contract.

Partner-slot public output follows the exact effective sponsor/module access resolved by the RaceBook routes. Independent invoice rows do not change slot visibility or table access.

<!-- NEEDS REVIEW: 2026-11-09 — migration written but not yet applied to any Supabase project; verify on the dev database before relying on production behavior. -->

## Purpose

Stores the organizer choice for each RaceBook partner slot ("emplacement partenaire"). A slot is a card where Pace Yourself shows an affiliate link by default:

| `slot_key` | Runner surface | Default affiliate |
| --- | --- | --- |
| `equipment` | Matériel tab card under the mandatory gear | Decathlon |
| `lodging` | Services tab card after the organizer services | Booking.com |

With the Signature `sponsors` module, the organizer can replace a slot with one of their own edition sponsors or hide it. This is the paid "Partenaires" option of the organizer offer: base RaceBooks keep the Pace Yourself affiliate cards.

## Key Concepts

- **No row = affiliate default.** The organizer API deletes the row when the slot goes back to `affiliate`; rows only exist for `partner` or `hidden`.
- **Partner content reuses sponsors.** Name, logo and destination come from `race_event_edition_sponsors`. A sponsor used only in a slot can stay inactive (no loading/banner/contextual placement).
- **Draft then publish.** Slot changes bump every format draft revision (same trigger function as sponsors, ignoring counters/`updated_at`) and reach runners only through the next format or edition publication, frozen in the snapshot `partnerSlots` field.
- **Gating.** Editing needs the selected `sponsors` module (like sponsors). Runner-visible replacement or hiding needs the effective sponsors module, i.e. an active Signature tier; otherwise the snapshot keeps `partnerSlots: []` and every slot renders its affiliate card.

## Columns

| Column | Rules | Meaning |
| --- | --- | --- |
| `edition_id` | FK `race_event_editions`, cascade; part of PK | Edition scope shared by every format. |
| `slot_key` | `equipment` or `lodging`; part of PK | Slot identity. |
| `mode` | `affiliate`, `partner` or `hidden` | Presentation choice. |
| `sponsor_id` | required iff `mode = 'partner'` | Organizer partner; composite FK `(edition_id, sponsor_id)` to the same edition's sponsor, cascade delete. |
| `headline` | nullable trimmed text, 1–120 characters | Optional short text under the partner name. |
| `impression_count`, `click_count` | non-negative bigint | Aggregate per-slot reporting, separate from the sponsor's own counters. |
| `created_at`, `updated_at` | UTC timestamps | Audit fields. |

The migration also adds `race_event_edition_sponsors_edition_id_id_key unique (edition_id, id)` so the composite FK can enforce same-edition partners.

## RLS and Access

RLS is enabled with no client policy; `PUBLIC`, `anon` and `authenticated` have no table privileges. Only `service_role` reads and writes rows, through:

- `GET|PUT /api/organizer/editions/:id/partner-slots` — active event membership plus selected `sponsors` module; `PUT` verifies the sponsor belongs to the edition and upserts on `(edition_id, slot_key)`. The response includes `partnersOptionAvailable` (Signature available) and per-slot counters.
- `GET /api/racebook-partner-slots/:slot/click?raceId=` — resolves the **published** snapshot partner, requires the effective sponsors module, rate-limits counting by slot plus a hashed network identifier, calls `increment_racebook_partner_slot_metric`, and redirects (302) even if counting fails.
- `POST /api/racebook-partner-slots/impression` — `{ raceId, slot, viewId }`, ephemeral per-view and global guards, aggregate-only count.

`increment_racebook_partner_slot_metric(uuid, text, text)` is `SECURITY INVOKER`, empty `search_path`, service-role-only execute; it only counts a `partner` slot of a live, RaceBook-live, preview-visible format whose event is live.

## Runner Payload

`/api/racebook-sponsors` adds `partnerSlots: { equipment, lodging }`, each `{ mode: "affiliate" }`, `{ mode: "hidden" }` or `{ mode: "partner", name, logoUrl, headline, clickUrl }`. The destination URL never leaves the server; `clickUrl` is the counted redirect. Older clients ignore the field; older payloads normalize to affiliate defaults on mobile.

The organizer partner report (`/api/organizer/editions/:id/sponsor-report`) reads the per-slot counters of `partner`-mode rows only, labelled by slot with the linked sponsor name; affiliate and hidden rows are omitted and nothing is written.

## Gotchas

- Organizer partner-slot selects use the shared route-local `SelectField`; this is presentation-only and does not change stored slot kinds or constraints.

- Do not expose `website_url` / `destinationUrl` in runner payloads; `publicSnapshot` strips it from `partnerSlots` too.
- Organizer partner presses on mobile bypass the identified `racebook action clicked` stream (like sponsor redirects); only the default affiliate presses keep `partner_decathlon` / `partner_booking` actions.
- A slot pointing to a deleted sponsor disappears (cascade) and the slot returns to its affiliate card at the next publication.
- Snapshots published before this table have no `partnerSlots`; schema parsing defaults it to `[]`, and the route code also tolerates its absence.
- The snapshot builder treats a missing table (HTTP 404) as `[]` so publication keeps working during a staggered deployment; apply the migration before relying on the option.


## Mobile presentation

`RacebookGearSection` presents mandatory gear as a stamped checklist (session-stable stamp rotation, static dotted progress trail, 44-point rows); gear-check storage and partner slots are unchanged.
Display only (2026-11-29): the equipment partner card in the Material tab disappears once the runner has ticked every item and never comes first when the organizer published no list; slots, impressions and redirects are unchanged.

## Related Docs

- [race_event_edition_sponsors](race-event-edition-sponsors.md)
- [racebook_publications](racebook-publications.md)
- [Affiliate partner links](../../05-integrations/affiliate-partner-links.md)
- [Organizer commercial offers](../../03-business-rules/organizer-commercial-offers.md)
- [RLS checklist](../../04-auth-and-security/rls-checklist.md)

Mobile Matériel tab (2026-11-29, phone review of PR #950): the organizer's general instruction (notes) is shown before the affiliate or partner card, which is always the last block, and the « Envie d'aller plus loin ? » offer is hidden while the « Sac prêt ! » celebration is displayed; the display rules of the offer are unchanged.

## Detail sheet (2026-12-18)

<!-- NEEDS REVIEW: 2026-12-18 — only this section and the sentences about the ravito / transport expansion and the Services rows were updated for the detail sheet; the rest of this doc was not re-read, so last_verified is not bumped. -->

Secondary information and organizer free text open in a bottom sheet instead of an inline collapse: `apps/mobile/components/themed/DetailSheet.tsx` (`DetailSheet`, `DetailSheetRow`, `DetailSheetNote`, `useDetailSheetItem`). Primary information stays visible in the list; a row is pressable (discreet forward chevron) only when it has something more to show. Four lists use it, each with one sheet for the whole list: the Livret supporter Programme (animations with a description or a place; « Y aller » builds a Maps search from the place and the edition town), `RacebookServicesSection` (services with a description; directions / website / call as labelled buttons through the same `onOpenUrl`), `RacebookAidStationsSection` (ravitos with organizer details, replacing the single-open inline expansion) and `RacebookAccessSection` (parking and shuttle rows, replacing the accordions; pasted links stay in the list and in the sheet footer). Both Livrets share the three RaceBook sections. `SupporterGuideTimelineEntry` gains an optional `description` (animation entries only, `schemaVersion` still 1): `parseProgramme()` in `apps/web/lib/supporter-guide.ts` now publishes the organizer's programme description, shown in full on the web Livret supporter and in the mobile sheet. No migration, no organizer editor change, no new analytics event: `racebook aid station opened` and `racebook access detail opened` now fire on each sheet opening. The last ravito viewed remains the target passed to the plan hand-off (`targetAidStationId`), but returning to the Livret no longer reopens it.

## Edition publication states (2026-12-24)

<!-- NEEDS REVIEW: 2026-12-24 — this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

`lib/racebook-publications.ts` adds the read-only `loadEditionPublicationStates`, see [racebook_publication_states](../../02-database/tables/racebook-publication-states.md). No change to this document's subject.

## Loading failure in the editor (2026-12-26)

<!-- NEEDS REVIEW: 2026-12-26 — this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

`PartnerSlotsEditor` shows the loading error with a « Réessayer » button instead of staying on its loading text, and reports a save that fails on the network. Slot storage and the API are unchanged.
