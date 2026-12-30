-- Runners delete a plan straight in the database (installed apps included), so the private copy of its
-- GPX stayed in Storage forever. This function names the copies no plan uses any more; the daily job
-- removes them through the Storage API, the only supported way to delete an object.
create or replace function public.list_orphan_plan_gpx(p_limit integer default 50)
returns table (storage_path text, size_bytes bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select object_row.name, coalesce((object_row.metadata ->> 'size')::bigint, 0)
  from storage.objects as object_row
  where object_row.bucket_id = 'plan-gpx'
    -- The copy is uploaded before its plan is saved: a recent file may still be waiting for it.
    and object_row.created_at < now() - interval '7 days'
    and not exists (
      select 1 from public.race_plans as plan_row where plan_row.plan_gpx_path = object_row.name
    )
    -- Without a single linked plan, the plans are unreadable or being restored: name nothing.
    and exists (select 1 from public.race_plans as any_plan where any_plan.plan_gpx_path is not null)
  order by object_row.created_at
  limit least(greatest(coalesce(p_limit, 50), 0), 100);
$$;

revoke all on function public.list_orphan_plan_gpx(integer) from public, anon, authenticated;
grant execute on function public.list_orphan_plan_gpx(integer) to service_role;

select public.configure_daily_web_cron('plan-gpx-cleanup', '7 5 * * *', '/api/cron/plan-gpx-cleanup');

notify pgrst, 'reload schema';
