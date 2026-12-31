---
title: products Table
scope: database
last_verified: 2026-12-15
ai_priority: high
related_files:
  - supabase/migrations/20241215030000_create_products_and_affiliate_offers.sql
  - supabase/migrations/20250214120000_add_product_url_to_products.sql
  - supabase/migrations/20260113170000_add_fuel_type_to_products.sql
  - supabase/migrations/20260322100000_add_created_by_to_products.sql
  - supabase/migrations/20260417103000_add_product_images.sql
  - supabase/migrations/20260417190000_add_product_brand_cleanup.sql
  - supabase/migrations/20261101120000_normalize_decathlon_product_brand_aliases.sql
  - supabase/migrations/20260525191426_add_official_product_metadata.sql
  - supabase/migrations/20260914055319_harden_privileged_database_access.sql
  - supabase/migrations/20260526120000_add_meltonic_products.sql
  - supabase/migrations/20260526135521_add_meltonic_product_images.sql
  - supabase/migrations/20261208100000_add_stat_energy_bar_products.sql
  - supabase/migrations/20261208110000_add_1defy_products.sql
  - supabase/migrations/20261208120000_add_products_serving_size_g.sql
  - apps/web/app/api/admin/products/route.ts
  - apps/web/app/api/products/route.ts
  - apps/web/app/api/carb-calculator/brand-products/route.ts
  - apps/web/app/api/products/[productId]/route.ts
  - apps/web/app/api/products/[productId]/image/route.ts
  - apps/web/lib/product-permissions.ts
  - apps/web/lib/optimized-image.ts
  - scripts/optimize-supabase-product-images.mjs
  - apps/web/app/api/admin/products/import-images/route.ts
  - apps/web/app/api/organizer/races/[id]/aid-station-products/route.ts
  - supabase/migrations/20260910081049_add_atomic_organizer_course_collections.sql
  - supabase/tests/organizer_atomic_course_collections_checks.sql
  - apps/web/lib/official-product-names.ts
  - apps/web/lib/nutrition-planner.ts
related_tables:
  - products
  - affiliate_offers
  - user_favorite_products
  - race_aid_station_products
---

# `products`

## Purpose

`products` stores fuel products used by nutrition planning and product selection. It stores intrinsic product nutrition, not plan-specific carried water.

## Key Concepts

- Fuel type: enum used by allocation logic.
- Live product: product visible to users.
- Archived product: hidden from normal reads, except for the runners who have it as a favorite.
- User product: product with `created_by` set. When its creator deletes their account, a live or archived product stays with `created_by = null` and any other one is deleted.
- Organizer-scoped product: non-live user product created for one event/ravito context and linked through `race_aid_station_products`.
- Official/shared catalog product: product with `is_official = true`, shown as validated official catalog data in clients.
- Official source name: exact label from the brand site/import stored in `official_name`.
- Intrinsic nutrition: carbs, sodium, calories, protein, fat per product unit.

## Columns

| Column | Type | Constraints/default | Purpose |
| --- | --- | --- | --- |
| `id` | `uuid` | primary key, default `gen_random_uuid()` | Product id. |
| `created_at` | `timestamptz` | not null, default UTC `now()` | Creation time. |
| `updated_at` | `timestamptz` | not null, trigger-maintained | Last update time. |
| `slug` | `text` | not null, unique | Stable product slug. |
| `sku` | `text` | not null, unique | Product SKU or local identifier. |
| `name` | `text` | not null | Product display name. |
| `fuel_type` | `public.fuel_type` | not null, default `other` | Product category for nutrition allocation. |
| `product_url` | `text` | nullable | Product URL. |
| `image_url` | `text` | nullable | Public product image URL. |
| `brand` | `text` | nullable, normalized by trigger | Product brand. |
| `official_name` | `text` | nullable | Exact source label from the official brand site/import before harmonization. |
| `calories_kcal` | `numeric` | not null, default `0` | Calories per unit. |
| `carbs_g` | `numeric` | not null, default `0` | Carbohydrates per unit. |
| `sodium_mg` | `numeric` | not null, default `0` | Sodium per unit. |
| `protein_g` | `numeric` | not null, default `0` | Protein per unit. |
| `fat_g` | `numeric` | not null, default `0` | Fat per unit. |
| `serving_size_g` | `numeric` | nullable, check `> 0` | Powder weight of one label serving (drink mixes, electrolytes). When set, plans can dose the powder by weight; nutrients stay per serving. Added 2026-12-08, not yet filled for catalog rows. |
| `is_official` | `boolean` | not null, default `false` | Explicit flag for official/shared catalog products. |
| `is_live` | `boolean` | not null, default `false` | Visibility flag. |
| `is_archived` | `boolean` | not null, default `false` | Archive flag. |
| `created_by` | `uuid` | nullable, references `auth.users(id)` on delete set null | User who created the product. |

There is no `water_ml` database column.

## Foreign Keys

- `created_by -> auth.users(id) on delete set null`
- Referenced by `affiliate_offers.product_id`
- Referenced by `user_favorite_products.product_id`

## Indexes

- `products_slug_idx` on `slug`
- `products_is_live_idx` on `is_live`
- `products_fuel_type_idx` on `fuel_type`
- `products_created_by_idx` on `created_by`
- `products_brand_idx` on `lower(brand)`
- `products_is_official_idx` on `is_official` where true

## RLS Policies

See [../rls-policies.md](../rls-policies.md).

Summary:

- Service role can manage products.
- Authenticated users can read live, non-archived products.
- Anon can read live, non-archived products.
- Users can read their own products.
- Users can read archived products they have as a favorite (`20261231120000_read_archived_favorite_products.sql`).
- Organizer-created products are readable by their creator through the own-product policy, but remain out of global catalog reads while `is_live = false`.
- Organizer creation from a ravito inserts the non-live product and its `race_aid_station_products` link in one service-only database transaction; a failed link cannot leave an orphan row.

Mobile product edits and deletes go through `apps/web/app/api/products/[productId]/route.ts`, which verifies the Supabase bearer token, authorizes an admin from `app_metadata`, or the product owner (`created_by`) while the product is not official (`canMutateProduct` in `apps/web/lib/product-permissions.ts`, shared with the image route), then performs the mutation with the server-side service role.

The same route exposes an admin-only `GET` response for product favorite usage. It validates the bearer token against trusted `app_metadata`, uses the server-side service role to count `user_favorite_products`, and returns only the aggregate favorite count for the product.

The public product API returns `isOfficial: true` for official/shared catalog rows so clients can show a verified/validated badge. `createdBy` remains ownership metadata only. User-created products return their owner id in `createdBy` and `isOfficial: false`.

The maintenance-only `product_brand_review` view uses `security_invoker = true`, so direct access cannot bypass the caller's `products` grants and RLS policies.

## Business Invariants

- `fuel_type` drives nutrition allocation order:
  - `electrolyte` first;
  - carb sources such as gels/drink mixes next;
  - `capsule` last for sodium top-up.
- Product rows store nutrition per unit only. Water is a plan/carry context handled by planner logic.
- `serving_size_g` never changes the stored per-serving nutrients: a plan dose scales them at read time (see `docs/03-business-rules/nutrition-algorithm.md` § "Powder dosing by weight"). The public product API returns it as `servingSizeGrams`.
- For official imports, `official_name` keeps the source label while `name` is the harmonized display label used in app UI and search.
- Official catalog image backfills store the public product visual in `image_url` and must not change product ownership, visibility, or nutrition values.
- Product image uploads are decoded server-side, bounded to 1024 px, encoded as WebP, and stored under a versioned public URL with `cacheControl: max-age=31536000` metadata. The reference-based maintenance script updates only current `products.image_url` rows and retains prior Storage objects for rollback.
- Web API product mappings set client `waterMl` to `0` because water is not stored on products.
- The 500 ml electrolyte serving assumption lives in `apps/web/lib/nutrition-planner.ts`, not in the product schema.
- Shared catalog seed migrations should store the consumable unit used by the runner, not ecommerce bundle sizes. For example, drink mixes use one serving sachet, gels use one gel, and multipacks are represented through the same per-unit nutrition.
- Organizer-created ravito products should remain non-official and non-live unless they are intentionally promoted through a separate catalog curation flow.
- The organizer ravito product picker reads the normal live product catalog for existing products and displays nutrition fields from `products`; non-live organizer-created rows are attached only through the scoped organizer station-product route.

- The public `GET /api/carb-calculator/brand-products` route (embeddable carb calculator, 2026-12-15) reads official live gels, drink mixes and bars with `carbs_g > 0` and a brand through the service role and returns only slug, name, type, carbs, HTTPS `product_url` and HTTPS `image_url`.

## Common Queries

Fetch visible products:

```sql
select id, slug, name, official_name, fuel_type, carbs_g, sodium_mg, brand, image_url, created_by, is_official
from public.products
where is_live = true
  and is_archived = false
order by name asc;
```

Fetch products by fuel type:

```sql
select id, name, carbs_g, sodium_mg
from public.products
where fuel_type = 'electrolyte'
  and is_live = true
  and is_archived = false;
```

## Gotchas

An update to a product referenced by an organizer ravito increments the affected RaceBook draft revisions. Product labels and public images enter a snapshot only when the `official_products` module is effectively enabled; catalog and plan consumers continue to read their current product contracts outside this publication lifecycle.

- Associating products with organizer ravitos requires the effective Signature `official_products` module; this does not alter the reusable product catalog row.

- Linking products as official organizer ravito availability is Pro-only and route-mediated; product ownership or `is_official` alone does not grant that edition capability.
- Successful official-product attachment or creation invalidates the parent race's public RaceBook snapshot; the catalog product row itself is not edge-cached by that mechanism.

- Do not add `water_ml` to `products` just to support hydration planning. The current algorithm treats water as segment/carry demand.
- `fuel_type` is a Postgres enum. Adding a type requires a migration and app type update.
- `brand` is normalized by a database trigger. Do not duplicate brand inference in multiple clients unless needed for preview UX.
- `STAT`, `STAT Energy`, `STAT Bar` and `STAT Energy Bar` normalize to `STAT` (2026-12-08, `20261208100000_add_stat_energy_bar_products.sql`); without that case `initcap()` would store `Stat`. A brand whose display spelling is not initcap needs its own case in `normalize_product_brand`.
- `1DEFY`, `1 Defy` and `1DEFY Nutrition` normalize to `1DEFY` (2026-12-08, `20261208110000_add_1defy_products.sql`); initcap() alone would store `1defy`. Its official rows come from the brand's WooCommerce export (per-portion column), keep only race fuel, and hotlink images from 1defy.fr.
- Brands that publish US labels (STAT) report « total carbohydrate » including fiber; official rows store `carbs_g` without fiber (EU convention used by the other brands), so subtract dietary fiber before import. Caffeine has no column and is mentioned only in the migration comment.
- Decathlon aliases (`Décat`, `Decat`, `Decath`, and case variants) normalize to `Decathlon`. The corrective migration targets curated rows only; user products retain their stored values and use display-only casing safeguards in mobile.
- Do not infer "official/shared" from `created_by is null`. Use `is_official`. `created_by` is owner metadata and can be null for reasons unrelated to official catalog curation.
- User-facing product deletion archives the row (`is_live = false`, `is_archived = true`) and removes only the favorite of the person who deletes it. Other runners keep it in Ma nutrition and in their plan pickers. `/api/products?archivedFavorites=true` adds the caller's archived favorites for the web planner; the plain catalogue never lists them.
- `buildSlug` in `app/api/products/route.ts` strips accents (NFD) before replacing non `[a-z0-9]` runs (2026-11-25), so « Énergie » gives `energie`, not `nergie`; existing slugs are unchanged.
- Data-only product catalog migrations should use idempotent `insert ... on conflict (slug) do update` statements so nutrition corrections can be replayed safely without duplicating rows.
- Official brand import migrations should set both `is_official = true` and `official_name`; otherwise clients may show the rows as unverified user/catalog data even when `is_live = true`.
- Official product image migrations should keep `created_by` untouched and target only curated catalog rows, so user-owned products with similar naming are not overwritten.
- Do not scan or copy the complete product image bucket for maintenance. Resolve the explicit `products.image_url` references, upload the replacement first, then patch that product row; an upload failure must leave the old URL usable.
- Hotlinked images (2026-12-13): live products whose `image_url` points outside the `product-images` bucket are copied in by the admin route `POST /api/admin/products/import-images` (dry run by default, batched, see [Web App Architecture](../../01-architecture/web-app.md)). It writes only `image_url`, guarded on the previous value, after the WebP upload succeeded, and never touches ownership, visibility or nutrition. Rows with a null `image_url` are not changed: clients render the fuel-type fallback of `ProductImage`. First production run (2026-12-13): 79 rows moved to the bucket; 14 Shopify images failed as `invalid-image` because they were served as AVIF, which `optimizeImageFile` refused until 2026-12-15 (sharp names it `heif`), and 4 Meltonic images answered HTTP 403; the route now sends an identifying User-Agent. Rows a brand site still refuses keep their external URL; upload them by hand through the product image route if needed. New official imports may still hotlink; run the route after each import.
- Admin product usage UI should expose aggregate favorite counts only, not the list of users behind `user_favorite_products`.
- Do not make organizer ravito products live just so imported runners can see them. `/api/plans/from-catalog` carries those suggestions separately from `/api/products`.
- Do not rely on `/api/products` to list organizer-created non-live products for cross-ravito selection; it intentionally returns only live, non-archived catalog rows unless a route explicitly scopes the read.

## Related Docs

- [Nutrition Algorithm](../../03-business-rules/nutrition-algorithm.md)
- [Premium Entitlement](../../03-business-rules/premium-entitlement.md)
- [RLS Policies](../rls-policies.md)
- [Schema Overview](../schema-overview.md)
- [Organizer Race Management](../../03-business-rules/organizer-race-management.md)

## Admin audit journal (lot 7)

`app/api/admin/products/route.ts`, `app/api/products/[productId]/image/route.ts`, `app/api/products/[productId]/route.ts`, `app/api/products/route.ts` now export their write handlers through `withAdminAudit` (`apps/web/lib/admin-audit-log.ts`): each successful or server-failed call writes one best-effort line (`product.import`, `product.update`, `product.image`, `product.delete`, `product.create`; `product.image-import` since 2026-12-13 for applied runs of `app/api/admin/products/import-images/route.ts`, dry runs are not journaled) to the admin action journal ([`admin_audit_log`](./admin-audit-log.md), shown in `/admin/system/audit`). The request and response contracts, the business rules and the schema described here are unchanged.
