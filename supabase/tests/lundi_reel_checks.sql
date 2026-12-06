-- « La course du lundi » automation checks.
-- Run in a privileged SQL session after 20261206210000_add_lundi_reel_automation.sql and
-- 20261206210100_schedule_lundi_reel_automation_cron.sql.

begin;

do $$
begin
  if not (select relrowsecurity from pg_class join pg_namespace on pg_namespace.oid = pg_class.relnamespace where nspname = 'public' and relname = 'lundi_reel_items') then
    raise exception 'lundi_reel_items must have RLS enabled.';
  end if;
  if exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'lundi_reel_items') then
    raise exception 'lundi_reel_items must have no client policy.';
  end if;
  if has_table_privilege('anon', 'public.lundi_reel_items', 'SELECT')
    or has_table_privilege('authenticated', 'public.lundi_reel_items', 'SELECT')
    or has_table_privilege('authenticated', 'public.lundi_reel_items', 'INSERT')
    or has_table_privilege('authenticated', 'public.lundi_reel_items', 'UPDATE')
    or has_table_privilege('authenticated', 'public.lundi_reel_items', 'DELETE') then
    raise exception 'Client roles must not access lundi_reel_items.';
  end if;
  if not has_table_privilege('service_role', 'public.lundi_reel_items', 'SELECT,INSERT,UPDATE,DELETE') then
    raise exception 'The service role must manage lundi_reel_items.';
  end if;

  if has_function_privilege('anon', 'public.configure_lundi_reel_automation_cron()', 'execute')
    or has_function_privilege('authenticated', 'public.configure_lundi_reel_automation_cron()', 'execute') then
    raise exception 'Client roles must not configure the lundi reel automation cron.';
  end if;
  if not exists (select 1 from cron.job where jobname = 'lundi-reel-automation' and schedule = '32 * * * *') then
    raise exception 'The lundi-reel-automation cron job must run hourly at :32.';
  end if;

  -- The series and its publication switch exist and are off by default.
  if (select lundi_reel_enabled or lundi_reel_auto_publish from public.reel_automation_settings) then
    raise exception 'The lundi reel switches must be off by default.';
  end if;

  -- Publishing without review needs the series on.
  begin
    update public.reel_automation_settings set lundi_reel_auto_publish = true where not lundi_reel_enabled;
    if found then
      raise exception 'The lundi reel publication switch must need the series switch.';
    end if;
  exception when check_violation then
    null;
  end;

  -- A slot is a Monday, and there is one slot per Monday.
  begin
    insert into public.lundi_reel_items (planned_publish_date) values (date '2030-01-01');
    raise exception 'A lundi reel slot must be a Monday.';
  exception when check_violation then
    null;
  end;

  insert into public.lundi_reel_items (planned_publish_date) values (date '2030-01-07');
  begin
    insert into public.lundi_reel_items (planned_publish_date) values (date '2030-01-07');
    raise exception 'There must be one lundi reel slot per Monday.';
  exception when unique_violation then
    null;
  end;

  begin
    update public.lundi_reel_items set status = 'published' where planned_publish_date = date '2030-01-07';
    raise exception 'A lundi reel slot must keep a known status.';
  exception when check_violation then
    null;
  end;

  begin
    update public.lundi_reel_items set work = '[]'::jsonb where planned_publish_date = date '2030-01-07';
    raise exception 'The work of a lundi reel slot must be an object.';
  exception when check_violation then
    null;
  end;
end;
$$;

rollback;
