---
# Courses date scrubber (2026-12-29): the mobile catalog list gains a date handle on its right edge (`CatalogDateScrubber`) and computed row heights; update previews and queries unchanged.
title: race_event_updates Table
# RaceBook request (2026-12-28): the mobile catalog event sheet gains a prefilled mail to the organizer; organizer updates are unchanged.
scope: database
last_verified: 2026-12-08
# Favorite analytics (2026-12-17): mobile `race favorite updated` now also sends the catalog `event_name`; no read, schema or RLS change.
# Supporter onboarding (2026-11-18): the mobile guided catalog gains a `supporter` mode over the same public event list; no read, table or RLS change here (the only schema change is `user_profiles.supporter_onboarding_status`).
# Inbox push badge (2026-11-18): apps/web/lib/push.ts adds an iOS badge only to admin inbox pushes (unread user_notifications count); race event update pushes, schema and RLS are unchanged.
# Livret supporter private preview (2026-11-18): the catalog Livret supporter entry admits active organizers of a private event (preview only); runner badge, data and contracts unchanged.
ai_priority: high
related_files:
  - supabase/migrations/20260629123858_add_race_event_favorites_and_updates.sql
  - supabase/migrations/20260820130930_add_format_targeted_race_updates.sql
  - apps/web/app/api/organizer/events/[id]/updates/route.ts
  - apps/web/app/api/organizer/events/[id]/updates/route.test.ts
  - apps/web/app/api/race-events/[id]/updates/route.ts
  - apps/web/app/api/race-events/[id]/updates/route.test.ts
  - apps/web/lib/push.ts
  - apps/mobile/app/(app)/catalog.tsx
related_tables:
  - race_event_updates
  - race_events
  - race_event_organizers
  - push_notification_events
  - race_event_update_reads
  - user_notifications
  - races
---

# `race_event_updates`

<!-- NEEDS REVIEW: 2026-11-30 — listed here through related_files for presentation-only mobile fixes (PR #952: catalogue cards, RaceBook map preview, loader, plan lookup order); this doc was not re-verified -->

Catalog query fix (2026-11-15): the mobile `EVENT_CATALOG_SELECT` requests `slug` on the embedded `races` rows (used to open `/courses/<slug>` deep links), not on `race_event_updates`, which has no such column. The misplaced column made PostgREST reject the whole catalog request (42703), so the development build showed no races.

The catalog event sheet opens the Livret supporter from an interactive `TopoCard` placed before the distance list, and the guide's back action reopens that sheet through the existing `eventId` parameter plus a `sheet` nonce. Update rows and their sheet rendering are unchanged.

The catalog Supporter Guide entry does not load, create or send event updates. Manual organizer notifications remain a separate flow.

## Purpose

`race_event_updates` stores manual organizer announcements for one event. Each row is runner-facing history and can also trigger a push notification to users who follow that event.

## Key Concepts

- Manual announcement: organizer chooses when to publish an update.
- Event history: runners can read the latest published updates from the event sheet.
- Push source: one update can fan out one push send using a dedupe key derived from the update id.
- Live visibility: public read access is limited to updates whose parent event is live.
- Direct admin messages are a separate flow: their runner-visible source is `user_notifications`, not `race_event_updates`.

## Columns

| Column | Type | Constraints/default | Purpose |
| --- | --- | --- | --- |
| `id` | `uuid` | primary key, default `gen_random_uuid()` | Update id. |
| `created_at` | `timestamptz` | not null, default UTC `now()` | Publish time. |
| `event_id` | `uuid` | not null, references `race_events(id)` on delete cascade | Event receiving the update. |
| `created_by` | `uuid` | nullable, references `auth.users(id)` on delete set null | Organizer/admin author. |
| `race_id` | `uuid` | nullable, references `races(id)` on delete set null | Optional format concerned by the announcement. |
| `message` | `text` | not null, trimmed length `1..280` | Runner-facing update message. |

## Foreign Keys

- `event_id -> public.race_events(id) on delete cascade`
- `created_by -> auth.users(id) on delete set null`
- `race_id -> public.races(id) on delete set null`

## Indexes

- `race_event_updates_event_created_idx` on `(event_id, created_at desc)`
- partial `race_event_updates_race_created_idx` on `(race_id, created_at desc)` when `race_id` is not null

## RLS Policies

See [../rls-policies.md](../rls-policies.md).

Summary:

- `anon` and `authenticated` can select rows only when the parent `race_events.is_live = true`.
- Direct authenticated inserts/deletes are not allowed. Creation, history reads, and confirmed deletion go through the membership-checked service route and require Pro for the selected edition.

## Business Invariants

- Updates are event-scoped and intentionally manual; normal organizer saves or publish toggles must not auto-create rows here.
- `race_id = null` means the update concerns the whole event. A non-null format must be live and belong to the same event; the route and insert RLS policy both enforce this.
- Push titles use the event name for event-wide updates and the format name for format-specific updates.
- The same message can be reused later, but each send should create a new update row with a new id.
- An active organizer may remove an obsolete or mistaken announcement from the public history after explicit confirmation. Deletion cannot recall push notifications already delivered.
- Push dedupe relies on `organizer-race-update:<updateId>`, so re-sending the same stored update should not produce duplicate device logs.
- Runner-facing history should show only these manual announcements, not every organizer mutation.
- The organizer history response includes the event follower total as a Supabase exact count with a one-row response range; it must not materialize the complete `user_favorite_race_events` audience in the web process.

## Common Queries

Fetch the latest runner-visible updates:

```sql
select id, event_id, race_id, message, created_at
from public.race_event_updates
where event_id = '<event-id>'
order by created_at desc
limit 20;
```

Insert one organizer update:

```sql
insert into public.race_event_updates (event_id, race_id, created_by, message)
values ('<event-id>', null, auth.uid(), 'Retrait des dossards dès 17h.');
```

Organizer deletion includes both `updateId` and `editionId`. The server verifies event membership, the edition/event relationship, Pro, and filters the service-role delete by update and event ids.

## Gotchas

- The Courses quick-return header (`apps/mobile/hooks/useQuickReturnHeader.ts`) is presentation-only: it hides and reveals the header and sticky search card on scroll and does not change the catalog reads, favorites, unread updates or analytics described here.
- Root-header, sticky-search, event-date and card-action alignment changes are presentation-only. They do not reorder, retarget or mark organizer updates as read.

- Sticky catalog filters, locale-formatted native dates, and the full-width format action row do not publish, retarget, load, or mark organizer announcements.

- The shared Courses loading/error/empty states and pull-to-refresh are presentation only. Retry and refresh repeat the same bounded preview/history reads and must not publish, delete, retarget, or mark an announcement.

- The compact race-request action in the Courses collapsible header is independent from organizer announcements; opening or submitting it, and expanding or compacting the header, must not load, retarget, or mark an update.
- Removing runner-owned races from Courses does not change event announcement loading, targeting, or history.
- The catalog create/refine-plan click event carries only bounded race and optional public event context; it neither stores announcement content nor changes update visibility/history.

- The 2026-09-14 iOS accessibility pass changes only mobile input, gesture, and motion presentation; announcement visibility, targeting, history, and push contracts remain unchanged.
- The runner catalog may reuse the same bounded event update preview when a visible event has only private plan-capable formats, but it removes masked formats after deduplicating stable event and format ids; this presentation filter does not change announcement audience or visibility policies.
- A favorited event may remain in the mobile catalog through the fourteenth calendar day after its event date. That temporary presentation window does not extend, copy, or retarget its `race_event_updates` rows.
- When a newer edition is already online, removing the older edition's formats from Courses after their 14-day display window is also presentation-only. Announcements stay attached to the parent event, and an optional format target is neither copied nor retargeted to the newer edition.
- The catalog onboarding parameter is presentation/navigation state only; organizer-update loading, targeting, visibility, and read behavior stay unchanged.
- Guided RaceBook search filters already-loaded event/format rows in memory; it neither changes update visibility nor records the entered query in `race_event_updates`.

- Do not edit old runner-facing announcements in place; editing would make delivered push content misleading. The organizer UI may delete a row after confirmation, while historical push-delivery logs remain untouched.
- The mobile event sheet now preloads only a short recent preview from the main catalog query so the sheet can render updates immediately; keep that embedded payload intentionally small.
- The catalog's embedded formats are filtered to preview-visible rows. Hiding an edition removes its format actions/RaceBooks but does not delete event announcement history; deleting the edition nulls a targeted update's `race_id` through the race foreign key.
- Adding an event favorite from that sheet may close it, but the catalog preserves its current order and viewport until the next load or refresh; this must not load, reorder, or mark organizer announcements.
- A guest tapping that same heart sees an account prompt instead; no favorite audience membership, update read, or organizer push is created until an identified account later confirms a favorite.
- The mobile update panel belongs after every format action, uses a light-green treatment, and shows only the newest or deep-link-targeted update while collapsed so notification volume cannot bury the plan/Racebook choices.
- Removing the repeated multi-format helper sentence from the surrounding Courses event card changes only card density; it must not move, filter, or mark the organizer-update panel.
- The RaceBook action may warm sponsor data before navigation, but that side request must not delay, reorder, fetch, or mark organizer announcements.
- The dedicated `/api/race-events/[id]/updates` route still owns the fuller history fetch when a runner taps to view more than the preview.
- Public visibility depends on the parent event liveness, not on a separate `published` column here.
- Push delivery metadata belongs in `push_notification_events`, not in this table.
- Admin-to-runner pushes may reuse the shared push sender, but use `admin-user-notification:<notificationId>` dedupe keys and link back to `user_notifications`; they never create organizer announcement history here.
- `push notification opened` is a bounded product-analytics interaction emitted from the app shell; it contains no message body or href and must not be treated as announcement read state.
- Runner read state belongs in `race_event_update_reads`; do not mutate an announcement when one runner views it.
- Do not use `racebook_is_live` as the event-announcement visibility rule. Updates stay governed by parent event liveness and their existing optional live-format validation.
- The catalog's unpublished RaceBook CTA remains organizer-membership-derived even though the private course row is runner-visible; it must not change announcement visibility, preload size, or read behavior.
- Treat a missing or malformed `Content-Range` on the exact-count request as an upstream failure rather than silently displaying an incorrect follower total.

Catalog search clearing, compact no-image cards, past-race plan warnings, and the “Open my plan” action do not create, delete, target, or mark an organizer update. Update previews retain their existing event/format scope.

## Mobile catalog presentation

Format-sheet polish and brief favorite toasts do not change update targeting, ordering, read tracking, or publication semantics.

Trail signature iteration (2026-11-11): runner presentation only. In-page RaceBook Course, Profile and plan view selectors become trail tabs, map/transport links and the catalog format RaceBook action become signpost buttons, catalog format distance/D+ read as cotes, tab-bar blazes move to the left of the selected icon, the hero contours are lightened and the elevation profile gains a decorative summit flag and iso-line echo. No query, row, payload, navigation target or analytics event changes.


## Mobile presentation

The mobile catalog (`apps/mobile/app/(app)/catalog.tsx`) now shows its quick filters as kilometre-milestone `ChoiceChip`s behind a compass filter button (Favoris first, heart variant) and the race sheet favourite as a forest `HeartMark`; this is presentation only — queries, favourite writes and analytics events are unchanged. Since 2026-12-31 its search is the shared `SearchField` (magnifier, clear button); behavior is unchanged.

The RaceBook screen (`apps/mobile/app/(app)/race/[id]/racebook.tsx`) renders its last-minute update through `components/racebook/TapeAlertBanner` (orange/white tape strip, 44-point expand toggle) and passes the resolved start time to the plan invitation card; data loading and writes are unchanged.

The RaceBook Course tab (Tracé, Ravitos, Où encourager) uses `TrailTabs` with `stretch` + `scrollable`: tabs share the full width, the active one on a raised painted wooden plank and the others on flat bare-wood planks. The Livret / plan bib switch is 56 points high (`RACE_WORKSPACE_SWITCH_HEIGHT`).

The RaceBook weather alert renders through the same `TapeAlertBanner` as the last-minute message (replacing the former inline alert card); data unchanged.

The unread organizer-update marker (« NEW ») is a brand `StatusPill` wristband on event cards and in the update list; reads and writes are unchanged.

Sheets and modals use the shared `SheetHeader` (dotted trail handle, slender blaze, title, watch close button) and collapsible groups use `AccordionSection` (km borne with a count or icon, forest trail along the open content); UI only, data and queries unchanged.

Catalog race cards no longer draw or fetch format elevation profiles; update reads are unchanged.

Guided screens never auto-open the keyboard; a guide card's acknowledgement is a secondary ticket when a ground-arrow skip sits beside it, and onboarding copy must match the real layout (RaceBook tabs are at the bottom).

## Related Docs

Private-demo selection changes only a format's RaceBook entry visibility; it does not publish, delete, or retarget organizer announcements.

- [race_events](race-events.md)
- [RLS Policies](../rls-policies.md)
- [Organizer Race Management](../../03-business-rules/organizer-race-management.md)
- [Web App](../../01-architecture/web-app.md)

Catalog image-error fallback and the edge-to-edge sticky search surface are client presentation changes only. They do not alter announcement scope, content, targeting, or lifecycle.

Livret-first navigation (2026-11-09): the catalog ordering (upcoming before past, favorites pinned inside each group), the `Livret disponible` card badge and the RaceBook-first event-sheet actions are mobile presentation only. They read no new field and add no table, column, RLS policy or write path; organizer-update previews, deep links and read receipts are unchanged.

Catalog scroll performance (2026-11-09): the Courses list renders memoized `CatalogEventRow` rows (stable callbacks through a handler ref) over a memoized `RaceEventSummaryCard`, tunes FlatList virtualization (`initialNumToRender` 6, `maxToRenderPerBatch` 4, `windowSize` 9, `removeClippedSubviews` on Android), downsamples rail images (`resizeMethod="resize"`) and reads reduce-motion on favorite press instead of subscribing one accessibility listener per card. Presentation only: no query, payload, analytics event or favorite/update-read behavior changes.

Catalog end date (2026-11-14): `catalog.tsx` now hides/sorts events by their last format day (`getCatalogEventEndDate`) instead of `race_events.race_date`, so updates of an ongoing multi-day event stay reachable; update queries are unchanged.

Catalog list grouping (2026-11-29, app UX audit lot C): month headers, the demo badge, the upcoming-race banner and the device-stored guest favorites reshape the Courses list only; `catalog.tsx` still embeds the latest event updates with the same select, order and preview limit.

The catalog's synthetic « Autres courses » group (`__orphans__`) is not a `race_events` row: it shows no favorite heart, so it can never be followed and has no update targets or read receipts.

Catalog banner and plan wall return (2026-11-29): the upcoming-race banner of `catalog.tsx` is built from favorite events only, and the guest plan wall opened from an event sheet returns to the catalog with that sheet reopened (`eventId` and `sheet` route params); no query, table or write changes.

## Catalog change without effect here (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

`catalog.tsx` opens « Quelle distance ? » after a favorite. The organizer updates, their reads and their display are unchanged.

## Mobile Courses around a town and map (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

Display only for this domain. The mobile catalogue also reads `race_events.location_city`, `location_latitude` and `location_longitude` to search around a town and draw a map. No schema, RLS, visibility or write change. See [Mobile App](../../01-architecture/mobile-app.md#courses-around-a-town-and-on-a-map-2026-12-29).
