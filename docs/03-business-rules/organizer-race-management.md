---
# Courses date scrubber (2026-12-29): the mobile catalog list gains a date handle on its right edge (`CatalogDateScrubber`) and computed row heights; visibility, order and Livret badge rules unchanged.
# Targeted public cache (2026-12-28): organizer saves always purge the race, edition and event caches, and the public lists only when what they show changed; see public-race-discovery.md « Targeted cache purge ».
title: Organizer Race Management
# RaceBook request (2026-12-28): when no upcoming format has a published RaceBook, a runner can open a prefilled mail to the organizer from the mobile event sheet (see mobile-app.md); publication rules are unchanged.
# Supporter Guide structured access (2026-12-21): `SupporterGuidePayload.practical.access[]` gains optional `parkings` and `shuttleLines` (`SupporterGuideParking`, `SupporterGuideShuttleLine` in @trailplanner/shared, schemaVersion still 1, free text kept for older clients), built by `apps/web/lib/supporter-guide.ts` with the RaceBook rules (format list wins over the event list, hidden when the format switches the section off); the Livret supporter « Pratique » tab (web `SupporterGuideView.tsx`, mobile `courses/supporter-guide/[raceId].tsx` via `buildGuideAccessPresentation`) shows one block per parking and shuttle line like the RaceBook; no migration.
# Structured access display (2026-12-21): the RaceBook Accès sheet and the web Livret « Venir sur place » now render each structured parking (`access.parkings[]`) and shuttle line (`access.shuttleLines[]`) as its own block (address, capacity, free/paid, days, times incl. a lone start or end time, frequency, note, labelled Maps / booking buttons) instead of one flattened text line with raw Maps URLs; helpers `apps/mobile/lib/racebookAccessFormat.ts` and `apps/web/lib/livret-access-format.ts`; legacy free text unchanged; no schema, contract or analytics change.
scope: business-rule

# Powder dosing (2026-12-08): the planner reads products at the plan's powder doses (planner_values.powderDoses); no change to this document's subject.
last_verified: 2026-12-21
# « Près de moi » catalogue search (2026-12-27): `/api/location-search` gains `kind=town` for the public catalogue; the default (`kind=place`) used by the organizer address fields keeps its providers, ranking and payload.
# Favorite analytics (2026-12-17): mobile `race favorite updated` now also sends the catalog `event_name`; no read, schema or RLS change.
# Organizer field search (2026-12-17): the organizer dashboard gains « Rechercher un paramètre » (button atop the section navigation, Ctrl+K / ⌘K, the shared CommandPalette) that opens the right tab and module after the usual background save, then scrolls to, focuses and highlights the field; editor field wrappers carry `data-organizer-field` anchors (dashboard/field-anchor.ts, field-search-index.ts, field-search-reveal.ts); no data, table, RLS or contract change.
# Draft-restored toast (2026-12-15): the web planner « Brouillon non sauvegardé restauré » toast now closes after 8 s, sits bottom-right instead of over the header, and « Annuler » discards the draft instead of restoring it again; no change to this document's subject.
# Product images (2026-12-13): product thumbnails (planner product table and detail, organizer ravito product picker) render through `ProductImage`, which falls back to the fuel-type icon and brand initial when an image is missing or broken; presentation only, no change to this document's subject.
# Guided estimate journey (2026-12-08): the visitor estimate gains a 4-step thread (EstimateJourney) and step-by-step screens with journey-* animations; no change to this document's subject.
# Supporter onboarding (2026-11-18): the mobile guided catalog gains a `supporter` mode over the same public event list; no read, table or RLS change here (the only schema change is `user_profiles.supporter_onboarding_status`).
# Inbox push badge (2026-11-18): apps/web/lib/push.ts adds an iOS badge only to admin inbox pushes (unread user_notifications count); race event update pushes, schema and RLS are unchanged.
# Livret supporter private preview (2026-11-18): an active organizer opens the private Livret supporter (catalog entry, app screen and web page send the session token); runners still need a public format.
# Organizer offers comparison (2026-12-08): /organisateurs shows the offers as one comparison table instead of three cards; no change to this document's subject.
# Organizer hero note (2026-11-16): /organisateurs now presents the Livret coureur and the Livret supporter side by side (hero cards, illustrative supporter preview, metadata title); presentation only, no data, analytics event or offer change.
# Assisted legacy conversion (2026-11-15): historical blocks offer schema-specific, field-by-field proposals with explicit Apply/Ignore and no automatic write.
# Structured runner-info phase (2026-11-15): additive start-area, briefing and key-rule objects coexist with historical strings for old mobile compatibility; equipment control checkpoints and short notes are optional runner guidance.
# Structured bib phase (2026-11-15): required and third-party document kinds are optional JSON lists rendered as runner-facing guidance; historical free text remains visible as conversion source and no persisted runner checklist is introduced.
# Structured access phase (2026-11-15): optional parking and shuttle collections use geocoded locations, bounded notes and edition-day schedules; event inheritance and historical text fallbacks remain intact, while public pages expose summaries only.
# Structured station phase (2026-11-15): optional amenities, supporter access and maximum-stop metadata remain in organizer JSON; runner surfaces prefer them while preserving legacy notes, and planner pauses only warn when they exceed the organizer limit.
# Structured cutoff phase (2026-11-15): optional day offsets make overnight and multi-day aid-station/final cutoffs deterministic; missing offsets preserve the historical clock heuristic, and relay clock columns remain text normalized client-side.

ai_priority: high
# Organizer nav fixes (2026-11-17): Statistiques and Gérer les sections move into the header Actions menu, and sticky/clipping fixes keep the left-nav button and ⋯ menus on screen; presentation only, no data or contract change.
# Organizer layout (2026-11-13): wide desktop uses 240px navigation, a flexible editor, and a 300px contextual rail; below 1320px the rail follows the editor.
# Aid-station interaction (2026-11-13): timeline selection drives a single detail editor, active E/S/A badges only are shown, and deletion requires confirmation from the station action menu.
# Information editor (2026-11-13): social fields wrap without a nested module header, and required badges reflect existing validation rules only.
# Navigation/actions (2026-11-13): the selected subsection is the single strong state; deleting a format remains confirmed and is reached from its overflow menu.
# Dense module forms (2026-11-13): access can explicitly reuse the start location, equipment status stays directly editable, and sponsor logos link to their existing editor without changing persistence.
# Mobile finish (2026-11-13): compact gutters and collapsed Course media reduce initial height without changing form or completion rules.
# Regression guard (2026-11-13): source tests assert the wide workspace grid and the social auto-fit layout without a redundant nested title.
# Layout polish (2026-11-13): aid-station timeline/detail, format metrics row and equipment status action are presentation-only; save and publication rules are unchanged.
# Fill-flow pass (2026-11-13): ravito service toggles are editable again in the detail panel; Sponsors shows the add form before partner slots; legacy services status label is “Texte à convertir”. Data contracts unchanged.
# UX pass (2026-11-14): ravito type is exposed again as Ravito / Base de vie; equipment items added from the quick-add bar are prepended; status is a per-row switch. Persisted fields unchanged.
# Course timeline pass (2026-11-14): the Départ/ravitos editor shows one timeline filtered by Tout / Ravitos / Suivi / SAS / Relais; SAS sit right after Départ, each point kind has its own marker (ravito green dot, base de vie larger dot + badge, suivi blue ring + “Suivi” tag, relais violet diamond), aid/relay/finish rows show a clock cutoff chip or “Sans barrière”, the right panel follows the clicked point, the timeline is height-capped with its own scroll, and “Horaires et consignes” sits below the grid so the sticky timeline no longer overlaps it.
related_files:
  - apps/web/app/admin/_components/organizers/organizer-admin-model.ts
  - apps/web/app/admin/_components/organizers/useOrganizerAdminData.ts
  - apps/web/app/admin/_components/organizers/EditionDrawer.tsx
  - apps/web/app/admin/_components/organizers/EditionPackForm.tsx
  - apps/web/app/admin/_components/organizers/OrganizerRequestItems.tsx
  - apps/web/lib/racebook-publication-checks.ts
  - apps/web/lib/racebook-publication-checks.test.ts
  - apps/web/app/organizer/_components/dashboard/publication-review.tsx
  - apps/web/app/organizer/_components/dashboard/partner-slots-editor.tsx
  - apps/web/app/organizer/_components/dashboard/form-kit/index.tsx
  - supabase/migrations/20260907160043_add_structured_racebook_content.sql
  - supabase/migrations/20260907170842_fix_structured_racebook_rls_dependencies.sql
  - supabase/migrations/20261029110000_add_plan_source_revisions.sql
  - supabase/tests/plan_source_revision_checks.sql
  - supabase/migrations/20260911114106_expose_private_formats_in_visible_catalog.sql
  - supabase/migrations/20260911120508_fix_single_format_publication_admin_check.sql
  - supabase/migrations/20260908093008_add_organizer_offer_modules_v2.sql
  - supabase/tests/organizer_racebook_module_settings_checks.sql
  - apps/web/lib/organizer-modules.ts
  - apps/web/lib/organizer-module-settings.ts
  - apps/web/lib/organizer-publication-tier.ts
  - apps/web/lib/organizer-publication-tier.test.ts
  - apps/web/app/api/organizer/editions/[id]/module-settings/route.ts
  - apps/web/lib/organizer-structured-content.ts
  - apps/web/app/organizer/_components/dashboard/structured-content-editors.tsx
  - apps/web/app/organizer/_components/dashboard/structured-content-editors.test.ts
  - apps/web/app/organizer/_components/dashboard/organizer-import-documents.ts
  - apps/web/app/organizer/_components/dashboard/organizer-import-documents.test.ts
  - apps/web/app/api/organizer/editions/[id]/services/route.ts
  - apps/web/app/api/organizer/races/[id]/start-waves/route.ts
  - apps/web/app/api/organizer/races/[id]/awards/route.ts
  - apps/web/components/ui/dialog.tsx
  - supabase/migrations/20260528120000_add_organizer_portal.sql
  - supabase/migrations/20260618120000_add_race_aid_station_service_flags.sql
  - supabase/migrations/20260618160000_add_organizer_dashboard_details.sql
  - supabase/migrations/20260629123858_add_race_event_favorites_and_updates.sql
  - supabase/migrations/20260820130930_add_format_targeted_race_updates.sql
  - supabase/migrations/20260720120000_add_race_edition_groups.sql
  - supabase/migrations/20260721110000_add_race_event_edition_requests.sql
  - supabase/migrations/20260804152041_add_race_event_editions.sql
  - supabase/migrations/20260729110000_add_race_event_publication_requests.sql
  - supabase/migrations/20260820135823_add_racebook_publication_control.sql
  - supabase/migrations/20260820164141_target_racebook_publication_requests.sql
  - supabase/migrations/20260826090000_allow_event_level_publication_requests.sql
  - supabase/migrations/20260824114439_add_organizer_import_sessions_and_drafts.sql
  - supabase/migrations/20260824152859_add_relay_course_points.sql
  - supabase/migrations/20260824164101_manage_organizer_edition_visibility_and_deletion.sql
  - supabase/migrations/20260824170652_restrict_delete_race_event_edition_rpc.sql
  - supabase/tests/organizer_import_sessions_checks.sql
  - apps/mobile/app/(app)/catalog.tsx
  - apps/mobile/components/race/RaceEventSummaryCard.tsx
  - apps/mobile/components/race/RacebookLeafletMap.tsx
  - apps/mobile/components/racebook/RacebookElevationProfile.tsx
  - apps/mobile/lib/racebookCourseVisuals.ts
  - apps/mobile/lib/racebookCourseVisuals.test.ts
  - apps/mobile/app/(app)/race/[id]/racebook.tsx
  - apps/mobile/components/racebook/RacebookAccessSection.tsx
  - apps/mobile/components/racebook/RacebookAidStationsSection.tsx
  - apps/mobile/components/racebook/RacebookBibSection.tsx
  - apps/mobile/components/racebook/RacebookGearSection.tsx
  - apps/mobile/components/racebook/RacebookServicesSection.tsx
  - apps/mobile/components/racebook/RacebookStructuredCourseSections.tsx
  - apps/mobile/lib/racebook.ts
  - apps/mobile/lib/fetchWithTimeout.ts
  - apps/mobile/lib/racebookSponsors.ts
  - apps/mobile/lib/racebookSponsorPresentation.ts
  - supabase/tests/organizer_rls_checks.sql
  - supabase/migrations/20260829115507_add_organizer_edition_offers.sql
  - supabase/migrations/20260829204139_ensure_race_event_editions_for_formats.sql
  - supabase/migrations/20260829204018_add_racebook_edition_sponsors.sql
  - supabase/migrations/20260924093224_add_racebook_sponsor_presentation_analytics.sql
  - supabase/migrations/20260907171043_add_racebook_edition_branding.sql
  - supabase/migrations/20260928192654_update_default_racebook_accent_color.sql
  - supabase/tests/racebook_branding_checks.sql
  - supabase/migrations/20260829204032_seed_trail_tst_sponsors.sql
  - supabase/tests/racebook_sponsors_checks.sql
  - supabase/tests/organizer_edition_entitlements_checks.sql
  - apps/web/lib/organizer-entitlements.ts
  - apps/web/app/api/organizer/publication-checkout/route.ts
  - apps/web/lib/organizer.ts
  - apps/web/lib/organizer-aid-station-products.ts
  - apps/web/lib/organizer-dashboard-details.ts
  - apps/web/lib/organizer-dashboard-details.test.ts
  - apps/web/lib/push.ts
  - apps/web/app/organisateurs/page.tsx
  - apps/web/app/organisateurs/organizer-structured-data.ts
  - apps/web/app/organisateurs/organizer-landing-page.tsx
  - apps/web/app/organisateurs/organizer-landing-page.test.ts
  - apps/web/lib/organizer-social-proof.ts
  - apps/web/lib/organizer-social-proof-server.ts
  - apps/web/app/admin/_components/AdminOrganizerSocialProofsTab.tsx
  - apps/web/app/admin/_components/AdminOrganizerSocialProofsTab.test.ts
  - apps/web/app/api/admin/organizer-social-proofs/route.ts
  - apps/web/app/api/admin/organizer-social-proofs/route.test.ts
  - supabase/migrations/20260930115641_add_organizer_social_proofs.sql
  - supabase/tests/organizer_social_proofs_checks.sql
  - apps/web/app/organizers/page.tsx
  - apps/web/lib/organizer-acquisition.ts
  - apps/web/lib/organizer-acquisition.test.ts
  - apps/web/app/organizer/page.tsx
  - apps/web/app/organizer/_components/OrganizerDashboard.tsx
  - apps/web/app/organizer/_components/dashboard/course-collections.ts
  - apps/web/app/organizer/_components/dashboard/use-edition-publication-states.ts
  - apps/web/app/organizer/_components/dashboard/use-organizer-session.ts
  - apps/web/app/organizer/_components/dashboard/website-import-dialog.tsx
  - apps/web/app/organizer/_components/organizer-dashboard-data-safety.test.ts
  - apps/web/lib/organizer-event-detail.ts
  - apps/web/app/organizer/_components/dashboard/types.ts
  - apps/web/app/organizer/_components/dashboard/constants.ts
  - apps/web/app/organizer/_components/dashboard/helpers.ts
  - apps/web/app/organizer/_components/dashboard/helpers.test.ts
  - apps/web/app/organizer/_components/dashboard/data-cache.ts
  - apps/web/app/organizer/_components/dashboard/data-cache.test.ts
  - apps/web/app/organizer/_components/dashboard/utf8-copy.test.ts
  - apps/web/app/organizer/_components/dashboard/website-import-review-details.tsx
  - apps/web/app/organizer/_components/dashboard/website-import-review-details.test.ts
  - apps/web/app/organizer/_components/dashboard/controls.tsx
  - apps/web/app/organizer/_components/dashboard/field-anchor.ts
  - apps/web/app/organizer/_components/dashboard/field-search-index.ts
  - apps/web/app/organizer/_components/dashboard/field-search-index.test.ts
  - apps/web/app/organizer/_components/dashboard/field-search-reveal.ts
  - apps/web/app/organizer/_components/dashboard/field-search-reveal.test.ts
  - apps/web/app/organizer/_components/dashboard/address-autocomplete-field.tsx
  - apps/web/app/organizer/_components/dashboard/shell.tsx
  - apps/web/app/organizer/_components/dashboard/event-format-editors.tsx
  - apps/web/components/gpx/GpxRouteMap.tsx
  - apps/web/components/gpx/GpxRouteMapClient.tsx
  - apps/web/app/organizer/_components/dashboard/detail-editors.tsx
  - apps/web/app/organizer/_components/dashboard/aid-stations-editor.tsx
  - apps/web/app/organizer/_components/dashboard/products-editor.tsx
  - apps/web/app/organizer/_components/dashboard/sponsors-editor.tsx
  - apps/web/app/organizer/_components/dashboard/branding-editor.tsx
  - apps/web/app/organizer/_components/completion.ts
  - apps/web/app/organizer/_components/completion.test.ts
  - apps/web/app/admin/_components/AdminOrganizerClaimsTab.tsx
  - apps/web/app/api/organizer/claims/route.ts
  - apps/web/app/api/organizer/bootstrap/route.ts
  - apps/web/app/api/organizer/edition-requests/route.ts
  - apps/web/app/api/organizer/claims/route.test.ts
  - apps/web/app/api/organizer/bootstrap/route.test.ts
  - apps/web/app/api/organizer/editions/[id]/analytics/route.ts
  - apps/web/app/api/organizer/editions/[id]/analytics/route.test.ts
  - apps/web/app/api/organizer/events/route.ts
  - apps/web/app/api/organizer/events/route.test.ts
  - apps/web/app/api/organizer/edition-requests/route.test.ts
  - apps/web/app/api/organizer/editions/[id]/route.ts
  - apps/web/app/api/organizer/editions/[id]/route.test.ts
  - apps/web/app/api/organizer/editions/[id]/sponsors/route.ts
  - apps/web/app/api/organizer/editions/[id]/sponsors/[sponsorId]/route.ts
  - apps/web/app/api/organizer/editions/[id]/branding/route.ts
  - apps/web/app/api/organizer/editions/[id]/branding/route.test.ts
  - apps/web/app/api/racebook-sponsors/route.ts
  - apps/web/app/api/racebook-data/route.ts
  - apps/web/app/api/racebook-data/route.test.ts
  - apps/web/lib/racebook-cache.ts
  - apps/web/lib/racebook-cache.test.ts
  - apps/web/lib/racebook-branding.ts
  - apps/web/lib/racebook-branding.test.ts
  - apps/web/app/api/racebook-sponsors/[id]/click/route.ts
  - apps/web/app/api/racebook-sponsors/impression/route.ts
  - apps/web/lib/racebook-sponsors.ts
  - apps/web/app/api/organizer/publication-requests/route.ts
  - apps/web/app/api/organizer/publication-requests/route.test.ts
  - apps/web/app/api/organizer/publication-requests/readiness.test.ts
  - apps/web/app/api/admin/event-publication-requests/route.ts
  - apps/web/app/api/admin/event-publication-requests/route.test.ts
  - apps/web/app/api/admin/organizer-claims/route.ts
  - apps/web/app/api/admin/organizer-claims/route.test.ts
  - apps/web/app/api/admin/organizer-payments/route.ts
  - apps/web/app/api/admin/organizer-payments/preview/route.ts
  - apps/web/app/api/admin/organizer-payments/[paymentId]/invoice/route.ts
  - apps/web/app/api/admin/organizer-payments/[paymentId]/invoice/route.test.ts
  - apps/web/app/api/organizer/invoices/route.ts
  - apps/web/app/api/organizer/invoices/[paymentId]/download/route.ts
  - apps/web/app/organizer/_components/dashboard/invoices-dialog.tsx
  - apps/web/lib/organizer-payments.ts
  - apps/web/lib/organizer-invoices.ts
  - apps/web/lib/organizer-invoices.test.ts
  - apps/web/lib/organizer-invoice-document.ts
  - apps/web/app/api/organizer/events/[id]/route.ts
  - apps/web/app/api/organizer/events/[id]/route.test.ts
  - apps/web/app/api/organizer/events/[id]/website-import/route.ts
  - apps/web/app/api/organizer/events/[id]/website-import/route.test.ts
  - apps/web/app/api/organizer/events/[id]/website-import/parser.test.ts
  - apps/web/app/api/organizer/events/[id]/updates/route.ts
  - apps/web/app/api/organizer/events/[id]/updates/route.test.ts
  - apps/web/app/api/organizer/events/[id]/image/route.ts
  - apps/web/app/api/organizer/events/[id]/image/route.test.ts
  - apps/web/app/api/race-favorites/route.ts
  - apps/web/app/api/race-favorites/route.test.ts
  - apps/web/app/api/race-events/[id]/updates/route.ts
  - apps/web/app/api/race-events/[id]/updates/route.test.ts
  - apps/web/app/api/organizer/races/route.ts
  - apps/web/app/api/organizer/races/route.test.ts
  - apps/web/app/api/organizer/races/[id]/route.ts
  - apps/web/app/api/organizer/races/[id]/route.test.ts
  - apps/web/app/api/organizer/races/[id]/image/route.ts
  - apps/web/app/api/organizer/races/[id]/image/route.test.ts
  - apps/web/app/api/organizer/races/[id]/gpx/route.ts
  - apps/web/app/api/organizer/races/[id]/gpx/route.test.ts
  - apps/web/app/api/organizer/races/[id]/aid-stations/route.ts
  - apps/web/app/api/organizer/races/[id]/aid-stations/route.test.ts
  - apps/web/app/api/organizer/races/[id]/relay-points/route.ts
  - apps/web/app/api/organizer/races/[id]/relay-points/route.test.ts
  - apps/web/app/api/organizer/races/[id]/aid-station-products/route.ts
  - supabase/migrations/20260910081049_add_atomic_organizer_course_collections.sql
  - supabase/tests/organizer_atomic_course_collections_checks.sql
  - apps/web/app/api/location-search/route.ts
  - apps/web/app/api/plans/route.ts
  - apps/web/app/api/plans/from-catalog/route.ts
  - apps/web/app/api/plans/from-catalog/route.test.ts
  - apps/web/app/(planner)/race-planner/RacePlannerPageContent.tsx
  - apps/web/components/race-planner/ActionPlan.tsx
  - apps/web/lib/location-utils.ts
  - apps/web/lib/organizer-website-import.ts
  - apps/web/lib/organizer-document-import.ts
  - apps/web/lib/organizer-import-extraction.ts
  - apps/web/lib/organizer-import-workflow.ts
  - apps/web/lib/organizer-import-quota.ts
  - apps/web/lib/safe-fetch.ts
  - apps/web/lib/organizer-import-engine.ts
  - apps/web/lib/organizer-import-engine.test.ts
  - apps/web/lib/organizer-publication.ts
  - apps/web/app/api/organizer/events/[id]/onboarding/route.ts
  - apps/web/app/api/organizer/events/[id]/onboarding/route.test.ts
  - apps/web/app/organizer/_components/dashboard/onboarding.ts
  - apps/web/app/organizer/_components/dashboard/onboarding.test.ts
  - apps/web/components/race-planner/OnboardingOverlay.tsx
  - apps/web/components/MobileAppPrompt.tsx
  - apps/web/components/mobile-app-prompt-paths.ts
  - apps/web/lib/spotlight-overlay.ts
  - apps/web/lib/spotlight-overlay.test.ts
  - supabase/migrations/20260910204823_add_organizer_dashboard_onboarding.sql
  - supabase/migrations/20260910210621_align_organizer_format_visibility_states.sql
  - supabase/migrations/20260911091935_fix_bulk_organizer_racebook_publication.sql
  - supabase/migrations/20260911073318_add_organizer_manual_payments_and_invoices.sql
  - supabase/migrations/20260911110037_fix_organizer_publication_and_manual_payment_consistency.sql
  - supabase/migrations/20260915100443_add_generated_organizer_invoices.sql
  - supabase/tests/organizer_generated_invoice_checks.sql
  - supabase/tests/organizer_dashboard_onboarding_checks.sql
related_tables:
  - race_event_claims
  - race_event_edition_requests
  - race_event_editions
  - race_event_publication_requests
  - race_event_organizers
  - race_aid_stations
  - race_relay_points
  - race_aid_station_products
  - race_events
  - race_event_updates
  - race_event_update_reads
  - races
  - organizer_import_sessions
  - products
  - user_favorite_race_events
  - race_event_edition_sponsors
  - race_event_edition_branding
  - organizer_social_proofs
---

# Organizer Race Management

<!-- NEEDS REVIEW: 2026-11-30 — listed here through related_files for presentation-only mobile fixes (PR #952: catalogue cards, RaceBook map preview, loader, plan lookup order; then the Livret coureur Ravitos conditions cards: weather sky band, tronçon terrain); this doc was not re-verified -->

Supporter Guide programme data (2026-11-15): race `organizer_details.schedule` accepts optional `estimatedWinnerMen` / `estimatedWinnerWomen` durations (`H:MM`, hours may exceed 23); event `organizer_details.programme` holds up to 60 programme items (`id`, `type` animation/concert/kids_race/briefing/village/other, `title`, `date`, `startTime`, `endTime`, `location`, `description`). Both are additive JSON validated by `apps/web/lib/organizer-dashboard-details.ts`, so organizer saves preserve them; no column or migration. No organizer form edits them yet (TODO: organizer schedule card and programme editor).

Catalog query fix (2026-11-15): the mobile `EVENT_CATALOG_SELECT` requests `slug` on the embedded `races` rows (used to open `/courses/<slug>` deep links), not on `race_event_updates`, which has no such column. The misplaced column made PostgREST reject the whole catalog request (42703), so the development build showed no races.

Anonymous course entry (2026-11-16): in runner mode, `RacePlannerPageContent` renders the account-free `QuickRaceEstimate` for an anonymous visitor with a pending catalog race instead of the account screen. It creates no plan and reads no aid-station products, supplies or nutrition allocation; those flows start unchanged after authentication.

Catalog event cards (`RaceEventSummaryCard`, 2026-11-15) stack the format count and the distance range on the left in `Cote` size `xs`, rounded to whole kilometres (13–185 km; exact distances stay in the format sheet), so the fixed-width (172 pt) « Voir les distances » sign always fits on the right. Organizer authoring is unchanged.

The runner RaceBook no longer shows an « Où encourager » Course sub-tab: supporter points live only in the Livret supporter, and Course sub-tab keys now come from `apps/mobile/lib/racebookCourseTabs.ts` (tested so the tab cannot silently return through a merge). Its « Livret supporter · Partager à mes proches » entry is an interactive `TopoCard` with localized copy. The catalog event sheet opens the Livret supporter from an interactive `TopoCard` placed before the distance list, and the guide's back action reopens that sheet through the existing `eventId` parameter plus a `sheet` nonce. Organizer authoring is unchanged.
Public course-to-runner navigation now uses one free-estimate CTA and preserves the selected catalog race through authentication. This presentation change does not alter organizer ownership, publication or edit permissions.

Organizer administration separates billing from effective access. A manual invoice can be emitted, corrected and settled without changing the edition tier or any feature grant; conversely an admin can grant a tier or one of the 14 higher-plan features without an invoice. Gifted features have no standalone price and appear on manual invoices only as `OFFERT`. Every protected module, advanced format field and operation resolves its own feature key, so one gift never unlocks sibling capabilities. Stripe-confirmed purchases keep their existing automatic entitlement activation.

Ravito, relay, and supporter-point autosave is gated on the active race sidecar load. Saving the same format no longer resets those collections merely because the refreshed race object has a new identity, so an unloaded empty array cannot replace persisted course points.

Organizer edits autosave after 800 ms with visible pending/saving/saved/error states and explicit retry. Validation blocks invalid date ranges, phones, HTTPS links, and incomplete required identity before persistence. New formats inherit event date/location and may prefill the event website, but never clone another format; the format website itself is optional.

Authoring follows progressive disclosure. Essential event identity, edition dates, emergency contact, departure/arrival addresses, and all saved equipment and bib-pickup content stay visible. Social links, cover image, maps, road restrictions, parking, and shuttles remain explicit optional modules; hiding one changes visibility or local presentation without erasing saved content, except the cover image: « Retirer » asks for confirmation, then clears `race_events.thumbnail_url` through the event autosave. The Storage object is kept because a published Livret snapshot may still reference it until the next publication. Equipment is a dense grouped list with inline status/weather controls; bib locations and dated slots are always open, with explicit segmented yes/no choices and conditional third-party pickup conditions. Ravitos keep their key metrics and services visible while their longer edit sub-form may remain collapsible. A format without an override displays the effective inherited event summary and creates a private override only after `Personnaliser pour ce format`.

The Livret / plan switch is rendered in the organizer primary color as part of the Livret header; organizer data and publication rules are unchanged.

Lot 10 renders the organizer-derived departure and maximum time on the same line and position in the Plan and RaceBook headers; organizer data, cutoff parsing and publication rules are unchanged.

The mobile Livret derives a display-only maximum race duration from the official common/first-SAS departure and the finish cutoff resolved in course order after the aid-station cutoffs (clock-only cutoffs chain across nights; a `dd/mm` date in the organizer wording is read against the race date). The plan editor header still uses only a standalone finish-cutoff clock. It exposes that duration in the shared identity header, flags an owner plan predicted beyond it, and no longer repeats the finish cutoff inside `Course > Tracé`; the finish chronology card remains authoritative for the cutoff itself.

Le Livret mobile garde les cinq destinations Matériel, Dossard, Course, Accès et Services, y compris dans leurs états vides. Sa barre basse n'offre plus de sortie. La couleur principale organisateur identifie l'en-tête et les repères ; l'accent est réservé au tracé et aux ravitos, tandis que les contrôles restent Pace Yourself. Les liens officiels sont regroupés dans une feuille et l'alerte de dernière minute est repliée sur une ligne avec une action de lecture.

Personal passage interpolation is a runner-side RaceBook reflection only; organizer aid-station data remains the official source.

The mobile Courses card omits its image rail when neither event nor format has a thumbnail, exposes a local clear-search action, labels owned formats “Ouvrir mon plan”, and warns before planning an already-past event. These runner-side presentation/navigation changes do not mutate organizer content, publication state, event dates, thumbnails, favorites, or updates.

> Terminologie : les textes français destinés aux utilisateurs emploient **Livret coureur** et les textes anglais **Race Book**. Les identifiants techniques stables — routes, événements analytics, objets de base de données et valeurs historiques — conservent `racebook`.

## Structured RaceBook content

The edition owns nearby services; each format owns start waves and podium programme rows. All three editors load their collection only when opened and autosave with atomic replacement endpoints. Autosaves serialize revisions per editor scope. Active event membership and the selected module authorize draft writes at every tier; Essential, Complete, and Signature determine which populated sections may become runner-visible. Relay points and official products can therefore remain saved Signature drafts on a lower offer.

The combined format module is **Départ, ravitos, suivi coureur & relais**. Its common departure and arrival cards sit above the `SAS`, `Ravitos`, `Suivi coureur` and conditional `Relais` tabs. The common departure is a native minute-precision time field. Single legacy clock values are normalized non-destructively to `HH:mm`; ambiguous multi-start or prose values remain stored and visible in a warning until the organizer chooses one common time or models each departure as a SAS. It exposes native SAS times and conditional criterion bounds, the existing ravito type/altitude fields, relay handover/cutoff/notes, and formerly hidden schedule constraint notes. **Podiums & récompenses** is a separate format module. **Services & alentours** is edition-scoped and keeps legacy text visible in a non-destructive conversion accordion.

The section chooser presents edition-common modules separately from format-owned modules. Branding, sponsors, services, equipment, bib pickup, and access use one edition setting shared by every attached format. Race modules retain per-format values; the event view can apply one choice to all existing formats and explicitly reports mixed values, while a format tab edits only its active race.

Each format also owns two GPX presentation preferences in `races.organizer_details.gpxDisplay`: `showRoute` and `showElevationProfile`. Both default to `true` for historical rows. A third switch, `allowDownload` (« Autoriser le téléchargement du GPX », default `false`), shows a GPX download icon on the public course page and web Livret; when off, no icon is rendered and the download route answers 404. The Organizer exposes them beside the GPX upload, while its own map/profile previews remain visible for source validation; mobile independently omits the map, the profile, or both from the RaceBook `Tracé` view. On mobile, the remaining visuals can open fullscreen independently. Ravitos are projected from their published cumulative kilometers onto the measured route/profile and reveal organizer details after direct selection or when the moving profile cursor reaches their hit area; a station outside an incomplete GPX extent is omitted from that visual instead of being moved to its endpoint. Away from ravitos, three cards below the mobile profile show free press-and-slide inspection of measured cumulative distance, D+ and D-. The landscape profile replaces those cards with a similarly compact horizontal ravito row that retains the station services, cutoff and organizer note without reducing the graph to a secondary surface. These interactions do not change the organizer's stored station/course totals or GPX source.

Legacy service text is never parsed or deleted automatically. While SAS exist, their earliest time is authoritative: it is mirrored to `schedule.startTime`, displayed in the common departure card, and disables manual departure editing. Removing the final SAS preserves that stored value and re-enables the common field.

Structured mobile reads are additive and deployment-tolerant: an unavailable services, SAS or awards table yields an empty optional module while the existing published RaceBook continues to render. This does not relax the core catalog-live, RaceBook-live and meaningful-content gate.

Published mobile RaceBooks are immutable per-format snapshots selected explicitly by the organizer. Autosaved race, edition, event, GPX, module, services, sponsor, and branding changes update only the draft revision and do not invalidate the current public snapshot. Publication or restoration invalidates the corresponding race, edition and event tags; the `/api/racebook-data`, sponsor, and published GPX responses resolve one same publication. An organizer may read the last snapshot of a private format; no mobile route falls back to draft tables. If invalidation is unavailable, the previous publication remains safe and the bounded CDN TTL is the consistency fallback. That TTL is one hour (one-day stale-while-revalidate): tag purges, not expiry, are the normal delivery path for organizer changes. Organizer password, sign-up, and OAuth returns to `/organizers` or `/organizer` keep the same `next` validation; the auth pages now read it from the URL at submission time.

## Runner plan preview (2026-11-23)

The web runner planner now shows a free sample of the plan (departure and first aid station editable, the rest locked); organizer data (aid stations, services, product suggestions) is displayed unchanged in both parts, and no organizer field, visibility or publication rule changes. The floating feedback bubble of the planner (bottom left, the only entry to its feedback form) was removed on the same day. See [runner-monetization.md](./runner-monetization.md#web-free-plan-preview-2026-11-23).

## Module activation

Information and Course/GPX are permanent. Other edition or format tiles are `active`, `inactive`, or editable `draftOnly` from the shared module catalog. The section chooser uses normal switches for every tier and only one discreet minimum-offer label for draft-only sections. Switches remain local until one explicit save; disabled modules disappear from navigation and completion only after the confirmed response, while their data remains stored.

Edition duplication copies the common settings and the settings for each cloned format. Mobile receives only the effective module map and removes disabled organizer tabs/sub-tabs. Services is the deliberate global exception: its tab remains available for Booking, while an inactive Services module still masks organizer-authored rows and the contextual services sponsor surface. Missing configuration during a staggered deployment preserves the historical mobile presentation.

Because that copy can take several seconds, the shared new-edition dialog remains open and exposes an accessible busy status for the complete request and event refresh. Duplication uses a spinner and explicit progress wording, while every editable/dismissal control stays disabled until success or failure; this feedback does not change the cloned data or entitlement rules.

## Purpose

This document records the organizer portal rules: authenticated users create a catalog-visible event, receive immediate event-scoped organizer access, manage formats and runner-facing details on the web, and mobile exposes each populated Racebook to its active organizers for preview while keeping runner access behind the edition entitlement and publication flag.

The public homepage and navigation label this route `Espace organisateur`. The homepage sends organizers through `/organisateurs` before `/organizers` (since 2026-11-29 through the organizer door of `AudienceDoors`; the runner door leads to `/coureurs`), while the runner planner labels its separate user-owned creation flow `Course personnelle` and links back to the organizer explanation.

## Key Concepts

- Organizer account: a normal Supabase user account.
- Legacy claim: a historical user request to manage a pre-existing `race_events` row. New event creation no longer creates claims.
- Event membership: organizer access stored in `race_event_organizers`; direct creators receive an active `owner` membership immediately.
- Format: one `races` row under an event.
- Source data: organizer edits update `race_events`, `races`, and `race_aid_stations`.
- Organizer details: nullable JSONB on `race_events`, `races`, and `race_aid_stations` for progressive dashboard fields that do not yet need normalized tables. Edition start/end dates are normalized in `race_event_editions`; the current range is mirrored into legacy event fields for mobile/catalog compatibility. Event details keep fields such as `officialWebsiteUrl`, `instagramUrl`, `facebookUrl`, the structured `emergencyContact` name/phone, equipment, and geocoded location metadata, while format websites remain on `races.external_site_url`. Mobile opens these validated links through one runner-facing handler that preserves telephone `+` prefixes and reports an opening failure instead of silently discarding it.
- Event follower: authenticated runner who favorites one `race_events` row (an id with no matching row is ignored by `PUT /api/race-favorites`).
- Organizer update: manual runner-facing announcement stored in `race_event_updates`, optionally scoped to one format, and pushed to event followers.
- Runner snapshot: already-created `race_plans` stay unchanged when source race data changes, except that official ravito product suggestions are refreshed into `/api/plans` responses for plans linked to a `race_id`.

## Direct Event Creation

`/organisateurs` is the public French acquisition page. Its primary CTA forwards the supported campaign UTM parameters to `/organizers`; its hero secondary CTA scrolls to the embedded demonstration so a prospect can inspect the product without leaving the page. The self-contained framed hero recording follows the real TST path from the catalog into material, bib collection, course and access content, without additional floating copy behind or over the phone. Seven short touch halos are embedded at the actual selections so the navigation remains understandable without audio; they do not represent interactive web controls. The recording is muted, loops inline, exposes pause/play, and pauses automatically for reduced-motion preferences. Its static map poster preserves the product demonstration when motion is stopped or video cannot play. The hero frame is constrained by viewport height on laptop screens, and the tablet layout moves to a compact top-aligned two-column composition so the CTA and product context are not pushed below the fold. The hero places the primary CTA directly under the subtitle (above the fold on a 1440x900 laptop), before the proof strip and the two livret cards. The detailed demo and the final conversion surface offer both the App Store and Google Play listings. The demonstration also presents four real TST Racebook screenshots and explains the in-app route through Courses, the `Trail TST` search result, a format choice, and the `Racebook` action. The complete selected screenshot is constrained to a compact, viewport-relative height. Switching between the course, bib collection, equipment, and access views is presentational only. The landing does not create an event, claim, membership, or publication request.

Trusted admins can additionally curate edition proof cards from the separate `Preuves sociales` tab. Its searchable edition combobox filters the already loaded admin-authorized list by accent-insensitive trail name, year, and location, and supports arrow-key plus Enter selection. Selecting `PubliÃ©` requires confirmation that the race reference and optional testimonial may be displayed. The server derives the RaceBook window from the earliest attached `racebook_publication_approved_at`, bounds it at today or fourteen days after the edition end, excludes internal/test PostHog persons through the shared query, and persists aggregate unique-reader/open counts. The admin cannot type those counts. `/organisateurs` renders only published snapshots ordered by `display_order`; its first snapshot is also summarized inside the hero as terrain evidence. Depublishing hides both placements without deleting the quote or analytics snapshot. The proof logo comes from the organizer space and is not edited in the admin tab: the edition's published Livret coureur logo, otherwise the event image; the admin preview shows which source is used.

The public proof cards use a highlighted section, prominent semantic metric tiles, and a separate high-contrast testimonial. This visual hierarchy changes no publication, membership, or entitlement state.

`/organizers` lets an authenticated user create an event from a name, optional location, and a required initial edition start/end range. The standard creation page does not expose the URL importer and does not send an official website URL. `POST /api/organizer/events` inserts the catalog-visible event, creates its initial current `race_event_editions` row, then creates the active owner membership. The page addresses organizers with « vous », avoids internal wording (claim, draft), and states that creation is free and payment is due only at publication, from the Essentiel price. Its new formats remain private by default. Failure cleanup removes an event whose membership could not be created. After success, the page redirects to `/organizer` with only the new event selected; it does not bootstrap an import. Redirect bootstrap values remain passed from the `/organizer` server page as plain props for authorized admin/legacy links.

When an unauthenticated prospect arrives through the organizer landing, the creation page sends a validated organizer-only `next` destination through sign-in, sign-up, and OAuth. After successful auth the prospect returns to `/organizers` with only the supported UTM values, rather than being diverted to the runner planner. A protected Organizer dashboard visit similarly returns to the exact `/organizer` dashboard path; its query values are discarded. Successful creation records a consent-gated acquisition event before the existing dashboard redirect. Successful organizer content saves also emit consent-gated analytics for the event or format scope. The payload is deliberately value-free: it records technical ids, edition year, days remaining before the relevant start date, save mode, and allowlisted field categories only. Background navigation saves are distinguished from deliberate foreground saves, and an aid-station replacement is one `aid_stations` modification. These analytics do not create runner announcements and do not replace Supabase as the source of truth for persisted content or actor authorization.

The direct-creation flow deliberately does not let a user take control of an existing catalog event. Existing claims and the admin claim queue remain available only as a legacy audit/access-management path; new `/organizers` submissions do not add claim rows and do not wait for admin approval.

The admin Organizer area is split into `Publier le RaceBook` and `Accès organisateurs`. The publication-rights list can be searched by event name, location, or format name, remains combinable with the offer filter, and paginates the filtered result by ten events. In the access tab, both the e-mail and event are searchable comboboxes whose typed query and selected value share one field. Their complete assignment card sits above the following active-access card so the shared backdrop blur cannot trap either suggestion panel in a lower sibling stacking context. Event matching covers name, location, and date. From two e-mail characters, the protected route returns at most eight matching Supabase Auth accounts; it never exposes the complete Auth directory. Submission still resolves an exact case-insensitive Auth match. If none exists, the browser shows an explicit cancel/create confirmation; only the confirmed second request creates the Auth account through the server-side invite endpoint, passing `/reset-password` in the `redirect_to` query parameter and the canonical race name in `data.event_name`, then creates membership and sends the Supabase invitation. The invite link lets the user choose a password, persists the resulting session, and opens `/organizer`. For an existing account, a successfully created or reactivated membership triggers one transactional Resend notice naming the event and opening password sign-in with a validated return to `/organizer?eventId=...`; it is sent after persistence and an e-mail failure does not revoke access. Existing, newly invited, and reactivated accounts receive an active `organizer` membership while event/format publication state remains unchanged. The delegated organizer can edit every edition and format under the event, but only an `owner` or trusted admin can permanently delete the event.

Revoking access still sets `revoked_at` on the membership and blocks future organizer writes without changing the format's visibility state. Yearly editions can be visible while each new organizer format starts private: the course and RaceBook are available only to active organizers until explicit publication. RaceBook publication is edition-entitlement gated: the server filters every module outside the active tier without deleting its draft. A trusted admin may retain a complimentary offer through the audited `source=admin` entitlement boundary, or record a real paid bank transfer through the purchase ledger; free draft editing never creates either right.

The admin publication tab no longer controls individual RaceBook visibility. Visibility remains an organizer-owned, format-scoped action, with the same trusted-admin bypass as the surrounding Organizer routes even when the admin has no synthetic event membership. Its commercial area can return an edition to catalog-only Visibilité, or record Essentiel, Complet, or Signature bank transfers with a payment date, the canonical 199/349/499 € HT pack price, zero VAT under article 293 B CGI, and mandatory customer billing identity. The admin can preview the server-rendered PDF before saving; preview allocates no number. The protected route derives amounts again and stores a selected same-day payment at midnight UTC so it cannot become artificially future-dated. Recording a new virement creates the ledger row and grants the selected paid tier atomically, then allocates a chronological invoice number, freezes its legal snapshot, and stores the PDF privately. Older paid zero-VAT virements without any invoice expose a separate `Générer une facture` action: preview and issuance reuse their stored tier, amount and date, attach the invoice to the existing row, and do not change the payment or entitlement. The organizer summary displays the effective pack, Stripe/Virement, payment date, and invoice number. `Actions > Factures` lists every edition purchase for the selected event; all active event members may download an available invoice through a short signed URL resolved under Supabase's `/storage/v1` API prefix.

The same identified Supabase account sees its managed events and every attached private/public format in the mobile Courses catalog, independently of the runner-facing catalog toggle. Mobile resolves this exception from the active `race_event_organizers` membership created for the account e-mail; revoked memberships lose it immediately. A masked format is removed from the mobile application for every role and remains accessible only in the authorized web workspace for reactivation. A private format remains normally listed and its lightly dimmed RaceBook action still opens the organizer preview. A public format uses the ordinary runner presentation. This organizer-only view does not change `races.is_live` or `races.racebook_is_live` and does not expose drafts to ordinary runners.

When several visible editions of one event are online, the mobile Courses catalog keeps the older edition through the fourteenth local calendar day after its latest visible format date. From day 15, only formats from the newest dated `edition_id` remain; legacy or malformed rows whose edition boundary cannot be established are preserved. This rollover is presentation-only and does not hide, unpublish, or mutate organizer data.

## Organizer Dashboard Rules

`/organizer` is web-only in v1. It shows states for no request, pending request, rejected request, and an approved modular dashboard.

The organizer workspace exposes `Contenu | Statistiques` for the selected edition. Its bootstrap and event-detail projections both contain only the effective analytics decision `{ allowed, source }`, where source is `tier`, `complimentary`, or null; no PostHog data or credential is part of either response. Keeping both projections aligned is required because event selection and organizer mutations replace the bootstrap snapshot with the event-detail response. Signature includes the capability, while a lower tier can receive an edition-scoped complimentary grant. The lazy statistics request repeats authentication, parent-event membership, effective-capability, and optional format-membership checks before contacting PostHog. Its KPI response also adds the exact current number of runners who favorited the parent event from Supabase; that stock count is event-scoped and therefore does not change with the format or reporting-period filters.

Organizers with an active event membership can:

- edit event-level name, location, selected-edition dates, PNG image, and common organizer details, but not catalog visibility;
- enter optional official website, Instagram, and Facebook URLs plus an event emergency contact name and phone from the `Informations` tab; links pasted without a protocol are normalized to HTTPS when they contain a valid domain, invalid/non-HTTP(S) values are rejected, and all accepted values are saved in event-level `organizer_details`;
- edit existing race formats under the event, including format-specific `races.organizer_details`;
- add a draft format attached to the selected edition, inheriting its start date and effective event location unless explicit in-range date or location overrides are enabled, and supply the visible official source required for publication;
- create a yearly edition from a new start/end range, either empty or by duplicating the selected source edition; when duplication is enabled, formats, GPX, ravitos, and station products are cloned as draft rows attached to it while preserving format edition groups;
- publish or hide the selected edition as one unit; hiding it removes every attached format from course discovery and forces every associated Racebook off, while showing it never republishes formats implicitly and leaves each format's Public transition explicit;
- permanently delete a selected edition after typing its exact four-digit year; the database deletes its formats and dependent source data atomically, Storage cleanup removes their GPX/images, saved plans keep their snapshots with a null source link, and the only remaining edition cannot be deleted through this action;
- upload or replace a format thumbnail through a file picker and server-side Storage route, not by pasting a URL; the route emits a maximum-1024 px WebP with a versioned path and `cacheControl: max-age=31536000` Storage metadata before saving the public URL;
- replace a format GPX source in `race-gpx`;
- delete a format from the `Course` module after a confirmation step; the button is aligned at the far right of the `Formats & GPX` title row, source ravitos and linked official products follow normal FK cascades, while saved runner plans keep their snapshots and simply lose the `race_id` link;
- see whether the selected event has all publication-required information through one compact preparation bar;
- expand `Gérer la visibilité`, closed by default, to choose one explicit state per format: `Masqué`, `Privé`, or `Public`;
- permanently delete the selected event from the secondary `Actions` menu, but only after typing the exact word `Supprimer` in the confirmation dialog; the server restricts this action to the active owner membership (or a trusted admin), removes event-owned formats and Storage assets, and leaves saved runner plans detached from their deleted source formats;
- edit source `race_aid_stations`, including `waterRefill`, `solidRefill`, `assistanceAllowed` service flags, and station-specific `race_aid_stations.organizer_details`;
- classify formats as solo, relay, or both, then create standalone handover points or mark saved ravitos as handover locations;
- attach existing catalog products to a station from a picker that groups products by brand and shows quick fuel-type filters, product image, type, and nutrition characteristics;
- create non-live organizer-scoped products and attach them to a station;
- with Signature, configure up to ten edition-scoped RaceBook sponsors, with at most two active on loading, independent loading/banner placements, ordering, logo replacement, activation, deletion, and aggregate click totals;
- with Signature (or the `module.sponsors` grant), download the post-race « Rapport partenaires » (PDF or CSV) from the card under the Sponsors editor; lower tiers see the card locked with the existing offer dialog. Rules: [Organizer Commercial Offers](organizer-commercial-offers.md#rapport-partenaires-2026-11-22);
- with Signature, prepare, preview, save, reset, and explicitly publish one edition-wide RaceBook identity with primary/accent colors and an edition logo rendered in the runner loading and identity hero;

Publication actions are available directly for every format inside `Gérer la visibilité`. A green `Informations à jour` status replaces the action when draft and publication match. Otherwise `Publier les modifications` opens a confirmation populated from a server-side comparison of the saved draft with the current immutable snapshot; it lists the changed fields and sections before `Annuler` or `Publier`. The trailing `…` menu opens the ten-version history and restoration flow for that format without requiring a format-tab change. The header CTA remains the atomic bulk-publication path.

The dashboard is organized as a task-first header plus one tabbed completion surface. The header shows the active event and edition, one preparation bar, and the primary publication CTA. Notification, import, new event/edition, and destructive operations are grouped under `Actions`; deletions keep their typed confirmations. Event search and selection share one compact combobox: focusing it opens the authorized list, typing filters that same popup, and keyboard arrows plus Enter select an event. The control is capped at 28 rem on desktop instead of filling the header. `Gérer la visibilité` starts closed and contains the edition catalog switch plus one accessible three-state radio group per format. Its visible choices remain the short `Masqué`, `Privé`, and `Public` labels; each longer consequence appears contextually on hover or focus and is programmatically associated with its radio. The same short-label/contextual-help pattern applies to secondary field and action guidance throughout the dashboard. Errors, missing-data warnings, persistence state, and inherited values remain inline. `Masqué` writes `racebook_preview_is_visible = false` and `racebook_is_live = false`; the format remains editable in the authorized workspace and its navigation choice is grey and explicitly marked as hidden from the public. `Privé` keeps preview true and live false; `Public` requests both true through the existing membership-, readiness-, and entitlement-checked route. If the selected edition has only the free Visibility tier, choosing `Public` opens the publication-offer dialog immediately; a `403` reopens it only while the displayed tier is still Visibility. With an active Essentiel, Complet, or Signature entitlement, failures remain operational errors and never become an upsell. Incomplete formats and formats under a hidden edition cannot choose Public. The primary `Publier` CTA remains the bulk path for all private-selected complete formats. From Visibilité, it presents Essential 199 € HT, Complete 349 € HT and Signature 499 € HT. With any paid or complimentary tier already active, it publishes directly and the public serializers hide selected sections above that tier instead of forcing an upgrade. A trusted admin can still open the offer flow separately and grant a higher tier without Stripe. After checkout, publication waits for the trusted webhook-confirmed entitlement; URL parameters never grant access. Completion includes only effectively active modules and remains independent from catalog and RaceBook visibility. Completion tiles keep the module name, a compact textual empty/partial/complete status, and the content count; grey/orange/green surfaces are only a redundant cue. Detailed missing-field lists remain omitted, and the active tile remains emphasized by its selection ring.

On first arrival for each active event membership, the dashboard opens a six-step spotlight guide covering the overview, selectors, common-versus-format navigation, completion tiles, active editor, and visibility controls. It waits until the user has answered the cookie banner and temporarily suppresses the mobile-app prompt, so onboarding surfaces never stack. (Neither the cookie banner nor the mobile-app prompt ever shows on `/embed/*` widgets framed by third-party sites.) The editor step targets only its compact header, while the final step temporarily expands and highlights the real visibility controls; leaving that step restores the collapsed presentation. Completion or skip is stored on that organizer's `race_event_organizers` row, so co-organizers progress independently and the result follows the account across browsers. Trusted admins never receive the automatic guide but can replay it, as can organizers, through `Actions > Revoir le guide`. `Terminer` is the primary final action; the optional secondary action opens the existing section chooser. That chooser no longer auto-opens independently.

The Organizer access editor mirrors the mobile reading hierarchy without changing storage: `Lieux et itinéraire` groups start/finish autocomplete plus the optional general map, `À retenir` groups the priority note and road restrictions, and `Venir sur place` groups parking, shuttle operation, and shuttle schedule. Format-level section switches stay beside the group they control, and the runner-specific toggle remains separate. Mobile publishes format-specific runner information only when both `access.overrideEnabled` and `access.enabledSections.runnerInfo` are true; turning either control off preserves the JSONB values but removes them from the RaceBook. All values continue to use the existing event/format `organizer_details.access` JSONB object; this presentation change requires no migration and remains compatible with historical access payloads.

The initial official plan-source revision baseline and its triggers are installed atomically under table locks. Organizer writes therefore cannot be accepted between the baseline timestamp and trigger activation.

The common `Informations` form is ordered by task importance: `Informations principales` contains name and geocoded place, `Présence en ligne` contains the official and social URLs, `Dates de l’édition` contains the canonical range, `Contact d’urgence` receives a distinct warning-toned surface, and `Image de couverture` stacks its preview above the replace action in the side rail. This hierarchy changes no field ownership or save payload.

Newly created years appear immediately in the event-level year selector and are editable without admin validation. Inside a format tab, the year remains driven only by the event-level selector; the format action bar does not repeat a local "Edition active" block.

The format `Course` editor now uses a desktop two-column layout with a flatter hierarchy: a compact information column on the left and a dedicated file side rail on the right. That right rail keeps only the GPX upload first and the image upload second, while the elevation profile now sits directly under the left-side format data and stretches to the full card width available there. In the information grid, one `Nom du format` field writes both `races.name` and `races.series_name`, because Organizer formats use the same value for their displayed name and cross-edition series label. A visible required `Site officiel / source du format` field persists `external_site_url` and is prefilled from the event website when available. D+ and D- each receive the same two-column desktop width as distance so four-digit values remain readable, and both accept the parser's one-decimal precision. Date and location use parallel opt-in overrides: without `Date différente de l'édition`, the edition start date is used; without `Lieu différent de l'événement`, the effective event location is persisted while the UI continues to identify it as inherited. Disabling the location override restores the event label and structured location. The interactive route map then sits below as the main full-width visual focus. The editor is always expanded: the former show/hide toggle, single-format duplication button, and organizer-side runner preview are removed. `Formats & GPX` has no helper sentence beneath its title.

The selected edition year controls its canonical range and attached format rows, but imposes no time-based lock. Event-range edits are rejected if an attached format date would fall outside the new range.

When the organizer adds a format, the creation form can queue its image and GPX before submission. GPX parsing still pre-fills course metrics and visuals. The format inherits the edition start date unless a different in-range date is enabled; after row creation, the existing image and GPX routes persist the pending files.

Organizers whose selected edition has Pro can publish a manual update from the top dashboard card through `Notifier les coureurs`. The modal requires a scope (`Tout l’événement` or one live format from the selected edition) and one short message. It creates one `race_event_updates` row, then sends push notifications only to users who favorited the event. Event-wide pushes use the event name in the title; format-specific pushes use the format name and carry both event and format ids. Recent messages in the same modal expose a small delete cross; after confirmation, the membership-checked route removes that event-scoped history row and its read receipts, without attempting to recall an already delivered push. The modal's follower total comes from an exact Supabase aggregate count with a one-row response range, not from downloading the follower ids. This action is intentionally separate from normal save/publish flows so tiny organizer edits never notify runners automatically.

The shared push transport also supports admin-to-user `user_notifications`, but that path remains independent from organizer announcements: it targets one user, uses the notification UUID for deduplication, and never creates or deletes a `race_event_updates` row.

That same dashboard header now also exposes `Importer les informations` to every organizer of the event (since 2026-12-02; it was admin-only). Each non-admin account gets three analyses per rolling 24 hours: the dialog shows how many remain and, when none is left, disables the launch and states the local time the next one frees up; admins are exempt. A `?importUrl=` link only prefills the URL and opens the dialog, it never launches an analysis. The organizer supplies an optional general event URL, additional official URLs, and/or official documents. Those additional URLs may point to an event overview, one or several formats, a regulation, program, logistics, registration, or archive; they are evidence sources and not asserted format identities. The server detects `UTMB`, `Trace de Trail`, or falls back to bounded generic HTML/JSON-LD extraction plus source classification. The first review shows every candidate with its edition, existence evidence/confidence, and missing required fields. It keeps a live final count while the organizer corrects names, merges or separates detections, binds an existing format, adds a forgotten format, or ignores a false positive. The second review groups the event and every confirmed format, shows safe/review/conflict/missing counters, and offers exactly one choice per field: keep current, select a sourced claim, or leave missing.

The import route never creates another `race_events` row or publishes automatically. Every action requires an active organizer of the event (admins pass); the `assisted_import` capability is no longer checked. It uses two confirmations. The first review confirms the final format count, lets the organizer merge/split/ignore/add candidates or bind one to an existing format, then creates the confirmed new rows as hidden drafts even when course fields are missing. The second review fills those formats and the event field by field.

The two confirmations share one service-only `organizer_import_sessions` row bound to the event, edition, initiating user, source manifest, and a two-hour expiry. Format confirmation is one atomic invoker-security RPC: every confirmed new format is created, or none are. New drafts inherit the edition date, use zero sentinels only for explicitly missing distance/D+, keep `gpx_storage_path = null`, and stay course/Racebook-hidden. Field apply is a second atomic allowlisted RPC. Clearing the last required missing field marks the course complete but keeps `is_live = false` and Racebook hidden: publication stays the organizer's explicit action. Cancelling or expiry deletes the drafts the session created while they are still the untouched placeholder.

An analysis spends one of the account's three analyses per rolling 24 hours once its sources have been sent to the model (`completed`): formats found, nothing usable found, or cancelled by the organizer during the reading. A failure of the reading itself, or formats that came from the site alone, is not counted. See [organizer_import_usage](../02-database/tables/organizer-import-usage.md).

A single model reading (Claude Opus 5.5, `organizer-import-extraction.ts`) turns the website, the text PDFs and the scans/images into typed values, each with its source and a verbatim quote. A value whose quote is not found in the source text, or a figure not readable in its quote, is dropped; a value read from a scan or an image is kept as unverified (confidence low, never preselected, shown « À vérifier »). Current Organizer values are claims, and values from the previous edition are reference-only. Field resolutions show current value, applicable alternatives and one of `resolved`, `conflict`, `missing`; fields the sources merely confirm come back as `unchanged`. Apply accepts claim ids and reads the values back from the signed field snapshot, never from the client; unselected or missing fields remain untouched.

Besides the scalar fields (name, location, official site, Instagram, Facebook, start/finish address, date, distance, D+, D−, start time, finish cutoff, GPX), the import fills structured blocks (emergency contact, mandatory equipment, bib pickup, parkings, shuttle lines, programme, runner info) and aid stations with details. A block or the aid-station list is reviewed as a whole and never arbitrated by the model; a format-level equipment or bib block sets its `overrideEnabled`. Selecting the aid stations replaces the complete station set atomically; the review must warn that replacement changes ids and cascades existing station-product links. Missing water/solid/assistance flags keep the historical enabled defaults and must never be converted to `false` merely because a source omitted them.

Only a high-confidence, conflict-free claim that fills a missing current value may be preselected; replacements and medium/low-confidence claims always require explicit review. For scalar conflicts the model may recommend an existing `claimId` or answer uncertain; it never outputs a value or selects an old-edition reference.

Pages are fetched through `safe-fetch.ts` (public http(s) only, redirects re-checked, capped bodies); the main URL and the additional official URLs are evidence pages, not formats, and notable linked PDFs and social links join the page text. The deterministic heading/prose heuristics only run when the model reading is unavailable; with a reading, only formats proven by GPX, structured data or provider pages are kept. Only a named candidate can establish format existence: unnamed kilometer observations remain unscoped, and detections are merged by name, never by distance alone (the organizer can merge them during format confirmation). Parsed GPX measurements still override HTML values after an unambiguous format association; a GPX is attached automatically only when its format identity is unambiguous.

When that review recap is present, the import dialog should expand beyond the initial compact URL-entry width and keep its own internal vertical scroll area. Its review layout has an explicit viewport-relative height, a fixed header/footer, and a `min-height: 0` flexible center panel so long event warnings, detected-format cards, and per-format action controls remain reachable with mouse, trackpad, keyboard, or touch without relying on page-level scrolling behind the modal. Because the local `cn` helper only concatenates classes, the route must explicitly prioritize its flex layout over the shared dialog's default grid layout. The shared dialog shell also keeps viewport overflow handling for smaller screens or taller modal states.

The completion shell does not repeat a local heading or helper sentence above the tabs. It separates the edition-wide `Commun à toutes les courses` scope from the `Formats de course` group on desktop and through `<optgroup>` labels on mobile. Every selected-edition format remains available to authorized organizers/admins: a masked choice is grey and explicitly labelled `Course masquée pour le public`, a private choice carries the discreet `RaceBook privé` label, and a public choice states `Course et RaceBook publics`. The responsive native selector includes the same wording. The active scope uses a brand border, tinted surface, ring, and selection marker so it remains distinct from content completion.

Equipment, bib pickup, and access are split by tab in the UI. On format tabs, the main module header owns the contextual `<module> - <format>` title and right-aligns its specific-value toggle. Disabled toggles render no format fields and resolve runner data from the event; enabled toggles reveal the full format editor without an additional enclosing panel. Bib pickup accepts several event-level pickup locations and can be overridden with `Retrait différent pour ce format`; each location owns its geocoded address and any number of structured date/start/end slots. The first address remains mirrored into the legacy single-location fields, and historical free-text schedules remain editable as compatibility information until replaced by structured slots. Equipment uses `mandatoryEquipment.overrideEnabled`, while access uses `access.overrideEnabled`; enabling either starts from the event value and then stores a complete format replacement. Historical access JSON with meaningful format values and no flag remains a legacy override, while an explicit `false` always inherits the event. The event equipment editor owns the active weather plan radio group (`normal`, `grand froid`, `grosse chaleur`), while each item keeps its own `cold` / `heat` toggles and required/recommended radios. Those per-item controls stay inline on the same flexible row as the label. Existing legacy format differences are promoted to checked overrides when the dashboard loads. The add-format tab can prefill a new format draft from event defaults or the previously active format. Event and format rows display read-only live/brouillon badges; organizers submit one event-level publication request instead of toggling liveness directly. Dirty state is scoped per event or race. Changing event, edition, format tab, or module updates the UI immediately and queues the previous scope's save in the background without a success toast or visible saving state; saves for the same scope are serialized, `beforeunload` remains armed while any scope is dirty, and failures remain visible. Saving the format-level Ravitos module writes both `races.organizer_details.schedule` through the race route and the station rows through the aid-station route.

Organizer access is event-scoped. An active membership grants access to every format under that event and no other event.

Admins are the explicit exception to the membership boundary: trusted `app_metadata` admin status lets the existing Organizer routes read and mutate any event. For admins, `/api/organizer/claims` supplies every `race_events` row, live or draft and ordered by name, to the existing event selector; ordinary users still receive only their active memberships.

The initial dashboard read uses `GET /api/organizer/bootstrap`. It preserves the four collections returned by `GET /api/organizer/claims` and adds the selected event detail after a single bearer-token verification. A requested `eventId` is accepted only when present in the caller's active membership set, or in the trusted admin's complete event selector. Without an explicit selection, the first selectable event is loaded; with no active membership, the event detail is `null`. Heavy format sidecars, GPX parsing, products, runner updates, follower information, and editable service/sponsor/branding collections are excluded from this bootstrap contract. GPX is requested only when Course or Ravitos needs it; ravito/relay/product sidecars and the catalog wait for Ravitos or Products; announcements wait for the notification dialog, while the same event-wide follower total is loaded independently by either the notification dialog or the authorized Statistics request. The bootstrap nevertheless includes lightweight persisted status projections for ravitos, SAS, podiums, services, active sponsors/clicks, and branding published/draft state, so tiles are correct before their lazy editors open.

Both the bootstrap and subsequent event-detail reload include `racebook_preview_is_visible` alongside `racebook_is_live` for every format. `Masqué` stores `is_live = false`, `racebook_preview_is_visible = false`, and `racebook_is_live = false`. `Privé` stores `is_live = false`, `racebook_preview_is_visible = true`, and `racebook_is_live = false`, so runners receive the course for plan creation while only active organizers receive the RaceBook preview action. `Public` atomically stores all three flags as true after the existing readiness and entitlement checks.

Module-scoped reads reuse a bounded route-local in-memory cache: the product catalog is fresh for 5 minutes, ravito/relay/station-product/supporter sidecars are isolated by race id for 2 minutes and hold only the collections actually loaded, and parsed GPX previews are isolated by race id plus `gpx_storage_path` for 10 minutes. LRU eviction caps sidecars and GPX at 20 races, with at most three GPX paths per race; expired entries are purged on writes. A GPX path replacement therefore misses without comparing payload contents. Successful mutations invalidate the affected race snapshot; changing the authenticated user clears every Organizer cache entry.

## Publication and Completion Rules

Creating a request through `/api/organizer/publication-requests` requires:

- event name;
- event location plus the selected `race_event_editions.start_date` / `end_date` range;
- at least one format with a non-empty name and date, `distance_km > 0`, and `elevation_gain_m >= 0`.

The organizer event and race mutation routes ignore/reject direct catalog live-state writes. RaceBook publication goes through a membership-checked atomic RPC that rechecks the edition entitlement and format completeness. Legacy admin publication requests remain reviewable only for history; approving one grants Pro to its edition.

Only required tiles advance the dashboard percentage. Module tiles no longer expose `Complet`, `Obligatoire`, `Recommandé`, `Optionnel`, or `Modifier` badges: their title and content summary are primary, actionable missing fields remain visible, and grey/amber/green card treatments communicate empty/partial/complete state. A separate brand ring identifies the selected tile without replacing its completion color. Recommended and optional modules still retain their underlying completion semantics but neither raise nor lower the bars.

Event equipment is optional, and a format inheriting that list remains optional. An explicit `mandatoryEquipment.overrideEnabled = true` makes equipment required for that format until at least one list item exists; the equipment note and item note fields stay optional and do not satisfy the requirement. Course completion requires name, format date, distance, and D+. Dossard completion requires a location and a schedule (or one complete dated slot for every structured location). Access completion requires a start address plus every enabled subsection. The combined departure/ravito tile is complete only with a start time or SAS, a finish cutoff, and at least one ravito; partial values remain `incomplete` rather than falsely complete.

Published runner-facing surfaces resolve details as:

- equipment = common event equipment plus active-format equipment, with weather-tagged items always visible but grayed out unless the active event weather plan matches their `cold` / `heat` flags;
- bib pickup = the complete format value only when its override is enabled, otherwise the event value, with every structured pickup location and its dated start/end slots preserved; legacy single-location/free-text schedules remain fallbacks;
- access = the complete format value only when its override is enabled, otherwise the event value, with parking, shuttles, road restrictions, and map content filtered by the resolved enabled access sections;
- schedule and runner notes = active-format details;
- services and partners = event details.
- key locations = plain text address plus optional geocoded `organizer_details` metadata for event, format, bib pickup, and start/finish access, rendered as GPS coordinates and Google Maps links when available.

The mobile Racebook view uses the same merge rules for live formats and keeps organizer content read-only. Its expanded hero contains event/format identity, location, runner information, course metrics and the resolved personal/common/SAS departure under a strong primary veil; the compact hero removes the image and uses a solid primary surface. Weather remains compact and the last-minute message is a one-line expandable alert. The route-local bar always contains exactly Matériel, Dossard, Course, Accès and Services with 44-point targets, while header/system back returns to the known Courses or Plans origin. One Links action opens a sheet containing the valid official-site and social destinations. Equipment remains split into required, recommended and weather-conditional groups, presented as an accessible personal checklist with app-owned controls; the Decathlon card follows the checklist and uses generic copy because purchasable missing items cannot be derived reliably. Personal passage and cutoff minutes are rounded consistently before display, day rollover and comparison. Tracé is the initial Course sub-tab for each race, the selection never leaks across races, profile labels retain safe margins, and aid-station services have visible labels with localized numbers. Structured Services group by category with compact directions/site/phone actions, legacy prose shares one light card, and Booking remains a separate global partner card. Pull-to-refresh re-queries the published snapshot, profile, route and partner contract while preserving the last successful content on failure.

Saving plan-relevant official content advances the format's source revision: course characteristics/GPX, organizer details, ravitos and their services/products, product details, and SAS are covered. Existing runner plans are not regenerated. Instead, a newer revision exposes a review alert in the linked runner workspace; only the runner's explicit acknowledgement records that they reviewed it. Once available, the plan's duration and average pace appear alongside the Livret's course identity metrics rather than in a duplicate recap card.

Access, ravito, and structured Course presentation now live in focused typed mobile components. The RaceBook route still owns merged-data normalization, publication/module gates, expansion state and analytics callbacks, so this split does not alter organizer business rules.

Within the permanent `Services` tab, every populated effective event service category uses its own localized titled card. The organizer value is rendered as plain text rather than an unlabeled bullet; disabling the organizer module leaves only the global Booking surface.

Outside the Racebook, the mobile Courses tab is now the first runner surface for these organizer updates: upcoming events are listed before past ones, favorites are pinned first within each group when the catalog loads or refreshes, and favorites remain visible through the fourteenth calendar day after the event date, while a toggle animates the heart and preserves the current order and viewport; unread previews add a `NEW` badge. Non-favorites still disappear after their event date, and every past event disappears from this catalog window on day 15. Guests can see and press the same heart, but the app opens the shared account creation/sign-in prompt before any favorite write. The ordinary catalog exposes its existing race-request form inside the shared leading `?` header menu alongside help and feedback; guided catalog routes omit that menu. Search and quick filters remain pinned below the compact header. In the event sheet, format names and metrics take the full row before the primary (filled) RaceBook action and the secondary (outlined) plan action. Every format stays ahead of one light-green organizer-update panel; that panel initially shows only the newest (or deep-link-targeted) announcement, then reveals the other messages and longer history through `View more`. Pushes deep-link with event, optional format, and update ids so the sheet opens directly on the targeted message and highlights the concerned format. Identified runners persist read receipts only for messages displayed in the panel.

### Racebook Identity Presentation

The runner identity card renders the formatted course date in its compact calendar metadata row and does not render the event date range. Compact metadata typography, calendar/location icons, dot separators, and participation badges preserve horizontal space. The runner-visible emergency row displays only the emergency label and optional contact name beside the localized outlined call action; the normalized number remains an action-only `tel:` value.

## GPX Replacement

Replacing a GPX updates the source `races` row and storage object for that format, then returns parsed stats, detected waypoint ravitos, and a transient elevation profile for the organizer dashboard preview. The dashboard immediately copies the exact returned distance, D+, and D- into the active format form and refreshes the same edition year, rather than waiting for a race-id change that may never occur. Existing saved plans remain snapshots: their `plan_gpx_path`, `elevation_profile`, `planner_values`, and `plan_aid_stations` are not automatically rewritten.

When GPX waypoints are present and the format has no aid stations, the organizer GPX route can create source `race_aid_stations` from normalized waypoints. When station rows already exist, the GPX route preserves them and reports detected waypoints without replacing rows, so station-product links survive. Existing station rows are edited through the aid station route.

Organizer aid station edits preserve submitted station ids so `race_aid_station_products` links survive. Replacing ravitos, station-product links or relay points executes in one locked database transaction per race, so validation or insertion failure rolls the complete collection back. Creating an organizer product and attaching it to its station is also one transaction and cannot leave an orphan product. New or legacy stations default all service flags to enabled unless an organizer disables water, solid food, or assistance explicitly.

Aid station `organizer_details` stores cumulative D+/D-, cutoff time, drop-bag availability, and organizer note on the station row; `stationType` is edited as a two-option Ravito / Base de vie choice (`life_base`, or the existing non-life-base value, defaulting to `solid`/`water` from the services), and `altitudeM` is editable in the ravito detail panel. These fields must still be saved through the organizer aid-station route so existing station ids are kept. In the current organizer UI, ravitos, supporter points, SAS and relay points share one vertical course timeline (filters Tout / Ravitos / Suivi / SAS / Relais, cutoff shown on each ravito, relay and finish row) plus one detail panel that follows the clicked point (full-screen sheet on mobile for ravitos); for a ravito the panel starts with water/solid/assistance/drop-bag/relay toggles, then name, distance, cumulative D+/D-, type, altitude, cutoff, organizer note and products; start time, final cutoff and course notes sit in a full-width “Horaires et consignes” block. When an active-format GPX preview is available, editing a ravito km now recomputes cumulative D+ / D- automatically from the GPX trace and the corresponding form fields remain read-only. The fixed `Départ` and `Arrivée` points appear at both ends of the timeline. In the mobile read-only RaceBook, a ravito card keeps its cumulative kilometer at right and services/cutoff below its name; the separate connector shows the segment distance, D+ and D-. Those segment D+/D- values are computed from cumulative station values, falling back to the first station's cumulative values when there is no previous published ravito.

On mobile, the Racebook presents ravitos on a continuous vertical chronology. Each card keeps the cumulative kilometer, available-service icons, and optional cutoff; the connector before it always exposes distance, D+, D- and, when a plan exists, the pause-excluded expected segment duration. The resolved departure is shown only in the hero. A matched station aligns its compact green clock row with the red cutoff row; pressing the clock opens the targeted plan editor. When passage is late, a semantic warning icon toggles a short explanation. Products, pauses and organizer notes remain outside this timing summary. This is presentation state only and does not alter source station ordering or organizer data.

Ravitos in the organizer editor are always ordered by ascending distance from the start, including after creating a station or changing its km manually. The organizer aid-station route persists `order_index` from that distance-based order so reloads keep the same sequence.



Relay metadata is edited in the Ravitos module without changing nutrition semantics. A point may reference a saved ravito or stand alone. The dashboard derives legs from start, distance-sorted points, and finish. It saves ravitos before relay points, and switching a format to `solo` clears the relay collection. V1 exposes relay data only in the mobile Racebook; planner and nutrition calculations remain unchanged.

For relay-capable formats, the `Ravito / relais` module separates its content into local `Ravitos` and `Relais` tabs. The ravito view is the default on initial mount and is restored after changing format or participation mode; it contains the start card, ordered ravito cards, and finish card. On medium and larger screens, the add action for the active local view is aligned with the module title and removed from the content flow so the tabs sit directly below the header; it stays in the normal flow on smaller screens. The relay view puts its compact derived legs in one horizontal row above the handover-point block; each point card exposes only its name, distance, cutoff, and compact delete cross. The optional persisted passage time and notes stay compatible with existing rows but are not edited in this interface. Solo formats do not show a relay tab. The tab choice is local presentation state and does not alter dirty tracking or save payloads.

The same editor exposes an independent `Suivi coureur` tab when its Essentiel `supporter_points` module is selected, while `Ravitos` remains the default tab. The organizer sidecar loader treats this default-enabled module as selected even while module settings are still loading, so its draft collection cannot be cached as an accidental empty list. A supporter draft can start from an existing ravito (copying its name and kilometer) or remain a new independent course point. When `Accès supporters au même endroit que le point de course` is selected, the editor derives the access coordinates and Maps destination from the active GPX at that kilometer; otherwise it reuses address autocomplete for a distinct parking/access location. It also stores encouragement/assistance permissions, access instructions, and an optional external plan URL. The organizer route accepts incomplete drafts, marks them as unpublished, and atomically replaces the distance-sorted collection. Public RaceBook reads include only complete points; mobile aligns their permission chips with the title/distance header, suppresses an access label equal to the title, and keeps map actions icon-only. This already filtered collection, rather than a separately cached module map, controls whether mobile shows the sub-tab. A supporter-only format is meaningful RaceBook content.

## Organizer Products

Organizer-created products are stored in `products` with:

- `created_by = organizer user`;
- `is_live = false`;
- `is_archived = false`;
- `is_official = false`.

They are linked to stations through `race_aid_station_products`. They are not global catalog products and should not appear in normal product catalog responses.

The organizer ravito cards open a catalog-product picker for existing live products instead of relying on an inline select or a separate products module. The picker groups results by `products.brand`, keeps unbranded items in a "Sans marque" group, and offers quick filters such as gels, bars, liquids, capsules, real food, and other products. Link updates may omit `notes` or send `notes = null`; the organizer API normalizes empty station-product notes to `null` before replacing the station links.

When a runner imports a catalog plan, `/api/plans/from-catalog` copies source station service flags into `planner_values.aidStations`, stores `sourceAidStationId` when available, loads station-product links with the service role, and stores those product suggestions in `planner_values.organizerAidStationProducts` as a fallback snapshot. On saved-plan read, `/api/plans` reloads current station-product links for plans with `race_id` and injects them into the response without rewriting the plan row. The planner UI displays them as priority suggestions on the matching ravito, and the manual product picker for that ravito includes those official products alongside the normal product pool. Selected official products are saved as station supplies with `source: "organizer"`.

Auto-fill must keep organizer products out of its default product pool. On web, the runner can opt in with the "Produits ravito" toggle; when enabled, auto-fill may use the official products for the target ravito in addition to the runner's favorites/candidates. Without that opt-in, organizer products may be used only after the runner favorites the product or explicitly adds it to start/aid-station supplies. When an official product is used at a no-assistance ravito, it remains available at that ravito while personal top-ups still come from the previous assistance point.

Planner `assistanceAllowed` is separate from organizer product presence: it says whether the runner's crew can hand over personal products. Organizer suggestions remain official ravito context and should not be treated as crew availability.

## RaceBook Sponsors

Sponsors are optional and scoped to the selected canonical edition, so all its formats share the same presentation. Any active organizer may prepare the selected sponsor module as a private draft; Signature controls runner presentation, redirects, and aggregate impressions. The editor lazily loads the selected edition's list and supports up to ten rows. Alongside name and optional HTTP(S) website, each row stores a `principal` / `official` / `service` level, an optional short category, and an optional exact contextual placement in Ravitos, Matériel, Accès, or Services. Activation and loading/hero placements remain independent. Ordering sends the complete id/position list to one locked database transaction; partial lists, foreign ids and duplicate positions fail without a partial reorder. Dirty metadata keeps `beforeunload` protection armed until persistence, and edition changes remount the editor. Public click redirects and impression counts stop while the sponsor module is ineffective.

Logos are required raster uploads (PNG, JPEG, WebP, or AVIF, 5 MB maximum) stored under `race-images/organizer-sponsors/{editionId}/`. Organizer routes verify active parent-event membership and the Pro `sponsors.manage` capability for every read/write, then clean replaced or deleted objects. Edition/event deletion also collects sponsor logo paths before the database cascade and removes them afterward. Ordinary runners receive existing active placements only while the corresponding RaceBook passes its normal visibility gate; entitlement downgrade blocks organizer management without changing that public presentation rule.

The public presentation route exposes active placements, hierarchy/category metadata, and counted redirect URLs, never the target website field or counters. Redirects validate the sponsor/race edition pair, increment one aggregate click counter through an atomic RPC under a per-sponsor/network-hash rate limit, and continue to the sponsor site if counting fails. Viewable sponsor surfaces call the separate aggregate impression endpoint with a random view UUID; the endpoint deduplicates, rate-limits, and repeats publication/module/placement checks without storing a runner identity or individual history.

On mobile, pressing RaceBook starts the authorized sponsor lookup and loading-logo warmup before navigation. The loading interstitial remains bonus visibility only: it can show at most two partners for the existing 2.5-second minimum once logos are ready, but it is transient and not the main commercial placement. The stable themed partner block in the RaceBook hero is the principal sponsor surface; it uses a subtle unframed heading and compact tiered rows rather than oversized nested advertising cards. Matching contextual partners can then appear in Ravitos, Matériel, Accès, or Services without being inserted indiscriminately between content cards.

Active partners remain visible in the stable themed sponsor surface, grouped by hierarchy and contextual placement. The former auto-rotating compact carousel is not part of the current presentation.

## RaceBook Visual Identity

The event-level `Identité visuelle` tile is edition-scoped and Pro-only. Non-Pro editions see an upsell. Pro organizers lazily load a working draft, edit strict `#RRGGBB` primary/accent values, upload a valid edition logo, and inspect a compact mobile preview covering identity, tabs, an accent-tinted information card, a primary action, and a route trace. Local edits arm `beforeunload`; the organizer can discard them, save the draft, or reset only the colors to Pace Yourself defaults: forest green `#2D5016` and alpine blue `#3F6F8F`. A `Brouillon non publié` state remains until explicit publication. The shared edition-logo flag is enabled, so a published HTTPS logo is runner-visible.

The logo API accepts only a matching PNG/JPEG/WebP/AVIF signature and MIME type up to 5 MB under `race-images/organizer-branding/{editionId}/`. Every organizer endpoint repeats authenticated parent-event membership and `branding.manage` checks. Publication atomically copies the complete draft to published fields. Downgrade disables the editor without deleting the published identity. Replaced/unreferenced files are cleaned after successful mutations and during edition/event deletion; disabling the UI alone never deletes stored logos.

The existing public sponsor payload transports only resolved published branding. With `RACEBOOK_EDITION_LOGO_ENABLED` enabled, a valid HTTPS logo is prefetched and rendered; disabling the flag forces it to `null` without deleting stored assets. The shared theme resolver owns defaults, contrast text, and derived light surfaces/borders for both colors. Primary styles identity and navigation controls; accent is used beyond the trace for checklist completion, structured relay/SAS/podium cards, decorative location/service actions, positive information and schedule highlights. Mobile waits for that edition payload before revealing content, preventing a slow request from leaving one format on defaults. Layout, typography, neutral card backgrounds, sponsor placements, native navigation, the runner illustration, and semantic danger/warning/info colors remain Pace Yourself-owned.

## Mobile Scope

No mobile organizer editor exists in v1. Ordinary runners see preview-selected private formats in Courses and may create plans from them, but can consume organizer details through the read-only `race/[id]/racebook` screen only when the format is live, `races.racebook_is_live = true`, and there is meaningful non-ravito organizer content. Active event organizers may open a private format's same runner-facing screen for preview. The same organizer preview applies to the Livret supporter: the catalog event details show its entry to an active organizer of the event even when every format is private, and both the app screen and the web page retry `/api/supporter-guide` with the session bearer token after an anonymous non-5xx failure; the route then serves the published snapshots of the edition's preview-visible formats with `organizerPreview: true` and private cache headers. A private format never exposes the guide to ordinary runners or supporters. A masked format has no mobile catalog entry for any role and remains editable only from the authorized web workspace. Aid stations by themselves must not surface the Racebook entry point. The screen never grants edit or admin powers.

Internal PostHog events measure RaceBook opens and repeat opens per stable `race_id`, proximity to race day, tab/ravito/access engagement, external actions, refreshes, and foreground-only active duration. A confirmed Material check or uncheck emits `racebook gear item toggled`; successful non-empty loads and settled persisted changes emit bounded per-item state events so organizer reports can rank checked and missing equipment by unique checklist starters. The owner-scoped database row remains authoritative; untouched empty checklists, failed writes, persistence keys, item notes, and aggregate checked totals are excluded. These events do not change publication/access rules or attach sponsor interactions to runner identities.

The Courses catalog emits a favorite mutation event only after the server confirms the resulting set. The organizer pricing dialog separately emits offer, server-created checkout, and active-entitlement verification steps; these product events do not grant access or replace the Stripe/payment ledger.

The Courses list keeps multi-format event cards compact by omitting the repeated format-choice helper sentence and decorative flag, making the main card surface open format selection, placing the compact format action on the same row as the format-count and distance pills, filling the left rail with the event/format image, and moving the independent animated heart into the trailing header position. Horizontal quick chips beside the advanced filter action filter favorites or the `< 30 km`, `30–60 km`, and `60+ km` distance bands in memory. The onboarding use of the shared card may retain the guidance. This is presentation-only and does not change organizer format visibility or grouping.

Runner onboarding now reuses the ordinary Courses and RaceBook routes. RaceBook onboarding requires a deliberate two-character search, shows only results that satisfy the existing runner-visible publication/content gate, and removes the competing plan action before format selection; its guide parameter cannot expose an unpublished organizer preview or change publication state.

## Commercial Offer Supersession

The current publication gate is edition-scoped Visibilité/Essential/Complete/Signature, documented in [Organizer Commercial Offers](organizer-commercial-offers.md). A paid or admin entitlement replaces new admin publication requests: organizers can publish complete formats immediately after the webhook or audited complimentary grant activates the edition. Complimentary actions are visible only to a trusted admin and do not create Stripe payment rows. Notifications and duplication require Complete; relay writes, official station products, sponsor management and branding require Signature. Assisted import is no longer a paid capability since 2026-12-02: every organizer of the event may run it, within three analyses per account and rolling 24 hours. Historical publication requests remain audit/compatibility data, and legacy RaceBook/Pro rights map to Complete/Signature.

Manual empty edition creation remains free and unlimited. Only cloning the previous edition requires Pro. An entitlement covers all current and later formats of the edition and every active organizer membership for the event.

The pricing dialog snapshots and displays the selected event and canonical edition before checkout. A database backfill attaches legacy/imported dated formats that were created without `edition_id`, and an invoker trigger atomically creates or reuses the matching event/year edition for future service-side inserts.

## Organizer form interaction

The shared Organizer form kit changes authoring presentation only: field errors are connected to their fields and appear after blur or attempted save; additions are local drafts and do not create placeholder records. `SaveStatus` is a polite sticky status and does not replace autosave or server-side validation. Completion keeps the required minimum separate from completed-section counts; structured content is authoritative, while historical-only content is marked to migrate. Publication dirty state compares canonical content rather than modification timestamps.

Compatibility wrappers preserve existing editor callbacks while fields migrate to the shared primitives; URL normalization and coherence warnings remain client-side guidance, never new publication blockers.

Structured services, equipment items, aid stations, and sponsors use valid local drafts instead of persisting placeholder rows. Historical service copy remains visible and is explicitly marked for migration rather than counted as structured completion.

## Organizer field search (2026-12-17)

« Rechercher un paramètre » sits atop the section navigation of the content view and also opens with Ctrl+K / ⌘K. It reuses the shared `CommandPalette` over `buildOrganizerFieldSearch` (`dashboard/field-search-index.ts`):

- Event parameters are listed once (group « Événement »); format parameters once per format of the selected edition (group « Format · <series name> », matched by the format name), so « barrière horaire ultra » lists the cutoff of that format first. Matching ignores case and accents and also uses synonyms (« BH », « heure limite », « dossard », « parking »…).
- A module disabled for a tab (`enabledCompletionModules`, i.e. the « Gérer les sections » settings) never yields a result. The aid stations of the open format are listed by name once its sidecars are loaded (group « Ravitos · <format> »).
- Choosing a result goes through the same path as the navigation: `handleTabChange` (background save of the current scope) or `saveCurrentScopeInBackground` before a module change. No value is written by the search itself.
- The field is then found by its `data-organizer-field` anchor (`organizerFieldAnchor(label)`, `dashboard/field-anchor.ts`), which every shared field wrapper (`TextField`, `NumberField`, `TextAreaField`, `SegmentedChoice`, `OptionalModule`, form-kit `Field`/`FieldGroup`/`SwitchRow`/`FileField`, `AddressAutocompleteField`) sets from its visible label. `waitAndRevealOrganizerField` (`dashboard/field-search-reveal.ts`) waits up to 4 s for the asynchronously loaded module, opens the aid station first for a station result, then scrolls to the field, focuses its first control and highlights it for 2 s. When the field is not rendered (format inheriting the event section, optional block not added), the editor top is shown instead.
- An index entry lists the exact UI labels it targets: `field-search-index.test.ts` fails when a label is renamed in the editors without updating the index.

## Gotchas

- Course weather (2026-11-23, lot 1; inline since 2026-11-25): the RaceBook screen (`apps/mobile/app/(app)/race/[id]/racebook.tsx`) shows a compact display-only MET Norway weather row inside each card of its Course › Ravitos list (start, aid stations, finish) — at the runner's planned passage with a linked plan, over the field's likely passage hours otherwise — and one status/attribution line under the list (`components/course-weather/CourseWeatherPassage.tsx`). It is fed by `GET /api/race-weather`, not by this data; it changes no stored row, no pacing or nutrition calculation and not the organizer weather plan.
- Course terrain (2026-11-26, lot 2): the RaceBook Course › Tracé profile card (`apps/mobile/app/(app)/race/[id]/racebook.tsx`, `RacebookElevationProfile` `terrain` prop) draws a display-only OpenStreetMap terrain band under the curve, a class-share summary and « © OpenStreetMap contributors » (`components/course-terrain/`). It is fed by `GET /api/race-terrain`, not by this data; it changes no stored row and no pacing or nutrition calculation.
- The Livret quick-return header (`apps/mobile/hooks/useQuickReturnHeader.ts`) is presentation-only: the compact hero and Livret/plan switch hide and reappear on scroll, and nothing about the data, publication, partner, offline or analytics contracts described here changes.
- The Courses quick-return header (`apps/mobile/hooks/useQuickReturnHeader.ts`) is presentation-only: it hides and reveals the header and sticky search card on scroll and does not change the catalog reads, favorites, unread updates or analytics described here.
- Address autocomplete (`/api/location-search`) and catalog plan creation (`/api/plans/from-catalog`) rate limit through the DB-backed `checkRateLimitAsync`; the in-memory limiter is not relied on across serverless instances (2026-11-22).
- Organizer-facing French consistently uses informal address, correct accents, and explicit singular/plural labels; technical analytics vocabulary stays out of helper copy.

- Organizer deletion prompts use accessible dialogs for destructive GPX/format actions; ordinary repeatable-row removal uses undo instead of browser confirmation.
- Successful public-facing organizer writes invalidate the public cache of their race, edition and event after the durable mutation, and the shared public lists when what they show changed (or when that cannot be established): format/event metadata and images, edition visibility or dates, Livret publication/restoration, ravitos, and deletions. Cache invalidation remains best effort and never changes API inputs or outputs.

- The mobile app prompt also never shows after a cookie answer given in the same page view, nor on pages with their own store buttons (`mobile-app-prompt-paths.ts`). Since 2026-11-23 it renders as a thin bottom bar rather than a card; the spotlight suppression above is unchanged.
- Shared web prompt dismiss controls use a 44 px target. Planner breadcrumb and landmark cleanup is presentation-only and does not change organizer membership, publication, acquisition routing or Mobile App Prompt coordination.

- The Courses visual-alignment pass keeps the same event/format rows, organizer preview exception, favorite scope and update panel. Opaque sticky chrome, protected date text and a lighter heart do not change organizer publication or visibility.

- Mobile plan preview/paywall UI consumes existing course facts only. Its start-time display resolves organizer schedule then ordered waves and does not modify organizer data.

- The RaceBook and catalog plan CTAs resolve only the runner's plan for the exact format and open its editor even when editing is locked; they do not change organizer publication, source data, or module access.
- Runner monetisation does not alter organizer catalog, RaceBook, GPX, or official aid-station visibility. Free previews may use those source facts; paid runner access applies only to personalized plan detail.

- The mobile Courses root now shares the standard loading, recoverable-error, and empty-state presentation and retains pull-to-refresh. Retry and refresh must repeat the existing catalog/organizer-membership reads without weakening masked/private/public format gates or changing organizer preview access.

- Retiring runner-owned standalone races does not change Organizer draft formats, GPX authoring, publication states, or membership checks; those writes remain service-mediated.
- Catalog plan intent is measured by `catalog create plan clicked`; only event-backed formats carry public event context for organizer/report filtering. Personal races remain measurable globally without being attributed to an organizer event.

- The admin publication manager exposes Visibilité plus the three paid packs through full-row radio targets, then four distinct origins for a paid pack: Admin, Paiement Stripe, Paiement par virement, and Offert. Admin/Offert are editable grants; selecting a new virement preloads read-only canonical HT and zero VAT, requires the customer's name and address, accepts an absent SIREN but validates it as nine digits when present, previews the PDF on demand, and writes its real ledger plus immutable invoice facts. Restoring Stripe or an already-recorded virement still requires a matching valid path.
- Keep the optional-SIREN rule aligned across the admin form, preview route, persisted legal snapshot, and final PDF; an empty value is `null` and must not create a blank document line.
- Generating a missing historical invoice is not a new purchase action. Keep it on the existing paid bank-transfer row and reject non-EUR, taxed, inconsistent, or already-invoiced rows instead of rewriting their history.
- A successful organizer membership check and URL signature are not enough if the relative signed path is rooted at the project host. Keep `/storage/v1` when returning Supabase's `/object/sign/...` response or the browser receives `requested path is invalid`.
- Keep the route and format-publication RPC authorization aligned: active event membership or trusted Auth `app_metadata` admin. Never require an artificial membership row solely for an admin format toggle.
- Sponsor impression regression checks use an existing format whose event and RaceBook are already published and whose preview is visible. Do not make an arbitrary format public inside the fixture: publication completeness and edition visibility remain organizer-domain invariants enforced by triggers.

- Publication checkout inspects populated module tables before contacting Stripe. Branding presence is checked through the real `edition_id` key; do not assume every Organizer content table exposes an `id` column.
- Keep branding inside the format publication: saving or uploading changes only the draft and cannot change runner output until a format publication succeeds.
- Do not fold the official edition logo into sponsor placements or sponsor click reporting; both asset families share a bucket but use distinct prefixes and contracts. Its runner rendering remains controlled through the enabled shared feature flag.
- Keep the structured mobile collections inside the one published snapshot boundary. A missing publication makes the RaceBook unavailable rather than mixing a snapshot with direct RLS reads; clients have no compatibility fallback to draft tables.

- L'action `Importer les informations` accepte la sélection de plusieurs PDF/images dans l'interface. En complément, le crawl de la page principale peut charger au plus deux PDF same-origin lorsque l'URL ou le libellé du lien les identifie explicitement comme PDF; chaque téléchargement garde la limite de 25 Mo et l'extraction texte celle de 100 pages. L'extraction PDF texte conserve le numéro de page lorsque le parseur le fournit pour un document envoyé. Une très longue ligne garde un extrait centré sur la donnée détectée, borné à 2 000 caractères pour la preuve et 500 pour la valeur; les claims documentaires équivalents sont dédupliqués et limités à huit par scope et champ pour chaque document afin qu'un roadbook verbeux ne rejette pas la découverte. Les images et PDF sans texte nécessitent encore un OCR ; aucune donnée n'est inventée en son absence.
- Les documents sélectionnés par `Importer les informations` sont limités à 25 Mo par fichier et transférés directement depuis le navigateur vers le bucket privé temporaire `organizer-imports`, afin de ne pas traverser la limite de charge utile Vercel. Le transfert TUS est reprenable, découpé en blocs de 6 Mo, affiche une progression agrégée et peut être annulé; un échec ou une annulation nettoie les objets déjà terminés. Un PDF seul peut lancer la découverte sans URL principale. La session conserve uniquement les chemins nécessaires aux deux passes; apply, annulation ou nettoyage d'expiration supprime les objets. Les PDF texte sont lus page par page; les scans et images sont envoyés tels quels au modèle (40 pages scannées et 18 Mo par analyse, 5 Mo par image) et leurs valeurs restent « À vérifier », jamais présélectionnées.

- Format-specific bib pickup is an explicit opt-in override. When `races.organizer_details.bibPickup.overrideEnabled` is false or absent, runner-facing reads use the event pickup; the format editor keeps GPS/autocomplete fields hidden.
- Format-specific access is also an explicit opt-in override. An explicit `false` inherits event access even if stale format fields remain; only historical JSON with an absent flag and meaningful access data may retain the former merged behavior.

<!-- NEEDS REVIEW: 2026-12-02 — gotchas below predate the assisted-import rework and were not re-verified against the new scraper. -->
- Keep automatic generic discovery same-origin, hint-filtered, and capped. Explicit headings on the primary page may establish formats, and KMS-style `Event:Format 16KM 385m D+` labels are normalized without merging equal type names at different distances. Repeated registration calls-to-action must not override a high-confidence multi-format classification. Automatically linked PDFs require an explicit PDF signal and remain bounded evidence sources. Explicitly supplied additional official URLs may be cross-origin because the admin selected them, but they must still be classified and evidence-grounded before contributing claims.
- Do not interpret each `additionalUrls` entry as one format. A registration, result, logistics, or unusable page stays auditable without becoming a candidate. The legacy parser-only `formatUrls` option retains its former authoritative behavior for old one-pass callers.
- Reconstruct GPX only from complete public GeoJSON line geometry embedded in the fetched HTML. Do not infer a route from map tiles, screenshots, private endpoints, or isolated markers.
- Do not use `races.created_by` to authorize claimed public race edits.
- Do not expose organizer JSONB fields through public/mobile broad selects accidentally; public surfaces should keep explicit column selection.
- Keep emergency contact data event-scoped in `race_events.organizer_details`; do not copy it into every format or expose it outside the deliberate published Racebook read.
- Keep organizer website and social-link normalization inside the shared details schema: valid domain links may gain an `https://` prefix, while arbitrary text and non-HTTP(S) protocols must still fail validation.
- Do not let ordinary runner access bypass the mobile Racebook's three-part gate: catalog-live format, `racebook_is_live = true`, and meaningful organizer content. The only preview exception is an authenticated active organizer for a preview-selected format; masked formats and unrelated users must see the unavailable state.
- Keep masked formats absent from the mobile application for runners and organizers, while preserving them in the authorized web workspace so they can be reactivated. Private formats remain visible to runners for plan creation; only active organizers receive their enabled but lightly grey RaceBook preview action.
- Keep mobile edition rollover presentation-only and keyed by `edition_id`. Never infer edition identity from event or format names, and never write visibility flags merely because the older edition passed its 14-day display window.
- Do not make the new route sketch or elevation-profile blocks part of the availability gate. They are best-effort visuals and must stay optional when stored GPX/elevation data is missing. If a measured GPX/profile is materially shorter than `races.distance_km`, mobile must disclose the covered and advertised distances rather than stretching the profile, scaling the interactive cursor totals to the full race, or implying complete coverage.
- Do not treat the per-format GPX display switches as GPX deletion or publication gates. They preserve the stored source file and only control the corresponding RaceBook visuals.
- New organizer formats start private (`is_live = false`, `racebook_preview_is_visible = true`, `racebook_is_live = false`); first entitled publication makes both course and RaceBook public and records the durable unlock timestamp.
- The two-pass import keeps a newly confirmed incomplete format at `data_status = draft` and `is_live = false` until its date, location, positive distance, and source are known. D+ and GPX remain optional; completion makes the format eligible for publication but leaves it private.
- The normal Organizer format editor participates in the same lifecycle. Saving the last missing date, location, positive distance, or source changes the imported row to `complete` while keeping `is_live = false` and `racebook_is_live = false`. Clearing a required catalog value makes the row a hidden draft again. The dashboard exposes the draft state and the remaining required fields after reload.
- Before the first pricing dialog opens, the dashboard checks the selected edition for an effective format name, date, location, positive distance, and official source. Missing data redirects attention to the format editor instead of deferring the error until an offer is chosen.
- Do not make organizer-created products live just to show them to runners; use planner import suggestions.
- Do not auto-create `race_event_updates` rows on organizer saves, publication approval, image upload, or GPX replacement. Runner notifications stay manual.
- Format scope changes the title and in-app context, not the follower source: delivery still targets users who favorited the parent event.
- Deleting an organizer update removes it from runner history but cannot retract a notification already displayed by the operating system; keep the confirmation explicit and retain push delivery logs.
- Do not let the mobile Courses sheet grow unbounded by default. Keep one announcement visible in the post-format light-green panel on first open and reveal the other messages plus longer archive only after an explicit runner action.
- Do not add separate grants or RLS policies for organizer JSONB columns on existing source tables; route membership checks and table row policies remain the access boundary.
- Do not auto-sync existing saved plans after organizer source edits. Official ravito product links are read-time response overlays only; service flags, GPX, station distances, pacing, and runner supplies remain stored plan data.
- Do not use `user_metadata` for admin claim approval or revocation checks.
- Do not leave approved claims in the admin pending-review queue; once membership exists, the request belongs only in the active-access list.
- Verify the live `race_events` schema before adding new event-level columns; the create-table migration is not visible in this repo.
- Direct organizer creation creates catalog-visible events and an immediate owner membership; this does not publish any Racebook.
- Social-proof publication is an acquisition/editorial action, not RaceBook publication or organizer entitlement. It requires a previously published RaceBook plus trusted-admin authorization and never changes event, edition, format, membership, payment or module state.
- Keep organizer import bootstrap query parsing in the `/organizer` server page unless the client dashboard is explicitly wrapped in Suspense; direct `useSearchParams` usage otherwise breaks the production static build.
- Keep the initial Organizer bootstrap authorization tied to the active memberships already loaded in that request. A query-string `eventId` alone grants no access, and this response must stay free of GPX and module-specific sidecars.
- Keep edition-level effective capabilities aligned between Organizer bootstrap and `GET /api/organizer/events/[id]`. The dashboard replaces its bootstrap event after selections and mutations; omitting a complimentary grant from the event-detail projection silently relocks Analytics for non-Signature editions.
- Keep heavy Organizer data module-scoped. The event overview must remain usable without loading format GPX, source course points, products, announcements, or follower totals.
- Keep Organizer cache invalidation aligned with mutations. Never reuse a sidecar snapshot after ravito, relay, or station-product writes; never reuse a GPX preview under a different `gpx_storage_path`; clear all route-local entries when the authenticated user changes.
- Do not apply a second stale module gate after the published supporter-point collection has been normalized. The route/RLS contract has already excluded inactive or incomplete points; mobile must surface its `Où encourager` sub-tab (organizer `Suivi coureur`) when that collection is non-empty.
- Do not require a second address when supporter access is on the course. Derive and persist the GPX coordinate at the point kilometer; if the GPX cannot resolve it, keep the draft visibly incomplete until the organizer supplies a GPX or a separate access address.
- Do not let browser switches grant entitlement. The service-only publication RPC checks the active paid RaceBook tier and atomically records publication provenance on first publish. Its invoker-security body must not query `auth.users` directly; the trusted-admin predicate is isolated in the private service-only boolean helper.
- Keep publication-switch persistence format-scoped. An incomplete dirty format may remain open without blocking the switch for another complete format; only the format whose switch is used must finish its foreground save first.
- Keep first-publication readiness tied to the clicked `race_id` and that race's `edition_id`. The event's `is_current` edition may differ from the year selected in the dashboard and must not redirect or reject the request.
- Do not bulk-duplicate common event details into every existing format. Equipment is inherited while `mandatoryEquipment.overrideEnabled` is false; only an explicitly checked format stores and uses its own full equipment list.
- Treat the equipment override as tri-state while parsing historical JSON: explicit `true` replaces the full list, explicit `false` inherits the event list even if stale race items remain, and only an absent flag may infer a legacy override from stored differences.
- Do not move the active weather plan to race scope without revisiting preview, mobile Racebook, sync, and documentation rules; the current contract is one event-level plan shared by every format.
- Keep event-level bib pickup as the inherited default. A checked format override stores its own `locations[]` and nested `slots[]` in `races.organizer_details`; its dirty module must be saved and cleared with the other race-detail modules during navigation autosave. Preserve the legacy single-location/free-text fallback when reading historical rows.
- Start and finish times shown above the `Départ, ravitos, suivi coureur & relais` tabs belong to `races.organizer_details.schedule`; saving only `race_aid_stations` silently drops those edits on tab or format navigation. An existing SAS disables the common departure input because the earliest SAS time prevails.
- Background navigation must keep dirty revisions and save queues scoped by event/race. A completed save from one format must not clear newer edits from another format or reload the previous tab over the current one.
- Structured collection autosaves must compare the saved revision with the current revision before accepting a normalized response; a pending edit must trigger the next serialized save.
- A collection that was not loaded is not an empty one. Autosave waits for every collection the enabled sections need (`getRequiredCourseCollections`), and relays are written only when their section is on and their list was loaded: a PUT of an unloaded list would delete the stored points.
- Never key a loading effect of the dashboard on the access token. `useOrganizerSession` returns `authHeaders` with a stable identity and a live `Authorization` getter; depending on the token itself reloads the event over the text being typed at each renewal.
- When a save returns after further typing, adopt only the ids of the new points (`collectSavedDraftIds`, `withSavedDraftIds`). This relies on the PUT routes returning rows sorted by distance, then by submission order.
- Ignore late ravito/product/GPX responses when their race id is no longer active; immediate tab navigation otherwise lets stale sidecars overwrite the newly selected course.
- Keep per-format header completion based on each format's persisted ravito count. Reusing only the active tab's loaded ravito state makes completion points move between formats during navigation.
- Keep completion percentage eligibility separate from tile status. Optional data may turn its tile green, but it must not move a bar; a checked empty format-equipment override is the deliberate conditional exception and must lower that format until one item is added.
- Do not bypass the organizer GPX route when a GPX is selected during format creation; the client still has to create the race first, then import the file server-side.
- Do not rely only on the event reload to refresh active-format GPX metrics: the active race id stays stable on replacement, so the form must consume the successful response and preserve the race's edition year explicitly.
- Do not let the review-stage website import create or reassign another `race_events` row. The flow enriches only the currently selected organizer event and formats that remain attached to it.
- Do not replace existing source ravitos from organizer GPX waypoints; use the ravito editor to preserve station ids and product links.
- Do not rely on manual insertion order for organizer ravitos; distance from start is the source of truth for both UI order and persisted `order_index`.
- Do not infer yearly organizer grouping from `races.name`; use explicit `races.edition_group_id` and `races.series_name`.
- Keep the Organizer's single format-name field synchronized to both `races.name` and `races.series_name`; `edition_group_id` remains the stable cross-edition identity.
- Do not reintroduce a date-based organizer edit lock without a new explicit business decision; active membership currently authorizes both past and future edition maintenance.
- Do not re-open manual editing for cumulative D+ / D- in the organizer ravito form while GPX-driven interpolation is the source of truth; km edits must keep recomputing those values from the active GPX preview.
- Keep a UTF-8 regression test around route-local organizer copy when touching French labels on ravito cards or related dashboard text; mojibake should fail tests before it reaches the screen.
- Organizer event images are accepted through the server-side event image route, and format images through the server-side race image route. Both accept PNG, JPEG, WebP and AVIF up to 5 MB, validate the decoded raster and persist a bounded WebP with long cache headers; do not expose direct Storage writes from the dashboard client.
- Deleting a format must preserve saved runner plans by relying on the `race_plans.race_id` detach behavior rather than deleting plan rows.
- Keep organizer dashboard UI additions reuse-first: search existing route-local dashboard components and shared web primitives before adding another component.
- Dashboard onboarding is membership presentation state. It must not alter event content, edition entitlement, publication state, or the section configuration completion marker; closing or finishing it only stamps the active organizer membership.
- Opening visibility controls for the last guide step is temporary presentation state. It must neither persist a visibility choice nor leave the panel forced open after the guide moves away or closes.
- Keep the `Course` module free of duplicate/preview/show-hide action clutter; only the format delete action belongs in the `Formats & GPX` title row.
- GPX source deletion is a separate confirmed action inside the format GPX panel. It clears the source file and GPX-only metadata, hides both RaceBook visuals, and preserves distance/D+/D-, ravitaillements, and existing plan snapshots.
- Keep format-location inheritance explicit: an unchecked `Lieu différent de l'événement` must restore the current event location snapshot while still rendering it as inherited, not as a custom override.
- Keep new-edition dates, the optional duplication control, and the request progress status inside the shared dialog. While creation is pending, keep the dialog open, announce its busy state, and disable edits or dismissal until the request settles. The edition selector stays in the main header; creation, import, notification, and destructive actions remain grouped in the secondary action menu, separate from frequent selectors and publication.
- Keep edition visibility and deletion membership-checked on the server. Deletion must use the database transaction boundary, must not detach orphan formats, and must retain at least one edition for an event.
- Re-showing an edition may restore complete course rows, but must never silently republish its Racebooks after they were hidden.
- Keep website-import writes conservative. Manual confirmation is the guardrail, and v1 should not overwrite existing race thumbnails or GPX files when those source assets are already present.
- A website-imported format without a GPX may still be complete when the catalog minimum is verified. Preserve `gpx_storage_path`, `gpx_path`, and `gpx_hash` as `null`; do not create a placeholder or upload an invented GPX file.
- Do not purge expired import sessions directly in SQL. The hourly web cleanup removes every manifest Storage object before deleting the row.
- Do not use the website-import quality score as authorization or automatic validation. It is only a transparent summary of coverage and heuristic source confidence for the organizer review.
- Keep existence and completeness separate. A credible incomplete candidate must remain confirmable, and confirmation may create a hidden draft with missing fields.
- Bind discovery to the selected canonical edition id. A date found in a source is a claim to review, never authority to retarget the session silently.
- Do not accept raw review values on apply. Only decisions and claim ids from the unexpired event/edition/session-bound signed field snapshot may be selected, with one decision per scoped field.
- Keep automatic generic exploration same-origin, hint-filtered, size/time-limited, and bounded. Additional official URLs are classified sources, while missing formats stay addable manually in the first review.
- Do not treat every kilometer mention as a format. Ravito distances, barriers, age categories, result archives, prices, and training-analysis blocks need a course-level signal or a named format context.
- Never consolidate candidates or bind an existing format from distance alone. Anonymous detections remain separate until the organizer supplies or confirms identity evidence.
- During website import, scope format matching to the validated event year. A same-name format from another year is a series reference for `edition_group_id`, not the update target for the new edition.
- Do not infer missing elevation. A downloadable GPX may supply D+/D-, but without one the recap must leave D+ missing rather than create a plausible-looking value.
- Keep the website-import review panel on a definite viewport-relative height and explicitly prioritize its flex layout. A `max-height` plus conflicting `grid` / `flex` classes can clip the recap instead of making its center panel scroll.
- Do not rely on geocoded JSON alone for publication or catalog reads. Event `location`, race `location_text`, bib `location`, and access address strings remain the primary runner-facing text contract, while the geocoded objects are additive metadata.
- Keep organizer dashboard copy properly UTF-8 encoded. The event/format editor renders accented French labels directly from source strings, so mojibake like `Ã©` on tabs, dates, or image labels is a user-facing bug, not a cosmetic doc issue.
- Keep `/api/admin/organizer-claims` resilient to secondary-read failures. Missing yearly-edition rows or unavailable organizer-identity enrichment should degrade the admin tab gracefully instead of hiding the whole review queue.
- Keep direct organizer assignment and e-mail autocomplete admin-only and server-side. The browser may receive only the bounded matches for its current query, never the Supabase service credential or the complete Auth user list. A missing e-mail must remain manually enterable and be returned as a confirmable not-found result; account invitation/creation happens only after the admin confirms. Keep `/reset-password` in Supabase's allowed redirect URLs and pass it through the invite endpoint's `redirect_to` query parameter. Supply the canonical name as `data.event_name` for template display only; authorization still comes exclusively from active membership. Existing-account notices must be sent only after the membership succeeds, must link to the selected event, and must not be duplicated for a newly invited account. Assignment must not implicitly publish or unpublish the event or its Racebook formats.
- Do not restore an admin RaceBook publication switch. Admin records commercial purchases and invoices; organizer format controls remain the sole normal visibility UI.
- Migration `20260820135823_add_racebook_publication_control.sql` intentionally resets organizer-managed Racebooks to hidden/unapproved for one safe revalidation pass; it keeps their courses visible in the catalog.

- The complete Organizer event list must remain admin-only. It may be returned only after the server verifies trusted `app_metadata`; non-admin users remain limited to active `race_event_organizers` memberships.
- The runner RaceBook replaces the global app bar while focused with exactly five contextual tabs. It has no bottom-bar exit: the hero return action and Android hardware back replace the route with its known Courses or Plans origin. The branded expanded hero becomes a solid-primary sticky header; a valid emergency contact keeps its call control and one Links action exposes valid organizer destinations in a sheet. These are read-only presentation rules and do not grant, publish, or mutate organizer modules.

## Runner format-sheet polish

The runner catalog presents organizer RaceBook availability independently from plan availability. Unpublished RaceBooks of upcoming formats render a disabled `Bientôt disponible` action (a past format without a RaceBook shows no RaceBook action), while past formats keep RaceBook access and expose a plan action only for an existing owner plan. Organizer publication authority is unchanged.

Trail signature (2026-11-09): runner RaceBook presentation only. The ravito and supporter timelines use a dotted trail rail, the hero may show faint contours derived from the published course profile (never when `gpxDisplay.showElevationProfile` is off), hero metrics typeset units as map-style cotes, and the course essentials card uses a ridge-line divider. Organizer data stays read-only; publication, module visibility and ownership are unchanged.

Supporter Guide delivery keeps the same publication boundary: the public guide and followed-plan context consume only complete published supporter points. The mobile RaceBook no longer exposes the current supporter sub-tab, but that UI change does not alter organizer drafts, publication eligibility, module settings, or the immutable publication payload.

Trail signature iteration (2026-11-11): runner presentation only. In-page RaceBook Course, Profile and plan view selectors become trail tabs, map/transport links and the catalog format RaceBook action become signpost buttons, catalog format distance/D+ read as cotes, tab-bar blazes move to the left of the selected icon, the hero contours are lightened and the elevation profile gains a decorative summit flag and iso-line echo. No query, row, payload, navigation target or analytics event changes.

Trail signature iteration 3 (2026-11-11): presentation only. The active-state accent becomes a tri-color line (light green, amber, dark green in fixed 2:1:4 proportions) under the selected tab-bar label, the active in-page tab and the active Livret/plan segment, and RaceBook map/transport links plus catalog RaceBook actions are drawn as textured direction signs. No query, row, route, purchase gate or analytics event changes.


## Mobile presentation

The mobile catalog (`apps/mobile/app/(app)/catalog.tsx`) now shows its quick filters as kilometre-milestone `ChoiceChip`s behind a compass filter button (Favoris first, heart variant) and the race sheet favourite as a forest `HeartMark`; this is presentation only — queries, favourite writes and analytics events are unchanged. Since 2026-12-31 its search is the shared `SearchField` (magnifier, clear button); behavior is unchanged.

`RaceEventSummaryCard` (catalog race card) shows the RaceBook availability as a `StatusPill` wristband, counts and distances as `Cote`s, the favourite heart on the title line and a « Voir les distances » sign. It draws no course profile (removed on 2026-11-11) and the catalog no longer fetches format profiles. No data contract changes.

The RaceBook screen (`apps/mobile/app/(app)/race/[id]/racebook.tsx`) renders its last-minute update through `components/racebook/TapeAlertBanner` (orange/white tape strip, 44-point expand toggle) and passes the resolved start time to the plan invitation card; online data loading and writes are unchanged; when the API is unreachable it shows the device copy of the last published RaceBook (see `docs/03-business-rules/mobile-offline-access.md`).

`RacebookGearSection` presents mandatory gear as a stamped checklist (session-stable stamp rotation, static dotted progress trail, 44-point rows); gear-check storage and partner slots are unchanged.

The RaceBook Course tab (Tracé, Ravitos, Où encourager) uses `TrailTabs` with `stretch` + `scrollable`: tabs share the full width, the active one on a raised painted wooden plank and the others on flat bare-wood planks. The Livret / plan bib switch is 56 points high (`RACE_WORKSPACE_SWITCH_HEIGHT`).

The RaceBook hero back blade is painted in `onPrimaryColor` with a `primaryColor` chevron, and its round actions are watch `IconAction`s, so their contrast follows the organizer branding pair.

The RaceBook Course map and profile cards open fullscreen through watch `IconAction`s (labels `racebookMapExpand` / `racebookProfileExpand`) instead of ad-hoc square buttons; behaviour unchanged.

The RaceBook weather alert renders through the same `TapeAlertBanner` as the last-minute message (replacing the former inline alert card); data unchanged.

The unread organizer-update marker (« NEW ») is a brand `StatusPill` wristband on event cards and in the update list; reads and writes are unchanged.

Sheets and modals use the shared `SheetHeader` (dotted trail handle, slender blaze, title, watch close button) and collapsible groups use `AccordionSection` (km borne with a count or icon, forest trail along the open content); UI only, data and queries unchanged.

RaceBook access transport rows open a detail sheet (accordions with an expandable trail until 2026-12-18); the `racebook access detail opened` event is unchanged and fires on each opening.


The RaceBook Course map and profile cards are drawn without the contour corner (`contours={false}`), keeping the course visuals uncluttered.

The RaceBook hero no longer draws the course contour lines behind its header (the published elevation profile is still shown in the Course tab).

RaceBook onboarding guide cards now float above the RaceBook tab bar, and the post-tour « Envie d'aller plus loin ? » offer waits until the runner has opened two other tabs; « Créer mon plan » is a trail sign on the same creation path as the Course invite. Data and events are unchanged.

Guided screens never auto-open the keyboard; a guide card's acknowledgement is a secondary ticket when a ground-arrow skip sits beside it, and onboarding copy must match the real layout (RaceBook tabs are at the bottom).

## Related Docs

- [race_event_claims](../02-database/tables/race-event-claims.md)
- [race_event_organizers](../02-database/tables/race-event-organizers.md)
- [race_aid_station_products](../02-database/tables/race-aid-station-products.md)
- [race_relay_points](../02-database/tables/race-relay-points.md)
- [Nutrition Algorithm](nutrition-algorithm.md)
- [GPX Import](gpx-import.md)

Lot 6 keeps organizer data read-only in the runner experience: official station identity/services show an explicit locked treatment, failed catalog images collapse their decorative rail, and RaceBook distances, ranges, elevation labels, and passage clocks use the shared localized formatter. These changes do not change publication, module visibility, or organizer ownership.


Address suggestions in every organizer location field now come from Photon and Nominatim merged (OpenStreetMap data, storable coordinates). The stored location object, its `source`, the canonical text field and the manual free-text fallback are unchanged.

Progressive plan disclosure (2026-11-09): the plan is optional in the RaceBook. Runners without an owned plan for the format see no `Livret officiel | Mon plan` switch, no `Temps prévu`/`Allure` hero metrics and an unattached hero; the only plan entry is the discreet `RacebookPlanInviteCard` at the end of the Course route/ravitos sub-tabs (hidden in guided RaceBook onboarding, for past races and when D+ is unknown). Once a plan exists, the switch (labelled `Mon plan`) and plan metrics appear and the plan keeps enriching the Livret. This is runner presentation only: it reads and writes no row of this domain.

RaceBook polish (2026-11-09): the runner hero keeps the format/event thumbnail but renders it blurred (`blurRadius` 24) under a 90% organizer-primary veil, so no artwork text is readable behind the identity, omits the default `Solo` participation label, appends a `J-N`/`Aujourd'hui` countdown to the date line (hidden after race day), and moves its expanded block up with the collapse so titles never overlap and metrics are never clipped. Runner wording was simplified (`Où encourager`, `Barrière horaire`, `Sac d'allègement`, `Nourriture`, `Relais {n}`, weather-alert and partial-route sentences). Access transport notes turn pasted URLs into labelled buttons (`Réserver ma navette` / `Ouvrir le lien`) and bib pickup addresses without an organizer maps link fall back to a Google Maps search (`lib/racebookTextLinks.ts`). Profile cumulative tiles show `—` until the runner touches the curve. This is runner presentation only: no row, contract or tracking of this domain changes.

## Pre-publication checks

Before a format or edition publication, the server builds the draft snapshot and runs the pure checks of `apps/web/lib/racebook-publication-checks.ts` (edition dates read from `race_event_editions`):

- **Blocking**: an aid station still named `Nouveau ravito` (the editor's default) or with an empty name; an intermediate aid station at kilometre 0 or less (it duplicates the start card). `POST /api/organizer/races/:id/publications` answers 409 with `checks`; the edition bulk route answers 409 with the blocked format names and publishes nothing.
- **Warnings (never block)**: one place name (accent-, punctuation- and `St`/`Saint`-insensitive) used by a ravito and a supporter point more than 0.5 km apart (supporter points between ravitos stay legitimate); a format date outside the edition start/end dates; event/format names, locations or course points starting with a lowercase letter.

`GET .../publications?includeChanges=true` returns `checks` and a `partnerSlots` summary; the publish dialog (`publication-review.tsx`) shows blocking items in red (Publish disabled), warnings in amber, and the slots that will still show Pace Yourself affiliate links with an invitation to replace them (Signature).

## Partner slots (emplacements partenaires)

The Matériel (Decathlon) and Services hébergement (Booking.com) cards are partner slots. They show the Pace Yourself affiliate link by default. With Signature and the selected `sponsors` module, the Sponsors section exposes `Emplacements partenaires` below the sponsor form: per slot the organizer keeps the affiliate link, picks one of their edition sponsors (with an optional 120-character text) or hides the card, and sees per-slot views and clicks. Choices are draft content published with the RaceBook snapshot. See [race_event_edition_partner_slots](../02-database/tables/race-event-edition-partner-slots.md).

Catalog scroll performance (2026-11-09): the Courses list renders memoized `CatalogEventRow` rows (stable callbacks through a handler ref) over a memoized `RaceEventSummaryCard`, tunes FlatList virtualization (`initialNumToRender` 6, `maxToRenderPerBatch` 4, `windowSize` 9, `removeClippedSubviews` on Android), downsamples rail images (`resizeMethod="resize"`) and reads reduce-motion on favorite press instead of subscribing one accessibility listener per card. Presentation only: no query, payload, analytics event or favorite/update-read behavior changes.

Catalog end date (2026-11-14): a published multi-day event stays visible and ongoing in the mobile catalog until its last format's `race_date` (not the event start date) has passed.
Organizer follow-up validation blocks invalid local drafts inline without converting them into autosave failures, caps incomplete progress below 100%, focuses the first invalid add-format field, and normalizes only valid Instagram identifiers. Shared file controls preserve previews, filenames and removal flows; favorite limits remain absent.

Organizer authoring now presents one compact banner, a semantic section tree, the active editor, and a read-only completion checklist in a responsive three-column workspace. This layout-only change preserves autosave scope, module settings, completion rules, visibility states, publication review, and every server payload.

Organizer field groups now expose their explanation beside related controls and explicit required/optional markers derive from existing validation semantics; no required rule or completion calculation changes.

The Course/GPX editor now keeps its identity and metrics in the main column and all visual verification in a compact trace rail. Inheritance actions replace presentation-only checkboxes without changing effective date/location values or save payloads.

Organizer binary settings now share `SwitchRow` in Course/GPX, Dossard, Sponsors, and point editors. This visual normalization does not change boolean fields, defaults, validation, entitlements, or persistence.

The combined course-points editor now exposes one distance-sorted vertical course line from departure to finish. Ravitos, SAS, supporter points, and relay points remain filtered editing modes; selecting a timeline node opens the existing editor and preserves all add, edit, delete, undo, product, service, and autosave behavior.

Organizer finishing presentation adds compact Access module cards, collapsed sponsor creation, a legacy-service conversion banner, token-only branding preview surfaces, and terrain section headers. Stored content, limits, module gates, autosave, and publication behavior are unchanged.

Organizer header (2026-11-16): the dashboard header no longer shows the « Aperçu coureur » and « Aperçu accompagnateur » web preview links (« Voir le Livret coureur » and « Télécharger le QR » remain), and its row wraps instead of letting the actions block overlap the edition selector. Presentation only; no data, contract or offer change.

The `/organisateurs` page also publishes a schema.org `Service` JSON-LD (2026-11-25, `organizer-structured-data.ts`): three `Offer`s priced from `ORGANIZER_TIER_PRICE_EUR` (`lib/organizer-modules.ts`), per edition, HT (`valueAddedTaxIncluded: false`); no data, entitlement or offer rule changes.

The `/organisateurs` acquisition page metadata now targets « organisateurs » (title within 60 characters, description within 160) without changing the page content or the `/organizers` creation flow.

Admin (2026-11-22): `/admin?onglet=organisateurs&vue=publication|acces` is a shareable URL, and the pending claims, publication requests and new-edition requests are counted as badges (`GET /api/admin/inbox-counts`).

Admin console (2026-11-23, lot 4): the admin-only « Offrir une offre partenaire » section of the `/organizer` pricing dialog is replaced by a « Gérer le pack dans l’admin » link to `/admin/organizers?edition=<id>`; packs (origin Offert included) are granted only from « Gérer le pack et les accès ». Invoices and bank transfers are handled in « Ventes & facturation » (`/admin/billing`); the Organisateurs publication list shows a compact billing summary per edition. Organizer ownership, membership, publication and edit permissions are unchanged.

Admin console (2026-11-23, lot 5): Organisateurs is split into domain components (`app/admin/_components/organizers/`: giftable module catalog, pending requests, rights per edition, organizer assignment, active accesses; data and review actions in `useOrganizerAdminData`, same requests). An edition opens a side panel (`?edition=<id>&fiche=resume|pack|facturation|demandes|activite`; a `?edition=` link from Ventes & facturation or `/organizer` still narrows the list to that edition): Résumé (event, edition, member organizers, Racebook state per format, links to `/organizer?eventId=` and to `/courses/evenements/<slug>`), Pack & modules (the former « Gérer le pack et les accès » dialog, same fields and same PATCH `setEditionGrant` then `setEditionCapabilityGrant` calls), Facturation (summary, filtered register, invoice and bank-transfer dialogs), Demandes (this edition's publication requests, claims and new-edition requests with the same review actions) and Activité (the stored social-proof reader statistics). `GET /api/admin/event-publication-requests` also returns `editionSlug` per edition (read from `race_event_editions.slug`). No rule, state or attribution route changes.

## Admin audit journal (lot 7)

`app/api/admin/event-publication-requests/route.ts`, `app/api/admin/organizer-claims/route.ts`, `app/api/admin/organizer-payments/[paymentId]/invoice/route.ts`, `app/api/admin/organizer-payments/route.ts`, `app/api/admin/organizer-social-proofs/route.ts`, `app/api/organizer/events/[id]/website-import/route.ts` now export their write handlers through `withAdminAudit` (`apps/web/lib/admin-audit-log.ts`): each successful or server-failed call writes one best-effort line (`edition.publication`, `edition.pack`, `organizer.claim`, `billing.payment-invoice`, `billing.payment-create`, `organizer.social-proof`, `catalog.event-import`) to the admin action journal ([`admin_audit_log`](../02-database/tables/admin-audit-log.md), shown in `/admin/system/audit`). The request and response contracts, the business rules and the schema described here are unchanged.
## Visitor free preview uses catalog aid stations (2026-11-23)

The web planner free preview opened from the account-free estimate (`loadCatalogRaceLocally`, no plan row) now shows the ravitos an organizer published for the race: it reads the public catalog route `GET /api/race-catalog/[id]/aid-stations` (name, km, water / solid / assistance flags, order) and maps them like `/api/plans/from-catalog`, instead of keeping only GPX waypoints, and takes D+ from the catalog race. Organizer-owned ravito products (`race_aid_station_products`) stay account-only: they travel in `planner_values.organizerAidStationProducts` of a saved plan, so the visitor preview shows none and its automatic fill does not use the ravito-products opt-in. The organizer authoring contract, publication gates and Pro overlay rules above are unchanged; see [plan-storage.md](plan-storage.md#visitor-plan-preview-draft-2026-11-23) and [runner-monetization.md](runner-monetization.md#web-free-plan-preview-2026-11-23).

## Funnel analytics touch (2026-11-22)
The web runner funnel instrumentation (analytics events only) touched `RacePlannerPageContent.tsx`: the planner upgrade modal emits `premium checkout started` and `QuickRaceEstimate` remembers the source race. No data contract, RLS rule or business rule described here changed. Web runner funnel analytics (2026-11-22): see [analytics.md](../05-integrations/analytics.md#web-runner-funnel-2026-11-22).

## Visitor unlock CTA touch (2026-11-23)

The visitor preview's primary action is now « Débloquer mon plan complet · <course price> » (secondary: « ou garder l’aperçu gratuitement »), with an `intent` kept in the local guest draft; the sticky bar counts the catalog aid stations the organizer published, minus the unlocked first one. Organizer authoring, publication gates, products and Pro overlay rules are unchanged; see [runner-monetization.md](runner-monetization.md#web-free-plan-preview-2026-11-23).

## Race plan visual redesign touch (2026-11-23)

The runner plan timeline (`ActionPlan.tsx`) and `RacePlannerPageContent.tsx` changed look and number formatting only: organizer product suggestions at a ravito are shown as pills with a forest quantity badge, with the same selection, `source: "organizer"` supplies, auto-fill opt-in and Pro overlay rules as above. `AidStationBadge` (round trail-post markers: start, ravito, finish) is shared with the organizer aid-stations editor (`aid-stations-editor.tsx`), whose ravito cards therefore get the new post look; its props and the editor's behaviour are unchanged. The runner plan timeline then gained three views (Ravitos / Allures / Chronologie) and a race band; organizer product pills, the official-products-only picker and the `source: "organizer"` supplies stay in the Ravitos view, and `RacePlannerPageContent.tsx` only builds the chronology and passes the race name. No organizer authoring, publication or data contract changed. See [Design Components](../07-design-system/components.md#race-plan-web-2026-11-23). Section elevation charts in the Allures view name their ends after the two aid stations of the section (`ElevationProfileChart` / `SubSectionElevationChart` `startLabel` / `finishLabel`), and split-part charts after their kilometres, instead of « Départ » / « Arrivée » (2026-11-23, display only).

## Course weather touch (2026-11-23)

The race planner mounts `CoursePlanWeather` (display-only forecast weather at each planned passage, read from the plan segments, never written back) through a `weatherContent` slot of `PlanPrimaryContent`. It adds no plan, nutrition or pacing logic and no data model change. See [Design Components](../07-design-system/components.md) "Course weather".

## Course terrain display (2026-11-26)

Runners see the terrain of a catalog race (planner profile, public race page) with a « Corrigé par l'organisateur » note when the organizer saved overrides (`hasOrganizerOverrides`). The web display is read-only; editing stays in the organizer terrain endpoints.
## Course terrain correction (2026-11-26)

The format's « Formats » tab shows a « Terrain du parcours » block under the GPX panel (`dashboard/course-terrain/course-terrain-block.tsx`, mounted from `OrganizerDashboard.tsx`; client in `apps/web/lib/organizer-course-terrain-client.ts`). It reads `GET /api/organizer/races/<raceId>/terrain` and saves with `PUT` (same Bearer header as the other organizer calls), following the contract in `packages/shared/src/course-terrain/`. Terrain is display-only: it never changes pace, nutrition or time estimates, and runners see the corrected terrain in the Livret coureur.

- States: loading, pending (« Analyse du terrain en cours, revenez dans quelques minutes. »), no route (« Ajoutez un GPX pour obtenir le terrain. »), failed or unreachable (discreet message with « Actualiser »), ready.
- Ready: terrain band over the course km axis (`COURSE_TERRAIN_CLASS_COLORS`, `off_path` hatched), km and % per class, coverage note and « © OpenStreetMap contributors ». `overridesNeedReview` shows a warning banner (the GPX changed since the corrections).
- Editing: each displayed segment (OSM or organizer badge) has a class select (Route / Piste / Sentier / Sentier technique / Hors chemin), « Scinder » (the part after the chosen km takes a class), and « Rétablir OpenStreetMap » on organizer segments; « Ajouter une plage » forces a class on a km range. Operations live in `terrain-editing.ts`: the override list is recomputed through `applyCourseTerrainOverrides`, flattened (later wins), merged, and stripped of ranges that only restate OSM; the preview uses `summarizeCourseTerrain`. Bounds are 0 to the GPX distance, `from < to`, at most `COURSE_TERRAIN_MAX_OVERRIDES`.
- Save: one « Enregistrer le terrain » button. The saved state is updated optimistically; on failure it rolls back, the draft is kept and an error toast is shown. The block is read-only while the dashboard is saving or uploading (the GPX replacement refetches the terrain).
- The organizer portal copy is French only, as for the other editors.
- Permission: same as the GPX upload route (organizer of the event, or admin); no section toggle or tier gate, so an organizer who turned off the Ravitos section can still correct terrain. Saving without a GPX returns 409.

Livret display rules (2026-11-29): a section or sub-tab with no published content is not rendered (empty "Documents à avoir", "Tracé" with neither map nor profile), and a Livret supporter "Séjour" tab holding only the affiliate lodging link is merged into "Pratique". Publication checks and organizer data are unchanged.

Mobile Matériel tab (2026-11-29, phone review of PR #950): the organizer's general instruction (notes) is shown before the affiliate or partner card, which is always the last block, and the « Envie d'aller plus loin ? » offer is hidden while the « Sac prêt ! » celebration is displayed; the display rules of the offer are unchanged.

New web plan, result first (2026-11-30): a plan newly created from a catalog race gets the runner's automatic fill once, with the default pool (organizer ravito products stay opt-in), and a plan of a race without stations opens with its finish only. Organizer data, publication and station-product rules are unchanged; see [Nutrition Algorithm](./nutrition-algorithm.md).

## Programme editor (2026-12-17)

The event **Services** module now opens with an editable « Programme & animations » timeline (`dashboard/programme-editor.tsx`): typed slots (animation, concert, kids race, briefing, village, other) with title, date, required start time and optional end, place and description, sorted by day then time. It writes `race_events.organizer_details.programme` through the existing event PATCH (no schema or route change; the field was already in `organizerEventDetailsSchema` and was only filled by the assisted import). The Livret supporter timeline reads it. The parameter search lists it as « Programme & animations ».

## Programme types in the supporter timeline (2026-12-17)

Event `organizer_details.programme[].type` gains `podium` (animation/concert/kids_race/briefing/village/podium/other), accepted by the organizer schema, the programme editor (« Podium »), the assisted import and the supporter-guide payload (`animationType`). In the Livret supporter timeline (web `SupporterGuideView.tsx`, mobile `courses/supporter-guide/[raceId].tsx`), a programme entry is labelled by its own type (Concert, Course enfants, Briefing, Village, Podium, « Programme » for other) instead of a generic « Animation », reminders reuse that label, concerts use a mic icon, and `podium` items use the trophy and sit under the Podiums filter (`guideTimelineKindOf` in `apps/mobile/lib/supporterGuide.ts`). Unknown types fall back to a generic icon and label for older clients. No migration: the type lives in JSON.

## Detail sheet (2026-12-18)

<!-- NEEDS REVIEW: 2026-12-18 — only this section and the sentences about the ravito / transport expansion and the Services rows were updated for the detail sheet; the rest of this doc was not re-read, so last_verified is not bumped. -->

Secondary information and organizer free text open in a bottom sheet instead of an inline collapse: `apps/mobile/components/themed/DetailSheet.tsx` (`DetailSheet`, `DetailSheetRow`, `DetailSheetNote`, `useDetailSheetItem`). Primary information stays visible in the list; a row is pressable (discreet forward chevron) only when it has something more to show. Four lists use it, each with one sheet for the whole list: the Livret supporter Programme (animations with a description or a place; « Y aller » builds a Maps search from the place and the edition town), `RacebookServicesSection` (services with a description; directions / website / call as labelled buttons through the same `onOpenUrl`), `RacebookAidStationsSection` (ravitos with organizer details, replacing the single-open inline expansion) and `RacebookAccessSection` (parking and shuttle rows, replacing the accordions; pasted links stay in the list and in the sheet footer). Both Livrets share the three RaceBook sections. `SupporterGuideTimelineEntry` gains an optional `description` (animation entries only, `schemaVersion` still 1): `parseProgramme()` in `apps/web/lib/supporter-guide.ts` now publishes the organizer's programme description, shown in full on the web Livret supporter and in the mobile sheet. No migration, no organizer editor change, no new analytics event: `racebook aid station opened` and `racebook access detail opened` now fire on each sheet opening. The last ravito viewed remains the target passed to the plan hand-off (`targetAidStationId`), but returning to the Livret no longer reopens it.

Visitor planner catalog course (2026-12-21): the guest planner loads `GET /api/race-catalog/[id]/course` (distance, D+, elevation profile and waypoint aid stations parsed server-side, no coordinates) instead of the raw GPX; the raw `GET /api/race-catalog/[id]/gpx` answers 404 unless `organizer_details.gpxDisplay.allowDownload` is `true`. `POST /api/plans/from-catalog` is unchanged (it now imports `mapWaypointsToAidStations` from `lib/race-gpx-course.ts`).

## Data safety of the dashboard saves (2026-12-24)

<!-- NEEDS REVIEW: 2026-12-24 — this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

What the organizer types is never replaced by a server response that is older than it:

- a renewed session token neither reloads the event nor changes the open event or tab;
- a request refused because the token expired is replayed once with the renewed token;
- a course-point save that ends after further typing keeps the text and only learns the ids of the new points, so the next save updates them instead of recreating them;
- edition dates are copied into the form only when another edition is shown;
- an event form is saved only to the event it was loaded from.

If a collection cannot be loaded, the points of the format stay read-only for the autosave and a message asks to reload. After a payment, the verification does not restart when the tab or edition changes, so the edition is published once. The regression tests are in `organizer-dashboard-data-safety.test.ts`.

## Loading states and field labels (2026-12-26)

<!-- NEEDS REVIEW: 2026-12-26 — this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

- « Aucune course n'est encore rattachée à ce compte » is shown only after the account has been loaded; a loading failure shows its message and a retry button instead.
- « Accès des accompagnants » (aid station) and « Bâtons » (key rules) show their name above the choices. `SegmentedChoice` lays out four choices or more two by two; values and saves are unchanged.
- Switches that are off use a grey track with at least 3:1 contrast. Every dialog is named by its title.

## Organizer checklist and actions menu (2026-12-26)

<!-- NEEDS REVIEW: 2026-12-26 — this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

- « À faire » counts only the minimum: the event information and at least one complete format (the rule of `informationComplete`), whatever the open tab or the hidden sections. The other unfinished sections are listed apart under « Pour enrichir ton Livret », recommended ones first, five at most.
- The « Actions » menu is grouped (Livret coureur, Événement, Aide et compte). The two deletions are folded under « Supprimer… » and keep their typed confirmation.
- When the partner slots cannot be loaded, the editor shows the reason and « Réessayer » instead of staying on « Chargement… ». A save that fails on the network shows an error message.

## Organizer mobile header and touch targets (2026-12-26)

<!-- NEEDS REVIEW: 2026-12-26 — this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

- In « À faire », an unfinished minimum section names what is missing (« à compléter : date, distance ») instead of counting formats and GPX files. A GPX is not part of the minimum. With several formats, only the one closest to complete is named, because one complete format is enough.
- On phones, the event and the edition share one line, the publish button reads « Publier (n) » and « Télécharger le QR » is in the Actions menu. Below 1320 px, « Gérer les sections » is only in that menu.
- No text of the organizer space is under 12 px; help texts are 13 px and field errors 14 px. On touch devices, controls react on at least 44 px.
- A format shows « comme l’édition » only when its stored date is the edition start date. Without a stored date, the date field is open and « Utiliser l’édition » fills it in.

Plans of races without a GPX (2026-12-27): a format whose organizer gave a distance and a D+ but no GPX can now be opened in the planner, with its published ravitos. Uploading the GPX remains the way to give runners the real profile; plans already created are not rewritten. See [Plan Storage](plan-storage.md#catalog-plans-without-a-gpx-2026-12-27).

## RaceBook map credit (2026-12-28)

<!-- NEEDS REVIEW: 2026-12-28 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

Every map drawn by `RacebookLeafletMap.tsx` (inline preview and full screen) shows the linked « © OpenStreetMap » credit required by the tile licence. The link opens in the device browser through `onShouldStartLoadWithRequest`; it never replaces the map inside the WebView. Nothing changes for the organizer.

## One GPX source per race (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

The code reads and writes only `gpx_storage_path` / `gpx_sha256` for the GPX and displays `location_text` for the place. The database keeps `gpx_path` / `gpx_hash` in step. See [Races: one source for the GPX and the place](../02-database/tables/races.md#one-source-for-the-gpx-and-the-place-2026-12-29). Nothing changes on the organizer screens.

## Aid stations copied into a plan (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

Since 2026-12-29 `/api/plans/from-catalog` writes the aid stations of a new plan only in `race_plans.planner_values.aidStations`. The copy it also wrote to `plan_aid_stations` was never read back; the table is retired ([plan_aid_stations](../02-database/tables/plan-aid-stations.md)). Nothing changes for organizers.

## Clones no longer announce a missing GPX (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

A format cloned by `approveEditionRequest` (`apps/web/app/api/admin/organizer-claims/route.ts`) starts with `gpx_path`, `gpx_hash`, `gpx_storage_path` and `gpx_sha256` null. They are filled only after the source file has been copied. It used to receive an invented `organizer/<event>/<race>.gpx` path, which the public pages read as a route. Migration `20261229120000_clear_missing_gpx_paths_and_purge_rate_limits.sql` clears the paths already stored without a file, without marking any Livret as modified.

## Runner season (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

« Ma saison » does not change the organizer dashboard. The planned races of runners are personal data and no organizer path reads them. Deleting a format or an event keeps the race in the season of its runners, as a copy.

## Mobile Courses around a town and map (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

Display only for this domain. The mobile catalogue also reads `race_events.location_city`, `location_latitude` and `location_longitude` to search around a town and draw a map. No schema, RLS, visibility or write change. See [Mobile App](../01-architecture/mobile-app.md#courses-around-a-town-and-on-a-map-2026-12-29).

Promo codes in the planner (2026-12-31): the product picker and product detail dialog of `ActionPlan.tsx` show a partner brand promo code when one is live ([brand_promo_codes](../02-database/tables/brand-promo-codes.md)); `locales/fr.ts` / `en.ts` only change the founder bio. No change to quantities, calculations or this document's rules.
