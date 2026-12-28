-- Owner-only race results: privileges, policies and time/status consistency.
-- Run after 20261228100000_add_race_results.sql in a privileged test database.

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

rollback;
