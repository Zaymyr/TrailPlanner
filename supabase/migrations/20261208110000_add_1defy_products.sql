-- Add the 1DEFY endurance range (French brand, Bourgogne) to the official shared catalog.
-- Source: 1DEFY site product export « Liste produits Site 1DEFY.xlsx » sent by the
-- brand (2026-12-08), « Infos nutritionnelles » per portion column. Values are
-- stored per consumable unit: one 34 g gel stick, one 27 g Gel booster portion,
-- one 38 g In effort stick, one 27 g Wait Start portion, one 40 g maltodextrin
-- portion, one 56 g bar. EU labels: carbohydrates already exclude fiber.
-- Where the label gives only salt, sodium_mg = salt_g * 400 (Gel booster 0.02 g,
-- maltodextrin 0.1 g).
-- Caffeine has no column: Gel énergétique CAF+ = 113 mg per stick, Gel booster = 4 mg.
-- Out of scope on purpose: recovery drinks, proteins, supplements, slimming,
-- health-pro and accessory products of the export (not race fuel).

-- 1. Teach the brand trigger the 1DEFY spelling; without it initcap() would
--    store "1defy". Body copied from 20261208100000 with one added case.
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
    when cleaned in ('1defy', '1 defy', '1defy nutrition') or cleaned like '1defy %' then return '1DEFY';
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


-- 2. Insert or refresh the 28 products.
with defy_products (
  slug,
  sku,
  name,
  official_name,
  fuel_type,
  product_url,
  image_url,
  calories_kcal,
  carbs_g,
  protein_g,
  fat_g,
  sodium_mg
) as (
  values
    ('1defy-gel-energetique-citron-34g', '1DEFY-GEL-ENERGETIQUE-CITRON-34G', 'Gel énergétique Citron - 34 g', '1Defy Gel énergétique - Citron, stick 34 g', 'gel', 'https://www.1defy.fr/produit/gel-energetique/', 'https://www.1defy.fr/wp-content/uploads/2022/10/Boite-stick-Gel-energetique-citron.png', 126, 31, 0, 0, 51),
    ('1defy-gel-energetique-cola-34g', '1DEFY-GEL-ENERGETIQUE-COLA-34G', 'Gel énergétique Cola - 34 g', '1Defy Gel énergétique - Cola, stick 34 g', 'gel', 'https://www.1defy.fr/produit/gel-energetique/', 'https://www.1defy.fr/wp-content/uploads/2022/10/Boite-stick-Gel-energetique-cola.png', 125, 31, 0, 0, 51),
    ('1defy-gel-energetique-grenadine-34g', '1DEFY-GEL-ENERGETIQUE-GRENADINE-34G', 'Gel énergétique Grenadine - 34 g', '1Defy Gel énergétique - Grenadine, stick 34 g', 'gel', 'https://www.1defy.fr/produit/gel-energetique/', 'https://www.1defy.fr/wp-content/uploads/2022/10/Boite-stick-Gel-energetique-grenadine.png', 126, 31, 0, 0, 51),
    ('1defy-gel-energetique-nature-34g', '1DEFY-GEL-ENERGETIQUE-NATURE-34G', 'Gel énergétique Nature - 34 g', '1Defy Gel énergétique - Nature, stick 34 g', 'gel', 'https://www.1defy.fr/produit/gel-energetique/', 'https://www.1defy.fr/wp-content/uploads/2022/10/Boite-stick-Gel-energetique-nature.png', 126, 31, 0, 0, 51),
    ('1defy-gel-energetique-plus-citron-34g', '1DEFY-GEL-ENERGETIQUE-PLUS-CITRON-34G', 'Gel énergétique + Citron - 34 g', '1Defy Gel énergétique + - Citron, stick 34 g', 'gel', 'https://www.1defy.fr/produit/gel-energetique-plus/', 'https://www.1defy.fr/wp-content/uploads/2022/10/Boite-stick-Gel-energetique-citron-1.png', 123, 31, 0.18, 0, 55),
    ('1defy-gel-energetique-plus-cola-34g', '1DEFY-GEL-ENERGETIQUE-PLUS-COLA-34G', 'Gel énergétique + Cola - 34 g', '1Defy Gel énergétique + - Cola, stick 34 g', 'gel', 'https://www.1defy.fr/produit/gel-energetique-plus/', 'https://www.1defy.fr/wp-content/uploads/2022/10/Boite-stick-Gel-energetique-cola-1.png', 123, 31, 0.18, 0, 55),
    ('1defy-gel-energetique-plus-grenadine-34g', '1DEFY-GEL-ENERGETIQUE-PLUS-GRENADINE-34G', 'Gel énergétique + Grenadine - 34 g', '1Defy Gel énergétique + - Grenadine, stick 34 g', 'gel', 'https://www.1defy.fr/produit/gel-energetique-plus/', 'https://www.1defy.fr/wp-content/uploads/2022/10/Boite-stick-Gel-energetique-grenadine-1.png', 123, 31, 0.18, 0, 55),
    ('1defy-gel-energetique-plus-nature-34g', '1DEFY-GEL-ENERGETIQUE-PLUS-NATURE-34G', 'Gel énergétique + Nature - 34 g', '1Defy Gel énergétique + - Nature, stick 34 g', 'gel', 'https://www.1defy.fr/produit/gel-energetique-plus/', 'https://www.1defy.fr/wp-content/uploads/2022/10/Boite-stick-Gel-energetique-nature-1.png', 123, 31, 0.18, 0, 55),
    ('1defy-gel-energetique-caf-citron-34g', '1DEFY-GEL-ENERGETIQUE-CAF-CITRON-34G', 'Gel énergétique CAF+ Citron - 34 g', '1Defy Gel énergétique CAF+ - Citron, stick 34 g', 'gel', 'https://www.1defy.fr/produit/gel-energetique-caf/', 'https://www.1defy.fr/wp-content/uploads/2022/10/Boite-stick-Gel-energetique-caf-citron.png', 123, 30, 0.18, 0, 55),
    ('1defy-gel-energetique-caf-cola-34g', '1DEFY-GEL-ENERGETIQUE-CAF-COLA-34G', 'Gel énergétique CAF+ Cola - 34 g', '1Defy Gel énergétique CAF+ - Cola, stick 34 g', 'gel', 'https://www.1defy.fr/produit/gel-energetique-caf/', 'https://www.1defy.fr/wp-content/uploads/2022/10/Boite-stick-Gel-energetique-caf-cola.png', 122, 30, 0.18, 0, 55),
    ('1defy-gel-energetique-caf-grenadine-34g', '1DEFY-GEL-ENERGETIQUE-CAF-GRENADINE-34G', 'Gel énergétique CAF+ Grenadine - 34 g', '1Defy Gel énergétique CAF+ - Grenadine, stick 34 g', 'gel', 'https://www.1defy.fr/produit/gel-energetique-caf/', 'https://www.1defy.fr/wp-content/uploads/2022/10/Boite-stick-Gel-energetique-caf-grenadine.png', 123, 30, 0.18, 0, 55),
    ('1defy-gel-booster-citron-27g', '1DEFY-GEL-BOOSTER-CITRON-27G', 'Gel booster (poudre) Citron - 27 g', '1Defy Gel booster - Citron, portion 27 g', 'gel', 'https://www.1defy.fr/produit/gel-booster/', 'https://www.1defy.fr/wp-content/uploads/2022/10/Gel-Booster-CITRON.png', 102, 26, 0, 0, 8),
    ('1defy-in-effort-pomme-38g', '1DEFY-IN-EFFORT-POMME-38G', 'Boisson In Effort Pomme - 38 g', '1Defy In effort - Boisson pendant effort - Pomme, portion 38 g', 'drink_mix', 'https://www.1defy.fr/produit/boisson-isotonique-in-effort/', 'https://www.1defy.fr/wp-content/uploads/2026/10/Boite-stick-In-Effort-POMME.png', 121, 30, 1.2, 0, 311),
    ('1defy-in-effort-cassis-38g', '1DEFY-IN-EFFORT-CASSIS-38G', 'Boisson In Effort Cassis - 38 g', '1Defy In effort - Boisson pendant effort - Cassis, portion 38 g', 'drink_mix', 'https://www.1defy.fr/produit/boisson-isotonique-in-effort/', 'https://www.1defy.fr/wp-content/uploads/2020/07/Boite-stick-In-Effort-CASSIS.png', 122, 30, 1.2, 0, 311),
    ('1defy-in-effort-fruits-exotiques-38g', '1DEFY-IN-EFFORT-FRUITS-EXOTIQUES-38G', 'Boisson In Effort Fruits exotiques - 38 g', '1Defy In effort - Boisson pendant effort - Fruits exotiques, portion 38 g', 'drink_mix', 'https://www.1defy.fr/produit/boisson-isotonique-in-effort/', 'https://www.1defy.fr/wp-content/uploads/2020/07/Boite-stick-In-Effort-FRUITS-EXOTIQUES.png', 122, 30, 1.2, 0, 311),
    ('1defy-in-effort-cola-38g', '1DEFY-IN-EFFORT-COLA-38G', 'Boisson In Effort Cola - 38 g', '1Defy In effort - Boisson pendant effort - Cola, portion 38 g', 'drink_mix', 'https://www.1defy.fr/produit/boisson-isotonique-in-effort/', 'https://www.1defy.fr/wp-content/uploads/2020/07/Boite-stick-In-Effort-COLA.png', 122, 30, 1.2, 0, 311),
    ('1defy-in-effort-citron-38g', '1DEFY-IN-EFFORT-CITRON-38G', 'Boisson In Effort Citron - 38 g', '1Defy In effort - Boisson pendant effort - Citron, portion 38 g', 'drink_mix', 'https://www.1defy.fr/produit/boisson-isotonique-in-effort/', 'https://www.1defy.fr/wp-content/uploads/2020/07/Boite-stick-In-Effort-CITRON.png', 122, 30, 1.2, 0, 311),
    ('1defy-in-effort-nature-38g', '1DEFY-IN-EFFORT-NATURE-38G', 'Boisson In Effort Nature - 38 g', '1Defy In effort - Boisson pendant effort - Nature, portion 38 g', 'drink_mix', 'https://www.1defy.fr/produit/boisson-isotonique-in-effort/', 'https://www.1defy.fr/wp-content/uploads/2020/07/Boite-stick-In-Effort-NATURE.png', 122, 30, 1.2, 0, 311),
    ('1defy-in-effort-menthe-38g', '1DEFY-IN-EFFORT-MENTHE-38G', 'Boisson In Effort Menthe - 38 g', '1Defy In effort - Boisson pendant effort - Menthe, portion 38 g', 'drink_mix', 'https://www.1defy.fr/produit/boisson-isotonique-in-effort/', 'https://www.1defy.fr/wp-content/uploads/2020/07/Boite-stick-In-Effort-MENTHE.png', 122, 30, 1.2, 0, 311),
    ('1defy-in-effort-grenadine-38g', '1DEFY-IN-EFFORT-GRENADINE-38G', 'Boisson In Effort Grenadine - 38 g', '1Defy In effort - Boisson pendant effort - Grenadine, portion 38 g', 'drink_mix', 'https://www.1defy.fr/produit/boisson-isotonique-in-effort/', 'https://www.1defy.fr/wp-content/uploads/2020/07/Boite-stick-In-Effort-GRENADINE.png', 122, 30, 1.2, 0, 311),
    ('1defy-in-effort-violette-38g', '1DEFY-IN-EFFORT-VIOLETTE-38G', 'Boisson In Effort Violette - 38 g', '1Defy In effort - Boisson pendant effort - Violette, portion 38 g', 'drink_mix', 'https://www.1defy.fr/produit/boisson-isotonique-in-effort/', 'https://www.1defy.fr/wp-content/uploads/2026/04/In-effort-31-violette.png', 120, 30, 1.2, 0, 311),
    ('1defy-wait-start-citron-27g', '1DEFY-WAIT-START-CITRON-27G', 'Boisson d''attente Wait Start Citron - 27 g', '1Defy Wait Start - Boisson avant effort - Citron, portion 27 g', 'drink_mix', 'https://www.1defy.fr/produit/wait-start-boisson-d-attente/', 'https://www.1defy.fr/wp-content/uploads/2025/12/Wait-Start-CITRON.png', 91, 23, 0, 0, 211),
    ('1defy-wait-start-grenadine-27g', '1DEFY-WAIT-START-GRENADINE-27G', 'Boisson d''attente Wait Start Grenadine - 27 g', '1Defy Wait Start - Boisson avant effort - Grenadine, portion 27 g', 'drink_mix', 'https://www.1defy.fr/produit/wait-start-boisson-d-attente/', 'https://www.1defy.fr/wp-content/uploads/2026/10/Wait-Start-GRENADINE.png', 90, 22, 0, 0, 211),
    ('1defy-maltodextrine-bio-de10-nature-40g', '1DEFY-MALTODEXTRINE-BIO-DE10-NATURE-40G', 'Maltodextrine bio DE10 Nature - 40 g', '1Defy Maltodextrine Bio DE10 - Nature, portion 40 g', 'drink_mix', 'https://www.1defy.fr/produit/maltodextrine-de-manioc-bio-de10/', 'https://www.1defy.fr/wp-content/uploads/2019/10/Malto-DE-10-NATURE.png', 151, 37, 0, 0, 40),
    ('1defy-maltodextrine-bio-de10-citron-40g', '1DEFY-MALTODEXTRINE-BIO-DE10-CITRON-40G', 'Maltodextrine bio DE10 Citron - 40 g', '1Defy Maltodextrine Bio DE10 - Citron, portion 40 g', 'drink_mix', 'https://www.1defy.fr/produit/maltodextrine-de-manioc-bio-de10/', 'https://www.1defy.fr/wp-content/uploads/2026/09/Malto-DE-10-CITRON.png', 151, 37, 0, 0, 40),
    ('1defy-maltodextrine-bio-de10-menthe-40g', '1DEFY-MALTODEXTRINE-BIO-DE10-MENTHE-40G', 'Maltodextrine bio DE10 Menthe - 40 g', '1Defy Maltodextrine Bio DE10 - Menthe, portion 40 g', 'drink_mix', 'https://www.1defy.fr/produit/maltodextrine-de-manioc-bio-de10/', 'https://www.1defy.fr/wp-content/uploads/2019/10/Malto-DE-10-MENTHE.png', 151, 37, 0, 0, 40),
    ('1defy-maltodextrine-bio-de10-agrumes-40g', '1DEFY-MALTODEXTRINE-BIO-DE10-AGRUMES-40G', 'Maltodextrine bio DE10 Agrumes - 40 g', '1Defy Maltodextrine Bio DE10 - Agrumes, portion 40 g', 'drink_mix', 'https://www.1defy.fr/produit/maltodextrine-de-manioc-bio-de10/', 'https://www.1defy.fr/wp-content/uploads/2019/10/Malto-DE-10-AGRUMES-.png', 151, 37, 0, 0, 40),
    ('1defy-barre-energetique-diffusion-lente-chocolat-cacahuete-56g', '1DEFY-BARRE-ENERGETIQUE-DIFFUSION-LENTE-CHOCOLAT-CACAHUETE-56G', 'Barre énergétique diffusion lente Chocolat cacahuète - 56 g', '1Defy Barre énergétique - Diffusion lente - Chocolat Cacahuète, barre 56 g', 'bar', 'https://www.1defy.fr/produit/barre-energetique-diffusion-lente/', 'https://www.1defy.fr/wp-content/uploads/2025/12/Barre-energetique-1.png', 213, 23, 13, 7, 239)
)
insert into public.products (
  slug, sku, name, brand, official_name, fuel_type, product_url, image_url,
  calories_kcal, carbs_g, protein_g, fat_g, sodium_mg,
  is_official, is_live, is_archived, created_by
)
select
  slug, sku, name, '1DEFY', official_name, fuel_type::public.fuel_type, product_url, image_url,
  calories_kcal, carbs_g, protein_g, fat_g, sodium_mg,
  true, true, false, null
from defy_products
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
