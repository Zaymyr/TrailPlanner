---
title: Runner Monetization
scope: business-rule
last_verified: 2026-11-23
# Guided estimate journey (2026-12-08): QuickRaceEstimate now shows the free scope (departure + first ravito, full plan unlocked later) on its step 3 « Dernière étape » card; offer, prices and lock rules unchanged.
ai_priority: high
related_files:
  - apps/mobile/components/plan-workspace/LockedPlanContent.tsx
  - apps/mobile/components/announcements/RunnerLaunchAnnouncement.tsx
  - apps/mobile/hooks/useRunnerLaunchAnnouncement.ts
  - apps/mobile/lib/runnerLaunchAnnouncement.ts
  - apps/mobile/lib/runnerLaunchAnnouncement.test.ts
  - apps/mobile/components/race-workspace/RaceWorkspaceSwitch.tsx
  - apps/mobile/lib/planPreviewBoundary.ts
  - apps/mobile/components/nutrition/RacePackCard.tsx
  - apps/mobile/lib/planPreviewBoundary.test.ts
  - apps/web/lib/runner-access.ts
  - apps/web/lib/runner-access.test.ts
  - apps/web/app/api/plans/[id]/access/route.ts
  - apps/web/app/api/admin/runner-access-mode/route.ts
  - apps/web/app/api/runner/config/route.ts
  - apps/web/app/premium/page.tsx
  - apps/web/app/premium/premium-copy.ts
  - apps/web/app/premium/PremiumSections.tsx
  - apps/web/components/RunnerAdminAccessMode.tsx
  - apps/web/app/onboarding/layout.tsx
  - apps/web/app/(planner)/race-planner/components/RunnerProfileStep.tsx
  - apps/web/app/(planner)/race-planner/components/PlanSample.tsx
  - apps/web/app/(planner)/race-planner/components/QuickRaceEstimate.tsx
  - apps/web/lib/profile-types.ts
  - packages/shared/src/runnerProfile.ts
  - apps/web/app/hooks/useRunnerPrice.ts
  - apps/web/app/api/profile/route.ts
  - apps/mobile/lib/runnerPlanAccess.ts
  - apps/mobile/lib/runnerPlanAccess.test.ts
  - apps/mobile/lib/runnerProfile.ts
  - apps/mobile/lib/runnerProfile.test.ts
  - apps/mobile/hooks/useSupportPurchase.ts
  - apps/mobile/hooks/useRevenueCatBilling.ts
  - apps/mobile/lib/premiumPurchaseFlow.ts
  - apps/mobile/lib/premiumPurchaseFlow.test.ts
  - apps/mobile/lib/premiumIntentArrival.ts
  - apps/mobile/lib/premiumIntentArrival.test.ts
  - apps/mobile/components/premium/PremiumUpsellModal.tsx
  - apps/mobile/components/premium/usePremiumAccountPrompt.ts
  - apps/web/lib/runner-support.ts
  - apps/web/app/api/runner/support/route.ts
related_tables:
  - runner_plan_unlocks
  - runner_subscription_accounts
  - runner_purchase_intents
  - runner_plan_history
  - runner_monetization_config
  - runner_admin_access_modes
  - runner_launch_grandfathered_plans
  - runner_launch_cohorts
---

# Runner Monetization

<!-- NEEDS REVIEW: 2026-11-30 — listed here through related_files for presentation-only web fixes (PR #952); this doc was not re-verified -->

## Purpose and task packet

Offer a useful free race estimate, then sell editable preparation for one format/edition or all courses. The change spans web, mobile, billing and database authorization. Organizer commercial offers are independent. Existing local UX work must be preserved. Billing activation requires product configuration, sandbox verification and review before production rollout.

## Commercial contract

| Access | Rights |
| --- | --- |
| Free identified account | Multiple saved estimates, total time, average pace, course context and nutrition needs. |
| Course purchase, EUR 9.99 reference public price | Lasting editable preparation for the same user, exact format and exact edition. Recreating a plan for that scope reuses the unlock. |
| Annual subscription, EUR 29.99 reference public price | Editable preparation for every course while the verified subscription is active. Better value from four races per year. |
| Expired subscription | Previously prepared detailed plans remain readable, while editing requires renewed access or a course purchase. |

The annual subscription auto-renews. A one-time purchase does not grant global Premium, does not transfer to a different format/edition and is revoked when its transaction is invalidated. No retrospective credit toward an annual subscription is implemented. Existing paid subscribers keep their original provider products and prices; historical application trials end normally and new accounts receive none.

Deleting the current `race_plans` row never consumes or deletes an active course purchase. The nullable unlock reference is cleared, the canonical course/edition key remains active, and the next plan created for that exact scope reuses it without another checkout.

## Account, profile and estimate

New plans require an identified account. Course selection survives authentication and the profile step. First name, comfortable flat pace, water capacity and carbohydrate target initialize the estimate; body metrics, birth date and UTMB index are optional. Profile information is prefilled and validated. Existing plans are not silently overwritten when a profile changes.

Favorite nutrition products are unlimited for every runner. The backward-compatible `favoriteLimit` entitlement remains nullable/unbounded for older clients, but no client may enforce or advertise a favorite quota.

The algorithm uses its actual pace/capacity/target inputs; it must not claim that optional identity/body fields change the chrono without an implemented algorithm. The free view renders genuine calculated total duration, average pace and section needs. Contextual CTAs lead to pace adjustment or station-by-station nutrition preparation. Since 2026-11-23 the web free preview is the real planner with a sample (see « Web free plan preview » below): only the departure and the first aid station are editable, every other point is mounted inert behind the unlock CTA. The mobile preview is unchanged.

The legacy web onboarding routes defer to the new planner while monetization is enabled. The authenticated profile API includes `birthDate`, `heightCm`, `weightKg` and `defaultCarbsGPerHour` alongside existing fields.

The web course arrival keeps a validated `catalogRaceId` across sign-up, sign-in, OAuth and e-mail confirmation. Anonymous runners arriving with a catalog race see one course-context screen before authentication: the account-free `QuickRaceEstimate` (flat pace and/or UTMB Index → total time and ravito passages, no plan created, no paid detail unlocked), followed (since 2026-11-23) by « Voir mon plan de course », which opens the free plan preview without an account (see below); the app download stays a secondary link. The estimate accepts a flat pace or a flat 10 km time (converted to pace = time / 10) and an optional UTMB Index; the inputs are pre-filled with real defaults (6:30 /km, or 55:00 for 10 km) so the first click needs no typing, and the next-step card says what is free (departure and first ravito) and that the full plan (all ravitos, printable sheet, assistance) unlocks afterwards. Values typed there only prefill an empty `RunnerProfileStep`. Anonymous GPX imports keep the account screen. The blocking tutorial and guest-save warning are not part of this runner journey. Price presentation comes from the provider through the shared web price hook; an unconfigured offer is explicitly unavailable and never replaced by a legacy price.

The mobile Livret coureur shows the shared `Livret officiel | Mon plan` switch below the collapsing heroes only when the runner owns a plan for the format. Without one, plan creation is offered only by the discreet `RacebookPlanInviteCard` at the end of the Course tab; it routes to the same creation flow and purchase gates. In a locked preview, the real departure and its first following section are clear; remaining real course cards/sections remain scrollable but non-interactive and accessibility-hidden behind the implemented light veil. There is no cutoff or automatic paywall. One full CTA card (title, description and button) remains vertically centered in the usable area below headers/tabs and above the scroll bottom while scrolling, then returns inline at the top; measured geometry is clamped on small screens. Exactly one CTA is visible and accessibility-active. Visible first-sample edit/add/split actions and auto-fill open that same central paywall without mutation. A plan-specific paywall leads with the EUR 9.99 course purchase (provider price is authoritative) and offers EUR 29.99 annual access second; without a plan, annual remains primary.

<!-- NEEDS REVIEW: 2026-11-30 — Mon plan polish lot: only this locked-Recap paragraph was re-checked against LockedPlanContent.tsx; the rest of this doc was not re-read. -->
The locked free Recap relies on the persistent workspace header for total estimated time and average pace instead of repeating them in its body, then offers `Voir le reste des statistiques`. Lower down, a passage preview shows real departure and subsequent public point names/distances but no paid times, with `Voir les temps de passage`. Both CTAs open the central paywall and never write, share, or activate access. Separately authorized historical detailed recap remains available. Since 2026-11-30 a pending official-revision notice is rendered at the top of the locked content (`topNotice`) instead of over it; the locked areas, their CTAs and the preview boundary are unchanged.

The full centered CTA threshold is derived from real viewport/section/inline coordinates and measured pinned-tab bottom. A preview-only minimum height preserves that threshold for short courses, adding any space only after ghost cards; paid layout is unchanged. Geometry is scoped to `planId` so stale measurements cannot affect a later plan.

## Access and simulation

`GET /api/plans/{id}/access` verifies ownership, resolves the canonical `race:<race_id>:edition:<edition_id>` key (using `legacy` when no edition exists), and falls back to `plan:<id>` for unlinked historical plans. It returns editing and detailed-reading capabilities separately. Both UI and persistence must use those capabilities rather than treating every purchase as Premium.

Mobile also reads the access `source` (`plan_unlock`, `subscription`, `admin`, `grandfathered_plan`) to show a plan-header badge once a plan is unlocked; the badge is presentation only and never grants access. Mobile distinguishes a verified denial from an unknown result. A successful response is cached per user and plan. If the route is unavailable, invalid or offline, the editor reuses that last verified result; without a verified cache it shows a retryable error and never converts the outage into a paywall. Cached access is a continuity fallback, not a grant source: only a valid server response replaces it.

Trusted admin free/premium modes remain observable even when the global monetization flag is off; the real mode retains legacy access. The admin selector uses `GET/PUT /api/admin/runner-access-mode` with `real`, `free`, or `premium`. Only trusted Auth admins can change their own current session mode. Simulated access must neither charge real money nor record durable paid history. It does not change Auth metadata, subscriptions or trial timestamps.

Database policies gate updates and require identified/profile-ready creation. Free initial JSON removes paid timing/supply customization while retaining official station context. Owner reads retain the runner's own stored data; the paywall controls paid editing and app tools, not confidentiality of personal planning JSON.

## Rollout and external prerequisites

## Runner launch announcement

The announcement is marked seen when presented and can appear only once per campaign/user/device. It exposes a close action and opens Plans; it has no checkbox and no support-purchase CTA. The cosmetic first-hour supporter badge remains in Profile and is omitted from the popup.

The marketing label **1.0** is a campaign label, independent from the native runtime version. The mobile announcement may appear only after bootstrap, launch overlay and onboarding transitions, and only on the identified runner root tabs Courses, Plans, Nutrition and Profile. It must never interrupt authentication, onboarding, plan editing, live mode or a purchase surface.

Campaign eligibility comes from the authenticated launch endpoint: only a captured first-hour cohort member inside the server's seven-day activation window can see it. The launch-info hook first obtains a cached `getSession()` user and refreshes its user-scoped endpoint projection in foreground; it adds no Auth listener. AsyncStorage preferences are campaign/user/device scoped and persist one `seen` bit; older daily/hidden records migrate to seen. Failed session, endpoint or storage work fails closed.

The message distinguishes the real free estimate, plan and RaceBook capabilities from paid plan detail without hard-coded prices. Main navigation opens Plans. Existing trials, grants and paid subscriptions retain their actual existing terms. Because activation captures all identified accounts but snapshots plan ids separately, the message promises grandfathered access only conditionally to runners who had a prelaunch plan. Those snapshot plan ids remain permanently editable/readable free; stored postlaunch free plans remain without a promise of detailed access.

Production launch activation ran on 2026-11-02 at 06:32:21 UTC. The atomic cutover captured all 422 then-existing identified accounts in the first-hour cohort and all 756 then-existing plan ids in the grandfathered snapshot. Every captured plan permanently retains edit/detail access without a purchase; restrictions apply to postlaunch plan preparation only. Active annual subscriptions continue to grant every plan capability through the existing verified entitlement path. Cohort accounts receive only the cosmetic “Soutien de la première heure” badge. The announcement appears at most once during the seven-day window ending 2026-11-09 at 06:32:21 UTC and promotes Plans only. It never performs a charge. The matching Android/iOS runtime-`1.1.2` OTA was promoted from commit `98a342092c465b2693356441c458e25822d3fd5b` to the production branch on 2026-11-02 at 06:59:19 UTC; production build 18 on both platforms is compatible with it.

The support offer is a distinct EUR 9.99 one-time product, limited to one eligible cohort account during the active seven-day launch window, and intentionally grants no runner-plan or Premium right. It must remain separate from the EUR 9.99 per-course unlock SKU. New authorization is refused outside the cohort or after the window; reconciliation, restore and cancellation may still finish an already-started purchase afterward. The launch cutover does not itself configure a store product, charge a customer, or deploy application code.

The canonical database singleton starts with `monetization_enabled = false`. `GET /api/runner/config` exposes only this boolean. Failures during access checks must not fabricate a Premium grant. Enable only after the schema, verified payment processing and compatible clients are deployed together. A mobile OTA that consumes a new or changed access route must be published only after the compatible web API is in production; reversing that order may show the explicit retry state but must never show a purchase prompt.

Required configuration includes new Stripe annual/course Prices; explicit RevenueCat annual offering/package and consumable course products per store; provider secrets; authenticated webhooks; and store server notifications for purchase/refund lifecycle. Prices displayed during purchase come from the payment provider. Never publish a store price change by merely changing a UI string.

On 2026-10-30 Google and Apple credentials were repaired and the new store products were created after review. RevenueCat's store-state tool supports Play subscriptions but not Play one-time-product creation; the Android consumable was created manually in Play Console. Preserve old products for existing subscribers.

The seven intended launch countries are FR, DE, ES, IE, IT, CH and US. The Google annual SKU is `runner_premium_annual_v2:annual`: EUR 29.99 in the five euro territories, CHF 29.99 and USD 29.99. Apple SKUs are `runner_premium_annual_v2` (annual) and `runner_course_unlock` (consumable); verified euro prices are EUR 29.99 and EUR 9.99. Apple equalized CH/US prices to CHF 20/USD 24.99 annually and CHF 8/USD 8.99 per course. Both Apple products are `READY_TO_SUBMIT`; replace placeholder review screenshots before submission.

RevenueCat offering `runner_v2` currently contains the annual package and is not the dashboard's current offering; the app deliberately selects it by its configured id, so it does not depend on the current-offering pointer. Course products are loaded directly by `runner_course_unlock` and do not require an offering package. EAS development and production configure the expected offering, annual package, course product, support product and entitlement ids. Android `runner_course_unlock` is active at EUR 9.99 in France and the Android annual product is active at EUR 29.99. Both iOS annual and course products remain `READY_TO_SUBMIT`/`needs_action`; submit them and validate the Play internal track before production purchase testing. No provider configuration is changed by the mobile implementation.

The live RevenueCat identifiers re-read on 2026-11-01 are entitlement `Pace YourSelf Premium`, offering `runner_v2`, annual products `runner_premium_annual_v2` on iOS and `runner_premium_annual_v2:annual` on Android, course product `runner_course_unlock`, and voluntary-support product `runner_app_support`. Treat these identifiers as provider configuration, not display copy; changing a label or local environment default must not silently select a different product.

Pushing `dev/runner-course-purchases` triggers the development OTA workflow, not a production OTA. It does not apply SQL migrations or configure provider environment variables. The Dev binary uses `com.paceyourself.app.dev`; real store sandbox tests for these products require a test-distributed binary with the matching `com.paceyourself.app` identifier. Production monetisation is active; use an isolated migrated test database and the corresponding test backend for destructive entitlement scenarios.

Revenue tracking (2026-11-23): every runner sale keeps the price the customer actually paid — TTC in minor units of the purchase currency (EU buyers pay EUR 9.99 / 29.99; CH and US buyers pay in CHF / USD) — as sent by RevenueCat (`price_in_purchased_currency`, `currency`, plus `tax_percentage` and `takehome_percentage` for the admin « net estimé ») or by Stripe (`amount_total`, `invoice.paid`). The reference prices above are never written as an amount: a sale with no provider price stays « montant non suivi ». Amounts are informational (admin sales register) and never take part in access decisions. Schema and writers: [Runner Billing Tables](../02-database/tables/runner-billing.md) « Sale amounts ».

Rollback: turn the canonical switch off to return to compatible editing behavior; suspend new checkouts without deleting transactions, history or plan JSON. Do not roll back by deleting historical trial dates or paid rows.

## Validation and gotchas

- The web `/premium` page never substitutes a reference price when Stripe has no configured Price. The public price endpoint returns an explicit available/unavailable payload without a 5xx for absent configuration; checkout remains disabled until a provider amount is present. Provider failures may still return an operational error.
- Runner profile onboarding remains a subsection of the planner page and therefore uses an H2 beneath the page H1. This semantic change does not alter profile readiness or estimate inputs.

- Matching the plan workspace back/help controls and segmented-selector geometry changes no entitlement boundary. The RaceBook/plan switch keeps the same disabled states, routes and purchase gates.

On 2026-10-30 the owner explicitly authorized applying the three runner migrations to the existing production database. The CLI dry run first found remote-only historical migrations `20261029090122`, `20261029091807` and `20261029110000`; their recorded SQL was recovered with the original versions rather than repairing history or replaying them. Only the three runner migrations were then applied. Post-deployment checks confirmed all seven runner tables have RLS, no existing plan lacks history, clients cannot grant purchases, and internal billing functions are not publicly executable. New-account automatic trials are stopped; historical trial dates were not rewritten. A follow-up migration pins the unlock timestamp trigger's search path after an advisor warning. On 2026-11-02 the launch migration was applied and the atomic activation enabled monetisation while capturing 422 identified accounts and 756 existing plans. Full fixture-based SQL tests remain intended for an isolated database; production verification used read-only checks and a rolled-back caller-predicate smoke test.

- Verify guest denial, profile validation, multiple previews, same-course recreated-plan access, cross-course denial and historical readonly.
- Verify real/free/premium admin sessions, including no real charges and no durable simulated access.
- Exercise sandbox annual purchase, two different course purchases using the same consumable SKU, cancellation, restart recovery, restore, refunds and event reordering on both stores and Stripe.
- Local TypeScript/unit tests do not establish store acceptance or database policy execution. Run the SQL checks in a migrated disposable database before enabling the flag; no local Docker/Postgres runtime was available during initial implementation.
- Required repository checks are `npm run verify` and the documentation protocol. Do not claim deployment or real-store purchase success from source tests alone.

Trail signature iteration (2026-11-11): runner presentation only. In-page RaceBook Course, Profile and plan view selectors become trail tabs, map/transport links and the catalog format RaceBook action become signpost buttons, catalog format distance/D+ read as cotes, tab-bar blazes move to the left of the selected icon, the hero contours are lightened and the elevation profile gains a decorative summit flag and iso-line echo. No query, row, payload, navigation target or analytics event changes. The Livret/plan switch keeps the same disabled states, routes and purchase gates; only a decorative blaze is added to its active segment.

Trail signature iteration 3 (2026-11-11): presentation only. The active-state accent becomes a tri-color line (light green, amber, dark green in fixed 2:1:4 proportions) under the selected tab-bar label, the active in-page tab and the active Livret/plan segment, and RaceBook map/transport links plus catalog RaceBook actions are drawn as textured direction signs. No query, row, route, purchase gate or analytics event changes.

Trail signature iteration 4 (2026-11-11): presentation only. The Livret/plan switch underlines the whole active label, and the plan action next to the RaceBook action in catalog formats becomes a soft trail sign. Disabled states, routes and purchase gates are unchanged.


## Mobile presentation

The Livret / plan switch (`RaceWorkspaceSwitch`) is now drawn as a pinned bib (active view) over a flipped bib (other view), 70 points high (`RACE_WORKSPACE_SWITCH_HEIGHT`); which view is available or locked is unchanged.

The RaceBook Course tab (Tracé, Ravitos, Où encourager) uses `TrailTabs` with `stretch` + `scrollable`: tabs share the full width, the active one on a raised painted wooden plank and the others on flat bare-wood planks. The Livret / plan bib switch is 56 points high (`RACE_WORKSPACE_SWITCH_HEIGHT`).

The Livret quick-return header (`apps/mobile/hooks/useQuickReturnHeader.ts`) is presentation-only: the compact hero and Livret/plan switch hide and reappear on scroll, and nothing about the data, publication, partner, offline or analytics contracts described here changes.

### Mobile guest purchase and Premium block (2026-11-29)

- A guest (anonymous session) cannot buy: `GET /api/runner/purchase-authorization` answers 403 for anonymous users. `useRevenueCatBilling.purchase()` therefore checks the session **before** any API call and returns `account_required` for an anonymous session, ; a 403 from the API is read as « account required » only when the local session is anonymous (`resolveAuthorizationRefusal`), because the route also answers 403 when it cannot confirm an identified account, which is then an `unavailable` outcome that stores no intent. The pure `resolvePurchaseOutcome` (`lib/premiumPurchaseFlow.ts`) maps each status to one reaction: success, verification failure, account required, an inline "unavailable" message, an inline pending message (`profile.purchasePending`: the store payment confirms later and the entitlement syncs then), or silence (cancellation). A subscription the store reports as already owned is restored and treated as success, with its own text (`profile.purchaseAlreadyActive`, which points to « Restaurer mes achats » if Premium does not show).
- `account_required` explains why (`profile.premiumAccountRequired`), stores `rememberAuthIntent({ kind: 'premium' })` and opens sign-up or sign-in. After the account exists, `authIntentDestination` returns to `/(app)/profile?tab=settings&resume=premium`; the profile opens Réglages and clears the stored `premium` intent as soon as it sees a non-anonymous session (`consumePremiumIntentOnArrival`, `lib/premiumIntentArrival.ts`), without waiting for billing, so a store that never becomes ready cannot send every cold start back to the profile for 24 hours; a guest session or a newer `plan` intent is left untouched. Separately, once billing is ready and the session is no longer anonymous, the screen relaunches the purchase exactly once and clears the parameter. The same rule applies to `PremiumUpsellModal` (placement `feature_gate`).
- `unavailable` for a real account shows `profile.purchaseUnavailableExplained` inside the page. A purchase button never opens the store's subscription management any more; "Gérer mon abonnement" stays the only path to it.
- The guest profile folds the plan settings under « Réglages de plan (facultatif) » (`profile.planSettingsOptionalTitle`); signed-in runners keep the open « Pour mon plan » section. The Premium block shows our own title (`profile.premiumBlockTitle`), never the store product title (casing and wording belong to the store consoles). The price comes only from the store; when no package is loaded the price line is absent (no hard-coded fallback). Mobile lists three benefits (fuel to the finish, auto-fill with the runner's products, all plans). "Printable sheet and GPX export" is a web right with no mobile implementation, so it is not advertised in the app. The single-race price (`profile.premiumCourseHint`) appears only when `coursePriceStatus === 'available'`; the course itself is still bought from an open plan.
- Terms of use: Apple's standard EULA on iOS, `/legal/cgu` on every other platform (`resolveTermsOfUseUrl`), in the profile and in the modal.

## Related Docs

- [Runner Billing Tables](../02-database/tables/runner-billing.md)
- [Premium Entitlement](premium-entitlement.md)
- [Historical Trials](trial-lifecycle.md)
- [Stripe](../05-integrations/stripe.md)

The standardized Livret/Plan segmented control and removal of the duplicate RaceBook plan CTA do not change entitlement or purchase gates. The existing workspace action remains responsible for opening or creating the owner plan under the same access rules.

## Admin audit journal (lot 7)

`app/api/admin/runner-access-mode/route.ts` now exports its write handler through `withAdminAudit` (`apps/web/lib/admin-audit-log.ts`): each successful or server-failed call writes one best-effort line (`simulation.runner-mode`) to the admin action journal ([`admin_audit_log`](../02-database/tables/admin-audit-log.md), shown in `/admin/system/audit`). The request and response contracts, the business rules and the schema described here are unchanged.
## Web free plan preview (2026-11-23)

Goal: let the visitor feel the plan before asking for anything. A visitor (no session or an anonymous one) who picks a race in the planner catalog no longer gets a silent local load: the pick sets `?catalogRaceId=` and opens `QuickRaceEstimate`. « Voir mon plan de course » loads the catalog GPX into the local form only (`loadCatalogRaceLocally`, no `race_plans` row), applies the estimate flat pace and shows the real planner with `sampleMode` (`PlanSample.tsx`): the departure and the first aid station (`PLAN_SAMPLE_EDITABLE_ITEM_COUNT = 2`) are fully editable (supplies, pauses, services, pace), the rest of the timeline is blurred, inert and `aria-hidden` behind one CTA card; « Ajouter un ravito », auto-fill and print scroll to that card instead of acting.

- Result first (2026-11-23, conversion audit): the visitor lands on the timeline, not on the setup. `PlanPrimaryContent` receives `setupAfterPlan` so the setup steps start folded and render after the plan. When the preview opens, the automatic fill (`handleAutomaticFill`) runs once, as soon as segments and the product list exist and only if the plan has no supplies yet (a draft already filled is never overwritten): the departure and the first aid station arrive pre-filled with products for the visitor's pace, and the rest of the timeline stays blurred behind the locked CTA. The banner reads « ton départ et ton 1er ravito sont prêts ». The preview now also uses the catalog aid stations and the catalog D+ (see [plan-storage.md](./plan-storage.md#visitor-plan-preview-draft-2026-11-23)), so it agrees with the quick estimate. The desktop side panel is `VisitorPlanRecap` (distance, D+, estimated time, aid station count, « Choisir une autre course »); the mobile tab label is « Ta course ».
- Visitor, unlock first (2026-11-23, maintainer decision): the preview's promise is the rest of the plan, so the primary CTA is « Débloquer mon plan complet · <course price> » (`PlanSampleLockedCta`, `onUnlock`) and the sticky `VisitorPlanUnlockBar` (« Tes N autres ravitos t’attendent. », button « Débloquer · <course price> »; N = catalog aid stations minus one) replaces the former « Garder mon plan » bar. The free save stays as a secondary text link « ou garder l’aperçu gratuitement » (`onCreateAccount`) to keep capturing accounts at low traffic; the banner and the side panel carry no button. Both actions go through `handleVisitorContinue(intent)`: it stores the preview in `localStorage` (`runner.guestPlanDraft`: race id, planner values, elevation, name, `intent` = `unlock` or `save`) and opens sign-up with `next=/race-planner?catalogRaceId=…`, plus `&intent=unlock` for the unlock (see [auth-flows.md](../04-auth-and-security/auth-flows.md#sign-up-unlock-step-2026-11-23)). After the account and the profile step, the plan created from the catalog adopts that preview as its local draft (restored by the existing draft logic). When the draft carried `intent: "unlock"`, the page sets `pendingUnlockPlanId` and, once the plan's `currentRunnerAccess` is known, sends a plan that is still locked (`!canViewDetails`) to `/premium?planId=<id>`; a runner who already has full access (annual subscriber) stays in the planner. The intent lives in the draft, not the query, so it survives a switch to sign-in or OAuth. The purchase itself, prices and access rules are unchanged: nothing is bought before the `/premium` checkout.
- Free account: the same sample replaces the former read-only `RunnerPlanPreview` (removed). The CTA leads to `/premium?planId=…` with the provider course price first and the annual price second. Saving keeps the local draft because `sanitize_runner_free_plan` drops aid-station preparation from a free row: the first-aid-station work stays on this device and is saved for real once the course is unlocked.
- Planner paywall modal, course first (2026-11-23): the upgrade modal no longer sells only the annual plan. When a runner plan is open for an identified, non-anonymous session (`canOfferCourseUnlock`: monetization enabled, `activePlanId`, access token), the primary button is « Débloquer cette course · <course price> » and posts `{ offer: "course", planId }` to `/api/stripe/checkout`; the annual offer (« Passer à l’abonnement annuel », `{ offer: "annual" }`) is the secondary button, and the price line shows the course price then the annual price from the provider (`useRunnerPrice`). Without an open plan or for an anonymous session the modal sells the annual offer only, as before. `premium checkout started` / `runner course checkout started` and `rememberPendingCheckout` now carry the offer actually chosen (and `planId` for the course), not a fixed `annual`. The modal copy is « Débloque ton plan complet » with features « Glucides, eau et sodium à chaque ravito jusqu’à l’arrivée », « Remplissage automatique avec tes produits » and « Fiche à imprimer pour toi et ton assistance, export GPX ». When the provider price is unavailable, the fallback string is « 9,99 € la course ou 29,99 €/an » (reference prices; it replaces the wrong « 7,99 $/mois » legacy fallback), and the provider price still wins whenever it is available. The planner empty state is now `PlannerLanding`.
- No database, RLS or API change: free rows are still sanitized server-side and nothing in the preview grants a paid capability. A course with one aid station or fewer has nothing to lock and shows no CTA card (the banner still offers the next step).
- The only public read added for the preview is the catalog aid-station route, which now also returns `solid_available` and `assistance_allowed` (additive, nullable).
- Analytics (Google Analytics, forwarded to PostHog): `quick estimate open plan`, `visitor plan opened`, `visitor plan unlock` (primary CTA), `visitor plan save` (secondary link), `visitor unlock redirected` (locked plan sent to `/premium` after sign-up), `plan sample locked action`. Compare `visitor plan unlock` against `visitor plan save` to judge the unlock-first choice.

## Web funnel analytics (2026-11-22)
`/premium` (2026-11-23 conversion overhaul) is now a selling page: outcome hero, differentiated course/annual cards (the course card links to `/race-planner` when no `planId` is present, the anonymous CTA reads "Créer mon compte et débloquer"), a free-vs-full comparison table, deliverables, reassurance (Stripe, account-bound purchase, plans kept), an FAQ and a link to `/methodologie`. Copy lives in `premium-copy.ts`; no price is hardcoded and no refund or guarantee is promised. `/premium` now emits `premium paywall viewed` and, after the checkout session is created, `premium checkout started` or `runner course checkout started` with `offer`; the planner modal and profile page emit the annual event. Purchase verification is emitted after the Stripe return once the entitlement is visible. Offers, prices, access rules and the checkout API are unchanged, and no price string is sent to analytics. Web runner funnel analytics (2026-11-22): see [analytics.md](../05-integrations/analytics.md#web-runner-funnel-2026-11-22).

Terms of Use label (2026-11-29): the profile and the Premium modal show « Conditions d'utilisation (EULA) » on iOS only, where the link opens Apple's standard EULA, and « Conditions d'utilisation » elsewhere (`resolveTermsOfUseLabel`).

Guest Premium wall (2026-11-29): `usePremiumAccountPrompt` now shows the same branded account sheet as the plan wall (source `premium`) instead of a three-button system alert. The contract is unchanged: no checkout for an anonymous session, `rememberAuthIntent({ kind: 'premium', source })` before sign-up or sign-in opens, and no stored intent when the guest closes the sheet.

## Estimate inputs shared with the time calculator (2026-12-27)

<!-- NEEDS REVIEW: 2026-12-27 — this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

`QuickRaceEstimate` and `RunnerProfileStep` now read and write the last estimate inputs through `utils/quick-estimate-storage.ts` (same `runner.quickEstimate` session key and content). `/calculateur-temps-trail` writes the same key, so a visitor who continues to the planner finds the pace already filled. Offers, prices and lock rules are unchanged.

Plans of races without a GPX (2026-12-27): the free preview now opens for these races too, with the same sample (departure and first aid station) and the same unlock. When the distance or the D+ is unknown, `QuickRaceEstimate` shows the reason under its button (`openPlanError`) instead of staying silent. Access, prices and unlock rules are unchanged. See [Plan Storage](plan-storage.md#catalog-plans-without-a-gpx-2026-12-27).

## Mobile preview with products (2026-12-31)

<!-- NEEDS REVIEW: 2026-12-31 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

Free scope of a locked mobile plan, once the runner has favorites: the total per product for the next race (Nutrition tab), then the departure and the first aid station already filled, with its passage time. The rest stays veiled, and the CTA says how many aid stations are left. A race with a single aid station shows the departure only, so something is always left to unlock. The list to tick and every later aid station stay paid. Prices, access and the paywall are unchanged. See [Mobile app](../01-architecture/mobile-app.md#à-emporter-2026-12-31).
