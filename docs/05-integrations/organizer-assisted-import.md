---
title: Organizer Assisted Import
scope: integration
last_verified: 2026-12-17
# Organizer field search (2026-12-17): the organizer dashboard gains « Rechercher un paramètre » (button atop the section navigation, Ctrl+K / ⌘K, the shared CommandPalette) that opens the right tab and module after the usual background save, then scrolls to, focuses and highlights the field; editor field wrappers carry `data-organizer-field` anchors (dashboard/field-anchor.ts, field-search-index.ts, field-search-reveal.ts); no data, table, RLS or contract change.
ai_priority: high
related_files:
  - apps/web/app/api/organizer/events/[id]/website-import/route.ts
  - apps/web/lib/organizer-import-extraction.ts
  - apps/web/lib/organizer-import-extraction.test.ts
  - apps/web/lib/organizer-import-blocks.ts
  - apps/web/lib/organizer-import-workflow.ts
  - apps/web/lib/organizer-import-workflow.test.ts
  - apps/web/lib/organizer-import-engine.ts
  - apps/web/lib/organizer-import-engine.test.ts
  - apps/web/lib/organizer-import-quota.ts
  - apps/web/lib/organizer-import-sessions.ts
  - apps/web/lib/organizer-document-import.ts
  - apps/web/lib/organizer-website-import.ts
  - apps/web/lib/safe-fetch.ts
  - apps/web/lib/safe-fetch.test.ts
  - apps/web/lib/organizer-legacy-conversion.ts
  - apps/web/lib/organizer-legacy-conversion.test.ts
  - apps/web/app/api/cron/organizer-import-cleanup/route.ts
  - supabase/migrations/20261202170000_open_organizer_import_with_daily_quota.sql
  - apps/web/app/organizer/_components/dashboard/legacy-conversion-panel.tsx
  - apps/web/app/organizer/_components/OrganizerDashboard.tsx
  - apps/web/app/organizer/_components/dashboard/website-import-dialog.tsx
  - apps/web/app/organizer/_components/dashboard/organizer-import-documents.ts
  - apps/web/app/organizer/_components/dashboard/organizer-import-documents.test.ts
  - apps/web/app/organizer/_components/dashboard/types.ts
  - apps/web/app/organizer/_components/dashboard/website-import-review-details.tsx
  - apps/web/app/organizer/_components/dashboard/website-import-review-details.test.ts
  - apps/web/app/organizer/_components/dashboard/website-import-status.ts
  - apps/web/app/organizer/_components/dashboard/website-import-analytics.ts
related_tables:
  - organizer_import_sessions
  - organizer_import_usage
  - race_events
  - races
---

# Organizer Assisted Import

## Purpose

The organizer dashboard action `Importer les informations` reads an event's official website and uploaded PDFs/images, proposes the formats it finds and the field values of the event and of each format, and lets the organizer review and apply them. It never publishes anything: it only fills organizer drafts.

It is open to every organizer of the event (admins pass too) since 2026-12-02, limited to 3 analyses per account per rolling 24 hours. Decision: [DECISIONS](../context/DECISIONS.md) (2026-12-02).

## Key Concepts

- Access: every action of `POST /api/organizer/events/[id]/website-import` needs `requireOrganizerAuth` then `requireEventOrganizer` (organizers of the event; admins pass). `capability.assisted_import` / `assisted_import.request` is no longer checked anywhere; the catalog row stays in the database and in `lib/organizer-features.ts` but gates nothing. The legacy text conversion (`convert-legacy-block`) is open to any organizer of the event too.
- Reading: one model call per analysis over all sources (pages, text PDFs, scans, images). Model `claude-opus-5-5` through `@anthropic-ai/sdk`, effort `low` (`organizer-import-extraction.ts`). The answer is JSON validated piece by piece, because the schema is too large for constrained decoding. `organizer-legacy-conversion.ts` uses the same model and SDK.
- Grounding: every value carries a source and a verbatim quote. `groundExtraction` drops a value whose quote is not found in the source text (insensitive to accents, apostrophes and spacing) and a figure not readable in its quote. A value read from a scan or an image cannot be searched: it is kept as unverified (source kind `ocr`, confidence low, never preselected) and shown « À vérifier ».
- Allowance: table [organizer_import_usage](../02-database/tables/organizer-import-usage.md), taken atomically by `claim_organizer_import_usage` (`organizer-import-quota.ts`). Only an analysis that ended `completed` (the model read the sources) counts; `unassisted` (formats from the site alone) and `failed` do not. A `started` row stops counting after 6 minutes. Admins are recorded with `is_exempt = true` and never counted. The same table is the usage journal (tokens, model, formats detected, `applied_at`).
- Fields: scalars (name, location, official site, Instagram, Facebook, start/finish address, date, distance, D+, D−, start time, finish cutoff, GPX) and structured blocks (`organizer-import-blocks.ts`): emergencyContact, mandatoryEquipment (required/recommended, cold/heat), bibPickup (locations, slots, documents, third party), parkings, shuttleLines, programme, runnerInfo, and aid stations with details (type, cutoff and day offset, drop bag, amenities, supporters access). A block or the aid-station list is reviewed as a whole and never arbitrated by the model. `organizer-import-workflow.ts` (`applyEventSelections`, `applyRaceSelections`) maps selections into `organizer_details`; a format-level equipment or bib block sets `overrideEnabled`.
- Conflicts: `recommendConflictResolutions` may recommend an existing claim id, for scalar conflicts only. It never produces a value, and the recommendation is never preselected when claims conflict.

## Flow

Route actions (`maxDuration = 300`; 6 requests per minute per user and event, `quota` excepted):

1. `quota`: returns the allowance (free, read when the dialog opens).
2. `discover-formats`: claims the allowance, fetches the pages, reads the documents, reads everything once and stores the result in a signed discovery snapshot v3 in the session.
3. `confirm-formats`: binds formats to existing ones or creates incomplete drafts (RPC `confirm_organizer_import_formats`).
4. `analyze-fields`: no second fetch and no second reading; fields the sources merely confirm come back as `unchanged`, not as resolutions.
5. `apply-fields`: values are read back from the signed field snapshot, never from the client; the GPX is fetched again only when a GPX is applied. Marks `applied_at` on the usage row.
6. `cancel`: ends the session.

If the reading fails or is unavailable, the analysis falls back to the site-only heuristics (`unassisted`, not counted) and the review says that only data read directly on the site is proposed.

Documents (`organizer-document-import.ts`) are only read: a PDF with a text layer gives text per page; a scan or an image is sent to the model as the raw file. Limits in `ORGANIZER_IMPORT_EXTRACTION_LIMITS`: 24 sources, 40 scanned PDF pages and 18 MB of raw files per analysis, 5 MB per image, 30 formats. Uploads still go from the browser to the private `organizer-imports` bucket (resumable TUS, 25 MB per file, eight documents).

Website scraper (`organizer-website-import.ts`): every download goes through `safe-fetch.ts` (public http(s) only; private, loopback, link-local and metadata addresses refused; each redirect hop re-checked; bodies capped; known limit: DNS is not re-resolved between the check and the connection). Named HTML entities are decoded and notable links (social, PDF, règlement…) are appended to the page text. Its heading/prose format heuristics only run when the model reading is unavailable; with a reading, only formats proven by GPX, structured data or provider pages are kept, merged by name, never by distance alone.

Sessions (`organizer-import-sessions.ts`): `source_manifest.usageId` links the usage row. Cancelling or expiry deletes the draft formats the session created, by id and only while they are still the untouched placeholder (`deleteUntouchedImportDrafts`); storage "not found" is tolerated. The hourly job `organizer-import-cleanup-hourly` removes expired sessions and their documents.

Application: a draft completed by an import keeps `is_live = false` (RPC `apply_organizer_import_field_patches`). Accepting the aid-station list replaces the whole current list and its attached products. Applying writes the organizer's working data (event, formats, aid stations) and never creates or restores a RaceBook publication; publication stays the organizer's explicit action. Every dated format resolves to a canonical `race_event_editions` row through the database trigger.

Client: the dialog shows the analyses left (or, when none is left, the local time of the next free slot from `resetsAt`; exempt admins see no limit), takes the allowance from `discover-formats` and from a `429` carrying `quota` (a `429` without it is the per-minute limit), and reads it again after a failed analysis. A `?importUrl=` deep link only prefills the URL. Cancelling a discovery aborts the browser request; the route passes `request.signal` to the model call and, when the platform propagates the abort, stops the reading and keeps nothing. Either way the analysis counts once the sources have been sent to the model (the dialog says so): a reading has a cost, and closing the dialog must not be a way to read sources for free. A reading that completes but finds nothing usable counts too; a failure of the reading itself does not.

## Environment Variables

- `ANTHROPIC_API_KEY`: server-only, the only credential used. Without it the import falls back to site-only proposals and the legacy conversion answers that it is unavailable. OpenAI is no longer used by the web app (`OPENAI_API_KEY` and `OPENAI_ORGANIZER_IMPORT_MODEL` are gone).

## Gotchas

- Never let the model create, publish or patch event/format rows, edition visibility or branding; it only proposes values that the organizer applies.
- Never apply raw client values: verify the event/edition/session-bound signed snapshot, expiry, field scope, target format and selected claim ids first.
- Do not merge or bind formats on distance alone.
- Keep the quote check: a value whose quote is not in the source text must be dropped, and scan values must stay unverified and unselected.
- Only `completed` counts against the allowance; every exit path must close the usage row (`finishOrganizerImportUsage`) so a failed analysis gives its slot back.
- Do not put a `capability.assisted_import` check back without a decision. The public page `/organisateurs` still lists the import under Signature and is to be corrected separately.
- Manual organizer edits (format overrides, GPX replacement, branding, visibility, section chooser, dashboard guide) use ordinary routes and never create or select import claims.
- Keep resumable uploads on the direct Supabase Storage origin and delete uploaded objects on cancellation or failure; routing 25 MB files through the Next.js route reintroduces platform payload limits.
- Measured cost on real sites: about 0.10 to 0.25 EUR and 12 to 52 s per analysis.

## Related Docs

- [organizer_import_usage](../02-database/tables/organizer-import-usage.md)
- [organizer_import_sessions](../02-database/tables/organizer-import-sessions.md)
- [Organizer Race Management](../03-business-rules/organizer-race-management.md)
- [Web App](../01-architecture/web-app.md)
- [RLS Checklist](../04-auth-and-security/rls-checklist.md)
- Audit: the route's write handler goes through `withAdminAudit` (`catalog.event-import`, `apply-fields` only), see [admin_audit_log](../02-database/tables/admin-audit-log.md).

## Programme editor touch (2026-12-17)

`OrganizerDashboard.tsx` mounts the new `ProgrammeEditor` at the top of the event Services module and adds `programme` to the event change list. No change to this document's subject.

## Programme types in the supporter timeline (2026-12-17)

Event `organizer_details.programme[].type` gains `podium` (animation/concert/kids_race/briefing/village/podium/other), accepted by the organizer schema, the programme editor (« Podium »), the assisted import and the supporter-guide payload (`animationType`). In the Livret supporter timeline (web `SupporterGuideView.tsx`, mobile `courses/supporter-guide/[raceId].tsx`), a programme entry is labelled by its own type (Concert, Course enfants, Briefing, Village, Podium, « Programme » for other) instead of a generic « Animation », reminders reuse that label, concerts use a mic icon, and `podium` items use the trophy and sit under the Podiums filter (`guideTimelineKindOf` in `apps/mobile/lib/supporterGuide.ts`). Unknown types fall back to a generic icon and label for older clients. No migration: the type lives in JSON.

GPX download (2026-12-21): `races.organizer_details.gpxDisplay.allowDownload` (default `false`, organizer switch beside the route/profile switches) only adds or removes the public GPX download icon of `/courses/[slug]` and the web Livret (`PublicRaceDetail.gpxDownloadUrl`, `GET /api/race-catalog/[id]/gpx/download`, 404 when not allowed). No schema, RLS, visibility or publication change for this table or flow.

## Import dialog module (2026-12-24)

<!-- NEEDS REVIEW: 2026-12-24 — this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

The dialog, its quota reading, its two passes and its analytics live in `dashboard/website-import-dialog.tsx`, loaded and mounted only while open: closing it aborts the reading in progress and drops the draft. The dashboard passes the prefilled URL (`?importUrl=` or the event website), saves pending edits before an import is applied, and reloads the event afterwards. Requests and server rules are unchanged.

## Organizer accessibility fixes (2026-12-26)

<!-- NEEDS REVIEW: 2026-12-26 — this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

Presentation only (loading and error states, field labels, contrast), see [Organizer Race Management](../03-business-rules/organizer-race-management.md#loading-states-and-field-labels-2026-12-26). No change to this document's subject.

## Organizer mobile header and touch targets (2026-12-26)

<!-- NEEDS REVIEW: 2026-12-26 — this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

Presentation only (text sizes, touch targets, mobile header), see [Organizer Race Management](../03-business-rules/organizer-race-management.md#organizer-mobile-header-and-touch-targets-2026-12-26). No change to this document's subject.

## One GPX source per race (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

The code reads and writes only `gpx_storage_path` / `gpx_sha256` for the GPX and displays `location_text` for the place. The database keeps `gpx_path` / `gpx_hash` in step. See [Races: one source for the GPX and the place](../02-database/tables/races.md#one-source-for-the-gpx-and-the-place-2026-12-29). The website import sends `gpxStoragePath` / `gpxSha256` only; the RPC still accepts the old keys.

## Event cover image formats and layout (2026-12-31)

<!-- NEEDS REVIEW: 2026-12-31 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

The organizer event cover accepts PNG, JPEG, WebP and AVIF and its preview is stacked in the side rail, see [Organizer Race Management](../03-business-rules/organizer-race-management.md). No change to this document's subject.
