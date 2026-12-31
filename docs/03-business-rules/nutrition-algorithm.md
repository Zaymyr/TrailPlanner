---
title: Nutrition Algorithm
scope: business-rule
last_verified: 2026-12-17
# Consent popup (2026-12-17): new profile.emailConsent.prompt locale keys; no change to this document's subject.
# E-mail consent copy (2026-12-17): new auth.signUp.marketingConsentLabel and profile.emailConsent locale keys; no change to this document's subject.
# Draft-restored toast (2026-12-15): the web planner « Brouillon non sauvegardé restauré » toast now closes after 8 s, sits bottom-right instead of over the header, and « Annuler » discards the draft instead of restoring it again; no change to this document's subject.
# Product catalogue grid (2026-12-13): productSettings gains catalog and selectionBar copy for the /settings card grid; selection, favourites and allocation rules are unchanged.
# Product images (2026-12-13): product thumbnails (planner product table and detail, organizer ravito product picker) render through `ProductImage`, which falls back to the fuel-type icon and brand initial when an image is missing or broken; presentation only, no change to this document's subject.
# Guided estimate journey (2026-12-08): the visitor estimate gains a 4-step thread (EstimateJourney) and step-by-step screens with journey-* animations; no change to this document's subject.
# Livret supporter note (2026-11-16): the public name of the supporter_guide surface is now "Livret supporter" (formerly "Livret accompagnateur"); aid-station access wording ("Accompagnateurs autorisés") is unchanged; no data, contract or offer change.
# Structured station phase (2026-11-15): optional amenities, supporter access and maximum-stop metadata remain in organizer JSON; runner surfaces prefer them while preserving legacy notes, and planner pauses only warn when they exceed the organizer limit.
ai_priority: high
related_files:
  - apps/web/lib/nutrition-planner.ts
  - apps/web/lib/nutrition.ts
  - apps/web/lib/carb-calculator.ts
  - apps/web/lib/carb-calculator-fun.ts
  - apps/web/lib/carb-calculator-plan.ts
  - apps/web/lib/carb-calculator-embed.ts
  - apps/web/lib/carb-calculator-brand.ts
  - apps/web/app/calculateur-glucides-trail/carb-calculator-brand.test.ts
  - apps/web/app/calculateur-glucides-trail/page.tsx
  - apps/web/app/calculateur-glucides-trail/CarbCalculator.tsx
  - apps/web/app/calculateur-glucides-trail/content.ts
  - apps/web/app/calculateur-glucides-trail/carb-calculator.test.ts
  - apps/web/app/calculateur-glucides-trail/carb-calculator-fun.test.ts
  - apps/web/app/calculateur-glucides-trail/carb-calculator-plan.test.ts
  - apps/web/lib/product-types.ts
  - apps/web/lib/fuel-types.ts
  - apps/web/lib/default-products.ts
  - apps/web/lib/organizer-aid-station-products.ts
  - apps/web/app/api/plans/route.ts
  - apps/web/app/api/plans/from-catalog/route.ts
  - apps/web/app/(planner)/race-planner/RacePlannerPageContent.tsx
  - apps/web/app/(planner)/race-planner/types.ts
  - apps/web/app/(planner)/race-planner/components/PlanPrimaryContent.tsx
  - apps/web/app/(planner)/race-planner/utils/plan-sanitizers.ts
  - apps/web/app/(planner)/race-planner/utils/__tests__/carryover-nutrition.test.ts
  - apps/web/app/(planner)/race-planner/utils/__tests__/plan-sanitizers.test.ts
  - apps/web/app/(planner)/race-planner/utils/segments.ts
  - apps/web/components/race-planner/ActionPlan.tsx
  - apps/web/components/race-planner/carryoverNutrition.ts
  - apps/web/components/race-planner/useActionPlanDerivedData.ts
  - apps/web/components/products/VerifiedProductBadge.tsx
  - apps/web/public/branding/verified-product.png
  - apps/web/locales/types.ts
  - apps/web/locales/fr.ts
  - apps/web/locales/en.ts
  - apps/mobile/app/(app)/plan/[id]/edit.tsx
  - apps/mobile/app/(app)/plan/[id]/summary.tsx
  - apps/mobile/app/(app)/plan/new.tsx
  - apps/mobile/components/PlanForm.tsx
  - apps/mobile/components/plan-workspace/LockedPlanContent.tsx
  - apps/mobile/lib/planPreviewBoundary.ts
  - apps/mobile/components/plan-form/PlanBasicsSection.tsx
  - apps/mobile/assets/verified-product.png
  - apps/mobile/components/nutrition/types.ts
  - apps/mobile/components/nutrition/NutritionContent.tsx
  - apps/mobile/lib/distributeProducts.ts
  - apps/mobile/lib/racePack.ts
  - apps/mobile/lib/racePack.test.ts
  - apps/mobile/lib/defaultPlanValues.ts
  - apps/mobile/components/nutrition/NutritionCreateProductModal.tsx
  - apps/mobile/components/nutrition/ProductDetailModal.tsx
  - apps/mobile/components/plan-form/AidStationsSectionV3.tsx
  - apps/mobile/components/plan-form/AidStationCoveragePanel.tsx
  - apps/mobile/lib/aidStationCoverage.ts
  - apps/mobile/lib/aidStationCoverage.test.ts
  - apps/mobile/components/plan-form/AidStationProfileSegmentCard.tsx
  - apps/mobile/components/plan-form/aidStationPresentationHelpers.ts
  - apps/mobile/components/plan-form/carryover.ts
  - apps/mobile/components/plan-form/contracts.ts
  - apps/mobile/components/plan-form/EditStationModal.tsx
  - apps/mobile/components/plan-form/helpers.ts
  - apps/mobile/components/plan-form/metrics.ts
  - apps/mobile/components/plan-form/AutoFillLimitsModal.tsx
  - apps/mobile/components/plan-form/ProductPickerModal.tsx
  - apps/mobile/components/plan-form/styles.ts
  - apps/mobile/components/plan-form/usePlanProducts.ts
  - apps/mobile/components/plan-form/usePlanSupplies.ts
  - apps/mobile/components/plan-form/SuppliesList.tsx
  - apps/mobile/components/plan-form/NumberInput.tsx
  - apps/mobile/lib/autoFillPreview.ts
  - apps/mobile/lib/autoFillPreview.test.ts
  - apps/mobile/lib/continuousNutrition.ts
  - apps/mobile/lib/continuousNutrition.test.ts
  - apps/mobile/lib/planTimelinePresentation.ts
  - packages/shared/src/plan-timeline/index.ts
  - packages/shared/src/plan-timeline/types.ts
  - packages/shared/src/plan-timeline/plan-values.ts
  - packages/shared/src/plan-timeline/continuous-nutrition.ts
  - packages/shared/src/plan-timeline/presentation.ts
  - apps/web/lib/plan-chronology.ts
  - apps/web/lib/plan-chronology.test.ts
  - apps/mobile/lib/freeTrainingLive.ts
  - apps/mobile/lib/raceLiveSession.ts
  - apps/mobile/components/race/TrainingLiveSession.tsx
  - apps/mobile/lib/planSummary.ts
  - apps/mobile/lib/raceLivePlan.ts
  - apps/mobile/lib/planSummary.test.ts
  - apps/mobile/lib/planShareLinks.ts
  - apps/mobile/lib/planShareLinks.test.ts
  - apps/mobile/app/(app)/training-live.tsx
  - apps/mobile/lib/onboardingDemoPlan.ts
  - packages/shared/src/plan-timeline/powder-dosing.ts
  - apps/web/lib/powder-dosing.ts
  - apps/web/lib/powder-dosing.test.ts
  - apps/web/app/(planner)/race-planner/components/PowderDosesPanel.tsx
  - apps/mobile/lib/powderDosing.ts
  - apps/mobile/lib/powderDosing.test.ts
  - apps/mobile/components/plan-form/PowderDosesControls.tsx
  - apps/mobile/components/plan-form/PlanBasicsSection.tsx
  - apps/mobile/lib/planPersistence.ts
  - apps/mobile/lib/planReadiness.ts
related_tables:
  - products
  - race_plans
  - race_aid_station_products
  - plan_share_links
---

# Nutrition Algorithm

<!-- NEEDS REVIEW: 2026-11-30 — listed here through related_files for presentation-only mobile fixes (PR #952: catalogue cards, RaceBook map preview, loader, plan lookup order; then the plan conditions cards: passage times and weather sky band in the plan Ravitos cards and recap, terrain in the Allures cards); this doc was not re-verified -->

Anonymous course entry (2026-11-16): in runner mode, `RacePlannerPageContent` renders the account-free `QuickRaceEstimate` for an anonymous visitor with a pending catalog race instead of the account screen. It creates no plan and reads no aid-station products, supplies or nutrition allocation; those flows start unchanged after authentication.

Segment construction discards any checkpoint whose distance is not strictly greater than the previous retained checkpoint. Duplicate or backward organizer arrivals therefore cannot produce a zero-length `Arrivée → Arrivée` nutrition segment.

The plan unlock badge and header-attached switch change no nutrition calculation or saved product.

Waiting for resolved plan access before rendering the editor delays only the first display; nutrition calculations, auto-fill and saved products are unchanged.

The measured plan workspace header height (lot 10) only moves the pinned ravito controls and content offset; it changes no nutrition calculation, allocation, or saved product.

The mobile auto-fill inventory sheet exposes each selected product as a 44-point minus/value/plus stepper with an explicit unlimited action. Entering a limit starts at one, product names may wrap to two lines, and the resulting nullable maximum continues to constrain both preview and application through the existing allocation contract.

La suppression de la sortie dupliquée dans la barre de l'éditeur ne change aucun calcul nutritionnel, aucune sauvegarde ni aucun produit. La sortie reste assurée par le bouton retour de l'en-tête et le retour système après la sauvegarde normale du brouillon.

## Purpose

This document describes how Pace Yourself allocates products to segment nutrition needs. The legacy API allocation source is `apps/web/lib/nutrition-planner.ts`; current planner UIs also use carryover inventory simulation in web and mobile planner components.

## Key Concepts

- Segment need: carbs, sodium, and water required for one race segment.
- Fuel type: product category stored on `products.fuel_type`.
- Electrolyte: product type allocated first based on water demand.
- Carb source: non-electrolyte, non-capsule product with carbs.
- Salt capsule: capsule product used last for sodium top-up.
- Carryover inventory: whole product units physically available after previous sections.
- Nutrition balance: surplus carbs or sodium from consumed whole units that can cover later section demand.
- Aid station services: `waterRefill` controls water refill availability, `solidRefill` records official solid ravito availability, and `assistanceAllowed` controls whether the runner's crew can hand over personal/favorite products.
- Organizer station product: product proposed by the race organization for one source ravito.
- Organizer supply source: selected official ravito products are stored in plan supplies with `source: "organizer"` so they remain available at that ravito even when crew assistance is not allowed.
- Mobile catalog grouping: an explicit product brand or a recognized brand token creates a collapsible brand group in the unfiltered `Tous` / `All` view; an unrecognized product name falls back to `Autres marques` / `Other brands` instead of being presented as a brand itself. Search or a non-All type filter switches to flat product rows with the brand as subtitle. Brands containing an official product receive a localized textual verified badge rather than color-only status. This is presentation-only and does not alter product nutrition values or favorite ownership.
- Mobile custom-product creation uses one scrollable brand combobox populated from the loaded catalog's explicit brands. Each typed character filters the visible options, selecting a suggestion reuses its spelling, and unmatched non-empty text is submitted as a new free-form `products.brand` value.

## Inputs

The allocation function works from:

- segment duration in hours;
- target carbs per hour;
- target sodium per hour;
- target water per hour;
- selected products;
- product nutrition values from `products` or client product objects.

Planner segment code in `apps/web/app/(planner)/race-planner/utils/segments.ts` computes per-segment targets from:

- race distance and aid stations;
- speed/pace;
- elevation profile;
- water carrying capacity;
- per-hour carb/water/sodium targets.

## Quick Carb Calculator

The public `/calculateur-glucides-trail` page is a simplified acquisition tool, not a replacement for the full planner. Expected effort duration and self-reported digestive tolerance are the only inputs used by the carbohydrate estimate. Distance is used to project a referenced elite's average UTMB speed over the runner's course length; elevation gain is displayed beside that projected comparison as course context, but is not used to normalize either pace. Neither input may feed the carbohydrate interpolation. All four slider values and the four course presets (`CARB_CALCULATOR_PRESETS` in `apps/web/lib/carb-calculator-plan.ts`, step-aligned with the sliders) remain visible, but no nutrition estimate is displayed until the runner explicitly starts the calculation (maintainer decision, 2026-12-15: the tool stays deliberately simple). Changing a slider or a preset after a result invalidates that result and requires a new calculation. The result shows a half-gauge with the hourly target inside the duration range, total grams, average speed, the elite comparison with its joke, then one line of everyday equivalents. Equivalents use fixed reference contents: gel `25 g` (same as the default Maurten Gel 100 product), bar `22 g` (median of the bars in the product catalog, 2026-12-27; it was `40 g`), 500 ml drink flask `30 g`; the page tells runners to check their own labels. There is no hour-by-hour breakdown. The input and result cards keep equal heights before and after a calculation.

In the embeddable widget, an integrator can name a catalog brand (`data-marque`, optional `data-produits` slugs). The equivalents are then replaced by a mix of that brand's official live products (`apps/web/lib/carb-calculator-brand.ts`): one product per type among gel, drink mix and bar (the chosen slug, else the product page with the most variants, then name order). The total is split 40 % gels / 35 % drink / 25 % bars, renormalized over the types the brand has; drink and bar counts are rounded to whole units and the first type absorbs the remainder, with at least one unit overall. Each line links to the product's HTTPS `product_url`. This mix is presentation only and never changes the estimate.

`getCarbRangeForDuration` builds a smooth UI range from common endurance-duration guideposts:

- under `45 min`: `0 g/h`;
- from `45 min` to `1 h`: progressive transition up to `30 g/h`;
- from `1 h` to `2.5 h`: `30 g/h` minimum, with the upper value progressing from `30` to `60 g/h`;
- over `2.5 h`: `30 g/h` minimum, with the upper value progressing from `60` to `90 g/h` by `6 h`, then capped at `90 g/h`.

Digestive tolerance is a UI scale from `0` (frequent nausea) to `100` (eats easily during running). It interpolates between the duration range's minimum and maximum; the result is rounded to the nearest `5 g/h`. This interpolation is a user-facing starting estimate, not a clinical threshold. The calculator multiplies the hourly result by duration and rounds total grams. Non-finite inputs are normalized and tolerance is clamped to `0..100`.

The page must keep its training-tolerance disclaimer. It presents the result as a starting point to test progressively, not as medical advice or an individualized prescription.

Its Open Graph and Twitter metadata use the shared public social image. This is acquisition presentation only and does not change calculator inputs, interpolation, or safety copy.

Since 2026-12-15 (maintainer decision) the result shows only the short random joke; the elite comparison headline is no longer displayed, on the page or in the widget. The embeddable widget shows no joke at all, to stay sober on third-party sites. A comparison id is still drawn and kept in share links so their format is unchanged. Historical rule for the comparison data: the result included one random elite and one random joke from the fixed catalogs in `apps/web/lib/carb-calculator-fun.ts`. The compact headline projects the elite's average UTMB speed over the runner's entered distance and reports only the projected time gap, alongside the entered D+. A separate, larger line delivers a short trail-specific joke with an emoji. It does not claim the two courses are equivalent and never affects carbohydrate calculations. A new calculation avoids immediately repeating either the athlete or the joke. The embeddable widget shows the same comparison.

The page around the tool (2026-12-27) never states a figure of its own: its table by duration, its 6-hour gels-and-drink example and its 50 km answer are computed in `app/calculateur-glucides-trail/content.ts` with `estimateCarbs`, the equivalents above and the time engine, for tolerances `0`, `50` and `100`. It quotes four studies, each linked where it is used: Jeukendrup 2014 (grams per hour not corrected for body weight, glucose alone saturating around `60 g/h`), the 2019 ISSN position (`30-50 g/h` in ultra), a 2020 mountain-marathon trial (`120 g/h` in elite runners after four weeks of gut training) and a 2018 gut-training trial. Read the paper again before changing one of these figures. For very long efforts the tool's average target (`60 g/h`) is above the ISSN range: the page says so and advises starting low, and the estimate itself is unchanged. The gut-training steps (four to six weeks ahead, `+10 g/h` at a time, a dose every 20 minutes) are the site's advice, not a published protocol.

The time calculator can hand over its course and its time without the pauses. `toCarbCalculatorSliders` rounds them to the nearest slider step and clamps them to the slider bounds (`CARB_CALCULATOR_LIMITS`, also required from share links); nothing is calculated before the runner asks for it.

Calculator share links are stateless and accept only a complete `duration`, `tolerance`, `distance`, `elevation`, `comparison`, and `joke` query tuple. Duration must be within `0.5..30` on `0.5` steps, tolerance within `0..100` on `5` steps, distance within `5..200 km` on `5 km` steps, elevation within `0..15000 m` on `100 m` steps, and both ids must exist in their fixed catalogs. A valid tuple restores the same inputs, estimate, and copy without replaying the artificial loading delay; invalid or incomplete tuples display the initial calculator state.

## Organizer Products at Aid Stations

When a runner imports a catalog race, `/api/plans/from-catalog` copies source station service flags into `planner_values.aidStations`, preserves the source station id as `sourceAidStationId` when available, loads organizer-provided `race_aid_station_products`, and stores product suggestions in `planner_values.organizerAidStationProducts` as a fallback snapshot.



A runner has at most one linked plan for a catalog race. Web and mobile creation paths return the existing `race_plans` row before applying plan-limit checks, and recover from a concurrent unique-index conflict by loading that same row instead of creating a duplicate. Mobile form normalization must preserve each station's `sourceAidStationId` so switching between the linked Livret coureur and plan workspace keeps the original ravito identity without changing nutrition allocation.

The Livret's personal ravito reflection resolves that same `sourceAidStationId` first, but renders only the derived clock passage beside the correct official station. Planned products and pauses remain in the plan workspace and nutrition calculations. Name/kilometer normalization is compatibility-only for older plan checkpoints that have no source id; it must not override a present source id.

On saved-plan read, `/api/plans` refreshes `organizerAidStationProducts` for plans with `race_id` by reloading the current source `race_aid_station_products` with the service role. This refresh is injected only into the API response; it does not mutate `race_plans.planner_values`. If the refresh fails, the stored snapshot remains the fallback so plan hydration still works.

Those products are displayed in the web planner at the matching ravito as organization suggestions. They are merged into the local product map so explicitly selected suggestions can render and participate in coverage math. The manual product picker for an aid station shows the normal product pool plus the official products for that same ravito, and excludes organizer products from other ravitos. When selected, they are persisted as station supplies with `source: "organizer"`.

They are not part of the auto-fill candidate pool by default. Web auto-fill exposes an opt-in "Produits ravito" / "Aid products" toggle; when enabled, auto-fill may add the official products for the target ravito alongside the runner's normal favorites/candidates. When disabled, organizer products stay out of auto-fill unless the runner has favorited or explicitly selected them.

Mobile has no organizer-specific UI in v1.

## Powder dosing by weight (2026-12-08)

Drink mixes and electrolytes (`POWDER_FUEL_TYPES`) can be over- or under-dosed when their label serving weight `products.serving_size_g` is known. The rule lives in `packages/shared/src/plan-timeline/powder-dosing.ts`:

- A plan stores `planner_values.powderDoses`: grams of powder per unit (one flask / sachet), by product id. A missing entry means the label serving; a dose equal to the label serving is removed, so plans without doses keep their former shape.
- One unit's carbs, sodium and kcal (and protein/fat on web) are the label values multiplied by `dose / serving_size_g`. Doses are clamped on read to `0.25×..3×` the serving <!-- TODO: verify with maintainer: guard range is a first guess -->.
- The dose is applied to the product list **before** any computation, so carryover, auto-fill, gauges, chronology, recap, share snapshot, live alerts and plan readiness all read dosed products. Units stay whole: one flask mixed at the chosen dose is consumed entirely, and still occupies `DEFAULT_FLUID_PRODUCT_VOLUME_ML`.
- Web: `RacePlannerPageContent` builds `undosedFuelProducts` then `mergedFuelProducts = applyFuelProductPowderDoses(...)`; the dose input is `PowderDosesPanel` in the "Cibles nutritionnelles" setup step (committed on blur/Enter).
- Mobile: `usePlanProducts` returns the dosed `productMap` plus `labelProductMap`; `buildLiveRaceSections`, `buildPlanSummary` and `areNutritionTargetsMet` apply the stored doses to the maps they receive. `applyPlanProductPowderDoses` is idempotent (`applied_powder_dose_g`), so an already dosed map is never scaled twice. The 5 g stepper is `PowderDosesControls`, in both nutrition blocks of `PlanBasicsSection`.
- Only powders used in the plan supplies or favorited, with a known serving weight, are listed. Until catalog rows get `serving_size_g`, the controls stay hidden.

## Free plan preview (2026-11-23)

The planner free preview reuses the same computation for every section; it only makes the points after the first aid station inert. Needs, carryover and auto-fill results are unchanged. The auto-fill button is still not an action in the preview (it scrolls to the unlock CTA), but since the conversion audit (2026-11-23) the planner runs the automatic fill once, by itself, when the visitor preview opens: a `RacePlannerPageContent` effect (the `pendingNewPlanFill` state, see "New plan opens result first" below) waits until the course segments and the product list exist, then calls `handleAutomaticFill()` with no options, and only when no supply exists yet (departure and every aid station empty), so a draft the visitor already filled is never overwritten. It is the same carryover-based fill as everywhere else, with the default candidate pool: organizer ravito products stay out (the opt-in `useOrganizerProducts` is not set) and no organizer products are loaded for a visitor. Result: the departure and the first aid station arrive pre-filled for the visitor's pace, the rest of the timeline is blurred behind the locked CTA, and the setup steps are folded after the plan (`PlanPrimaryContent` `setupAfterPlan`). The same effect now also serves new account plans (see below); it never runs on the load of an existing saved plan. The floating feedback bubble of the planner (bottom left, the only entry to its feedback form) was removed on the same day.

## Planner Carryover Rule

The current planner rule is cumulative across the race, not reset per aid station.

For each outgoing section, the simulator uses the checkpoint at the start of that section:

1. Add products picked up at that checkpoint to the runner's physical inventory. Personal/favorite products require `assistanceAllowed !== false`; organizer-sourced products are available at their own ravito even without crew assistance.
2. Subtract the next section's carb and sodium needs from the nutrition balance.
3. Consume whole product units from inventory until the cumulative carb/sodium deficit is covered, or until inventory cannot cover it.
4. Carry forward both remaining product units and any nutrient surplus created by whole-unit consumption.

Product units are indivisible. A gel, capsule, bar, drink mix serving (at the plan's powder dose, see "Powder dosing by weight"), or food item is either unconsumed or fully consumed. If a 25 g gel is consumed to cover a 20 g carb gap just before an aid station, the extra 5 g remains as positive nutrition balance for the next section. The runner may still pick up more inventory at the aid station, but the planner should not require another immediate gel if the nutrition balance already covers the outgoing section.

When a remaining deficit is smaller than one product unit, the simulator still consumes the best available product that contributes to that deficit. The resulting overshoot is intentional whole-unit surplus and must be reflected in coverage gauges.

Mobile ravito gauges display available carbs and sodium at the start of the outgoing segment, not only the units the simulator expects to consume on that segment. Extra products added manually stay in physical inventory for later sections, but the gauge value still increases because the runner is carrying them when leaving that checkpoint.

Gauge targets are resource-specific refill windows. At a checkpoint, carbs and sodium targets sum every outgoing section until the next checkpoint where `assistanceAllowed !== false`. Water targets sum every outgoing section until the next checkpoint where `waterRefill !== false`. These windows can differ: a station with water but no assistance resets only the water window, while carbs and sodium continue to accumulate until the next crew pickup point.

If an aid station has `assistanceAllowed === false`, the runner's crew cannot hand over personal carb/sodium products there. Auto-fill assigns personal top-up needed for the outgoing section to the most recent previous checkpoint where assistance is enabled, so the runner carries that inventory through the skipped aid station. When the web ravito-products option is enabled, auto-fill may first use official products available at that no-assistance ravito and then complete any remaining deficit from the previous assistance checkpoint.

`solidRefill` remains useful for official ravito service and shared recap context. In v1, mobile personal supplies are separate from official organizer products; a station can have official solid products while still being unavailable to the runner's crew.

Web implementation:

- `apps/web/components/race-planner/carryoverNutrition.ts` simulates whole-unit inventory and nutrition balance for timeline coverage.
- `apps/web/app/(planner)/race-planner/RacePlannerPageContent.tsx` uses the same carryover rule when auto-filling supplies.

Mobile implementation:

- `apps/mobile/components/plan-form/carryover.ts` simulates whole-unit inventory and nutrition balance for gauges.
- `apps/mobile/components/plan-form/usePlanSupplies.ts` uses the same carryover rule when auto-filling supplies.
- `apps/mobile/components/plan-form/AidStationCoveragePanel.tsx` presents the existing cumulative gauge result and deficit guidance; it receives computed metrics and does not introduce a second allocation path. Its wording and severity (`summarizeCoverage`: a metric is a deficit when it misses more than `getGaugeTolerance`; « Insuffisant » below a tolerant ratio of 0.82, « À ajuster » otherwise) live in `apps/mobile/lib/aidStationCoverage.ts`, which also gives each metric's tone and the collapsed card state (`resolveAidStationCardState`, `unprepared` until any product is distributed). They read the gauge metrics only.
- `apps/mobile/components/plan-form/AidStationProfileSegmentCard.tsx` and `aidStationPresentationHelpers.ts` isolate pace/profile presentation and formatting from the Ravitos/Chronologie/Allures view switcher. They receive already computed section data and must not introduce nutrition or hydration allocation logic.
- The locked mobile workspace shows the real departure station and first following section clearly. Later real nutrition/course cards remain visible while non-interactive and accessibility-hidden under Android's native radius-1.5 blur or iOS light-veil/opacity fallback; scrolling has no allocation or persistence effect. Visible sample edit/add/split actions and auto-fill route to the central paywall without mutating supplies. Pace, nutrition and auto-fill actions pass only a bounded presentation placement so paywall copy can be contextual; this value never enters nutrition calculation or persistence. During scroll, the full CTA card retains its title, description and button while centered; the inline slot remains invisible, non-interactive and accessibility-hidden, so there is exactly one actionable CTA and no scroll jump.
- The locked free recap does not expose aggregate carbohydrate/water estimates or product allocations. It must not invent product quantities or mutate nutrition data.
- Section duration presentation rounds the total minute value before splitting hours and minutes. This carries a rounded `60` minutes into the next hour, so values near 120 minutes render as `2h00`, never `1h60`.
- Numeric plan inputs use the app-wide iOS keyboard accessory so the runner can dismiss number/decimal keyboards without abandoning the editor or modal. The aid-station editor and the recap-time dialog additionally avoid the keyboard, remain scrollable on compact screens, preserve taps while it is visible, respect safe-area insets where needed, and expose modal titles, fields, service checkboxes, and close actions to VoiceOver.
- Mobile plan settings expose common water-capacity presets plus a non-negative custom decimal value in liters. Both controls update the same persisted `waterBagLiters` value and therefore feed the existing carryover, gauge, recap, and live calculations without a parallel hydration path. When the inline custom field receives focus, the single parent plan scroll reveals it above the keyboard after layout settles; this visibility behavior does not commit or recalculate a value by itself.
- Mobile plan gauges observe the operating-system Reduce Motion setting and skip their value transition when it is enabled. This alters only animation; gauge ratios, targets, colors, deficits, and allocation results remain identical.
- The mobile ravito view switcher is tab-only and renders one active view inside the form's single parent vertical scroll. It must not add horizontal paging or a nested vertical list. When pinned below the compact plan header, its three labeled tabs and icon-only auto-fill/add actions share one rounded floating row; both icon actions retain explicit accessibility labels and 44-point targets. When a tab is pressed, the parent scroll aligns the corresponding ravito below those compact controls. The fatigue slider still waits for deliberate horizontal movement before taking gesture ownership, and none of these presentation rules changes the selected fatigue formula, aid-station order, supplies, or saved planner shape.
- Mobile quantity steppers and modal close actions use accessible labels and at least 44-point touch targets where these controls were audited. These are interaction-surface changes only and do not change product quantities unless the runner activates the same increment/decrement action.
- Mobile auto-fill receives an explicit selection from the favorites sheet. Favorites start selected; an unchecked product is excluded. Selection is independent from the optional maximum quantity: selected products are unlimited by default and the runner can enable a global cap separately. Preview is disabled with no selection. Limits include supplies grouped onto previous assistance checkpoints for no-assistance sections. After a proposal is applied, the form totals each used product across the start and all ravitos and preselects those used products for the next iteration. Those values remain screen-memory convenience only and are not persisted into saved plan data. The optimizer favors less-used products over time and applies a small duplicate-unit penalty inside one section so similar products are varied when coverage remains acceptable. Auto-fill first returns a non-destructive preview with unit, product, pickup-point, changed-point, and worst-shortage totals; shortage copy names carbohydrates and sodium. Supplies change only after explicit application; the immediately preceding supplies remain available for a short undo. This preview/undo layer does not change allocation math.
- When an hourly carbohydrate, water or sodium target changes after products have already been distributed, mobile offers a non-blocking action that reopens the same selection/limit sheet. Existing supplies remain unchanged until a new preview is confirmed.
- Numeric plan inputs render a real zero rather than placeholder copy. Pace seconds therefore show `0` for a `6:00` pace and do not use a plausible non-zero placeholder.
- `apps/mobile/lib/planSummary.ts` builds the runner pack list, ravito checklist, native share text, and owner-only Livret timing reflection from stored plan values. It reuses the live-section timing model rather than introducing a separate nutrition allocation rule. Stored-plan normalization preserves the saved `fatigueLevel`, so cards, recaps, live mode, editor highlights, and the Livret feed the timing model with the same fatigue input. Recap totals explicitly add movement time and all intermediate-ravito pauses; the displayed average pace divides that same total by race distance. Checkpoint passages remain arrival times, so a ravito pause shifts later checkpoints and the finish without shifting arrival at that same ravito. These calculations use the exact section durations used by the plan highlights instead of the five-minute-rounded reminder timeline. The mobile recap screen reloads stored plan values when it regains focus after edits while preserving the departure time manually selected for that plan, then synchronizes the regenerated public snapshot behind its stable link.
- The mobile editor's dirty-state fingerprint includes its elevation profile as well as planner fields. If the profile selected for live section calculations differs from the stored profile, autosave must persist it before cards and recaps regenerate; a locally cached profile must never remain an invisible second timing source after the draft is marked saved.
- Mobile persists only intermediate ravitos. Start supplies remain in `startSupplies`; the editor injects its start and finish stations after hydration, so this storage normalization does not alter carryover calculations.

Water remains separate from product inventory. The planner carries forward remaining water capacity between sections; a station with `waterRefill === false` does not refill the bag, so the outgoing section starts with whatever water remains from the previous section.

## Free Training Live Rule

The mobile free training flow starts a temporary live session without creating or saving a `race_plans` row.

The runner chooses:

- hourly targets for carbs, water, and sodium;
- carried liquid capacity;
- carried products and quantities.

The setup UI may present hourly targets and liquid capacity in a collapsed summary by default, but the calculation must always use the current editable values.

Targets set to `0` are ignored. They do not reduce autonomy, do not generate reminders, and are not shown as active live levels. For active targets, the flow computes resource autonomy independently:

- water autonomy = one default hour before drinking is required, plus carried liquid capacity divided by water target; carried capacity may be `0`;
- carb autonomy = one default hour before eating is required, plus carried product carbs divided by carb target;
- sodium autonomy = one default hour before sodium intake is required, plus carried product sodium divided by sodium target.

If no water, carb, or sodium supply is carried and the matching target is active, mobile still creates a one-hour initial buffer and can remind the runner when intake becomes due. This buffer is an autonomy baseline, not a delay before consuming carried supplies: when water or products are carried, reminders are scheduled from the start of the live session using the normal live rhythm. The UI shows both the first shortage and the last active resource end. During live tracking, reminders continue only for resources with remaining inventory or the initial buffer. If water, carbs, or sodium run out before another resource, those reminders stop silently while the remaining active resources continue.

Liquid products (`drink_mix` and `electrolyte`) occupy carried water capacity. Mobile uses `DEFAULT_FLUID_PRODUCT_VOLUME_ML` (`500 ml`) per liquid product serving. A runner cannot start free training if the selected liquid products require more volume than the carried liquid capacity. Liquid product nutrients are consumed with the water reminders; they do not add extra water beyond the carried capacity.

The free training session uses the same in-memory live session store as race live mode, but passes prebuilt alert specs instead of section-derived plan alerts. Its runner-facing notification copy is French-accented (`Entraînement`) so titles, bodies, and section labels remain consistent.

`apps/mobile/app/(app)/training-live.tsx` owns session setup and orchestration. The active-session presentation (gauges, next alert, upcoming alerts, recent intake and stop action) lives in `apps/mobile/components/race/TrainingLiveSession.tsx`; it receives the already-computed live state and must not introduce a second nutrition calculation path.

## Legacy API Allocation Order

`allocateSegmentNutrition` uses this order:

1. Electrolytes first.
2. Carb sources proportionally.
3. Salt capsules last.

### Step 1: Electrolytes First

The algorithm filters products where `fuelType === "electrolyte"`.

It assumes one electrolyte serving covers 500 ml of water demand:

```ts
const quantity = Math.round(waterNeeded / 500);
```

It then subtracts the selected electrolyte product's carbs and sodium from the remaining needs.

This 500 ml value is hardcoded in `apps/web/lib/nutrition-planner.ts`.

### Step 2: Carb Sources Proportionally

The algorithm selects non-electrolyte, non-capsule products with more than 5 g carbs:

```ts
product.fuelType !== "electrolyte"
product.fuelType !== "capsule"
product.carbsGrams > 5
```

It weights the carb split by product carb density, then rounds quantities. This gives higher-carb products a larger share of the remaining carb target.

### Step 3: Salt Capsules Last

The algorithm selects capsule products where `fuelType === "capsule"` and `sodiumMg > 0`.

Capsules fill residual sodium, but are capped at roughly 40% of total sodium need:

```ts
const capsuleCap = Math.ceil((sodiumNeeded * 0.4) / saltProduct.sodiumMg);
```

This prevents salt capsules from becoming the dominant sodium source when electrolyte products should cover most sodium.

## Legacy Path

`computeAidStationNutrition` has a legacy branch when sodium and water targets are not supplied. That branch:

- sorts aid stations by distance;
- splits carbs across selected products using simple weights;
- rounds quantities upward with `Math.ceil`.

Prefer the target-aware path for new work.

## Why `products` Has No `water_ml` Column

The database stores intrinsic product nutrition only:

- calories;
- carbs;
- sodium;
- protein;
- fat;
- fuel type.

Water is plan context, not product nutrition. A runner's water need depends on segment duration, target intake, carried capacity, refill availability, and electrolyte serving assumptions. Current API mappings set the client-side `waterMl` field to `0`, and the electrolyte water assumption is hardcoded in the algorithm.

Do not add `water_ml` to `products` unless the business rule changes from "water demand is segment context" to "a product intrinsically supplies water."

## Product Types

Fuel types are defined by the `public.fuel_type` enum and app types:

- `gel`
- `drink_mix`
- `electrolyte`
- `capsule`
- `bar`
- `real_food`
- `other`

## Gotchas

- Course terrain (2026-11-26, lot 2): `PlanForm` (`catalogRaceId`) and `AidStationsSectionV3` (`courseTerrainSegments`) only display an OpenStreetMap terrain band and class split in the Chronologie section cards of a plan linked to a catalog race; terrain is not an input of pacing, ETA or nutrition allocation.
- The new-plan automatic fill is one-shot (`pendingNewPlanFill`, armed by `openNewPlanResultFirst` and cleared once the fill runs or is skipped): do not turn it into a reactive effect, or it would overwrite what the runner edits, and do not arm it from a plain plan load. Locale changes in the premium modal copy (2026-11-23) touch no allocation rule.
- Web carbohydrate-calculator sliders expose explicit accessible names and unit-bearing value text. The planner fatigue range keeps its existing calculation and adds only a spoken qualitative value; these accessibility attributes must not alter estimate inputs or allocation math.

- Nutrition filter chips now reuse the shared mobile filter geometry, brand rows vertically center their text block, missing brand images use an initial, and text-bearing product counts use the sans font. None of these presentation choices changes grouping, favorites, nutrients or allocation.

- Guided Plan onboarding uses the ordinary Nutrition favorites surface before standard plan creation. It does not introduce a second product-allocation algorithm or require a favorite before continuing.
- The guest account sheet shown before any guest plan creation runs before plan seeding (a guest `plan/new` stops once the race name is loaded, without reading profile defaults, elevation or aid stations) and does not alter nutrition defaults, catalog hydration, or allocation behavior.

- Official organizer ravito-product overlays are available only when the source edition is Pro. A downgrade removes the live overlay without rewriting the runner's stored plan snapshot.

- Planner UI product coverage is cumulative. Do not compute carbs/sodium coverage from only the products assigned to the current aid station.
- Keep the quick calculator duration/tolerance interpolation independent from the full planner allocation. Changing its duration guideposts or tolerance mapping must update its tests and this documentation.
- Keep distance, elevation, elite comparison selection, loading animation, and share parameters out of the carbohydrate estimate. Only duration and digestive tolerance may affect that result.
- Product quantities are whole units for consumption. Fractional product inventory must not be consumed as a fractional gel/bar/capsule.
- A product that covers a small remaining carb or sodium deficit must still count even if it overshoots; do not discard it because of an overshoot penalty.
- Mobile gauge values must use available carried inventory, not only consumed inventory, so manual oversupply remains visible.
- Mobile gauge targets must follow resource refill windows, not only the immediate next section; water and solid windows are independent.
- Keep locked-workspace nutrition numbers limited to genuine aggregate section needs. Never fabricate product allocations behind a blur, mount disabled paid controls under the overlay, or feed placeholders back into carryover, auto-fill or persistence.
- Nutrient surplus from a consumed whole unit carries forward; it is not discarded at aid stations.
- Mobile auto-fill product stock limits are global for one calculation, not per ravito. Keep the planned-unit counter and optimizer caps in sync so a limited product cannot be allocated by both the fluid/carb pass and the sodium top-up pass.
- A manually created or generated mobile ravito may assume water availability, but must not assume official solid food or crew assistance. Those two services require explicit runner confirmation.
- Keep mobile auto-fill calculation and application separate: opening or dismissing its preview must never overwrite existing supplies, and applying a proposal must retain the previous supplies for the short undo window.
- Free training ignores targets set to `0`; do not treat them as zero-minute blockers.
- Free training gives active water, carb, and sodium targets a default one-hour buffer even when no matching supply is carried.
- The free training one-hour buffer must not postpone reminders for water or products that are actually carried.
- Free training liquid products consume carried liquid capacity; do not count electrolytes or drink mix as volume in addition to water.
- In Ma nutrition, a runner can edit or delete only the products they created; an official product is read-only for everyone but admins, and the « Favoris utilisateurs » count is shown to admins only. A product deleted by its creator leaves the catalogue but stays in the favorites, plan picker and auto-fill pool of the other runners who had it as a favorite.
- Verified/official product badges have no effect on nutrition math. They are derived from `products.is_official`, use the custom verified icon asset on product images in catalog and plan pickers, tint official mobile brand header names with the light brand green, and let a taller collapsed brand header reuse the first available official product image as its larger visual identifier. The tag icon remains the fallback when no official image exists; neither path changes allocation order or nutrition math.
- Organizer ravito suggestions are presentation, explicit-selection, and web opt-in auto-fill data. For plans with `race_id`, suggestions are refreshed from the source race on `/api/plans` GET and the stored JSON is only a fallback snapshot. Do not let non-live organizer products enter the default auto-fill pool; only include them when the runner has favorited/selected them or has enabled the ravito-products auto-fill option. Persist selected official ravito products with `source: "organizer"` so no-assistance filtering removes personal supplies without removing products offered by the race.
- Mobile nutrition catalog grouping and brand collapse are presentation only. They must not change allocation order, product eligibility, or nutrition math.
- Mobile Nutrition loading, retry, pull-to-refresh, and filtered empty states are presentation/data-retrieval behavior only. Refresh reloads products and favorites together and must not run allocation, change product eligibility, or mutate plan supplies.
- Keep custom-product brand suggestions derived from explicit `products.brand` values. Do not persist inferred catalog group labels such as `Autres marques` as a product brand.
- Mobile plan recap/share should derive from the same saved supplies and live-section timing used by the planner/live screen. Public crew links may persist that derived recap as a bounded `plan_share_links.snapshot`, but the snapshot must not feed back into nutrition allocation. No-assistance checkpoints should stay visually muted in recaps and should not display a product handoff block.
- Five-minute reminder scheduling is presentation/runtime rounding, not the displayed race-duration contract. Do not use rounded reminder section boundaries for recap totals or checkpoint passage times.
- Mobile favorite toggles are presentation only. Product rows reuse the Courses heart vocabulary in a compact trailing action: inactive hearts use the light brand surface and active hearts use the filled brand circle. Carbohydrates, sodium, and calories remain visible together on one compact line whenever those values exist, including for favorite products.
- Collapsed mobile brand headers depend on the same catalog row builder as virtualization; keep verified-header metadata in that single builder when resolving merges.
- The mobile Mon plan surface starts directly with the Ravitos/Chronologie/Allures controls. Do not restore a redundant `Ravitaillements` heading above them.
- Keep numeric planner modals keyboard-aware, scrollable, and modal for VoiceOver. Closing the keyboard, dragging the scroll view, or dismissing a sheet must not trigger auto-fill, save a station, or mutate nutrition targets.
- Keep Reduce Motion handling outside nutrition math. A reduced-motion gauge must jump to the same computed ratio that the animated path would reach.
- Keep Ravitos/Chronologie/Allures navigation tab-only, preserve the single parent vertical scroll, and keep slider gesture capture horizontal-intent-only so ordinary screen scrolling remains usable.
- Admin-only favorite usage shown in the mobile product detail modal is operational metadata. It must not influence allocation order, product eligibility, or per-unit nutrition values.
- Harmonized official product display names must not change the underlying nutrition math. Allocation still depends on `fuel_type`, carbs, sodium, and quantity, not on the display label shown to runners.
- Page-translation contracts are derived from the French dictionary: `apps/web/locales/types.ts` is `typeof fr` plus a few named branches, so a text (including admin catalog actions such as direct GPX download) is declared by writing it in `fr.ts` and `en.ts`, never by hand in `types.ts`. A key missing from `en.ts` breaks `next build` before planner or catalog pages compile. The shared locale files also contain non-nutrition and SEO copy, including partner and `/links` page descriptions; keep the French and English Google Play/App Store CTAs aligned when replacing a campaign such as the retired beta waitlist. The account pages copy (`auth.shared` cross links and `auth.callback`, 2026-11-23) the nutrition list copy (`productSettings` eyebrow, filters, favorites count, « show more », placeholders) and the profile copy (`profile.eyebrow`, `profile.premiumModal.unavailable`) live there too; they have no effect on nutrition computation, product favorites or the allocation. The planner race picker copy (`racePlanner.raceCatalog`, including `quickFilters` and the `{count}` placeholder of `resultsCount`) lives there too and has no effect on nutrition computation.
- The shared locale files also define the Admin partner-link copy. Those labels are configuration-only and must not alter product eligibility, allocation, or the older product-specific `affiliate_offers` behavior.
- `Math.round(waterNeeded / 500)` can produce `0` electrolyte servings for low water demand.
- Carb allocation uses product carbs as weights; products with `carbs_g <= 5` are excluded from carb-source allocation.
- Sodium from electrolytes and carb products is subtracted before capsule allocation.
- If product routes omit sodium in a select, sodium allocation can undercount. Check route selects when changing nutrition behavior.
- Do not document `water_ml` as a product schema field.
- The intake chronology has one implementation (`packages/shared/src/plan-timeline/`). Never re-implement it in a web component or a mobile screen; change the shared engine and update the mobile golden snapshots deliberately (`npx vitest run lib/continuousNutrition.test.ts -u` in `apps/mobile`), knowing a merge ships it to mobile as an OTA.
- The plan-timeline files must stay pure (no React, React Native, DOM, Node or network import): Expo bundles them through relative imports.
- Web plan gauges (« bande cible ») must keep deriving tone and range from `getPlanStatus` / `buildGaugeRanges`; do not re-derive status from colours or add a second threshold in the presentation, and flag water capacity shortfalls through `helperIsWarning`.

## Intake chronology engine, shared web + mobile (2026-11-23)

The « Chronologie » (what the runner consumes, and when, section by section) is computed by one engine in `packages/shared/src/plan-timeline/`, exported from `@trailplanner/shared` and used by both apps:

- `continuous-nutrition.ts` (moved from `apps/mobile/lib/continuousNutrition.ts`): `buildContinuousSections` (sections on a five-minute grid, carried water per section, supplies only where assistance is allowed), `buildContinuousIntakeTimeline` (whole-unit solids picked when the cumulative carb deficit reaches `max(target/4, 16 g)` or after 30 min, first solid not before 20 min and at least 15 min apart; drink sips every 10 min of about 140 ml, one active drink mix diluted in at most half the carried water; water/solid events closer than 4 min merged), `buildSectionTimelineFromContinuous`, `buildSuggestedSolidIntakePlan`, water-only reminder intervals.
- `presentation.ts`: `compactPlanTimeline` (moved from `apps/mobile/lib/planTimelinePresentation.ts`), the Lot 8 plain-water compaction below.
- `plan-values.ts`: `buildInitialPlanValues` / `injectSystemStations` / `normalizeSupplies` / `cloneSectionSegments` (moved from `apps/mobile/components/plan-form/helpers.ts`): explicit Départ / Arrivée stations, refill and assistance flags defaulting to true, no supplies at a no-assistance station, clamped fatigue.
- `types.ts`: the plan-form contracts (`PlanFormValues`, `PlanProduct`, `IntakeTimelineItem`, station ids, fluid constants, `DEFAULT_PLAN_VALUES`) moved from `apps/mobile/components/plan-form/contracts.ts`.

Mobile keeps its former module paths as re-exports, so the editor, live race mode, recap and onboarding demo behave identically; `apps/mobile/lib/continuousNutrition.test.ts` pins the engine output with golden snapshots. The mobile fallback `buildSectionIntakeTimelineV2` (`components/plan-form/metrics.ts`) stays mobile-side: it only covers a section the debounced continuous timeline has not produced yet, a case the web adapter cannot hit because it iterates the engine's own sections.

Web adapter: `apps/web/lib/plan-chronology.ts` `buildPlanChronology({ values, elevationProfile, products, startName, finishName })` maps web planner values through `buildInitialPlanValues` (the same normalization as mobile `normalizeStoredPlanValues`; `sectionSegments` falls back to `segments`), web catalogue products onto the engine's product shape, then returns per section `{ key, fromName, toName, startMinute, durationMin, distanceKm, dPlus, dMinus, events }`. Events are compacted with `compactPlanTimeline`, `minute` is counted from the race start, and `kind` is `carbs` when carbs > 0, `sodium` for sodium without water, `water` for water without sodium, otherwise `mixed` (e.g. an electrolyte drink). It is pure and SSR-safe, and adds no second calculation path: `plan-chronology.test.ts` asserts it returns exactly the engine output.

## Web chronology re-timing (2026-11-23)

The web plan has three views (Ravitos / Allures / Chronologie) like mobile. The Chronologie is `ChronologyView` fed by `buildPlanChronology` (shared engine, above), and the page (`RacePlannerPageContent.tsx`) then runs `alignChronologyToSections(sections, windows)` from `apps/web/lib/plan-chronology.ts`. The engine does not know the web per-section pace overrides or pauses, so each section takes the web window of the matching timeline segment (`startMinute = max(0, etaMinutes - segmentMinutes)`, `durationMin = segmentMinutes`, `fromName = from`, `toName = checkpoint`; the segment ETA already includes earlier pauses) and its events keep their relative position inside the section: `minute = round(window.start + max(0, event.minute - section.start) * window.duration / section.duration)` (ratio 1 when the engine duration is 0; a section without a window is left as is). Passage times and names therefore agree across the three views. The page wraps the build in try/catch and passes an empty chronology on error; `PlanPrimaryContent` forwards `renderChronology` and `raceName`. In the free preview the Chronologie blurs from section 2 (`lockedFromIndex`). No allocation, carryover or target rule changed. Section elevation charts in the Allures view name their ends after the two aid stations of the section (`ElevationProfileChart` / `SubSectionElevationChart` `startLabel` / `finishLabel`), and split-part charts after their kilometres, instead of « Départ » / « Arrivée » (2026-11-23, display only).

Completeness (`« Plan prêt : N tronçons sur M dans la cible »`, `PlanHeroStats`): `computeCompleteness` is fed the planned amounts and the `getPlanStatus` tones used by the gauges, so band and gauges cannot disagree. A section counts on target when carbs and sodium are `success` and water is `success` or `neutral`.

Gauge display (`NutritionCard`): the single solid bar is the planned amount (forest on target, amber / danger outside); the target window `buildGaugeRanges` returns is drawn as a dashed outline, never a fill, with a tick on the exact target. The line reads « Glucides 180 g / 103 g », then « +77 g » and « Cible 103 g » (or the water-capacity helper, still flagged by `helperIsWarning`). Presentation only: `getPlanStatus` still decides the tone.

## Lot 8 presentation

The recap shows combined carbohydrate/sodium totals and a rounded ten-minute drinking rhythm. The editor chronology keeps product intakes and emits a plain-water row only when the rounded 10 ml quantity changes (`compactPlanTimeline`, shared with the web Chronologie). This compaction is presentation-only and does not alter allocation totals, reminders, or saved plan values. All-uppercase product labels receive display-only normal casing with known acronym preservation.

Trail signature (2026-11-09): after a standard plan creation, `plan/new` opens the editor with a one-use `created=1` route parameter that only triggers the summit celebration overlay. It does not change seeding, allocation, persistence or any nutrition calculation.

Trail signature iteration (2026-11-11): runner presentation only. In-page RaceBook Course, Profile and plan view selectors become trail tabs, map/transport links and the catalog format RaceBook action become signpost buttons, catalog format distance/D+ read as cotes, tab-bar blazes move to the left of the selected icon, the hero contours are lightened and the elevation profile gains a decorative summit flag and iso-line echo. No query, row, payload, navigation target or analytics event changes. The plan Ravitos/Allures/Chronologie selector keeps the same view modes; no nutrition calculation changes.

The consolidated development OTA may deliver these themed nutrition controls together with followed-plan and Supporter Guide work, but neither surface may change allocation inputs, reminder timing, product selection, or persisted planner values.


## Mobile presentation

Plan and product numeric inputs (`NumberInput`, plan basics, aid-station editor, product creation and detail, live-training targets, plan creation profile) are themed `Field`s with their unit shown as a cote (g/h, ml/h, mg/h, km, min, kg); parsing, validation and the nutrition computations are unchanged.

Plan-form pace-type (Allure / Vitesse) and product-sort selectors use `TrailTabs`; save, preview and apply actions use `ActionButton`. The nutrition product favourite is a forest `HeartMark` watch button (no star), product deletion is `destructive-outline`, and the verified brand badge is a success `StatusPill`. Computations are unchanged.

Nutrition screens changed visually only: shared sheet headers, accordion bornes with product counts, and the live-training settings accordion. Nutrition logic is unchanged.

The plan workspace bottom bar has a fourth « Nutrition » tab next to Mon plan, Récap and Paramètres. It is a shortcut, not a workspace view: it saves the current draft and pushes the existing Nutrition screen (product favourites), whose back action returns to the plan.

In the plan Ravitos view, auto-fill is the primary `ActionButton` (a secondary ticket with a lock in preview mode, where « Débloquer mon plan » holds the plate), and coverage states (À préparer / OK / À ajuster / Insuffisant) use `StatusPill` (info / success / warning / danger); computations are unchanged.

<!-- NEEDS REVIEW: 2026-11-30 — Mon plan polish lot: only the mobile Ravitos presentation paragraphs and the coverage-panel bullet were re-checked; the allocation sections were not re-read. -->
Mon plan polish (2026-11-30, presentation only): Ravitos cards keep the white card surface; the former gauge-coloured card tint (`getCollapsedTint`) and the tinted coverage frames are gone. State is told by the wristband and coverage title, reinforced by a leading-edge blaze (brand / warning / danger). While nothing is distributed (`prepared` false) a card shows only « À préparer » (no per-card « Répartis tes produits automatiquement », the « Préparer ma nutrition » block says it once) and its rings are neutral tracks. Collapsed rings carry their metric name; when prepared, an off-target metric (same deficit rule as the wristband) has its name bold in the status text colour. The plate's visible label is « Répartir mes produits » / « Premium · Répartir mes produits » with the full sentence as accessibility label. Targets, tolerances, gauge ratios and auto-fill are unchanged.

## Related Docs

- [Products Table](../02-database/tables/products.md)
- [Pacing Algorithm](pacing-algorithm.md)
- [Plan Storage](plan-storage.md)
- [Organizer Race Management](organizer-race-management.md)
- [Add New Table](../06-workflows/add-new-table.md)

## Plan editor presentation

Official aid-station distance, name, type, and services remain read-only in the mobile editor and are now visibly marked as such with an accessibility explanation. Localized decimal parsing and shared one-decimal distance display affect input/presentation only; they do not change pacing, carbohydrate, sodium, or hydration calculations.

The web runner now presents a true no-course empty state and restores selected saved plans through `planId`; these journey changes do not calculate a fictitious estimate and do not alter nutrition formulas.

Admin i18n (2026-11-22): `admin.growth.title` is now « Croissance » / « Growth » (tab label); no nutrition rule changed.
## Funnel analytics touch (2026-11-22)

The web runner funnel instrumentation (analytics events only) touched `RacePlannerPageContent.tsx`: the planner upgrade modal emits `premium checkout started` and `QuickRaceEstimate` remembers the source race. No data contract, RLS rule or business rule described here changed. Web runner funnel analytics (2026-11-22): see [analytics.md](../05-integrations/analytics.md#web-runner-funnel-2026-11-22).

## Visitor unlock CTA touch (2026-11-23)

`RacePlannerPageContent.tsx` now offers « Débloquer mon plan complet » as the visitor preview's primary action (free save kept as a secondary link) and may redirect the new, still-locked plan to `/premium?planId=…` after sign-up. Needs, carryover, candidate pool and the one-shot visitor automatic fill are unchanged; the locked section stays inert and the unlock CTA does not trigger a fill.

## Race plan visual redesign touch (2026-11-23)

The web plan timeline (`ActionPlan.tsx`, `PlanPrimaryContent.tsx`) and `RacePlannerPageContent.tsx` are restyled; no allocation, carryover, target or status rule changed. Gauge semantics are the same: `getPlanStatus` and `buildGaugeRanges` still decide the tone and the target range from the cumulative carbs, sodium and water. They were first displayed as a « bande cible » (olive target zone, fill bar, written status pill); that look was superseded the same day by the position / window gauge described in [Web chronology re-timing](#web-chronology-re-timing-2026-11-23) (dashed target outline, one solid planned-amount bar, « +77 g » / « Cible 103 g »). A water capacity shortfall is flagged by an explicit `helperIsWarning` field rather than by guessing from the colour. Distances, litres and gel counts use locale number formatting (« 11,0 km », « 3,0 L », « 9,6 »). Presentation language: [Design Components](../07-design-system/components.md#race-plan-web-2026-11-23).

## Course weather touch (2026-11-23)

The race planner mounts `CoursePlanWeather` (display-only forecast weather at each planned passage, read from the plan segments, never written back) through a `weatherContent` slot of `PlanPrimaryContent`. It adds no plan, nutrition or pacing logic and no data model change. See [Design Components](../07-design-system/components.md) "Course weather".

## Course terrain is display-only (2026-11-26)

The terrain band shown under the planner elevation profile (`CourseProfileSection` slot) never feeds pacing or nutrition; nothing in this algorithm reads it.

Plan creation route (2026-11-29): `plan/new` accepts an optional `catalogEventId` param only to know which catalog event sheet to reopen when a guest leaves the account wall; it is not stored and does not change how plans are created or saved.

## New plan opens result first (2026-11-30)

The visitor-only automatic fill generalizes to every brand-new plan of the web planner. `openNewPlanResultFirst(planId)` (`RacePlannerPageContent.tsx`) arms `pendingNewPlanFill` (`{ planId: string | null }`) and folds the three setup steps (Profil de course / Allure & nutrition / Cibles nutritionnelles), so the plan opens on its result. It is called for an account plan newly created from the catalog (`handleUseCatalogRace` returns its id only when `POST /api/plans/from-catalog` answers `created: true`; re-picking a race the runner already has a plan for reopens that plan without a fill; also after the `?catalogRaceId=` return from sign-up), for a GPX imported while no saved plan is open, and for the visitor preview. An effect then runs the existing `handleAutomaticFill()` once (default pool: favourites first, organizer products not forced) when the open plan id equals the pending id, segments exist, `fuelLoadStatus === "ready"`, the product list is non-empty and, for a non-anonymous account, the runner profile (favourites) has loaded. It never fills a plan that already has start or aid-station supplies, nor one whose local draft was restored (adopted visitor preview after sign-up). Needs, carryover and allocation are unchanged. The fill marks the form dirty, so the plan row is only updated when the runner saves; on a free plan row `sanitize_runner_free_plan` still strips the supplies, which then live in the local draft until unlock (as for a manual fill). No auto-save was added.

`plan-sanitizers.ts` gains the pure `resolveLoadedAidStations` (see [plan-storage.md](./plan-storage.md)); it changes no nutrition rule.

Brand promo codes (2026-12-08): the « % » badges, brand links and promo prompts of the product catalogs (`NutritionContent.tsx`, `ProductDetailModal.tsx`, the `productSettings.promo` locale keys) are presentation only. They change no product value, no favorite and no allocation rule. See [brand_promo_codes](../02-database/tables/brand-promo-codes.md).

Product catalogue grid (2026-12-13): `/settings` becomes a filterable card grid (`apps/web/app/settings/_components/`) with new `productSettings.catalog` and `productSettings.selectionBar` locale keys. Selecting a card still goes through the same `handleToggle` (local selection via `useProductSelection`, profile `favoriteProductIds` sync when signed in, rollback on failure), so the products the planner allocates from are unchanged.

Visitor planner catalog course (2026-12-21): the guest planner loads `GET /api/race-catalog/[id]/course` (distance, D+, elevation profile and waypoint aid stations parsed server-side, no coordinates) instead of the raw GPX; the raw `GET /api/race-catalog/[id]/gpx` answers 404 unless `organizer_details.gpxDisplay.allowDownload` is `true`. `POST /api/plans/from-catalog` is unchanged (it now imports `mapWaypointsToAidStations` from `lib/race-gpx-course.ts`).

Shared tool components (2026-12-27): the presets, the waiting card and the runner icon of `CarbCalculator.tsx` moved to `apps/web/components/tools/`, shared with the trail time calculator. Same markup and texts, on the page and in the widget; the estimate is unchanged.

Public tools navigation (2026-12-27): `locales/fr.ts` and `locales/en.ts` gain only `navigation.tools` (« Outils » / « Tools »). No change to this document's subject.

## Plans of races without a GPX (2026-12-27)

<!-- NEEDS REVIEW: 2026-12-27 — this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

Section durations, hence carbs, water and sodium targets, now count the climb and the descent when a plan has no elevation profile (see [Pacing Algorithm](pacing-algorithm.md#plans-of-races-without-a-gpx-2026-12-27)). Targets per hour, tolerance bands, products and intake spacing are unchanged. On mobile, existing plans without a profile become about 10 % longer, so their totals grow in the same proportion; the golden snapshots of `continuousNutrition.test.ts` were updated for the two cases without a profile only. `alignChronologyToSections` also takes the D+ and D− of the web sections, so « Chronologie » shows the same figures as the two other views, with « ≈ » when they are estimated (`isElevationEstimated`).

## Carb calculator page (2026-12-27)

<!-- NEEDS REVIEW: 2026-12-27 — this section and « Quick Carb Calculator » were checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

The explanations around the public tool are described in [Quick Carb Calculator](#quick-carb-calculator). `estimateCarbs`, its duration range, the presets and the equivalents are unchanged, on the page and in the widget.



## Passage clock rounding (2026-12-28)

<!-- NEEDS REVIEW: 2026-12-28 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

`formatCheckpointTime` (`apps/mobile/lib/planSummary.ts`) rounds a passage to the nearest minute before writing its clock, as the elapsed time and `formatPersonalPassageClock` of the Livret already do. The same passage therefore has the same clock in the plan and in the Livret coureur (it could differ by one minute). No duration or nutrition calculation changes.

## Aid stations of a catalog plan (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

Since 2026-12-29 `/api/plans/from-catalog` writes the aid stations of a new plan only in `race_plans.planner_values.aidStations`. The copy it also wrote to `plan_aid_stations` was never read back; the table is retired ([plan_aid_stations](../02-database/tables/plan-aid-stations.md)). The computed needs already read `planner_values`, so no result changes.

Ma nutrition tab (2026-12-31): the mobile Nutrition screen is a root tab with two views, « Mes produits » (favorites) and « Catalogue ». Presentation only: favorites, targets and intake computations are unchanged. See [Mobile app](../01-architecture/mobile-app.md#ma-nutrition-tab-2026-12-31).

Promo codes in the planner (2026-12-31): the product picker and product detail dialog of `ActionPlan.tsx` show a partner brand promo code when one is live ([brand_promo_codes](../02-database/tables/brand-promo-codes.md)); `locales/fr.ts` / `en.ts` only change the partners page copy (founder bio, app screens). No change to quantities, calculations or this document's rules.

« À emporter » (2026-12-31): the mobile automatic fill moved unchanged from `usePlanSupplies` to `lib/distributeProducts.ts` (`distributeFavoriteProducts`), called by three places: the « Répartir mes produits » button, the sample of a locked plan and the totals of the Nutrition tab. The sample and the totals use the favorites without per-product limits. Values of a plan not created yet come from `lib/defaultPlanValues.ts`, shared with `plan/new.tsx`. Targets, carryover and allocation rules are unchanged. See [Mobile app](../01-architecture/mobile-app.md#à-emporter-2026-12-31).
