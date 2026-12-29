-- One source for the GPX and the place of a race: legacy columns follow, they never lead.
-- Run after 20261229150000_single_race_gpx_and_location_source.sql in a privileged test database.

begin;

do $$
declare
  target uuid := gen_random_uuid();
  row_now public.races%rowtype;
begin
  -- An SQL import that only knows `location`, with an invented legacy GPX path.
  insert into public.races (id, edition_group_id, series_name, slug, name, race_date, distance_km, source_url, location, gpx_path, gpx_hash, is_live)
  values (target, target, 'Checks', 'checks-' || target, 'Checks', date '2027-06-01', 20, 'https://example.test', ' Annecy ', 'invented.gpx', 'manual:x', false);
  select * into row_now from public.races where id = target;
  if row_now.location_text is distinct from 'Annecy' or 'location' = any(row_now.missing_required_fields) then
    raise exception 'location must fill an empty location_text, got %.', row_now.location_text;
  end if;
  if row_now.gpx_path is not null or row_now.gpx_hash is not null then
    raise exception 'A race without a stored GPX must not keep an invented path.';
  end if;

  -- The canonical place always wins.
  update public.races set location_text = 'Annecy, départ du Pâquier' where id = target;
  update public.races set location = 'Haute-Savoie' where id = target;
  select * into row_now from public.races where id = target;
  if row_now.location_text <> 'Annecy, départ du Pâquier' or row_now.location <> 'Haute-Savoie' then
    raise exception 'A filled location_text must never be replaced.';
  end if;

  -- The legacy GPX columns follow the upload, its replacement and its removal.
  update public.races set gpx_storage_path = 'catalog/a.gpx', gpx_sha256 = 'aaa' where id = target;
  select * into row_now from public.races where id = target;
  if row_now.gpx_path is distinct from 'catalog/a.gpx' or row_now.gpx_hash is distinct from 'aaa' then
    raise exception 'The legacy GPX columns must follow the upload.';
  end if;
  update public.races set gpx_storage_path = null, gpx_sha256 = null where id = target;
  select * into row_now from public.races where id = target;
  if row_now.gpx_path is not null or row_now.gpx_hash is not null then
    raise exception 'The legacy GPX columns must follow the removal.';
  end if;

  -- Without any place, the race is still an incomplete draft.
  update public.races set location_text = null, location = null where id = target;
  select * into row_now from public.races where id = target;
  if row_now.data_status <> 'draft' or not ('location' = any(row_now.missing_required_fields)) then
    raise exception 'A race without a place must stay a draft.';
  end if;

  if exists (select 1 from public.races where nullif(btrim(location_text), '') is null and nullif(btrim(location), '') is not null) then
    raise exception 'Every known place must be in location_text.';
  end if;
  if exists (select 1 from pg_trigger where tgrelid = 'public.races'::regclass and tgname = 'bump_racebook_race_draft_revision_trigger' and tgenabled <> 'O') then
    raise exception 'The Livret draft trigger must be enabled again.';
  end if;
end;
$$;

rollback;
