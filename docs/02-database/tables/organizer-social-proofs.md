---
title: organizer_social_proofs
scope: database
last_verified: 2026-11-29
# Organizer offers comparison (2026-12-08): /organisateurs shows Essentiel, Complet and Signature as one accessible comparison table (check per included feature, dash otherwise) instead of three cards; presentation only, no data, analytics event or offer change.
# Organizer hero note (2026-11-16): /organisateurs now presents the Livret coureur and the Livret supporter side by side (hero cards, illustrative supporter preview, metadata title); presentation only, no data, analytics event or offer change.
ai_priority: high
related_files:
  - supabase/migrations/20260930115641_add_organizer_social_proofs.sql
  - supabase/tests/organizer_social_proofs_checks.sql
  - apps/web/lib/organizer-social-proof.ts
  - apps/web/lib/organizer-social-proof.test.ts
  - apps/web/lib/organizer-social-proof-server.ts
  - apps/web/app/api/admin/organizer-social-proofs/route.ts
  - apps/web/app/api/admin/organizer-social-proofs/route.test.ts
  - apps/web/app/admin/_components/AdminOrganizerSocialProofsTab.tsx
  - apps/web/app/admin/_components/AdminOrganizerSocialProofsTab.test.ts
  - apps/web/app/admin/page.tsx
  - apps/web/app/organisateurs/page.tsx
  - apps/web/app/organisateurs/organizer-landing-page.tsx
  - apps/web/app/organisateurs/organizer-landing-page.test.ts
related_tables:
  - organizer_social_proofs
  - race_event_editions
  - race_event_edition_branding
  - race_events
  - races
---

# organizer_social_proofs

## Purpose

`organizer_social_proofs` stores the administrator-curated, edition-scoped proof cards published on `/organisateurs`. It combines optional consented organizer copy with a durable snapshot of aggregate RaceBook usage. The public landing summarizes the first ordered proof in the strip under its conversion hero as a compact link (race logo, event name, the two metrics as plain text) that scrolls to `#preuve-sociale`, independently of the self-contained and viewport-height-constrained phone demonstration. The dedicated section, placed after the Trail TST demo since 2026-11-29, then leads each published proof with the race logo and a large testimonial with its attribution, and shows the two metrics in an « Usage mesuré » side column; the two figures count up from the stored snapshot when scrolled into view (`CountUp`), while the server HTML and assistive technology always carry the stored value. Responsive compaction changes only presentation; the landing never queries PostHog directly and never receives runner identities.

The admin page now also includes an independent messaging inbox (bugs, feedback, race requests). That additional tab does not read, write, publish, or invalidate organizer social-proof rows.

## Key Concepts

- One edition has at most one proof row.
- Draft rows are never rendered publicly.
- Publishing requires an explicit authorization confirmation and a captured analytics window.
- `unique_readers` means distinct PostHog persons observed through `racebook opened`; it is an estimate, not the event's official participant count.
- `total_opens` counts successful RaceBook opens in the same window.
- The snapshot begins at the earliest attached format's first publication and ends at the earlier of today or fourteen days after the edition end date.
- Internal/test PostHog persons remain excluded by the shared organizer analytics query.
- The proof logo is never uploaded or stored on the proof row. `resolveOrganizerSocialProofLogo` (`apps/web/lib/organizer-social-proof.ts`) takes it from the organizer space at read time: the edition's published Livret coureur logo (`race_event_edition_branding.published_logo_url`) first, otherwise the event image (`race_events.thumbnail_url`), otherwise none (the landing shows the race initial). `logoSource` (`racebook` | `event` | null) tells the admin preview where it came from. Draft branding logos are never used.

## Columns

| Column | Type | Rules | Meaning |
| --- | --- | --- | --- |
| `id` | `uuid` | primary key | Proof identifier. |
| `edition_id` | `uuid` | unique, non-null FK | Canonical edition being featured. |
| `status` | `text` | `draft` or `published` | Public visibility state. |
| `display_order` | `smallint` | 0–999 | Lower values render first. |
| `quote_text` | `text` | nullable, max 1,000 chars | Consented organizer testimonial. |
| `quote_author_name` | `text` | nullable, max 160 chars | Public attribution name. |
| `quote_author_role` | `text` | nullable, max 160 chars | Public attribution role. |
| `consent_confirmed_at` | `timestamptz` | required when published | Admin confirmation that the reference may be published. |
| `unique_readers` | `integer` | non-negative | Snapshot of estimated unique RaceBook readers. |
| `total_opens` | `integer` | at least `unique_readers` | Snapshot of successful RaceBook opens. |
| `analytics_from`, `analytics_to` | `date` | both null or valid ordered pair | Inclusive measurement window. |
| `analytics_captured_at` | `timestamptz` | paired with window | Snapshot generation time. |
| `published_at` | `timestamptz` | required when published | Current publication time for stable secondary ordering; cleared on unpublish. |
| `created_at`, `updated_at` | `timestamptz` | non-null | Audit timestamps. |
| `created_by`, `updated_by` | `uuid` | nullable Auth FK | Trusted admin audit references. |

## Foreign Keys

- `edition_id -> race_event_editions.id on delete cascade`
- `created_by -> auth.users.id on delete set null`
- `updated_by -> auth.users.id on delete set null`

Deleting an edition removes its acquisition proof. Deleting an administrator account preserves the proof and clears only the audit reference.

## Indexes

- Unique `edition_id` enforces one editorial proof per edition.
- Partial `(display_order, published_at desc) where status = 'published'` supports the landing query without indexing drafts.

## RLS Policies

RLS is enabled. `public`, `anon`, and `authenticated` have no privileges and no policies. `service_role` has explicit CRUD grants. Admin routes must verify trusted Auth `app_metadata` before using the service role. The public landing performs a server-only, explicit-column read and returns only published presentation fields.

## Business Invariants

- A published row must have consent, a complete analytics window, capture time, and publication time.
- Attribution fields cannot exist without a quote.
- Analytics values are generated by the server; the admin form cannot type or override them.
- The admin edition picker filters the already authorized response locally by trail name, year, and location; changing the search does not broaden the server read or mutate proof data.
- Drafting or depublishing never deletes a snapshot, so an administrator may review and republish it later.
- A missing or failed PostHog response blocks a requested refresh/publication rather than manufacturing zero usage.

## Common Queries

```sql
select edition_id, unique_readers, total_opens, quote_text
from public.organizer_social_proofs
where status = 'published'
order by display_order asc, published_at desc
limit 3;
```

## Gotchas

- Do not label `unique_readers` as official participants. PostHog identity, consent and device behavior make it an estimated readership measure.
- Do not call PostHog from the landing request. Refresh the persisted snapshot from the protected admin route and invalidate the landing cache only after the database write succeeds.
- Do not expose drafts or audit ids through an anonymous Data API grant. Public presentation remains server-only and allowlisted.
- The event favorite count is event-scoped current stock and is intentionally not stored in an edition proof.
- The hero strip and the proof section intentionally reuse the same first ordered snapshot (every published proof has the same card treatment since 2026-11-29; the first one is no longer highlighted); do not compute a separate or fresher metric in the client. The home page (`HomeProofStrip`, 2026-11-22) also summarizes that first snapshot (logo, race name, the two metrics) from the same cached server read and links to `/organisateurs#preuve-sociale`; it renders nothing without a published proof. On `/organisateurs` the proof link sits in the strip under the hero, after the primary CTA and next to the three offer benefits, a presentation-only placement. The count-up animation never changes the value: it only animates towards `unique_readers` / `total_opens` as stored.
- The admin header's separate 3D video-generator link neither reads nor mutates organizer proof snapshots. The same holds for the Publications screens (`/admin/content/posts` since lot 1 of the admin console, Instagram Reels, see [Instagram Reels Publishing](../../05-integrations/instagram-publishing.md)).
- Changing the organizer logo or event image does not call `revalidateTag("organizer-social-proofs")`; the landing picks it up within the five-minute cache window (or immediately after any proof save). The race-events thumbnail can be a photo rather than a logo, so check the admin preview before publishing.

## Related Docs

- [race_event_editions](race-event-editions.md)
- [Analytics](../../05-integrations/analytics.md)
- [Organizer Race Management](../../03-business-rules/organizer-race-management.md)
- [RLS Policies](../rls-policies.md)

Organizer header (2026-11-16): the dashboard header no longer shows the « Aperçu coureur » and « Aperçu accompagnateur » web preview links (« Voir le Livret coureur » and « Télécharger le QR » remain), and its row wraps instead of letting the actions block overlap the edition selector. Presentation only; no data, contract or offer change.

`/organisateurs` also renders a `Service` JSON-LD with the tier offers (2026-11-25); it reads no proof data.

The `/organisateurs` metadata title is « Livret coureur et livret supporter pour organisateurs » and its description stays under 160 characters; proof cards and their data are unchanged.

Organizer pricing (2026-11-22): pack prices are now Essentiel 199 €, Complet 349 € and Signature 499 € HT, read from `ORGANIZER_TIER_PRICE_EUR` (see [Organizer Commercial Offers](../../03-business-rules/organizer-commercial-offers.md)). Copy and default amounts only; no table, contract or state change.

Admin (2026-11-22): the « Preuves sociales » tab of `/admin` is addressable as `?onglet=preuves`. Since lot 1 of the admin console it is the page `/admin/organizers/social-proofs` (same `AdminOrganizerSocialProofsTab`, same routes); the old URL redirects there.

## Admin audit journal (lot 7)

`app/api/admin/organizer-social-proofs/route.ts` now exports its write handler through `withAdminAudit` (`apps/web/lib/admin-audit-log.ts`): each successful or server-failed call writes one best-effort line (`organizer.social-proof`) to the admin action journal ([`admin_audit_log`](./admin-audit-log.md), shown in `/admin/system/audit`). The request and response contracts, the business rules and the schema described here are unchanged.
Partner report note (2026-11-22): the Organizer dashboard adds a « Rapport partenaires » card under the Sponsors editor and the /organisateurs Signature card lists « Rapport partenaires »; neither touches this document's domain, data or contracts.

## Static landing (2026-12-24)

<!-- NEEDS REVIEW: 2026-12-24 — this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

`/organisateurs` is prerendered and revalidated every 300 seconds, the window of the proof read; `revalidateTag("organizer-social-proofs")` still refreshes it immediately after a proof is saved.
