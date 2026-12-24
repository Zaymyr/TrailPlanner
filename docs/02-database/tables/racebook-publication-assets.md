---
title: racebook_publication_assets
scope: database
last_verified: 2026-11-13
ai_priority: high
# Demo race refresh (2026-11-18): the daily Trail TST republication records assets exactly like an organizer publication; no contract change.
related_files:
  - supabase/migrations/20261103123918_racebook_versioned_publications.sql
  - supabase/tests/racebook_versioned_publications_checks.sql
  - apps/web/lib/racebook-publications.ts
related_tables:
  - racebook_publication_assets
  - racebook_publications
  - racebook_publication_asset_cleanup_queue
---

# `racebook_publication_assets`

The Supporter Guide consumes publication JSON only and introduces no new publication asset ownership. Its downloadable organizer QR is generated on demand and is not stored as a publication asset.

## Purpose

Pins every GPX, image or logo used by a retained RaceBook publication so draft replacements cannot remove files still required by history or the current snapshot.

## Key Concepts

An asset has either a private Storage bucket/path pair, a public HTTPS URL, or both. Rows cascade only when their publication is pruned.

The organizer publication confirmation reports GPX and image/logo differences from the canonical snapshot while these rows remain the authoritative retained-file references after publication.

## Columns

| Column | Rules | Meaning |
| --- | --- | --- |
| `id` | UUID PK | Reference identity. |
| `publication_id` | cascading publication FK | Owning snapshot. |
| `asset_type` | allowlisted text | GPX/image/logo role. |
| `storage_bucket`, `storage_path` | nullable paired values | Private Storage identity. |
| `public_url` | nullable HTTPS URL | Externally hosted asset identity. |
| `created_at` | UTC timestamp | Reference creation. |

## Foreign Keys

`publication_id` cascades from `racebook_publications`.

## Indexes

The Storage pair index supports reference checks. A null-safe unique constraint prevents duplicate references inside one publication.

## RLS Policies

Service-only RLS and revoked client grants match the publication tables.

## Business Invariants

Storage cleanup is queued only when no retained publication references the same bucket/path pair.

Dirty-state comparison uses the canonical snapshot hash, including asset identities, when a published snapshot exists. An edit later reverted to the same canonical snapshot is clean even though its mutable source revision remains newer; this comparison never creates or deletes an asset reference.

## Common Queries

```sql
select asset_type, storage_bucket, storage_path
from racebook_publication_assets
where publication_id = :publication_id;
```

## Gotchas

- Public URLs are references, not deletion jobs.
- Do not delete a Storage object merely because a draft URL changed.

## Related Docs

- [racebook_publications](racebook-publications.md)
- [cleanup queue](racebook-publication-asset-cleanup-queue.md)

Publication checks and partner slots (2026-11-09): pre-publication checks and the Matériel/hébergement partner slots read the built snapshot and their own table only. They do not read, write or change this domain's rows or contracts.

## Edition publication states (2026-12-24)

<!-- NEEDS REVIEW: 2026-12-24 — this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

`lib/racebook-publications.ts` adds the read-only `loadEditionPublicationStates`, see [racebook_publication_states](../../02-database/tables/racebook-publication-states.md). No change to this document's subject.
