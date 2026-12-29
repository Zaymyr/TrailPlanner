-- Purge of inactive empty guests: only an old guest without any content is deleted.
-- Run after 20261229170000_purge_inactive_empty_guests.sql in a privileged test database.

begin;

do $$
declare
  long_ago constant timestamptz := now() - interval '7 months';
  empty_guest uuid := gen_random_uuid();
  recent_guest uuid := gen_random_uuid();
  returning_guest uuid := gen_random_uuid();
  planning_guest uuid := gen_random_uuid();
  gear_guest uuid := gen_random_uuid();
  requesting_guest uuid := gen_random_uuid();
  future_guest uuid := gen_random_uuid();
  real_account uuid := gen_random_uuid();
  survivors uuid[];
  removed integer;
begin
  if has_function_privilege('anon', 'public.purge_inactive_empty_guests(integer)', 'execute')
    or has_function_privilege('authenticated', 'public.purge_inactive_empty_guests(integer)', 'execute')
    or has_function_privilege('service_role', 'public.purge_inactive_empty_guests(integer)', 'execute') then
    raise exception 'Only the scheduled job may purge guests.';
  end if;

  -- Existing rows of the test database must not change the counts below.
  update auth.users set last_sign_in_at = now();

  insert into auth.users (id, is_anonymous, email, created_at, last_sign_in_at) values
    (empty_guest, true, null, long_ago, long_ago),
    (recent_guest, true, null, now() - interval '5 months', null),
    (returning_guest, true, null, long_ago, long_ago),
    (planning_guest, true, null, long_ago, long_ago),
    (gear_guest, true, null, long_ago, long_ago),
    (requesting_guest, true, null, long_ago, long_ago),
    (future_guest, true, null, long_ago, long_ago),
    (real_account, false, real_account::text || '@example.test', long_ago, long_ago);
  insert into public.user_profiles (user_id) values
    (empty_guest), (gear_guest), (planning_guest), (future_guest) on conflict do nothing;

  insert into auth.sessions (id, user_id, created_at, updated_at, refreshed_at)
  values (gen_random_uuid(), returning_guest, long_ago, long_ago, (now() - interval '1 month') at time zone 'utc');
  insert into public.race_plans (user_id, name, planner_values, elevation_profile)
  values (planning_guest, 'Checks', '{}'::jsonb, '[]'::jsonb);
  insert into public.app_feedback (user_id, subject, detail) values (gear_guest, 'Checks', 'Checks');
  insert into public.race_requests (user_id, race_name, location, requested_date) values (requesting_guest, 'Checks', 'Checks', current_date);

  -- A table created after this migration protects its accounts without any change.
  create table public.future_runner_content (user_id uuid references public.user_profiles (user_id) on delete cascade);
  insert into public.future_runner_content values (future_guest);

  if public.purge_inactive_empty_guests(0) <> 0 then
    raise exception 'The limit must be respected.';
  end if;

  removed := public.purge_inactive_empty_guests();
  if removed <> 1 then
    raise exception 'Expected one deleted guest, got %.', removed;
  end if;
  if exists (select 1 from auth.users where id = empty_guest)
    or exists (select 1 from public.user_profiles where user_id = empty_guest) then
    raise exception 'The empty guest and its profile must be gone.';
  end if;

  select array_agg(id) into survivors from auth.users
  where id in (recent_guest, returning_guest, planning_guest, gear_guest, requesting_guest, future_guest, real_account);
  if cardinality(survivors) <> 7 then
    raise exception 'A recent, returning, active or real account was deleted.';
  end if;

  if public.purge_inactive_empty_guests() <> 0 then
    raise exception 'A second run must delete nothing.';
  end if;
  if (select count(*) from cron.job where jobname = 'inactive-guests-purge') <> 1 then
    raise exception 'The job must be scheduled once.';
  end if;
end;
$$;

rollback;
