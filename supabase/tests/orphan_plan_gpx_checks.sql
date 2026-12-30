-- Orphan plan GPX: only old copies without a plan are named, and clients cannot call the function.
-- Run after 20261229130000_clean_orphan_plan_gpx.sql in a privileged test database.

begin;

do $$
declare
  runner uuid := gen_random_uuid();
  kept_path text := 'checks/' || gen_random_uuid() || '.gpx';
  orphan_path text := 'checks/' || gen_random_uuid() || '.gpx';
  recent_path text := 'checks/' || gen_random_uuid() || '.gpx';
  other_bucket_path text := 'checks/' || gen_random_uuid() || '.gpx';
  plan_id uuid := gen_random_uuid();
  named text[];
begin
  if has_function_privilege('anon', 'public.list_orphan_plan_gpx(integer)', 'execute')
    or has_function_privilege('authenticated', 'public.list_orphan_plan_gpx(integer)', 'execute')
    or not has_function_privilege('service_role', 'public.list_orphan_plan_gpx(integer)', 'execute') then
    raise exception 'Only the service role may list orphan plan GPX files.';
  end if;

  insert into storage.buckets (id, name) values ('plan-gpx', 'plan-gpx'), ('race-gpx', 'race-gpx') on conflict do nothing;
  -- Dated before any real object, so that the oldest-first limit always covers the fixtures.
  insert into storage.objects (bucket_id, name, created_at) values
    ('plan-gpx', kept_path, timestamptz '2000-01-01'),
    ('plan-gpx', orphan_path, timestamptz '2000-01-01'),
    ('plan-gpx', recent_path, now()),
    ('race-gpx', other_bucket_path, timestamptz '2000-01-01');

  insert into auth.users (id, email) values (runner, runner::text || '@example.test');
  insert into public.race_plans (id, user_id, name, planner_values, elevation_profile, plan_gpx_path)
  values (plan_id, runner, 'Checks', '{}'::jsonb, '[]'::jsonb, kept_path);

  select array_agg(storage_path) into named from public.list_orphan_plan_gpx(100) where storage_path like 'checks/%';
  if named is distinct from array[orphan_path] then
    raise exception 'Expected only the old copy without a plan, got %.', named;
  end if;

  if (select count(*) from public.list_orphan_plan_gpx(1)) <> 1 then
    raise exception 'The limit must be respected.';
  end if;

  -- Deleting the plan from the app is enough to name its copy.
  update public.race_plans set plan_gpx_path = recent_path where id = plan_id;
  select array_agg(storage_path) into named from public.list_orphan_plan_gpx(100) where storage_path = kept_path;
  if named is distinct from array[kept_path] then
    raise exception 'A copy that lost its plan must be named.';
  end if;

  delete from public.race_plans where plan_gpx_path is not null;
  if exists (select 1 from public.list_orphan_plan_gpx(100)) then
    raise exception 'Nothing may be named when no plan has a GPX.';
  end if;
end;
$$;

rollback;
