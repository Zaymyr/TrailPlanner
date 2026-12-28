-- French events that have the exact name of their region but not its INSEE code: they were in no
-- region landing page nor region filter of /courses. The daily job `event-geography` only reads events
-- without coordinates, and these already had some. Same rule as 20261122230000: the exact normalized
-- region name, never a display label. Re-running it changes nothing.
with region_codes (region_name, region_code) as (
  values
    ('Guadeloupe', '01'),
    ('Martinique', '02'),
    ('Guyane', '03'),
    ('La Réunion', '04'),
    ('Mayotte', '06'),
    ('Île-de-France', '11'),
    ('Centre-Val de Loire', '24'),
    ('Bourgogne-Franche-Comté', '27'),
    ('Normandie', '28'),
    ('Hauts-de-France', '32'),
    ('Grand Est', '44'),
    ('Pays de la Loire', '52'),
    ('Bretagne', '53'),
    ('Nouvelle-Aquitaine', '75'),
    ('Occitanie', '76'),
    ('Auvergne-Rhône-Alpes', '84'),
    ('Provence-Alpes-Côte d''Azur', '93'),
    ('Corse', '94')
)
update public.race_events as event
set location_region_code = region_codes.region_code
from region_codes
where event.location_country_code = 'FR'
  and event.location_region_code is null
  and pg_catalog.replace(pg_catalog.btrim(event.location_region), '’', '''') = region_codes.region_name;
