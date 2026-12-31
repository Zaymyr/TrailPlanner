---
title: Geocoding
scope: integration
last_verified: 2026-12-17
# « Près de moi » catalogue search (2026-12-27): `GET /api/location-search?kind=town` returns towns only, from the official French commune register plus Photon for the neighbouring countries; the haversine helper moved to `lib/geo-distance.ts`.
# Organizer field search (2026-12-17): the organizer dashboard gains « Rechercher un paramètre » (button atop the section navigation, Ctrl+K / ⌘K, the shared CommandPalette) that opens the right tab and module after the usual background save, then scrolls to, focuses and highlights the field; editor field wrappers carry `data-organizer-field` anchors (dashboard/field-anchor.ts, field-search-index.ts, field-search-reveal.ts); no data, table, RLS or contract change.
# Livret supporter note (2026-11-16): the public name of the supporter_guide surface is now "Livret supporter" (formerly "Livret accompagnateur"); comment-only change, no data or contract change.
# Assisted legacy conversion (2026-11-15): proposed locations enter structured objects as manual labels and never invent coordinates.
# Structured runner-info phase (2026-11-15): additive start-area, briefing and key-rule objects coexist with historical strings for old mobile compatibility; equipment control checkpoints and short notes are optional runner guidance.
# Structured bib phase (2026-11-15): required and third-party document kinds are optional JSON lists rendered as runner-facing guidance; historical free text remains visible as conversion source and no persisted runner checklist is introduced.
# Structured access phase (2026-11-15): optional parking and shuttle collections use geocoded locations, bounded notes and edition-day schedules; event inheritance and historical text fallbacks remain intact, while public pages expose summaries only.
# Structured station phase (2026-11-15): optional amenities, supporter access and maximum-stop metadata remain in organizer JSON; runner surfaces prefer them while preserving legacy notes, and planner pauses only warn when they exceed the organizer limit.
# Structured cutoff phase (2026-11-15): optional day offsets make overnight and multi-day aid-station/final cutoffs deterministic; missing offsets preserve the historical clock heuristic, and relay clock columns remain text normalized client-side.
ai_priority: medium
# Organizer UI note (2026-11-13): wider address fields do not change autocomplete, inherited-location behavior, or stored coordinates.
# Information grid note (2026-11-13): location alignment remains independent from the responsive social-link grid.
# Navigation note (2026-11-13): section label wrapping does not alter geocoding.
# Access editor note (2026-11-13): “same place as start” copies the existing structured start location and hides the duplicate finish control; turning it off clears the finish draft for explicit entry.
# Mobile finish note (2026-11-13): inherited location text wraps instead of truncating; stored location data is unchanged.
# Layout polish note (2026-11-13): organizer presentation changes (aid-station detail, format metrics row, media rail visibility, equipment status action) do not alter stored data or contracts.
# Fill-flow note (2026-11-13): organizer form ergonomics (ravito services, Enter-to-add, slot undo, sponsor ordering) do not alter stored data or contracts.
# Organizer UX pass (2026-11-14): format sections nest under the selected format in the left nav, ravito type is Ravito / Base de vie, and equipment uses a top quick-add with per-row Obligatoire switch; no stored data or contract changes.
# Course timeline note (2026-11-14): timeline filters, point markers and cutoff chips in the aid-station editor are presentation-only; stored data and contracts are unchanged.
related_files:
  - apps/mobile/lib/townSearch.ts
  - supabase/migrations/20260910074418_add_normalized_race_event_geography.sql
  - supabase/migrations/20260910082051_backfill_catalog_race_event_geography.sql
  - supabase/migrations/20260910103118_enrich_catalog_through_may_2027.sql
  - supabase/migrations/20260910083131_correct_translantau_country_code.sql
  - supabase/migrations/20261227210000_schedule_event_geography.sql
  - supabase/migrations/20261227210100_locate_reviewed_catalog_events.sql
  - supabase/migrations/20261227230000_fill_missing_event_region_codes.sql
  - apps/web/lib/event-geography.ts
  - apps/web/lib/event-geography.test.ts
  - apps/web/app/api/cron/event-geography/route.ts
  - apps/web/app/api/cron/event-geography/route.test.ts
  - apps/web/app/organizer/_components/dashboard/structured-content-editors.tsx
  - apps/mobile/lib/racebook.ts
  - apps/mobile/lib/fetchWithTimeout.ts
  - apps/web/app/api/location-search/route.ts
  - apps/web/lib/geo-distance.ts
  - apps/web/lib/geo-distance.test.ts
  - apps/web/app/courses/_components/CatalogLocationField.tsx
  - apps/web/app/courses/_components/CatalogLocationField.test.ts
  - apps/web/app/api/location-search/route.test.ts
  - apps/web/lib/location-utils.ts
  - apps/web/app/organizer/_components/dashboard/address-autocomplete-field.tsx
  - apps/web/app/organizer/_components/dashboard/event-format-editors.tsx
  - apps/web/app/organizer/_components/dashboard/detail-editors.tsx
  - apps/web/lib/organizer-dashboard-details.ts
related_tables:
  - race_events
---

# Geocoding

Programme items carry a free-text `location` only (no geocoding) in this first version.

Supporter Guide parsing reuses already-published location labels, coordinates and Maps URLs; it performs no new geocoding request and does not alter provider fallback or attribution.

Bib-pickup locations now use a read-first bold inline address field while remaining fully backed by the same autocomplete, manual fallback, structured coordinates, and Google Maps URL. Keeping every location visible does not change provider calls or stored location objects. Third-party pickup conditions are unrelated text and never enter geocoding.

New organizer formats receive the event's effective location as an inherited default. Choosing a different location remains explicit and continues through the same geocoding contract.

Departure and arrival addresses are now the always-visible essential access fields; map, parking, shuttle, and restriction details are added progressively. Address autocomplete, coordinate persistence, and Maps URL generation are unchanged.

The mobile rolling-deployment fallback reads already geocoded supporter points through RLS and does not invoke geocoding from the runner client.

> Terminologie : les textes français destinés aux utilisateurs emploient **Livret coureur** et les textes anglais **Race Book**. Les identifiants techniques stables — routes, événements analytics, objets de base de données et valeurs historiques — conservent `racebook`.

Organizer form-kit field wrappers keep a uniform control height and show red field errors only after interaction or an attempted save. They do not alter `AddressAutocompleteField`: its label/input association, combobox/listbox keyboard contract, free-text fallback, and structured location write path remain authoritative.

## Purpose

This document describes the web geocoding/autocomplete integration used by the organizer dashboard to enrich location-like fields with optional coordinates and Google Maps links.

Structured restaurant and accommodation cards reuse the organizer address autocomplete and require a geocoded address. Mobile derives a display-only great-circle distance from the best available race start coordinate; it does not claim routing distance. The Maps URL opens the external provider for directions.

Supporter points reuse the same organizer address autocomplete, but their access coordinates are intentionally independent from their course kilometer. A point is publishable only with valid paired coordinates; mobile opens the saved HTTP(S) Maps URL when present and otherwise builds directions from those coordinates. The optional external plan URL is validated separately and is never treated as geocoding input.


The structured-editor SAS summary contains only the format id, wave count, and earliest departure time. It drives the common schedule card above the Organizer tabs and does not alter or duplicate any geocoded start/finish location.

## Key Concepts

- Address autocomplete: server-backed search suggestions for typed addresses/places.
- Geocoded metadata: additive `lat/lng` and Google Maps URL stored next to the existing plain text fields.
- Canonical text field: the existing event/race/bib/access string that still drives publication checks and normal display.
- Runner-facing GPS affordance: coordinates and map links shown on published runner surfaces when geocoding data exists.
- Catalog geography: explicit normalized event columns used for exact city/department/region/country filtering and approximate nearby-city preselection.

## Current Flow

The current organizer flow is:

1. The user types into a route-local `AddressAutocompleteField`.
2. After 3+ characters and a short debounce, the component calls `GET /api/location-search?q=...`.
3. The route queries Photon and OpenStreetMap Nominatim in parallel, server-side, and merges their results.
4. When the field or its parent scope already has coordinates, the component also sends a proximity bias so nearby suggestions rank first.
5. The user can keep typing free text normally; the component keeps the raw input locally and only syncs a manual location object on blur when no autocomplete suggestion was chosen.
6. The selected suggestion keeps the text input filled and also stores a structured location object in `organizer_details`.
7. Published runner surfaces read that structured object to display GPS coordinates and an "Ouvrir dans Google Maps" link for live formats only. The organizer dashboard no longer exposes an internal runner-preview dialog.
8. Bib pickup can repeat this flow for every entry in `bibPickup.locations[]`; each location keeps its own geocoded object and independent dated time slots.
9. The mobile Racebook can reuse every stored Google Maps URL for bib pickup plus start/finish rows.

The web field exposes the suggestion popup as an ARIA combobox/listbox, supports arrow-key navigation, Enter selection and Escape dismissal, and connects its visible label to the input. Bias coordinates participate in the debounced request dependencies so moving to another event or format cannot reuse a query with stale proximity context.

Manual free text is still allowed. In that case the helper stores the label plus a Google Maps search URL, but no coordinates.

The add-format editor can queue a GPX before the format exists, but that upload remains separate from geocoding. Address autocomplete still owns only the canonical location string plus structured metadata. Edition start/end dates come from `race_event_editions`; switching year changes the selected edition and attached `races` rows without changing location ownership or duplicating the event location into format addresses.

Format location follows the same opt-in pattern as its date. `Lieu différent de l'événement` is unchecked by default; when the format is saved, the current event label and structured location are persisted as its publication-ready location snapshot. Enabling it reveals `AddressAutocompleteField`; disabling it restores that event location snapshot.

The format-level `Accès - <format>` context and `Accès différents pour ce format` toggle live in the main module header. The address fields render directly in the module content only when that override is enabled; enabling it starts from the event access value and preserves the same `AddressAutocompleteField` instances, canonical strings, structured start/finish locations, and proximity bias.

## Provider Contract

`apps/web/app/api/location-search/route.ts` currently uses:

- providers: Photon (`photon.komoot.io`, OpenStreetMap data, built for type-ahead: partial words, typos and named places such as a museum or a village hall) and the OpenStreetMap Nominatim search endpoint (strong on exact postal addresses), called in parallel with `Promise.allSettled`; either one failing still returns the other's results, and the route answers 502 only when both fail;
- provider-neutral candidates: Photon's structured parts become a label (named place first, then number and street, postcode and city, country; a town with its county), Photon's own order gives its relevance, and the same place returned by both providers (same normalized label, or under 30 m apart with the same first word) keeps only its best-ranked entry;
- licence: both providers serve OpenStreetMap data (ODbL), so the coordinates may be stored; the suggestion popup shows "Données © OpenStreetMap";
- server-side fetch only;
- per-IP in-memory rate limiting with `checkRateLimit`;
- `Accept-Language` forwarding from the incoming request when available;
- a France-neighbor country filter (`fr`, `mc`, `be`, `ch`, `lu`), sent to Nominatim and applied locally to Photon results (Photon has no country parameter);
- optional `biasLat` / `biasLng` query params to favor suggestions near a known event or format location (also forwarded to Photon as `lat` / `lon`);
- a wider upstream fetch window plus local relevance scoring and deduplication before returning the final shortlist.

### `kind=town` (public catalogue, 2026-12-27)

<!-- NEEDS REVIEW: 2026-12-27 — this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

The « Autour d'une ville » field of `/courses` calls the same route with `kind=town`. Only the providers and the labels change; rate limit, headers and payload are shared.

- France comes from `https://geo.api.gouv.fr/communes` (`boost=population`): every commune, homonyms told apart by department in `subtitle`, five digits searched as a postcode, « St » / « Ste » expanded to « Saint » / « Sainte ».
- Photon adds Belgium, Switzerland, Luxembourg and Monaco, places of type city, town, village or municipality only. When the register is down, Photon's French towns replace it. Each provider has 5 s to answer; the route answers 502 only when both fail.
- Nominatim is never called here: its usage policy excludes type-ahead search, and this field is open to every visitor.
- `label` is the bare town name (it goes into the URL as `lieu`), never an address.

The route returns a narrow payload:

- `label`
- `lat`
- `lng`
- `googleMapsUrl`
- `subtitle`

## Stored Shape

Structured location objects use the organizer-details schema and may appear on:

- `organizer_details.eventLocation`
- `organizer_details.raceLocation`
- `organizer_details.bibPickup.locations[].locationDetails` (with legacy `bibPickup.locationDetails` retained as a fallback)
- `organizer_details.access.startLocation`
- `organizer_details.access.finishLocation`

Each object stores:

- `label`
- `lat`
- `lng`
- `googleMapsUrl`
- `source` = `manual | autocomplete`

## Normalized Catalog Geography

`race_events.location_city`, `location_department`, `location_region`, and `location_country` have stable companion codes. French events use INSEE commune, department and region codes, while `location_country_code` uses ISO alpha-2. `location_latitude` and `location_longitude` store the commune-centre anchor used for approximate nearby-city discovery.

These columns are separate from `organizer_details.eventLocation`: the normalized columns drive catalog filtering, while the JSON object drives labels and external Maps actions. A trusted enrichment may populate both from the same evidence. If the canonical `location` label changes without a matching normalized update, the database trigger clears the normalized fields rather than leave stale filter data.

The initial 2026-09-10 enrichment uses `geo.api.gouv.fr` administrative data and commune-centre coordinates for eight events identified through Search Console. A second catalog-wide pass resolves another 36 French event anchors by exact INSEE code. The organizer-source batch through May 2027 adds Rouffach and Cahors and corrects the existing Volvic anchor, bringing full commune-level coverage to 46 French events. It also normalizes the country of 50 official UTMB international events from their stored official catalog evidence, but leaves ambiguous city/admin/coordinate fields null. Official organizer pages remain authoritative for event identity and multi-city departure-arrival labels.

The public `/courses` search reads only the normalized locality names alongside public format/event location strings. It does not expose or search coordinates, organizer JSON, or stable codes, and it does not turn text matching into a claim of exact geographic containment.

### Daily job: missing coordinates (2026-12-27)

<!-- NEEDS REVIEW: 2026-12-27 — this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

`POST /api/cron/event-geography` (pg_cron `event-geography`, 04:27 UTC, `CRON_SECRET`; manual run in `/admin/system/maintenance`) runs `fillMissingEventGeography` (`apps/web/lib/event-geography.ts`). Before it, only migrations wrote coordinates: a new event, or an event whose label was edited (the trigger clears its geography), stayed without a position. On 2026-12-27, 122 of the 315 upcoming public events had one.

- **Scope**: `race_events` without `location_latitude`, French or without a country code. Foreign events are never touched by the job.
- **Commune to look for** (`getCommuneTarget`): `location_city` plus the department (code, else name). Without a curated city, only two explicit label shapes ending with « France » are read: « …, 58370 Glux-en-Glenne, France » and « Commune, Département[, Région], France ». Anything else is reported, not guessed. A Corsican postcode alone is not enough (20xxx covers 2A and 2B).
- **Match** (`matchCommune`): exact name in the department register of `geo.api.gouv.fr`, ignoring accents, case and punctuation. No match or several matches: nothing is written. The name decides, never the stored `location_city_code` alone: eight rows held a postcode there, and a postcode can be the INSEE code of another commune.
- **Write**: coordinates of the commune centre, the proven INSEE commune code, and the normalized fields still empty. Existing names are kept. The `PATCH` filters on `location`, `location_city` and `location_latitude is null`, so an edit made in the meantime wins. The public catalog cache is refreshed once.
- **Result**: `{ scanned, updated, skipped, unresolved[] }`. `no_exact_locality` and `no_exact_commune` are normal and logged (HTTP 200); `department_unavailable` and `update_failed` answer 502. The next daily run tries again.
- **Events that already have coordinates are never read**, even when another normalized field is empty. `20261227230000_fill_missing_event_region_codes.sql` completed the six region codes missing on 2026-12-27; an import that writes coordinates must also write `location_region_code`.
- **To locate an unresolved event**: put the official commune name in `location_city` (and the department), the job does the rest.

`20261227210100_locate_reviewed_catalog_events.sql` holds the reviewed exceptions: the official commune name of eight French events (resorts, hamlets, unofficial spellings), and the town coordinates of 34 foreign events from GeoNames (geonames.org, CC BY 4.0, matched on country and exact town name). Any public page that shows these positions must credit GeoNames. Multi-commune starts, islands, parks and villages absent from GeoNames stay without coordinates.

## Gotchas

- The location-search route rate limits with the DB-backed `checkRateLimitAsync` (30 requests per minute per IP, in-memory fallback), since the in-memory map is ineffective across serverless instances.
- RaceBook branding may recolor Maps buttons and location icons, but it must not alter stored coordinates, generated Google Maps URLs, deduplication, or location inheritance.
- Layout changes to the format metric fields must leave the canonical location text and structured `raceLocation` update paths unchanged.
- The adjacent GPX RaceBook display switches live in `organizer_details.gpxDisplay`; they must not alter `raceLocation`, access coordinates, or generated Maps URLs.
- Do not use a copied event location to make the UI look like a custom override. Equality with the current event location must still render as inherited, even though the save payload persists the effective location required by catalog publication.
- Do not confuse format-location inheritance with access inheritance. Format access uses its own `access.overrideEnabled` flag and may copy event start/finish access metadata only when the organizer enables a specific access value.
- The same access override gates format-specific runner information on mobile; disabling it preserves both runner text and geocoded access metadata while hiding the runner-info block.
- Do not replace the canonical text fields with geocoded JSON. Publication and normal text display still depend on the string fields.
- Do not use free-text parsing as a fallback for exact catalog geography. A missing normalized field means “not curated yet,” not permission to guess. The daily job reads only the two explicit label shapes above, and only an exact match in the official register is written.
- Do not promote country-level international evidence into a city anchor. Venues, islands, provinces and multi-city races require separate locality verification before nearby-city discovery is enabled.
- Commune-centre coordinates are approximate discovery anchors, not exact start lines, course geometry or routing distances.
- Do not assume every historical organizer row has geocoded metadata or a `bibPickup.locations[]` array; old single-location rows should parse through the legacy fallback without losing their free-text schedule.
- The route relies on the public Photon and Nominatim instances (fair-use limits, no SLA). If usage grows, self-host Photon (one container with the OpenStreetMap extract) before increasing request volume.
- The ranking is still heuristic on top of the two OpenStreetMap providers. It helps French race addresses significantly, but it is not a full postal-address provider with rooftop accuracy guarantees.
- Google Places and Mapbox Search Box were reviewed (2026-11-04) and not adopted: their terms keep returned coordinates temporary (Google: 30-day cache, only `place_id` stored durably; Mapbox Search Box: temporary use unless a sales agreement), while organizer locations are stored. Mapbox permanent geocoding is storable but has no named places.
- Keep the provider call server-side so browser clients do not depend directly on third-party geocoding availability or headers.
- Preserve the combobox roles, active-option relationship and keyboard behavior when changing suggestion rendering; mouse-only autocomplete is not an acceptable fallback.
- Contextual help may replace surrounding explanatory paragraphs in Organizer, but address labels, validation errors, inherited-location values, and the combobox keyboard contract must remain visible and accessible.
- A local draft entry or its cancellation must not create a manual location object, invoke `/api/location-search`, or overwrite a previously saved address. Only the established address field and autosave flow may update canonical text or structured coordinates.
- Google Maps links are generated locally from the selected label/coordinates; the app does not currently call a Google geocoding API.
- In the mobile Racebook access tab, generated start/finish links are exposed through explicit Maps buttons. Equal normalized start and finish address strings render as one location while retaining the first available generated link; the optional organizer-supplied general map remains a separate labeled action.
- Keep the organizer address/editor copy UTF-8 safe. `event-format-editors.tsx` mixes geocoded address controls with accented French labels, so a bad save/import encoding can surface mojibake such as `Ã©` right next to location fields.
- `organizer-dashboard-details.ts` also normalizes unrelated equipment overrides, event website/social URLs (including an HTTPS prefix for otherwise valid domain links), and event emergency-phone display values. It still rejects invalid and non-HTTP(S) links. Preserve those paths without changing any canonical or geocoded location field.

Personal Livret reflection does not geocode runner plan checkpoints or use their products/timing as location data.

## Related Docs

RaceBook demo masking is a whole-format presentation gate only. It preserves normalized coordinates and never triggers geocoding or clears location metadata.

Published RaceBooks copy the already-normalized event, format, service, and supporter coordinates into an immutable snapshot. Mobile never re-geocodes or falls back to draft location rows when a publication omits a location.

- [Web App](../01-architecture/web-app.md)
- [Organizer Race Management](../03-business-rules/organizer-race-management.md)
- [race_events](../02-database/tables/race-events.md)

Compact organizer layout and shared file fields leave address autocomplete, provider attribution and coordinate persistence unchanged.

Placing address autocomplete inside a responsive Organizer field group does not change its combobox contract, provider attribution, bias, or structured coordinate persistence.

Replacing the format-location inheritance checkbox with Modifier/Utiliser l’événement keeps the same address autocomplete and structured location writes.

Shared yes/no presentation does not affect address autocomplete or coordinate persistence.

Compact Access module cards keep the existing address autocomplete and location writes.

## Programme types in the supporter timeline (2026-12-17)

Event `organizer_details.programme[].type` gains `podium` (animation/concert/kids_race/briefing/village/podium/other), accepted by the organizer schema, the programme editor (« Podium »), the assisted import and the supporter-guide payload (`animationType`). In the Livret supporter timeline (web `SupporterGuideView.tsx`, mobile `courses/supporter-guide/[raceId].tsx`), a programme entry is labelled by its own type (Concert, Course enfants, Briefing, Village, Podium, « Programme » for other) instead of a generic « Animation », reminders reuse that label, concerts use a mic icon, and `podium` items use the trophy and sit under the Podiums filter (`guideTimelineKindOf` in `apps/mobile/lib/supporterGuide.ts`). Unknown types fall back to a generic icon and label for older clients. No migration: the type lives in JSON.

GPX download (2026-12-21): `races.organizer_details.gpxDisplay.allowDownload` (default `false`, organizer switch beside the route/profile switches) only adds or removes the public GPX download icon of `/courses/[slug]` and the web Livret (`PublicRaceDetail.gpxDownloadUrl`, `GET /api/race-catalog/[id]/gpx/download`, 404 when not allowed). No schema, RLS, visibility or publication change for this table or flow.

## Organizer accessibility fixes (2026-12-26)

<!-- NEEDS REVIEW: 2026-12-26 — this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

Presentation only (loading and error states, field labels, contrast), see [Organizer Race Management](../03-business-rules/organizer-race-management.md#loading-states-and-field-labels-2026-12-26). No change to this document's subject.

## Organizer mobile header and touch targets (2026-12-26)

<!-- NEEDS REVIEW: 2026-12-26 — this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

Presentation only (text sizes, touch targets, mobile header), see [Organizer Race Management](../03-business-rules/organizer-race-management.md#organizer-mobile-header-and-touch-targets-2026-12-26). No change to this document's subject.

## Shared distance helper (2026-12-28)

<!-- NEEDS REVIEW: 2026-12-28 — this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

The haversine formula of `apps/web/lib/geo-distance.ts` now lives in `packages/shared/src/geo-distance.ts`; the web file re-exports it. No geocoding call was added: the mobile app reads the stored event positions.

## Town search in the mobile app (2026-12-29)

<!-- NEEDS REVIEW: 2026-12-29 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

The Courses tab calls the same `kind=town` contract through `apps/mobile/lib/townSearch.ts`. The town and its coordinates stay on the device: they reach neither the account nor PostHog. A change of `label`, `subtitle`, `lat` or `lng` in the response breaks installed apps.

## Event cover image formats and layout (2026-12-31)

<!-- NEEDS REVIEW: 2026-12-31 — only this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

The organizer event cover accepts PNG, JPEG, WebP and AVIF and its preview is stacked in the side rail, see [Organizer Race Management](../03-business-rules/organizer-race-management.md). No change to this document's subject.
