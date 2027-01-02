# AI Assistant Entry Point

> **You are an AI agent working on Pace Yourself.**
> Read this entire file before doing anything. The Documentation Maintenance Protocol below is a hard rule. If a task seems to conflict with these rules, ASK before proceeding.

`../AGENTS.md` is the canonical repository entry point. If you reached this file directly and have not read it yet, stop and read it in full first. It contains the task-start Git safety check, branch discipline, and handoff requirements that apply to every task. Then return here and route yourself to the smallest relevant doc set.

## Documentation Maintenance Protocol

**This is a hard rule. Violation invalidates the task.**

### The trigger

Before completing any task, for EVERY file you intend to modify, run this mental check:

> "Is this file path listed in the `related_files` frontmatter of any doc in `docs/`?"

To answer, scan all .md files in `docs/` for their frontmatter. The convention is:

```yaml
---
related_files:
  - apps/web/lib/auth/session.ts
  - apps/web/lib/auth/usePremium.ts
---
```

If any file you modify appears in any `related_files` list → the doc(s) referencing it MUST be updated in the same commit.

Run `npm run docs:check` before handoff. CI runs the same check against the pull-request base and rejects a referenced file change when its documentation is absent from the diff. The script also rejects stale `related_files` paths.

### What "updating a doc" means

Updating a doc is NOT just bumping the date. It requires, in order:

1. **Re-read the doc end-to-end.**
2. **Verify every code reference still exists** at the cited path (line numbers may have shifted — that's fine, paths must resolve).
3. **Confirm no business rule described is contradicted** by your code change. If yes, rewrite the affected section.
4. **Update the "Gotchas" section** if your change introduces a new pitfall or removes an old one.
5. **Update `related_files`** if your change adds or removes a relevant file.
6. **Bump `last_verified` to today's date** — but ONLY after steps 1–5 are done.

### When you CANNOT confirm

If you modified a referenced file but cannot fully verify the doc (out of context, unclear business intent, etc.):
- Do NOT bump `last_verified`.
- Add a `<!-- NEEDS REVIEW: <date> — <reason> -->` marker at the top of the affected section.
- Mention it explicitly in your final response so the maintainer knows.

### When a NEW doc is needed

If your task introduces:
- A new database table → create `docs/02-database/tables/<table-name>.md`
- A new business rule with no existing doc → create in `docs/03-business-rules/`
- A new integration → create in `docs/05-integrations/`
- A new auth pattern → create in `docs/04-auth-and-security/`

Use the frontmatter template from `docs/_conventions.md`. Cross-link from `docs/README.md` and `docs/AGENTS.md` routing table.

### Context hub (`docs/context/`)

`docs/context/` is the cross-surface context hub (Claude Code, claude.ai project, scheduled tasks); read `docs/context/README.md` before any task. The protocol extends to it:
- A task that changes the data model (table, column, relation, RLS) MUST update `docs/context/DATA-MODEL.md` in the same commit, in addition to the `docs/02-database/` docs.
- A task that implements a structural decision MUST add an entry to `docs/context/DECISIONS.md` (newest on top).
- Keep `docs/context/` short: link to the detailed docs in `docs/` instead of copying them.

### Anti-patterns (DO NOT DO)

❌ Bumping `last_verified` without re-reading the doc.
❌ Updating only one doc when multiple list the same file in `related_files`.
❌ Saying "I'll update the doc later" — it must be the same commit.
❌ Deleting `<!-- TODO -->` or `<!-- NEEDS REVIEW -->` markers without resolving them.
❌ Treating doc updates as a separate commit (they belong with the code change).

### Examples

**Example 1 — code change triggers doc update:**

You modify `apps/web/lib/nutrition/allocate.ts`. This file is in `related_files` of `docs/03-business-rules/nutrition-algorithm.md`.
→ You must re-read that doc, verify the allocation order described still matches your code, update the description if it changed, bump `last_verified`. Commit both files together.

**Example 2 — code change does NOT trigger doc update:**

You fix a typo in a UI label in `apps/mobile/components/RaceCard.tsx`. This file is in no doc's `related_files`.
→ No doc update needed.

**Example 3 — partial verification:**

You modify `apps/web/lib/auth/session.ts`, which is referenced by `docs/04-auth-and-security/session-management.md`. You're confident about the auth flow change but unsure if the "Race conditions" section is still accurate.
→ Update the parts you're sure about. Add `<!-- NEEDS REVIEW: 2026-05-17 — race conditions section not verified after refactor -->` above the unsure section. Do NOT bump `last_verified`. Flag it in your task summary.

## Quick Task Routing

| Task type | Read first |
|---|---|
| Database changes | `docs/02-database/` + `docs/04-auth-and-security/rls-checklist.md` |
| Auth / session work | `docs/04-auth-and-security/` + `docs/03-business-rules/trial-lifecycle.md` |
| Business logic changes | `docs/03-business-rules/` |
| Organizer portal / race organizer claims | `docs/03-business-rules/organizer-race-management.md` + `docs/02-database/tables/race-event-editions.md` + `docs/02-database/` + `docs/01-architecture/web-app.md` |
| Livret coureur (`racebook`) sponsors | `docs/02-database/tables/race-event-edition-sponsors.md` + `docs/03-business-rules/organizer-race-management.md` + `docs/01-architecture/mobile-app.md` + `docs/05-integrations/analytics.md` |
| Livret coureur partner slots (emplacements partenaires) | `docs/02-database/tables/race-event-edition-partner-slots.md` + `docs/05-integrations/affiliate-partner-links.md` + `docs/03-business-rules/organizer-commercial-offers.md` |
| Livret coureur (`racebook`) branding / DA | `docs/02-database/tables/race-event-edition-branding.md` + `docs/03-business-rules/organizer-commercial-offers.md` + `docs/03-business-rules/organizer-race-management.md` + `docs/07-design-system/tokens.md` + `docs/01-architecture/mobile-app.md` |
| Livret coureur (`racebook`) publication versionnée | `docs/02-database/tables/racebook-publication-states.md` + `docs/02-database/tables/racebook-publications.md` + `docs/02-database/tables/racebook-publication-assets.md` + `docs/03-business-rules/organizer-race-management.md` |
| Organizer offers / invoices / edition payments | `docs/03-business-rules/organizer-commercial-offers.md` + `docs/05-integrations/stripe.md` + `docs/02-database/tables/organizer-edition-entitlements.md` + `docs/02-database/tables/organizer-edition-payments.md` + `docs/02-database/tables/organizer-invoices.md` + `docs/02-database/tables/organizer-feature-catalog.md` |
| Organizer complimentary module grants | `docs/03-business-rules/organizer-commercial-offers.md` + `docs/02-database/tables/organizer-edition-capability-grants.md` + `docs/04-auth-and-security/rls-checklist.md` |
| Organizer social proof / testimonials | `docs/02-database/tables/organizer-social-proofs.md` + `docs/05-integrations/analytics.md` + `docs/03-business-rules/organizer-race-management.md` |
| Relay formats / handover points | `docs/02-database/tables/race-relay-points.md` + `docs/02-database/tables/races.md` + `docs/03-business-rules/organizer-race-management.md` + `docs/01-architecture/mobile-app.md` |
| Public race pages / SEO selections | `docs/03-business-rules/public-race-discovery.md` + `docs/02-database/tables/race-events.md` + `docs/02-database/tables/race-slug-redirects.md` + `docs/01-architecture/web-app.md` |
| Race favorites / organizer runner notifications | `docs/02-database/tables/user-favorite-race-events.md` + `docs/02-database/tables/race-event-updates.md` + `docs/02-database/tables/race-event-update-reads.md` + `docs/03-business-rules/organizer-race-management.md` + `docs/01-architecture/mobile-app.md` |
| Admin race requests / direct user notifications | `docs/02-database/tables/race-requests.md` + `docs/02-database/tables/user-notifications.md` + `docs/04-auth-and-security/rls-checklist.md` + `docs/05-integrations/resend.md` + `docs/01-architecture/mobile-app.md` + `docs/01-architecture/web-app.md` |
| Admin feedback surveys (questionnaires) | `docs/02-database/tables/feedback-survey-campaigns.md` + `docs/02-database/tables/feedback-survey-responses.md` + `docs/02-database/tables/user-notifications.md` + `docs/05-integrations/analytics.md` + `docs/01-architecture/web-app.md` + `docs/01-architecture/mobile-app.md` |
| Integration work (Stripe, Resend, Geocoding, Edge Functions) | `docs/05-integrations/` |
| Admin Mapbox 3D video preview | `docs/05-integrations/mapbox-3d.md` + `docs/03-business-rules/gpx-import.md` + `docs/01-architecture/web-app.md` |
| Admin 3D course viewer / Mapbox | `docs/05-integrations/mapbox-3d.md` + `docs/03-business-rules/gpx-import.md` + `docs/01-architecture/web-app.md` |
| Admin automatic reels (calendar, generation, auto publication) | `docs/05-integrations/reel-automation.md` + `docs/02-database/tables/reel-automation-items.md` + `docs/02-database/tables/reel-automation-settings.md` + `docs/05-integrations/instagram-publishing.md` + `docs/05-integrations/google-cloud-video-render.md` |
| Admin « La course du lundi » reel (chaptered reel without a GPX, web research, studio) | `docs/05-integrations/lundi-reel.md` + `docs/05-integrations/google-cloud-video-render.md` + `docs/05-integrations/instagram-publishing.md` + `docs/05-integrations/met-norway-weather.md` |
| Admin automatic Instagram carousels (plan chiffré, brief, semaine qui vient) | `docs/05-integrations/instagram-carousels.md` + `docs/02-database/tables/carousel-render-jobs.md` + `docs/02-database/tables/carousel-automation-items.md` + `docs/05-integrations/instagram-publishing.md` + `docs/05-integrations/reel-automation.md` |
| Organizer flyover video orders (`/survol`, Stripe, cron pipeline) | `docs/03-business-rules/flyover-video-orders.md` + `docs/02-database/tables/flyover-video-orders.md` + `docs/05-integrations/reel-automation.md` + `docs/05-integrations/google-cloud-video-render.md` + `docs/05-integrations/stripe.md` + `docs/05-integrations/instagram-publishing.md` |
| Instagram and Facebook comments and replies | `docs/05-integrations/instagram-publishing.md` + `docs/02-database/tables/social-comments.md` |
| Admin Instagram and Facebook reels publishing (Publications, any uploaded video) | `docs/05-integrations/instagram-publishing.md` + `docs/02-database/tables/social-posts.md` + `docs/02-database/tables/social-video-uploads.md` + `docs/08-decisions/2026-11-19-instagram-publishing.md` + `docs/05-integrations/google-cloud-video-render.md` |
| Admin reel background render / Google Cloud | `docs/05-integrations/google-cloud-video-render.md` + `docs/02-database/tables/video-render-jobs.md` + `docs/05-integrations/mapbox-3d.md` |
| Admin reel voice pool (random ElevenLabs voice per reel) | `docs/02-database/tables/video-voices.md` + `docs/05-integrations/mapbox-3d.md` |
| Admin system health (crons, e-mail journal, Stripe webhook, integrations, maintenance) | `docs/01-architecture/web-app.md` + `docs/02-database/admin-system-health-functions.md` + `docs/02-database/tables/transactional-email-log.md` + `docs/05-integrations/resend.md` + `docs/05-integrations/stripe.md` |
| Course terrain (OpenStreetMap, `/api/race-terrain`, organizer overrides, cron) | `docs/03-business-rules/course-terrain.md` + `docs/02-database/tables/race-course-terrain.md` + `docs/01-architecture/packages.md` |
| Course weather (MET Norway, `/api/race-weather`) | `docs/05-integrations/met-norway-weather.md` + `docs/02-database/tables/race-start-waves.md` + `docs/01-architecture/packages.md` |
| Booking / Decathlon partner links | `docs/05-integrations/affiliate-partner-links.md` + `docs/02-database/tables/partner-link-settings.md` |
| Partner brand promo codes (catalog « % » badges) | `docs/02-database/tables/brand-promo-codes.md` + `docs/02-database/tables/products.md` |
| Organizer assisted import (AI extraction, allowance) | `docs/05-integrations/organizer-assisted-import.md` + `docs/03-business-rules/organizer-race-management.md` + `docs/02-database/tables/organizer-import-sessions.md` + `docs/02-database/tables/organizer-import-usage.md` |
| Mobile-specific work | `docs/01-architecture/mobile-app.md` + `docs/06-workflows/add-new-screen-mobile.md` |
| Mobile offline access (device copies, offline launch) | `docs/03-business-rules/mobile-offline-access.md` + `docs/01-architecture/mobile-app.md` + `docs/04-auth-and-security/auth-flows.md` |
| Mobile UI/UX audit or E2E test | `docs/06-workflows/mobile-ux-audit.md` + `docs/01-architecture/mobile-app.md` |
| Design system changes | `docs/07-design-system/` |
| New feature shipping | `docs/06-workflows/ship-a-feature.md` + `docs/06-workflows/release-flow.md` |
| Release, PR status comment, production deployment, migrations/OTA on merge | `docs/06-workflows/release-flow.md` |
| Runner monetization / plan purchase | `docs/03-business-rules/runner-monetization.md` + `docs/02-database/tables/runner-billing.md` + `docs/04-auth-and-security/rls-checklist.md` |
| Runner launch activation / first-hour supporter | `docs/03-business-rules/runner-monetization.md` + `docs/02-database/tables/runner-launch-grandfathered-plans.md` + `docs/02-database/tables/runner-launch-cohorts.md` |
| Agentic implementation or review | `docs/06-workflows/agentic-development.md` + `docs/06-workflows/ship-a-feature.md` |
| Parallel agents / file-scope claims | `docs/06-workflows/agentic-development.md` § "Parallel agent work" |

## Context Budget And Progressive Reading

Use the smallest reliable context first, then expand only when the task needs it.

- Start with the active file, direct imports, the nearest relevant test, and the minimum required docs for the task.
- Prefer targeted search (`rg`, symbol search, path search) before opening full files or whole test suites.
- When tests are needed, open the closest or smallest test that can confirm the behavior before loading adjacent suites.
- Expand context immediately when confidence is not high enough or when the change touches shared utilities, business rules, auth/RLS, database schema, API contracts, or regression-sensitive flows.
- If the answer cannot be justified from the current context, stop optimizing for token savings and gather the missing sources before editing.

## If You Are Working On Database Changes, Read:

- `docs/02-database/schema-overview.md`
- `docs/02-database/relationships.md`
- `docs/02-database/rls-policies.md`
- `docs/02-database/migrations.md`
- Relevant table doc in `docs/02-database/tables/`
- Workflow: `docs/06-workflows/add-new-table.md` or `docs/06-workflows/add-rls-policy.md`

## If You Are Working On Auth/Session, Read:

- `docs/04-auth-and-security/auth-flows.md`
- `docs/04-auth-and-security/session-management.md`
- `docs/04-auth-and-security/duplicate-events-pattern.md`
- `docs/04-auth-and-security/rls-checklist.md`
- `docs/03-business-rules/trial-lifecycle.md`
- `docs/03-business-rules/premium-entitlement.md`

## If You Are Implementing A Business Rule, Read:

- Nutrition: `docs/03-business-rules/nutrition-algorithm.md`
- Pacing: `docs/03-business-rules/pacing-algorithm.md`
- Race results, corrected pace and nearby races: `docs/03-business-rules/race-results.md`
- Runner season (« Ma saison »): `docs/03-business-rules/runner-season.md`
- GPX: `docs/03-business-rules/gpx-import.md`
- Premium: `docs/03-business-rules/premium-entitlement.md`
- Trial: `docs/03-business-rules/trial-lifecycle.md`
- Organizer race management: `docs/03-business-rules/organizer-race-management.md`
- Public race discovery: `docs/03-business-rules/public-race-discovery.md`
- Organizer flyover video orders: `docs/03-business-rules/flyover-video-orders.md`
- Plan persistence: `docs/03-business-rules/plan-storage.md`
- Mobile offline copies (RaceBook, Supporter Guide, plans): `docs/03-business-rules/mobile-offline-access.md`

## If You Are Working On Web, Read:

- `docs/01-architecture/web-app.md`
- Relevant business/auth/database docs above
- `docs/07-design-system/components.md` for UI primitives

## If You Are Working On Mobile, Read:

- `docs/01-architecture/mobile-app.md`
- `docs/06-workflows/add-new-screen-mobile.md`
- `docs/05-integrations/analytics.md`
- `docs/03-business-rules/premium-entitlement.md`

## If You Are Working On Integrations, Read:

- Stripe: `docs/05-integrations/stripe.md`
- OpenStreetMap / Leaflet route maps: `docs/05-integrations/openstreetmap-leaflet.md`
- Mapbox admin 3D route viewer: `docs/05-integrations/mapbox-3d.md`
- Resend Broadcasts: `docs/05-integrations/resend-broadcasts.md`
- Mulebar catalog scraping: `docs/05-integrations/mulebar-scraping.md`
- BeTrail organizer email scraping: `docs/05-integrations/betrail-organizer-email-scraping.md`
- Geocoding/address autocomplete: `docs/05-integrations/geocoding.md`
- RevenueCat context: `docs/03-business-rules/premium-entitlement.md`
- Supabase functions: `docs/05-integrations/supabase-edge-functions.md`
- Instagram Reels publishing: `docs/05-integrations/instagram-publishing.md`
- Automatic reel pipeline: `docs/05-integrations/reel-automation.md`
- Automatic Instagram carousels: `docs/05-integrations/instagram-carousels.md`
- « La course du lundi » reel: `docs/05-integrations/lundi-reel.md`
- Analytics: `docs/05-integrations/analytics.md`
- Booking / Decathlon outbound links: `docs/05-integrations/affiliate-partner-links.md`
- Email/Resend status: `docs/05-integrations/resend.md`

## If You Are Working On Design System, Read:

- `docs/07-design-system/tokens.md`
- `docs/07-design-system/icons.md`
- `docs/07-design-system/components.md`
- `packages/design-system/ICONS.md`

## Hard Rules

- Run `git status --short --branch` before any fetch, branch switch, edit, generation, or dependency installation. Existing modifications and untracked files are user-owned by default: do not discard, overwrite, stash, clean, reset, or commit them without explicit approval.
- Use the primary repository checkout for sequential development and switch task branches in that directory. Parallel agents each get their own registered worktree and `dev/*` branch, and claim a non-overlapping file scope with `node scripts/agent-scope.mjs claim` before the first edit; an overlap means stop and ask the user. `docs/` is never claimed: docs touched by several branches are reconciled at integration. See `docs/06-workflows/agentic-development.md` § "Parallel agent work".
- Before pushing `main` or promoting production, enumerate every registered worktree, inspect each one with `git status --short --branch`, and inspect `git log --branches --not --remotes --oneline`. A dirty worktree or a local-only commit blocks release until the work is committed and pushed, integrated into the release branch, or explicitly abandoned by the user. CI cannot detect uncommitted files stored in another local worktree.
- Migrations are schema truth. `docs/_archive/db/schema.sql` is historical.
- Never query `auth.users` from client code. Use server/service role or SECURITY DEFINER functions.
- New RLS admin checks must use trusted `app_metadata`, profile/server checks, or service role. Do not use `user_metadata`.
- Service-role keys stay server-side or in Supabase functions only.
- `race_plans.planner_values` is durable planner JSON; `elevation_profile` is stored separately.
- Trial duration is 15 days in current code/migrations.
- `products` has no `water_ml`; water demand is segment/carry context.
- Onboarding plan save must remain idempotent across duplicate auth/session events.
- Preserve anonymous Supabase user ownership behavior for guest plan flows.
- Before creating UI components, search existing components in `apps/web/components`, the nearest `_components` folder, and package design-system exports. Reuse or extend an existing component when it fits; create new components at the narrowest practical scope and promote them only after multiple screens need them.
- When code and archived docs conflict, document the conflict and follow code/migrations.

## Forbidden Patterns

```sql
-- Do not add this in new policies.
(auth.jwt() -> 'user_metadata' ->> 'role') = 'admin'
```

```ts
// Do not expose service role to client/mobile code.
process.env.SUPABASE_SERVICE_ROLE_KEY
```

```sql
-- Do not resurrect old catalog names in new code.
select * from public.race_catalog;
```

```ts
// Do not save onboarding plan on every auth event without guards.
supabase.auth.onAuthStateChange((_event, session) => savePlan(session));
```

## Known Verification Gaps

- `race_events` is used by code, but its create-table migration is not visible in this repo.
- Some code references race/import review columns not visible in migrations.
- Stripe product and active price IDs are env/dashboard facts, not repo constants.
- Resend currently has admin Contacts sync, authenticated identified-user contact sync, and a Broadcast draft playbook; production transactional email ownership is still maintainer-confirmation territory.

## When Unsure

Ask before assuming when a fact is not traceable to code or migrations. If you must write a doc with uncertainty, use a maintainer-verification TODO comment or a `<!-- CONFLICT: ... -->` marker.
