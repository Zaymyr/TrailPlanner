-- A runner's real time must outlive the catalog: deleting a format, an edition or an event used to
-- erase every result typed on it. The result now stays, detached, with a snapshot of the race.

-- `(user_id, race_id)` stays unique: installed apps upsert with `on_conflict=user_id,race_id`.
alter table public.race_results
  add column if not exists id uuid not null default gen_random_uuid(),
  add column if not exists race_name text,
  add column if not exists event_name text,
  add column if not exists race_date date,
  add column if not exists distance_km numeric,
  add column if not exists elevation_gain_m numeric;

alter table public.race_results drop constraint if exists race_results_pkey;
alter table public.race_results add constraint race_results_pkey primary key (id);
alter table public.race_results drop constraint if exists race_results_user_race_key;
alter table public.race_results add constraint race_results_user_race_key unique (user_id, race_id);

alter table public.race_results alter column race_id drop not null;
alter table public.race_results drop constraint if exists race_results_race_id_fkey;
alter table public.race_results
  add constraint race_results_race_id_fkey foreign key (race_id) references public.races(id) on delete set null;

comment on column public.race_results.race_id is
  'Catalog format. Null only when the format was deleted after the answer: see the snapshot columns.';
comment on column public.race_results.race_name is
  'Snapshot written when the format is deleted. Null while race_id is set: read the race instead.';

-- Written at deletion and not when the runner answers: the last known values are kept, and nothing
-- has to be synchronised while the race exists. BEFORE, so the race and its event are still readable.
create or replace function public.snapshot_race_results_before_race_delete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.race_results as result_row
  set race_name = old.name,
      event_name = (select event_row.name from public.race_events as event_row where event_row.id = old.event_id),
      race_date = old.race_date,
      distance_km = old.distance_km,
      elevation_gain_m = old.elevation_gain_m
  where result_row.race_id = old.id;
  return old;
end;
$$;

revoke all on function public.snapshot_race_results_before_race_delete() from public, anon, authenticated;

drop trigger if exists snapshot_race_results_before_race_delete on public.races;
create trigger snapshot_race_results_before_race_delete
before delete on public.races
for each row execute function public.snapshot_race_results_before_race_delete();

-- Clients still answer for a catalog format only. The foreign key action does not go through RLS.
drop policy if exists "Users can add own race results" on public.race_results;
create policy "Users can add own race results"
on public.race_results
for insert
to authenticated
with check ((select auth.uid()) = user_id and race_id is not null);

drop policy if exists "Users can correct own race results" on public.race_results;
create policy "Users can correct own race results"
on public.race_results
for update
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id and race_id is not null);

notify pgrst, 'reload schema';
