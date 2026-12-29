-- "Ma saison": the races a runner plans, with the chosen format and the registration status.
-- A catalog race is linked by race_id; a race missing from the catalog only has the copied columns.
create table if not exists public.user_season_races (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.user_profiles(user_id) on delete cascade,
  race_id uuid references public.races(id) on delete set null,
  -- 'interested' is a favorite whose distance is chosen. A finished race is read from race_results.
  status text not null default 'interested' check (status in ('interested', 'to_register', 'registered')),
  is_goal boolean not null default false,
  race_name text check (char_length(race_name) <= 200),
  event_name text not null check (char_length(btrim(event_name)) between 1 and 200),
  race_date date,
  location text check (char_length(location) <= 200),
  distance_km numeric check (distance_km > 0 and distance_km <= 1000),
  elevation_gain_m numeric check (elevation_gain_m >= 0 and elevation_gain_m <= 100000),
  race_request_id bigint references public.race_requests(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint user_season_races_user_race_key unique (user_id, race_id)
);

comment on table public.user_season_races is
  'Races a runner plans. Owner-only: organizers must never read a row, only anonymous totals.';
comment on column public.user_season_races.event_name is
  'Copy taken when the race is added and refreshed when its format is deleted. Read the race while race_id is set.';

create index if not exists user_season_races_race_idx on public.user_season_races(race_id);
create index if not exists user_season_races_request_idx on public.user_season_races(race_request_id);

alter table public.user_season_races enable row level security;

revoke all on table public.user_season_races from anon, authenticated;
grant select, insert, update, delete on table public.user_season_races to authenticated;
grant all on table public.user_season_races to service_role;

drop policy if exists "Users can view own season races" on public.user_season_races;
create policy "Users can view own season races"
on public.user_season_races for select to authenticated
using ((select auth.uid()) = user_id);

-- The request must belong to the runner: race_requests is owner-readable, so its own RLS filters it.
drop policy if exists "Users can add own season races" on public.user_season_races;
create policy "Users can add own season races"
on public.user_season_races for insert to authenticated
with check (
  (select auth.uid()) = user_id
  and (
    race_request_id is null
    or exists (
      select 1 from public.race_requests as request_row
      where request_row.id = race_request_id and request_row.user_id = (select auth.uid())
    )
  )
);

drop policy if exists "Users can update own season races" on public.user_season_races;
create policy "Users can update own season races"
on public.user_season_races for update to authenticated
using ((select auth.uid()) = user_id)
with check (
  (select auth.uid()) = user_id
  and (
    race_request_id is null
    or exists (
      select 1 from public.race_requests as request_row
      where request_row.id = race_request_id and request_row.user_id = (select auth.uid())
    )
  )
);

drop policy if exists "Users can remove own season races" on public.user_season_races;
create policy "Users can remove own season races"
on public.user_season_races for delete to authenticated
using ((select auth.uid()) = user_id);

-- Same rule as race_results: a deleted format must not erase what the runner planned.
create or replace function public.snapshot_season_races_before_race_delete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.user_season_races as season_row
  set race_name = left(old.name, 200),
      event_name = coalesce(
        (select left(event_row.name, 200) from public.race_events as event_row
         where event_row.id = old.event_id and btrim(event_row.name) <> ''),
        season_row.event_name
      ),
      race_date = coalesce(old.race_date, season_row.race_date),
      -- Out-of-range catalog figures are left out: they must never block the deletion of a race.
      distance_km = case when old.distance_km > 0 and old.distance_km <= 1000
        then old.distance_km else season_row.distance_km end,
      elevation_gain_m = case when old.elevation_gain_m between 0 and 100000
        then old.elevation_gain_m else season_row.elevation_gain_m end
  where season_row.race_id = old.id;
  return old;
end;
$$;

revoke all on function public.snapshot_season_races_before_race_delete() from public, anon, authenticated;

drop trigger if exists snapshot_season_races_before_race_delete on public.races;
create trigger snapshot_season_races_before_race_delete
before delete on public.races
for each row execute function public.snapshot_season_races_before_race_delete();

-- The runner may know an ITRA index instead of a UTMB one.
alter table public.user_profiles add column if not exists itra_index numeric;
alter table public.user_profiles drop constraint if exists user_profiles_itra_index_check;
alter table public.user_profiles
  add constraint user_profiles_itra_index_check check (itra_index is null or (itra_index >= 0 and itra_index <= 2000));

notify pgrst, 'reload schema';
