---
# Courses date scrubber (2026-12-29): the mobile catalog list gains a date handle on its right edge (`CatalogDateScrubber`) and computed row heights; unread badges and read receipts unchanged.
title: race_event_update_reads Table
# RaceBook request (2026-12-28): the mobile catalog event sheet gains a prefilled mail to the organizer; update receipts are unchanged.
scope: database
last_verified: 2026-12-08
# Favorite analytics (2026-12-17): mobile `race favorite updated` now also sends the catalog `event_name`; no read, schema or RLS change.
# Supporter onboarding (2026-11-18): the mobile guided catalog gains a `supporter` mode over the same public event list; no read, table or RLS change here (the only schema change is `user_profiles.supporter_onboarding_status`).
# Livret supporter private preview (2026-11-18): the catalog Livret supporter entry admits active organizers of a private event (preview only); runner badge, data and contracts unchanged.
ai_priority: high
related_files:
  - supabase/migrations/20260820130930_add_format_targeted_race_updates.sql
  - supabase/tests/organizer_rls_checks.sql
  - apps/mobile/app/(app)/catalog.tsx
related_tables:
  - race_event_update_reads
  - race_event_updates
  - race_events
  - user_profiles
---

# `race_event_update_reads`

<!-- NEEDS REVIEW: 2026-11-30 — listed here through related_files for presentation-only mobile fixes (PR #952: catalogue cards, RaceBook map preview, loader, plan lookup order); this doc was not re-verified -->

Catalog query fix (2026-11-15): the mobile `EVENT_CATALOG_SELECT` requests `slug` on the embedded `races` rows (used to open `/courses/<slug>` deep links), not on `race_event_updates`, which has no such column. The misplaced column made PostgREST reject the whole catalog request (42703), so the development build showed no races.

The catalog event sheet opens the Livret supporter from an interactive `TopoCard` placed before the distance list, and the guide's back action reopens that sheet through the existing `eventId` parameter plus a `sheet` nonce. Update-read rows are unchanged.

The catalog Supporter Guide entry is independent from event-update read tracking and does not mark announcements read.

## Purpose

`race_event_update_reads` records when an identified runner has seen an organizer announcement in the mobile app. The Courses tab uses it to keep a `NEW` badge on an event and its unread messages until the event sheet displays them.

## Columns

| Column | Type | Constraints/default | Purpose |
| --- | --- | --- | --- |
| `update_id` | `uuid` | primary-key part, references `race_event_updates(id)` on delete cascade | Announcement that was read. |
| `user_id` | `uuid` | primary-key part, references `user_profiles(user_id)` on delete cascade | Runner who read it. |
| `read_at` | `timestamptz` | not null, UTC `now()` | First recorded read time. |

## RLS Policies

- Authenticated users can select only their own receipts.
- Authenticated users can insert only their own receipts, and only for an announcement whose parent event is live.
- Receipts are append-only. The composite primary key makes repeated marking idempotent.

## Business Invariants

- Read state is per user and synchronized across devices; it is not derived from push-delivery logs.
- Opening an event sheet marks only the announcement displayed in its collapsed post-format panel as read. Expanding the panel marks the newly displayed history as read; a push deep link includes the update id so the targeted message is loaded and placed first before its receipt is persisted.
- Anonymous sessions do not write read receipts.

## Gotchas

- The Courses quick-return header (`apps/mobile/hooks/useQuickReturnHeader.ts`) is presentation-only: it hides and reveals the header and sticky search card on scroll and does not change the catalog reads, favorites, unread updates or analytics described here.
- Making the Courses sticky search surface opaque and aligning it to the shared gutter does not display an organizer message and must not create a read receipt.

- Keeping Courses search and filters visible below the compact header, including native date filters, does not display an announcement or create a read receipt.
- The catalog's plan create/refine CTA and the RaceBook workspace switch do not create a read receipt. A receipt remains tied only to an identified runner actually displaying the applicable organizer update.

- Retrying or refreshing the Courses root reloads receipt state but does not mark an announcement read. Receipt insertion remains tied to displaying the relevant event-sheet update.

- Moving the Courses race-request action into the persistent collapsible header does not display an organizer announcement or create a read receipt; scrolling that header compact also leaves receipt behavior unchanged.
- Removing the personal-race section from Courses does not change announcement display or read-receipt persistence for catalog events.
- Clicking `Créer un plan` emits product analytics only; it does not mark organizer announcements read or create a receipt.

- The 2026-09-14 iOS accessibility pass changes only mobile input, gesture, and motion presentation; it does not create, remove, or broaden announcement read receipts.
- Preview-selected private formats may keep their visible parent event in Courses for every runner, while masked formats are removed; read receipts remain event/update-owned and owner-scoped, so this format visibility must not clear or broaden them.
- Guided catalog use does not mark announcements read differently and does not change the owner-scoped receipt contract.
- Requiring a search before guided RaceBook results appear does not create receipts; the existing event-sheet display remains the only read trigger.

- Pro controls organizer history management and sends, not runner ownership of existing read receipts.

- `push_notification_events` proves delivery attempts, not whether a runner saw the message; do not use it as read state.
- Likewise, the PostHog `push notification opened` event measures an app-open interaction and does not create or replace this durable receipt.
- Deleting an announcement through the membership-checked organizer route cascades its receipts; no orphan read state should remain.
- The mobile catalog keeps message bodies to a short preview but may fetch lightweight update id/event references so an older unread message still keeps the event-level badge visible.
- Keeping a favorited event in Courses for fourteen calendar days after its date changes only whether its existing announcement preview can still be reached; it does not create, clear, or broaden read receipts.
- Retiring an older edition's formats from Courses on day 15 after its latest visible format date likewise leaves every event/update-owned receipt unchanged; the newer edition reuses the stable parent event read state.
- Edition visibility filters catalog formats, not read receipts. A receipt remains event/update-owned even when its former target format is hidden or deleted.
- The heart animation and stable list position during a favorite mutation are independent of announcement visibility and must not create read receipts.
- The guest account prompt opened from a heart is also independent of announcement visibility and must not create a read receipt.
- Racebook visibility has no effect on read receipts: announcements remain event-scoped and use parent event liveness, even when a particular format's Racebook is hidden.
- Showing an unpublished Racebook CTA to its active organizer must not create or alter announcement read receipts.
- Compacting the Courses event card by hiding its repeated multi-format helper sentence must not alter `NEW` badge or receipt behavior.
- Starting sponsor prefetch from a RaceBook action is independent from announcement rendering and must not create or mark a read receipt.

Catalog search clearing, compact no-image cards, past-race plan warnings, and opening an existing plan are presentation/navigation actions. They do not mark an organizer update as read and must not write this table.

## Mobile catalog presentation

Lot 8 changes only format-sheet presentation and favorite feedback. Opening a sheet still marks the same visible organizer updates through the existing owner-scoped read rows.

Trail signature iteration (2026-11-11): runner presentation only. In-page RaceBook Course, Profile and plan view selectors become trail tabs, map/transport links and the catalog format RaceBook action become signpost buttons, catalog format distance/D+ read as cotes, tab-bar blazes move to the left of the selected icon, the hero contours are lightened and the elevation profile gains a decorative summit flag and iso-line echo. No query, row, payload, navigation target or analytics event changes.


## Mobile presentation

The mobile catalog (`apps/mobile/app/(app)/catalog.tsx`) now shows its quick filters as kilometre-milestone `ChoiceChip`s behind a compass filter button (Favoris first, heart variant) and the race sheet favourite as a forest `HeartMark`; this is presentation only — queries, favourite writes and analytics events are unchanged. Since 2026-12-31 its search is the shared `SearchField` (magnifier, clear button); behavior is unchanged.

The catalog search is the shared `SearchField` and the race sheet header actions are watch `IconAction`s; update reads are unchanged.

The unread organizer-update marker (« NEW ») is a brand `StatusPill` wristband on event cards and in the update list; reads and writes are unchanged.

Sheets and modals use the shared `SheetHeader` (dotted trail handle, slender blaze, title, watch close button) and collapsible groups use `AccordionSection` (km borne with a count or icon, forest trail along the open content); UI only, data and queries unchanged.

Catalog race cards no longer draw or fetch format elevation profiles; update reads are unchanged.

Guided screens never auto-open the keyboard; a guide card's acknowledgement is a secondary ticket when a ground-arrow skip sits beside it, and onboarding copy must match the real layout (RaceBook tabs are at the bottom).

## Related Docs

Private-demo format selection does not create or clear announcement read receipts.

- [race_event_updates](race-event-updates.md)
- [RLS Policies](../rls-policies.md)
- [Mobile App](../../01-architecture/mobile-app.md)

Collapsing a failed catalog image rail or changing sticky search presentation does not mark an update as read and does not create a receipt.

Livret-first navigation (2026-11-09): the catalog ordering (upcoming before past, favorites pinned inside each group), the `Livret disponible` card badge and the RaceBook-first event-sheet actions are mobile presentation only. They read no new field and add no table, column, RLS policy or write path; organizer-update previews, deep links and read receipts are unchanged.

Catalog scroll performance (2026-11-09): the Courses list renders memoized `CatalogEventRow` rows (stable callbacks through a handler ref) over a memoized `RaceEventSummaryCard`, tunes FlatList virtualization (`initialNumToRender` 6, `maxToRenderPerBatch` 4, `windowSize` 9, `removeClippedSubviews` on Android), downsamples rail images (`resizeMethod="resize"`) and reads reduce-motion on favorite press instead of subscribing one accessibility listener per card. Presentation only: no query, payload, analytics event or favorite/update-read behavior changes.

Catalog end date (2026-11-14): `catalog.tsx` now hides/sorts events by their last format day (`getCatalogEventEndDate`) instead of `race_events.race_date`; read tracking is unchanged.

Catalog list grouping (2026-11-29, app UX audit lot C): the Courses list regrouping (month headers, past events moved to « Mes courses », guest favorites kept on the device) keeps read tracking as is: receipts are still read and upserted only for an identified session.

The catalog's synthetic « Autres courses » group (`__orphans__`) is not a `race_events` row: it shows no favorite heart, so it can never be followed and has no update targets or read receipts.

Catalog banner and plan wall return (2026-11-29): the upcoming-race banner of `catalog.tsx` is built from favorite events only, and the guest plan wall opened from an event sheet returns to the catalog with that sheet reopened (`eventId` and `sheet` route params); no query, table or write changes.

## Catalog change without effect here (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

`catalog.tsx` opens « Quelle distance ? » after a favorite. The organizer updates, their reads and their display are unchanged.

## Mobile Courses around a town and map (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

Display only for this domain. The mobile catalogue also reads `race_events.location_city`, `location_latitude` and `location_longitude` to search around a town and draw a map. No schema, RLS, visibility or write change. See [Mobile App](../../01-architecture/mobile-app.md#courses-around-a-town-and-on-a-map-2026-12-29).
