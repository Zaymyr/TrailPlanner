-- "Ma saison": a race is the main goal (is_goal, one per runner in the app), a secondary goal
-- (several allowed) or a training race (neither).
alter table public.user_season_races add column if not exists is_secondary_goal boolean not null default false;
alter table public.user_season_races drop constraint if exists user_season_races_one_goal_level_check;
alter table public.user_season_races
  add constraint user_season_races_one_goal_level_check check (not (is_goal and is_secondary_goal));

comment on column public.user_season_races.is_secondary_goal is
  'Secondary goal of the season. Never true together with is_goal; neither means a training race.';

-- An admin added the requested race to the catalog: the race the runner typed becomes that one.
-- The status and the goal (main or secondary) are kept. Returns 'linked', 'linked_without_distance' when the runner must
-- still choose, or 'no_season_race' when the request did not come from a season.
create or replace function public.link_season_race_request(p_request_id bigint, p_event_id uuid)
returns text
language plpgsql
security invoker
set search_path = ''
as $$
declare
  season_row public.user_season_races%rowtype;
  existing_row public.user_season_races%rowtype;
  event_row public.race_events%rowtype;
  format_row public.races%rowtype;
  format_count integer;
begin
  select * into event_row from public.race_events where id = p_event_id and is_live;
  if not found then
    raise exception 'Event % is not visible in the catalog.', p_event_id using errcode = 'P0002';
  end if;

  select * into season_row from public.user_season_races
  where race_request_id = p_request_id order by created_at limit 1 for update;
  if not found then return 'no_season_race'; end if;

  -- Only the edition the runner planned: the dates may differ by a few weeks, not by a year.
  select count(*) into format_count from public.races as race
  where race.event_id = p_event_id and race.is_live
    and abs(coalesce(race.race_date, event_row.race_date, season_row.race_date) - season_row.race_date) <= 45;

  -- One format, or the one whose distance is the runner's within 10 % (2 km for the short ones).
  select race.* into format_row from public.races as race
  where race.event_id = p_event_id and race.is_live
    and abs(coalesce(race.race_date, event_row.race_date, season_row.race_date) - season_row.race_date) <= 45
    and (
      format_count = 1
      or abs(race.distance_km - season_row.distance_km) <= greatest(2, season_row.distance_km * 0.1)
    )
  order by abs(race.distance_km - season_row.distance_km) nulls last,
    abs(race.elevation_gain_m - season_row.elevation_gain_m) nulls last, race.id
  limit 1;

  if format_row.id is not null then
    select * into existing_row from public.user_season_races
    where user_id = season_row.user_id and race_id = format_row.id and id <> season_row.id for update;
    if found then
      -- The runner already found the race in the catalog: one bib, with the most advanced status.
      delete from public.user_season_races where id = existing_row.id;
      season_row.is_goal := season_row.is_goal or existing_row.is_goal;
      season_row.is_secondary_goal := not season_row.is_goal
        and (season_row.is_secondary_goal or existing_row.is_secondary_goal);
      if array_position(array['interested', 'to_register', 'registered'], existing_row.status)
        > array_position(array['interested', 'to_register', 'registered'], season_row.status) then
        season_row.status := existing_row.status;
      end if;
    end if;
  end if;

  update public.user_season_races
  set race_id = format_row.id,
      event_id = p_event_id,
      status = season_row.status,
      is_goal = season_row.is_goal,
      is_secondary_goal = season_row.is_secondary_goal,
      event_name = coalesce(nullif(left(btrim(event_row.name), 200), ''), season_row.event_name),
      race_name = left(format_row.name, 200),
      race_date = coalesce(format_row.race_date, season_row.race_date),
      updated_at = timezone('utc', now())
  where id = season_row.id;

  return case when format_row.id is null then 'linked_without_distance' else 'linked' end;
end;
$$;

revoke all on function public.link_season_race_request(bigint, uuid) from public, anon, authenticated;
grant execute on function public.link_season_race_request(bigint, uuid) to service_role;

notify pgrst, 'reload schema';
