-- Organizer import allowance checks.
-- Run manually in a privileged Supabase SQL editor or psql session after migrations.
-- The script reuses one existing auth user, creates rollback-only usage rows,
-- exercises the service-role functions, and rolls back every fixture.

begin;

do $$
begin
  if not (
    select c.relrowsecurity
    from pg_class as c
    join pg_namespace as n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relname = 'organizer_import_usage'
  ) then
    raise exception 'organizer_import_usage must have RLS enabled.';
  end if;

  if exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'organizer_import_usage'
  ) then
    raise exception 'organizer_import_usage must stay service-only: no client policy.';
  end if;

  if has_table_privilege('anon', 'public.organizer_import_usage', 'SELECT')
    or has_table_privilege('authenticated', 'public.organizer_import_usage', 'SELECT')
    or has_table_privilege('authenticated', 'public.organizer_import_usage', 'INSERT') then
    raise exception 'Client roles must not receive organizer_import_usage privileges.';
  end if;

  if has_function_privilege('authenticated', 'public.claim_organizer_import_usage(uuid, uuid, uuid, boolean, integer, integer, integer)', 'EXECUTE')
    or has_function_privilege('anon', 'public.organizer_import_quota_status(uuid, integer)', 'EXECUTE') then
    raise exception 'Client roles must not execute the organizer import allowance functions.';
  end if;
end $$;

do $$
declare
  fixture_user uuid;
  claim jsonb;
  first_usage uuid;
begin
  select id into fixture_user from auth.users order by created_at limit 1;
  if fixture_user is null then
    raise exception 'These checks need one existing auth user.';
  end if;

  delete from public.organizer_import_usage where user_id = fixture_user;

  -- Three analyses are allowed, the fourth is refused.
  claim := public.claim_organizer_import_usage(fixture_user, null, null, false, 3, 1, 0);
  first_usage := (claim ->> 'usageId')::uuid;
  if (claim ->> 'allowed')::boolean is not true or (claim ->> 'used')::integer <> 1 then
    raise exception 'The first claim must be allowed and counted: %', claim;
  end if;
  perform public.claim_organizer_import_usage(fixture_user, null, null, false, 3, 1, 0);
  perform public.claim_organizer_import_usage(fixture_user, null, null, false, 3, 1, 0);
  update public.organizer_import_usage set status = 'completed' where user_id = fixture_user;

  claim := public.claim_organizer_import_usage(fixture_user, null, null, false, 3, 1, 0);
  if (claim ->> 'allowed')::boolean is not false or claim ->> 'usageId' is not null or (claim ->> 'used')::integer <> 3 then
    raise exception 'The fourth claim within 24 hours must be refused: %', claim;
  end if;
  if (select count(*) from public.organizer_import_usage where user_id = fixture_user) <> 3 then
    raise exception 'A refused claim must not insert a usage row.';
  end if;
  if (claim ->> 'resetsAt') is null then
    raise exception 'An exhausted allowance must say when the oldest analysis leaves the window.';
  end if;

  -- An admin is recorded but never limited nor counted.
  claim := public.claim_organizer_import_usage(fixture_user, null, null, true, 3, 0, 1);
  if (claim ->> 'allowed')::boolean is not true or (claim ->> 'used')::integer <> 3 then
    raise exception 'An exempt claim must be allowed without changing the count: %', claim;
  end if;

  -- A failed analysis, or one that found formats without a model reading, gives its slot back.
  update public.organizer_import_usage set status = 'failed' where id = first_usage;
  if (public.organizer_import_quota_status(fixture_user, 3) ->> 'used')::integer <> 2 then
    raise exception 'A failed analysis must not count.';
  end if;
  update public.organizer_import_usage set status = 'unassisted' where id = first_usage;
  if (public.organizer_import_quota_status(fixture_user, 3) ->> 'used')::integer <> 2 then
    raise exception 'An unassisted analysis must not count.';
  end if;

  -- A row left "started" by a killed function stops counting after six minutes.
  update public.organizer_import_usage
  set status = 'started', started_at = timezone('utc', now()) - interval '7 minutes'
  where id = first_usage;
  if (public.organizer_import_quota_status(fixture_user, 3) ->> 'used')::integer <> 2 then
    raise exception 'A stale started analysis must stop counting.';
  end if;
  update public.organizer_import_usage
  set started_at = timezone('utc', now()) - interval '2 minutes'
  where id = first_usage;
  if (public.organizer_import_quota_status(fixture_user, 3) ->> 'used')::integer <> 3 then
    raise exception 'A running analysis must count.';
  end if;

  -- An analysis older than 24 hours leaves the window.
  update public.organizer_import_usage
  set status = 'completed', started_at = timezone('utc', now()) - interval '25 hours'
  where id = first_usage;
  if (public.organizer_import_quota_status(fixture_user, 3) ->> 'used')::integer <> 2 then
    raise exception 'An analysis older than 24 hours must not count.';
  end if;

  begin
    insert into public.organizer_import_usage (user_id, status) values (fixture_user, 'unknown');
    raise exception 'Expected the status constraint to reject an unknown status.';
  exception
    when check_violation then null;
  end;
end $$;

rollback;
