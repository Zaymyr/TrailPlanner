---
# Targeted public cache (2026-12-28): public pages reuse more cached reads and organizer saves purge the public lists only when they changed; edition reads carry the edition and event tags, `supporterGuideFormatIds` lists the formats with a public Livret; no schema change.
title: race_event_editions
scope: database
last_verified: 2026-12-15
# Catalogue region and date choices (2026-12-27): `PublicRace` also carries `race_events.location_country_code`, already read, as `countryCode` for the region filter of `/courses`; no schema, RLS or visibility change here.
# « Près de moi » catalogue search (2026-12-27): `getPublicRaces` also reads `race_events.location_latitude` / `location_longitude` (town centre, nullable) for the distance filter of `/courses`; no schema, RLS or visibility change here.
# Complete catalogue reads (2026-12-24): PostgREST cuts any response at 1,000 rows, so catalogue lists are read page by page on `id` (`lib/supabase-paged-read.ts`) and sorted in code; `getPublicRaces` throws `PublicRacesUnavailableError` instead of returning a partial or empty list. No schema, RLS or visibility rule changes.
# Supabase outage handling (2026-12-15): public race reads time out after 8 s (GPX 15 s); when Supabase is unreachable or answers 5xx, slug resolution and the course detail throw `PublicRacesUnavailableError` so ISR keeps the last good page instead of caching a 404 or an empty page; the catalogue list was lenient until 2026-12-24.
# Event hubs (2026-11-22): edition slugs must never equal an event hub slug (race_events.slug); edition pages canonicalize to the hub; the hub reads is_visible only for its Livret coureur promise.
# Assisted legacy conversion (2026-11-15): requests name an edition belonging to the event and require its effective assisted-import capability; no edition row changes.
ai_priority: high
related_files:
  - supabase/migrations/20260820164141_target_racebook_publication_requests.sql
  - supabase/migrations/20260804152041_add_race_event_editions.sql
  - supabase/migrations/20260820135823_add_racebook_publication_control.sql
  - supabase/migrations/20260824114439_add_organizer_import_sessions_and_drafts.sql
  - supabase/migrations/20260824164101_manage_organizer_edition_visibility_and_deletion.sql
  - supabase/migrations/20260824170652_restrict_delete_race_event_edition_rpc.sql
  - supabase/migrations/20260829080943_update_amazeaunes_2026_final_roadbook.sql
  - supabase/migrations/20260907111600_integrate_la_tourun_2026.sql
  - supabase/tests/organizer_import_sessions_checks.sql
  - apps/web/app/api/organizer/events/route.ts
  - apps/web/app/api/organizer/events/[id]/route.ts
  - apps/web/app/api/organizer/events/[id]/website-import/route.ts
  - apps/web/app/api/organizer/edition-requests/route.ts
  - apps/web/app/api/organizer/editions/[id]/route.ts
  - apps/web/app/api/organizer/editions/[id]/route.test.ts
  - apps/web/app/api/organizer/races/route.ts
  - apps/web/app/api/organizer/races/[id]/route.ts
  - apps/web/lib/organizer-publication.ts
  - supabase/migrations/20260829115507_add_organizer_edition_offers.sql
  - supabase/migrations/20260829204139_ensure_race_event_editions_for_formats.sql
  - supabase/migrations/20260829204018_add_racebook_edition_sponsors.sql
  - apps/web/app/api/organizer/editions/[id]/sponsors/route.ts
  - supabase/migrations/20260910081049_add_atomic_organizer_course_collections.sql
  - apps/web/app/api/organizer/editions/[id]/sponsors/[sponsorId]/route.ts
  - supabase/migrations/20260907171043_add_racebook_edition_branding.sql
  - apps/web/app/api/organizer/editions/[id]/branding/route.ts
  - supabase/tests/organizer_edition_entitlements_checks.sql
  - supabase/migrations/20260908093008_add_organizer_offer_modules_v2.sql
  - supabase/migrations/20260910061433_import_utmb_world_series_catalog_2026_2027.sql
  - supabase/migrations/20260910103118_enrich_catalog_through_may_2027.sql
  - supabase/migrations/20260910210621_align_organizer_format_visibility_states.sql
  - supabase/migrations/20260911110037_fix_organizer_publication_and_manual_payment_consistency.sql
  - supabase/migrations/20260923070437_separate_web_and_mobile_race_visibility.sql
  - apps/web/app/api/organizer/editions/[id]/module-settings/route.ts
  - apps/web/lib/public-races.ts
  - apps/web/lib/public-races.test.ts
  - apps/web/lib/public-race-events.ts
  - apps/web/lib/public-race-events.test.ts
  - supabase/migrations/20261113200326_add_race_event_edition_slugs.sql
  - supabase/tests/race_event_edition_slug_redirects_checks.sql
  - supabase/migrations/20261122230000_add_race_event_slugs_and_region_codes.sql
  - supabase/migrations/20260930115641_add_organizer_social_proofs.sql
  - supabase/tests/organizer_social_proofs_checks.sql
related_tables:
  - race_event_editions
  - race_events
  - races
  - race_event_publication_requests
  - organizer_import_sessions
  - organizer_edition_entitlements
  - organizer_edition_payments
  - race_event_edition_sponsors
  - race_event_edition_branding
  - organizer_racebook_module_settings
  - organizer_social_proofs
---

# race_event_editions

An edition can now own independent manual invoices and exact feature-grant projections in addition to its commercial entitlement. Invoice issuance/settlement never changes the edition entitlement, while a stored grant may be masked by a higher current plan and become effective again after a downgrade.

Organizer editor changes are autosaved with a debounced, revision-aware client queue. Edition dates are validated before persistence, while the table contract and edition ownership rules remain unchanged.

> Terminologie : les textes français destinés aux utilisateurs emploient **Livret coureur** et les textes anglais **Race Book**. Les identifiants techniques stables — routes, événements analytics, objets de base de données et valeurs historiques — conservent `racebook`.

## Purpose

`race_event_editions` stores the canonical yearly date range for an organizer-managed event. It removes the ambiguity between the event date, the edition year, and dates repeated on each format.

## Key Concepts

- One event can have many yearly editions.
- One edition owns one inclusive start/end date range.
- At most one edition is current per event; legacy event-date reads and the admin event-wide switch target it, while a format-specific publication request targets the requested race's own edition.
- Each edition has an independent mobile catalog visibility state. Hiding one edition hides every attached mobile course format and Racebook without removing already published factual web pages.
- Public web discovery uses `races.web_catalog_is_live` plus the parent event gate and does not consult `race_event_editions.is_visible`; the edition remains the canonical date-range source for web detail enrichment. The event hub reads `is_visible` only to decide whether it may promise the Livret coureur in the app, like the course page bridge.
- The event hub (`lib/public-race-events.ts`, `resolvePublicRaceEventHubSlug`) features the earliest edition with a web-public format whose inclusive `end_date` has not passed in Europe/Paris, otherwise the latest one, and lists every edition with a web-public format.
- The lightweight public DTO may also read the parent event's canonical website through the same service-only, explicit-column event projection. Web catalog resolution does not query or expose edition rows to clients.
- A format belongs to an edition through `races.edition_id`. Its `race_date` is only a format-specific start date and must remain inside the edition range.
- `races.edition_group_id` still groups the same format series across years; it is independent from `edition_id`.
- One permanent commercial entitlement covers every current and future format attached to the edition.
- One optional ordered sponsor list also covers every current and future format attached to the edition, independently from the commercial tier.
- Reordering that sponsor list is an edition-locked atomic operation over the complete list; partial or duplicate positions are invalid.
- One optional draft/published visual identity also covers every current and future format attached to the edition; only Pro organizers may change it.

## Columns

| Column | Type | Rules | Meaning |
| --- | --- | --- | --- |
| `id` | `uuid` | primary key | Edition identifier. |
| `created_at`, `updated_at` | `timestamptz` | non-null | Audit timestamps. |
| `event_id` | `uuid` | non-null FK | Parent event. |
| `edition_year` | `smallint` | unique per event, 2000–2100 | Year of `start_date`. |
| `start_date` | `date` | non-null | Canonical first day of the edition. |
| `end_date` | `date` | non-null, not before start | Canonical last day of the edition. |
| `slug` | `text` | non-null, unique, lowercase ASCII slug, never equal to a `race_events.slug` | Durable identifier of the edition page `/courses/evenements/[slug]`, which canonicalizes to the event hub since 2026-11-22. |
| `is_current` | `boolean` | one true row per event at most | Edition mirrored to legacy event date fields and used by event-wide admin publication controls. |
| `is_visible` | `boolean` | non-null, default `true` | Whether attached formats may remain visible in mobile course/RaceBook discovery. |
| `module_setup_completed_at` | `timestamptz` | nullable | Completion or skip time for the module setup assistant. |

`races.edition_id` is nullable only for legacy or undated rows. New organizer formats must provide it.

## Foreign Keys

- `race_event_editions.event_id -> race_events(id) on delete cascade`
- `races.edition_id -> race_event_editions(id) on delete cascade`
- `race_event_edition_sponsors.edition_id -> race_event_editions(id) on delete cascade`; sponsor hierarchy, contextual placement, and aggregate click/impression counters stay shared by every format in that edition and are mutated only through membership-checked server routes.
- `race_event_edition_branding.edition_id -> race_event_editions(id) on delete cascade`
- `organizer_racebook_module_settings.edition_id -> race_event_editions(id) on delete cascade`
- `organizer_social_proofs.edition_id -> race_event_editions(id) on delete cascade`; at most one admin-curated proof snapshot may represent an edition on the organizer acquisition page.

Deleting an event removes its editions. Deleting an edition removes its formats and their cascading source children; saved plans keep their snapshots because `race_plans.race_id` becomes null. The service-only deletion RPC rejects deletion of the event's only edition and promotes the newest remaining edition when the deleted row was current.
Sponsor and branding rows follow the edition cascade. Organizer payments also cascade with the edition. The deletion routes read sponsor/branding image paths and private manual-invoice paths before deletion, then remove those Storage objects after the database transaction succeeds.

## Indexes

- Unique `(event_id, edition_year)` prevents duplicate yearly editions.
- Partial unique `(event_id) where is_current` allows at most one current edition.
- `(event_id, start_date desc)` supports organizer year selection.
- `races(edition_id)` supports edition-scoped format reads and publication.

## RLS Policies

RLS is enabled and direct `anon` / `authenticated` privileges are revoked. Only `service_role` receives table privileges and execute access to the invoker-security deletion RPC. Organizer routes must first validate active `race_event_organizers` membership and then perform edition writes server-side.

## Business Invariants

- `edition_year` equals the year of `start_date`.
- `end_date >= start_date`.
- The initial edition slug is derived deterministically from the event name and edition year. A rename stores the old value in `race_event_edition_slug_redirects`; canonical and historical slugs cannot be reused.
- Edition and event hub slugs share `/courses/evenements/`: since `20261122230000` the edition trigger suffixes a generated slug and rejects an explicit one that equals a `race_events.slug` (23505), and the event trigger does the same against edition slugs and redirects.
- A format date edited through organizer routes must lie inside its edition range.
- Database triggers also reject edition range updates that exclude an attached format, event/edition mismatches, and out-of-range format writes from any service path.
- A dated event format inserted without `edition_id` is assigned before validation to an atomically upserted `(event_id, edition_year)` row. A transaction advisory lock serializes first-edition creation per event, and the migration backfills existing orphaned formats.
- Changing the current edition or its range mirrors `start_date` to `race_events.race_date` and `end_date` to `race_events.organizer_details.dateRange.endDate` for legacy catalog/mobile consumers.
- Data corrections that move every attached format outside the old range must first widen the edition, update the format dates, then narrow the canonical range. The Les Amaz’Eaunes 2026 roadbook migration uses this guarded sequence to move the edition from 11–13 September to the confirmed single race day on 13 September.
- The La Tou’Run data integration asserts the pre-existing event and 2026 edition ids before attaching five formats to the confirmed single-day range on 18 October 2026; it does not create a parallel edition.
- The official UTMB import clears the previous current marker before promoting the official upcoming edition. Existing edition ranges are temporarily widened while legacy format dates are refreshed, then reduced to the official range plus any unmatched retained format dates so edition validation remains transactional.
- The organizer-source March–May 2027 batch similarly clears each affected current marker before upserting the verified 2027 range for Trail du Petit Ballon, Grand Trail des Cadourques, and Volvic Volcanic Experience. The pre-existing 2026 Volvic format remains attached to its historical edition.
- Format-specific publication readiness and first approval follow `race_event_publication_requests.race_id -> races.edition_id`, even when that edition is not current.
- Organizer creation may make the new current edition empty, or optionally clone the selected source edition's formats into it. An empty edition remains a valid canonical date range but cannot pass publication readiness until it has a complete format.
- Editions start visible by default. Setting `is_visible = false` forces `is_live = false` and `racebook_is_live = false` on every attached format, including later writes, while preserving `web_catalog_is_live`. Setting it true does not republish mobile courses or Racebooks; each format must return to Public explicitly.
- `delete_race_event_edition(uuid)` is a `SECURITY INVOKER`, service-role-only transaction boundary. It cascades the edition's formats, import sessions, and targeted publication requests, then returns the replacement edition selected by the organizer UI.
- Project default ACLs grant function execution directly to API roles, so the follow-up repair migration explicitly revokes `anon` and `authenticated` from all three new functions; revoking only `PUBLIC` is insufficient in this project.
- The assisted import (open to organizers of the event) is review-only: the model reading can propose formats and values but cannot create or update an edition. Apply requires an unexpired signed snapshot and an explicit target format inside the selected edition. The 25 MB-per-file temporary Storage objects are deleted on apply, cancel or expiry, and an edition changes only after explicit organizer confirmation.
- Two-pass import sessions reference one edition and verify it belongs to the selected event. New confirmed format drafts inherit this edition's `start_date`; field apply cannot target a format in another edition.
- Dates extracted from classified additional URLs or documents remain review evidence. Source intelligence cannot change `edition_id`, and registration/result dates are not promoted into edition claims.
- The module assistant may submit several staged edition/format settings together with `setupCompleted`; `module_setup_completed_at` changes only during that explicit server save, never when a browser switch is toggled locally.
- Organizer bootstrap/event reads may aggregate narrow service, active-sponsor/click, branding publication, and effective Analytics-access projections on each edition for initial tile status; full editor collections and PostHog data remain behind their dedicated routes. Both read paths must resolve the same tier plus complimentary grant because the dashboard replaces one event snapshot with the other.

## Common Queries

Organizer bootstrap and event-detail reads preserve each attached format's course and RaceBook visibility flags. Both masked and private formats keep `is_live = false`; preview false/true distinguishes complete hiding from organizer-only access, while publication atomically restores course, preview, and RaceBook live flags.

```sql
select id, edition_year, start_date, end_date, is_current, is_visible
from race_event_editions
where event_id = :event_id
order by start_date desc;
```

```sql
select r.*
from races r
join race_event_editions ree on ree.id = r.edition_id
where ree.event_id = :event_id
  and ree.is_current;
```

## Gotchas

- Make the edition visible before publishing its formats, in a separate statement: the `races` trigger `enforce_race_event_edition_visibility` reads `is_visible` and keeps formats hidden while it is false (see [races](races.md#gotchas), 2026-12-04).

- The edition entitlement origin distinguishes Admin, Offert, Stripe, and virement. Only Stripe and virement are restored from valid payment-ledger paths.
- Admins can explicitly return an edition entitlement to Visibilité; this hides attached RaceBooks while retaining catalog visibility and all stored content.

- Do not use `race_events.race_date` as the canonical organizer edition date; it is a compatibility mirror.
- Edition visibility, deletion, publication, restoration, and effective entitlement changes invalidate edition/event RaceBook tags after their durable operation succeeds. Module, sponsor, branding, and services autosaves only increment draft revisions.
- Those public-facing operations also invalidate the stable edition/event tags, and the shared public catalog tag when the public lists changed, so event-edition pages and the sitemap do not wait for the 15-minute TTL.
- Application writes should persist `races.edition_id`. The database uses the format year only as a service-side compatibility repair when a dated event format arrives without one.
- Do not replace `races.edition_group_id` with `edition_id`: one groups a format series across years, the other groups all formats in one event year.
- A multi-day edition may end in the following calendar year; only its start year defines `edition_year`.
- Do not require a source edition lookup when the organizer explicitly disables duplication; source formats are needed only for the cloning branch.
- A cloned/new edition may itself be visible while every attached format remains private. Preview selection remains per format and independent from entitlement; publication includes only selected complete formats. Do not derive format visibility from edition currentness.
- Do not detach formats when deleting an edition. The cascade is intentional so no yearless organizer course survives a confirmed edition deletion.
- Do not republish courses or Racebooks when an edition becomes visible again; hiding clears their live flags, not the durable approval timestamp, and each format must return to Public explicitly.
- Do not infer import scope from a year string. Use the session's validated `edition_id`, and reject expired sessions before confirming or applying fields.
- Manual edition creation is free. Cloning a source edition requires Complete or Signature and copies edition and cloned-format module settings.
- Branding belongs to the edition, not an individual format. Do not duplicate or resolve it from `races.id` once the canonical `edition_id` is known.
- Social proof also belongs to the edition. Its aggregate usage spans every attached format and must not be duplicated per race or interpreted as official registration data.

## Related Docs

- [race_events](race-events.md)
- [Database Relationships](../relationships.md)
- [Organizer Race Management](../../03-business-rules/organizer-race-management.md)
- [RLS Policies](../rls-policies.md)

## Admin audit journal (lot 7)

`app/api/organizer/events/[id]/website-import/route.ts` now exports its write handler through `withAdminAudit` (`apps/web/lib/admin-audit-log.ts`): each successful or server-failed call writes one best-effort line (`catalog.event-import`) to the admin action journal ([`admin_audit_log`](./admin-audit-log.md), shown in `/admin/system/audit`). The request and response contracts, the business rules and the schema described here are unchanged.

## Organizer dashboard loading and saving (2026-12-24)

<!-- NEEDS REVIEW: 2026-12-24 — this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

The dashboard and its event-detail read were reorganized (same requests, permissions and fields), see [Organizer Race Management](../../03-business-rules/organizer-race-management.md#data-safety-of-the-dashboard-saves-2026-12-24). No change to this document's subject.

Public tools race search (2026-12-27): `GET /api/race-estimate/races` returns the formats of the web catalogue that have a distance and a D+. `PublicRace` carries no stored-GPX flag: the planner opens a race without a GPX from these two values. No schema, RLS, visibility or slug change. See [Public Race Discovery](../../03-business-rules/public-race-discovery.md#race-search-of-the-public-tools-2026-12-27).

## One GPX source per race (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

The code reads and writes only `gpx_storage_path` / `gpx_sha256` for the GPX and displays `location_text` for the place. The database keeps `gpx_path` / `gpx_hash` in step. See [Races: one source for the GPX and the place](races.md#one-source-for-the-gpx-and-the-place-2026-12-29). Nothing changes in this table.
