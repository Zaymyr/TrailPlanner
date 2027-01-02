---
# Courses date scrubber (2026-12-29): the mobile catalog list gains a date handle on its right edge (`CatalogDateScrubber`) and computed row heights; see § Courses date scrubber; JS only, no native module, runtime unchanged.
# Startup update screen (2026-12-28): the launch screen now shows what happens (check, new update, download, installation); the check waits at most 2.5 s and a long download can be skipped; see § Startup update screen.
# App Store languages (2026-12-28): `app.config.ts` declares `CFBundleLocalizations: ['fr', 'en']` so the App Store lists French as well as English, and the store marketing version moves to `1.1.4`; runtime `1.1.2` unchanged, a new iOS binary is required.
title: Mobile App Architecture
# Supporter Guide structured access (2026-12-21): `SupporterGuidePayload.practical.access[]` gains optional `parkings` and `shuttleLines` (`SupporterGuideParking`, `SupporterGuideShuttleLine` in @trailplanner/shared, schemaVersion still 1, free text kept for older clients), built by `apps/web/lib/supporter-guide.ts` with the RaceBook rules (format list wins over the event list, hidden when the format switches the section off); the Livret supporter « Pratique » tab (web `SupporterGuideView.tsx`, mobile `courses/supporter-guide/[raceId].tsx` via `buildGuideAccessPresentation`) shows one block per parking and shuttle line like the RaceBook; no migration.
# Structured access display (2026-12-21): the RaceBook Accès sheet and the web Livret « Venir sur place » now render each structured parking (`access.parkings[]`) and shuttle line (`access.shuttleLines[]`) as its own block (address, capacity, free/paid, days, times incl. a lone start or end time, frequency, note, labelled Maps / booking buttons) instead of one flattened text line with raw Maps URLs; helpers `apps/mobile/lib/racebookAccessFormat.ts` and `apps/web/lib/livret-access-format.ts`; legacy free text unchanged; no schema, contract or analytics change.
# GPX elevation hysteresis (2026-12-21): D+ / D- (web `parseGpx` stats, cumulative profile totals, mobile `parseGpxForRaceImport`) now use a 2 m hysteresis from the last retained altitude instead of a per-point 1 m threshold, which dropped every 1 m step of integer-rounded GPX (Openrunner) and under-reported D+ by about a third. Stored values change only on the next GPX import.
scope: architecture
last_verified: 2026-12-21
# First-launch language (2026-12-27): the root layout shows `LanguageChoiceScreen` (components/onboarding) above everything once startup is finished, only when the device had no session at launch and no stored language (`lib/languageChoice.ts`); see § Language registry. New copy keys onboarding.languageTitle / languageHint (fr/en/types).
# Mobile race selector (2026-12-25): `RaceSelector` reads every public live race page by page on `id` (`apps/mobile/lib/pagedRead.ts`) instead of the first 1,000 by name; no schema or RLS change.
# Consent popup (2026-12-17): the root layout mounts `EmailConsentPromptSheet` (components/account), a one-time bottom sheet asking identified accounts never asked (`marketing_email_prompted_at` null) for promos/deals e-mails, 4 s after the layout is idle (same eligibility as the launch announcement, never over it); copy profile.emailConsentPrompt* (fr/en/types).
# E-mail consent (2026-12-17): signup gains an optional unchecked consent checkbox (auth metadata via lib/marketingEmailConsent.ts, guest upgrade writes the profile); Profil > Réglages gains « Communications par e-mail » (ProfileEmailConsentSection, identified accounts only) calling the web `/api/account/email-consent`; copy keys auth.marketingConsentLabel and profile.emailConsent* (fr/en/types).
# Mobile session replay (2026-12-17): PostHog session replay on iOS/Android through the native `posthog-react-native-session-replay` 1.6.0 module (matches posthog-react-native 4.45); `lib/posthogSessionReplay.ts` enables it only when that module is linked, so the OTA bundle stays inert on older binaries; text inputs, images and WebViews masked, the profile birth date wrapped in `PostHogMaskView`. Needs a new native binary, no runtime bump.
# Ma nutrition tab (2026-12-31): `/(app)/nutrition` is a root tab again, after Ma saison; the Profil > Infos perso card of 2026-12-08 is removed; see § Ma nutrition tab. The « Pour mon plan » card of Mon plan keeps only free training. Mes courses « Consultées récemment » shows 3 races instead of 5.
# Courses search header (2026-12-08): the Courses tab header is lighter: a compact search `Field` (48 points, magnifier) and one row of flat `ChoiceChip variant="pill"` chips (« Filtres » with the advanced-filter count, Favoris, < 30 km, 30–60 km, 60+ km) replace the compass button and the 56-point milestone chips.
# Digit-leading brands (2026-12-08): the Nutrition catalog (`NutritionContent.tsx`) only distrusts a stored brand whose token is a quantity (`40g`, `500ml`, `2x`); brands such as 1DEFY, 226ERS or 4endurance keep their own group instead of falling into « Autres marques ».
# Powder dosing (2026-12-08): the plan editor nutrition settings gain a « Dosage des poudres » 5 g stepper (PowderDosesControls, copy block powderDoses fr/en/types); plan product selects add products.serving_size_g. Rule: nutrition-algorithm.md.
# Supporter onboarding (2026-11-18): the welcome chooser asks « Je cours » / « J’accompagne un coureur » and routes to the Livret coureur or the Livret supporter; a new `supporter` tour (status `user_profiles.supporter_onboarding_status`, migration 20261118200000) runs a spotlight tour on the Livret supporter.
# Welcome onboarding cleanup (2026-11-18): full-page onboarding shell (no card, no top glow), Livret coureur intro without the Officiel pill or doubled promise icons, and « Choisir ma course » as its only action (plan offer removed from the intro).
# Profile attention trail (2026-11-18): the Profil tab-bar dot now leads somewhere: Réglages gets the same dot while a guided tour is not completed, and each unfinished tour row in Parcours guidés carries one; the app icon badge mirrors the unread inbox count (expo-notifications setBadgeCountAsync, OTA-safe).
# Livret supporter private preview (2026-11-18): the Supporter Guide screen retries with the session token and the catalog entry admits active organizers of a private event; runner badge unchanged.
# Crew follow UX (2026-11-17): passed checkpoints collapse, confirmed passages can be corrected or undone, the crew handover is a device-local checklist, aid-station directions match supporter points by place name within 2 km, and phones without the app get an app-first gate on the public page; no column, RLS or crew_state shape change.
# Livret supporter note (2026-11-16): the public name of the supporter_guide surface is now "Livret supporter" (formerly "Livret accompagnateur"); aid-station access wording ("Accompagnateurs autorisés") is unchanged; no data, contract or offer change.
# Structured runner-info phase (2026-11-15): additive start-area, briefing and key-rule objects coexist with historical strings for old mobile compatibility; equipment control checkpoints and short notes are optional runner guidance.
# Structured bib phase (2026-11-15): required and third-party document kinds are optional JSON lists rendered as runner-facing guidance; historical free text remains visible as conversion source and no persisted runner checklist is introduced.
# Structured access phase (2026-11-15): optional parking and shuttle collections use geocoded locations, bounded notes and edition-day schedules; event inheritance and historical text fallbacks remain intact, while public pages expose summaries only.
# Structured station phase (2026-11-15): optional amenities, supporter access and maximum-stop metadata remain in organizer JSON; runner surfaces prefer them while preserving legacy notes, and planner pauses only warn when they exceed the organizer limit.
# Structured cutoff phase (2026-11-15): optional day offsets make overnight and multi-day aid-station/final cutoffs deterministic; missing offsets preserve the historical clock heuristic, and relay clock columns remain text normalized client-side.
ai_priority: high
related_files:
  - apps/mobile/components/feedback/FeedbackSurveyForm.tsx
  - apps/mobile/lib/feedbackSurvey.test.ts
  - apps/mobile/app/(app)/courses/supporter-guide/[raceId].tsx
  - apps/mobile/lib/supporterGuide.test.ts
  - apps/mobile/lib/supporterGuideReminders.ts
  - apps/mobile/lib/racebookCourseTabs.ts
  - apps/mobile/lib/racebookElevation.ts
  - apps/mobile/lib/racebookGearCompletion.ts
  - apps/mobile/lib/racebookPlanOffer.ts
  - apps/mobile/lib/racebookPlanOfferStorage.ts
  - apps/mobile/lib/bladeChevron.ts
  - apps/mobile/lib/racebookCourseTabs.test.ts
  - apps/mobile/lib/supporterGuide.ts
  - apps/mobile/lib/followedPlanTimeline.ts
  - apps/mobile/plugins/withOptionalScreenFeatures.js
  - apps/mobile/lib/followedPlanTimeline.test.ts
  - apps/mobile/components/plan-workspace/LockedPlanContent.tsx
  - apps/mobile/components/race-workspace/RaceWorkspaceSwitch.tsx
  - apps/mobile/components/race-workspace/RaceWorkspaceHeaderCommon.tsx
  - apps/mobile/lib/planPreviewBoundary.ts
  - apps/mobile/lib/planPreviewBoundary.test.ts
  - apps/mobile/lib/racebook.ts
  - apps/mobile/lib/racebook.published.test.ts
  - apps/mobile/lib/racebookSupporterPoints.ts
  - apps/mobile/lib/racebookSupporterPoints.test.ts
  - apps/mobile/lib/raceProfile.ts
  - apps/mobile/lib/raceProfile.published.test.ts
  - apps/mobile/locales/fr.ts
  - apps/mobile/locales/en.ts
  - apps/mobile/locales/types.ts
  - apps/mobile/lib/courseWeather.ts
  - apps/mobile/lib/courseWeather.test.ts
  - apps/mobile/lib/courseWeatherShared.ts
  - apps/mobile/components/course-weather/useCourseWeather.ts
  - apps/mobile/components/course-weather/CourseWeatherPassage.tsx
  - apps/mobile/components/course-weather/CourseWeatherParts.tsx
  - apps/mobile/components/course-weather/CourseWeatherSky.tsx
  - apps/mobile/components/course-weather/CourseWeatherAmbienceLayer.tsx
  - apps/mobile/lib/courseTerrain.ts
  - apps/mobile/lib/courseTerrain.test.ts
  - apps/mobile/lib/courseTerrainShared.ts
  - apps/mobile/components/course-terrain/useCourseTerrain.ts
  - apps/mobile/components/course-terrain/CourseTerrainBand.tsx
  - apps/mobile/components/course-terrain/CourseTerrainSummary.tsx
  - apps/mobile/components/plan-form/AidStationsSectionV3.tsx
  - apps/mobile/package.json
  - apps/mobile/vitest.config.ts
  - apps/mobile/lib/shared.ts
  - apps/mobile/lib/shared.test.ts
  - apps/mobile/lib/racebookSponsorPresentation.test.ts
  - apps/mobile/lib/racebookBranding.test.ts
  - apps/mobile/.eslintrc.js
  - apps/mobile/react-native.config.js
  - apps/mobile/app.config.ts
  - apps/mobile/lib/runnerDeepLink.ts
  - packages/shared/src/runnerProfile.ts
  - apps/mobile/lib/haptics.ts
  - apps/mobile/lib/hapticsPolicy.ts
  - apps/mobile/lib/planRecapDeparture.ts
  - apps/mobile/lib/productDisplayName.ts
  - apps/mobile/lib/planTimelinePresentation.ts
  - apps/mobile/components/themed/BriefToast.tsx
  - apps/mobile/components/themed/DetailSheet.tsx
  - apps/mobile/components/updates/NativeBuildUpdatePrompt.tsx
  - apps/mobile/lib/nativeBuildUpdate.ts
  - apps/mobile/lib/nativeBuildUpdate.test.ts
  - apps/mobile/eas.json
  - apps/mobile/.eas/workflows/mobile-ux-audit.yml
  - apps/mobile/.eas/workflows/store-candidate-android.yml
  - apps/mobile/.eas/workflows/store-candidate-ios.yml
  - .github/workflows/eas-submit-android-production.yml
  - apps/mobile/.maestro/config.yaml
  - apps/mobile/.maestro/flows/authenticated-shell.yaml
  - apps/mobile/scripts/run-mobile-ux-audit.mjs
  - apps/mobile/app/_layout.tsx
  - apps/mobile/lib/startupUpdate.ts
  - apps/mobile/components/AppLaunchScreen.tsx
  - apps/mobile/lib/startupUpdate.test.ts
  - apps/mobile/app/(app)/plans.tsx
  - apps/mobile/components/season/FavoriteDistanceSheet.tsx
  - apps/mobile/components/season/SeasonAddPanels.tsx
  - apps/mobile/components/season/SeasonBib.tsx
  - apps/mobile/components/season/SeasonDistancePanel.tsx
  - apps/mobile/components/season/SeasonEstimatePanel.tsx
  - apps/mobile/components/season/SeasonMarks.tsx
  - apps/mobile/components/season/SeasonRacePanel.tsx
  - apps/mobile/components/season/SeasonSheets.tsx
  - apps/mobile/components/season/SeasonTimeline.tsx
  - apps/mobile/components/season/SegmentedChoice.tsx
  - apps/mobile/components/season/SheetRow.tsx
  - apps/mobile/components/season/seasonCopy.ts
  - apps/mobile/components/plans/PlanFacts.tsx
  - apps/mobile/hooks/usePlanProductMap.ts
  - apps/mobile/hooks/useSeason.ts
  - apps/mobile/lib/season.ts
  - apps/mobile/lib/seasonApi.ts
  - apps/mobile/app/share/plan/[token].tsx
  - apps/mobile/app/(app)/plan/followed/[id].tsx
  - apps/mobile/components/plans/FollowedPlansList.tsx
  - apps/mobile/hooks/useFollowedPlans.ts
  - apps/mobile/lib/followedPlans.ts
  - apps/mobile/lib/pendingDeepLink.ts
  - apps/mobile/lib/appReview.ts
  - apps/mobile/lib/appReviewPolicy.ts
  - apps/mobile/lib/appReviewPolicy.test.ts
  - apps/mobile/components/announcements/RunnerLaunchAnnouncement.tsx
  - apps/mobile/hooks/useRunnerLaunchAnnouncement.ts
  - apps/mobile/lib/runnerLaunchAnnouncement.ts
  - apps/mobile/lib/runnerLaunchAnnouncement.test.ts
  - apps/mobile/components/announcements/SeasonAnnouncement.tsx
  - apps/mobile/hooks/useSeasonAnnouncement.ts
  - apps/mobile/lib/seasonAnnouncement.ts
  - apps/mobile/lib/seasonAnnouncement.test.ts
  - apps/mobile/app/(app)/_layout.tsx
  - apps/mobile/components/navigation/AppHeaderTitle.tsx
  - apps/mobile/components/navigation/RootCollapsibleHeader.tsx
  - apps/mobile/hooks/useQuickReturnHeader.ts
  - apps/mobile/lib/quickReturnHeader.ts
  - apps/mobile/components/navigation/RootScreenActionMenu.tsx
  - apps/mobile/components/inputs/DatePickerField.tsx
  - apps/mobile/components/race/RaceRequestHeaderButton.tsx
  - apps/mobile/components/PlanLoadingScreen.tsx
  - apps/mobile/components/inputs/NumericKeyboardAccessory.tsx
  - apps/mobile/app/(app)/catalog.tsx
  - apps/mobile/components/RaceSelector.tsx
  - apps/mobile/lib/pagedRead.ts
  - apps/mobile/lib/pagedRead.test.ts
  - apps/mobile/lib/catalogVisibility.ts
  - apps/mobile/lib/catalogVisibility.test.ts
  - apps/mobile/components/catalog/RacebookRequestCard.tsx
  - apps/mobile/lib/racebookRequest.ts
  - apps/mobile/lib/racebookRequest.test.ts
  - apps/mobile/components/catalog/CatalogPresentation.tsx
  - apps/mobile/components/catalog/CatalogDateScrubber.tsx
  - apps/mobile/lib/catalogDateScrubber.ts
  - apps/mobile/lib/catalogRowLayout.ts
  - apps/mobile/components/catalog/CatalogMapView.tsx
  - apps/mobile/components/catalog/CatalogPlaceSheet.tsx
  - apps/mobile/components/catalog/CatalogViewToggle.tsx
  - apps/mobile/lib/catalogPlace.ts
  - apps/mobile/lib/catalogMapShared.ts
  - apps/mobile/lib/catalogPlaceStorage.ts
  - apps/mobile/lib/townSearch.ts
  - apps/mobile/lib/catalogMap.ts
  - apps/mobile/lib/catalogMapHtml.ts
  - apps/web/lib/mobile-racebook-onboarding.test.ts
  - supabase/migrations/20260911114106_expose_private_formats_in_visible_catalog.sql
  - supabase/migrations/20260923070437_separate_web_and_mobile_race_visibility.sql
  - apps/mobile/app/(app)/profile.tsx
  - apps/mobile/components/profile/ProfileNotificationsSection.tsx
  - apps/mobile/components/profile/types.ts
  - apps/mobile/hooks/useUnreadNotificationCount.ts
  - apps/mobile/lib/userNotifications.ts
  - apps/mobile/lib/userNotifications.test.ts
  - apps/mobile/app/(app)/nutrition.tsx
  - apps/mobile/components/nutrition/NutritionContent.tsx
  - apps/mobile/components/nutrition/RacePackCard.tsx
  - apps/mobile/hooks/useRacePack.ts
  - apps/mobile/lib/racePack.ts
  - apps/mobile/app/(app)/onboarding.tsx
  - apps/mobile/components/onboarding/OnboardingIntroSteps.tsx
  - apps/mobile/components/onboarding/OnboardingProfileSteps.tsx
  - apps/mobile/components/onboarding/OnboardingProductChoice.tsx
  - apps/mobile/components/onboarding/OnboardingRaceSelectionStep.tsx
  - apps/mobile/components/onboarding/OnboardingNutritionProductsStep.tsx
  - apps/mobile/lib/onboardingGate.ts
  - apps/mobile/lib/onboardingStatus.ts
  - apps/mobile/lib/authIntent.ts
  - apps/mobile/lib/recentRaces.ts
  - apps/mobile/lib/onboardingStatusCore.ts
  - apps/mobile/components/onboarding/OnboardingGuideCard.tsx
  - apps/mobile/components/profile/ProfileOnboardingSection.tsx
  - apps/mobile/components/profile/ProfileTabs.tsx
  - apps/mobile/components/profile/ProfilePersonalSection.tsx
  - apps/mobile/lib/posthogSessionReplay.ts
  - apps/mobile/components/profile/ProfilePerformanceSection.tsx
  - apps/mobile/app/(app)/race/_layout.tsx
  - apps/mobile/app/(app)/race/_race-screen-v2.tsx
  - apps/mobile/app/(app)/race/[id]/racebook.tsx
  - apps/mobile/components/racebook/RacebookAccessSection.tsx
  - apps/mobile/lib/racebookAccessFormat.ts
  - apps/mobile/components/racebook/RacebookAidStationsSection.tsx
  - apps/mobile/components/racebook/RacebookSupporterPointsSection.tsx
  - apps/mobile/components/racebook/RacebookPersonalPlanCard.tsx
  - apps/mobile/components/racebook/RacebookBibSection.tsx
  - apps/mobile/components/racebook/RacebookGearSection.tsx
  - apps/mobile/components/racebook/RacebookServicesSection.tsx
  - apps/mobile/components/racebook/RacebookStructuredCourseSections.tsx
  - apps/mobile/components/premium/PremiumUpsellModal.tsx
  - apps/mobile/components/themed/Button.tsx
  - apps/mobile/components/themed/ActionButton.tsx
  - apps/mobile/components/themed/ChoiceChip.tsx
  - apps/mobile/components/themed/Field.tsx
  - apps/mobile/components/themed/IconAction.tsx
  - apps/mobile/components/themed/MetricTile.tsx
  - apps/mobile/components/themed/SectionHeading.tsx
  - apps/mobile/components/themed/StatusPill.tsx
  - apps/mobile/components/themed/TopoCard.tsx
  - apps/mobile/components/themed/TopoContourPattern.tsx
  - apps/mobile/components/themed/TrailBlaze.tsx
  - apps/mobile/components/themed/Cote.tsx
  - apps/mobile/components/themed/Ridge.tsx
  - apps/mobile/components/themed/TrailRail.tsx
  - apps/mobile/components/themed/TrailSignButton.tsx
  - apps/mobile/components/themed/TrailTabs.tsx
  - apps/mobile/components/themed/SummitCelebration.tsx
  - apps/mobile/lib/trailSignature.ts
  - apps/mobile/lib/trailSignature.test.ts
  - apps/mobile/components/themed/TrailSeedProvider.tsx
  - apps/mobile/components/onboarding/OnboardingRacebookIntro.tsx
  - apps/mobile/components/onboarding/LanguageChoiceScreen.tsx
  - apps/mobile/lib/languageChoice.ts
  - apps/mobile/lib/languageChoice.test.ts
  - apps/mobile/lib/helpTutorial.ts
  - apps/mobile/components/help/SpotlightTutorial.tsx
  - apps/mobile/hooks/useRacebookOnboardingTour.ts
  - apps/mobile/lib/racebookOnboardingTour.ts
  - apps/mobile/lib/onboardingDemoRace.ts
  - apps/mobile/components/racebook/TapeAlertBanner.tsx
  - apps/mobile/hooks/useReduceMotion.ts
  - apps/mobile/components/profile/ProfileSaveButton.tsx
  - packages/design-system/src/tokens/mobile-components.ts
  - apps/mobile/components/profile/ProfileLanguageSection.tsx
  - apps/mobile/lib/localeRegistry.ts
  - apps/mobile/lib/localeRegistry.test.ts
  - apps/mobile/components/profile/ProfilePremiumSection.tsx
  - apps/mobile/components/race/RacebookLeafletMap.tsx
  - apps/mobile/components/racebook/RacebookElevationProfile.tsx
  - apps/mobile/lib/racebookCourseVisuals.ts
  - apps/mobile/lib/racebookCourseVisuals.test.ts
  - apps/mobile/components/racebook/RacebookSponsorExperience.tsx
  - apps/mobile/components/racebook/RacebookCollapsibleHero.tsx
  - apps/mobile/components/racebook/RacebookTabBar.tsx
  - apps/mobile/components/plan-form/ProfileMiniChart.tsx
  - packages/design-system/src/branding.ts
  - apps/mobile/components/race/RaceEventSummaryCard.tsx
  - apps/mobile/lib/gpx.ts
  - apps/mobile/hooks/usePremium.ts
  - apps/mobile/hooks/useSessionSideEffects.ts
  - apps/mobile/hooks/useProfileScreen.ts
  - apps/mobile/hooks/useGuestAccountPrompt.ts
  - apps/mobile/hooks/usePlansScreen.ts
  - apps/mobile/lib/raceFavorites.ts
  - apps/mobile/lib/raceFavorites.test.ts
  - apps/mobile/components/profile/ProfilePlanToolsSection.tsx
  - apps/mobile/app/(app)/plan/[id]/edit.tsx
  - apps/mobile/app/(app)/plan/[id]/summary.tsx
  - apps/mobile/components/PlanForm.tsx
  - apps/mobile/components/plan-form/PlanBasicsSection.tsx
  - apps/mobile/components/plan-form/styles.ts
  - apps/mobile/components/plan-workspace/PlanWorkspaceHeader.tsx
  - apps/mobile/components/plan-workspace/PlanWorkspaceTabBar.tsx
  - apps/mobile/components/plan-workspace/PlanRecapContent.tsx
  - apps/mobile/components/plan-workspace/usePlanDeparture.ts
  - apps/mobile/components/plan-workspace/usePlanStationPassages.tsx
  - apps/mobile/lib/planStationPassages.ts
  - apps/mobile/lib/planStationPassages.test.ts
  - apps/mobile/components/plan-workspace/PlanWorkspaceStickyBar.tsx
  - apps/mobile/lib/planWorkspace.ts
  - apps/mobile/lib/planWorkspace.test.ts
  - apps/mobile/lib/planEditSession.ts
  - apps/mobile/lib/planEditSession.test.ts
  - apps/mobile/lib/plansScreenBootstrap.ts
  - apps/mobile/components/plans/PlansList.tsx
  - apps/mobile/components/plans/plansHelpers.ts
  - apps/mobile/components/plans/types.ts
  - apps/mobile/app/(app)/plan/new.tsx
  - apps/mobile/hooks/profileScreenHelpers.ts
  - apps/mobile/lib/racebookOnboarding.ts
  - apps/mobile/lib/racebookSponsors.ts
  - apps/mobile/lib/fetchWithTimeout.ts
  - apps/mobile/lib/racebookSponsorPresentation.ts
  - apps/mobile/lib/partnerLinks.ts
  - apps/mobile/lib/partnerLinks.test.ts
  - apps/mobile/lib/resendContactSync.ts
  - apps/mobile/lib/resendContactSync.test.ts
  - apps/mobile/lib/planShareLinks.ts
  - apps/mobile/lib/planShareLinks.test.ts
  - apps/mobile/lib/planDeparture.ts
  - apps/mobile/lib/planDeparture.test.ts
  - apps/mobile/lib/plansListPresentation.ts
  - apps/mobile/lib/plansListPresentation.test.ts
  - apps/mobile/lib/planRaceEditing.ts
  - apps/mobile/lib/planRaceEditing.test.ts
  - apps/mobile/lib/runnerPlanAccess.ts
  - apps/mobile/lib/runnerPlanAccess.test.ts
  - apps/mobile/lib/profileHelpers.test.ts
  - apps/mobile/lib/racebookPlanReflection.ts
  - apps/mobile/lib/racebookPlanReflection.test.ts
  - apps/mobile/lib/racebookAidStationPresentation.ts
  - apps/mobile/lib/racebookAidStationPresentation.test.ts
  - apps/mobile/lib/racebookScreenMemory.ts
  - apps/mobile/lib/racebookScreenMemory.test.ts
  - apps/mobile/lib/planSourceRevision.ts
  - apps/mobile/lib/planSourceRevision.test.ts
  - apps/mobile/lib/webApi.ts
  - apps/mobile/lib/posthog.ts
  - apps/mobile/lib/racebookGearAnalytics.ts
  - apps/mobile/lib/racebookGearAnalytics.test.ts
  - apps/mobile/lib/racebookGearItemKey.ts
  - apps/mobile/lib/racebookGearItemKey.test.ts
  - apps/mobile/lib/offlineCache.ts
  - apps/mobile/lib/offlineCacheFormat.ts
  - apps/mobile/lib/offlineCacheFormat.test.ts
  - apps/mobile/lib/offlineFollowedPlans.ts
related_tables:
  - races
  - race_events
  - plan_share_links
  - plan_share_follows
  - subscriptions
  - user_profiles
  - push_devices
  - race_event_updates
  - race_event_update_reads
  - race_relay_points
  - race_event_edition_sponsors
  - race_event_edition_branding
  - race_requests
  - user_notifications
---

# Mobile App Architecture

Supporter Guide format identification (2026-11-15): each format gets a colour from the `colors.formats` token, assigned by increasing distance (same rule on app and web). Programme rows show a round badge in the format colour with a type icon (start ▶, expected arrival / last runner clock, podium trophy, animation by type), the moment label in that colour and a coloured dot before the race name; past rows turn grey with a check. The « Je suis » checkboxes and the Suivre / Pratique race tabs carry the same colour, acting as the legend. Animations keep the brand colour.

Supporter Guide course line endpoints (2026-11-15): `addCourseEndpoints` opens every `formats[].stops` line with a start stop (`endpoint: "start"`, km 0, `startTimes` — wave names only when there are several SAS — and start-area directions) and closes it with the finish (`endpoint: "finish"`: the organizer « Arrivée » checkpoint is enriched, otherwise a finish stop is added) carrying `expectedArrivals`, the resolved finish cutoff and finish directions. A single wave is never labelled (no « Départ commun ») in the programme either.

The Supporter Guide timeline adds `arrival_estimate` entries (official start + estimated winning time, `audience` men/women, multi-day aware) and event-wide `animation` entries (`eventWide`, `endTime`, `animationType`) shown whatever races are followed; Programme gains an Animations tab and the Arrivées tab groups expected first arrivals with the last-runner finish cutoff.

Livret supporter programme (2026-11-15): type tabs (Tout, Départs, Arrivées, Podiums) instead of race tabs; a « Je suis » race selection (small checkboxes, remembered per edition) filters the Programme only (Suivre and Pratique keep their own race tabs); fully past days are dimmed and collapsed by default; on the event day the current day is live — past entries dimmed and checked, a « maintenant » line, the next entry with a countdown, auto-scroll to now — and Suivre marks a place « Fermé » once its last-runner cutoff has passed. Times are compared with the device clock, assuming the supporter is on the event timezone. Mobile reminders (`apps/mobile/lib/supporterGuideReminders.ts`): local `expo-notifications` DATE triggers 30 minutes before a programme entry, toggled per row (bell) or for every upcoming entry of every race (« Me prévenir pour toutes les courses »); the « Je suis » selection uses small checkboxes; permission is requested on first tap only; reminders are stored per edition, re-timed after a republication and dropped when the entry disappears or is past; tapping one opens the guide through the existing `data.href` handler. No server or account involved. Suivre renders server-grouped places through `RacebookSupporterPointsSection` (`stops` prop), with a one-row-per-stop fallback for older payloads.

Catalog query fix (2026-11-15): the mobile `EVENT_CATALOG_SELECT` requests `slug` on the embedded `races` rows (used to open `/courses/<slug>` deep links), not on `race_event_updates`, which has no such column. The misplaced column made PostgREST reject the whole catalog request (42703), so the development build showed no races.

### Courses date scrubber

`CatalogDateScrubber` (2026-12-29) is a Google Photos style handle on the right edge of the Courses list. It appears while the list moves, shows the month and year in view, and fades 1.5 s after the last movement. Dragging it jumps to any date, with a bubble naming the exact day and one mark per month on the track (`lib/catalogDateScrubber.ts`). It is 20 points wide with a vertical label, so it stays in the list gutter: the heart of each card starts 32 points from the edge and must stay tappable (do not widen the handle or its touch area past 30 points). The native scroll indicator is hidden while it is available. Small hearts mark the runner's favorites on the track; a drag passing within 5 points settles on the favorite and the bubble adds its name. It is off during guided onboarding, on lists shorter than about four screens and on a single month, and it is hidden from screen readers, which keep the month headings and the date filter.

Jumping to rows that were never rendered needs `getItemLayout`, so every catalog row has a height computed by `lib/catalogRowLayout.ts` and applied to the row itself (only the upcoming-race banner is measured). Gotcha: a change to the `catalog` variant of `RaceEventSummaryCard` (line heights, paddings, a new line) must be mirrored in `catalogRowLayout.ts`, otherwise the card is clipped or keeps a blank line. The space between rows is a row padding, never a list `gap`.

Catalog event cards (`RaceEventSummaryCard`, 2026-11-15) stack the format count and the distance range on the left in `Cote` size `xs`, rounded to whole kilometres (13–185 km; exact distances stay in the format sheet), so the fixed-width (172 pt) « Voir les distances » sign always fits on the right. Mes courses (2026-11-15) uses `TrailTabs` (stretch) for « Mes plans / Je suis assistant » instead of a custom segmented control; the list inset follows the measured tab height, removing the extra gap above the first plan. The plan readiness wristband `inProgress` keeps the `warning` (amber) tone; it read « En construction » / « Under construction » until 2026-11-30 and now reads « À compléter » / « To complete » (`plans.readinessInProgress`, default in `resolvePlanReadinessLabels`, `lib/plansListPresentation.ts`). `Cote` gains an `xs` size (mono `xs` figure and unit) for dense rows such as catalog cards.

The Livret supporter screen lives at `app/(app)/courses/supporter-guide/[raceId].tsx` (same public URL), registered in the `(app)` tab layout without a native header or tab bar. It is built only from existing RaceBook and themed primitives: `RacebookCollapsibleHero` (edition name, date range, first start, races / distances / days metrics, emergency and organizer links), `RacebookTabBar` (Programme, Suivre, Sur place, Séjour, Pratique), `TrailTabs` race selectors, `SectionHeading` + `TopoCard` day timelines, `RacebookSupporterPointsSection` (supporter points and aid stations merged by kilometre), `RacebookAccessSection`, `RacebookServicesSection` and the shared loading / error / empty states. Suivre and Pratique show one race at a time, defaulting to the race the guide was opened from; copy lives in the `supporterGuide` locale namespace. Cutoffs arrive resolved from the server and are labelled with their weekday when they fall after the race day.

The app route `/courses/supporter-guide/[raceId]` consumes the same public payload as the web Supporter Guide and is reachable from catalog event details, the runner RaceBook share entry, and followed plans. When the anonymous request fails with a non-5xx status, the screen retries with the Supabase session bearer token (same pattern as `fetchRaceRacebookData`), so an active organizer of the event receives the private preview. The catalog event-details entry uses `isRaceRacebookAvailable(event, race, hasOrganizerAccess)` with the organizer membership (except in RaceBook onboarding); the runner-facing « Livret disponible » badge keeps `hasOrganizerAccess = false`. It reuses `RacebookSupporterPointsSection`; the former RaceBook “Où encourager” subtab is removed only from current UI, while publication data remains backward-compatible. The mobile bundle deliberately keeps its API payload type and followed-plan timeline helpers in `apps/mobile/lib`: CI forbids runtime or type imports from `@trailplanner/shared`, so these narrow client adapters mirror the versioned server contract without crossing that bundling boundary.

Shared plan links are universal links for `/share/plan/*`. The native preview requires an identified account, preserves the pending deep-link destination through the existing authentication screen, and creates a `plan_share_follows` membership through the web API. **Mes plans** exposes an owned/followed selector. Its detail screen (`plan/followed/[id]`, registered with `href: null` so it stays out of the bottom tabs) refreshes on focus and pull, shows publication-only supporter directions, checkpoint rules/cutoffs, practical access, third-party bib pickup, emergency calling, recalibrated supporter ETAs and a device-local per-follow preparation checklist. The last viewed `plan_updated_at` is local and drives the bounded “Plan mis à jour” indicator. Completed dated races move under **Terminés** after the longest cutoff/duration plus six hours; explicit restore is durable. Link revocation, expiry or runner removal renders the followed plan unavailable. The Android app-signing fingerprint is set in `assetlinks.json`; the Apple Team ID in the AASA file remains a maintainer TODO until verified.

Followed-plan checkpoint cards collapse once passed and expand on tap; a confirmed passage can be corrected to a typed `HH:mm` or undone, emitting `plan crew passage corrected in app` / `plan crew passage cleared in app`. The handover is a device-local checklist (`followed plan handover checked`). Directions buttons ("Itinéraire") appear on any matched checkpoint, on the finish from the published finish location, and on the start from the Practical card; an access-map link opens `planUrl` when published. Because iOS universal links stay inactive until the Team ID is set, and Android only verifies app links at install/update, the public web page shows phones an app-first gate whose "open in the app" action uses the `paceyourself://` scheme.
The native app consumes the shared runner profile definition from `@trailplanner/shared`; favorite nutrition products have no quota. Universal links for `/courses/*` and `/race-planner*` are declared in Expo configuration and resolved at the root router. They require a new native binary plus verified Apple Team ID and Android signing SHA-256 values in the web association files before release.

## Published RaceBook boundary

The mobile RaceBook is an immutable published document: `fetchRaceRacebookData` accepts only `/api/racebook-data` payloads and never falls back to Supabase source tables. A missing publication is therefore unavailable rather than an organizer-draft preview. The screen loads its route and elevation exclusively from `/api/racebook-gpx`; the planning and catalog profile functions intentionally keep their current source-course contract. Sponsors and edition branding continue through their server API, which resolves the same publication. An authenticated organizer may receive the last publication of a private format, never its current draft. `fetchRaceRacebookDataOutcome` additionally reports `reachable: false` when that API cannot be reached (network failure, timeout, 5xx); only then does the screen show the device copy of the last published RaceBook it rendered, and an authoritative "not published" answer deletes that copy (see [Mobile offline access](../03-business-rules/mobile-offline-access.md)).

The RaceBook bib parser accepts additive `thirdPartyPickupConditions` text. When third-party pickup is allowed, the Dossard rules surface includes those conditions before the equipment-check and general note lines; older payloads omit the field safely. This read-only addition does not change RaceBook access, module visibility, navigation, analytics, or organizer mutation boundaries.

Plan and RaceBook now compose the same left-aligned identity, official date/location/departure row, and ordered `Distance / D+ / D− / Temps prévu / Allure` metrics. A parseable official finish cutoff adds `Temps max.` without letting a personal SAS alter the duration; an over-limit prediction is labelled in the metric. Plan access is tri-state: the workspace stays on `PlanLoadingScreen` until the server resolves access for the current plan (cache only as a timeout/network fallback), so it never renders with stale, free or Premium rights before resolution. Official RaceBook cutoffs are resolved once in course order from the official departure (`resolveOfficialCutoffSchedule`): clock-only cutoffs take their first occurrence not earlier than the previous one and dated organizer wording (`dimanche 15/11 à 14h30`) is read against the race date, so multi-day races display `J+N · HH:MM` with or without a linked plan and `Temps max.` may exceed 24 hours. Plan passages are compared after offsetting the personal departure against the official one.

Le Livret conserve cinq onglets permanents et ne propose plus de sortie dans sa barre contextuelle ; le retour de l'en-tête et le retour système rejoignent Courses, ou Plans lorsque le Livret a été ouvert depuis l'éditeur. L'éditeur de plan suit la même règle avec trois onglets sans sortie dupliquée. Les heures personnelles sont arrondies à la minute avant affichage et comparaison aux barrières. L'en-tête compact masque l'image organisateur sous un fond principal uni, regroupe les liens dans une feuille unique et réserve l'accent organisateur au tracé et aux repères de ravito ; les contrôles interactifs gardent les couleurs Pace Yourself.

RaceBook ravito cards deliberately keep nutrition product lists and pause details out of the mobile chronology. They retain official service availability, cutoff/notes, segment metrics, and one compact green `Passage prévu à : HH:mm` row aligned with the red cutoff row beneath it; passages after the departure day add the explicit `J+N ·` prefix. Standalone legacy clocks such as `9h` normalize to `09:00`; multi-day passage formatting and cutoff comparison use elapsed minutes only, never a device `Date` or timezone. A matched plan adds its pause-excluded expected duration to each blue segment connector. When the passage is later than the cutoff occurrence closest to its race-day anchor, a semantic warning icon toggles a short explanation; rich or non-parseable organizer cutoff text remains displayed verbatim without an inferred warning. Product and pause data remain in the plan.

> Terminologie : les textes français destinés aux utilisateurs emploient **Livret coureur** et les textes anglais **Race Book**. Les identifiants techniques stables — routes, événements analytics, objets de base de données et valeurs historiques — conservent `racebook`.

## Plan list hierarchy

<!-- NEEDS REVIEW: 2026-11-30 — Mes courses calmer cards lot: only the plan-card actions / manage-sheet paragraph, the readiness wording (intro notes) and the Mes courses mentions of the visual consistency contract were re-checked; the rest of this doc was not re-read. -->

The mobile `Ma saison`/`My season` screen (named `Mes courses`/`My races` until 2026-12-29) uses that label in both the bottom tab and the collapsible root header; its internal route remains `plans`. Since 2026-12-29 races are shown by the season timeline (see « Ma saison » at the end) and the grouping below only applies to plans without a race; before, it grouped saved plans by `races.race_events.id` and displays the event name as the section heading. Future event sections are ordered by their nearest departure; dated future plans precede undated plans inside a section. Sections containing only past departures move into a final localized, initially collapsed past-races group, while the orphan section remains last. A dated race stays active for its full local calendar day even after departure and becomes past only at the start of the following day. Plans for different formats of the same event therefore remain together; legacy plans whose source race has disappeared fall back to their stored race name or the orphan group. Runner-owned race editing is no longer exposed. Within an event section, default plan names matching the race format omit the repeated event name whether it precedes or follows the format; an exact duplicate becomes the neutral localized label “Plan de course” / “Race plan”, while runner-defined names remain unchanged. Event headings use stronger typography and plan cards are slightly indented to make the parent-child hierarchy explicit. Ravito counters exclude the editor-only start and finish stations, including for legacy rows that persisted them. The screen has no floating overflow menu: new plans start from a selected catalog course, while its empty-state action opens Courses first. Departure countdowns use day-only copy from 48 hours, hours/minutes below 48 hours, and seconds only in the final hour; their refresh interval follows that same precision.

Plan card actions (calmer layout, 2026-11-30, `components/plans/PlansList.tsx`): a card shows its name with a flat « ⋯ » (`plan-card-more`), the wristband / cotes / mini profile row, the data strip at full width, then the « Livret coureur » sign (`plan-card-racebook`, plan linked to an event with a Livret) followed by the plan's primary action as an `outline` button, or that action alone as a full-width sign (`plan-card-primary` in both cases). The primary action keeps its resolution (`resolvePlanPrimaryAction`: Démarrer / En cours for the active plan, Mon plan before race day, Récap afterwards). The former watch-button column (delete, recap or edit, share) moved to the manage sheet, opened by « ⋯ » or a long press: Récap (`plan-manage-recap`) — or Mon plan (`plan-manage-edit`) when the card's own action is already the recap (`resolvePlanSecondaryAction`) —, Partager (`plan-manage-share`), Renommer (`plan-manage-rename`, reveals the name field, focused only then), then, apart, Supprimer (`plan-manage-delete`, `destructive-outline`, same confirmation alert). Sheet actions close the sheet, then call the same handlers as before with the same guards (`isAccessible ? action : onLockedPress`, active-plan routing, analytics in `usePlansScreen`); accessibility labels stay `« <action> — <plan name> »`. The « Sans course » group subtitle agrees with its count (`plans.noRaceWarning` / `plans.noRaceWarningPlural`, `resolveNoRaceWarning`).

## Store review prompt

Production Android and iOS builds use the native store-review surface. An identified account with at least one saved plan becomes eligible on its first return after the initial session; the root shell performs a bounded owner-scoped existence read after launch and onboarding overlays have cleared, so returning users do not need to open the Plans tab first. The native request remains best effort because each store decides whether to display its dialog. Local state enforces a 60-day cooldown and three-attempt maximum. The older engagement path remains available after five sessions for a user who has just created and saved a plan. Development builds and unsupported platforms never request a review. Separately, a runner who answers "yes, useful" to a feedback survey is offered an explicit "Laisser un avis" button (`openStoreReviewPage`): because the native prompt may silently show nothing, that tap opens the App Store write-review page or the Play Store listing. It is only offered, never automatic, and the copy never conditions the review on satisfaction.

## Plan loading experience

## Runner launch campaign

The launch popup is acknowledged as soon as it is presented and therefore appears at most once per campaign/user/device. It has a visible close action and one main action to open Plans; it contains neither a “Ne plus afficher” checkbox nor a support-purchase action. The first-hour supporter badge remains in Profile only.

`RunnerLaunchAnnouncement` is a per-campaign runner announcement whose **1.0** label is marketing copy, independent from native runtime `1.1.2`. After bootstrap, launch overlay and onboarding transitions, root tabs use cached `getSession()` identity plus user-scoped launch information to decide eligibility; this adds no Auth listener. It never interrupts auth, onboarding, plan edit, live or purchase routes.

Eligibility comes from the authenticated launch endpoint's activated cohort/window projection, not merely the generic runner-config flag. Local preferences are keyed by campaign/user/device and store a single `seen` state; legacy daily/hidden preferences migrate to seen. Config, network or storage failure fails closed. Cohort membership covers every identified account captured at activation, while only plan ids present in the separate grandfathered snapshot retain free edit/detail access. Copy must therefore describe that plan benefit conditionally. Later expired subscription/trial/grant plans remain read-only under their normal historical rule.

The announcement lists the real free capabilities and keeps offer wording price-free; store prices remain on the purchase surface and come from the provider. Existing subscribers retain their actual contract terms. The Profile admin preview is still local/no-charge and does not consume a preference or purchase.

Trusted Auth-admins also have a Profile-screen control below the existing admin controls to locally preview the 1.0 announcement in Free status. It mounts the same presentation component with local close state only: it does not invoke the campaign hook, read or write its marker, consult the rollout flag, change access, or consume the real announcement for that account/device.

Plan creation, editing, recap, onboarding handoff, and live-mode preparation share `PlanLoadingScreen`. These operations combine network requests, local reads, entitlement checks, and synchronous calculations, so their percentage values are milestones rather than measurable elapsed progress. The UI must not expose a determinate progress bar or percentage: it uses the indeterminate `RidgeLoader` (the brand ridge drawing itself), a context-specific title, the plan name once, and plain-language phase copy. Creation, editor, and recap routes also set their header while loading so a previous screen title or action cannot remain visible during navigation. When a load lasts longer than six seconds, a neutral reassurance appears without blaming the connection or promising a completion time. The editor always exposes a back/cancel action, aborts stale work after 20 seconds, and then presents the themed `ErrorState` (localized title, the timeout or load message, one primary Retry and a ghost « Revenir aux plans » exit, dark status-bar icons on the cream page). Locked free previews skip the editable nutrition-product bootstrap; loading them must not wait for global Premium resolution. The component respects the system reduce-motion preference and exposes the active status as a polite busy accessibility announcement. The root Plans list uses the same shared indeterminate `LoadingState` as the other root tabs because it is a screen bootstrap rather than a plan calculation.

A plan created from the standard (non-onboarding) creation flow opens its editor with a one-use `created=1` route parameter. Once the editor has loaded, `SummitCelebration` draws the plan's elevation profile, plants a flag on its summit, plays the success haptic and announces "Plan prêt, sommet en vue !". It dismisses on tap or after about four seconds and then clears the parameter, so returning to the editor never replays it. Opening an existing plan, the onboarding handoff (which already opens the editor tutorial with `showHelp=1`) and reduced-motion users never get an animated celebration (reduced motion shows the finished drawing). It adds no write, analytics event or persisted state.

## Linked race workspace

Official course facts are immutable in a linked plan (`race_id` is non-null). Mobile hides station deletion, keeps station name, kilometer and service flags read-only, and lets the runner edit only the pause. Course distance and elevation gain are informational in Settings. Unlinked “Sans course” plans retain full editing. `planRaceEditing.ts` is the pure guard used by the editor and its linked/unlinked unit test; disabled UI alone is not the mutation boundary.

A plan with a non-null `race_id` and its accessible Livret share a persistent segmented switch attached below their compact/collapsing headers: `RaceWorkspaceSwitch` takes the header background (organizer primary color in the Livret, brand green in the plan), carries the rounded bottom edge and shadow (the header is rendered with `attachedBelow` and loses its own), and uses a translucent pill track with a white active pill, so it reads as header navigation and stays distinct from in-page tabs such as Tracé / SAS / Ravitos. The plan header shows a white unlock badge (wristband) at the right end of its title row when access is granted by a per-plan purchase (`Plan débloqué`), a subscription or admin simulation (`Premium`) or the launch snapshot (`Plan offert`), from the `source` returned by `/api/plans/:id/access`. Navigation uses `replace`, so Android back and explicit exits keep their normal root destinations instead of building a Livret/plan loop. The Livret restores its main and Course sub-tabs from route parameters, and the same contract reserves a targeted official ravito id. Switching to the plan reuses the owner row or enters the standard race-seeded creation flow; switching back saves the current draft and remains in the plan on failure. The return route may carry the known plan id as an optimistic navigation hint, while the Livret revalidates the owner-scoped row every time it regains focus. After that owner check, the Livret prepares a one-use in-memory warm start from the persisted plan, best available elevation profile and product bootstrap; a just-saved editor handoff can provide the same data immediately. Every handoff carries and revalidates its exact plan id when a dynamic editor route changes, so a warm start from another format can never hydrate or overwrite the current plan. Both paths avoid another plan loading screen without becoming durable state or replacing the Supabase ownership check. Detached plans omit the switch, while an inaccessible source Livret is visually disabled and explains the condition when selected. In the Livret the switch, `attachedBelow` and the `Temps prévu`/`Allure` metrics only render once `existingPlanId` resolves to an owned plan; otherwise the scroll inset drops the switch height and `RacebookPlanInviteCard` (end of Course route/ravitos) is the sole creation entry.

The public RaceBook snapshot stays cacheable and unpersonalized. The route loads the owner-linked plan separately and adds its expected duration plus the same total-duration average pace as the plan workspace to the identity hero's course metrics. The resolved personal/common/SAS departure clock is shown once as a prominent hero value and remains visible in the compact hero subtitle. The expanded hero removes unused lower space when no emergency contact is present while preserving the taller emergency layout. The larger personal-plan card is reserved for plan creation when no linked plan exists; a pending official revision uses a compact warning/review surface instead of restoring that summary. A matched ravito exposes only its estimated clock passage in a compact green row aligned immediately above the official cutoff; later race days use `J+N · HH:mm`, and pressing that row opens the targeted existing-plan edit. Blue connectors derive their expected moving duration from consecutive plan arrivals after subtracting the previous checkpoint pause. A passage later than the simple-clock cutoff occurrence closest to that passage's race-day anchor exposes a semantic warning toggle; rich organizer cutoff wording is not parsed or rewritten. Pause and product details stay in the plan workspace. Official stations match by `sourceAidStationId`; a normalized name plus kilometer fallback is only for older checkpoints without a source id. An explicit final station named `Arrivée`, `Arrivee` or `Finish` replaces the synthetic finish card and uses the official format distance; a merely nearby ravito is retained as a normal station, preventing duplicate or zero-length finish segments. Equipment completion remains in `racebook_gear_checks`, not planner JSON, even though it is no longer repeated in a course summary card.

`races.plan_source_updated_at` is compared with the plan's explicitly acknowledged `source_revision_at_last_review`. A newer official revision shows a non-destructive alert in both workspaces. In the plan editor, `J'ai vérifié mon plan` first persists the current draft and only then records the acknowledgement; ordinary opening and autosave never dismiss the alert.

<!-- NEEDS REVIEW: 2026-11-30 — Mon plan polish lot: only the plan-workspace paragraphs (loading/error, linked workspace, revision alert) were re-checked; the rest of this doc was not re-read. -->
Mon plan polish (2026-11-30, presentation only): the plan editor's revision alert is `PlanRevisionNotice` (exported by `RacebookPersonalPlanCard.tsx`, the same amber notice and light pill action as the Livret's « Revoir mon plan → »). It is passed as `topNotice` to `PlanForm`, `PlanRecapContent` and `LockedPlanContent`, so it sits at the top of each view's scroll content and scrolls away; the content inset no longer reserves a fixed banner height, and the recap's sticky action bar waits for the measured notice height. Ravitos cards are always white: the state is the coverage wristband and title (`lib/aidStationCoverage.ts`, shared with `AidStationCoveragePanel`), reinforced by a leading-edge `TrailBlaze` in the TopoCard geometry (brand / warning / danger); before any distribution the card wears only « À préparer » and its rings are neutral tracks. Collapsed rings are named (Glucides, Sodium, Eau) and an off-target name turns bold in the status text colour. The expand affordance is an Ionicons chevron and station distances use `formatDistance`. The auto-fill plate reads « Répartir mes produits » (full sentence kept as accessibility label). `ProfileMiniChart` renders each elevation tick as one string and lifts the lowest label above its gridline so it no longer meets the distance labels. Opening Nutrition from the plan pushes `/(app)/nutrition?from=plan`; for that parameter the tabs layout hides the root bar (no item would be selected) and the screen's back action returns to the plan.



## Structured RaceBook modules

RaceBook loads its core race, ravito/product, supporter, relay, SAS, awards, edition-services, sponsor, branding, and GPX data only through versioned web APIs. The API can serve a shared CDN copy for published RaceBooks and mobile retries with the session token only when an organizer opens a private format; there is no direct Supabase fallback to organizer draft tables. Content, sponsors, branding, and course visuals carry one publication identity so a refresh cannot mix versions. It loads the independent public Booking/Decathlon contract in parallel and treats failure as an empty partner collection. Course shows conditional **SAS** and **Podiums** views. The Services tab is always present for an accessible RaceBook because Booking is a global action; organizer-authored structured and legacy services still respect the effective Services module. Decathlon is rendered in Matériel after the checklist with generic, non-numeric copy. Per category, structured rows take precedence over legacy text. Approximate distance uses start-address coordinates, then published GPX start, then format/event coordinates, and is hidden when either endpoint is invalid. Google Maps remains responsible for the real itinerary.

The normalized format details include `gpxDisplay.showRoute` and `gpxDisplay.showElevationProfile`, each defaulting to `true`. The `Tracé` view independently omits the map or elevation profile according to those organizer choices and renders no GPX empty state when both are intentionally disabled.

`supporter_points` is part of the immutable publication. Missing `supporterPointRows` means that the published version contains no visible point; mobile never repairs that absence from the draft table. The normalized collection is the sole mobile visibility authority: Course shows the runner `Où encourager` sub-tab (organizer module `Suivi coureur`) when at least one complete published point exists. Its S1/S2 chronology aligns permission chips with the title/distance header, suppresses an access label that merely repeats the point name, and keeps Maps/external-plan controls icon-only without adding a general map or runner-specific passage time.

The RaceBook reflects a direct personal checkpoint when an official ravito keeps its source id (or the bounded legacy name/kilometer match). For older or simplified plans that omit some official ravitos, passage times are interpolated between the surrounding personal checkpoints; personal pauses and products remain attached only to an actual matched checkpoint.

The Livret elevation profile has no reserved axis column: elevation labels sit inside the plot above their grid line on a light label background, the curve uses a 12-point side padding, and in the card the chart bleeds 10 points into the card padding so the curve spans almost the full card width. The mobile `Tracé` view gives route geometry its own interaction hierarchy. The Leaflet map and elevation profile each expose a 44-point expand action; the map opens edge-to-edge below a native safe-area-aware close bar, while the profile opens as a rotated landscape canvas without changing the app-wide portrait orientation lock. Published ravitos are projected from their cumulative kilometer onto both visuals, stay unlabeled until selected, and reveal their name, services, cutoff and organizer note on demand. Map markers retain a compact visual point but use a larger transparent touch target; their popup emphasizes cumulative distance and D+ before secondary details. Projection is limited to the measured GPX/profile extent so a station beyond an incomplete trace is never pinned falsely to its endpoint. The profile chooses the most complete elevation-bearing source, adds altitude/distance guides, and warns when its measured extent is materially shorter than the advertised race distance. Pressing or sliding on the chart moves a persistent cursor; the three cards immediately below the chart display measured cumulative distance, D+ and D- instead of duplicating static course totals. Only a narrow proximity around a ravito snaps the cursor to that station and replaces those cards with its details; cumulative distance and D+ remain prominent statistic blocks instead of being buried in metadata. In the rotated fullscreen profile, the selected ravito uses one compact horizontal row for its identity, distance, D+, D-, services, cutoff and organizer note, matching the footprint of the ordinary cursor metrics instead of stacking a tall card below the graph. Sub-metre elevation noise is ignored, and screen readers can move the same cursor through adjustable actions. The landscape variant allocates extra height to the chart and omits the already-seen coverage notice so the graph uses the short side of the phone more fully.

These three normalized collections are additive reads. If one table is temporarily unavailable during a staggered database/app rollout, mobile records a bounded warning and treats that collection as empty; it continues rendering an otherwise valid legacy RaceBook. Core race, organizer-detail, ravito and relay failures still keep the unavailable state.

RaceBook sponsor presentation is isolated in `RacebookSponsorExperience.tsx`: resilient edition logos, progressive loading, sponsor links, and the stable themed partner surface remain UI concerns, while the route owns loading state and sponsor selection. `SponsorBanner` accepts a `hero` or contextual placement plus an aggregate-only impression callback, so ravitos, equipment, access, and services can compose a matching sponsor surface without coupling to the route layout. The stable surface has no enclosing advertising-style panel: principal partners use a compact 72-point row, official partners use a two-column 56-point row grid, and service partners use compact horizontal rows.

The Material checklist remains owner-scoped durable state in Supabase. After a check or uncheck is confirmed, the route emits `racebook gear item toggled` with its existing RaceBook context plus bounded item label/id, required/recommended/weather group, weather context, and checked state. Once a non-empty saved checklist loads, and after persisted changes settle, it also emits a bounded per-item `racebook gear item state synced` snapshot for organizer checked/missing rankings. An untouched empty checklist emits no snapshot. Failed optimistic writes emit nothing, and analytics never receives the persistence key, item note, or the runner's total checked count. The Decathlon card follows the complete checklist and uses generic partner copy because the current destination contract cannot reliably identify purchasable unchecked items.

## Purpose

The mobile app is the Expo Router client for onboarding, catalog browsing, plan creation from catalog formats, premium state, push registration, and mobile analytics. Read this before changing native flows or EAS build assumptions.

## Key Concepts

- Expo Router: route files under `apps/mobile/app`.
- Development client: EAS development profile with `expo-dev-client`.
- App session: Supabase session synchronized into mobile helpers.
- RevenueCat: native in-app purchase source that syncs into Supabase subscriptions.
- Web API bridge: mobile calls selected Next.js API routes for operations that need server keys.
- Resend contact sync: mobile calls the web API bridge after identified, non-anonymous sessions; the Resend key remains server-side, while the local successful-sync marker uses a SecureStore-safe user/email digest key.
- Plan share links: mobile sends an authenticated recap snapshot to the web API, which creates the public crew URL server-side.
- Event favorites: identified runners can favorite `race_events`, pin them to the top of the Courses tab, and receive organizer update pushes for those events. Guest runners keep the visible heart affordance, but pressing it opens the shared account creation/sign-in prompt without writing a favorite.

## Framework Setup

`apps/mobile/package.json` declares:

- `expo ~54.0.37`
- `expo-router ~6.0.24`
- `react 19.1.0`
- `react-native 0.81.5`
- `@supabase/supabase-js ^2.45.4`
- `expo-dev-client ~6.0.20`
- `expo-crypto ~15.0.8`
- `expo-updates ~29.0.20`
- `@react-native-google-signin/google-signin ^16.1.2` for Android native Google Sign-In only
- `react-native-purchases ^9.15.1`
- `posthog-react-native ^4.45.0`
- `react-native-webview 13.15.0` for the interactive Racebook Leaflet map
- `@react-native-community/datetimepicker 8.4.4` for native date entry in catalog filters, race requests, and Profile birth date; it is registered as an Expo config plugin and requires a new native development/store build
- `test` / `test:watch`, which run the fast Node-only Vitest suite for pure mobile logic
- `test:e2e:ux`, which invokes the local Maestro UX journey without storing credentials in source control
- `lint`, which runs the Expo-compatible ESLint rules while excluding generated export directories; `eslint-plugin-react-hooks` is a direct development dependency so clean workspace installs do not depend on npm hoisting it transitively

The mobile Vitest configuration resolves React explicitly from `apps/mobile/node_modules`. It imports Node's `URL` implementation alongside `fileURLToPath` so the alias remains type-safe when DOM and Node URL declarations coexist. This preserves the React 19 mobile runtime when tests traverse the source-exported design-system package instead of falling back to the root web runtime or constructing a non-existent `apps/mobile/react` path.

The root layout imports only the nine Bricolage Grotesque and JetBrains Mono weight subpaths registered in `useFonts`. Importing from each font package root makes Metro retain unused weights and italics in the production asset graph.

The app config in `apps/mobile/app.config.ts` declares:

- production app name `Pace Yourself` and development-variant name `Pace Yourself Dev`;
- slug `pace-yourself-app`;
- owner `pace-yourself`;
- scheme `paceyourself`;
- production Android/iOS identifier `com.paceyourself.app` and development identifier `com.paceyourself.app.dev`, selected by `APP_VARIANT=development`;
- app version `1.1.4` (the `1.1.3` App Store train is closed; runtime unchanged);
- iOS languages `CFBundleLocalizations: ['fr', 'en']`, the list shown by the App Store;
- shared iOS/Android runtime version `1.1.2` for the current native release line;
- an OTA-visible iOS native-release marker, defaulting to available build `18` and the public App Store listing; `EXPO_PUBLIC_IOS_LATEST_BUILD` and `EXPO_PUBLIC_IOS_NATIVE_UPDATE_URL` may replace those public values when the next binary is actually installable;
- an `EAS_UPDATE_RUNTIME_VERSION` override reserved for explicitly approved legacy OTA publication; ordinary builds and updates remain on `1.1.2`;
- light system appearance, matching the app's light palette; mounted solid-brand headers override status-bar content with their contrast-safe light/dark variant;
- EAS project id `c713a8a0-cd94-4f6e-9468-063c9c20da6c`;
- update URL `https://u.expo.dev/c713a8a0-cd94-4f6e-9468-063c9c20da6c`.

Expo SDK 54 and React Native 0.81 compile against and target Android 16 / API 36. The project relies on those SDK defaults for the API levels. Its `expo-build-properties` configuration enables R8 code minification and resource shrinking for Android release variants only. Development/debug builds remain unobfuscated. Each released AAB therefore carries its own R8 `mapping.txt`; preserve the mapping associated with that exact build when investigating obfuscated native stack traces.

The app-wide `orientation: 'portrait'` lock makes Android imply a required `android.hardware.screen.portrait` feature, which Google Play reports as limiting availability on tablets, desktop and Android XR. The local config plugin `apps/mobile/plugins/withOptionalScreenFeatures.js` (registered in `app.config.ts`) adds a `uses-feature` entry with `android:required="false"`; the activity stays portrait-locked. Because it changes the manifest, it only takes effect in a new Android binary, not through OTA.

`apps/mobile/package.json` excludes `@react-native-google-signin/google-signin` from Expo iOS autolinking, `apps/mobile/react-native.config.js` disables the package for iOS in the React Native community autolinking layer, and `apps/mobile/app.config.ts` does not register the package's Expo config plugin. Native Google Sign-In is Android-only in `apps/mobile/hooks/useGoogleAuth.ts`, while iOS uses the browser OAuth path; keeping the package out of the iOS native build avoids both the Swift `AppCheckCore` CocoaPods conflict on EAS and Fabric startup crashes from partially registered Google Sign-In native components.

## EAS Profiles

`apps/mobile/eas.json` defines:

- `development`: internal distribution, `developmentClient: true`, and `APP_VARIANT=development`, so it installs as `Pace Yourself Dev` beside production.
- `preview`: internal distribution, Android APK, iOS Release.
- `e2e-test`: unsigned Android APK and iOS Simulator build used only by Maestro.
- `production`: Android app bundle, iOS Release, auto-increment enabled.
- `submit.production.android`: completed release on the Google Play `production` track.
- `submit.production.ios.ascAppId`: App Store Connect app id `6772180071` for TestFlight submissions.

Because the dependency set includes native modules such as `expo-dev-client`, `react-native-purchases`, notifications, secure store, Apple auth, and `expo-crypto`, use the development client profile for realistic local/device testing. Expo Go can only be assumed for flows that do not require these native modules.

The manual EAS workflow at `apps/mobile/.eas/workflows/mobile-ux-audit.yml` is the versioned cross-platform target: it builds Android and iOS in parallel, runs the authenticated Maestro journey with one retry, records each platform, and retains its screenshots as test artifacts. Hosted Maestro jobs require a compatible paid Expo plan; the current project plan rejects those jobs, so local Android execution remains the immediately available path. The journey covers login plus the Courses, Plans, Nutrition, and Profile tabs. Its app id defaults to the E2E/production identifier with a clean restart and login deep link. Local physical-device audits explicitly open the Dev login route through ADB, pass `APP_ID=com.paceyourself.app.dev`, preserve app state and the active Metro process, and skip the shared-scheme deep link so they cannot target the installed production app. Stable React Native test ids are used instead of translated labels. `MAESTRO_E2E_EMAIL` and `MAESTRO_E2E_PASSWORD` must be secret variables in the EAS `preview` environment; they are never committed or exposed as Expo public values.

Native store candidates use two independently dispatched EAS workflows after their definitions have reached `main`. Each platform has its own explicit approval gate, `production` build, and `store-candidate` submission: Android goes to the internal track as a draft, while iOS goes to App Store Connect/TestFlight. Run the selected workflow with `--ref <full main SHA>` (from `git ls-remote origin refs/heads/main`) so EAS builds the exact remote `main` state instead of packaging a local checkout. Check that the run reports that SHA before approving it (see Gotchas). Neither path performs an unattended public release: Android production submission requires the protected GitHub dispatch, explicit confirmation, and build-metadata match against the approved commit, while Apple review and release remain controlled in App Store Connect.

`posthog-react-native-session-replay` is a native module added after runtime `1.1.2` binaries were built. It is deliberately not a runtime bump: `apps/mobile/lib/posthogSessionReplay.ts` checks `NativeModules.PosthogReactNativeSessionReplay` before enabling PostHog session replay, so the production OTA remains safe on older `1.1.2` binaries (no replay there) and recording starts with the next EAS binary. Never call the module directly without that check. See [analytics.md](../05-integrations/analytics.md).

The authenticated tab shell mounts `NativeBuildUpdatePrompt` above the safe-area-aware bottom bar. Production iOS reads `Application.nativeBuildVersion` and compares it with `extra.nativeBuildUpdates.ios.latestBuild` from the active embedded/OTA manifest. An older build receives one localized, 15-second actionable toast per shell mount; the action opens the configured HTTPS installation destination and the prompt fails closed for missing, malformed, development, non-iOS, current, or newer builds. Build `18` currently points testers to the TestFlight app. Change the public build marker and destination only after the replacement binary is actually available to its intended testers or App Store audience.

The production OTA dispatch always publishes the current runtime first. Its optional `legacy_ios_runtime_version` input publishes the same reviewed JavaScript bundle to that one iOS runtime by setting `EAS_UPDATE_RUNTIME_VERSION`; this is intended for compatible bridges such as delivering the build-18 prompt to runtime `1.1.1`. Never populate the legacy input when the change imports a native module or native configuration absent from that older binary.

Runtime `1.1.1` / iOS build 17 cannot receive the current `main` bundle: `expo-haptics`, `@react-native-community/datetimepicker` and the Expo patch upgrades were added after that binary. Its prompt is therefore delivered by the dedicated `bridge/ios-1.1.1-build-prompt` branch, built on `60ac6fd1` (the last production OTA for `1.1.1`) with only the JavaScript prompt, toast, copy and App Store marker added. A content-neutral `-s ours` merge records that commit in `main` history so the protected production workflow can promote it without the legacy input; its normal publish targets runtime `1.1.1` from that commit's config, and Android `1.1.1` installs receive the same code with an inert iOS-only prompt.

## App Shell

`apps/mobile/app/_layout.tsx` initializes:

- global error handling;
- fonts and splash handling;
- Expo Updates startup check, shown on the launch screen (see [Startup update screen](#startup-update-screen-2026-12-28)), and foreground checks;
- Supabase auth state listeners;
- trial status initialization;
- premium state gating through `usePremium`;
- PostHog provider;
- push registration once a session is active;
- Resend contact sync once an identified, non-anonymous session is active.

`apps/mobile/hooks/useSessionSideEffects.ts` owns the session-bound trial refresh, identified-user Resend sync, and pending account/guest conversion finalization. It deliberately does not own session navigation, PostHog identity/reset, or push registration, which remain coordinated by the root layout.

The layout also tracks auth analytics for signed-in and signed-out events.
It keeps the system status bar dark by default because the application surfaces are light. Loaded solid-brand headers own a narrower override: the plan workspace uses light system icons on forest, while the RaceBook hero follows the resolved edition theme's `onPrimaryColor`. Loading and error surfaces retain the dark default. Changing the native light appearance configuration still requires a compatible iOS build.
Because the Tabs navigator keeps blurred screens mounted, a still-mounted light `StatusBar` (the RaceBook hero) would otherwise outrank the root default. The login and signup screens, the guest account sheet and `plan/new` therefore declare their own dark `StatusBar`; `plan/new` renders it only while focused.
The root layout also mounts `GuestAccountSheetHost` (`components/account/GuestAccountSheet.tsx`) once, above the navigator. `useGuestAccountPrompt` opens it through the single-slot store in `lib/guestAccountPrompt.ts`; see [Auth flows](../04-auth-and-security/auth-flows.md#mobile-auth) for its actions and exit path.
`plan/new` is a hidden tab route, and bottom-tab headers draw no back button, so it declares its own back blade (`headerLeft`) plus a focus-scoped hardware-back listener. Both, and the guest sheet's dismiss, share one exit: back to the RaceBook section that opened it (`racebookTab`/`racebookCourseTab` route parameters), else history back, else Courses. A guest opening `plan/new` sees the race-named loading screen under the account sheet, never an empty form.
Post-auth navigation first honours a pending account intent (`lib/authIntent.ts`, read by `getPostAuthRoute`), then resolves the onboarding statuses as below.
Cold-start and post-auth navigation resolves the mobile onboarding statuses first, then opens either the initial chooser, a persisted in-progress stage, or the Courses catalog. When that profile read fails for lack of network, it opens Plans, the entry point to the device copies of plans and RaceBooks; a startup OTA check failing for lack of network continues to the installed version, and an expired token whose refresh fails offline keeps the persisted session instead of creating a guest session.
The initial chooser first asks who the app is for: « Je cours » (runner) or « J’accompagne un coureur » (supporter). That choice picks the Livret presented next and the tour that starts. The chooser is a single screen (decision D2 of the 2026-11-29 UX audit): touching a role card goes straight to the guided catalog (`?onboarding=racebook` for « Je cours », `?onboarding=supporter` for « J’accompagne un coureur »), with the card's interactive press state as feedback and a discreet « Découvrir plus tard » text action; the former presentation panels (promises, then the tab list) are gone and the statuses keep their values and meaning. The supporter path starts the `supporter` tour: the guided catalog (`?onboarding=supporter`) lists the same openable events as the RaceBook tour, tapping an event opens its Livret supporter directly (no format sheet, the guide covers the edition) and « Découvrir avec Trail TST » opens the demo guide; the Livret supporter screen (`courses/supporter-guide/[raceId]?onboarding=supporter`) then runs a `SpotlightTutorial` built by `lib/supporterGuideOnboardingTour.ts` (three steps, Programme, Suivre and Pratique, each only when the guide shows the section; a centered wrap-up only when none is visible) through the same `useRacebookOnboardingTour` hook, now generic over the step type. « Terminer » completes the supporter tour, « Passer le guide » skips it; both leave the guided mode on the guide. The guided catalog no longer auto-focuses its search (the keyboard hid the list); guide-card acknowledgements are tickets when a skip action sits beside them; onboarding screens force a dark status bar and the plan setup counter counts its four reachable screens. The guided catalog asks for the runner's own race (« Choisis ta course ») and offers a « Découvrir avec Trail TST » sign that opens the demo RaceBook directly; Trail TST is resolved by the fixed seed ids of migration `20260827093348_seed_trail_tst_demo_event.sql` in `lib/onboardingDemoRace.ts` (TST 18 preferred, otherwise the shortest openable format; hidden when none can open), never by name. In the RaceBook, onboarding runs a `SpotlightTutorial` tour built by `lib/racebookOnboardingTour.ts` / `hooks/useRacebookOnboardingTour.ts`: three steps, the tab bar (what the tabs hold), Matériel, then the organizer emergency call when published (a centered wrap-up only when none of them is available); the texts live in `onboarding.guideSteps`, resolved by `resolveRacebookTourStepCopy` and `resolveSupporterTourStepCopy`, and no step repeats the chooser; each step switches tab and scrolls so the highlighted zone is real content, the backdrop does not dismiss, « Précédent » is a back-pointing ground arrow. « Terminer » completes the RaceBook tour and « Passer le guide » skips it; neither is followed by the plan offer (see Livret polish, 2026-11-29). Guide cards float above any bottom navigation (measured RaceBook tab bar height); acknowledge actions are ground arrows (an enamel plate when alone) and actions that leave the screen are trail signs. In the RaceBook, « J'ai compris » records the tour as completed and hides the card; the « Envie d'aller plus loin ? » offer never follows the guide: it appears only from a later opening of the livret, never in an app session where a Livret guide was shown, and « Plus tard » hides it for 7 days for that race (`shouldShowPlanOffer`). Only one overlay at a time: the catalog coach-mark, the spotlight tour and the « Envie d'aller plus loin ? » card never follow each other in the same session: the guided catalog card and both Livret guides set the in-memory session flag (`markRacebookTourShownThisSession`, `lib/racebookPlanOfferStorage.ts`) that keeps the plan offer away until the next app session. `SpotlightTutorial` animates the spotlight hole with the built-in `Animated` API (`Animated.createAnimatedComponent(Rect)`, five parallel `Animated.timing` of about 220 ms with `useNativeDriver: false` since they are SVG props; pure decisions in `lib/spotlightHole.ts`); with reduce motion on (`AccessibilityInfo.isReduceMotionEnabled` plus the `reduceMotionChanged` listener) the hole goes straight to its target. `react-native-reanimated` and `react-native-worklets` must not be imported by app code: `metro.config.js` sets `disableHierarchicalLookup` with `nodeModulesPaths` limited to `apps/mobile/node_modules` and the root `node_modules`, the root has `semver` 6.3.1 (no `semver/functions`) and Reanimated 4.1 needs `semver` ^7.7.2, installed in its own nested `node_modules` that Metro does not see, so the Metro export (and the OTA publication) fails with `Unable to resolve module semver/functions/satisfies`; `lib/noReanimatedImport.test.ts` guards it until Metro resolves `semver` 7. `capLeanForWidth` (`lib/trailSignature.ts`) bounds decorative leans by width, and `RootCollapsibleHeader` draws its screen icon bare and decorative when no help action is present. Plan setup remains a hidden non-tab flow, then hands off to the real Courses, Nutrition, plan creation, and editor screens. RaceBook uses the real Courses catalog and published RaceBook screen. In the guided RaceBook mode, the catalog immediately lists events with an ordinarily accessible published RaceBook and also lets the runner narrow that list by searching. It exposes only the RaceBook action so selecting a course cannot divert into plan creation. Those real screens keep normal tab navigation and add a non-blocking guide card. `user_profiles.plan_onboarding_status` and `racebook_onboarding_status` distinguish pending, in-progress, skipped, and completed states; local AsyncStorage retains the current stage/race for cold-start resumption.
The shared onboarding shell is full page and insets itself with `react-native-safe-area-context` (react-native's `SafeAreaView` insets on iOS only, which left its « Pace Yourself » header under the Android status bar): steps sit directly on the sand screen background, with no floating card and no pastel brand-surface glow at the top. The shared onboarding shell, initial tour chooser, overview, workflow explanation, and completion summary are presentational components in `apps/mobile/components/onboarding/OnboardingIntroSteps.tsx`. Personal details, performance inputs, and nutrition targets live in `OnboardingProfileSteps.tsx`. Course search, event-format selection, and its format sheet live in `OnboardingRaceSelectionStep.tsx`; searchable brand/product selection lives in `OnboardingNutritionProductsStep.tsx`, with each product row delegated to `OnboardingProductChoice.tsx`. The route remains responsible for state, validation, loading, persistence, authentication callbacks, analytics, and navigation; extracted onboarding components must stay free of session and Supabase side effects.
Profile Settings exposes the three tours (Livret coureur, Livret supporter, Plan de course) with their statuses. Its tab icon shows a notification dot until the tour of one Livret (coureur or supporter) is completed; skipped tours intentionally keep the dot visible, while the optional plan tour and the other audience's tour never light it. So the dot always leads somewhere, the Réglages sub-tab carries the same dot (once real statuses have loaded, never from the pending defaults) and each unfinished tour row in « Parcours guidés » shows one next to its title; unread messages keep their dot on the Notifications sub-tab. The app icon badge (`lib/appIconBadge.ts`, called from `useUnreadNotificationCount`) mirrors only the unread inbox count, never pending tours: it follows real count updates (successful read, mark read, sign-out reset) and skips the cached value replayed on subscribe, so an offline start keeps the last badge. Inbox pushes sent from admin carry the same count as the iOS `badge`. Replaying a completed tour does not downgrade its durable status.
On cold start and after authentication, sessions that do not require onboarding open on the `catalog` Courses tab by default. The tab shell in `apps/mobile/app/(app)/_layout.tsx` also registers hidden detail routes such as `race/[id]/racebook` explicitly so Expo Router does not surface them as bottom-tab destinations while keeping normal pushed navigation behavior. The tabs use history-based back behavior for ordinary hidden detail routes. RaceBook is the deliberate exception: its hero return action and Android hardware back replace the active route with `catalog`, or `plans` for the explicit plan-workspace origin, so opening several formats can never reveal a previously viewed RaceBook.
The visible bottom tab bar orders its primary destinations as Courses, Ma saison/My season, Ma nutrition/My nutrition, then Profile. The fourth « Nutrition » tab of the plan workspace bar is a shortcut to the same route that saves the draft first and hides the global bar. The Mes courses tab and its root header consume the same localized `plans.title` value. It derives its bottom padding and total height from `react-native-safe-area-context`, keeping all four actions above Android's three-button navigation area while preserving the existing minimum spacing on gesture-navigation devices and iOS. While a loaded RaceBook is focused, this global bar is replaced by an inset-aware contextual bar for its five sections without a duplicated exit; leaving the route restores the global navigation. The contextual bar deliberately mirrors the global bar's sand background, 60-point content height, filled Ionicons and Pace Yourself forest selected state; its selected icon additionally sits on the 10-point data surface and its label is underlined by the tri-color `BlazeLine`, so selection is not color-only. Organizer branding never recolors this native navigation surface.
The login route follows the signup scroll/keyboard-avoidance pattern so its password, account-creation, and platform sign-in actions remain reachable on compact iPhones and at enlarged text sizes. Profile keeps its runner onboarding shortcuts in Settings rather than inside personal identity fields, and its save action is enabled only while persisted profile fields have changed. Modal sheets isolate VoiceOver focus with `accessibilityViewIsModal`, identify their titles as headers, and give icon-only dismiss actions an explicit label and at least a 44-point touch target or equivalent hit slop.
Numeric, decimal, and pace inputs attach to the shared iOS `NumericKeyboardAccessory`, which exposes a visible `Terminé` action because those native keyboards do not provide a return key. The accessory is mounted once by the authenticated app shell and is inert on Android.
The four visible tab actions expose stable `nav-tab-*` test ids for cross-locale Maestro navigation. These ids are test hooks only and do not alter labels, routing, or accessibility state. Each root tab renders the shared `RootCollapsibleHeader`: expanded and compact states use one row with the 44-point help target at the 16-point screen gutter (a quiet translucent round since 2026-11-30, drawn by `RootScreenActionMenu` in the same 48-point slot), the title at the same horizontal position, and an optional trailing action at the matching gutter. Courses, Nutrition and every other search share `components/themed/SearchField.tsx`. The title is a single text that changes size without sliding (switching the Nutrition view returns its list to the top and shows the expanded header), both states retain the same bottom shape, and an oversized single-line title shrinks before it can wrap. The body contracts from 76 to 60 points. Courses and Nutrition add a quick return (`hooks/useQuickReturnHeader.ts`, decision logic in `lib/quickReturnHeader.ts`): past the 76-point collapse range, 24 points of downward scroll slide the compact bar off screen (Courses also slides its sticky search and filter card with it) while a brand strip keeps the status bar covered, and 6 points of upward scroll bring both back. Guided onboarding, an open keyboard, reduce motion and an active screen reader keep the header shown. The Livret coureur and the Livret supporter use the same hook on `RacebookCollapsibleHero` (and on the attached `RaceWorkspaceSwitch` in the Livret coureur): past the measured expanded hero height the compact hero and the switch leave together, a strip in the organizer primary covers the status bar, and a tab or section change brings them back and treats the restored scroll offset as a new baseline. The guided Livret tours keep the hero pinned because their spotlight measures the compact header. The plan editor keeps its pinned switch. Courses, Plans and Profile keep secondary actions in content or the help menu; Nutrition alone uses the optional trailing product-create action. Guided catalog routes may omit contextual help to keep their required selection task focused.

Courses, Plans, Nutrition, and Profile share 16-point horizontal content gutters, the collapsible root header, and the themed loading/error/empty-state primitives. Their list or form content starts below the expanded header and scrolls beneath its compact state without introducing a second native title. The app shell uses light system-status icons while one of these forest-header root tabs is active, then restores dark icons on ordinary light routes. Loaded RaceBook and plan-workspace headers apply their own contrast-safe override only while the solid hero/header is present, so their light loading and error surfaces keep dark system icons. Loading and recoverable-error states retain the same branded header. Courses keeps search, advanced filters, and quick filters as the first scrolling controls below the header while its request action stays reachable above them. Recoverable bootstrap failures expose a localized retry. Courses, Plans, and Nutrition expose pull-to-refresh on their data lists and offset the native progress indicator below the expanded header; Profile deliberately omits gesture refresh because it could replace unsaved form edits. Nutrition disables automatic content-inset adjustment because its safe-area/header inset is explicit, refreshes products and favorites together, and keeps an empty catalog distinct from a failed request. These presentation contracts do not change onboarding guides, catalog visibility, plan access, nutrition calculations, or profile persistence.
Plans use the main card surface to open or edit a plan and expose a dedicated management sheet after a 550 ms long press, including an equivalent screen-reader long-press action and contextual help copy. The sheet contains a focused editable name, a save action, and a delete action; a small red trash action is also visible at the card's top right, and both deletion paths require the same native confirmation. Successful renames update only the plan name and timestamp, invalidate any stale local edit draft, and keep anonymous reminder copy aligned. Each card splits its summary into compact Total time, Ravitos, and Departure countdown cells. Total time is generated by the same canonical section calculation as editor highlights, recap, sharing, and live mode: it includes terrain, fatigue, stored segment adjustments, and aid-station pauses instead of recomputing `distance / speed`. The countdown stays live in `J H Min S` when a dated departure is available. Departure resolution gives priority to the runner's per-plan local override, then a safely normalized single organizer schedule value, then the first configured start wave; ambiguous legacy multi-time strings are not collapsed into one departure. The labelled primary action is `Modifier mon plan` / `Edit my plan` before the local race date, `Démarrer` / `Start` only on that calendar date, and Recap afterward; an already-active live plan remains reachable as `En cours` / `In progress`. Start is never retained as a secondary action outside race day. Active state is a small title badge, section headers expose their expanded state with a chevron, and the training shortcut stays visually secondary. The list-level share action builds the saved recap and invokes the native crew-link share in place, without opening the recap first; if no reliable departure exists, it explicitly sends the runner to the recap to enter one. Deleting a plan removes only the runner's plan row: an active per-course purchase keeps its canonical course/edition key, its nullable plan reference is cleared by the foreign key, and a recreated plan for that same scope reuses the purchase. Nutrition distinguishes taller collapsible brand headers from indented product cards, uses a larger official product image as the brand thumbnail when available, and keeps a brand initial as fallback while grouping unrecognized product names under the localized fallback. Product cards use the same heart vocabulary as Courses and keep carbs, sodium, and calories on one compact line.

Opening a saved plan enters one contextual workspace whose explicit dynamic route options and focus lifecycle replace the global tabs. Its collapsible header presents the live exact-duration estimate, average pace, distance, D+ and the linked race's official D− when available; legacy/unlinked rows fall back to profile-derived descent, and a missing fallback renders as `—`. This display lookup does not add D− to planner JSON or change timing calculations. The expanded and compact states use the shared race-workspace header layout described for the Livret coureur hero: a 56-point toolbar row (`RaceWorkspaceTopRow`) holds the quiet back (chevron + course name for a linked plan, chevron alone otherwise, `backToPlans` as accessibility label), then the save status and the quiet help round on the right; below 400 text-scaled points with a course name the save status keeps only its icon (its text stays the accessibility label). The full-width common block shows the format title (with the unlock wristband at the right end of the title row, wrapping under the title when there is no room), date · location, departure · maximum time and the five metrics Distance, D+, D−, Temps prévu and Allure with the same labels and `m` units as the RaceBook. The expanded height is measured from content and drives the workspace switch, revision banner and content offsets; the 60-point compact state shows title plus course · departure. The inset-aware bottom bar switches only between Mon plan, Récap and Paramètres; header back and native system back provide the single exit path and return to the known origin. It renders through the same contextual bar primitives as the Livret coureur while retaining app-owned navigation colors. Mon plan has one vertical scroll only: Ravitos, Chronologie and Allures render one active view without horizontal paging or nested list scrolling. The redundant Ravitaillements heading is omitted so those controls begin the plan content directly. Once pinned below the compact header, their shared controls use one inset rounded floating surface: the three view tabs keep their labels while auto-fill and add become accessible icon actions on the same row. Switching those views keeps the focused ravito aligned below that pinned surface. Récap reuses the rounded floating surface for its hourly targets and Share action, while Paramètres renders its course, pace/fatigue and nutrition cards permanently expanded. Its hydration-capacity control keeps the common preset buttons and also accepts a non-negative custom decimal value in liters; both paths update the same saved `waterBagLiters` field. Focusing that custom input adjusts keyboard insets and asks the single parent scroll to keep the field visible above the keyboard. The legacy summary route redirects into the Récap tab, and contextual help remains available without the feedback/bug action.
Organizer update pushes deep-link into the catalog with `eventId`, `updateId`, and an optional `raceId`. The catalog reopens the event sheet, loads an older targeted message when it is outside the preview, places that message first, and highlights the concerned format.
French inactivity and unfinished-plan notifications come from `apps/mobile/locales/fr.ts`; their titles use typographic apostrophes and must stay aligned with the server-side reminder copy.
Shared hidden-screen headers use `apps/mobile/components/navigation/AppHeaderTitle.tsx` with explicit title-container insets from `apps/mobile/app/(app)/_layout.tsx`. When a screen adds extra header actions, keep enough right inset for those icons so long French titles truncate cleanly instead of overlapping the header buttons on narrow iPhones.
Race detail stacks use minimal iOS back indicators so dynamic route segments such as `[id]/racebook` are never exposed as user-facing copy. Every RaceBook exit replaces the active route with the Courses catalog instead of following arbitrary navigation history, including after a direct opening.

### Startup update screen (2026-12-28)

Before this change `AppLaunchScreen` received a title and a subtitle for each step but only gave them to screen readers: the runner saw an animated logo, whatever the duration, and could think the app had crashed. The update check also had no time limit. The steps are now written under the logo:

| Step | Text shown | Wait |
| --- | --- | --- |
| Check | « Recherche des mises à jour » | 2.5 s at most (`STARTUP_UPDATE_CHECK_BUDGET_MS`) |
| Update found | « Nouvelle mise à jour disponible », then the percentage when the server gives the size | the whole download; « Ouvrir l'appli sans attendre » after 5 s (`STARTUP_UPDATE_SKIP_DELAY_MS`) |
| Installation | « Installation de la mise à jour », « L'appli redémarre, c'est normal. » | 0.9 s, then the restart |
| Opening | « Ouverture de l'application » | session and first route |

- `resolveStartupUpdate` (`lib/startupUpdate.ts`, pure, tested) drives the check, the download and the skip.
- Without an answer in time, or when the runner skips, the installed version opens. The work goes on in the background and applies at the next cold start. A late answer never reloads the app nor changes the screen; a late failure is only logged.
- A rollback directive found in time applies as before; a late one is downloaded so the next cold start honours it.
- No foreground check starts while background work runs (`foregroundUpdateCheckInFlightRef`).
- The development app skips update checks, so these steps can only be seen in a production build.
- `app session started` measures the effect (`startup_ms`, `update_outcome`), see [analytics](../05-integrations/analytics.md).

## Mobile visual consistency contract

First-level cards, selectors, section titles and root actions use the shared 16-point screen gutter. Filter chips, segmented selectors, input shells, modal close controls and primary/secondary button radii derive their geometry from `packages/design-system/src/tokens/mobile-components.ts`; route-local code supplies colors and content, not competing dimensions. `DataText` is reserved for comparable numeric values such as time, pace, distance and nutrition metrics. Text-bearing states such as “Departure passed”, “in 11 days” or “1 product” use the normal sans text component.

The mobile identity follows the Pace Yourself trail signature (see
`docs/07-design-system/components.md`). Ordinary controls use a symmetric
12-point radius, compact numeric blocks 10 points, cards 18 points, and only
status/selection pills use full rounding; the former shortened lower-right
corner was removed everywhere. The recurring motifs are terrain objects: the
two-band `TrailBlaze` waymark, map-style `Cote` measurements, the ridge line
(`RidgeDivider`, `RidgeLoader`, `CourseRidge`), the dotted `TrailRail`, and
contour lines that can be derived from a course's own profile. Bricolage
Grotesque carries interface copy in sentence case, while JetBrains Mono is
reserved for race measurements. Forest remains the primary interaction color,
alpine blue marks information or hydration, and terracotta is an
attention/danger accent.

The app is deliberately never quite identical twice: a seed drawn once per
cold launch (`TrailSeedProvider`) drives the decorative lean, offset and
texture choice of trail objects through `useTrailRandom(key)`. Values are
stable for the whole session and bounded by `mobileComponents.trailVariation`;
colors, sizes, text, spacing, touch targets and disabled or destructive states
never vary. Since 2026-11-30 (« calmer chrome ») functional controls — signs,
tab planks, tickets, wristbands — stand straight (their lean and offset ranges
are 0); only hand-placed objects (bibs, checklist stamps) still lean. Set
`EXPO_PUBLIC_TRAIL_SEED` to freeze the seed for screenshots.

Controls and cards are trail objects (details in
`docs/07-design-system/components.md`): signs to go elsewhere, one enamel
plate per screen for the main local action, aid-station tickets, ground
arrows, the closed-trail tape for disabled actions, GPS-watch icon buttons,
kilometre-milestone filters (catalog quick filters behind a compass button,
Favoris first), control wristbands for every status, road-notebook fields,
the bib Livret / plan switch (56 points high via
`RACE_WORKSPACE_SWITCH_HEIGHT`; screens offset by that constant, never a
hard-coded value) and clean « fiche topo » cards for `TopoCard` (edge blaze, faint contour corner — omitted on the RaceBook Course map and profile cards — or course-ridge watermark; cards do not vary).
The RaceBook screen renders its last-minute update through
`components/racebook/TapeAlertBanner` and passes the resolved start time to
`RacebookPlanInviteCard`; Mes courses plan cards lead with the « Livret coureur » sign followed by the plan action as a quiet `outline` button (a single full-width sign when the plan has no Livret) and show a mini profile
and a « Brouillon » / « À compléter » / « Prêt » wristband (rule in
`docs/03-business-rules/plan-storage.md`, `lib/planReadiness.ts`). Catalog
cards draw no course profile (the catalog no longer fetches format profiles). Forms use road-notebook `Field`s with unit cotes. Brand headers keep navigation quiet (2026-11-30): the RaceBook / Livret supporter hero, the plan workspace header and the root help button use the quiet `IconAction` variants (44-point translucent round in the header's on-primary colour, chevron + event name as back); watch `IconAction`s (`tone="onBrand"`) and sign-blade back buttons remain on the other hidden screens (Nutrition back and create action, plan creation, live training, account screens, onboarding RaceBook intro). The RaceBook
Course tabs span the full width (only the active tab on a painted plank); its map and profile cards open fullscreen through watch `IconAction`s. Profile sections are signature `Card`s with `ActionButton` actions (one primary per tab; upgrade is secondary for guests), language and admin simulation use `TrailTabs`, and NEW / verified / counter / selected badges are `StatusPill` wristbands. The RaceBook weather alert uses `TapeAlertBanner`. Every sheet and modal header is `SheetHeader`, and collapsible groups (Mes courses events — borne only, no trail line, full-width plan cards with a flat « ⋯ » that opens the manage sheet —, Nutrition favourites and brands, plan settings, live settings, RaceBook instructions and transport, onboarding brands) are `AccordionSection`s.

This grammar is app-wide. The legacy shared `Card` renders the signature card
(leading-edge blaze); shared loading states and the launch splash use the ridge
loader, error states a danger blaze and empty states the brand ridge when no icon is supplied. The
active root tab and the active RaceBook/plan contextual tab underline their
label with the tri-color `BlazeLine` (light green, amber, dark green in the
blaze's 2:1:4 proportions). In-page selectors (RaceBook Course sub-tabs,
Profile sub-tabs, the plan Ravitos/Allures/Chronologie view) use `TrailTabs`
(the painted plank marks the active tab, inactive tabs are plain text; no
tri-colour underline; scrollable rows scroll the active tab into view);
the attached Livret/plan switch keeps its pill and underlines the active segment
with the same line. RaceBook map, general-map and transport links and each catalog
format's RaceBook and plan actions use `TrailSignButton`, drawn as a textured,
straight trail direction sign; in-page tabs are centered and paint only the
active label on a small wooden plank; catalog
format distance and D+ read as cotes. The RaceBook elevation profile adds a
decorative iso-line echo, a summit blaze flag with its elevation cote, mono
map-style graduations and cote metric tiles without altering the measured curve. Root headers keep the decorative contour pattern with symmetric
lower corners. Section headings start with a blaze; Plans cards show distance
and D+ as cotes, the course's real skyline (`CourseRidge`) when a stored
`elevation_profile` exists, and the active plan as a warning `StatusPill`. The
plan recap shows its carbohydrate and sodium totals as `MetricTile`s. Profile
performance groups and the RaceBook course essentials are separated by a
`RidgeDivider`. RaceBook ravito and supporter timelines and the onboarding steps
use the dotted `TrailRail`. The shared race header metrics typeset their unit as
a cote. The RaceBook hero no longer draws course contour lines behind its
identity and metrics (removed on 2026-11-11 to keep the header calm).
Trail-voice microcopy covers plan loading phases, the generic error title
(`Hors piste : …`) and the empty followed-races title. `Screen` and the shared
root compositions use the 16-point gutter. These presentation changes do not
alter navigation, fetching, form persistence, accessibility roles or
plan/RaceBook state machines.

Plans align section headers and cards on that gutter and expose one labelled primary card action: Edit before race day, Start on race day, and Recap after it. Remaining Edit/Recap and Share actions are secondary icons with the existing accessibility labels and handlers; the separate top-right destructive action is the only red card control. Nutrition uses a brand initial when a group has no image and vertically centers the name/badge block. Courses uses a secondary transparent 44-point heart; its sticky search surface is opaque, and the event location truncates before the non-breaking localized date.

The plan detail header is intentionally centered while root-tab titles are left-aligned. Its 184-point expanded body keeps time, pace and distance on the primary metric row and D+/D− on a quieter secondary row; its 76-point compact state retains the plan name with time and pace. Back and help use matching 44-point framed actions at the 16-point gutters. These presentation rules do not alter plan calculations, access checks, navigation analytics or persistence.

## Catalog and Event Sheets

`apps/mobile/app/(app)/catalog.tsx` is now the runner surface for event favorites and organizer announcements:

Its reusable loading card, race row, and filter modal live in `apps/mobile/components/catalog/CatalogPresentation.tsx`; each format's RaceBook and plan signs sit side by side at their natural width with full labels (wrapping only when a phone is too narrow); they consume the shared Topo card, action, field, section-heading and icon-action primitives. The route retains catalog queries, filtering state, favorites, analytics, and navigation. Runner-owned personal races are no longer queried or displayed.

The four root tabs expose the same 44-point `?` header action (Nutrition opened from a plan shows a back action instead) in expanded and compact modes. It opens contextual help, feedback, and race request actions and consumes Android back while open; guided Courses onboarding intentionally omits it. Courses keeps search and quick filters pinned below the compact header. Native date fields preserve ISO values while rendering locale dates and are loaded lazily so an OTA reaching an older binary reports that a new build is required instead of crashing. Profile uses one dirty-only bottom save dock, while Nutrition keeps brand accordions only for the unfiltered catalog and switches to flat product rows for search/type results.

Profile contains a fourth, horizontally scrollable Notifications sub-tab. It reads only the authenticated owner's safe `user_notifications` projection (`id,user_id,race_request_id,kind,title,body,read_at,created_at`), orders newest first, paginates by 20 rows, and distinguishes loading, failure, empty, and populated states. Opening a card marks only that row read; the explicit bulk action updates only `read_at`. The shared unread-count hook refreshes on auth changes, app foregrounding, Profile focus, foreground push receipt, and local read mutations. One red Profile badge represents the logical union of unread notifications and pending onboarding, with an accessibility label that names both conditions when both apply; for a guest (anonymous or not yet resolved session) the onboarding condition is ignored (`shouldShowProfileOnboardingDot`), so the badge only flags unread messages. Push hrefs may target `/(app)/profile?tab=notifications&notificationId=<uuid>`; Profile opens the sub-tab, fetches the owner-scoped target when it is outside the first page, expands it, and marks it read.

- its public event relation uses an inner join filtered to `races.racebook_preview_is_visible = true`, so an event remains discoverable with private formats but no public RaceBook; the presentation filter removes every format whose preview flag is false;
- when several visible editions of the same event are already online, it groups formats by stable `edition_id`; an older edition stays alongside the newest through the fourteenth local calendar day after its latest visible format date, then only the newest dated edition remains. Legacy rows without an edition or a usable date stay visible rather than being discarded speculatively;
- masked formats are absent from the mobile catalog for runners and organizers; private formats remain listed for every runner and support plan creation, but only active event organizers receive the lightly dimmed RaceBook preview action; public formats use the normal runner presentation;
- it loads favorited `race_events` for identified, non-anonymous users through the web API bridge;
- it normally keeps only current, future, or undated events, but retains a favorited event through the fourteenth calendar day after its event date; on the fifteenth day it leaves the catalog again;
- it sorts upcoming events before past ones (`sortCatalogEvents`); an event is past only after its last format day (`getCatalogEventEndDate`: latest of the event date and its formats' `race_date`), so a multi-day event stays visible and ongoing events stay on top until its final format ends; inside each group events are ordered by their first displayed format date (falling back to the event date), so a stale event date left by a finished edition cannot pull an event with next-year formats to the top; pins favorites first only inside each group so a finished favorite never sits above an upcoming race, and marks events with at least one published RaceBook with a `Livret disponible` badge; for identified runners, the card-local heart state flips in the same interaction frame with a reduced-motion-aware pulse, then resynchronizes with the parent/server state while preserving the current list order and viewport; the next refresh applies the new pinned order;
- it reuses `RaceEventSummaryCard.tsx` for the event row and exposes the same favorite toggle inside the event sheet;
- catalog formats accept a nullable published D+: cards and sheets render `D+ inconnu`/`D+ unknown` instead of coercing the absence to zero; distances use the locale decimal separator; the event sheet shows the RaceBook as the filled primary action and the plan as an outlined secondary one, hides `Bientôt disponible` for past formats, and renders small organizer logos whole over a blurred fill, and plan creation stays disabled until a real D+ is supplied;
- when no upcoming format of an event has a published RaceBook, the event sheet replaces the « Choisis ta distance » hint and the per-format `Bientôt disponible` signs with one `RacebookRequestCard`: « Demander le Livret coureur » opens a prefilled mail in the runner's own mail app (`apps/mobile/lib/racebookRequest.ts`). The mail carries one short link, `https://pace-yourself.com/livret/<event slug>`, alone on its line because a `mailto:` body is plain text; the site redirects it to `/organisateurs` with the `demande-livret` campaign tags. Nothing is sent by Pace Yourself. The recipient is `organizer_details.contactEmail`, else `organizerContact.email`; `registrationEmail` is never used because it often belongs to a ticketing service. Without an address the runner can open the contact page or `website_url`, and the mail opens with an empty recipient. Without a mail app the same text goes to the share sheet. The card is hidden in guided onboarding, for the Trail TST demo, for orphan formats and for active organizers of the event. Every address stored in those two fields is therefore shown to runners;
- event cards without a usable image keep the same left rail with a brand-surface placeholder and the Courses tab icon;
- its multi-format event cards omit the repeated “choose a format” helper sentence because the format-count pill and compact action already communicate the next step; the action shares the same row as the count and distance pills, the complete card opens format selection, the race image fills the left rail, and the independent animated heart occupies the compact trailing header position; onboarding may keep the guidance in the same shared component and the former decorative flag stays omitted;
- beside the advanced filter action, horizontal quick filters expose favorites and the `< 30 km`, `30–60 km`, and `60+ km` distance bands without changing the loaded catalog or its database query;
- its guided RaceBook mode immediately lists only events containing an ordinarily accessible published RaceBook, lets the runner browse or search that list, and removes the competing plan action from the format sheet;
- it preloads up to three recent manual organizer updates per live event, renders only the newest (or deep-link-targeted) announcement after every format row inside one light-green panel, and reveals the other messages plus fuller history only when the runner taps `View more`;
- it reads `eventId`, `updateId`, and optional `raceId` route params so a push opens the matching event, message, and format context directly;
- it loads the identified runner's `race_event_update_reads` plus lightweight update id/event references, displays `NEW` on event cards even when the unread item is older than the three-message preview, and persists receipts after messages are displayed.

The Livret coureur resolves an existing plan by current user and exact format on focus and again before navigation. Its visible action is `Affiner mon plan` when that plan exists and opens the workspace without a purchase gate; RaceBook no longer shows a competing large create action in that case. `RaceWorkspaceSwitch` sits below the collapsing hero for both Mon plan and Livret coureur and retains the correct safe-area/header inset as the hero contracts.

For a locked free plan, the workspace begins directly with the real departure station and the first departure-to-next-station section (and, since 2026-12-31, the first aid station once favorites are spread; see [« À emporter »](#à-emporter-2026-12-31)). The remainder of the real course stays visible but is non-interactive and hidden from accessibility, using a native Android blur filter at radius 1.5 and a light veil/opacity fallback on iOS; no new native dependency is added. It remains scrollable: there is no third-ravito cutoff or automatic popup. One inline central unlock CTA, exported from `AidStationsSectionV3`, leads to the same paywall as every first-sample edit/add/split action; after it scrolls past the toolbar, the same full title, description and button card stays vertically centered. The inline slot remains in layout but becomes transparent, non-interactive and accessibility-hidden, so exactly one CTA is visible/interactive and the scroll position does not jump. The preview cannot mutate supplies or plan state. The workspace switch says `Créer mon plan` when absent and `Affiner mon plan` when owned; RaceBook removes a redundant owned-plan CTA. The RaceBook hero and plan header show normalized organizer start time, falling back to the first ordered start wave, not a manually chosen recap departure. No device validation is claimed.

The free locked Recap deliberately exposes only total estimated time and average pace, with a CTA to see the remaining statistics. Its lower passage preview keeps the real departure plus following public point names/distances, but locks every paid time; its CTA opens the same paywall. Neither CTA writes, creates a public share link, nor activates paid access. Historical detailed recap remains separately authorized.

The preview CTA transition uses measured viewport, preview section and inline position plus fixed-tab height—not a guessed scroll offset. On short courses, preview-only minimum height is `boundaryContentTop + viewportHeight - pinnedTabsBottom + 1`; any extra space is appended after ghost cards, so the full centered CTA card still has a reachable threshold without changing paid-plan layout. Measurements are keyed by `planId` to survive mounting effects without leaking a previous plan's geometry.

## Premium and Purchases

`apps/mobile/hooks/usePremium.ts` combines several signals:

- profile trial fields from `user_profiles`;
- web/API entitlements from `/api/entitlements`;
- `subscriptions` rows;
- active `premium_grants`;
- RevenueCat customer info.

All `usePremium()` consumers subscribe to one module-level monitor. Auth, foreground, purchase, and RevenueCat signals are coalesced into a single refresh queue, so mounting several screens does not duplicate the Supabase/API reads or native listeners. App foregrounding and `TOKEN_REFRESHED` auth events reuse a completed check younger than five minutes for the same user (each check calls the billed `/api/trial/status` and `/api/entitlements` web routes); sign-in/out, user changes, purchases, and RevenueCat customer-info events always re-check immediately. State snapshots are emitted only when an entitlement field changes.

When RevenueCat has an active entitlement and the server is not synced, mobile calls the web sync endpoint to persist the purchase into `subscriptions`.

Mobile purchase analytics expose the full funnel without using PostHog as billing truth. The Profile offer and feature-gate modal emit `premium paywall viewed`; pressing an upgrade CTA emits `premium checkout started`; and only an active Premium entitlement in RevenueCat's returned `CustomerInfo` emits `premium purchase verified`. Verified events carry a sandbox/production environment marker. Missing entitlements, cancellations, unavailable checkouts, and failures remain separate outcomes, and the legacy ambiguous `premium purchased` event is no longer emitted.

The runner-facing subscription surfaces now keep App Store review compliance details close to the upgrade CTA:

- `ProfilePremiumSection.tsx` shows the subscription title, annual duration, current price string, and direct buttons for the privacy policy plus Apple standard Terms of Use (the « (EULA) » mention is shown on iOS only, `resolveTermsOfUseLabel`, as the link opens the site terms elsewhere);
- `PremiumUpsellModal.tsx` mirrors those same legal links and summary details for feature-gated upgrade prompts reached from plans, nutrition, and onboarding-adjacent flows;
- `useProfileScreen.ts` opens privacy on the web legal route and opens Apple’s standard EULA directly so iPhone and iPad review paths expose both required links without relying on App Store Connect metadata alone.

Feature-gated paywalls receive a bounded placement (`pace`, `nutrition`, `auto_fill`, `recap`, `settings`, plan/favorite limit) so the explanation and first benefit match the action that opened them. A plan-specific paywall does not fabricate a course price: it shows loading, provider price, or an explicit unavailable state with Retry. Annual subscription surfaces show the localized provider total, one-year duration, auto-renewal/cancellation disclosure, restore action, privacy link and platform Terms/EULA.

## Runner race sources

Runner plan creation uses catalog formats only. Courses, onboarding, and plan selectors no longer query, display, create, or edit standalone user-owned races. The plan race selector uses the shared light token palette, keeps formats without a verified D+ visibly disabled, and distinguishes a genuinely empty catalog from a failed fetch with an explicit localized retry. The legacy mobile new/edit routes redirect to Courses. Organizer GPX management and RaceBook route/profile rendering remain unchanged.

## RaceBook Sponsors

When a runner presses the RaceBook action in the Courses sheet, mobile may prewarm the current lightweight `/api/racebook-sponsors` response and its logos. On the destination, the authoritative content request resolves the publication id and the sponsor request is keyed to that exact id, preventing a concurrent publication from mixing branding or sponsors with another content version. Published requests are anonymous-first to reuse the Vercel CDN; the session token is sent only on the private-publication retry. Server-mediated mobile fetches use the shared abortable timeout helper so a stalled public attempt cannot hold the loading flow indefinitely. A first cold opening uses an indeterminate preparation indicator rather than inventing a completion percentage. After a successful render, a bounded eight-race in-memory snapshot makes immediate Livret/plan returns synchronous; the route silently revalidates the public data and sponsor presentation in the background and never replays the sponsor minimum delay for that warm return. Scroll offsets are remembered per race, primary tab and Course sub-tab. Pull-to-refresh clears the short published-profile request cache and reloads one publication, but does not replay the sponsor interstitial; while offline it keeps the content on screen. Besides that in-memory snapshot, the same screen snapshot is written to the device after a network load so it survives an app restart without network.

Active banner sponsors render in a stable `Partenaires officiels` surface directly below the identity hero. The presentation respects principal, official, and service tiers, exposes a visible localized discovery action for linked sponsors, and reuses the same component for matching ravito, equipment, access, and services contexts. Loading, hero, and contextual impressions are emitted only after the logo loads and the surface becomes materially visible; they use a random per-view identifier through the aggregate endpoint and never join the runner analytics identity.

## RaceBook Edition Branding

The destination now waits for the real lightweight edition response before revealing RaceBook content. A slow response therefore cannot permanently leave one format on the default module map or colors while sibling formats use the published edition identity.

The same lightweight request carries the edition's published identity. Mobile normalizes that additive object through the shared design-system resolver. A valid published HTTPS logo is prefetched and rendered in the loading composition and identity hero while the shared release flag is enabled.

Primary colors style the image-backed identity hero, the softly tinted RaceBook background, active tabs, buttons, links, icons, badges, and structured relay/SAS/podium cards. Accent colors style progress, route, elevation profile, their lightly tinted cards, positive information rows, and decorative schedule highlights. Raw brand colors are preserved for solid identity surfaces, while derived text and graphic variants meet 4.5:1 and 3:1 contrast targets on white. The native header, bottom navigation, typography, runner illustration, and semantic red/orange/blue states remain Pace Yourself-owned. Missing, unpublished, or invalid values resolve to forest green `#2D5016` and alpine blue `#3F6F8F`.

## RaceBook Module Visibility

The same lightweight server bootstrap returns an effective boolean map for edition and format modules. Mobile entirely removes inactive or locked Matériel, Dossard and Accès tabs. Course and the global Services shell remain permanent; an inactive Services module removes organizer-authored service rows and its contextual sponsor surface but not the Booking action. Ravitos, SAS, Relais and Podiums sub-tabs follow their format settings; official products are removed from ravito cards independently. Sponsors and branding are returned only when effective. When an older server response omits the map during rolling deployment, normalization defaults every module to the historical visible behavior.



## Plan Share Links

`apps/mobile/lib/planShareLinks.ts` calls `/api/plan-shares` through `WEB_API_BASE_URL`. The helper sends the current Supabase bearer token, the generated plan recap snapshot, locale, and departure time. Its screen-scoped synchronizer deduplicates identical background/share requests, refreshes the stable public snapshot when the recap opens or changes, and lets the explicit native-share action reuse the returned URL. The mobile app never generates database rows directly for public links and never handles service-role keys.

## Analytics

`apps/mobile/lib/posthog.ts` enables PostHog only when `EXPO_PUBLIC_POSTHOG_KEY` or `EXPO_PUBLIC_POSTHOG_TOKEN` is present. The host defaults to `https://us.i.posthog.com` unless `EXPO_PUBLIC_POSTHOG_HOST` is configured.

The analytics wrapper attaches `surface: app`, derives stable screen groups, and extracts only allowlisted UTM values plus scheme/host from deep links. The root layout records screen views, one app-session landing event, and initial or foreground deep-link openings with auth/Premium context; it never sends deep-link paths or arbitrary query values.

When an identified session belongs to `faustinbertrand1990@gmail.com` or has `admin` in trusted Supabase `app_metadata.role` / `app_metadata.roles`, the layout marks that PostHog person with `$internal_or_test_user`. Product dashboards can therefore exclude owner and admin activity with PostHog's internal/test-user filter.

After an accessible RaceBook finishes loading, the screen records its stable race/event identity, public names, race date, days-before-race window, tabs, ravito/access expansions, external actions, refreshes, and foreground-only active duration. This instrumentation is product analytics only: sponsor display and redirect counting remain outside person-level RaceBook events.

The guided catalog records `racebook onboarding search performed`, `racebook onboarding race selected`, and `racebook onboarding racebook selected`. Search events retain only query length and result counts, never the entered text. These explicit interactions replace a plain Catalog screen view as the meaningful pre-open funnel steps.

Confirmed favorite mutations emit `race favorite updated` with the public event id and name, bounded add/remove action, and resulting favorite count. Notification responses emit `push notification opened` with only bounded properties (kind, action, reminder kind, whether the tap started the app) and an optional snooze duration; notification hrefs and message content are never analytics properties. Only real event uuids are favoritable (the « Autres courses » group `__orphans__` shows no heart and non-uuid ids are dropped from the device list). Guest hearts are stored on the device (`pace.guestFavorites.v1`, `storage: local`) and synced to the account at the next catalog or "Mes courses" focus once the session is not anonymous (`guest favorites synced`). The catalog list is chronological with month headers (favorites are no longer pinned), drops events whose formats are all past (D10, reachable from "Mes courses"), shows an upcoming-race banner (favorite or recent race within 7 days), the `catalog` card variant (seeded contour thumbnail, compact mono distances line) and a demo badge for Trail TST; "Mes courses" lists recently viewed races (`lib/recentRaces.ts`).

Do not copy actual keys into docs. Use environment variable names only.

## Course weather (lot 1)

<!-- NEEDS REVIEW: 2026-11-30 — Livret coureur Ravitos conditions cards: only this section and « Course terrain (lot 2) » were rewritten and re-checked; the rest of this doc was not re-read. -->

Display-only MET Norway forecast along the course (source and thresholds: the shared contract in `packages/shared/src/course-weather/`, re-exported to mobile by `apps/mobile/lib/courseWeatherShared.ts` because the pre-check forbids importing `@trailplanner/shared` by name). `apps/mobile/lib/courseWeather.ts` fetches `GET /api/race-weather?raceId=` on the web API (`WEB_API_BASE_URL`), classifies the answer (`ok` / authoritative 4xx `gone` / `unreachable`), decides freshness and builds the rows; `components/course-weather/useCourseWeather.ts` serves memory → device copy (`course-weather` kind) → network and never requests again before the forecast `expiresAt` (15 min floor; a `too_early` answer is re-asked after 6 h or when its availability day starts, an `unavailable` one after 1 h).

Weather is shown **inside the existing passage cards**, never as a separate card (owner request 2026-11-25: weather goes with the runners' passage times). The content is the same everywhere: MET symbol mapped to an existing Ionicons glyph (the `_day` / `_night` suffix of the hour used, so the night glyph follows the passage hour), temperature, feels-like when it differs, sustained wind plus gusts when the source has gusts (MET Norway often has none, e.g. in France), precipitation (probability hidden when missing), alert wristbands (`StatusPill`). Two presentations share those parts (`CourseWeatherParts.tsx`):

- **Sky band** (`components/course-weather/CourseWeatherSky.tsx`, Livret coureur, plan Ravitos cards and plan recap since 2026-11-30, owner request: the line at the bottom of the ravito cards was easy to miss and sometimes absent without a word): a full-width tinted band at the top of the card. The tint follows the mood of the line (`courseWeatherAmbience` in `lib/courseWeather.ts`: storm, snow, rain, then the heat alert, then the day / night / cloudy sky, from the glyph and alerts already shown, no new threshold; palettes `COURSE_WEATHER_SKY_PALETTES`, always light tints so the text tokens keep their contrast). It shows the glyph in the mood ink, the temperature, the field window « passages 09:10–11:40 » when there is no runner plan (with a plan the band carries no clock: it is the weather at the « Passage prévu » time of the row just under it, the single source for that time), the details and the alert wristbands; the headline wraps on narrow phones. A card with no matched forecast point or no forecast hour keeps the slot with a quiet « Météo · Hors prévision » band (`t.courseWeather.outOfForecast`), so a missing forecast is never silent. Behind the text, `CourseWeatherAmbienceLayer.tsx` plays a light loop for the mood: rain or snow falling (two stacked particle tiles sliding by one tile, so the loop has no seam), a sun disc with a breathing halo (a second, wider ring under the heat alert), twinkling stars, drifting clouds, a double lightning flash every 4.6 s on a storm, and short wind streaks when the `wind` alert is present (`windy`). Rules of that layer: React Native `Animated` only (no Reanimated: importing it breaks the Metro export, see the tutorial spotlight note above), native-driver transforms and opacity on plain views (never animated SVG props), one loop per band (two for a storm or strong wind), stopped on unmount, hidden from touch and accessibility, and still (first frame) when the OS « reduce motion » setting is on (`useReduceMotion`).
- **Inline row** (`CourseWeatherInlineRow` / `CourseWeatherPassageRow`, `components/course-weather/CourseWeatherPassage.tsx`, Livret supporter): one compact row inside the card; a row with no matched forecast point or no forecast hour shows nothing.

- **Livret coureur** (`racebook.tsx`, Course › Ravitos list, `RacebookAidStationsSection` `weather` prop): one sky band at the top of the start card, each aid-station card and the finish card. `showBands` is true once at least one row has weather; every card then has a band (quiet when its own passage is outside the forecast, e.g. the passages already behind on race day: MET only returns hours from now on).
  - With a linked plan: the forecast hour at the runner's own passage (`buildCourseWeatherRowPassages`). Departure instant = `courseWeatherDepartureAt(forecast, personal clock ?? official clock)`: the API `startAt` (official start, already computed in the race zone) shifted by the personal clock minus the local clock of `startAt` (±12 h rule of `resolveDepartureOffsetMinutes`, like the cutoffs). Passage = departure + the `arrivalMinute` already shown in the card (`personalPlanReflection`), finish = the finish checkpoint.
  - Without a plan: summary over the field's likely passage window of that km (`buildCourseWeatherRowWindows`, `courseWeatherLikelyPassageWindow`), labelled « passages {start}–{end} » in race-local time.
- **Livret supporter** (`supporter-guide/[raceId].tsx`, "Suivre" course line, `RacebookSupporterPointsSection` `weather` prop): one summary row per stop over the window runners pass there — from the first expected arrival (`expectedArrivals.men/women`, finish only today) to the stop cutoff, each converted with `courseWeatherInstantAt` (race-day clock anchored on `startAt` in the race zone); a missing bound falls back to the field's likely passage window, an end before the start is widened to one hour.
- **Point matching** (`matchCourseWeatherPoint`): forecast point ids are `start`, `finish`, `aid-<order_index>`. The row's id wins when its km agrees within `COURSE_WEATHER_POINT_MATCH_TOLERANCE_KM` (2 km); otherwise the nearest point within 2 km (stations dropped by the 15-point thinning or merged into the start/finish within 0.5 km); otherwise no weather for that row. Supporter stops have no point id except the start and finish, so they match by km.
- **Plan recap** (`PlanRecapContent.tsx`, plan linked to a catalog race): weather at each planned passage through `buildCourseWeatherPassageLines` / `courseWeatherAtPassages` (nearest point, no tolerance), from the runner's departure (manual or official start) plus the planned elapsed minutes, drawn since 2026-11-30 as the sky band at the top of each checkpoint card (`courseWeatherPassageSkyLine`; quiet « Hors prévision » band once one passage has weather). The departure comes from `usePlanDeparture` (`components/plan-workspace/usePlanDeparture.ts`: the clock stored on the device for the plan, else the official start, else « now »; `departureKnown` is false for that last fallback). The recap tab is only rendered when the runner may see plan details, so the free/paid preview boundary is unchanged.
- **Plan Ravitos cards** (`plan/[id]/edit.tsx` `passageSummary` = the live workspace summary → `PlanForm` → `usePlanStationPassages` → `AidStationsSectionV3` `passages`, since 2026-11-30, owner request: same passage times and weather as the recap): each station card shows « Passage prévu 08:42 · +2h42 » under its title (the start card « Ton départ 06:00 »), with the recap's own clocks (`buildPlanStationPassageLabels` in `lib/planStationPassages.ts` over `formatCheckpointTime`); without a known departure only the elapsed time is shown, and nothing on the start card. A summary checkpoint whose km no longer matches the station at its index (the summary lags one edit behind the form) is skipped. For a plan linked to a catalog race with a forecast and a known departure, the same sky band tops each card, with the `CourseWeatherPlanNote` once under the list. In preview mode (locked plan) only the clear start card shows the passage time and band; the ghost teaser cards never do, so the free/paid boundary is unchanged. The edge blaze of a prepared card is anchored to the header row, so it stays beside the title under the band. Passage rows and bands load after the first layout (departure, then forecast) and make the cards taller: a station jump (`focusAidStation`, e.g. « open my plan at this ravito » from the Livret) is re-aligned once more while it is less than 6 s old (`FOCUS_JUMP_REALIGN_MS`).
- **One note per list** (`CourseWeatherPlanNote`, under the supporter course line, the recap passages and the plan Ravitos cards; split in the Livret coureur list with its `part` prop: `status` above the cards = the availability date or the out-of-range sentence, shown only when `hasCourseWeatherListStatus`, and `meta` under the cards = the fetch time, notes and attribution): `too_early` shows "Météo · Prévisions disponibles à partir du {date}"; then an out-of-range sentence when no row has weather, the estimated-start note when no departure clock is known and `startTimeIsEstimated`, the stale-copy and device-time notes, and "Prévision du {fetchedAt} · Données météo : MET Norway (CC BY 4.0)" (`source.attribution`, CC BY 4.0 requirement) exactly once. `unavailable` shows nothing at all. Local hours use `response.timeZone`; when Hermes Intl rejects the zone, device time is used for display and instant computation, and a note says so.
- Weather never changes pacing, nutrition or the organizer `weatherPlan` (the existing heat/cold alert banner of the Livret stays as is). No analytics event is emitted for these displays.

## Course terrain (lot 2)

Display-only terrain classes along the course, computed server side from OpenStreetMap (contract and colors: `packages/shared/src/course-terrain/`, re-exported to mobile by `apps/mobile/lib/courseTerrainShared.ts`; rules: [Course terrain](../03-business-rules/course-terrain.md)). Terrain is free and never changes pacing, nutrition or what a locked plan shows.

- **Data** (`apps/mobile/lib/courseTerrain.ts`): `GET /api/race-terrain?raceId=` on `WEB_API_BASE_URL`, classified like the weather (`ok` / authoritative 4xx `gone` / `unreachable`); `components/course-terrain/useCourseTerrain.ts` serves memory → device copy (`course-terrain` kind) → network, one request per race at a time, and returns the display state: `hidden` (no copy, `unavailable`, empty segments), `pending` or `ready`. Refresh and copy rules: [Mobile offline access](../03-business-rules/mobile-offline-access.md) rule 9.
- **Axis**: segments are on the GPX distance (`distanceKm`); `courseTerrainSegmentsOnAxis` stretches them (`scaleCourseTerrainSegments`) to the last point of the profile shown (Livret) or of the plan elevation profile, else the plan distance (plan sections, whose stations use that axis).
- **Band** (`components/course-terrain/CourseTerrainBand.tsx`): one rect per segment in `COURSE_TERRAIN_CLASS_COLORS`, `off_path` hatched (SVG `Pattern`, existing `react-native-svg`). `CourseTerrainBandShapes` draws inside an existing `Svg`; `CourseTerrainBand` is a standalone strip with the chart insets. Geometry: `buildCourseTerrainBandRects` (same km → px mapping as the curve, clipped to the range).
- **Livret coureur** (`racebook.tsx` `CourseProfileCard`, `RacebookElevationProfile` `terrain` prop): 6 px band between the curve baseline and the km graduations, in the card and in the fullscreen profile. Under the card profile, `CourseTerrainSummary`: a swatch per class with « 48 % sentier »-style shares (whole percents, largest first, 0 % dropped), the « Hors chemin : aucun chemin cartographié à cet endroit. » note when `off_path` is present, « Terrain corrigé par l’organisateur. » when `hasOrganizerOverrides`, and « © OpenStreetMap contributors ». Fullscreen shows the attribution under the profile. `pending` shows the discreet « Analyse du terrain en cours » line; `hidden` shows nothing.
- **Livret coureur tronçon cards** (Course › Ravitos list, `RacebookAidStationsSection` `terrain` prop, since 2026-11-30): each `SegmentConnector` (the card between two stations) shows the ground of its own km range under its distance / D+ / D− / planned time: `CourseTerrainSectionSplit` with `legend="swatches"` = a rounded 6 px band, then one swatch per class with its share. Station km are official km while segments are on the GPX km, so `racebook.tsx` stretches them to the official distance (`courseTerrainSegmentsOnAxis(terrain, data.race.distanceKm)`, the km of the finish card). The spoken label of the card adds « Terrain : … » (`t.courseTerrain.sectionLabel`). Like the band of the profile card, it is shown only when the organizer displays the elevation profile (`gpxDisplay.showElevationProfile`). Under the list, once: `CourseTerrainListNote` (the « Hors chemin » explanation when the course has some, « Terrain corrigé par l’organisateur. », « © OpenStreetMap contributors »), or the pending line while the terrain is being computed; `hidden` shows nothing.
- **Plan** (`plan/[id]/edit.tsx` → `PlanForm` `catalogRaceId` → `AidStationsSectionV3` `courseTerrainSegments`, plans linked to a catalog race only): in the Chronologie section cards, `CourseTerrainSectionSplit` under the `ProfileMiniChart` (same km range and `PROFILE_MINI_CHART_INSETS`): a band, then « 60 % sentier · 40 % piste · © OpenStreetMap contributors » (`courseTerrainSectionShares` over `courseTerrainBetween`), plus the « Hors chemin » note when present. Only a `ready` terrain is shown there (no pending line). Since 2026-11-30 the Allures view shows it too: each per-segment card (`AidStationProfileSegmentCard` `courseTerrainSegments`) has the band under its own mini profile (same km range and insets) and one swatch per class with its share (`legend="swatches"`), and the view ends with one `CourseTerrainSegmentsNote` (« Hors chemin » explanation when present, « © OpenStreetMap contributors »). Terrain is free: it is also shown in the locked preview. The plan recap and the Livret supporter show no terrain yet.
- No analytics event is emitted for these displays.

## Offline device copies

The Livret coureur, the Livret supporter, the Mes courses plans list, the plan workspace (plan row, referenced products, official start) and the followed plans keep the last successful network load as a JSON file in the app document directory (`apps/mobile/lib/offlineCache.ts`; pure envelope, network-failure detection and stored-session parsing in `apps/mobile/lib/offlineCacheFormat.ts`; followed plans in `apps/mobile/lib/offlineFollowedPlans.ts`). A screen reads its copy only when the server cannot answer, and shows the save time: `TapeAlertBanner` on the livrets, Mes courses and followed plans, a `BriefToast` on the plan workspace. Account data is keyed by user id and every copy is purged on `SIGNED_OUT`. No new native module is involved (`expo-file-system` is already part of the binary), so the feature ships by OTA. Writes made offline (plan autosave, crew passages) are not queued. Rules and per-kind keys: [Mobile offline access](../03-business-rules/mobile-offline-access.md).

## Gotchas

- Call `reveal()` from `useQuickReturnHeader` before any programmatic scroll restore (Livret tab change, focus). Without it, the jump to a deep restored offset reads as a downward scroll and hides the header right after the tab change.
- A pinned element under a root header (the Mes courses tabs) must follow the header height on scroll (76 → 60 pt) and reach up behind its 22-point lower corners; pinned at the expanded height it leaves a gap through which the list shows while scrolling.
- Quick-return headers clamp the scroll offset to the scrollable range before computing direction; reading raw `contentOffset.y` makes the iOS bounce at the bottom look like an upward scroll and flashes the header back. Its animation uses the JS driver because the header height already follows `scrollY` on the JS side.
- Store-candidate workflows must be dispatched with the exact `main` SHA, not `--ref main`, which EAS can resolve to an older commit. Verify the run's commit before approving its gate. iOS builds also need an App Store provisioning profile that includes Associated Domains (see `infrastructure.md` Gotchas).

- Distinguish "unreachable" from "answered": show a device copy only after a transport failure (PostgREST `status: 0`, fetch rejection, timeout) or 5xx, never after 404/403/410, and delete the copy when the server says the content is unpublished or access ended. Do not write a copy from a copy shown offline, or its save time would lie.

- Do not collapse a plan-selector fetch failure into its empty-catalog state: the runner needs an explicit retry, while a known-null D+ must remain disabled rather than becoming zero.
- The Courses `Créer un plan` action emits `catalog create plan clicked` before routing, with bounded catalog/race context and optional public event context. This click signal does not replace the later `plan created` persistence event.

- Keep the fast Vitest suite Node-only and focused on pure modules. Code that imports Expo or React Native runtime modules belongs behind adapters or in the Maestro/device path; do not make unit tests depend on a native simulator.
- Keep `APP_VARIANT=development` aligned between the EAS development profile and local Expo startup. The Dev binary uses `com.paceyourself.app.dev`, while preview, E2E, and production retain `com.paceyourself.app`. The shared `paceyourself` scheme remains intentional because account-conversion redirects currently reference it explicitly; co-installed builds can therefore compete for deep links even though their application identifiers differ.
- A Firebase/Google services file is application-id-specific. The development variant reads only the dedicated `GOOGLE_SERVICES_JSON_DEV` / `EXPO_ANDROID_GOOGLE_SERVICES_FILE_DEV` and `GOOGLE_SERVICE_INFO_PLIST_DEV` / `EXPO_IOS_GOOGLE_SERVICES_FILE_DEV` variables. Without those optional files, Dev push/Google features remain unavailable; production files are deliberately not reused because they contain the wrong application identifier.
- Do not make optional structured RaceBook modules part of the whole-screen failure boundary. A PostgREST `404` before the corresponding migration/Data API exposure is deployed must degrade SAS, awards or structured services to an empty collection instead of hiding historical organizer content.
- Do not put mobile test credentials in Maestro YAML, screenshots, source files, or Expo public environment variables. Local runs may map the ignored `apps/web/.env.local` login keys into process-only `MAESTRO_*` variables; EAS runs must use secret variables in the `preview` environment.
- A clean Maestro launch exercises the real session bootstrap and can create an anonymous Supabase session before password login. Use a dedicated non-production test account and periodically clean disposable anonymous test users according to the project's normal data-retention process.

- The shared runtime is `1.1.2`. Production iOS and Android build 18 both embed it and are compatible with `1.1.2` production OTAs; older runtime groups remain isolated.
- The production profile's remote `autoIncrement` advances the developer-facing iOS build number, not the App Store marketing version. Increment `version` explicitly before building when App Store Connect has closed the current version train; a rejected IPA keeps its embedded version and must be rebuilt.
- A native-build prompt is only as trustworthy as its OTA release marker. Do not increase `EXPO_PUBLIC_IOS_LATEST_BUILD` or change its installation URL before that exact build is installable for the target audience, and never use the legacy-runtime OTA input for JavaScript that requires a newer native bridge.
- Keep Google font imports weight-specific in the root layout. Replacing them with package-root imports adds unused font assets to every native export. Likewise, import Expo vector-icon families from their direct subpath (for example, `@expo/vector-icons/Ionicons`) instead of the package barrel so Metro does not retain unrelated icon-font families.
- The Google Play production submission profile is intentionally configured with `releaseStatus: completed`, so a successful EAS Submit releases the approved build to the full production track rather than creating a draft or staged rollout.
- Never use the `production` submit profile from an automatic branch trigger. Automation must use `store-candidate`; the production profile is reserved for the separately approved Android dispatch.
- Legacy private races may still exist for other accounts, but current mobile runner flows neither query nor mutate them.
- Mobile catalog and onboarding query `race_events` and `races.has_aid_stations`; visible migrations in this repo do not create all of those fields.
- Keep guided RaceBook filtering presentation-only: the initial list and any search result may contain only formats accepted by `canShowRacebook`; the flow must not invent a publication exception, persist the search text, or change the normal Courses catalog when the onboarding parameter is absent.
- Supabase embedded relations use left-join semantics by default. Keep the explicit `races!inner` plus `races.racebook_preview_is_visible = true` filter on the public catalog read so a visible event may render with private plan-capable formats and no public RaceBook. The organizer companion read remains bounded to ids from active memberships; after merging by stable event/race id, remove `racebook_preview_is_visible = false` formats before computing cards, counts, deep links, or format sheets.
- Keep edition rollover filtering based on stable `edition_id`, never on names. The latest visible race date is the mobile projection's edition-end boundary; preserve undated and legacy formats when that boundary cannot be established, and keep the older edition through day 14 before removing it on day 15.
- Hidden mobile detail headers should prefer one-line truncation over wrapping when the screen also shows custom left/right header actions; otherwise long French titles can overlap icons on compact iPhone widths.
- Keep the tab navigator on history-based back behavior for ordinary hidden detail screens. Switching it back to `initialRoute` changes their back semantics globally; RaceBook owns its narrower Android-back override and replaces specifically with `catalog`.
- Keep the visible tab bar height and bottom padding derived from the bottom safe-area inset. A fixed height can place the tab actions underneath Android's three-button system navigation area.
- The mobile catalog has separate course and RaceBook contracts. A runner may see a preview-selected private format and create a plan from it, but `apps/mobile/lib/racebook.ts` still requires both course `is_live` and `racebook_is_live` before exposing its RaceBook action. An active event organizer resolved through `race_event_organizers` may preview that RaceBook before publication, but nobody receives a mobile entry for a format explicitly masked from preview. Meaningful non-ravito organizer content remains required; aid stations alone are not enough.
- Mobile visibility remains independent from web SEO visibility. `is_live`, `racebook_preview_is_visible`, and `race_event_editions.is_visible` continue to filter Courses/RaceBook in the app; a preserved `web_catalog_is_live` page must never be treated as mobile catalogue authorization.
- The mobile Racebook also parses additive geocoded organizer metadata for event/format, every structured bib-pickup location, and start/finish access. Published access locations expose an explicit Maps action; identical normalized start/finish addresses collapse into one row, and the optional general map is a secondary outlined action rather than a raw URL. A format date distinct from the event start date is emphasized in the identity card as a localized `Jour de course :` / `Race day:` calendar row. The `Dossard` tab groups pickup information by location, then by day inside one `Où et quand` card; each address stays plain and complete while a separate icon-only 44-point Maps action carries the full accessible label. Multiple time ranges on the same day are stacked below one localized short weekday/day/month label with locale-specific hour formatting (`Ven. 4 sept.` and `10h00 – 12h00` in French). Documents use their own compact card, rules use a lighter information block, and a legacy free-text schedule appears once only when no structured slots exist.
- Format-specific runner information is visible only when `access.overrideEnabled` and `access.enabledSections.runnerInfo` are both true; disabling either flag preserves the saved JSON while removing the identity-card block.
- The always-present mobile Racebook `Services` tab groups effective structured rows by category. Each compact row keeps name, approximate distance, address and a two-line description beside icon-only 44-point actions for directions, website and phone; a row with a description opens the shared `DetailSheet` (full text, category, address, distance and the same three actions as labelled buttons); legacy category text shares one light card instead of creating one card per paragraph. Its partner card renders only the enabled server-resolved Booking destination. The enabled Decathlon destination is rendered after the Matériel checklist with its own affiliation disclosure and generic copy rather than an unreliable count.
- For relay or mixed formats, `Course` reads published `race_relay_points` and derives successive legs from start to finish. It displays handover time, cutoff, and notes in a conditional `Relais` course sub-tab without importing those points into nutrition or a saved plan.
- The mobile Racebook uses an image-backed expanded identity hero under a strong primary veil; its compact state removes the image and uses a solid primary surface. The format image takes precedence over the event image, and a valid published edition logo sits on a neutral surface above the photograph. Participation is plain icon-led metadata. One accessible Links action opens the available official website and social destinations, while emergency calling remains separate. The contextual bottom bar always exposes exactly Matériel, Dossard, Course, Accès and Services; only header back and native system back exit to the known Courses or Plans origin. `Matériel` uses app-owned checklist controls and persists checks per account and exact race. `Course` opens on `Tracé` for each race and never carries its selected sub-tab to another race. Organizer primary colors identity surfaces; accent remains limited to route/profile and ravito visuals. Personal passages and cutoffs are rounded consistently before display, rollover and comparison; service icons have visible labels, numbers are localized, and elevation margins preserve the last tick and cursor label. Pull-to-refresh reloads RaceBook, profile, and route data while preserving successful content on refresh failure.
- Guided onboarding must reuse the real Courses, Nutrition, plan, and RaceBook routes. Keep its contextual behavior behind the `onboarding` route parameter so ordinary navigation remains unchanged.
- Keep onboarding skip durable in the per-tour status columns. `onboarding_completed_at` remains a legacy Plan-completion marker and must not be used to treat a skipped new tour as completed.
- Favorite writes are available only for identified, non-anonymous sessions. Anonymous users can still browse the catalog and see the heart; pressing it opens the shared account prompt with separate create-account and existing-account actions, without calling the favorite API.
- Favorite toggles preserve the runner's current reading position and visible order, with a short heart pulse disabled when reduced motion is requested. The server-confirmed set determines the next refresh's favorite ordering (within upcoming and past groups); failed writes restore the previous heart state and keep the existing error alert.
- Organizer update history in the event sheet is intentionally manual-announcement history only. Do not turn every organizer save into a runner-visible update.
- Keep French inactivity and unfinished-plan reminder punctuation aligned between the mobile locale and the Supabase Edge Function so authenticated and anonymous users receive the same copy.
- Keep the event-sheet default compact: preload only the short organizer-update preview with the catalog query, place its light-green announcement panel after every actionable format row, show only the newest (or deep-link-targeted) message at first, and reveal older messages plus the longer history only when the runner explicitly asks to see more.
- Read receipts are identified-user state. Anonymous sessions may read public updates but must not write `race_event_update_reads`.
- Trial duration must remain aligned with web and migrations: 15 days.
- Keep Premium monitoring shared across hook consumers. Reintroducing per-screen Auth, AppState, or RevenueCat listeners multiplies entitlement reads as tab screens mount.
- Do not treat RevenueCat as a separate entitlement table. It syncs into `subscriptions`.
- Do not use `premium paywall viewed` or `premium checkout started` as revenue. Only `premium purchase verified` confirms an active RevenueCat entitlement, and `environment: production` must still be reconciled with the store/RevenueCat transaction record.
- Keep both required legal links visible from reviewer-reachable purchase surfaces: privacy should open the web legal page, and Terms of Use should open Apple’s standard EULA unless the billing/legal strategy is intentionally changed.
- Do not put `RESEND_API_KEY` in Expo public env vars; mobile must go through `apps/mobile/lib/resendContactSync.ts` and the web route.
- Empty `EXPO_PUBLIC_WEB_URL` / `EXPO_PUBLIC_API_URL` values should fall back to the production web URL; mobile server calls must not build relative API URLs.
- Apple Sign in uses `expo-crypto` to hash the nonce challenge sent to Apple while Supabase receives the raw nonce for ID-token verification.
- Keep `@react-native-google-signin/google-signin` excluded from iOS in both `apps/mobile/package.json` and `apps/mobile/react-native.config.js`, and keep it out of `apps/mobile/app.config.ts` plugins unless native Google Sign-In is intentionally enabled on iOS; otherwise `GoogleSignIn` can both pull `AppCheckCore` back into the iOS pod graph and trigger a Fabric launch crash from a partially registered `RNGoogleSignInButton` component.
- Keep the mobile Racebook read-only. A course may remain in the catalog while its Racebook is hidden. The catalog CTA and direct screen load must enforce the public flags for runners and independently verify active event membership before granting an unpublished organizer preview. It must not import organizer dashboard mutation logic or admin routes. Preserve the identity, effective organizer tabs plus the permanent Course and Services tabs, the `Course` sub-tabs that separate route visuals, ravitos, and conditional relay legs, and the single-open ravito accordion so long station lists remain scannable without hiding their essential summary.
- Keep GPX display preferences presentation-only and backward compatible. Missing or malformed `gpxDisplay` values must show both visuals, while explicit `false` values hide only their matching RaceBook card.
- Keep interactive course ravito markers derived from published station kilometers and measured route/profile distances. Never clamp an out-of-range station to the final GPX point, and keep marker hover/selection, the below-chart distance/D+/D- readout, fullscreen state, and rotated landscape presentation local to the screen rather than persisted or added to analytics. Cumulative cursor values describe only the measured profile portion and must not be scaled to an advertised full-course total when the GPX is incomplete.
- Keep the route focused on loading, state and navigation: access cards live in `RacebookAccessSection`, the single-open ravito presentation in `RacebookAidStationsSection`, Material in `RacebookGearSection`, Dossard in `RacebookBibSection`, Services in `RacebookServicesSection`, and relay/SAS/podium cards in `RacebookStructuredCourseSections`. These components receive already-normalized data, explicit copy, callbacks and the resolved edition theme; they must not introduce their own data access or publication decisions. The route owns the per-race gear-check load/write state and passes item keys plus toggle callbacks into the presentational component.
- Keep sponsor requests server-mediated and edition-scoped. Reserve the unified two-slot loading panel before the lightweight sponsor response so late logos do not shift the page, but remove it once the lookup settles without placements. Restore the feedback action and inset-aware bottom tab bar as soon as loading completes or the screen unmounts. Keep the stable tiered partner surface and its contextual variants accessible and themed; do not restore the auto-rotating compact carousel. Never expose direct sponsor table access or the destination website URL and never replay the 2.5-second sponsor gate on refresh.
- Keep sponsor prefetch account-scoped and ephemeral. Catalog warmup may share the authorized server response with the immediately opened screen, but session changes must resolve a different cache key and direct navigation must remain fully functional.
- Do not remove or shorten the 2.5-second sponsor presentation when data becomes cache-fast. CDN and request deduplication optimize backend load; sponsor visibility remains a deliberate product requirement once at least one loading placement and its logo are ready.
- Keep edition branding on the published side of the same server-mediated lookup. Never read its table or draft fields from mobile, always honor the shared edition-logo flag, and never recolor functional warning, danger, or information states with organizer colors; accent surfaces are decorative or positive-information treatments only.
- Keep RaceBook engagement events scoped to public race/event metadata and screen interactions. Never attach sponsor identity or redirect data to the identified runner analytics stream, and use repeated opens for the same `race_id` when measuring RaceBook retention.
- Keep analytics admin detection on trusted `app_metadata`; never derive `$internal_or_test_user` from editable `user_metadata`.
- Keep the Racebook website, Instagram, Facebook, and emergency actions conditional on parsed event JSON. Accept only HTTP(S) link values and never construct a link from unvalidated free text. Keep icon-only social actions accessible with labels and 44-point effective targets. Normalize French emergency numbers to the canonical `+33 X XX XX XX XX` display when organizer JSON is parsed, and strip display separators when opening the `tel:` URL.

- For an organizer-owned event, the normal mobile Courses view removes formats whose `racebook_preview_is_visible` is false before computing event counts or opening the format selector. A private non-live format keeps an enabled dimmed preview action. Other public catalog events keep their existing runner discovery behavior.

## Racebook Identity Presentation

The identity hero and the plan workspace header share `RaceWorkspaceHeaderCommon` (« calmer chrome », 2026-11-30: navigation controls are quiet, relief is kept for actions): a 56-point toolbar row (`RaceWorkspaceTopRow`, the same in the expanded and compact states) reserved for the back control and trailing actions (no text may sit under a button), then a full-width block at the 16-point gutter with the format title (two lines, then shrink), date · location as plain text, departure · maximum time, and equal metrics (Distance, D+, D−, plus Temps prévu and Allure only when the runner owns a plan) with values above labels and `m` units on elevation. The back control is a quiet `IconAction` (`quietBack`): a chevron followed by the event name in the former eyebrow style, truncated on one line (chevron alone when there is no distinct event name; `backLabel` stays its accessibility label and the RaceBook keeps the `racebook-back-to-catalog` testID); the eyebrow line under the toolbar is gone. Once collapsed, only that label cross-fades to the compact identity (race name + course · start time), with the existing staging (eyebrow out by 55 % of the collapse, compact in from 60 %) so they never overlap. In the RaceBook the right side holds the organizer links (quiet round, only with social links) and the emergency call, in the same place in every state: a quiet pill « phone icon + Urgence + number » when the window is at least 400 text-scaled points wide and the number is at most 8 characters, otherwise an icon-only call round filled with the danger colour; `emergency.accessibilityLabel` is kept on both and `emergencyTargetRef` wraps it for the guided tour. Every top-row control takes the theme's `onPrimaryColor` (10 % fill, 38 % ring), never a hard-coded white. The header location uses the event location before the format location in both screens; the itinerary link stays in Accès. RaceBook-only relay participation (the default `Solo` is omitted) joins the departure line as a wrapping item (it drops to its own line on narrow screens) and the organizer logo (44×36 surface) sits at the right end of the title row; the former footer row is gone, so the expanded hero is about 72 points shorter with an emergency number and participation. The RaceBook date line appends a `J-N`/`Aujourd'hui` countdown until race day, so common information keeps the same position in both screens while the RaceBook may be taller. Initial heights before measurement: `RACEBOOK_HERO_BODY_HEIGHT` 250 (was 268), `PLAN_WORKSPACE_HEADER_BODY_HEIGHT` 218 (was 236); `RACE_WORKSPACE_TOOLBAR_HEIGHT` 56, `RACE_WORKSPACE_ACTION_TOP_OFFSET` 8 and the 60-point compact body are unchanged. The Livret supporter route uses the constant as is; the RaceBook route (`race/[id]/racebook.tsx`) still adds 44 points to the estimate when an emergency number exists (left for a later change of that file), so its hero starts about 70 points too tall until the measured height replaces the estimate on first layout. Each header measures its expanded content and reports it to the route. The RaceBook hero is drawn in the organizer primary color; the format/event thumbnail is only a heavily blurred texture under a 90 % primary veil (see « RaceBook polish (2026-11-09) ») because organizer images (often elevation charts with labels) showed through as noise. Its expanded block fades out by 55% of the collapse and translates up with the shrinking hero, and the compact identity only fades in from 60%, so the two titles never overlap and a partially collapsed hero never clips the metrics. One 44-point Links action opens a sheet containing only valid official website and social destinations. `RacebookCollapsibleHero` owns its scroll-driven transition into the top safe area, keeps back navigation plus compact identity visible, and gives D+/D- enough width at 100% and 130% text scaling. A valid emergency contact keeps its dedicated call action in the top row, expanded and compact. Runner information remains in a neutral detail card only when present.

## Launch polish lot 8

The saved-plan recap now keeps the runner's locally stored departure authoritative while also presenting the official organizer departure, its signed delta, and selectable ordered start waves. Passage labels use the personal clock first and elapsed time second. Product labels that are entirely uppercase receive a display-only normal-casing safeguard that preserves known acronyms; source names and user-owned database rows remain unchanged.

Courses delay their loading skeleton for 400 ms, format sheets use equal outline actions and keep past-plan access only when a plan already exists, and brief non-destructive feedback uses the shared toast above the tab bar. Native selection feedback is decorative, disabled on web and when reduced motion is enabled, and never blocks an action. Adding `expo-haptics` moves both platforms to runtime `1.1.2`; a new native build is required before publishing compatible OTA updates.

Shared chronology engine (2026-11-23): `lib/planTimelinePresentation.ts` (`compactPlanTimeline`), `lib/continuousNutrition.ts`, `components/plan-form/profile-utils.ts`, `section-summary.ts` and the plan contracts / values normalization in `contracts.ts` and `helpers.ts` are now relative re-exports of `packages/shared/src/plan-timeline/`, which the web planner's Chronologie also uses. Mobile behavior is byte-for-byte unchanged (golden snapshots in `lib/continuousNutrition.test.ts`); the change is pure JS and OTA-compatible. Mobile never imports `@trailplanner/shared` by name; see [Packages](packages.md#plan-timeline-module-2026-11-23).

## Related Docs

- [Overview](overview.md)
- [Add New Screen Mobile](../06-workflows/add-new-screen-mobile.md)
- [Mobile offline access](../03-business-rules/mobile-offline-access.md)
- [Premium Entitlement](../03-business-rules/premium-entitlement.md)
- [Trial Lifecycle](../03-business-rules/trial-lifecycle.md)
- [Analytics](../05-integrations/analytics.md)

## RaceBook polish contract (lot 6)

RaceBook and its linked plan workspace share one localized distance/clock formatter: distances use at most one decimal, ranges use an en dash, metadata uses a middle dot, and clocks render as `HH:MM`. The collapsible hero measures its expanded content so two-line titles remain visible at supported text scales. The attached Livret/plan switch keeps the shared segmented pill while in-page selectors use `TrailTabs`, sticky surfaces preserve content clearance, and numeric race values alone use the data typeface. Development-client builds identified by the development Android package skip Expo OTA checks that are unsupported in that runtime; production update behavior is unchanged.

## Notifications inbox: contact and delete

The Profile Notifications sub-tab opens with a "Nous écrire" card (`ContactActions` in `ProfileNotificationsSection`) whose three buttons reuse the existing forms: "Signaler un bug" and "Donner un avis" (`FeedbackHeaderButton` with `initialKind`), "Demander une course" (`RaceRequestHeaderButton`). It shows in the loaded, empty and error states, so the runner writes where the replies arrive. A reply to a bug or feedback carries `feedbackId` and is labelled "Réponse à ton message". Each message has a delete button with a confirmation: `deleteUserNotification` sets `deleted_at` (and `read_at` when unread) and every inbox query filters `deleted_at is null`, so the admin still sees the reply and that it was deleted. The queries read `feedback_id` and `deleted_at`: the database migration must be applied before the OTA update.

Mobile plan-unlock analytics now distinguishes annual Premium checkouts from per-course one-time purchases. A visible course paywall supplies bounded public race context, and a separate `runner course purchase verified` event occurs only after server-confirmed access. Recovered purchases do not produce a second client purchase-success event; the server ledger remains authoritative. See Analytics for the event contract.

RaceBook polish (2026-11-09): the runner hero keeps the format/event thumbnail but renders it blurred (`blurRadius` 24) under a 90% organizer-primary veil, so no artwork text is readable behind the identity, omits the default `Solo` participation label, appends a `J-N`/`Aujourd'hui` countdown to the date line (hidden after race day), and moves its expanded block up with the collapse so titles never overlap and metrics are never clipped. Runner wording was simplified (`Où encourager`, `Barrière horaire`, `Sac d'allègement`, `Nourriture`, `Relais {n}`, weather-alert and partial-route sentences). Access transport notes turn pasted URLs into labelled buttons (`Réserver ma navette` / `Ouvrir le lien`) and bib pickup addresses without an organizer maps link fall back to a Google Maps search (`lib/racebookTextLinks.ts`). Profile cumulative tiles show `—` until the runner touches the curve.

Livret-first navigation (2026-11-09): the visible bottom tabs are Courses, Mes courses/My races and Profile. `Mes courses` keeps the `plans` route; its followed-event cards were replaced by the season timeline on 2026-12-29 (« Ma saison » at the end). Plan cards of catalog formats lead with a filled `Livret coureur` action (RaceBook route with `returnTo=plans`) and demote the plan action to an outlined `Mon plan`. Nutrition left the tabs at that date and came back on 2026-12-31 (see § Ma nutrition tab); skipping the plan onboarding lands on Mes courses. Free training moved from the plans list to Profil > Mon plan. Onboarding opens on a livret-first choice: the RaceBook tour is the highlighted default and the plan tour is introduced below as optional (`Envie d'aller plus loin ?`); the notifications step promises organizer messages, last-minute and weather information first, and plan reminders only for runners who create a plan. Profil renames its Performance tab `Mon plan`, introduces it with the optional `Pour mon plan` tools card (products, free training), and states that birth date, weight and height only refine plan estimates.

## RaceBook partner slots (2026-11-09)

`normalizeRacebookSponsorPresentation` now returns `partnerSlots` (`equipment`, `lodging`), defaulting to affiliate cards for older payloads. The RaceBook route maps an organizer partner onto the existing gear and services partner cards (name, logo via the optional `decathlonLogoUrl` / `partnerLogoUrls` props, headline, `Découvrir`) or removes the card when hidden, opens the counted redirect directly and reports one aggregate slot impression per session.

Guided RaceBook tour end (2026-11-09, superseded 2026-11-29: the offer is gated by `shouldShowPlanOffer`): after `J'ai compris` records the RaceBook tour as completed, an eligible runner (no owned plan, known D+, race not past) sees a second guide card `Envie d'aller plus loin ?` offering `Créer mon plan` (same creation path as the Course invite, `entry_point: onboarding_end`) or `Plus tard` (plain RaceBook). Ineligible runners leave the tour directly as before.

RaceBook hero device-test fixes (2026-11-09): the expanded identity block is clipped below the toolbar (`expandedClip`) so it never slides under the top-row controls while rising; the RaceBook scroll content has a minimum height of viewport + collapse distance so short tabs always reach the fully collapsed hero; the photo blur is `blurRadius` 24. `Plus tard` on the post-tour plan offer clears the `onboarding` route param in place (`router.setParams`) instead of replacing the route, which used to drop the runner on the catalog.

Countdown fallback (2026-11-09): when a format has no own race date, the RaceBook `J-N` countdown (and the plan-invite past-race check) uses the first day of the event date range.

Catalog scroll performance (2026-11-09): the Courses list renders memoized `CatalogEventRow` rows (stable callbacks through a handler ref) over a memoized `RaceEventSummaryCard`, tunes FlatList virtualization (`initialNumToRender` 6, `maxToRenderPerBatch` 4, `windowSize` 9, `removeClippedSubviews` on Android), downsamples rail images (`resizeMethod="resize"`) and reads reduce-motion on favorite press instead of subscribing one accessibility listener per card. Presentation only: no query, payload, analytics event or favorite/update-read behavior changes.

## Notifications inbox: feedback surveys

A `feedback_survey` message is labelled "Questionnaire". When its card is expanded, `FeedbackSurveyForm` renders under the body: a required yes/no "As-tu trouvé l'application utile ?" and two optional free-text fields ("Qu'est-ce qui t'a été utile ?", "Qu'est-ce qui t'a manqué ?", 2000 characters max). `submitFeedbackSurveyResponse` inserts into `feedback_survey_responses` with only the notification id and answers; the database checks ownership and attaches the campaign. A duplicate answer (`23505`) shows the thank-you state. `loadAnsweredSurveyIds` reads which loaded surveys are already answered, so the form is replaced by "Merci pour tes réponses !". After a "yes" answer the form shows an optional store-review step (`Laisser un avis` / `Plus tard`). Campaign pushes use the existing `tab=notifications&notificationId=<uuid>` href, so the push opens the survey expanded. Apply `20261116180000_add_feedback_surveys.sql` before shipping the mobile update. See [feedback_survey_responses](../02-database/tables/feedback-survey-responses.md).

## Guest intent and recent races (device-local)

Two small AsyncStorage modules carry guest state across auth. `lib/authIntent.ts` (key `pace.authIntent.v1`, 24 h) remembers what the user wanted before creating an account (premium, plan for a race, favorite) so it survives the confirmation e-mail and the Google round trip; `authIntentDestination` maps it to the route to resume. `lib/recentRaces.ts` (key `pace.recentRaces.v1`, 10 entries kept, deduplicated by race id) feeds the `plans.recentRacesTitle` section of Mes courses, which shows the 3 latest (`RECENT_RACES_VISIBLE`, since 2026-12-08). Both are on-device only, never written to Supabase, and tolerate corrupted JSON.

## Livret polish (2026-11-29)

App UX audit lot E, mobile only, no migration:

- Material checklist: each tick or untick plays `lightHaptic`; a ticked item keeps full text contrast with the brand-green stamp (no grey, no reduced opacity, not even while saving); the "PRÊT" label keeps its width on every row so a row never changes height; ticking the last item opens `SummitCelebration` (once per race and per app session, `lib/racebookGearCompletion.ts`, static under reduced motion) and hides the affiliate card. With no list and no instruction the general empty message stays first and the affiliate card goes below it.
- Empty content is not rendered: `resolveRacebookCourseTabKeys` takes `route` (false when the format publishes neither a map nor a profile), the course sub-tab bar needs at least two sub-tabs, the Bib tab no longer shows an empty « Documents à avoir » card (`requiredDocuments.length` instead of an always-true array check), and a Livret supporter « Séjour » tab holding only the affiliate lodging link is merged at the end of « Pratique » (`isStayMergedIntoPractical`).
- The hero descent shows « — » when `races.elevation_loss_m` is 0 on a course that climbs (the column is `not null default 0`, so 0 means never entered; `lib/racebookElevation.ts`). The stored value is not corrected.
- Plan offer: `shouldShowPlanOffer` (`lib/racebookPlanOffer.ts`, state in `lib/racebookPlanOfferStorage.ts`, AsyncStorage key `pace.racebookPlanOffer.v1`) lets the « Envie d'aller plus loin ? » card appear only from the second opening of a livret, never in an app session where the guided catalog card or the Livret coureur or Livret supporter guide was shown, and « Plus tard » hides it for 7 days for that race.
- In the Material tab the organizer's general instruction (notes) is always shown before the affiliate card, which stays the last block; the « Envie d'aller plus loin ? » offer is hidden while the « Sac prêt ! » celebration is on screen.
- Sharing the Livret supporter sends the `supporterGuide.shareMessageWithRace` text (the event name followed by the format in brackets when the format adds something, e.g. « Boucles de l’Oison (Course 7,5 km) », then the date and the official start time) or `shareMessageNoTime`; the URL is unchanged (a readable URL needs a web route: possible follow-up).
- The back sign blade carries a chevron (`IconAction`, so the onboarding benefits too) and the light loading / unavailable RaceBook screen forces dark status bar icons. Since 2026-11-30 the RaceBook, Livret supporter and plan headers no longer use the blade: their back is the quiet chevron + event name of `RaceWorkspaceTopRow` (see « Racebook Identity Presentation »); the blade stays on the other screens.
- A livret opened successfully (runner or supporter) is recorded with `recordRecentRace`; the RaceBook tab bar plays `selectionHaptic` when the section changes.

Phone review of PR #950 (2026-11-29), catalog and account walls: the « Ta course, c'est aujourd'hui / dans N jours » banner (`findUpcomingRace`) is built from the favorite events only, never from the recently viewed races (« Consultées récemment » in Mes courses is unchanged), so no upcoming favorite means no banner. The guest Premium wall (Profil › Réglages and `PremiumUpsellModal`, through `usePremiumAccountPrompt`) opens the branded `GuestAccountSheet` with source `premium` instead of a system alert; the Premium intent is stored by the request's `onConvert` just before sign-up or sign-in opens, and « Plus tard », the hardware back and a tap outside close the sheet without storing it (the upsell modal closes first because the sheet is a root modal). The plan wall opened from a catalog event sheet passes `catalogEventId` to `plan/new`, and leaving the wall navigates back to `/(app)/catalog?eventId=…&sheet=<nonce>` (`catalogOriginHref`), which reopens that event's sheet.

<!-- NEEDS REVIEW: 2026-11-30 — app polish audit: only this section was written for the audit; the rest of the document (including the catalog, RaceBook loading and Trace paragraphs above) was not re-verified against it -->
## App polish audit (2026-11-30)

Mobile only, no migration, no analytics change:

- Catalog card (`RaceEventSummaryCard`, `lib/catalogGrouping.ts`): an event whose formats run on several days prints the span of their `race_date`s (`formatCatalogEventDateRange`, « 28 nov. – 6 déc. 2026 » / « Nov 28 – Dec 6, 2026 », ignoring past formats when some are still ahead, like the month section header) instead of the event-level date; a single-day event keeps its long date. The location line drops a trailing « , France » for display only (`formatCatalogLocation`; the stored value and the search are unchanged) and the date no longer shrinks before the location does. The distance range ignores formats whose distance is 0 or not finite (`getEventDistanceBounds`; unknown distances are stored as 0) and omits the range when none is valid; the format sheet sorts such formats last. The RaceBook wristband keeps 6 points of space above the location line.
- The rail thumbnail shows the whole image (`contain`) over a blurred, white-veiled copy of itself, so posters and logos stay readable and photos still fill the rail (same pattern as the format sheet header).
- The empty Courses list (no search result) is content-sized: the list container and the `EmptyState` no longer use `flex: 1`, and Android `removeClippedSubviews` is off while the list has no rows. With a search text or a filter active it reads « Aucune course trouvée » with an « Effacer la recherche » action that clears the name and the filters (`catalog.noMatch*`), instead of the empty-catalogue copy; the list paints the screen background itself. The Mes courses empty state is content-sized too, so its action no longer overflows onto the next section in guest mode.
- Nutrition catalogue: the « Vérifié » wristband is centred in its brand row whether or not a brand thumbnail is shown.
- The RaceBook loading card uses the themed `RidgeLoader` instead of the default Android spinner.
- RaceBook Trace tab: the inline route map is a still preview that opens the full-screen map on tap (see [OpenStreetMap and Leaflet](../05-integrations/openstreetmap-leaflet.md)); the elevation-profile graduation labels are inset to the right of the start cursor; the initial hero height estimate no longer adds a footer row for the emergency call (it lives on the hero top row); the linked-plan lookup takes the most recently updated plan of the race, like `findExistingPlanId`.
- Plan recap: the departure « Changer » action is an `ActionButton` (`outline`, `sm`) with the same handler.

## Language registry (2026-12-04)

The app languages come from the registry shared with the web (`packages/shared/src/locales.ts`). Mobile reads it through `apps/mobile/lib/localeRegistry.ts`, a one-line re-export by relative path, because the Mobile Pre-Check rejects the shared package name under `app/` and `lib/` (a comment containing it fails too). `apps/mobile/lib/i18n.tsx` validates the stored choice (`trailplanner.locale`) with `isLocale`, maps the phone language with `matchLocale` (English when the phone language is not offered) and resolves the dictionaries with `buildLocaleTranslations`: a text missing from a language is read from English, then French. `ProfileLanguageSection` builds its tabs from `LOCALE_OPTIONS`; the translated names passed as props are used when present, otherwise the native name of the registry. No visible change for French and English.

Adding a language also means adding its code to `CFBundleLocalizations` in `apps/mobile/app.config.ts` and shipping a new iOS binary, otherwise the App Store does not list it. `localeRegistry.test.ts` fails when the two lists differ.

First launch (2026-12-27): `LanguageChoiceScreen` is the first screen of a new install, before the guest session and the « Je cours » / « J’accompagne » welcome. One card per registry language, phone language first, each written in its own language; touching a card stores the choice and moves on. It waits for the startup update check, because an update restarts the app. People who already have a session (guest or account) are never asked and keep the language they see; the choice stays editable in Profil > Réglages.

The dictionary types in `apps/mobile/locales/types.ts` are still written by hand; deriving them from `fr.ts` like the web is a later step. See `docs/01-architecture/web-app.md` § Language foundation.

Brand promo codes (2026-12-08): the Nutrition tab (`components/nutrition/NutritionContent.tsx`) and the product sheet (`ProductDetailModal.tsx`) read live partner promo codes through `hooks/useBrandPromos.ts` (module cache, 5 min; failure means no promo). Catalog products get a « % » corner badge, brand headers a pressable promo pill, adding a promo brand's product to favorites proposes the code once per brand and session (Alert), and the product sheet shows a brand-site link plus a code card (selectable text, « Utiliser le code sur le site »). No native module was added, so the change ships by OTA. See [brand_promo_codes](../02-database/tables/brand-promo-codes.md).

## Programme types in the supporter timeline (2026-12-17)

Event `organizer_details.programme[].type` gains `podium` (animation/concert/kids_race/briefing/village/podium/other), accepted by the organizer schema, the programme editor (« Podium »), the assisted import and the supporter-guide payload (`animationType`). In the Livret supporter timeline (web `SupporterGuideView.tsx`, mobile `courses/supporter-guide/[raceId].tsx`), a programme entry is labelled by its own type (Concert, Course enfants, Briefing, Village, Podium, « Programme » for other) instead of a generic « Animation », reminders reuse that label, concerts use a mic icon, and `podium` items use the trophy and sit under the Podiums filter (`guideTimelineKindOf` in `apps/mobile/lib/supporterGuide.ts`). Unknown types fall back to a generic icon and label for older clients. No migration: the type lives in JSON.

## Detail sheet (2026-12-18)

<!-- NEEDS REVIEW: 2026-12-18 — only this section and the sentences about the ravito / transport expansion and the Services rows were updated for the detail sheet; the rest of this doc was not re-read, so last_verified is not bumped. -->

Secondary information and organizer free text open in a bottom sheet instead of an inline collapse: `apps/mobile/components/themed/DetailSheet.tsx` (`DetailSheet`, `DetailSheetRow`, `DetailSheetNote`, `useDetailSheetItem`). Primary information stays visible in the list; a row is pressable (discreet forward chevron) only when it has something more to show. Four lists use it, each with one sheet for the whole list: the Livret supporter Programme (animations with a description or a place; « Y aller » builds a Maps search from the place and the edition town), `RacebookServicesSection` (services with a description; directions / website / call as labelled buttons through the same `onOpenUrl`), `RacebookAidStationsSection` (ravitos with organizer details, replacing the single-open inline expansion) and `RacebookAccessSection` (parking and shuttle rows, replacing the accordions; pasted links stay in the list and in the sheet footer for legacy free text, while structured parkings and shuttle lines show a summary in the list and one block per item in the sheet, built by `lib/racebookAccessFormat.ts`). Both Livrets share the three RaceBook sections. `SupporterGuideTimelineEntry` gains an optional `description` (animation entries only, `schemaVersion` still 1): `parseProgramme()` in `apps/web/lib/supporter-guide.ts` now publishes the organizer's programme description, shown in full on the web Livret supporter and in the mobile sheet. No migration, no organizer editor change, no new analytics event: `racebook aid station opened` and `racebook access detail opened` now fire on each sheet opening. The last ravito viewed remains the target passed to the plan hand-off (`targetAidStationId`), but returning to the Livret no longer reopens it.



## Map credit, singular figures and passage clocks (2026-12-28)

<!-- NEEDS REVIEW: 2026-12-28 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

Every map drawn by `RacebookLeafletMap.tsx` (inline preview and full screen) shows the linked « © OpenStreetMap » credit required by the tile licence. The link opens in the device browser through `onShouldStartLoadWithRequest`; it never replaces the map inside the WebView.

The Livret supporter hero uses singular labels when a figure is one (`racesMetricOne`, `distancesMetricOne`, `daysMetricOne`): « 1 Jour », not « 1 Jours ».

`formatCheckpointTime` (`apps/mobile/lib/planSummary.ts`) rounds a passage to the nearest minute before writing its clock, as the elapsed time and `formatPersonalPassageClock` of the Livret already do. The same passage therefore has the same clock in the plan and in the Livret coureur (it could differ by one minute).

## Notification taps that start the app (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

A tap on a notification that starts the app never reaches `addNotificationResponseReceivedListener`: it is only available through `getLastNotificationResponse`. Before this change such a tap opened the catalog instead of its target and was not counted. `hooks/useNotificationOpen.ts` now handles both cases. `lib/notificationOpen.ts` keeps the target in AsyncStorage (`pace.notificationOpen.v1`) for five minutes at most, because a startup OTA update reloads the app before the target opens. The target opens once the session is ready, the update check is done and the onboarding is over; the same tap is never handled twice. Not covered: the first tap made on a version older than this one.

## Ma saison (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

The `plans` route is named « Ma saison » / “My season” in the bottom tab and the header (it was « Mes courses »; older notes in the docs keep that name). It shows two tabs, « Je cours » and « J'accompagne ». The first one is a dated trail of bibs (`SeasonTimeline`, `SeasonBib`): rules in [Runner Season](../03-business-rules/runner-season.md). It replaces the followed-event cards and the plan groups by event. Plans without a race keep their section and cards below it. The offline banner, the help, pull to refresh, the « Tu as mis combien ? » question (until it is answered), « Démarrer » on race day and the guest banner are kept.

- `useSeason` loads the season after the plans of `usePlansScreen` and writes the changes. The pure rules are in `lib/season.ts`, the Supabase calls in `lib/seasonApi.ts`.
- Pressing a bib opens `SeasonSheets`: one `DetailSheet` whose content changes (race, distance, estimate, add), because iOS cannot stack modals. `DetailSheet` accepts `avoidKeyboard` for its forms.
- The actions of a plan (recap, share, rename, delete) are in the opened bib. `PlanFacts` holds the figures shared with `PlanCard`.
- In Courses, the heart of an event with several open distances is followed by « Quelle distance ? » (`FavoriteDistanceSheet`), except when a distance is already chosen.
- « Consultées récemment » moved into « Ajouter une course ».
- Below the season, `PlansList` has up to two folded sections: « Sans course » and « Course de démonstration » (plans of Trail TST, which is never in the season).
- The answered result has no card of its own: its bib opens it (« Voir mon résultat en détail »), through `RaceResultSection` `opened`, after the bib sheet is closed.
- The content container of `PlansList` must stay content-sized. With `flex: 1` it is squeezed to the viewport, and the season, which is the list header, cannot scroll on a phone when no plan is without a race. The web render does not show this bug.
- `TrailRail` draws its line at the height measured by `onLayout`. In percent, `react-native-svg` kept the first length on a phone when the season grew after loading, so the trail stopped after the next race.
- The status of a season bib is a full-height band on its right edge (`SeasonTape`, width `SEASON_BAND_WIDTH`), not a corner tape.
- `TrailSignButton` is calm since 2026-12-29 (no bolts, grain or worn paint): see [Components](../07-design-system/components.md).
- Band colours of a season bib: grey (Favori), yellow (À inscrire), forest (Inscrit). Never red, which reads as an error.
- Tab planks (`TrailTabs`) are calm too since 2026-12-29: no grain or knot.
- The primary `ActionButton` plate has no rivets and a faint liner since 2026-12-29.
- The round `IconAction` is a single disc with a thin ring since 2026-12-29 (no inner push button).
- Goal levels of a season race since 2026-12-29: `SeasonItem.goalLevel` (`main`, `secondary`, `training`), chosen with a second `SegmentedChoice` in `SeasonRacePanel` and written by `useSeason.setGoalLevel`; `GoalFlag secondary` is the small hollow flag. Copy: `season.goalTitle`, `goalMain`, `goalSecondary`, `goalTraining`, `secondaryGoal`.
- `SeasonAnnouncement` (2026-12-29) presents « Ma saison » once to an account created before `SEASON_ANNOUNCEMENT_RELEASED_AT` (set it to the release day when the season ships). Same eligibility as the launch announcement in `app/_layout.tsx`, shown after it, never with the review or e-mail consent prompts. It is marked seen per account and device when presented. Two wordings: the runner already has a plan or a favorite (demo race excluded), or not.

## Courses around a town and on a map (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

The Courses tab can be searched around a town and read on a map, like `/courses` on the web. It ships as an OTA: no native module, no permission and no `runtimeVersion` change. The phone's own position is not used.

- **Town**: the « Où ? » chip opens `CatalogPlaceSheet`. `lib/townSearch.ts` calls `/api/location-search?kind=town` (3 characters, 300 ms debounce, previous request aborted). `toCatalogPlace` checks the town and rounds it to two decimals, as the web does. The last town is kept under `pace.catalogPlace.v1` (AsyncStorage) and applies at the next launch; the chip and the count line say so.
- **List**: `filterEventsAround` runs after every other filter. It keeps the date order, the month headers and the events whose town is within the radius, and counts the matching events without a position. `RaceEventSummaryCard` shows the distance on its figures line (`proximityLabel`), in place of the chevron, so the card height never changes.
- **Map**: `CatalogMapView` covers the list, which stays mounted to keep its scroll position. The WebView page (`lib/catalogMapHtml.ts`) only draws: towns, grouping (`clusterAtZoom`), selection and framing are computed in React Native and sent with `injectJavaScript`. The rules shared with the web come through `lib/catalogMapShared.ts`, a relative path: the Mobile Pre-Check workflow rejects the package name under `lib/`. The page is never reloaded when a filter changes. `parseCatalogMapMessage` drops any message it does not know.
- **Tap**: a marker of several towns zooms in until they separate; a town shows its events in a horizontal row of cards, and a card opens the usual event sheet. Android back closes the map first.
- **Failure**: a script that does not load, or no answer within 15 s, shows a retry message; missing tiles only show a notice, the markers stay.
- Guided onboarding shows neither the chip nor the map button.

Map credits, tile policy and page contract: [OpenStreetMap Leaflet](../05-integrations/openstreetmap-leaflet.md#mobile-courses-map-2026-12-29).

## Ma nutrition tab (2026-12-31)

The root bar is Courses, Ma saison, Ma nutrition, Profil (`nav-tab-nutrition`). The label and the header share `nutrition.title`.

- Two in-page `TrailTabs`: « Mes produits (n) » lists the favorites, « Catalogue » holds the search, the type filters and the brands. A runner without favorites starts on the catalog, with a one-line hint or the « À emporter » card when a race is coming; the others start on their products. They are two views rather than one list, so touching a heart never moves the catalog rows.
- The route has three entries: the root tab (help menu), the plan workspace (`from=plan`: no root bar, back action) and the plan onboarding (`onboarding=plan`: guide card). React Navigation reuses the last params of a route on a tab press, so the tab's `tabPress` listener clears them; without it the tab would open without its bar after a visit from a plan.
- The screen stays mounted, so `useNutritionScreen` reads favorites and products again on every focus. A failed refresh keeps what is on screen, and a read that started before a heart was touched does not overwrite it.
- JavaScript only: OTA-compatible, runtime unchanged, no schema change.

## « À emporter » (2026-12-31)

<!-- NEEDS REVIEW: 2026-12-31 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

`RacePackCard` opens the root Nutrition tab with what to take for the next race of the runner's season. `useRacePack` reads plans, season and course on every focus; `lib/racePack.ts` holds the pure rules.

- No race to come (or only races no plan can be made for): no card. No favorite: the card asks to choose products, in the catalog view. Unknown pace or distance: the card opens the matching question of Ma saison (`/plans?ask=estimate` or `ask=distance&askKey=…`, cleared once read).
- The totals come from the products already in the plan when there are some. Otherwise they are the automatic distribution of the favorites over the plan, or over the values a new plan would get. Same function as the plan (`distributeFavoriteProducts`), so both show the same quantities.
- « Voir la répartition » opens the plan with `distribute=1`, or creates it first. « Voir la liste » (products already in the plan) opens a list to tick, stored in [racebook_gear_checks](../02-database/tables/racebook-gear-checks.md).
- Locked plan: the editor shows the first distribution without writing it. The departure and the first aid station are clear, the CTA counts the aid stations left. With a single aid station, only the departure is clear. Without favorites, « Choisir mes produits » replaces the locked button.
- Once the plan is unlocked in the same visit, or opened with `distribute=1` and edit rights, that distribution becomes the plan's products and is autosaved, once. A plan that already has products is never recalculated.
- The locked editor now loads the products (it skipped them before). JavaScript only: OTA-compatible, no schema change.
