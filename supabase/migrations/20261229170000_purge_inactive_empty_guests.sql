-- The app opens a guest account for every visitor. Accounts that never kept anything and are no longer
-- used are deleted after 6 months. "Empty" is deliberately strict: no row in ANY public table linked to
-- the account, except the technical ones listed below. A table added later protects its accounts
-- without a change here. A guest who has, or ever had, a plan is never deleted automatically.
create or replace function public.purge_inactive_empty_guests(p_limit integer default 200)
returns integer
language plpgsql
set search_path = ''
as $$
declare
  -- Rows created without any action of the runner.
  v_technical constant text[] := array['user_profiles', 'race_event_update_reads', 'runner_launch_cohorts'];
  v_has_content text;
  v_deleted integer;
begin
  select string_agg(
    format('exists (select 1 from public.%I as content where content.%I = account.id)', link.table_name, link.column_name),
    ' or ' order by link.table_name, link.column_name
  )
  into v_has_content
  from (
    select linked_table.relname as table_name, linked_column.attname as column_name
    from pg_catalog.pg_constraint as fk
    join pg_catalog.pg_class as linked_table on linked_table.oid = fk.conrelid
    join pg_catalog.pg_attribute as linked_column
      on linked_column.attrelid = fk.conrelid and linked_column.attnum = fk.conkey[1]
    where fk.contype = 'f'
      and fk.confrelid in ('auth.users'::regclass, 'public.user_profiles'::regclass)
      and linked_table.relnamespace = 'public'::regnamespace
      and linked_table.relname <> all (v_technical)
    union
    -- Linked to an account without a foreign key.
    select 'race_requests', 'user_id'
  ) as link;

  if v_has_content is null or position('race_plans' in v_has_content) = 0 then
    raise exception 'The tables holding the runners'' content were not found: nothing is deleted.';
  end if;

  execute format(
    $query$
      with doomed as (
        select account.id
        from auth.users as account
        where account.is_anonymous
          and account.email is null
          and greatest(
            account.created_at,
            account.last_sign_in_at,
            (
              select max(greatest(session.created_at, session.updated_at, session.refreshed_at at time zone 'utc'))
              from auth.sessions as session
              where session.user_id = account.id
            )
          ) < now() - interval '6 months'
          and not (%s)
        order by account.created_at
        limit $1
        for update of account skip locked
      )
      delete from auth.users as account using doomed where account.id = doomed.id
    $query$,
    v_has_content
  ) using least(greatest(coalesce(p_limit, 200), 0), 500);
  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$$;

comment on function public.purge_inactive_empty_guests(integer) is
  'Daily job: deletes guest accounts without any content, unused for 6 months. Never a guest with a plan.';

-- Only the scheduled job (database owner) runs it.
revoke all on function public.purge_inactive_empty_guests(integer) from public, anon, authenticated, service_role;

do $$
declare
  v_job_id bigint;
begin
  for v_job_id in select job.jobid from cron.job as job where job.jobname = 'inactive-guests-purge' loop
    perform cron.unschedule(v_job_id);
  end loop;

  perform cron.schedule('inactive-guests-purge', '43 4 * * *', 'select public.purge_inactive_empty_guests();');
end;
$$;
