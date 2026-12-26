---
title: Design Tokens
scope: design-system
last_verified: 2026-12-13
# Catalogue animations (2026-12-13): app/globals.css adds catalog-card-in, catalog-check-draw and catalog-sheet-in for the /settings product catalogue; disabled under prefers-reduced-motion. No token change.
# Journey animations (2026-12-08): app/globals.css adds the journey-* animation classes (step-in, grow, pop, pulse, runner, trail-dash) of the planner estimate thread; they use the brand token and are disabled under prefers-reduced-motion. No token change.
ai_priority: medium
related_files:
  - packages/design-system/src/tokens/colors.ts
  - packages/design-system/src/tokens/typography.ts
  - packages/design-system/src/tokens/spacing.ts
  - packages/design-system/src/tokens/radius.ts
  - packages/design-system/src/tokens/shadows.ts
  - packages/design-system/src/tokens/mobile-components.ts
  - packages/design-system/src/fonts/index.ts
  - packages/design-system/src/branding.ts
  - apps/web/tailwind.config.ts
  - apps/web/app/globals.css
  - apps/mobile/constants/colors.ts
related_tables: []
---

# Design Tokens

`colors.formats` (2026-11-15) is a 6-colour categorical palette identifying the formats of one event in the Supporter Guide (#2B6CB0, #C05621, #6B46C1, #0F766E, #B83280, #8C6A1A). Assigned by increasing distance; white icons stay readable on each (contrast ≥ 4.5:1); distinct from the brand forest, the semantic statuses and the live amber. Never use it for status or organizer branding.

## Purpose

This document records the shared design tokens exported by `@pace-yourself/design-system` and how the web app consumes them.

## Key Concepts

- Token: named design value exported from a package.
- Tailwind bridge: web Tailwind config maps tokens into utility scales.
- CSS variable: web runtime theme variable in `globals.css`.
- Font package: shared font metadata for web/mobile use.

## Token Sources

Design token files:

- `packages/design-system/src/tokens/colors.ts`
- `packages/design-system/src/tokens/typography.ts`
- `packages/design-system/src/tokens/spacing.ts`
- `packages/design-system/src/tokens/radius.ts`
- `packages/design-system/src/tokens/shadows.ts`

Font metadata:

- `packages/design-system/src/fonts/index.ts`

## Colors

Token groups:

- `brand`: forest, forestLight, forestDark, secondary, plus the shared soft `surface` and `border` selection tokens. The shared secondary is the alpine blue `#3F6F8F`.
- `surface`: sand, sandLight, white, cream, muted.
- `text`: primary, secondary, tertiary, inverse.
- `accent`: terracotta, amber, olive.
- `border`: subtle, strong, brand.
- `semantic`: success, danger, warning, and information roles with their soft
  surfaces/borders. The information role aliases the alpine blue; terracotta
  remains an attention/danger accent rather than a general action color.

The web app also defines HSL CSS variables in `apps/web/app/globals.css` for its single light theme (`:root`, `color-scheme: light`). The dark theme was removed on 2026-11-23: there is no `.dark` variable block any more, and `tailwind.config.ts` keeps `darkMode: "class"` only so leftover `dark:` utilities never apply.

`globals.css` also scopes the admin console fonts (2026-11-22): `.admin-console` (root of `AdminShell`) uses `var(--font-admin-sans)` (Bricolage Grotesque) and `.admin-console .font-mono` uses `var(--font-admin-mono)` (JetBrains Mono, tabular figures). The variables come from `adminSansFont` / `adminMonoFont` (`next/font/local`, `apps/web/fonts/brand-fonts.ts`, self-hosted since 2026-12-13; `next/font/google` before), applied by `app/admin/_components/shell/AdminShell.tsx`, so the rest of the site keeps its Inter stack. The console palette (sidebar `#1f2a12`, lime accent `#c8d44e`, page `#f4f2ec`, card border `#e6e2d8`, orange counts `#f0873a`, red bell `#e05252`) follows the ADR mock-up and is written as Tailwind arbitrary values in the shell components, not as theme tokens.

### Mobile compatibility palette

`apps/mobile/constants/colors.ts` preserves the established `Colors` import
shape for React Native callers, but every value is an alias of `colors` from
`@pace-yourself/design-system`. New mobile UI may import the shared tokens
directly; it must not add local hex values to `Colors`. Compatibility semantic
names map to shared semantic, selection, and neutral-surface tokens, preserving
their established visual roles.
The deprecated `_dark*` aliases remain only so older callers continue to type
check while their screens migrate to the shared light palette.

### RaceBook edition theme

`packages/design-system/src/branding.ts` owns the shared runtime theme contract used by the organizer preview and mobile RaceBook. Defaults are `#2D5016` for primary and the shared alpine blue `#3F6F8F` for accent. It accepts only `#RRGGBB`, computes contrasting text for each solid brand color, derives light surfaces and borders, and exposes separate foreground (4.5:1 on white) and graphic (3:1 on white) variants. These derived variants preserve bright organizer colors such as yellow as identity inputs while keeping small text and route/profile strokes readable. `RACEBOOK_EDITION_LOGO_ENABLED` is enabled, so a valid published HTTPS edition logo can render in runner-facing RaceBook surfaces.

Primary colors style the RaceBook hero, its softly tinted screen background, interactions, links, active tabs and icons. Accent colors style progress, route and elevation profile together with their related cards, positive information rows and other non-semantic highlights. Typography, layout, and semantic danger/warning/info colors are never organizer-controlled.

## Typography

Shared typography includes:

- sans: Bricolage Grotesque stack;
- mono: JetBrains Mono stack;
- system stack;
- sizes from `xs` through `5xl`;
- line heights tight/snug/normal/relaxed;
- weights light through bold.

`packages/design-system/src/fonts/index.ts` records Google font package/url metadata for Bricolage Grotesque and JetBrains Mono.

## Spacing, Radius, Shadows

Spacing uses numeric pixel tokens plus `section` and `gutter`.

Radius tokens include `none`, `sm`, `md`, `data`, `lg`, `xl`, `2xl`, `3xl`,
`full`, and `card`. Mobile product UI uses four semantic families: 10-point
data blocks, 12-point controls/actions, 18-point cards, and full-radius pills.

Shadows include `sm`, `md`, and `lg` with brand-tinted rgba values.

`mobileComponents` composes those base tokens into shared React Native control
geometry: a 16-point screen gutter, 10-point data blocks, 12-point
action/button/input radii, 18-point cards, full-radius filter chips, and
44-point minimum selection/close targets. All of these use symmetric radii; the
former 4-point lower-right signature corner was removed. It also owns the
small/medium/large action heights and the restrained 0.98 press feedback plus
140/180 ms motion durations.

The trail signature tokens live in the same object:

- `topoCard.blazeTop`: where the leading-edge blaze sits on signature cards. `topoCard.edgeBlaze` is the slender 5-point leading-edge blaze (9 / 4.5 / 18 bands, 2-point gaps) of interactive, signature and featured cards.
- `blaze.ratio`: the 2:1:4 light green / amber / dark green proportions shared
  by the stacked blaze (band thickness) and the `BlazeLine` (segment length);
  `blaze.sm|md|lg`: band width, thickness unit and gap; `blaze.radius`;
  `blaze.line`: the 3-point signature line thickness and segment gap (its
  width follows the label it underlines).
- `ridge`: stroke width, divider/loader/silhouette heights, the resampling
  count for course profiles, and the loader (1.6 s) and celebration (1.1 s)
  durations.
- `timeline`: the dotted trail rail width, dash and gap (also used by the
  `TrailTabs` track).
- `trailSign`: the 44-point sign plate, its 16-point pointed end, 2-point plank
  depth, 6-point post-side radius, 4-point routed-border inset, 3-point cast
  shadow.
- `trailVariation`: the bounded ranges of the session-random decoration and
  the global `amount` multiplier. Since 2026-11-30 (« calmer chrome »)
  functional controls stand straight: sign lean 0 and dy 0 (tip ±3 and paint
  tone ±5 % kept), tab plank 0, ticket 0, bracelet 0. Hand-placed objects keep
  their lean: bib −1°…−0.25° pinned and 0.5°…1.5° flipped, stamp −10°…−4°.
  `lib/trailSignature.test.ts` asserts the zero ranges.
- `trailTabs`: the 44-point tab height, 3-point trail track and tab padding.

In the 2:1:4 ratio the amber is the shortest share, so the orange stays a light
accent rather than a third primary color.

Mobile callers continue to apply semantic colors from `Colors`/`colors`; the
blaze bands reuse existing tokens (olive, amber and forest by default) and add
no new palette value. The trail objects (enamel plate, aid-station ticket,
closed-trail tape, wristband, pins, ticket ink, milestone climb cap,
info wristband, bib back, banner tape, sign post and the neutral `stone` used
for watch bezels, compass rings, pin clasps and cairns) use `colors.trail`.

## Web Tailwind Bridge

`apps/web/tailwind.config.ts` imports design-system tokens and maps:

- spacing numbers to pixel scales;
- radius numbers to pixel scales;
- shadows into Tailwind box shadows;
- colors under `pace`.

It also exposes CSS-variable theme colors such as `background`, `foreground`, `brand`, `brand-light`, `brand-surface`, and `brand-border`.

## Gotchas

- Do not use an edition accent as a semantic success, warning, danger, or information color.
- Invalid colors and non-HTTPS logos must resolve to the Pace Yourself defaults without breaking the RaceBook.
- Use the derived foreground or graphic variant when an organizer color is drawn on white; do not assume the raw color has sufficient contrast.
- The design-system color tokens and web CSS variables are related but not identical.
- Mobile `Colors` is an alias layer, not a second source of palette values; add
  a shared token before a mobile screen needs a new color.
- Equivalent mobile filters, segmented selectors, fields, modal closes and buttons must reuse `mobileComponents`; do not copy their dimensions into route-local styles.
- Full-radius geometry is reserved for status pills and selectable chips.
  Numeric race information belongs in the 10-point data geometry instead.
- Use `semantic` tokens for application status UI and `brand.surface` /
  `brand.border` for selected controls; neither is organizer-controlled.
- Do not hardcode actual PostHog/Supabase/Stripe colors or secrets in design docs.
- If tokens change, update Tailwind mapping and design docs together.
- Entrance animations in `globals.css` that move an element (`catalog-*`) use `backwards` fill, not `both`: a transform left on the element after the animation would become the containing block of its `fixed` descendants. Add every new animation class to the `prefers-reduced-motion` block.
- The web body background uses a brand-surface radial gradient over the light background. Do not add new `dark:` utilities or raw `slate-*` / `emerald-*` colors on web pages; use the tokens.
- Do not give functional controls (signs, tab planks, tickets, wristbands) a
  lean again through `trailVariation`: a crooked control reads as a rendering
  defect. Decorative lean belongs to hand-placed objects (bib, stamp).
- The mobile trail signature is presentation-only: its ridge, blaze, contour, cote and sign tokens must not encode publication, entitlement, follow membership, or nutrition-calculation state.

## Related Docs

- [Icons](icons.md)
- [Components](components.md)
- [Packages](../01-architecture/packages.md)
- [Web App](../01-architecture/web-app.md)

## Web contrast (2026-12-26)

<!-- NEEDS REVIEW: 2026-12-26 — this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

- `--muted-foreground` and `--icon-muted` are `0 0% 40%` (42 % before): small muted text reaches 4.5:1 on `--background` and `--surface-muted`, not only on white cards. Do not lighten them, and do not fade readable text with `opacity`.
- On touch devices, organizer fields are 16 px (`body:has([data-organizer-dashboard])`).

## Organizer mobile header and touch targets (2026-12-26)

<!-- NEEDS REVIEW: 2026-12-26 — this section was checked against the code; the rest of the document was not re-read in full, so last_verified is unchanged -->

In the organizer space, the smallest text is 12 px (`text-xs`); help texts use 13 px and field errors 14 px (`text-sm`). No token value changed.
