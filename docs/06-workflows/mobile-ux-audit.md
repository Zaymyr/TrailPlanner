---
title: Mobile UX Audit
scope: workflow
last_verified: 2026-12-17
# First-launch language (2026-12-27): after a cleared state the first screen is the language choice (test ids `language-choice-fr` / `language-choice-en`); the authenticated-shell flow picks French before signing in.
# E-mail consent (2026-12-17): Profil → Réglages shows « Communications par e-mail » (switch, saved immediately) before Mises à jour; signup shows an optional unchecked consent checkbox above the CTA.
# Mobile session replay (2026-12-17): PostHog replays of native sessions (new binaries only) can support UX audits; personal fields are masked, so audit content, not values.
# Ma nutrition tab (2026-12-31): Nutrition is a root tab after Ma saison (`nav-tab-nutrition`, captures 06 and 07); the Profil → Infos perso card is gone. Mon plan → Pour mon plan keeps only free training.
# Supporter onboarding (2026-11-18): Profil → Réglages → Parcours guidés lists Livret coureur, Livret supporter, Plan de course; the dots point to the Livret tours until one is completed.
# Profile attention trail (2026-11-18): Profil dot → Réglages dot → unfinished Parcours guidés row; unread messages → Notifications dot; app icon badge = unread inbox count.
# Livret supporter note (2026-11-16): the public name of the supporter_guide surface is now "Livret supporter" (formerly "Livret accompagnateur"); aid-station access wording ("Accompagnateurs autorisés") is unchanged; no data, contract or offer change.
ai_priority: high
related_files:
  - apps/mobile/components/feedback/FeedbackSurveyForm.tsx
  - .agents/skills/mobile-ux-ui-auditor/SKILL.md
  - .agents/skills/mobile-ux-ui-auditor/agents/openai.yaml
  - .agents/skills/mobile-ux-ui-auditor/references/device-workflow.md
  - .agents/skills/mobile-ux-ui-auditor/references/audit-rubric.md
  - apps/mobile/package.json
  - apps/mobile/eas.json
  - apps/mobile/.eas/workflows/mobile-ux-audit.yml
  - apps/mobile/.eas/workflows/store-candidate-android.yml
  - apps/mobile/.eas/workflows/store-candidate-ios.yml
  - apps/mobile/.maestro/config.yaml
  - apps/mobile/.maestro/flows/authenticated-shell.yaml
  - apps/mobile/scripts/run-mobile-ux-audit.mjs
  - apps/mobile/app/(auth)/login.tsx
  - apps/mobile/app/(app)/_layout.tsx
  - apps/mobile/app/(app)/profile.tsx
  - apps/mobile/components/profile/ProfileNotificationsSection.tsx
  - apps/mobile/components/profile/ProfileTabs.tsx
  - apps/mobile/hooks/useUnreadNotificationCount.ts
  - apps/mobile/components/inputs/NumericKeyboardAccessory.tsx
  - apps/mobile/components/inputs/DatePickerField.tsx
related_tables: []
---

# Mobile UX Audit

The Supporter Guide route is now registered in `app/(app)/_layout.tsx` (no native header, no tab bar); audit it like the runner RaceBook (hero, section bar, race selector).

The shared-plan journey adds audit targets for universal-link preview, auth return, the owned/followed selector, followed-plan empty/list states, pull-to-refresh, passage confirmation, unavailable state and follower management. No new native dependency was added.

Plan-flow loading audits should flag determinate percentages unless the underlying operation reports real byte/task completion. The shared plan loader intentionally treats its internal progress values only as copy milestones, keeps the indicator indeterminate, and adds a neutral delayed reassurance for slow requests. Verify creation, editor, recap, onboarding handoff, and live preparation in both normal and reduced-motion modes.

## Purpose

Use one reproducible runner journey to catch broken navigation and produce comparable screenshots, then review those artifacts for hierarchy, density, consistency, clarity, and accessibility. An automated Maestro pass proves that the journey remains operable; it does not decide whether a screen is visually balanced.

The repository skill `$mobile-ux-ui-auditor` turns this workflow into a dedicated, read-only UX/UI reviewer. It discovers an attached Android device through ADB, uses the checked-in Maestro journey when appropriate, compares screens and complete flows, and returns prioritized findings that distinguish direct observations, code-confirmed facts, and inferences. Invoke it explicitly for a focused audit; its description also allows Codex to select it automatically for mobile experience reviews.

## Key Concepts

- Functional smoke test: confirms that login and the three root tabs (Courses, Ma saison, Profil) remain reachable.
- Unit test: validates pure mobile scheduling and RaceBook normalization in Node; it complements but does not replace the device journey.
- Visual audit: human review of named screenshots and screen recordings from the same journey.
- Stable selector: a locale-independent React Native `testID` such as `nav-tab-catalog`.
- Test account: a dedicated identified Supabase user whose Plan and RaceBook onboarding statuses do not both remain pending.
- Test matrix: Android and iOS at default size, followed periodically by compact-screen and enlarged-text manual sessions.

## Steps

1. Keep `MAESTRO_E2E_EMAIL` and `MAESTRO_E2E_PASSWORD` outside Git. For EAS, create them as secret variables in the `preview` environment. For a local run, export those variables; the ignored `EMAIL_DE_CONNEXION` and `MDP_Compte` keys in `apps/web/.env.local` are also mapped by the local runner.
2. Install the `e2e-test` build on the target emulator or device. Native modules make a real development/EAS build preferable to Expo Go.
   The interactive development client is a separate `Pace Yourself Dev` application with identifier `com.paceyourself.app.dev`; set `APP_VARIANT=development` when starting its local Expo server. The `e2e-test` profile keeps the base application identifier expected by the checked-in Maestro flow.
   The flow defaults to `com.paceyourself.app`, clears state, restarts the target and opens the login deep link. A physical-device audit of the development client must instead target its login route explicitly through ADB, then pass `APP_ID=com.paceyourself.app.dev`, `CLEAR_STATE=false`, and `SKIP_DEEP_LINK=true`; this preserves the active Metro connection and prevents state clearing or ambiguous shared-scheme routing from touching the installed production app. After a development-only integration error has been recorded, a capture-only rerun may additionally pass `SKIP_LOGIN=true` and `DISMISS_LOGBOX=true` to retain the authenticated session and close LogBox between screens without hiding the underlying defect in application code.
3. From the repository root, run `npm run test:e2e:ux -w @trailplanner/mobile`. The local runner fails without printing credentials when Maestro or the secrets are unavailable.
4. For the cloud matrix, first confirm that the Expo account includes hosted Maestro jobs. The current project plan does not. After a plan upgrade, change to `apps/mobile` and run `eas workflow:run .eas/workflows/mobile-ux-audit.yml`. Android and iOS then build and test in parallel; the jobs record video, retry one failure, and retain the nine named screenshots.
5. Compare the login, Courses, Ma saison/My season, Ma nutrition/My nutrition, and Profile captures in the established bottom-tab order Courses → Ma saison → Ma nutrition → Profile (the Maestro flow captures `04-my-races-*` to `09-profile-scroll`). Confirm the Mes courses tab and collapsible header use the same localized title. Review both the initial viewport and the post-scroll viewport; on iOS also confirm the dark status-bar content remains legible over the light palette.
6. Record every finding using the rubric below. Link the platform, screenshot, affected user goal, severity, and proposed correction.
7. After a correction, rerun the same flow and compare the same named artifact. Add a focused Maestro flow only when a new critical interaction cannot be represented safely in the shell journey.
8. On iOS, focus at least one numeric or decimal field and confirm the shared `Terminé` accessory dismisses the keyboard without closing the form or discarding its value.
   Also verify native date fields on a freshly rebuilt development client; an older binary must show the localized build-required fallback rather than crash after an OTA.

9. On iOS, open a representative modal with VoiceOver: focus must remain inside the sheet, its title must be announced as a header, and each icon-only close action must announce its purpose with a 44-point target or equivalent hit slop.
   With an intentionally older production build and a compatible OTA marker, also confirm the native-build update toast clears the tab bar and safe area, announces its message politely, remains available long enough to act, and opens the configured TestFlight/App Store destination. Current, newer, development, and Android builds must not show it.
<!-- NEEDS REVIEW: 2026-11-30 — Mon plan polish lot: steps 10 and 16 were extended; the rest of the checklist was not re-verified. -->
10. Open a saved plan and confirm the contextual bottom bar replaces the global shell bar. With an official revision pending, the amber notice must sit at the top of each plan view and scroll away with the content (never pinned over it). Scroll Mon plan through each tab and verify there is one vertical scroll, no horizontal paging, and the tabs plus auto-fill/add actions remain below the compact header. In Récap, verify hourly targets and Share occupy that same pinned position without duplicate VoiceOver focus.
11. For a linked plan, confirm official distance, elevation, station identity and services are read-only while pause and section pace remain editable. Repeat on a “Sans course” plan and confirm full course/station editing remains available.
12. Exercise auto-fill with all favorites selected, one excluded product, an unlimited selected product and a capped selected product. Confirm preview is unavailable with no selection and shortage copy names carbohydrates and sodium.
13. Open a previously verified plan offline and confirm cached access is reused. Open a never-verified plan with the access API unavailable and confirm the retry state appears instead of the paywall. Deploy compatible web routes before publishing any dependent OTA.
14. For each root tab, capture the 76-point expanded and 60-point compact header. Confirm the 16-point action gutters, fixed title left edge, stable lower corners and header accessibility role at normal and 130% text size.
15. Return from a plan detail to Mes courses/My races and confirm the visual header state matches the real list offset. In the plan editor, confirm matching back/help controls and visible first content on a 6.1-inch viewport.
16. Compare first-level content edges across Courses, Mes courses/My races, Nutrition and Profile; cards, section titles and selectors must use the same 16-point gutter. Confirm sticky Courses search is fully opaque. Opened from the plan's « Nutrition » tab, Nutrition must show no root tab bar (the layout hides it for `from=plan`) and its back action must return to the plan; pressing the Ma nutrition root tab afterwards must show the bar and the help action.
17. Compare filter chips, segmented selectors, profile inputs, modal closes and primary/secondary buttons across the same journey. Verify event locations truncate before the protected date and sans/mono typography follows the documented value rule.
    For the trail signature, verify auth screens and root headers keep their
    faint contour pattern with symmetric lower corners; legacy shared cards
    carry the two-band trail blaze on their leading edge; loading states and
    the launch splash draw the ridge loader (static under reduced motion);
    error states show a danger blaze and icon-less empty states the brand
    ridge; buttons, fields, icon actions and metric blocks use symmetric radii
    without becoming pills; measurements read as cotes (mono figure, unit in
    spaced capitals); Courses format actions use sentence-case shared
    buttons/fields; Profile tabs are visibly selected beyond color; and the
    Profile save dock matches the same action geometry. Check the global tab
    bar and the Livret/plan contextual bars underline the selected label with
    the tri-color line (light green shorter than dark green, short amber) in
    addition to the icon surface and color; that
    RaceBook Course, Profile and plan view selectors read as trail tabs (dotted
    track, tri-color active leg, bold label on a plank, centered) without
    labels shifting; that the tab-bar line underlines the whole label; that
    Maps/transport links and both catalog format actions read as textured
    direction signs (shadow, plank depth, lit face, routed border, bolts,
    pointed end) whose slight lean never hinders reading or the 44-point tap; and that the RaceBook hero contours do not reduce metric
    legibility. In the elevation profile, the summit flag and cote must stay
    inside the chart and never cover the inspection cursor readout. Plans cards with a stored
    profile show the course skyline; RaceBook ravito/supporter timelines use the
    dotted trail rail; the RaceBook hero shows course contours only when the
    organizer publishes the elevation profile. Create a new plan from a catalog
    course and confirm the summit celebration plays once, dismisses on tap and
    does not replay when returning to the editor. At 130% text, labels must wrap
    or shrink without obscuring actions; pills remain limited to statuses and
    selections.
18. In Profile, inspect the four-sub-tab trail-tab scroller at normal and enlarged text sizes. Create both pending-onboarding and unread-notification conditions and confirm that the bottom Profile icon shows one red dot whose screen-reader label announces both. Open Notifications, verify its own unread dot, loading/error/empty/list states, pagination and retry, then confirm a card becomes read only after opening it and the bulk action clears remaining unread dots. Open a push href targeting `/(app)/profile?tab=notifications&notificationId=<uuid>` and confirm the owner-visible card expands and becomes read even when it was outside the first page. For a guest (anonymous) session, confirm the Profile icon never shows the onboarding condition: only unread messages light it.

## Visual Review Rubric

| Dimension | Review question | Typical evidence |
|---|---|---|
| Purpose | Can a first-time runner understand the screen's purpose and next action quickly? | Competing titles, unclear empty state, missing primary action |
| Hierarchy | Is there one visually dominant action for the current task? | Multiple filled buttons, weak section titles, important status below the fold |
| Density | Can content be scanned without reading every card? | Repeated explanations, oversized cards, long uninterrupted forms |
| Consistency | Do equivalent actions use the same component, spacing, radius, color, and wording? | Mixed button heights, inconsistent card padding, divergent icon treatment |
| Navigation | Is the current location clear and is returning predictable? | Hidden tabs, ambiguous back behavior, modal that resembles a page |
| Feedback | Does every tap, loading state, empty state, success, and error explain what happens next? | Silent save, indefinite spinner, technical error copy |
| Accessibility | Does the screen remain usable with screen reader, enlarged text, reduced motion, and safe-area constraints? | Missing labels, clipped text, small targets, color-only status |

Use these severities:

- Critical: the user cannot complete the task or may lose data.
- High: the main task is difficult, misleading, or inaccessible.
- Medium: inconsistency or density materially slows comprehension.
- Low: polish issue with limited task impact.

## Validation

For the runner launch campaign, do not record native visual success without a connected device. When available, verify an eligible cohort member sees it only within the server's seven-day window after bootstrap/launch/onboarding completion on root tabs; display records a daily dismissal marker and “Ne plus afficher” persists hidden state per user/device/campaign. It cannot appear on auth, onboarding, editor, live or purchase routes. Endpoint/storage failures remain fail-closed. Plans navigation is non-billing; the live support CTA may enter its separate authorized support flow but must not change access.

The trusted-admin Profile preview is local-only visual instrumentation. It may validate copy/layout when a device is available, but it is not evidence of campaign delivery and must not write or consume the campaign acknowledgement marker.

For launch-cohort copy, do not claim device validation without one. When available, verify the bounded daily dismissal/“Ne plus afficher” behavior separately from the cosmetic badge, and that no announcement action starts a support transaction or changes existing access.

No connected-device evidence is implied by source changes. When a build is available, manually audit the scrollable locked preview: clear departure/first section, later veiled inaccessible content, no auto popup, and exactly one full CTA card centered in the useful area during scroll (returning inline at top). Verify its title, description and button remain present, clamping on a small screen, and identical central-paywall behavior for first-sample edit/add/split and auto-fill. Check start-time consistency between RaceBook hero and plan header.

Notification inbox unit and type checks do not prove native badge geometry, foreground push delivery, screen-reader output, or notification-tap routing. Record those claims only after a development/E2E binary exercise; verify both French and English, compact width, 130% text, app resume, and the combined onboarding/unread badge state.

Include a short-course regression: the compact CTA transition must remain reachable using live viewport/section/inline/fixed-tab measurements, with any preview-only spacer after ghost cards. Open another plan afterward to ensure geometry is scoped to its own plan id rather than stale measurements.

For runner monetization regressions, verify the Livret coureur create/refine action, then enter an existing locked plan. Confirm a clear departure/first section and scrollable, non-interactive/accessibility-hidden later real cards, with no automatic popup. The compact CTA must replace—not duplicate—the inline CTA beneath the toolbar; visible preview actions must open the central paywall without mutation. When implementation is available, audit the free recap's real calculated totals and aggregate needs separately from its locked detailed preparation/share areas. Test admin Free and Premium against the updated backend, including when the global rollout flag remains off, then restore the initial session mode. An installed OTA is not evidence for local code: confirm that Metro received and built the Android bundle before recording the result.

Before accepting changes to the harness:

```bash
npm run test -w @trailplanner/mobile
npm run typecheck -w @trailplanner/mobile
npm run lint -w @trailplanner/mobile
npx expo-doctor apps/mobile
node --check apps/mobile/scripts/run-mobile-ux-audit.mjs
npx eas-cli@latest config --platform android --profile e2e-test
npx eas-cli@latest config --platform ios --profile e2e-test
```

When a binary and runner are available, the acceptance gate is a successful `authenticated-shell.yaml` run plus manual review of every screenshot and recording. Also run one compact-screen session and one enlarged-text session before a major release.

Android production candidates additionally require an internal-track smoke test of the R8-optimized release binary. The ordinary development client is not minified and therefore cannot prove that reflection-based native integrations survive release optimization. Keep the exact candidate's `mapping.txt` available when investigating an obfuscated crash.

## Do Not

- Do not commit credentials or inject them through `EXPO_PUBLIC_*` variables.
- Do not treat screenshot generation as an automatic aesthetic verdict.
- Do not rely only on visible French or English text when a stable `testID` can identify the action.
- Do not auto-run the cross-platform EAS workflow on every commit without an explicit cost/latency decision.
- Do not use an Android or iOS store candidate build as UX-audit evidence until the development/E2E binary has passed the same journey; each platform candidate workflow is an independently approved release operation, not a test harness.
- Do not mutate plans, favorites, purchases, or organizer data in the shell audit. Put destructive scenarios in isolated test-account flows with cleanup.
- Do not run a development-client audit without explicitly passing `APP_ID=com.paceyourself.app.dev`; both production and Dev may be installed on the same phone.
- Do not add an authentication or onboarding bypass to the production app for E2E convenience.

## Gotchas

- The mobile Vitest suite deliberately excludes Expo and React Native runtime behavior. A passing unit suite does not prove navigation, notifications, native billing, safe areas, or accessibility on a device; retain the Maestro and manual checks for those surfaces.
- A clean install uses the real application bootstrap and may create an anonymous Supabase session before password login. The dedicated test account and normal test-data retention process must account for that behavior.
- If the test account has both onboarding tours pending, the shell flow correctly fails because the root tab journey is not yet available. Prepare the account once instead of bypassing the gate.
- Local Windows execution requires Maestro to be available on `PATH` and an Android build to be installed. EAS is the versioned cross-platform target once the account supports hosted Maestro jobs.
- The checked-in EAS workflow is not executable on the project's current Expo plan because hosted Maestro jobs are paid. Keep it as the cross-platform target, or replace it deliberately with another CI runner before calling cloud coverage active.
- Screen recordings may slightly affect emulator timing; the workflow uses one retry, but repeated flakes should be fixed rather than hidden with more retries.
- `number-pad` and `decimal-pad` have no native return key on iOS. Every such field must stay connected to the shared numeric keyboard accessory; a form-level close button is not an equivalent keyboard-dismiss path.
- The login screen must remain scrollable with the keyboard visible and with enlarged Dynamic Type. A static centered form can hide the password, sign-in, or account-creation actions on compact iPhones.
- Login and signup open with a compact header (back blade, brand line, heading) instead of the former brand hero, put Google before the e-mail form and label every field above its input. Check on a 360 x 740 dp Android screen that the e-mail and password fields are visible without scrolling. The `auth-login-email`, `auth-login-password` and `auth-login-submit` ids are unchanged; the back blades are `auth-login-back` and `auth-signup-back`.
- The guest account sheet (`guest-account-sheet`, actions `guest-account-sheet-create`, `-sign-in`, `-later`) replaces the system alert on plan creation. From both a course sheet and the RaceBook « Créer mon plan » card, « Plus tard » and Android back must return to the screen that opened `plan/new`.
- Changing Expo `userInterfaceStyle` is native configuration. Validate the new status-bar contrast in a matching iOS binary; an OTA cannot retrofit the appearance setting to an older runtime.
- R8 minification and resource shrinking apply only to Android release variants. Do not treat a development-client pass as release-optimization evidence, and never use a mapping file from a different AAB to decode a stack trace.
- Expo Doctor reports the deliberate Metro isolation and the separate React 18 web / React 19 mobile installs as monorepo warnings. Investigate new duplicate native-module warnings, but do not remove the mobile-first resolver without revalidating that Metro still resolves React 19 for React Native 0.81.
- Run mobile lint after a clean dependency install when changing its tooling. The legacy Expo ESLint config resolves `eslint-plugin-react-hooks` from the mobile workspace, so that plugin stays an explicit mobile development dependency rather than relying on local hoisting.
- For RaceBook navigation checks, open two different formats successively, then verify the hero arrow, contextual Courses action, and Android hardware back each replace the active route with Courses without revealing the first RaceBook.

## Lot 8 verification scope

The launch-polish audit covers personal-versus-official departure copy, wave selection, compact nutrition chronology, format-sheet action parity, catalog grouping, delayed skeletons, shared toasts, reduced-motion-aware haptics, and root navigation elevation. Native haptics require a runtime `1.1.2` build before device feedback can be validated.


## Mobile presentation

<!-- NEEDS REVIEW: 2026-11-30 — Mes courses calmer cards lot: only the readiness labels and the plan-card actions paragraph were re-checked; the rest of this doc was not re-read. -->

The Google fallback `ActionButton` on login and signup no longer adds its own reduced opacity while loading: the shared disabled (closed-trail) look already signals it. Auth logic is unchanged.

Mobile controls follow the trail-object grammar (`docs/07-design-system/components.md`): one enamel plate (primary action) per screen, closed-trail look for disabled actions, and profile contact buttons now keep a 44-point minimum height.

Forms and headers use the themed trail components: inputs are road-notebook `Field`s (units shown as cotes, searches with `variant="search"`), header and modal icon buttons are `IconAction` watch buttons (`tone="onBrand"` on forest headers) and back buttons are `IconAction variant="back"` sign blades. Parsing, validation and the data written are unchanged.

Plan cards in Mes courses (calmer layout, 2026-11-30) carry one `TrailSignButton` sign (Livret coureur) followed by the plan action as an `ActionButton variant="outline"` (a single full-width sign when the plan has no Livret) and a flat `IconAction` « ⋯ »; recap or edit, share and rename are outline rows of the manage sheet, and deleting from it uses `ActionButton variant="destructive-outline"`. Selectors: `plan-card-more`, `plan-card-racebook`, `plan-card-primary`, `plan-manage-recap` / `plan-manage-edit`, `plan-manage-share`, `plan-manage-rename`, `plan-manage-delete`.

Profile sections are `Card` posters; language and admin access simulation use `TrailTabs`; account deletion is a `destructive` `ActionButton`; the tutorial hides « Précédent » on its first step instead of showing a disabled button.

## Related Docs

- [Mobile App](../01-architecture/mobile-app.md)
- [Add New Mobile Screen](add-new-screen-mobile.md)
- [Ship a Feature](ship-a-feature.md)
- [Auth Flows](../04-auth-and-security/auth-flows.md)
- [Design Tokens](../07-design-system/tokens.md)

Notifications contact and delete: check that the "Nous écrire" card shows in the empty, error and loaded states, that each button opens the right form (bug preselected, feedback preselected, race request), that deleting asks for confirmation, removes the card, and lowers the unread badge when the message was unread, at normal and enlarged text sizes in French and English.

Feedback survey: open a `feedback_survey` message (from its push and from the inbox), check the "Questionnaire" label, that sending without the yes/no answer shows the inline error, that "Oui" leads to the optional review step (the button opens the store page, "Plus tard" closes it) and "Non" leads straight to the thank-you, that reopening the message shows the thank-you instead of the form, and that the text fields stay usable with the keyboard open, at normal and enlarged text sizes in French and English.

Bottom tabs: only Courses, Mes courses and Profil may appear. Open a followed shared plan and go back, then check that no extra tab (such as `plan/followed/[id]`) shows in the bar, in French and English.

Phone review of PR #950 (2026-11-29): the Material tab shows the organizer's notes before the affiliate card (always last) and the plan offer is hidden during the « Sac prêt ! » celebration; the Terms of Use label carries « (EULA) » on iOS only (`resolveTermsOfUseLabel`); the Livret supporter share message names the event then the format in brackets when it adds something (`resolveShareRaceLabel`); the sign-up and sign-in fields use example placeholders (`auth.firstNamePlaceholder`, `auth.emailPlaceholder`).
