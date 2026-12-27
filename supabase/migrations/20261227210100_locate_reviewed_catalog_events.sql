-- Reviewed anchor towns the daily job `event-geography` cannot resolve alone
-- (docs/05-integrations/geocoding.md). Every update is limited to rows still without coordinates and
-- still carrying the reviewed value, so re-running it, or running it after an edit, changes nothing.

-- 1. French events whose `location_city` is a resort, a hamlet or an unofficial spelling: the
-- official commune name (Code officiel géographique) lets the job find the commune. The label shown
-- to runners (`location`) is untouched. Multi-commune starts stay unresolved on purpose.
with reviewed (event_id, stored_city, commune) as (
  values
    ('a476a7f8-7ff0-4116-bae4-1800fa76d61a'::uuid, 'Arêches-Beaufort', 'Beaufort'),
    ('44ef9d38-3301-4764-b70b-29e3e9106ac5'::uuid, 'Valmorel', 'Les Avanchers-Valmorel'),
    ('aa95b5ce-2cbf-497d-8a16-15494e4c33df'::uuid, 'Oz-en-Oisans', 'Oz'),
    ('6fd95903-b4f8-41f0-ba01-7ff98707b286'::uuid, 'Les Deux Alpes / Oisans', 'Les Deux Alpes'),
    ('3511b802-7455-4f05-9ad6-be3cf095296b'::uuid, 'La Rosière (Montvalezan)', 'Montvalezan'),
    ('86d29992-8ea0-42b1-8c4f-d4fa98e9beee'::uuid, 'Colmars-les-Alpes', 'Colmars'),
    ('426880d3-f23d-4907-8eed-8a37234274c3'::uuid, 'Passy (Plateau d''Assy)', 'Passy'),
    ('14fdcb26-64ca-4956-b536-d0d15de2daff'::uuid, 'Le Mont-Dore', 'Mont-Dore')
)
update public.race_events as event
set location_city = reviewed.commune
from reviewed
where event.id = reviewed.event_id
  and event.location_city = reviewed.stored_city
  and event.location_latitude is null;

-- 2. Foreign events with a known town: town coordinates from GeoNames (geonames.org, CC BY 4.0),
-- matched on country and exact town name. Islands, parks and villages absent from the source stay
-- without coordinates.
with reviewed (event_id, stored_location, city, latitude, longitude) as (
  values
    ('940a32ef-0549-4a88-aa07-c7cc318e5d69'::uuid, 'Fieberbrunn, Tyrol, Autriche', 'Fieberbrunn', 47.47626::double precision, 12.54347::double precision),
    ('7f1cbe60-55dd-442d-a071-8ff8906c1069'::uuid, 'Katoomba, New South Wales, Australie', 'Katoomba', -33.71977, 150.30739),
    ('cf7ddee3-ca48-4fd3-95a3-d57204984224'::uuid, 'Grindelwald, Suisse', 'Grindelwald', 46.62396, 8.03601),
    ('42b7c96e-3698-4c3b-a1ad-f6fd49f520e1'::uuid, 'Gstaad, Berne, Suisse', 'Gstaad', 46.47215, 7.28685),
    ('06ba083d-7d50-4337-b6ca-31cb944b07fd'::uuid, 'Klosters, Grisons, Suisse', 'Klosters', 46.88918, 9.83826),
    ('32ee82e7-8da3-495f-95a9-a1a71f4fb571'::uuid, 'Sierre → Zinal, Valais, Suisse', 'Sierre', 46.29192, 7.53559),
    ('2eface09-40ad-4428-ada0-9b9173455d00'::uuid, 'Verbier, Suisse', 'Verbier', 46.1002, 7.22651),
    ('2e9dfa93-f516-478f-8d07-73f7780c74e7'::uuid, 'Zermatt, Valais, Suisse', 'Zermatt', 46.01998, 7.74863),
    ('3990cd34-9741-48c9-9050-a3eb9c5b006a'::uuid, 'Saarbrücken / Von der Heydt, Saarland, Allemagne', 'Saarbrücken', 49.23262, 7.00982),
    ('5acb24df-026b-462d-a5a4-1c9c8a89c70b'::uuid, 'Monschau-Konzen, Rhénanie-du-Nord-Westphalie, Allemagne', 'Monschau', 50.55462, 6.24001),
    ('17534bf1-4237-4d7d-8872-b66a15cb6651'::uuid, 'Vielha - Val d''Aran, Espagne', 'Vielha', 42.70196, 0.79556),
    ('073b9453-9637-4956-89e9-383464c3fd4b'::uuid, 'Barcelone, Catalogne, Espagne', 'Barcelone', 41.38879, 2.15899),
    ('16204370-df3c-478a-962a-6e07b7730ab6'::uuid, 'Los Llanos de Aridane, La Palma, Espagne', 'Los Llanos de Aridane', 28.65851, -17.91821),
    ('404fb246-8614-4f35-a4fc-0e6148c98bc4'::uuid, 'Barcelone, Catalogne, Espagne', 'Barcelone', 41.38879, 2.15899),
    ('a130c230-494a-471c-bb89-3b5fdded344e'::uuid, 'Séville, Andalousie, Espagne', 'Séville', 37.38283, -5.97317),
    ('4f4ab461-bbe0-4e03-851b-73a46751c16d'::uuid, 'Perranporth, Cornwall, UK, Royaume-Uni', 'Saint Agnes', 50.31278, -5.20456),
    ('0c556cc2-7556-4508-8d91-5fcfd58ba36e'::uuid, 'Radda in Chianti, Italie', 'Radda in Chianti', 43.4854, 11.37437),
    ('6a485d86-4da0-4378-918d-240897220334'::uuid, 'Courmayeur, Vallée d’Aoste, Italie', 'Courmayeur', 45.79659, 6.96893),
    ('2fa78236-6189-43bc-8b8e-2782a527afff'::uuid, 'Gressoney Saint Jean, Italie', 'Gressoney-Saint-Jean', 45.77272, 7.82802),
    ('4a5b390c-09ca-46e3-a81b-5861770a7c25'::uuid, 'Rome, Latium, Italie', 'Rome', 41.89193, 12.51133),
    ('7bd24aa0-9221-4982-8991-ca82345340b2'::uuid, 'Badia di Moscheta, Firenzuola (FI), Toscane, Italie', 'Firenzuola', 44.11968, 11.38185),
    ('511036c9-1d31-4da6-acb0-b50397e0e647'::uuid, 'Pietra Ligure, Italie', 'Pietra Ligure', 44.1492, 8.28206),
    ('0212b738-db56-4918-b115-7e2ac7b3ce51'::uuid, 'Kaga (Yamanaka Onsen), Ishikawa, Japon', 'Kaga', 36.3, 136.33333),
    ('6e05f755-1bde-41f0-9d74-f79398c9df37'::uuid, 'Osaka, Japon', 'Osaka', 34.69374, 135.50218),
    ('90bcfdbb-af96-4d99-9a4a-2d846c93ca4f'::uuid, 'Tokyo, Japon', 'Tokyo', 35.6895, 139.69171),
    ('6ff39f72-4e5a-400e-9fe1-108624255336'::uuid, 'Cēsis, Vidzeme, Lettonie', 'Cēsis', 57.31188, 25.27456),
    ('e6431ba4-a347-49e0-95cd-aa9e8f858883'::uuid, 'Marrakech, Marrakech-Safi, Maroc', 'Marrakech', 31.63416, -7.99994),
    ('f43abb91-45ea-4ee5-8456-cd61e7325162'::uuid, 'Puerto Vallarta, Mexique', 'Puerto Vallarta', 20.617, -105.23018),
    ('ec3c2234-ad18-4e63-afad-a1f4c2c4061e'::uuid, 'Tromsø, Troms, Norvège', 'Tromsø', 69.6489, 18.95508),
    ('35ba3102-02f0-43d7-ab84-5fda79820bd4'::uuid, 'Rotorua, New Zealand, Nouvelle-Zélande', 'Rotorua', -38.13874, 176.24516),
    ('aa3fd074-1321-4932-b1ca-4835dadcdde9'::uuid, 'Silverton, Colorado, États-Unis', 'Silverton', 37.81194, -107.66451),
    ('80d9262a-efc3-496f-b841-fd825617a78b'::uuid, 'State College, PA, Etats-Unis', 'State College', 40.79339, -77.86),
    ('54ba78b1-248a-42ad-a433-19ef389f6d1f'::uuid, 'Vietnam, Viêt Nam', 'Đà Lạt', 11.94646, 108.44193),
    ('1b5a5656-7004-47e4-afb4-9ff59902b624'::uuid, 'George, Western Cape, Afrique du Sud', 'George', -33.963, 22.46173)
)
update public.race_events as event
set
  location_city = coalesce(event.location_city, reviewed.city),
  location_latitude = reviewed.latitude,
  location_longitude = reviewed.longitude
from reviewed
where event.id = reviewed.event_id
  and event.location = reviewed.stored_location
  and event.location_latitude is null;
