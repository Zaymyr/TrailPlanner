-- Owner-only race results: privileges, policies and time/status consistency.
-- Results outlive a deleted race, with a snapshot.
-- Run after 20261229110000_keep_race_results_after_race_deletion.sql in a privileged test database.

begin;

do $$
declare
  test_user uuid;
  test_race uuid;
begin
  if not exists (
    select 1 from pg_class where oid = 'public.race_results'::regclass and relrowsecurity
  ) then
    raise exception 'race_results must have RLS enabled.';
  end if;

  if has_table_privilege('anon', 'public.race_results', 'select')
    or has_table_privilege('anon', 'public.race_results', 'insert')
    or has_table_privilege('anon', 'public.race_results', 'update')
    or has_table_privilege('anon', 'public.race_results', 'delete') then
    raise exception 'Clients without a session must not access race results.';
  end if;

  if (
    select count(*)
    from pg_policies
    where schemaname = 'public'
      and tablename = 'race_results'
      and roles = array['authenticated']::name[]
      and cmd in ('SELECT', 'INSERT', 'UPDATE', 'DELETE')
      and coalesce(qual, with_check) like '%auth.uid()%user_id%'
  ) <> 4 then
    raise exception 'Expected four owner-scoped race result policies.';
  end if;

  select user_id into test_user from public.user_profiles limit 1;
  select id into test_race from public.races limit 1;

  if test_user is null or test_race is null then
    raise notice 'No profile or race available: constraint checks skipped.';
    return;
  end if;

  begin
    insert into public.race_results (user_id, race_id, status) values (test_user, test_race, 'finished');
    raise exception 'race_results accepted a finished race without a time.' using errcode = 'P0002';
  exception when check_violation then null;
  end;

  begin
    insert into public.race_results (user_id, race_id, status, finish_minutes, stop_minutes)
    values (test_user, test_race, 'finished', 60, 60);
    raise exception 'race_results accepted stops as long as the race.' using errcode = 'P0002';
  exception when check_violation then null;
  end;

  begin
    insert into public.race_results (user_id, race_id, status, finish_minutes, stop_minutes)
    values (test_user, test_race, 'dnf', 60, 0);
    raise exception 'race_results accepted a time on an unfinished race.' using errcode = 'P0002';
  exception when check_violation then null;
  end;
end;
$$;

-- Self-contained fixtures: a runner, an event and two formats, all rolled back.
do $$
declare
  runner uuid := gen_random_uuid();
  event_row_id uuid := gen_random_uuid();
  first_race uuid := gen_random_uuid();
  second_race uuid := gen_random_uuid();
  kept public.race_results;
begin
  insert into auth.users (id, email) values (runner, runner::text || '@example.test');
  insert into public.user_profiles (user_id) values (runner) on conflict (user_id) do nothing;
  insert into public.race_events (id, name) values (event_row_id, 'Snapshot event');
  insert into public.races (id, slug, name, event_id, race_date, distance_km, elevation_gain_m, edition_group_id, series_name)
  values
    (first_race, 'snapshot-' || first_race, 'Snapshot 30 km', event_row_id, '2026-06-01', 30, 1200, first_race, 'Snapshot'),
    (second_race, 'snapshot-' || second_race, 'Snapshot 50 km', event_row_id, '2026-06-02', 50, 2400, second_race, 'Snapshot');

  perform set_config('request.jwt.claims', json_build_object('sub', runner, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', runner::text, true);
  set local role authenticated;

  -- Payload of the installed app, sent twice: an answer, then its correction.
  for attempt in 1..2 loop
    insert into public.race_results (user_id, race_id, status, finish_minutes, stop_minutes, planned_minutes, updated_at)
    values (runner, first_race, 'finished', 240 + attempt, 10, 250, now())
    on conflict (user_id, race_id) do update
    set status = excluded.status,
        finish_minutes = excluded.finish_minutes,
        stop_minutes = excluded.stop_minutes,
        planned_minutes = excluded.planned_minutes,
        updated_at = excluded.updated_at;
  end loop;
  insert into public.race_results (user_id, race_id, status) values (runner, second_race, 'dnf');

  begin
    insert into public.race_results (user_id, status) values (runner, 'dns');
    raise exception 'A client added a result without a race.' using errcode = 'P0002';
  exception when insufficient_privilege then null;
  end;
  reset role;

  if (select count(*) from public.race_results where user_id = runner) <> 2 then
    raise exception 'The app upsert must keep one row per runner and race.';
  end if;

  -- Both formats go at once, as an event deletion does: two detached rows must coexist.
  delete from public.races where event_id = event_row_id;

  select * into kept from public.race_results where user_id = runner and race_name = 'Snapshot 30 km';
  if kept.id is null
    or kept.race_id is not null
    or kept.finish_minutes <> 242
    or kept.event_name is distinct from 'Snapshot event'
    or kept.race_date <> date '2026-06-01'
    or kept.distance_km <> 30
    or kept.elevation_gain_m <> 1200 then
    raise exception 'A deleted race must leave the result with its snapshot, got %.', kept;
  end if;
  if (select count(*) from public.race_results where user_id = runner and race_id is null) <> 2 then
    raise exception 'Every result of the deleted event must be kept.';
  end if;

  set local role authenticated;
  if (select count(*) from public.race_results) <> 2 then
    raise exception 'The runner must still read their detached results, and only theirs.';
  end if;
  reset role;

  delete from auth.users where id = runner;
  if exists (select 1 from public.race_results where user_id = runner) then
    raise exception 'Deleting the account must delete its results, detached or not.';
  end if;
end;
$$;

rollback;
