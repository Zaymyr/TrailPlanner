---
title: racebook_publication_states
scope: database
last_verified: 2026-11-13
ai_priority: high
# Demo race refresh (2026-11-18): the daily Trail TST republication leaves last_published_by null (automated actor); state transitions are unchanged.
related_files:
  - supabase/migrations/20261103123918_racebook_versioned_publications.sql
  - supabase/migrations/20261103124133_index_racebook_publication_foreign_keys.sql
  - supabase/migrations/20261103124538_cover_racebook_current_publication_foreign_key.sql
  - supabase/tests/racebook_versioned_publications_checks.sql
  - apps/web/lib/racebook-publications.ts
related_tables:
  - racebook_publication_states
  - racebook_publications
  - races
---

# `racebook_publication_states`

The Supporter Guide resolves each format through `current_publication_id`. Draft changes do not affect the guide until explicit publication, and an edition with no current publication has no guide.

## Purpose

Stores the mutable draft/publication cursor for each edition-backed RaceBook format. Draft source tables remain editable; runner reads use `current_publication_id` only.

## Key Concepts

- `draft_revision` increases when RaceBook source content changes.
- `published_source_revision` records the draft revision used by the current immutable snapshot.
- A revision mismatch is a conservative signal that a draft may have unpublished changes. When the organizer reads a state with a current publication, the server builds the canonical draft snapshot and compares its hash with `content_hash`: identical content is clean even when the monotonic revisions differ.
- The organizer list reads this lightweight state for every format; the heavier draft-versus-snapshot field comparison runs only when the publication confirmation is opened.

## Columns

| Column | Rules | Meaning |
| --- | --- | --- |
| `race_id` | PK, cascading race FK | Format identity. |
| `event_id`, `edition_id` | required cascading FKs | Denormalized parent scope, constrained with the current publication. |
| `draft_revision` | bigint, at least 1 | Current draft generation. |
| `current_publication_id` | nullable publication FK | Snapshot served to runners. |
| `published_source_revision` | nullable bigint | Draft generation captured by the current snapshot. |
| `last_published_at`, `last_published_by` | nullable audit fields | Latest publication action. |
| `created_at`, `updated_at` | UTC timestamps | State audit. |

## Foreign Keys

The race, event and edition delete cascades remove the state. The composite current-publication FK prevents pointing at another format or edition.

## Indexes

Edition/event indexes support bulk status reads. A partial dirty index covers states with no publication or mismatched revisions.

## RLS Policies

RLS is enabled without client policies. `anon` and `authenticated` have no privileges. Server routes use `service_role` after session and organizer-membership checks.

## Business Invariants

Source triggers initialize states and increment the revision. Visibility, analytics counters and publication metadata are excluded. Shared event/edition edits increment every attached format.

## Common Queries

```sql
select draft_revision, published_source_revision, current_publication_id
from racebook_publication_states
where race_id = :race_id;
```

## Gotchas

- Do not expose this table directly to mobile clients.
- A restored snapshot keeps its original source revision, so a newer draft remains visibly dirty.
- Draft autosave must not move `current_publication_id`.
- Do not drive the publication CTA solely from `draft_revision !== published_source_revision`; add-then-remove sequences can leave revisions different while the canonical snapshot is identical.

## Related Docs

- [racebook_publications](racebook-publications.md)
- [RLS Policies](../rls-policies.md)

Publication checks and partner slots (2026-11-09): pre-publication checks and the Matériel/hébergement partner slots read the built snapshot and their own table only. They do not read, write or change this domain's rows or contracts.

## Edition read (2026-12-24)

<!-- NEEDS REVIEW: 2026-12-24 — this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

`loadEditionPublicationStates` reads the states of an edition and the version, date and hash of their current publications in two requests. A draft snapshot is built only for published formats whose `draft_revision` differs from `published_source_revision`; if that build fails, the revisions alone decide and the format is reported as having unpublished changes. It is served by `GET /api/organizer/editions/[id]/publications` after the event membership check and writes nothing.
