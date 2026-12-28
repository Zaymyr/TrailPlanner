-- Real race result typed by the runner after the race ("Tu as mis combien ?").
-- One row per runner and race format, readable and writable only by its owner.
create table if not exists public.race_results (
  user_id uuid not null references public.user_profiles(user_id) on delete cascade,
  race_id uuid not null references public.races(id) on delete cascade,
  status text not null check (status in ('finished', 'dnf', 'dns')),
  finish_minutes integer,
  stop_minutes integer,
  planned_minutes integer check (planned_minutes is null or planned_minutes between 1 and 20160),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  primary key (user_id, race_id),
  constraint race_results_time_matches_status check (
    (
      status = 'finished'
      and finish_minutes is not null
      and finish_minutes between 1 and 20160
      and stop_minutes is not null
      and stop_minutes >= 0
      and stop_minutes < finish_minutes
    )
    or (status <> 'finished' and finish_minutes is null and stop_minutes is null)
  )
);

create index if not exists race_results_race_idx
  on public.race_results(race_id);

alter table public.race_results enable row level security;

revoke all on table public.race_results from anon, authenticated;
grant select, insert, update, delete on table public.race_results to authenticated;
grant all on table public.race_results to service_role;

drop policy if exists "Users can view own race results" on public.race_results;
create policy "Users can view own race results"
on public.race_results
for select
to authenticated
using ((select auth.uid()) = user_id);

drop policy if exists "Users can add own race results" on public.race_results;
create policy "Users can add own race results"
on public.race_results
for insert
to authenticated
with check ((select auth.uid()) = user_id);

drop policy if exists "Users can correct own race results" on public.race_results;
create policy "Users can correct own race results"
on public.race_results
for update
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

drop policy if exists "Users can remove own race results" on public.race_results;
create policy "Users can remove own race results"
on public.race_results
for delete
to authenticated
using ((select auth.uid()) = user_id);

notify pgrst, 'reload schema';
