---
# Targeted public cache (2026-12-28): public pages reuse more cached reads and organizer saves purge the public lists only when they changed; redirect resolution and its shared tag are unchanged.
title: race_slug_redirects Table
scope: database
last_verified: 2026-12-15
# Other races block (2026-12-28): the course page ends with « Autres courses » (similar races, region page, month page, map around the town), built from the catalogue rows already loaded after slug resolution; no read, schema, slug or redirect change.
# Catalogue region and date choices (2026-12-27): `PublicRace` also carries `race_events.location_country_code`, already read, as `countryCode` for the region filter of `/courses`; no schema, RLS or visibility change here.
# « Près de moi » catalogue search (2026-12-27): `getPublicRaces` also reads `race_events.location_latitude` / `location_longitude` (town centre, nullable) for the distance filter of `/courses`; no schema, RLS or visibility change here.
# Complete catalogue reads (2026-12-24): PostgREST cuts any response at 1,000 rows, so catalogue lists are read page by page on `id` (`lib/supabase-paged-read.ts`) and sorted in code; `getPublicRaces` throws `PublicRacesUnavailableError` instead of returning a partial or empty list. No schema, RLS or visibility rule changes.
# Supabase outage handling (2026-12-15): public race reads time out after 8 s (GPX 15 s); when Supabase is unreachable or answers 5xx, slug resolution and the course detail throw `PublicRacesUnavailableError` so ISR keeps the last good page instead of caching a 404 or an empty page; the catalogue list was lenient until 2026-12-24.
# Shorter course page (2026-12-27): presentation only (section order, folded blocks, cutoff day shown, weather block and its request only within 14 days of the race); no read, schema, slug or redirect change.
# Course FAQ (2026-12-15): the course page adds a server-rendered answer summary and a visible FAQ mirrored in FAQPage JSON-LD, built from the already loaded detail after slug resolution; no read, schema, slug, redirect or RLS change.
# Course metadata (2026-12-15): the course page title and description now name only the sections the page shows (route, reference times, cutoffs, aid stations); no schema, slug or redirect change.
# Readable import slugs (2026-12-15): formats created by the organizer import no longer keep `organizer-import-<uuid>`; a BEFORE INSERT trigger derives `event-format-year`, and existing ones were renamed (old slugs recorded here, 308).
ai_priority: high
related_files:
  - supabase/migrations/20260828161008_add_race_slug_redirects.sql
  - supabase/migrations/20260923070437_separate_web_and_mobile_race_visibility.sql
  - supabase/migrations/20261125090000_fix_accent_stripped_race_slugs.sql
  - supabase/migrations/20261215130000_readable_organizer_import_race_slugs.sql
  - supabase/tests/race_slug_redirects_checks.sql
  - apps/web/lib/public-races.ts
  - apps/web/lib/public-races.test.ts
  - apps/web/app/courses/[slug]/page.tsx
  - apps/web/app/courses/[slug]/page.test.ts
  - apps/web/app/courses/[slug]/race-metadata.ts
  - scripts/audit-public-race-slugs.mjs
  - scripts/audit-public-race-slugs.test.mjs
related_tables:
  - race_slug_redirects
  - races
  - race_events
---

# `race_slug_redirects`

The public course page may add a summary-only ravito timeline, an app bridge, and (since 2026-12-15) an answer summary with a FAQ block and its FAQPage JSON-LD after canonical slug resolution. None of these surfaces changes the redirect lookup, reserved-slug invariant, or current-race visibility recheck.

Public course details can now show additive third-party bib-pickup conditions. Canonical slug resolution, former-slug redirects, visibility checks, and redirect integrity are unchanged.

Catalogue data quality (2026-11-22): after canonical resolution the page marks the Trail TST demo `noindex,follow` (metadata `robots`) without official links or `SportsEvent`, drops `eventStatus`/`Offer` for finished formats, hides placeholder D− values and writes description distances with a French decimal comma. A former slug of a demo format still redirects the same way; slug identity, reservations and visibility rechecks are unchanged.

Readable import slugs (2026-12-15): `confirm_organizer_import_formats` still inserts `organizer-import-<uuid>` placeholders, but the BEFORE INSERT trigger `assign_readable_import_race_slug` replaces them with `public.build_readable_race_slug(event, format, date)` (event and format names through `build_race_event_slug`, the event part dropped when the format name already contains it, then `-YYYY`), made unique by `public.next_free_race_slug` (`-2`, `-3`… skipping current slugs and reserved former slugs). The migration renamed the existing placeholder slugs in creation order; `record_race_slug_redirect` stored each old slug, so former URLs answer 308.

Event hubs (2026-11-22): `lib/public-races.ts` adds the parent event's hub slug (`eventSlug`, separate `race_events?select=id,slug` read) and the derived `regionSlug` to the catalog DTO; the course breadcrumb links the hub. Format slug resolution, former-slug redirects and visibility rechecks are unchanged.

## Purpose

`race_slug_redirects` preserves every former public course slug so indexed URLs and inbound links can permanently redirect to the current `races.slug`.

This table is format-scoped. Event-edition URLs use the separate service-only `race_event_edition_slug_redirects` table and never resolve through a format redirect.

## Key Concepts

- Former slug: a previously canonical course slug stored once in `old_slug`.
- Stable target: `race_id` points to the race row, not another redirect, so repeated renames do not create redirect chains.
- Reserved slug: a former slug cannot later be assigned to any race.
- Public resolution: direct clients keep the historical live/public parent gate. The server-rendered web route uses its service-only explicit-column lookup and separately revalidates `web_catalog_is_live`, `is_public`, and optional parent-event liveness, so mobile hiding does not remove an indexed redirect.

## Columns

| Column | Type | Purpose |
| --- | --- | --- |
| `old_slug` | `text` primary key | Former lowercase slug, limited to 160 characters and hyphen-separated ASCII letters/digits. |
| `race_id` | `uuid` not null | Stable target race. |
| `created_at` | `timestamptz` not null | UTC creation time of the redirect. |

## Foreign Keys

- `race_id -> races(id) on delete cascade`

Deleting the target race removes mappings that can no longer resolve. Renaming the race retains all prior mappings because each row targets the stable race id.

## Indexes

- Primary key on `old_slug` supports direct legacy URL lookup.
- `race_slug_redirects_race_id_idx` supports resolving and auditing every prior slug for one race.

## RLS Policies

RLS is enabled. `anon` and `authenticated` retain `SELECT` only under the historical `races.is_live = true`, `races.is_public = true`, and live optional parent-event gate. The web route resolves web-only redirects server-side with service role and repeats its stricter current-target checks. `service_role` alone receives mutation privileges and can execute `rename_race_slug(uuid, text)`.

Both mutation functions are `SECURITY INVOKER`, use an empty `search_path`, and revoke execution from `PUBLIC`, `anon`, and `authenticated`.

## Business Invariants

- Updating `races.slug` records the prior slug in the same transaction.
- Inserts and updates reject a slug already reserved in this table.
- Transaction advisory locks serialize reservations for the old and new names; the existing unique race-slug constraint remains the canonical-name collision guard.
- `rename_race_slug` normalizes trim/case, validates the allowed slug format, locks the race row, updates it, and lets the trigger record the redirect atomically.
- The public web route returns a permanent redirect only after reloading the target through the current public visibility gates, and it redirects before loading the richer organizer/GPX detail contract. Metadata for an old slug is already canonicalized to the current page and uses the same bounded helper, whose distance/year suffix and word-boundary shortening (format name kept, no head…tail cut) retain the distinguishing part of long format names. Since 2026-11-16 metadata also reads the cached public detail of the resolved target to add reference finishing times to the description; this happens after resolution and never affects redirect lookup.
- No slug is pre-rendered during deployment. Current and former slugs resolve on first request through dynamic ISR, so preserving redirect checks does not require rebuilding every public detail page.
- Canonical and redirected web reads share the same service-only durable web flag and explicit parent-event projection. Adding searchable city, department, region, and country labels does not change direct-client RLS or expose organizer JSON, codes, or coordinates.
- The parent-event projection now also allowlists `website_url` for the registration CTA after canonical resolution. It remains presentation metadata and does not participate in redirect visibility or slug identity.
- Canonical and former-slug reads carry the shared public catalog cache tag. Successful public-facing writes that change what the public lists show (slug included) invalidate that tag after persistence, while redirect identity and visibility rechecks remain unchanged.

## Common Queries

Resolve a visible former slug through the anon Data API:

```sql
select race_id
from public.race_slug_redirects
where old_slug = :old_slug;
```

Rename a race from trusted service code after reviewing the dry-run report:

```sql
select *
from public.rename_race_slug(:race_id, :new_slug);
```

## Gotchas

- `PublicRace` gained `hasAidStations` and `hasRoute` (2026-12-04) for the thin-format noindex rule. Slug resolution and redirects are unchanged: a redirect target that is thin still resolves, then serves a `noindex,follow` page.

- Do not update `races.slug` in bulk from the browser. Review `scripts/audit-public-race-slugs.mjs` output, then invoke the service-only RPC for approved rows.
- Do not return a server-resolved web redirect after `is_public`, `web_catalog_is_live`, or the parent-event gate is cleared. Mobile/private or edition-hidden states alone deliberately keep the indexed web redirect resolvable.
- Do not point one redirect at another slug. Always resolve through `race_id` to the current canonical slug.
- The migration is versioned locally but has not been applied to a remote database by this change.

## Related Docs

- [races](races.md)
- [race_events](race-events.md)
- [Public Race Discovery](../../03-business-rules/public-race-discovery.md)
- [RLS Policies](../rls-policies.md)
- [Migrations](../migrations.md)

The canonical page reached after a slug redirect keeps the same metadata rules; course titles now prefix generic format names with their event name (`Event — Format`). Redirect resolution is unchanged.

Accent-stripped slugs (2026-11-25): migration `20261125090000_fix_accent_stripped_race_slugs.sql` renamed three public races whose slug had lost accented letters: `ultra-trail-des-pa-ens-glf4` to `ultra-trail-des-paiens-glf4`, `ultra-trail-m-tropole-nice-c-te-d-azur-100m-a788` to `ultra-trail-metropole-nice-cote-d-azur-100m-a788`, `m-tis-trail-reunion-pubt` to `metis-trail-reunion-pubt`. A plain `update races set slug` fires the existing trigger, which stores each old slug here, so the old URLs 301 to the new ones. Data only, no schema change; each update is guarded on the old slug, so a re-run is a no-op.

Format pages (2026-11-23) gained a related-guides block; slug resolution and redirects are unchanged.

## Course weather touch (2026-11-23)

The public race page mounts `CourseRaceDayWeather` (client component, fetched from `GET /api/race-weather`, so the ISR page output is unchanged) before « Informations pratiques ». It shows nothing for past races, more than 14 days before the race (since 2026-12-27), or when the forecast is unavailable. No data model change. See [Design Components](../../07-design-system/components.md) "Course weather".

No schema change from the course terrain web display (2026-11-26): the planner and public race page only read `races` through `/api/race-terrain`; on the public page the band sits inside the elevation profile card, slugs and redirects are untouched.

Web Livret coureur (2026-12-02): after canonical resolution, a format with a current public publication renders the app's five Livret tabs (Matériel, Dossard, Course, Accès, Services) from that publication instead of the route, ravito and practical sections; the forecast then sits inside each row of Course › Ravitos. The publication read is cached and tagged like the other public reads. Slug resolution, former-slug redirects, reservations and visibility rechecks are unchanged.

GPX download (2026-12-21): `races.organizer_details.gpxDisplay.allowDownload` (default `false`, organizer switch beside the route/profile switches) only adds or removes the public GPX download icon of `/courses/[slug]` and the web Livret (`PublicRaceDetail.gpxDownloadUrl`, `GET /api/race-catalog/[id]/gpx/download`, 404 when not allowed). No schema, RLS, visibility or publication change for this table or flow.

Public tools race search (2026-12-27): `GET /api/race-estimate/races` returns the formats of the web catalogue that have a distance and a D+. `PublicRace` carries no stored-GPX flag: the planner opens a race without a GPX from these two values. No schema, RLS, visibility or slug change. See [Public Race Discovery](../../03-business-rules/public-race-discovery.md#race-search-of-the-public-tools-2026-12-27).

Course page figures by UTMB Index (2026-12-27): `/courses/[slug]` computes the km-effort and times per UTMB Index from the distance and D+ already read, and the home page and blog articles link every indexable region. No schema, RLS, visibility or slug change. See [Public Race Discovery](../../03-business-rules/public-race-discovery.md#course-page-figures-by-utmb-index-2026-12-27).

Cutoff calculator link (2026-12-27): `/courses/[slug]` links to `/calculateur-barrieres-horaires`, which reads the start and cutoffs the page already publishes through `GET /api/race-estimate/cutoffs`. No schema, RLS, visibility or slug change. See [Public Race Discovery](../../03-business-rules/public-race-discovery.md#published-cutoffs-in-the-cutoff-calculator-2026-12-27).

## One GPX source per race (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

The code reads and writes only `gpx_storage_path` / `gpx_sha256` for the GPX and displays `location_text` for the place. The database keeps `gpx_path` / `gpx_hash` in step. See [Races: one source for the GPX and the place](races.md#one-source-for-the-gpx-and-the-place-2026-12-29). Nothing changes in this table.
