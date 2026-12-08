-- Add the STAT Energy caffeinated protein bars to the official shared catalog.
-- Source: brand label facts per bar, https://statbar.com/stat-by-the-numbers
-- (checked 2026-12-08). Values are stored per consumable unit: one 52 g bar.
--
-- Carbohydrate convention: the brand publishes US labels, where "total
-- carbohydrate" includes dietary fiber. The catalog follows the EU convention
-- used by the other official brands (carbohydrates exclude fiber), so carbs_g
-- = total carbohydrate - dietary fiber (17-7, 17-6, 15-6). Sugar alcohol and
-- allulose remain counted in carbs_g, as on the label.
-- Each bar also contains 100 mg caffeine; products have no caffeine column.

-- 1. Teach the brand trigger the STAT spelling; without it initcap() would
--    store "Stat". Body copied from 20261101120000 with one added case.
create or replace function public.normalize_product_brand(raw_brand text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  cleaned text;
begin
  if raw_brand is null then return null; end if;

  cleaned := lower(trim(raw_brand));
  cleaned := replace(cleaned, chr(8217), '''');
  cleaned := regexp_replace(cleaned, '\s+', ' ', 'g');
  cleaned := regexp_replace(cleaned, '(^[^[:alnum:]]+|[^[:alnum:]]+$)', '', 'g');
  if cleaned = '' then return null; end if;

  case
    when cleaned in ('stat', 'stat energy', 'stat bar', 'stat energy bar') then return 'STAT';
    when cleaned in ('décat', 'decat', 'decath', 'decathlon') or cleaned like 'decathlon %' then return 'Decathlon';
    when cleaned = 'maurten' or cleaned like 'maurten %' then return 'Maurten';
    when cleaned in ('gu', 'gu energy', 'gu energy labs') or cleaned like 'gu %' then return 'GU';
    when cleaned in ('sis', 'science in sport', 'science-in-sport') or cleaned like 'sis %' or cleaned like 'science in sport %' then return 'SiS';
    when cleaned = 'naak' or cleaned like 'naak %' then return 'NAAK';
    when cleaned in ('precision fuel & hydration', 'precision fuel and hydration', 'precision fuel', 'precision hydration', 'pf&h', 'pfh')
      or cleaned like 'precision fuel & hydration %' or cleaned like 'precision fuel and hydration %'
      or cleaned like 'precision fuel %' or cleaned like 'precision hydration %'
      then return 'Precision Fuel & Hydration';
    when cleaned in ('tailwind', 'tailwind nutrition') or cleaned like 'tailwind %' then return 'Tailwind';
    when cleaned = 'neversecond' or cleaned like 'neversecond %' then return 'Neversecond';
    when cleaned in ('overstims', 'overstim.s') or cleaned like 'overstims %' or cleaned like 'overstim.s %' then return 'Overstims';
    when cleaned = 'powerbar' or cleaned like 'powerbar %' then return 'Powerbar';
    when cleaned in ('clif', 'clif bar') or cleaned like 'clif %' then return 'Clif';
    when cleaned = 'high5' or cleaned like 'high5 %' then return 'HIGH5';
    when cleaned = 'aptonia' or cleaned like 'aptonia %' then return 'Aptonia';
    when cleaned in ('huma', 'huma chia') or cleaned like 'huma %' then return 'Huma';
    when cleaned = '226ers' or cleaned like '226ers %' then return '226ERS';
    when cleaned in ('skratch', 'skratch labs') or cleaned like 'skratch %' then return 'Skratch Labs';
    when cleaned = 'saltstick' or cleaned like 'saltstick %' then return 'SaltStick';
    else null;
  end case;

  if cleaned = any (array[
    'gel', 'gels', 'energy gel', 'bar', 'bars', 'drink', 'drink mix', 'drink mixes',
    'mix', 'mixes', 'boisson', 'boissons', 'electrolyte', 'electrolytes',
    'electrolytes mix', 'capsule', 'capsules', 'chew', 'chews', 'food',
    'nutrition', 'sport nutrition', 'sports nutrition', 'energy', 'fuel', 'hydration',
    'product', 'products', 'autre', 'other', 'unknown', 'sample', 'samples',
    'test', 'tests', 'demo', 'example'
  ]) then return null; end if;

  return initcap(cleaned);
end;
$$;


-- 2. Insert or refresh the three flavors.
with stat_products (
  slug,
  sku,
  name,
  official_name,
  product_url,
  image_url,
  calories_kcal,
  carbs_g,
  protein_g,
  fat_g,
  sodium_mg
) as (
  values
    (
      'stat-energy-bar-chocolate-52g',
      'STAT-ENERGY-BAR-CHOCOLATE-52G',
      'Barre protéinée caféinée Chocolat - 52 g',
      'STAT Energy Bar Chocolate',
      'https://statbar.com/product/stat-bar-chocolate',
      'https://statbar.com/approved/chocolate.webp',
      200,
      10,
      16,
      12,
      140
    ),
    (
      'stat-energy-bar-peanut-butter-espresso-52g',
      'STAT-ENERGY-BAR-PEANUT-BUTTER-ESPRESSO-52G',
      'Barre protéinée caféinée Beurre de cacahuète / Espresso - 52 g',
      'STAT Energy Bar Peanut Butter Espresso',
      'https://statbar.com/product/stat-bar-peanut-butter-espresso',
      'https://statbar.com/approved/peanut.webp',
      200,
      11,
      17,
      11,
      160
    ),
    (
      'stat-energy-bar-salted-caramel-coffee-52g',
      'STAT-ENERGY-BAR-SALTED-CARAMEL-COFFEE-52G',
      'Barre protéinée caféinée Caramel salé / Café - 52 g',
      'STAT Energy Bar Salted Caramel Coffee',
      'https://statbar.com/product/stat-bar-salted-caramel-coffee',
      'https://statbar.com/approved/caramel.webp',
      210,
      9,
      19,
      11,
      190
    )
)
insert into public.products (
  slug,
  sku,
  name,
  brand,
  official_name,
  fuel_type,
  product_url,
  image_url,
  calories_kcal,
  carbs_g,
  protein_g,
  fat_g,
  sodium_mg,
  is_official,
  is_live,
  is_archived,
  created_by
)
select
  slug,
  sku,
  name,
  'STAT',
  official_name,
  'bar'::public.fuel_type,
  product_url,
  image_url,
  calories_kcal,
  carbs_g,
  protein_g,
  fat_g,
  sodium_mg,
  true,
  true,
  false,
  null
from stat_products
on conflict (slug) do update set
  sku = excluded.sku,
  name = excluded.name,
  brand = excluded.brand,
  official_name = excluded.official_name,
  fuel_type = excluded.fuel_type,
  product_url = excluded.product_url,
  image_url = excluded.image_url,
  calories_kcal = excluded.calories_kcal,
  carbs_g = excluded.carbs_g,
  protein_g = excluded.protein_g,
  fat_g = excluded.fat_g,
  sodium_mg = excluded.sodium_mg,
  is_official = excluded.is_official,
  is_live = excluded.is_live,
  is_archived = excluded.is_archived,
  created_by = excluded.created_by
where public.products.created_by is null;
