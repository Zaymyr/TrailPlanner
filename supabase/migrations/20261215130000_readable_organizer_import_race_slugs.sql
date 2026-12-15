-- Organizer imports inserted every new format with a technical slug
-- (« organizer-import-<uuid> »), so its public course page lived at an
-- unreadable URL. Two of those pages rank in Google's top results.
--
-- 1. build_readable_race_slug composes « <event>-<format>-<year> » with the
--    same normalization as event hub slugs (accents transliterated, any other
--    character becomes a hyphen); the event prefix is skipped when the format
--    name already contains it.
-- 2. next_free_race_slug adds « -2 », « -3 »… when the slug is used by another
--    race or reserved by race_slug_redirects.
-- 3. A BEFORE INSERT trigger replaces a technical import slug with a readable
--    one. Its name sorts before record_race_slug_redirect, so the reservation
--    check runs on the final slug.
-- 4. Existing technical slugs are renamed; record_race_slug_redirect stores
--    each old slug in race_slug_redirects, so old URLs answer with a 308.
-- Re-running is a no-op: only slugs starting with « organizer-import- » change.

create or replace function public.build_readable_race_slug(
  p_event_name text,
  p_race_name text,
  p_race_date date
)
returns text
language plpgsql
stable
set search_path = ''
as $$
declare
  event_part text := '';
  race_part text := '';
  identity text;
  year_suffix text := '';
begin
  if nullif(btrim(coalesce(p_event_name, '')), '') is not null then
    event_part := public.build_race_event_slug(p_event_name);
  end if;
  if nullif(btrim(coalesce(p_race_name, '')), '') is not null then
    race_part := public.build_race_event_slug(p_race_name);
  end if;

  identity := case
    when event_part = '' or event_part = 'evenement' then race_part
    when race_part = '' or race_part = 'evenement' then event_part
    when pg_catalog.strpos(race_part, event_part) > 0 then race_part
    else event_part || '-' || race_part
  end;

  if identity is null or identity = '' then
    identity := 'course';
  end if;

  if p_race_date is not null then
    year_suffix := '-' || pg_catalog.to_char(p_race_date, 'YYYY');
  end if;

  -- 160 characters maximum, keep room for the year and a « -N » suffix.
  return pg_catalog.btrim(pg_catalog.left(identity, 145), '-') || year_suffix;
end;
$$;

create or replace function public.next_free_race_slug(p_base_slug text, p_race_id uuid)
returns text
language plpgsql
stable
set search_path = ''
as $$
declare
  candidate text := p_base_slug;
  attempt integer := 1;
begin
  while exists (
      select 1 from public.races as race_row
      where race_row.slug = candidate
        and race_row.id is distinct from p_race_id
    )
    or exists (
      select 1 from public.race_slug_redirects as redirect_row
      where redirect_row.old_slug = candidate
    )
  loop
    attempt := attempt + 1;
    candidate := p_base_slug || '-' || attempt::text;
  end loop;
  return candidate;
end;
$$;

create or replace function public.assign_readable_import_race_slug()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  event_name text;
begin
  if new.slug is null or new.slug not like 'organizer-import-%' then
    return new;
  end if;

  select event_row.name into event_name
  from public.race_events as event_row
  where event_row.id = new.event_id;

  new.slug := public.next_free_race_slug(
    public.build_readable_race_slug(event_name, new.name, new.race_date),
    new.id
  );
  return new;
end;
$$;

revoke all on function public.build_readable_race_slug(text, text, date) from public, anon, authenticated;
revoke all on function public.next_free_race_slug(text, uuid) from public, anon, authenticated;
revoke all on function public.assign_readable_import_race_slug() from public, anon, authenticated;
grant execute on function public.build_readable_race_slug(text, text, date) to service_role;
grant execute on function public.next_free_race_slug(text, uuid) to service_role;

drop trigger if exists assign_readable_import_race_slug on public.races;
create trigger assign_readable_import_race_slug
before insert on public.races
for each row execute function public.assign_readable_import_race_slug();

-- Rename the existing technical slugs one by one, so two formats of the same
-- event never receive the same candidate.
do $$
declare
  race_row record;
begin
  for race_row in
    select r.id, r.name, r.race_date, e.name as event_name
    from public.races as r
    left join public.race_events as e on e.id = r.event_id
    where r.slug like 'organizer-import-%'
    order by r.created_at, r.id
  loop
    update public.races
    set slug = public.next_free_race_slug(
      public.build_readable_race_slug(race_row.event_name, race_row.name, race_row.race_date),
      race_row.id
    )
    where id = race_row.id;
  end loop;
end;
$$;
