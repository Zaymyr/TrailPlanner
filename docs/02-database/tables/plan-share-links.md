---
title: plan_share_links Table
scope: database
last_verified: 2026-11-23
# Crew follow UX (2026-11-17): passed checkpoints collapse, confirmed passages can be corrected or undone, the crew handover is a device-local checklist, aid-station directions match supporter points by place name within 2 km, and phones without the app get an app-first gate on the public page; no column, RLS or crew_state shape change.
ai_priority: high
related_files:
  - supabase/migrations/20260609091933_add_plan_share_links.sql
  - supabase/migrations/20260609143056_add_plan_share_crew_state.sql
  - apps/web/app/api/plan-shares/route.ts
  - apps/web/app/api/plan-shares/crew-state/route.ts
  - apps/web/app/share/plan/[token]/page.tsx
  - apps/web/app/share/plan/[token]/PlanShareCrewTimeline.tsx
  - apps/web/lib/plan-share.ts
  - apps/mobile/lib/planShareLinks.ts
  - apps/mobile/lib/planShareLinks.test.ts
  - apps/mobile/app/(app)/plan/[id]/summary.tsx
  - apps/mobile/components/plan-workspace/PlanRecapContent.tsx
  - apps/web/lib/plan-share-crew-state-service.ts
  - packages/shared/src/plan-share-tracking.ts
  - packages/shared/src/followed-plan.ts
  - apps/web/lib/plan-share-race-context.ts
related_tables:
  - plan_share_links
  - race_plans
  - plan_share_follows
---

# `plan_share_links`

<!-- NEEDS REVIEW: 2026-11-30 — listed here through related_files for presentation-only web fixes (PR #952); this doc was not re-verified -->

<!-- NEEDS REVIEW: 2026-11-30 — listed here through related_files for presentation-only mobile fixes (PR #952: catalogue cards, RaceBook map preview, loader, plan lookup order; then the plan conditions cards: passage times and weather sky band in the plan Ravitos cards and recap, terrain in the Allures cards); this doc was not re-verified -->

## Purpose

`plan_share_links` stores public crew recap snapshots for saved race plans. The table lets a runner share a web link with their support team without exposing the editable `race_plans` row or a Supabase client session.

## Key Concepts

- Public token: the URL token sent to the crew. Legacy links used random tokens; reusable links use a stable server-derived token. Raw tokens are never stored in the database.
- `token_hash`: SHA-256 hex hash of the public token, used for lookup by the server page.
- Snapshot: JSONB recap payload generated from the latest mobile plan summary, including each checkpoint's assistance availability and a server-owned nullable `raceId` copied from `race_plans.race_id`.
- Crew state: bounded JSONB state entered from the public link, currently start/passages confirmation data that should survive page reloads.
- Owner access: authenticated users can manage only links tied to their own plan.
- Public access: anonymous viewers resolve a link through the Next.js server page, which uses service role after hashing the token.

## Columns

| Column | Type | Constraints/default | Purpose |
| --- | --- | --- | --- |
| `id` | `uuid` | primary key, default `gen_random_uuid()` | Stable share-link id. |
| `created_at` | `timestamptz` | not null, default UTC `now()` | Creation time. |
| `updated_at` | `timestamptz` | not null, trigger-maintained | Last metadata update. |
| `plan_id` | `uuid` | not null, references `race_plans(id)` on delete cascade | Shared saved plan. |
| `user_id` | `uuid` | not null, default `auth.uid()`, references `auth.users(id)` on delete cascade | Link owner. |
| `token_hash` | `text` | not null, unique, 64 lowercase hex chars | SHA-256 hash of the public URL token. |
| `snapshot` | `jsonb` | not null, max 120 KB by check constraint | Public recap payload for runner pack list and crew ravitos. |
| `snapshot_schema_version` | `integer` | not null, default `1`, constrained to `1` | Snapshot contract version. |
| `crew_state` | `jsonb` | not null, default `{}`, max 20 KB by check constraint | Mutable public crew tracking state for confirmed passages. |
| `departure_time` | `text` | nullable, `HH:mm` check | Start time used for crew pass times. |
| `locale` | `text` | not null, default `fr`, constrained to `fr`/`en` | Display locale for the public page. |
| `plan_updated_at` | `timestamptz` | nullable | Source plan update timestamp when the snapshot was created. |
| `expires_at` | `timestamptz` | nullable | Optional expiry time. |
| `revoked_at` | `timestamptz` | nullable | Soft revocation time. |

## Foreign Keys

- `plan_id -> public.race_plans(id) on delete cascade`
- `user_id -> auth.users(id) on delete cascade`

Deleting a plan deletes its share links. Deleting a user deletes their share links.

## Indexes

- `plan_share_links_plan_idx` on `(plan_id, created_at desc)`
- `plan_share_links_user_idx` on `(user_id, created_at desc)`
- `plan_share_links_active_token_idx` on `token_hash` where `revoked_at is null`

## RLS Policies

See [../rls-policies.md](../rls-policies.md) for full policy context.

Summary:

- Authenticated users can select their own share links.
- Authenticated users can insert/update share links only when `user_id = auth.uid()` and the parent plan is owned by the same user.
- Authenticated users can delete their own share links.
- The table is not granted to `anon`; public link reads go through the server-rendered web page with service role.
- Public crew-state updates go through `apps/web/app/api/plan-shares/crew-state/route.ts`, which hashes the raw URL token and writes only `departure_time` and `crew_state` with service role.
- Authenticated crew members may follow a link through the service-role API. `plan_share_follows` stores membership only; active membership is rechecked before snapshot reads or crew-state writes.
- The public client may emit consent-gated `plan crew link opened` and `plan crew state updated` events with aggregate checkpoint counts. The token, snapshot, plan name, and passage details are excluded.

## Business Invariants

- Store only `token_hash`; never persist the raw public token.
- The public page displays `snapshot`, not live editable planner state.
- The in-app recap is a tab in the saved-plan workspace. It receives the current canonical draft after pending edits are flushed and synchronizes the recalculated snapshot through the authenticated API; the legacy recap route redirects into this tab. The public page continues to display only that stored `snapshot`, never the editable plan row directly.
- The recap's hourly targets and Share action pin below the compact workspace header after scrolling. The original in-flow surface stays as a layout placeholder but is removed from interaction and accessibility while pinned; this presentation state must not trigger another synchronization or share request.
- The in-app recap preserves its manually selected departure time as a device-local, per-plan preference when the live plan-derived recap regenerates. Once the recap is ready, that preference is copied to `plan_share_links.departure_time` with the synchronized snapshot; changing it in the recap triggers the same deduplicated refresh.
- The recap's editable departure-time fields use the shared iOS numeric-keyboard dismissal accessory. Their modal also moves above the keyboard, remains scrollable inside the device safe area, exposes its title and fields to VoiceOver, and closes through the native modal request. These protections are presentation-only and do not change `departure_time` validation, `crew_state`, or snapshot persistence.
- The Plans-card Share shortcut remains an explicit native-share action: it opens the recap with a one-shot share intent only after recap data and the device-local departure time are ready. The recap's background refresh and the share action use one deduplicated link synchronizer, so they cannot create parallel persistence paths for the same snapshot.
- Checkpoint snapshots expose `assistanceState` so crew viewers can distinguish points where they can hand over products from points where the runner must carry inventory from the previous crew point.
- Public recap rendering uses `assistanceState` as a visual hierarchy: crew-access checkpoints are highlighted, no-crew checkpoints are muted, and no-crew checkpoints omit the product handoff block.
- Opening a plan recap recalculates it and updates the stable link snapshot. If no reusable link exists yet, the API creates one; otherwise it retains the same URL and replaces the stored snapshot. A successful mobile editor save also runs the same deduplicated synchronizer when the owner status endpoint reports at least one active follower; saves with no followers perform no snapshot write.
- The server ignores any client-provided `raceId` and binds the owned plan's current `race_id` without bumping snapshot schema version 1. The public web share page does not consume this additive field.
- Crew-confirmed passages are stored separately in `crew_state`; no-assistance checkpoints are treated by the public page as planned-time passages and do not need stored confirmations.
- Resetting public tracking clears `crew_state.passages` through the same secret-link route so the page returns to planned snapshot timing without mutating `snapshot`.

- A confirmed passage can be corrected (crew enters the real `HH:mm`, resolved by `resolvePlanSharePassageCorrection` to the day nearest the planned passage) or undone for one checkpoint. Both rewrite `crew_state.passages` through the same narrow route; the shape `{ checkpointIndex, actualMinute, confirmedAt }` is unchanged. Checkpoints at or before the last confirmed passage render collapsed by default.
- The "À donner" block of crew checkpoints is a checklist (products, then the bladder refill when `waterState` is `refill`). Ticks are device-local (`localStorage` keyed by snapshot id) and are never written to `crew_state`.
- On a phone the page first shows a full-screen app gate (download, open in the app via the custom scheme, small "Continuer sur le web"); the web choice is remembered per plan in `localStorage`. It means the installed app did not claim the universal link, which stays inactive while the association files hold placeholder identifiers.
- `snapshot_schema_version` must be bumped before storing a breaking public snapshot shape.
- `expires_at` and `revoked_at` are optional controls; the public page must ignore revoked or expired links.
- Revoking or expiring a link also immediately invalidates every authenticated follow. Owners can list/remove followers and revoke the link from the mobile recap.

## Gotchas

- Course weather (2026-11-23, lot 1): the plan recap (`components/plan-workspace/PlanRecapContent.tsx`) also shows the forecast at each planned passage of a plan linked to a catalog race (`components/course-weather/`, display-only, from the runner's departure). The stored plan, its share snapshot and every calculation are unchanged; the `plan-race-start` device copy now also keeps the linked `raceId`.
<!-- NEEDS REVIEW: 2026-11-30 — Mon plan polish lot: only the recap presentation gotchas were re-checked; columns, RLS and invariants were not re-read. -->
- Mon plan polish (2026-11-30): `PlanRecapContent` accepts a `topNotice` (the official-revision notice) at the top of its scroll content and delays its sticky action bar by that notice's measured height. Recap share synchronization and the snapshot are unchanged.
- A free runner preview must not create or refresh a detailed crew share snapshot. The share route verifies the owned plan's `canViewDetails` access before materializing private pacing/nutrition data.

- Service role bypasses RLS, so `/api/plan-shares` must verify the bearer token and parent plan ownership before inserting.
- Public crew viewers do not authenticate. Do not add direct `anon` table grants unless the public access model is redesigned.
- Because only the token hash is stored, legacy random links cannot be re-shown after creation. Stable links created by the reusable share flow can be re-derived server-side and updated on re-share.
- The snapshot can contain product names, assistance availability, and pass times. Treat the public URL as a secret link.
- Public URLs should use the canonical website domain from `PLAN_SHARE_BASE_URL`, `NEXT_PUBLIC_SITE_URL`, or `APP_URL`; `.vercel.app` values are ignored so Vercel deployment hostnames are not used for crew links.
- The public page forces the light theme for readability, independent of the visitor's saved web theme preference.
- The public crew-state route is unauthenticated by design because the URL token is the secret. Keep the payload narrow and rate-limited, and do not add broad public mutation fields to `plan_share_links`.
- Analytics on the public page must remain aggregate-only and must not turn the secret-link token into an analytics identifier.
- Do not implement crew tracking reset by changing `snapshot`; it should only update the mutable crew-state fields.
- Keep the in-app departure-time modal keyboard-aware and safe-area-aware. A compact iPhone or enlarged text must not hide Confirm/Cancel. Dismissing or scrolling the modal must not write `plan_share_links`; confirming a changed time updates the recap preference and then triggers the normal snapshot synchronization.
- Do not use `plan_share_links.departure_time` as the editable in-app recap preference. Public link departure time remains snapshot/tracking state and changes only through authenticated recap synchronization (including explicit share) or the narrow crew-state route.

## Personal departure presentation

The in-app recap now shows the runner departure, official departure and signed delta, and offers ordered start waves before the free time picker. The existing per-plan local runner override remains the source sent to reusable share snapshots; wave selection does not write organizer rows.

Trail signature (2026-11-09): the plan recap pack list now presents the same carbohydrate and sodium totals as metric tiles. Share-link creation, visibility and payload are unchanged.

## Related Docs

- [race_plans](race-plans.md)
- [Plan Storage](../../03-business-rules/plan-storage.md)
- [RLS Policies](../rls-policies.md)
- [Web App](../../01-architecture/web-app.md)
