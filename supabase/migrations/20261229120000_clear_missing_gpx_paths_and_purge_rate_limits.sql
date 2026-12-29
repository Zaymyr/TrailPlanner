-- 1. Formats that announce a route without any stored file. `races.gpx_path` was mandatory at first, so
--    imports and edition clones filled it with a placeholder; the public pages read it as a real route.
-- 2. `purge_expired_rate_limit_entries()` has existed since 20260304120000 but nothing ever called it.

begin;

-- Correcting a technical column is not an organizer edit: a published Livret must not be shown as
-- « modified since its publication ».
alter table public.races disable trigger bump_racebook_race_draft_revision_trigger;

update public.races as race_row
set gpx_path = null,
    gpx_hash = null
where race_row.gpx_path is not null
  and race_row.gpx_storage_path is null
  and not exists (
    select 1
    from storage.objects as object_row
    where object_row.bucket_id = 'race-gpx'
      and object_row.name = race_row.gpx_path
  );

alter table public.races enable trigger bump_racebook_race_draft_revision_trigger;

commit;

do $$
declare
  v_job_id bigint;
begin
  for v_job_id in select job.jobid from cron.job as job where job.jobname = 'rate-limit-entries-purge' loop
    perform cron.unschedule(v_job_id);
  end loop;

  perform cron.schedule(
    'rate-limit-entries-purge',
    '33 4 * * *',
    'select public.purge_expired_rate_limit_entries();'
  );
end;
$$;
