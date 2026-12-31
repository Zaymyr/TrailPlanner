---
# Courses date scrubber (2026-12-29): the mobile catalog list gains a date handle on its right edge (`CatalogDateScrubber`) and computed row heights; the heart, its storage and its position are unchanged.
title: user_favorite_race_events Table
# RaceBook request (2026-12-28): the mobile catalog event sheet gains a prefilled mail to the organizer; favorites are unchanged.
scope: database
last_verified: 2026-12-08
# Supporter onboarding (2026-11-18): the mobile guided catalog gains a `supporter` mode over the same public event list; no read, table or RLS change here (the only schema change is `user_profiles.supporter_onboarding_status`).
# Livret supporter private preview (2026-11-18): the catalog Livret supporter entry admits active organizers of a private event (preview only); runner badge, data and contracts unchanged.
ai_priority: high
related_files:
  - supabase/migrations/20260629123858_add_race_event_favorites_and_updates.sql
  - apps/web/app/api/race-favorites/route.ts
  - apps/web/app/api/race-favorites/route.test.ts
  - apps/web/app/api/organizer/editions/[id]/analytics/route.ts
  - apps/web/app/api/organizer/editions/[id]/analytics/route.test.ts
  - apps/web/app/organizer/_components/dashboard/analytics-panel.tsx
  - apps/web/app/organizer/_components/dashboard/analytics-panel.test.ts
  - apps/mobile/app/(app)/catalog.tsx
  - apps/mobile/lib/catalogVisibility.ts
  - apps/mobile/lib/catalogVisibility.test.ts
  - apps/mobile/components/race/RaceEventSummaryCard.tsx
related_tables:
  - user_favorite_race_events
  - race_events
  - user_profiles
---

# `user_favorite_race_events`

<!-- NEEDS REVIEW: 2026-11-30 — listed here through related_files for presentation-only mobile fixes (PR #952: catalogue cards, RaceBook map preview, loader, plan lookup order); this doc was not re-verified -->

Catalog query fix (2026-11-15): the mobile `EVENT_CATALOG_SELECT` requests `slug` on the embedded `races` rows (used to open `/courses/<slug>` deep links), not on `race_event_updates`, which has no such column. The misplaced column made PostgREST reject the whole catalog request (42703), so the development build showed no races.

Catalog event cards (`RaceEventSummaryCard`, 2026-11-15) stack the format count and the distance range on the left in `Cote` size `xs`, rounded to whole kilometres (13–185 km; exact distances stay in the format sheet), so the fixed-width (172 pt) « Voir les distances » sign always fits on the right. Favourite rows are unchanged.

The catalog event sheet opens the Livret supporter from an interactive `TopoCard` placed before the distance list, and the guide's back action reopens that sheet through the existing `eventId` parameter plus a `sheet` nonce. Favourite rows are unchanged.

Opening the Supporter Guide from an event sheet does not add or remove a favorite and keeps the existing unlimited favorite contract.
The runner-journey alignment does not add a quota to favorite races or nutrition products. Catalog navigation changes preserve this table's existing ownership and uniqueness rules.

Organizer form validation, local repeatable-list drafts and announcement-delete confirmation do not alter favorite ownership, aggregate counts or notification audience selection.

Organizer RaceBook analytics can be opened by the Signature tier or the exact `capability.racebook_analytics` gift. This changes only server authorization for aggregate favorite metrics; favorite ownership, client RLS and stored rows remain unchanged.

Organizer analytics copy now consistently uses tutoiement. The favorite KPI remains the exact event-wide aggregate and this copy-only adjustment does not change favorite ownership or queries.

The Courses card image placeholder does not change the favorite action, its position, or favorite writes.

> Terminologie : les textes français destinés aux utilisateurs emploient **Livret coureur** et les textes anglais **Race Book**. Les identifiants techniques stables — routes, événements analytics, objets de base de données et valeurs historiques — conservent `racebook`.

## Purpose

`user_favorite_race_events` stores the runner-level "follow this race event" relationship used by the mobile catalog and organizer update notifications.

## Key Concepts

- Event favorite: one runner follows one `race_events` row.
- Owner row: favorites are readable and mutable only by the owning user.
- Catalog order and retention: the mobile catalog no longer pins favorites; it lists events chronologically by their next upcoming format date, grouped by month, and drops an event once all its formats are past, favorite or not (a past favorite stays reachable from "Mes courses"). The favorite rows feed the "Mes courses" list, the favorites quick filter and the upcoming-race banner.
- Edition rollover is independent from favorite ownership: when a newer visible edition is online, formats from the older edition remain through day 14 after that edition's latest visible format date, then the card retains only the newest dated edition.
- Catalog feedback: the heart flips in the same interaction frame with a reduced-motion-aware pulse, then resynchronizes with the parent/server result while preserving the current list order and viewport. A guest has no account row: the heart is stored on the device (`pace.guestFavorites.v1`) and, once the session is no longer anonymous, merged into this table through `PUT /api/race-favorites` (ids already favorited are not duplicated) before the device copy is cleared. Only real event uuids are favoritable: the synthetic « Autres courses » group (`__orphans__`) shows no heart and `lib/raceFavorites.ts` drops any non-uuid id when it reads or writes the device list. `PUT /api/race-favorites` looks the new ids up in `race_events` and ignores the unknown ones (an event deleted since the device favorited it) instead of failing; it answers with the ids actually kept. If the server still refuses the merged list with a permanent 4xx (anything but 401, 408 and 429), the guest sync uploads the ids one by one, drops the rejected ones and clears the device copy, so it cannot retry forever; a 5xx or a transient status keeps the device copy for the next focus.
- The shared event card preserves favorite behavior when a format has no published D+; it labels the metric as unavailable instead of rendering a false zero.
- Notification audience: organizer update pushes target users who favorited the event.

## Columns

| Column | Type | Constraints/default | Purpose |
| --- | --- | --- | --- |
| `id` | `uuid` | primary key, default `gen_random_uuid()` | Favorite row id. |
| `created_at` | `timestamptz` | not null, default UTC `now()` | Creation time. |
| `user_id` | `uuid` | not null, references `user_profiles(user_id)` on delete cascade | Owning runner. |
| `event_id` | `uuid` | not null, references `race_events(id)` on delete cascade | Favorited event. |

## Foreign Keys

- `user_id -> public.user_profiles(user_id) on delete cascade`
- `event_id -> public.race_events(id) on delete cascade`

## Indexes

- unique `user_favorite_race_events_user_event_key` on `(user_id, event_id)`
- `user_favorite_race_events_user_idx` on `(user_id, created_at desc)`
- `user_favorite_race_events_event_idx` on `(event_id, created_at desc)`

## RLS Policies

See [../rls-policies.md](../rls-policies.md).

Summary:

- Authenticated users can select their own favorites.
- Authenticated users can insert favorites only for their own `user_id`.
- Authenticated users can delete only their own favorites.

## Business Invariants

- Favorites are event-scoped, not format-scoped and not plan-scoped.
- Non-favorite events disappear after their event date. A favorite remains visible on that date and for the following fourteen calendar-day boundaries, then disappears from the catalog on day 15 without deleting the favorite row.
- One user can favorite an event only once.
- Anonymous users must not create favorites through the runner API. The mobile heart remains visible to them as an account-conversion entry point, but the prompt is shown before any optimistic state or API write.
- Organizer notifications use the favorite rows as the fan-out audience source, but favorites themselves do not store notification history.
- Choosing one format changes the announcement context and title; it does not replace the parent event's favorite list as the push audience.
- The organizer Statistics KPI is the exact current event-wide row count. It is not restricted by edition, format, or analytics date range and exposes no follower identity.

## Common Queries

Fetch the current runner favorites:

```sql
select event_id
from public.user_favorite_race_events
where user_id = auth.uid()
order by created_at asc;
```

Count followers for one event:

```sql
select count(distinct user_id)
from public.user_favorite_race_events
where event_id = '<event-id>';
```

## Gotchas

- The Courses quick-return header (`apps/mobile/hooks/useQuickReturnHeader.ts`) is presentation-only: it hides and reveals the header and sticky search card on scroll and does not change the catalog reads, favorites, unread updates or analytics described here.
- Rendering the event heart as a transparent secondary 44-point action changes visual weight only. Optimistic state, guest prompting, server confirmation, pinning and mutation analytics remain unchanged.

- Sticky search/filter presentation and native date entry filter the already-loaded catalog only; they do not create, delete, reorder, or rescope favorite rows.
- Showing `Ouvrir mon plan` for an existing owned format neither reads nor writes favorites. Clearing search and hiding an empty image rail are also local presentation only. The existing heart remains the only favorite mutation surface.

- Courses retry and pull-to-refresh reload the favorite snapshot and may then apply its normal sort, but neither action creates or deletes a favorite. Only the existing explicit heart interaction mutates this table.

- Moving the Courses race-request action into the shared collapsible header does not create, remove, reorder, or otherwise inspect event favorites. Header collapse is scroll presentation only.
- The Courses catalog now contains catalog event formats only; removing its former personal-race section does not change event favorite ownership, ordering, or retention.
- Clicking `Créer un plan` emits a separate catalog analytics event and does not create, remove, or reorder event favorites.

- The 2026-09-14 iOS accessibility pass changes only mobile input, gesture, and motion presentation; favorite ownership, pinning, mutation confirmation, and notification audience contracts remain unchanged.
- Preview-selected private formats can keep a visible parent event in every runner's Courses catalog, while masked formats remain absent. This does not change favorite ownership or notification membership; favorites remain runner-owned and event-scoped.
- Guided onboarding reuses the catalog without changing event-favorite ownership, pinning, or notification audience semantics.
- Guided RaceBook results require a search and hide the favorite/create-plan detours, but this presentation rule never creates or removes an event favorite.

- Keep this table tied to `race_events`, not `races`; the mobile UX follows the whole event card.
- A guest tap on the heart must route to the shared account prompt and must not create a row, reorder the catalog, or emit `race favorite updated`.
- The FK targets `user_profiles(user_id)`, so profile bootstrap must exist before creating favorites.
- Do not expose cross-user favorite lists to organizers directly; organizer UI should show only aggregate counts.
- Do not present the organizer favorite total as a period conversion metric. It is the current event-scoped stock, even when shown beside date-filtered RaceBook traffic KPIs.
- Mobile catalog sorting should treat the favorite snapshot loaded from the server as a pinning hint first, then keep the usual date/name ordering inside each group. A successful toggle does not reorder the current view; the next load or refresh uses the new snapshot.
- Adding or removing a favorite preserves the current reading position and does not show a success toast. A failed write restores the previous heart state without changing the visible order.
- Only a server-confirmed state change emits `race favorite updated` (with `event_id` and `event_name`); failed or optimistic toggles must not be counted as completed favorite mutations.
- Favoriting affects ordering only; it must not change the compact organizer-update preview contract or trigger a separate history load by itself.
- Moving or expanding the post-format organizer-announcement panel, or deleting an announcement from organizer history, must not add or remove event favorites.
- Unread `NEW` badges come from `race_event_update_reads`, not from the favorite row.
- Favorites follow the catalog event independently from Racebook publication; hiding every Racebook must not delete or hide the event favorite.
- Organizer-only preview access is derived from `race_event_organizers`, not favorites; it must not pin the event or change notification audience membership.
- Hiding or deleting one edition must not remove the event favorite. The event appears in the mobile catalog only while at least one live format remains after the explicit embedded-relation filter.
- Removing an expired edition from the Courses presentation must not delete the event favorite or mutate organizer visibility; the favorite continues to follow the stable parent event and can pin its newer edition.
- The Courses card may hide its repeated multi-format helper sentence and decorative flag, align its compact action with the format/distance pills, fill the left rail with the race image, place the independent animated heart in the trailing header position, and make the remaining card surface open format selection to reduce density. Quick favorite/distance chips filter the loaded rows only; pinning persistence and event scope remain unchanged.
- Sponsor warmup from the RaceBook action is independent from favorites and must not write, reorder, or infer notification audience membership.

## Mobile feedback

Favorite writes retain the existing optimistic persistence and rollback behavior. Successful add/remove operations now show a brief shared toast; network failure rolls back and exposes a retry action without changing the table contract.

Trail signature iteration (2026-11-11): runner presentation only. In-page RaceBook Course, Profile and plan view selectors become trail tabs, map/transport links and the catalog format RaceBook action become signpost buttons, catalog format distance/D+ read as cotes, tab-bar blazes move to the left of the selected icon, the hero contours are lightened and the elevation profile gains a decorative summit flag and iso-line echo. No query, row, payload, navigation target or analytics event changes.


## Mobile presentation

The mobile catalog (`apps/mobile/app/(app)/catalog.tsx`) now shows its quick filters as kilometre-milestone `ChoiceChip`s behind a compass filter button (Favoris first, heart variant) and the race sheet favourite as a forest `HeartMark`; this is presentation only — queries, favourite writes and analytics events are unchanged. Since 2026-12-31 its search is the shared `SearchField` (magnifier, clear button); behavior is unchanged.

`RaceEventSummaryCard` (catalog race card) shows the RaceBook availability as a `StatusPill` wristband, counts and distances as `Cote`s, the favourite heart on the title line and a « Voir les distances » sign. It draws no course profile (removed on 2026-11-11) and the catalog no longer fetches format profiles. No data contract changes.

The unread organizer-update marker (« NEW ») is a brand `StatusPill` wristband on event cards and in the update list; reads and writes are unchanged.

Sheets and modals use the shared `SheetHeader` (dotted trail handle, slender blaze, title, watch close button) and collapsible groups use `AccordionSection` (km borne with a count or icon, forest trail along the open content); UI only, data and queries unchanged.

Guided screens never auto-open the keyboard; a guide card's acknowledgement is a secondary ticket when a ground-arrow skip sits beside it, and onboarding copy must match the real layout (RaceBook tabs are at the bottom).

## Related Docs

Private-demo format selection does not affect event favorites or catalog membership; it gates only the RaceBook action for that format.

- [race_events](race-events.md)
- [Schema Overview](../schema-overview.md)
- [Relationships](../relationships.md)
- [Mobile App](../../01-architecture/mobile-app.md)

Hiding a failed event thumbnail rail and simplifying the sticky catalog search surface do not add, remove, or reorder favorite rows.

Livret-first navigation (2026-11-09): favorites are now also read by mobile `Mes courses`, split into upcoming events (top) and past events (bottom `Courses passées` group) (`lib/raceFavorites.ts`; the shared `/api/race-favorites` read moved out of `catalog.tsx`) to list upcoming followed events without a plan, joined to public `race_events`/`races` publication flags. The catalog no longer pins a past favorite above upcoming events; favorites are pinned first inside the upcoming and past groups (`sortCatalogEvents`). No write path, retention window, RLS policy or column changes.

Catalog scroll performance (2026-11-09): the Courses list renders memoized `CatalogEventRow` rows (stable callbacks through a handler ref) over a memoized `RaceEventSummaryCard`, tunes FlatList virtualization (`initialNumToRender` 6, `maxToRenderPerBatch` 4, `windowSize` 9, `removeClippedSubviews` on Android), downsamples rail images (`resizeMethod="resize"`) and reads reduce-motion on favorite press instead of subscribing one accessibility listener per card. Presentation only: no query, payload, analytics event or favorite/update-read behavior changes.

Past/upcoming classification of followed events (catalog and `Mes courses`) uses the event end date: the latest of `race_events.race_date` and its formats' `races.race_date` (`getCatalogEventEndDate`).

The upcoming-race banner of the mobile catalog (2026-11-29) reads only these favorites: the user can favorite the race they take part in, whereas a recently viewed race, the demo included, no longer feeds it.

## Organizer dashboard loading and saving (2026-12-24)

<!-- NEEDS REVIEW: 2026-12-24 — this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

The dashboard and its event-detail read were reorganized (same requests, permissions and fields), see [Organizer Race Management](../../03-business-rules/organizer-race-management.md#data-safety-of-the-dashboard-saves-2026-12-24). No change to this document's subject.

## The heart and the season (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

The heart still concerns the event, and existing favorites are kept. The chosen distance lives in [user_season_races](user-season-races.md). Removing the heart deletes the `interested` rows of the event, not a registered race. The followed-event cards of `Mes courses` are replaced by the season timeline, which reads these favorites. Rules: [Runner Season](../../03-business-rules/runner-season.md).

## Mobile Courses around a town and map (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

Display only for this domain. The mobile catalogue also reads `race_events.location_city`, `location_latitude` and `location_longitude` to search around a town and draw a map. No schema, RLS, visibility or write change. See [Mobile App](../../01-architecture/mobile-app.md#courses-around-a-town-and-on-a-map-2026-12-29).
