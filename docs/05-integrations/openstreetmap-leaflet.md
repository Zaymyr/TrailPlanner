---
title: OpenStreetMap and Leaflet
scope: integration
last_verified: 2026-12-17
# Consent popup (2026-12-17): the root layout gains the e-mail consent dialog; no map, tile or Leaflet change.
ai_priority: medium
# Organizer UI note (2026-11-13): the GPX map uses the 300px contextual rail on wide screens and follows the form below the breakpoint; map loading is unchanged.
# Loading note (2026-11-13): organizer sidecar skeletons avoid presenting an empty map state while data loads.
# Header note (2026-11-13): section icons and contour watermark do not alter Leaflet rendering.
# Mobile course note (2026-11-13): collapsing the media surface delays only its display, not Leaflet data loading.
# Mobile finish note (2026-11-13): the collapsed media summary is the explicit entry point to the organizer map below 900px.
# Layout polish note (2026-11-13): organizer presentation changes (aid-station detail, format metrics row, media rail visibility, equipment status action) do not alter stored data or contracts.
# Fill-flow note (2026-11-13): organizer form ergonomics (ravito services, Enter-to-add, slot undo, sponsor ordering) do not alter stored data or contracts.
related_files:
  - apps/web/package.json
  - apps/web/app/layout.tsx
  - apps/web/components/gpx/GpxRouteMap.tsx
  - apps/web/components/gpx/GpxRouteMapClient.tsx
  - apps/web/app/organizer/_components/dashboard/event-format-editors.tsx
  - apps/web/app/courses/_components/RaceRouteExplorer.tsx
  - apps/mobile/components/race/RacebookLeafletMap.tsx
  - apps/mobile/components/catalog/CatalogMapView.tsx
  - apps/mobile/lib/catalogMapHtml.ts
  - apps/mobile/lib/catalogMap.ts
  - apps/mobile/lib/racebookCourseVisuals.ts
related_tables: []
---

# OpenStreetMap and Leaflet

The Supporter Guide v1 renders published directions links and does not add a Leaflet map or new geocoding provider. The web-only QR dependency does not change OpenStreetMap attribution or map behavior.

The workspace dependency update for shared plan-tracking code does not change Leaflet, OpenStreetMap tiles, attribution, caching or map delivery.
Removing the global historical-trial overlay does not change Leaflet loading, attribution, tile providers or map layout contracts.

The add-format flow no longer carries over the active format's GPX or map state. Map rendering and Leaflet loading remain unchanged and begin only from an explicitly selected GPX.

Moving the format editor to a single column and labelling the ravito `Détails` control changes authoring presentation only. Route/profile maps still mount from the same explicit GPX preview data.

> Terminologie : les textes français destinés aux utilisateurs emploient **Livret coureur** et les textes anglais **Race Book**. Les identifiants techniques stables — routes, événements analytics, objets de base de données et valeurs historiques — conservent `racebook`.

The form-kit migration of ravito controls (shared selects, local draft/undo interactions, and compact mobile cards) changes neither GPX parsing nor the route-preview payload. Adding, cancelling, or undoing a ravito remains outside Leaflet until the existing organizer save path has persisted the station collection.

## Purpose

This document records the lightweight mapping setup used for organizer GPX route previews in the web app.

## Stack

- `leaflet` provides the interactive map runtime.
- `react-leaflet` provides the React bindings and must stay on the React 18-compatible 4.x line while `apps/web` is still on React 18.
- The current web dependency audit retains that 4.x map binding; `tus-js-client`, the server-only `pdf-lib` invoice renderer, and server-only `sharp` image normalization are isolated from the GPX map runtime.
- `leaflet/dist/leaflet.css` is loaded from `apps/web/app/layout.tsx`; the same static root layout also supplies default social metadata without introducing request-bound rendering, and omits the retired trial-welcome overlay without affecting map initialization.
- Base tiles come from `https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png`.

## Current Usage

The admin-only `/admin/video-generator` is deliberately not a Leaflet extension: it uses Mapbox GL JS for satellite imagery, raster DEM terrain, a deterministic FreeCamera route animation, and real 9:16/16:9 preview dimensions. Its Testing Library/jsdom dependencies are test-only, and its server-only `@anthropic-ai/sdk` narration dependency never reaches map code; its MP4 export libraries (`mediabunny`, `html-to-image`) are loaded only by that admin route. This does not replace or modify any Leaflet surface documented below.

`apps/web/components/gpx/GpxRouteMap.tsx` is the reusable wrapper for organizer-facing GPX route maps.

It:

- renders client-side only with `next/dynamic` and `ssr: false`;
- receives parsed GPX points and optional detected aid stations;
- fits the viewport to the route bounds;
- shows the route polyline plus start, finish, and ravito markers;
- is used by the organizer format editor GPX panel for the selected canonical edition; replacing the GPX preserves its `edition_id`/year and synchronizes adjacent course metrics without changing edition dates.
- remains visible in the always-expanded `Course` editor even though the separate organizer-side runner preview has been removed.
- is independent from the format-location override; inheriting the event address does not change the uploaded GPX route or map bounds.
- remains independent when the effective inherited event address is persisted on format save for publication readiness.
- is also independent from the consolidated `Nom du format` input; synchronizing `name` and `series_name` changes only format identity text, not GPX geometry.
- is independent from event-level website, Instagram, and Facebook fields rendered by the same Organizer information component.
- on the public `/courses/[slug]` page, `apps/web/app/courses/_components/RaceRouteExplorer.tsx` wraps `GpxRouteMap` and forces `interactive={false}` until the runner taps "Explorer la carte", so pan/zoom gestures never capture mobile scroll.

The mobile RaceBook embeds its existing Leaflet WebView through `RacebookLeafletMap.tsx`. The published edition accent may override only the route polyline after strict `#RRGGBB` validation; invalid or omitted route colors fall back to the shared alpine blue `#3F6F8F`. Tiles, map controls, and semantic markers remain application-owned. In the Trace tab the inline map is a still preview (`interactive={false}`): its WebView sits under `pointerEvents="none"` and Leaflet dragging/zoom are off, so a vertical drag scrolls the page instead of panning the map, and a tap on the preview (transparent overlay, labelled with the expand action) opens the full-screen map. Only the full-screen map keeps pan/zoom and the aid-station popups, and it adds a native-styled Leaflet recentre control that refits the route bounds after a pan. Published ravitos are projected from cumulative kilometer onto the measured route, rendered as compact application-owned point markers without permanent names, and expose escaped DOM-built details in a Leaflet popup after selection. Each visual point is paired with a transparent 44-pixel Leaflet hit target so it remains easy to select without enlarging the marker. Its popup gives cumulative distance and D+ first-class statistic blocks, using organizer cumulative elevation when available and measured GPX progress as fallback. Stations beyond the measured route extent are omitted rather than clamped to the finish. The fullscreen map keeps a native safe-area-aware close bar outside the WebView so system cutouts and map gestures cannot make dismissal unreachable.

The shared `racebookCourseVisuals` helper also interpolates the mobile elevation-profile cursor and its below-chart measured cumulative D+/D- readout. Entering the narrow snap radius of a projected ravito swaps that readout for station details while keeping cumulative distance and D+ visually prominent. This native SVG interaction is independent from Leaflet, but it must keep the same bounded-distance rule so neither visual implies geometry beyond the supplied GPX.

The per-format `gpxDisplay.showRoute` preference may omit this mobile map from the RaceBook. It does not prevent the Organizer Leaflet preview from rendering, because that preview validates the uploaded source independently from runner presentation.

## Gotchas

- Keep the map client-only. `react-leaflet` should not be rendered through SSR.
- Keep the root layout static when changing unrelated metadata; request-bound root APIs would also make map-owning public routes dynamic.
- Do not upgrade `react-leaflet` to v5 in this app until the web runtime upgrades to React 19; v5 crashes the current GPX organizer map on mount under React 18.
- Preserve OpenStreetMap attribution when changing the tile layer.
- Avoid passing extremely dense GPX point sets without considering render cost; reuse the existing dashboard GPX preview payload when possible.
- Keep the route preview and visible distance/D+/D- fields on the same normalized GPX response so the map/profile cannot describe a different import than the form.
- The Organizer may move map-layout guidance behind hover/focus contextual help, but GPX availability, parse failures, and the rendered route state remain visible without hover.
- If a future 2D screen needs editing or ordinary basemap controls, extend the shared Leaflet component. The separate Mapbox stack is justified only by the admin viewer's real 3D terrain and programmable-camera requirements.
- Keep the Phase 2 animation engine, progressive Mapbox line gradient, and FreeCamera controls inside the admin viewer; none of them should become a dependency of public or Organizer Leaflet maps.
- Never interpolate an unvalidated organizer color into the mobile WebView HTML.
- Keep organizer-authored station names, services, cutoffs, and notes out of raw HTML interpolation; construct popup content with DOM text nodes and preserve accessible marker labels.
- Do not interpret a hidden RaceBook route as permission to delete or stop validating the GPX geometry.
- Keep upload transport dependencies out of the map chunk; Organizer module code-splitting should not make TUS part of a route-preview load.
- Do not let a transient local ravito draft or a pending six-second deletion alter map markers, bounds, profile values, or the source GPX. The preview must continue to reflect the established station collection data flow.

## Related Docs

- [Web App](../01-architecture/web-app.md)
- [GPX Import](../03-business-rules/gpx-import.md)
- [Organizer Race Management](../03-business-rules/organizer-race-management.md)
- [Mapbox 3D Admin Course Viewer](mapbox-3d.md)

The web package now also depends on `@mediabunny/aac-encoder` for the admin reel export; this integration is unaffected.

RaceBook polish (2026-11-09): the runner hero keeps the format/event thumbnail but renders it blurred (`blurRadius` 24) under a 90% organizer-primary veil, so no artwork text is readable behind the identity, omits the default `Solo` participation label, appends a `J-N`/`Aujourd'hui` countdown to the date line (hidden after race day), and moves its expanded block up with the collapse so titles never overlap and metrics are never clipped. Runner wording was simplified (`Où encourager`, `Barrière horaire`, `Sac d'allègement`, `Nourriture`, `Relais {n}`, weather-alert and partial-route sentences). Access transport notes turn pasted URLs into labelled buttons (`Réserver ma navette` / `Ouvrir le lien`) and bib pickup addresses without an organizer maps link fall back to a Google Maps search (`lib/racebookTextLinks.ts`). Profile cumulative tiles show `—` until the runner touches the curve. This is runner presentation only: no row, contract or tracking of this domain changes.

Organizer form compaction and file-field harmonization do not change Leaflet rendering, GPX geometry or OpenStreetMap attribution.

Organizer field-group presentation does not change Leaflet rendering, GPX geometry, or attribution.

The route map is now a compact preview in the Trace rail; its Leaflet component, geometry, and attribution contract remain unchanged.

Switch-row normalization around route visibility does not change Leaflet rendering or GPX geometry.

The Organizer course timeline uses persisted kilometers and existing GPX-derived station values only; it does not alter Leaflet geometry or map attribution.

Organizer finishing styles do not change Leaflet rendering or attribution.

GPX download (2026-12-21): `races.organizer_details.gpxDisplay.allowDownload` (default `false`, organizer switch beside the route/profile switches) only adds or removes the public GPX download icon of `/courses/[slug]` and the web Livret (`PublicRaceDetail.gpxDownloadUrl`, `GET /api/race-catalog/[id]/gpx/download`, 404 when not allowed). No schema, RLS, visibility or publication change for this table or flow.

## Organizer format editor (2026-12-26)

<!-- NEEDS REVIEW: 2026-12-26 — this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

Only the format date field and text sizes changed in the format editor, not the map, see [Organizer Race Management](../03-business-rules/organizer-race-management.md#organizer-mobile-header-and-touch-targets-2026-12-26).

## Mobile map credit (2026-12-28)

<!-- NEEDS REVIEW: 2026-12-28 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

Every map drawn by `RacebookLeafletMap.tsx` (inline preview and full screen) shows the linked « © OpenStreetMap » credit required by the tile licence. The link opens in the device browser through `onShouldStartLoadWithRequest`; it never replaces the map inside the WebView. Do not turn the credit off: the control is added with `prefix: false`, so only OpenStreetMap is named.

## Mobile Courses map (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

`CatalogMapView.tsx` draws the Courses map in a WebView with Leaflet 1.9.4 (same SRI hashes as the RaceBook map).

- Tiles use `https://tile.openstreetmap.org/{z}/{x}/{y}.png`, without the old `{s}` subdomains, and the WebView sends its own `userAgent` (`PaceYourself-App/…` with the site address). The [tile usage policy](https://operations.osmfoundation.org/policies/tiles/) asks a native app for a distinct User-Agent and no `Referer`. `RacebookLeafletMap.tsx` still sends the default WebView identity: align it if its tiles are ever refused.
- The credits « © OpenStreetMap · geo.api.gouv.fr · GeoNames (CC BY 4.0) » sit at the top right, away from the cards and the « Liste » button. They open in the browser; every other navigation is refused.
- Texts reach the page as escaped JSON (`toScriptJson`) and are written with `textContent` or `aria-label`.
- Grouping and framing come from `packages/shared/src/catalog-map.ts`, shared with `CatalogMapClient.tsx` and imported in the app through `apps/mobile/lib/catalogMapShared.ts`.

## Event cover image formats and layout (2026-12-31)

<!-- NEEDS REVIEW: 2026-12-31 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

The organizer event cover accepts PNG, JPEG, WebP and AVIF and its preview is stacked in the side rail, see [Organizer Race Management](../03-business-rules/organizer-race-management.md). No change to this document's subject.
