-- Owner-only season races: privileges, policies, own request, snapshot at race deletion.
-- Run after 20261229160000_add_user_season_races.sql in a privileged test database.

begin;

do $$
begin
  if not exists (select 1 from pg_class where oid = 'public.user_season_races'::regclass and relrowsecurity) then
    raise exception 'user_season_races must have RLS enabled.';
  end if;
  if has_table_privilege('anon', 'public.user_season_races', 'select')
    or has_table_privilege('anon', 'public.user_season_races', 'insert') then
    raise exception 'Clients without a session must not access season races.';
  end if;
  if (
    select count(*) from pg_policies
    where schemaname = 'public' and tablename = 'user_season_races'
      and roles = array['authenticated']::name[]
      and coalesce(qual, with_check) like '%auth.uid()%user_id%'
  ) <> 4 then
    raise exception 'Expected four owner-scoped season race policies.';
  end if;
end;
$$;

do $$
declare
  runner uuid := gen_random_uuid();
  other uuid := gen_random_uuid();
  event_row_id uuid := gen_random_uuid();
  planned_race uuid := gen_random_uuid();
  other_request bigint;
  own_request bigint;
  kept public.user_season_races;
begin
  insert into auth.users (id, email)
  values (runner, runner::text || '@example.test'), (other, other::text || '@example.test');
  insert into public.user_profiles (user_id) values (runner), (other) on conflict (user_id) do nothing;
  insert into public.race_events (id, name) values (event_row_id, 'Season event');
  insert into public.races (id, slug, name, event_id, race_date, distance_km, elevation_gain_m, edition_group_id, series_name)
  values (planned_race, 'season-' || planned_race, 'Season 30 km', event_row_id, '2027-06-01', 30, 1200, planned_race, 'Season');
  insert into public.race_requests (user_id, race_name, location, requested_date)
  values (other, 'Other race', 'Gap', '2027-05-01') returning id into other_request;
  insert into public.race_requests (user_id, race_name, location, requested_date)
  values (runner, 'Village trail', 'Gap', '2027-05-01') returning id into own_request;

  perform set_config('request.jwt.claims', json_build_object('sub', runner, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', runner::text, true);
  set local role authenticated;

  insert into public.user_season_races (user_id, race_id, status, event_name)
  values (runner, planned_race, 'registered', 'Season event');
  insert into public.user_season_races (user_id, status, event_name, race_date, race_request_id)
  values (runner, 'to_register', 'Village trail', '2027-05-01', own_request);

  begin
    insert into public.user_season_races (user_id, event_name) values (other, 'Not mine');
    raise exception 'A runner wrote in the season of another.' using errcode = 'P0002';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.user_season_races (user_id, event_name, race_request_id)
    values (runner, 'Other race', other_request);
    raise exception 'A runner linked the request of another.' using errcode = 'P0002';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.user_season_races (user_id, race_id, event_name) values (runner, planned_race, 'Twice');
    raise exception 'A format was planned twice.' using errcode = 'P0002';
  exception when unique_violation then null;
  end;
  reset role;

  delete from public.races where id = planned_race;
  select * into kept from public.user_season_races where user_id = runner and race_name = 'Season 30 km';
  if kept.id is null or kept.race_id is not null or kept.status <> 'registered'
    or kept.event_name <> 'Season event' or kept.race_date <> date '2027-06-01' then
    raise exception 'A deleted race must leave its season row with a snapshot, got %.', kept;
  end if;

  perform set_config('request.jwt.claims', json_build_object('sub', other, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', other::text, true);
  set local role authenticated;
  if exists (select 1 from public.user_season_races) then
    raise exception 'A runner read the season of another.';
  end if;
  reset role;

  delete from auth.users where id = runner;
  if exists (select 1 from public.user_season_races where user_id = runner) then
    raise exception 'Deleting the account must delete its season.';
  end if;
end;
$$;

rollback;
