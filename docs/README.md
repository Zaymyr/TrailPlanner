# Pace Yourself Documentation

This directory is the LLM-optimized project documentation for the Pace Yourself codebase. It is organized for AI assistants and senior developers who need to make changes without guessing.

Numbered folders are the recommended reading order for new joiners:

1. `01-architecture`
2. `02-database`
3. `03-business-rules`
4. `04-auth-and-security`
5. `05-integrations`
6. `06-workflows`
7. `07-design-system`
8. `08-decisions`

Start here for high-priority work:

- [AGENTS.md](AGENTS.md): AI assistant routing and hard rules.
- [Schema Overview](02-database/schema-overview.md): current database map.
- [Nutrition Algorithm](03-business-rules/nutrition-algorithm.md): fueling allocation rules.
- [RLS Policies](02-database/rls-policies.md): security rules and forbidden patterns.
- [Plan Storage](03-business-rules/plan-storage.md): onboarding-to-saved-plan lifecycle.

Docs conventions are in [_conventions.md](_conventions.md).

## Table of Contents

### Root

- [AGENTS.md](AGENTS.md)
- [_conventions.md](_conventions.md)

### 01 Architecture

- [Overview](01-architecture/overview.md)
- [Web App](01-architecture/web-app.md)
- [Mobile App](01-architecture/mobile-app.md)
- [Packages](01-architecture/packages.md)
- [Infrastructure](01-architecture/infrastructure.md)

### 02 Database

- [Schema Overview](02-database/schema-overview.md)
- [RLS Policies](02-database/rls-policies.md)
- [Migrations](02-database/migrations.md)
- [Relationships](02-database/relationships.md)
- [race_plans](02-database/tables/race-plans.md)
- [plan_aid_stations](02-database/tables/plan-aid-stations.md)
- [plan_share_links](02-database/tables/plan-share-links.md)
- [race_aid_stations](02-database/tables/race-aid-stations.md)
- [race_supporter_points](02-database/tables/race-supporter-points.md)
- [race_relay_points](02-database/tables/race-relay-points.md)
- [race_start_waves](02-database/tables/race-start-waves.md)
- [race_course_terrain](02-database/tables/race-course-terrain.md)
- [race_awards](02-database/tables/race-awards.md)
- [racebook_gear_checks](02-database/tables/racebook-gear-checks.md)
- [race_results](02-database/tables/race-results.md)
- [user_season_races](02-database/tables/user-season-races.md)
- [race_edition_services](02-database/tables/race-edition-services.md)
- [race_aid_station_products](02-database/tables/race-aid-station-products.md)
- [races](02-database/tables/races.md)
- [race_slug_redirects](02-database/tables/race-slug-redirects.md)
- [video_render_jobs](02-database/tables/video-render-jobs.md)
- [video_voices](02-database/tables/video-voices.md)
- [social_posts](02-database/tables/social-posts.md)
- [social_comments](02-database/tables/social-comments.md)
- [social_video_uploads](02-database/tables/social-video-uploads.md)
- [reel_automation_settings](02-database/tables/reel-automation-settings.md)
- [reel_automation_items](02-database/tables/reel-automation-items.md)
- [flyover_video_orders](02-database/tables/flyover-video-orders.md)
- [transactional_email_log](02-database/tables/transactional-email-log.md)
- [admin_audit_log](02-database/tables/admin-audit-log.md)
- [Admin system health functions](02-database/admin-system-health-functions.md)
- [carousel_render_jobs](02-database/tables/carousel-render-jobs.md)
- [carousel_automation_items](02-database/tables/carousel-automation-items.md)
- [lundi_reel_items](02-database/tables/lundi-reel-items.md)
- [race_events](02-database/tables/race-events.md)
- [race_event_editions](02-database/tables/race-event-editions.md)
- [race_event_edition_slug_redirects](02-database/tables/race-event-edition-slug-redirects.md)
- [race_event_edition_sponsors](02-database/tables/race-event-edition-sponsors.md)
- [race_event_edition_partner_slots](02-database/tables/race-event-edition-partner-slots.md)
- [race_event_edition_branding](02-database/tables/race-event-edition-branding.md)
- [organizer_edition_entitlements](02-database/tables/organizer-edition-entitlements.md)
- [organizer_edition_capability_grants](02-database/tables/organizer-edition-capability-grants.md)
- [organizer_edition_payments](02-database/tables/organizer-edition-payments.md)
- [organizer_invoices](02-database/tables/organizer-invoices.md)
- [organizer_feature_catalog](02-database/tables/organizer-feature-catalog.md)
- [organizer_racebook_module_settings](02-database/tables/organizer-racebook-module-settings.md)
- [organizer_social_proofs](02-database/tables/organizer-social-proofs.md)
- [organizer_import_sessions](02-database/tables/organizer-import-sessions.md)
- [organizer_import_usage](02-database/tables/organizer-import-usage.md)
- [race_event_claims](02-database/tables/race-event-claims.md)
- [race_event_edition_requests](02-database/tables/race-event-edition-requests.md)
- [race_event_publication_requests](02-database/tables/race-event-publication-requests.md)
- [race_event_organizers](02-database/tables/race-event-organizers.md)
- [race_event_updates](02-database/tables/race-event-updates.md)
- [race_event_update_reads](02-database/tables/race-event-update-reads.md)
- [products](02-database/tables/products.md)
- [user_profiles](02-database/tables/user-profiles.md)
- [app_feedback](02-database/tables/app-feedback.md)
- [race_requests](02-database/tables/race-requests.md)
- [user_notifications](02-database/tables/user-notifications.md)
- [feedback_survey_campaigns](02-database/tables/feedback-survey-campaigns.md)
- [feedback_survey_responses](02-database/tables/feedback-survey-responses.md)
- [user_favorite_race_events](02-database/tables/user-favorite-race-events.md)
- [subscriptions](02-database/tables/subscriptions.md)
- [premium_grants](02-database/tables/premium-grants.md)
- [Runner Billing Tables](02-database/tables/runner-billing.md)
- [runner_plan_unlocks](02-database/tables/runner-plan-unlocks.md)
- [runner_launch_grandfathered_plans](02-database/tables/runner-launch-grandfathered-plans.md)
- [runner_launch_cohorts](02-database/tables/runner-launch-cohorts.md)
- [Runner Support Purchase Tables](02-database/tables/runner-support-purchases.md)
- [partner_link_settings](02-database/tables/partner-link-settings.md)
- [brand_promo_codes](02-database/tables/brand-promo-codes.md)
- [racebook_publication_states](02-database/tables/racebook-publication-states.md)
- [racebook_publications](02-database/tables/racebook-publications.md)
- [racebook_publication_assets](02-database/tables/racebook-publication-assets.md)
- [racebook_publication_asset_cleanup_queue](02-database/tables/racebook-publication-asset-cleanup-queue.md)

### 03 Business Rules

- [Nutrition Algorithm](03-business-rules/nutrition-algorithm.md)
- [Pacing Algorithm](03-business-rules/pacing-algorithm.md)
- [Race Results and Next Race](03-business-rules/race-results.md)
- [Runner Season](03-business-rules/runner-season.md)
- [GPX Import](03-business-rules/gpx-import.md)
- [Course Terrain from OpenStreetMap](03-business-rules/course-terrain.md)
- [Organizer Race Management](03-business-rules/organizer-race-management.md)
- [Organizer Commercial Offers](03-business-rules/organizer-commercial-offers.md)
- [Public Race Discovery](03-business-rules/public-race-discovery.md)
- [Organizer Flyover Video Orders](03-business-rules/flyover-video-orders.md)
- [Premium Entitlement](03-business-rules/premium-entitlement.md)
- [Trial Lifecycle](03-business-rules/trial-lifecycle.md)
- [Plan Storage](03-business-rules/plan-storage.md)
- [Mobile Offline Access](03-business-rules/mobile-offline-access.md)
- [Runner Monetization](03-business-rules/runner-monetization.md)

### 04 Auth and Security

- [Auth Flows](04-auth-and-security/auth-flows.md)
- [Session Management](04-auth-and-security/session-management.md)
- [Duplicate Events Pattern](04-auth-and-security/duplicate-events-pattern.md)
- [RLS Checklist](04-auth-and-security/rls-checklist.md)

### 05 Integrations

- [Stripe](05-integrations/stripe.md)
- [Resend](05-integrations/resend.md)
- [Resend Broadcasts](05-integrations/resend-broadcasts.md)
- [Mulebar Product Scraping](05-integrations/mulebar-scraping.md)
- [BeTrail Organizer Email Scraping](05-integrations/betrail-organizer-email-scraping.md)
- [OpenStreetMap and Leaflet](05-integrations/openstreetmap-leaflet.md)
- [Mapbox 3D Admin Course Viewer](05-integrations/mapbox-3d.md)
- [Google Cloud Background Reel Render](05-integrations/google-cloud-video-render.md)
- [Instagram and Facebook Reels Publishing](05-integrations/instagram-publishing.md)
- [Automatic Reel Pipeline](05-integrations/reel-automation.md)
- [Automatic Instagram Carousels](05-integrations/instagram-carousels.md)
- [« La course du lundi » Reel](05-integrations/lundi-reel.md)
- [Mapbox 3D Admin Course Viewer](05-integrations/mapbox-3d.md)
- [Geocoding](05-integrations/geocoding.md)
- [MET Norway Course Weather](05-integrations/met-norway-weather.md)
- [Supabase Edge Functions](05-integrations/supabase-edge-functions.md)
- [Analytics](05-integrations/analytics.md)
- [Organizer Assisted Import](05-integrations/organizer-assisted-import.md)
- [Affiliate Partner Links](05-integrations/affiliate-partner-links.md)

### 06 Workflows

- [Add New Table](06-workflows/add-new-table.md)
- [Add RLS Policy](06-workflows/add-rls-policy.md)
- [Add New Mobile Screen](06-workflows/add-new-screen-mobile.md)
- [Mobile UX Audit](06-workflows/mobile-ux-audit.md)
- [Ship a Feature](06-workflows/ship-a-feature.md)
- [Release Flow](06-workflows/release-flow.md)
- [Agentic Development](06-workflows/agentic-development.md)
- [Mode opératoire Livret coureur organisateur](06-workflows/racebook-organizer-mode-operatoire.md)
- [Debug Supabase Auth](06-workflows/debug-supabase-auth.md)

### 07 Design System

- [Tokens](07-design-system/tokens.md)
- [Icons](07-design-system/icons.md)
- [Components](07-design-system/components.md)

### 08 Decisions

- [ADR Placeholder](08-decisions/README.md)
- [Reel figures and highlights mode](08-decisions/2026-11-19-reel-highlights-and-figures.md)
- [2026-11-19 Automated Instagram Reels publishing](08-decisions/2026-11-19-instagram-publishing.md)

### Archive

Previous documentation was moved unchanged to `docs/_archive/`.
