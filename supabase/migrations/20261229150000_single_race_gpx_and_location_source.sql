-- `races` keeps two pairs of duplicated columns:
--   * GPX: `gpx_storage_path` / `gpx_sha256` are the truth, `gpx_path` / `gpx_hash` come from the old catalog;
--   * place: `location_text` is the truth, `location` is still written by SQL imports.
-- The code now reads and writes the first of each pair. The database keeps the other one coherent, so
-- the two can no longer disagree and no SQL import has to know about it. No column is dropped.

begin;

-- 1. The old GPX columns follow the canonical ones, on the rows whose route really changes.
create or replace function public.mirror_race_gpx_legacy_columns()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT'
    or new.gpx_storage_path is distinct from old.gpx_storage_path
    or new.gpx_sha256 is distinct from old.gpx_sha256 then
    new.gpx_path := new.gpx_storage_path;
    new.gpx_hash := new.gpx_sha256;
  end if;
  return new;
end;
$$;

revoke all on function public.mirror_race_gpx_legacy_columns() from public, anon, authenticated;

drop trigger if exists mirror_race_gpx_legacy_columns on public.races;
create trigger mirror_race_gpx_legacy_columns
before insert or update of gpx_storage_path, gpx_sha256 on public.races
for each row execute function public.mirror_race_gpx_legacy_columns();

-- 2. An import that only fills `location` also fills an empty `location_text`. The rest of
--    the function is unchanged.
create or replace function public.enforce_race_catalog_completeness()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  computed_missing text[] := array[]::text[];
begin
  if 'elevation_gain_m' = any(coalesce(new.missing_required_fields, array[]::text[])) then
    new.elevation_gain_m := null;
  end if;
  if new.gpx_storage_path is null and coalesce(new.gpx_hash, '') like 'pending:%' then
    new.gpx_path := null;
    new.gpx_hash := null;
  end if;
  if nullif(btrim(new.location_text), '') is null and nullif(btrim(new.location), '') is not null then
    new.location_text := btrim(new.location);
  end if;
  if new.race_date is null then computed_missing := array_append(computed_missing, 'race_date'); end if;
  if new.distance_km is null or new.distance_km <= 0 then computed_missing := array_append(computed_missing, 'distance_km'); end if;
  if nullif(btrim(new.location_text), '') is null then
    computed_missing := array_append(computed_missing, 'location');
  end if;
  if coalesce(nullif(btrim(new.source_url), ''), nullif(btrim(new.external_site_url), '')) is null then
    computed_missing := array_append(computed_missing, 'source_url');
  end if;

  new.missing_required_fields := computed_missing;
  if cardinality(computed_missing) > 0 then
    new.data_status := 'draft';
    new.is_live := false;
    new.racebook_is_live := false;
  end if;
  return new;
end;
$$;

-- 3. Rows that only have `location` today (the public pages already showed that value). Copying it is not
--    an organizer edit, so the Livret drafts are not marked as modified.
alter table public.races disable trigger bump_racebook_race_draft_revision_trigger;

update public.races
set location_text = btrim(location)
where nullif(btrim(location_text), '') is null
  and nullif(btrim(location), '') is not null;

alter table public.races enable trigger bump_racebook_race_draft_revision_trigger;

comment on column public.races.gpx_path is 'Legacy copy of gpx_storage_path, kept by a trigger. Do not read or write.';
comment on column public.races.gpx_hash is 'Legacy copy of gpx_sha256, kept by a trigger. Do not read or write.';
comment on column public.races.location is 'Place written by SQL imports; copied to location_text when that one is empty. Display location_text.';
comment on column public.races.is_published is 'Not a visibility flag of the site or the app. Only the RLS policies of races and race_aid_stations read it.';

commit;

notify pgrst, 'reload schema';
