---
title: brand_promo_codes
scope: database
last_verified: 2026-12-08
ai_priority: medium
related_files:
  - supabase/migrations/20261208120000_add_brand_promo_codes.sql
  - supabase/tests/brand_promo_codes_checks.sql
  - apps/web/lib/brand-promos.ts
  - apps/web/lib/brand-promos.test.ts
  - apps/web/app/api/admin/brand-promos/route.ts
  - apps/web/app/api/admin/brand-promos/route.test.ts
  - apps/web/app/api/brand-promos/route.ts
  - apps/web/app/api/brand-promos/route.test.ts
  - apps/web/app/admin/_components/AdminBrandPromosSection.tsx
  - apps/web/app/admin/catalog/partners/page.tsx
  - apps/web/components/products/BrandPromo.tsx
  - apps/mobile/lib/brandPromos.ts
  - apps/mobile/lib/brandPromos.test.ts
  - apps/mobile/hooks/useBrandPromos.ts
  - apps/mobile/components/nutrition/BrandPromo.tsx
related_tables:
  - brand_promo_codes
  - products
---

# `brand_promo_codes`

## Purpose

Stores the promo codes that partner nutrition brands give to Pace Yourself (for example 1DEFY: the runner gets a discount, Pace Yourself gets a share of the sales made with the code). One row per product brand. When a row is live, the product catalogs (web `/settings`, mobile Nutrition tab) mark the brand's products with a « % » badge, make the brand name a link to the brand website, and propose the code when the runner selects a product or opens its product sheet.

## Key Concepts

- Brand key: the display brand, matched case-insensitively against `products.brand` (mobile also matches the brand it infers from a brandless product name). Use the catalog spelling (`1DEFY`, `STAT`).
- Live code: `is_active = true` and `expires_at` null or in the future.
- Website URL: HTTPS destination of the brand name and of « Aller sur le site ». When the shop supports a link that applies the code automatically, store that link.

## Columns

| Column | Type | Notes |
| --- | --- | --- |
| `brand` | `text` | Primary key, trimmed, 1–80 chars; unique on `lower(brand)`. |
| `promo_code` | `text` | Required, `^[A-Za-z0-9_-]{2,40}$`. |
| `discount_label` | `text` nullable | Short text shown next to the code (`-15 %`), ≤ 16 chars. The picture badge always shows `%`. |
| `description` | `text` nullable | Conditions shown under the code, ≤ 200 chars. |
| `website_url` | `text` | Required HTTPS URL without whitespace. |
| `is_active` | `boolean` | Default `false`. |
| `expires_at` | `timestamptz` nullable | No end date when null. The admin form stores the end of the chosen day (UTC+1). |
| `created_at`, `updated_at` | `timestamptz` | `updated_at` written by the admin route. |
| `updated_by` | `uuid` nullable | Trusted admin actor, `on delete set null`. |

## RLS Policies

RLS is enabled without client policies. `PUBLIC`, `anon` and `authenticated` have no table privileges; only `service_role` reads and writes. Clients go through:

- `GET/PUT/DELETE /api/admin/brand-promos` — trusted `app_metadata` admin only; PUT upserts one brand (reusing the stored spelling when the brand exists in another case), DELETE takes `?brand=`. Both writes go to the admin action journal (`partner.brand-promo`, `partner.brand-promo-delete`).
- `GET /api/brand-promos` — public, returns only live codes as `{ brand, code, discountLabel, description, url }`; CDN-cached 5 minutes.

## Business Invariants

- One code per brand. Changing the code replaces the previous one.
- A failed or malformed `/api/brand-promos` response means « no promo »: catalogs never break because of it.
- No click counting or attribution here: the brand attributes sales through the code itself.

## Gotchas

- Admin changes can take up to five minutes to reach runners (CDN cache, mobile module cache).
- Mobile has no clipboard module (adding `expo-clipboard` needs a native build, not an OTA): the product sheet shows the code as selectable text (long press to copy) and opens the website. The web uses `navigator.clipboard`.
- The mobile selection prompt (Alert) appears once per brand and app session, when a product is added to favorites from the catalog list.
- Not covered yet: the planner product pickers (web planner, mobile plan form) do not show promo codes.

## Related Docs

- [products](./products.md)
- [Affiliate Partner Links](../../05-integrations/affiliate-partner-links.md)
- [Schema Overview](../schema-overview.md)
