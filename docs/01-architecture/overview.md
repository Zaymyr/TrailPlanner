---
# RaceBook request short links (2026-12-28): `apps/web/next.config.mjs` gains the temporary redirects `/livret` and `/livret/:slug`; see web-app.md. No package or architecture change.
# App Store languages (2026-12-28): `app.config.ts` declares `CFBundleLocalizations: ['fr', 'en']` so the App Store lists French as well as English, and the store marketing version moves to `1.1.4`; runtime `1.1.2` unchanged, a new iOS binary is required.
title: Architecture Overview
scope: architecture
last_verified: 2026-12-17
# Mobile session replay (2026-12-17): PostHog session replay on iOS/Android through the native `posthog-react-native-session-replay` 1.6.0 module (matches posthog-react-native 4.45); `lib/posthogSessionReplay.ts` enables it only when that module is linked, so the OTA bundle stays inert on older binaries; text inputs, images and WebViews masked, the profile birth date wrapped in `PostHogMaskView`. Needs a new native binary, no runtime bump.
ai_priority: high
related_files:
  - package.json
  - turbo.json
  - apps/web/package.json
  - apps/mobile/package.json
  - apps/web/next.config.mjs
  - apps/mobile/app.config.ts
  - apps/mobile/plugins/withOptionalScreenFeatures.js
  - apps/mobile/eas.json
  - vercel.json
related_tables: []
---

# Architecture Overview

Supporter Guide v1 adds one shared typed payload in `packages/shared`, a publication-only web aggregator/API, a `noindex` mobile-first web route, and a matching Expo route. The web workspace adds `qrcode` solely for on-demand organizer QR SVG generation; this does not change the platform or runtime architecture.

The shared-plan follow flow spans the existing boundaries: Next.js authenticates and service-mediates follow membership, Supabase stores `plan_share_follows`, Expo handles universal links and native crew UI, and `@trailplanner/shared` contains only pure tracking calculations. No app imports implementation code from another app.

## Purpose

This document gives the high-level map of the Pace Yourself monorepo. Use it to understand the app boundaries before changing code, migrations, or shared packages.

## Key Concepts

- Monorepo: one repository with web, mobile, and package workspaces.
- Web app: Next.js application deployed with Vercel settings.
- Published mobile RaceBook reads are consolidated behind Vercel API routes so shared edge caching absorbs repeated consultation traffic; organizer previews remain private.
- Mobile app: Expo Router application built through EAS profiles.
- Backend: Supabase Auth, Postgres, Storage, Edge Functions, and pg_cron.
- Shared logic: local packages used by both app surfaces where possible.

## Stack Summary

Pace Yourself uses npm workspaces declared in `package.json` and pins npm 10.9.2 through `packageManager` so Turbo can resolve the workspace graph consistently in CI. The workspace roots are:

- `apps/web`
- `apps/mobile`
- `packages/*`

Turbo is configured in `turbo.json` with `build`, `dev`, `typecheck`, `lint`, and `test` tasks. Build outputs include `.next/**` and `dist/**`.

The root scripts expose reproducible quality gates: `docs:check` enforces documentation relationships, `test:web` runs the complete web Vitest suite, `verify:web` adds lint, typecheck and the production web build, and `verify` runs the monorepo lint/typecheck/test/build graph.

The web app is a Next.js 14 app:

- Source: `apps/web`
- Config: `apps/web/next.config.mjs` (on Vercel, `VERCEL=1`, `next build` skips its type check; GitHub CI runs `npm run typecheck`)
- Framework dependency: `next ^14.2.5`
- React dependency: `react ^18.3.1`
- Supabase dependencies: `@supabase/supabase-js ^2.45.4`, `@supabase/ssr ^0.5.0`
- Analytics dependencies: `posthog-js`, `posthog-node`, `@vercel/analytics`, `@vercel/speed-insights`
- Admin 3D mapping: `mapbox-gl ^3.34.1`, loaded only by the protected video-generator route; existing Leaflet surfaces remain separate.
- Admin 3D component tests: `@testing-library/react`, `@testing-library/user-event`, `@testing-library/dom`, and `jsdom` are development-only dependencies used for the video-generator controls and mocked Mapbox lifecycle; they are not shipped as runtime mapping code.
- Admin video export: `mediabunny 1.61.6` (MP4 muxing with WebCodecs H.264/AAC) and `html-to-image ^1.11.13` (overlay capture), both loaded only by the protected video-generator route.
- Admin video narration: `@anthropic-ai/sdk ^1.4.0`, imported only by the server route that writes the reel script; the ElevenLabs voice-over uses `fetch` without an SDK.
- Resumable browser uploads: `tus-js-client ^4.3.1` for large temporary Organizer import documents sent directly to Supabase Storage.
- Server PDF generation: `pdf-lib ^1.17.1` for automatic organizer invoices; it is not imported into client components.
- Server image normalization: `sharp ^0.34.5` converts organizer and product uploads to bounded WebP assets before Supabase Storage receives them.
- Browser journey testing: `@playwright/test` is a development-only web dependency; the organizer payment journey is opt-in and guarded to Stripe test sessions.
- Route headers: `apps/web/next.config.mjs` emits `Content-Language: en` for the server-rendered `/en/*` subtree without making the root layout request-dynamic.

The mobile app is an Expo Router app:

- Source: `apps/mobile`
- Config: `apps/mobile/app.config.ts`
- EAS profiles: `apps/mobile/eas.json`
- Expo SDK: `expo ~54.0.37`
- React Native: `react-native 0.81.5`
- Android compile/target SDK: Android 16 / API 36 through the Expo SDK 54 defaults
- Android release optimization: `expo-build-properties ~1.0.10` enables R8 code minification and resource shrinking; development/debug variants remain unobfuscated
- React: `react 19.1.0`
- Supabase dependency: `@supabase/supabase-js ^2.45.4`
- Mobile lint: Expo's ESLint configuration through `npm run lint -w @trailplanner/mobile`.
- Mobile unit tests: Node-only Vitest tests for pure scheduling and RaceBook normalization through `npm run test -w @trailplanner/mobile`; native behavior stays in Maestro/device validation.
- Apple auth nonce helper: `expo-crypto ~15.0.8`
- Native billing dependency: `react-native-purchases ^9.15.1`
- Native analytics dependency: `posthog-react-native ^4.45.0`
- Native date dependency: `@react-native-community/datetimepicker 8.4.4`; date UI requires a rebuilt EAS binary and cannot be added to an existing runtime by OTA alone.
- Google native sign-in stays Android-only; iOS uses browser OAuth and does not register the Google Sign-In Expo config plugin.
- The portrait orientation lock stays app-wide, but the local `withOptionalScreenFeatures` config plugin declares `android.hardware.screen.portrait` as `required="false"` so Google Play does not exclude tablets, desktop and XR devices; manifest changes need a new Android binary.

## Monorepo Structure

```text
apps/
  web/          Next.js app, API routes, web planner, admin, auth/session routes.
  mobile/       Expo Router app, mobile onboarding, catalog, plan and push flows.
packages/
  design-system/ Shared tokens, fonts, and signature icons.
  shared/        Shared alert scheduling and plan utility logic.
  tanstack-react-query/ Local package shim for React Query imports.
  fuel-planner/  Fuel plan computation source used as a local logic module.
supabase/
  migrations/    SQL migrations and pg_cron setup.
  functions/     Supabase Edge Functions for push registration/reminders.
  tests/         Manual SQL RLS checks.
docs/
  _archive/      Previous docs moved unchanged.
```

## Deployment Topology

The web app is configured for Vercel in `vercel.json`. It declares:

- `framework: "nextjs"`
- `buildCommand: "npm run build"`
- `installCommand: "npm install --workspace @trailplanner/web --legacy-peer-deps --prefer-offline --no-audit --no-fund"`, which installs only the web workspace dependency graph, preserves Vercel's restored `node_modules` cache, and avoids unrelated Expo/mobile packages and install-time audit requests
- `outputDirectory: ".next"`
- `regions: ["cdg1"]`, so functions run in Paris next to the Supabase `eu-west-3` database (see `infrastructure.md` for the Fluid compute budget rationale)
- Git deployments disabled for every branch (`git.deploymentEnabled: false`): PR Previews are built by the `preview` job of `.github/workflows/web-ci.yml` and uploaded prebuilt; an ignored-build fallback (only used if Git deployments are re-enabled) skips `dependabot/**` and commits where `apps/web`, shared packages, workspace manifests, the lockfile, Turbo configuration, and Vercel configuration are unchanged. Production is deployed by `.github/workflows/release.yml` after the merged migrations (see [Release Flow](../06-workflows/release-flow.md))
- permanent redirects from `www.pace-yourself.com`, `trailplanner.app`, and `trail-planner.vercel.app` to `https://pace-yourself.com/:path*`
- no crons: no Vercel Cron call was observed in production from 2026-11-17 to 2026-11-21, so every scheduled web task runs on pg_cron + pg_net (demo refresh since 2026-11-21; daily RevenueCat reconciliation and reviewed Trace de Trail catalog enrichment since 2026-11-23, see `infrastructure.md`). The Trace de Trail job calls the separately authenticated internal import service and allowlists ten reviewed 2027 formats (Trace des Maquisards and Trail de la Galinette)

The mobile app is configured for EAS in `apps/mobile/eas.json`:

- `development`: internal distribution with `developmentClient: true`; `APP_VARIANT=development` resolves the distinct `Pace Yourself Dev` name and `com.paceyourself.app.dev` Android/iOS identifier
- `preview`: internal distribution, Android APK, iOS Release build
- `e2e-test`: Android APK and iOS Simulator binaries for the authenticated Maestro UX audit
- `production`: Android app bundle, iOS Release build, remote app version source
- Android production submission: completed release to the Google Play `production` track
- Store-candidate submission: Android internal-track draft plus iOS App Store Connect/TestFlight upload

The current store marketing version is `1.1.4` and the compatible EAS Update runtime stays `1.1.2`. Production Android and iOS build 18 embed that runtime. Remote versioning automatically advances developer-facing build identifiers; a new App Store version train still requires an explicit `version` change and a rebuilt IPA.

The mobile manifest also advertises the latest installable iOS native build and its HTTPS installation destination, which defaults to the public App Store listing. The tab shell compares that marker with the installed `CFBundleVersion` and shows a bounded update toast only to older production iOS builds. An explicitly approved production OTA may target one compatible legacy iOS runtime so the older binary can receive this JavaScript-only prompt without another native build.

`apps/mobile/.eas/workflows/mobile-ux-audit.yml` is the versioned cross-platform quality-gate target. It builds the `e2e-test` binaries and runs the same Maestro journey against Android and iOS, with recordings and screenshot artifacts for human visual review. Its hosted Maestro jobs require a compatible paid Expo plan; the current project plan supports keeping and reviewing the configuration but rejects execution of those jobs.

Android and iOS store candidates have separate manual EAS workflows. An operator dispatches only the required platform from remote `main`, then grants that workflow's approval before its build and candidate submission consume capacity. Public Android rollout is a separate protected GitHub dispatch that validates the approved commit and EAS build metadata; iOS public review and release remain controlled in App Store Connect.

Android store candidates are release variants optimized by R8. Validate the optimized binary on the internal track before production promotion and retain the exact build's `mapping.txt` for native crash deobfuscation.

Supabase provides:

- Auth sessions used by both web and mobile.
- Postgres tables described in [../02-database/schema-overview.md](../02-database/schema-overview.md).
- Storage buckets for GPX files and public images.
- Edge Functions for push registration and scheduled push reminders.
- pg_cron scheduling for daily push reminders.

## High-Level Data Flow

```mermaid
flowchart LR
  Web[Next.js web app] --> WebAPI[Next.js API routes]
  Mobile[Expo mobile app] --> WebAPI
  Mobile --> SupabaseAuth[Supabase Auth]
  Web --> SupabaseAuth
  WebAPI --> SupabaseRest[Supabase PostgREST]
  WebAPI --> SupabaseStorage[Supabase Storage]
  WebAPI --> Stripe[Stripe API]
  Mobile --> RevenueCat[RevenueCat SDK]
  WebAPI --> RevenueCatAPI[RevenueCat API]
  SupabaseCron[pg_cron] --> EdgePush[push-reminders Edge Function]
  EdgePush --> ExpoPush[Expo Push API]
  EdgePush --> SupabaseRest
  SupabaseAuth --> Postgres[(Postgres)]
  SupabaseRest --> Postgres
  SupabaseStorage --> GPX[(race-gpx / plan-gpx / images)]
```

## Source of Truth Order

When docs and code disagree, use this order:

1. Current code and migrations in this branch.
2. Supabase migrations over archived schema references.
3. Archived docs only as historical context.
4. Maintainer confirmation for code paths that reference schema not created by migrations in this repo.

## Gotchas

- `apps/web/next.config.mjs` also exports `temporaryPathRedirects` (bare `/en` to `/`, 307).
- `apps/web/next.config.mjs` also owns the static legacy/blog path redirects (`staticPathRedirects`); there is no `middleware.ts`. Keep that list identical to `lib/legacy-redirects.ts` and `lib/blog/redirects.ts`, which `redirect-integrity.test.ts` enforces.
- `apps/web/next.config.mjs` owns browser security headers as well as package transpilation and route language. Keep the CSP in report-only mode until production reports confirm every required Stripe, Supabase, analytics and image origin. Every route sends `X-Frame-Options: DENY` except `/embed/*` (third-party widgets such as the carb calculator), selected by the `/((?!embed/).*)` header source.

- `docs/_archive/db/schema.sql` is not the current schema source of truth. It still uses old `race_catalog` names.
- Several code paths reference `race_events` and newer race columns that are not fully backed by visible migrations in this repo. Those are documented with conflict markers in database docs.
- The mobile app is configured for a development client profile; avoid documenting Expo Go as the primary dev path unless the feature being tested has no native dependency.
- Start local Expo sessions for the installed development client with `APP_VARIANT=development`; otherwise local config resolves the production name and application identifier even though the EAS development binary was built as `com.paceyourself.app.dev`.
- Maestro is external test tooling and is not bundled into the application. Local runs require its CLI on `PATH`; the EAS workflow provides the cloud runner.
- Production Android and iOS build 18 use EAS Update runtime `1.1.2`. Normal production OTAs target that runtime only. The protected workflow may additionally target one explicitly supplied legacy iOS runtime when the same JavaScript is verified against its native bridge; all other older installs stay in their prior compatibility groups.
- R8 minification is native release configuration, not an OTA change. A mapping file is valid only for the AAB that generated it.
- Vercel's ignored-build command must include every root or shared-package input consumed by `apps/web`; otherwise an affected web deployment can be skipped.
- Dependabot branches deliberately do not create Vercel deployments. GitHub CI validates them before batching, and the merge commit on `main` remains the production release trigger through `release.yml`.
- Keep the Vercel install command scoped to `@trailplanner/web`. An unscoped npm install from `apps/web` still resolves the monorepo root and installs unrelated mobile dependencies, increasing preview build time.
- Keep large Organizer document uploads on the direct Storage TUS path; routing them through the Next.js deployment would reintroduce platform body-size limits.
- Keep Mapbox GL JS route-local to `/admin/video-generator`; importing it into shared/public layouts would add WebGL and provider code to unrelated pages.
- Keep jsdom opt-in at the individual browser-component test boundary. Pure route processing, camera math, and timeline-controller tests should remain in Vitest's faster Node environment.
- `npm run verify` is the local/CI contract. Keep app-level scripts wired into Turbo instead of maintaining a separate undocumented command sequence.
- Mobile lint plugins required by `eslint-config-expo` must be declared directly in the mobile workspace when the legacy ESLint resolver loads them from `apps/mobile`; a locally hoisted transitive plugin is not evidence that the clean CI install can resolve it.

## Mobile launch polish

The mobile client now uses `expo-haptics` for optional reduced-motion-aware feedback and runtime `1.1.2` to keep OTA/native compatibility explicit. This does not change the web or Supabase service boundaries.

## Related Docs

- [Web App](web-app.md)
- [Mobile App](mobile-app.md)
- [Packages](packages.md)
- [Infrastructure](infrastructure.md)
- [Schema Overview](../02-database/schema-overview.md)
- [Supabase Edge Functions](../05-integrations/supabase-edge-functions.md)

Background reel renders run outside Vercel, in a Google Cloud Run job (`apps/video-render-worker`, headless Chrome, deployed by GitHub Actions through Workload Identity Federation); see [Google Cloud Background Reel Render](../05-integrations/google-cloud-video-render.md). The web app adds `@mediabunny/aac-encoder` for AAC export where the browser lacks an encoder, and allows `https://storage.googleapis.com` in the report-only CSP.

The web server now explicitly serves `/.well-known/apple-app-site-association` as `application/json`; the checked-in association placeholders still require production identifiers before universal links can be enabled.

Blog runtime bundling (2026-11-23): `next.config.mjs` now traces `content/blog/**` into every web function (see web-app.md « Blog content bundling »). No architecture change.

Catalogue slug redirects (2026-11-23): `next.config.mjs` gained `catalogSlugRedirects` (permanent, dynamic catalogue targets); see web-app.md.

Catalogue slug redirects (2026-11-23, follow-up): two retired format slugs added to `catalogSlugRedirects`; no architecture change.
