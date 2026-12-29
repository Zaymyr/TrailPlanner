-- Owner-only season races: privileges, policies, own request, snapshot at race deletion.
-- Run after 20261229170000_add_season_secondary_goal.sql in a privileged test database.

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

-- Linking a requested race to its new catalog event.
do $$
declare
  runner uuid := gen_random_uuid();
  event_row_id uuid := gen_random_uuid();
  hidden_event uuid := gen_random_uuid();
  short_race uuid := gen_random_uuid();
  long_race uuid := gen_random_uuid();
  last_year uuid := gen_random_uuid();
  request_id bigint;
  loose_request bigint;
  outcome text;
  linked public.user_season_races;
begin
  if has_function_privilege('authenticated', 'public.link_season_race_request(bigint, uuid)', 'execute')
    or has_function_privilege('anon', 'public.link_season_race_request(bigint, uuid)', 'execute') then
    raise exception 'Only the server may link a season race.';
  end if;

  insert into auth.users (id, email) values (runner, runner::text || '@example.test');
  insert into public.user_profiles (user_id) values (runner) on conflict (user_id) do nothing;
  insert into public.race_events (id, name, is_live) values (event_row_id, 'Village trail', true), (hidden_event, 'Hidden', false);
  insert into public.races (id, slug, name, event_id, race_date, distance_km, elevation_gain_m, edition_group_id, series_name, location_text, source_url, is_live)
  values
    (short_race, 'link-' || short_race, '12 km', event_row_id, '2027-05-08', 12, 300, short_race, 'S', 'Gap', 'https://example.test', true),
    (long_race, 'link-' || long_race, '42 km', event_row_id, '2027-05-08', 42, 2000, long_race, 'L', 'Gap', 'https://example.test', true),
    (last_year, 'link-' || last_year, '40 km', event_row_id, '2026-05-08', 40, 2000, last_year, 'L', 'Gap', 'https://example.test', true);
  insert into public.race_requests (user_id, race_name, location, requested_date)
  values (runner, 'Village', 'Gap', '2027-05-01') returning id into request_id;
  insert into public.race_requests (user_id, race_name, location, requested_date)
  values (runner, 'Loose', 'Gap', '2027-05-01') returning id into loose_request;
  insert into public.user_season_races (user_id, status, is_goal, event_name, race_date, distance_km, race_request_id)
  values (runner, 'registered', true, 'Village', '2027-05-01', 80, request_id);

  begin
    perform public.link_season_race_request(request_id, hidden_event);
    raise exception 'A hidden event was linked.' using errcode = 'P0003';
  exception when sqlstate 'P0002' then null;
  end;
  if public.link_season_race_request(loose_request, event_row_id) <> 'no_season_race' then
    raise exception 'A request without a season race must not link.';
  end if;

  -- 80 km is none of the formats: the event is known, the runner still chooses.
  outcome := public.link_season_race_request(request_id, event_row_id);
  select * into linked from public.user_season_races where user_id = runner;
  if outcome <> 'linked_without_distance' or linked.race_id is not null or linked.event_id <> event_row_id
    or linked.status <> 'registered' or not linked.is_goal or linked.event_name <> 'Village trail' then
    raise exception 'Unexpected link without a distance: % %.', outcome, linked;
  end if;

  -- The right edition and distance, merged with the bib the runner already made from the catalog.
  update public.user_season_races set distance_km = 41, status = 'to_register' where user_id = runner;
  insert into public.user_season_races (user_id, race_id, status, event_name) values (runner, long_race, 'registered', 'Village trail');
  -- A main goal wins over a secondary one when two bibs become one.
  update public.user_season_races set is_secondary_goal = true where user_id = runner and race_id = long_race;
  outcome := public.link_season_race_request(request_id, event_row_id);
  select * into strict linked from public.user_season_races where user_id = runner;
  if outcome <> 'linked' or linked.race_id <> long_race or linked.status <> 'registered' or not linked.is_goal
    or linked.is_secondary_goal or linked.race_date <> date '2027-05-08' then
    raise exception 'Unexpected link: % %.', outcome, linked;
  end if;

  begin
    update public.user_season_races set is_secondary_goal = true where user_id = runner;
    raise exception 'A race was both the main and a secondary goal.' using errcode = 'P0003';
  exception when check_violation then null;
  end;
end;
$$;

rollback;
