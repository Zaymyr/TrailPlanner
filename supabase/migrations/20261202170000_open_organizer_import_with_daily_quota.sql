-- Assisted organizer import, opened to every organizer of an event (2026-12-02).
--
-- 1. `organizer_import_usage`: one row per analysis started. It carries the daily allowance
--    (3 analyses per account and rolling 24 hours, taken atomically by
--    `claim_organizer_import_usage`) and doubles as the usage journal of the feature
--    (tokens, formats found, whether the import was applied). Service-only, like the sessions.
-- 2. `apply_organizer_import_field_patches`: a draft format completed by an import no longer
--    becomes `is_live`. The ordinary organizer route already keeps it private; the import was
--    admin-only when it was written and must not publish on behalf of an organizer.
-- 3. The hourly cleanup of expired import sessions was never scheduled in production (the Vault
--    secrets were missing when its migration ran). It is scheduled here with the shared
--    pg_cron + pg_net helper, which reads the secrets at run time.

create table if not exists public.organizer_import_usage (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  event_id uuid references public.race_events(id) on delete set null,
  edition_id uuid references public.race_event_editions(id) on delete set null,
  status text not null default 'started',
  is_exempt boolean not null default false,
  url_count integer not null default 0,
  document_count integer not null default 0,
  input_tokens integer,
  output_tokens integer,
  model text,
  formats_detected integer,
  failure_reason text,
  started_at timestamptz not null default timezone('utc', now()),
  finished_at timestamptz,
  applied_at timestamptz,
  constraint organizer_import_usage_status_check check (status in ('started', 'completed', 'unassisted', 'failed')),
  constraint organizer_import_usage_counts_check check (url_count >= 0 and document_count >= 0)
);

comment on table public.organizer_import_usage is
  'One row per assisted-import analysis: daily allowance per account and usage journal. Service-only.';
comment on column public.organizer_import_usage.status is
  'started while the analysis runs; completed when the model read the sources (the only outcome that counts); unassisted when formats came from the site alone; failed otherwise.';
comment on column public.organizer_import_usage.is_exempt is
  'Admin analyses are recorded but never counted against an allowance.';

create index if not exists organizer_import_usage_user_started_idx
  on public.organizer_import_usage (user_id, started_at desc);
create index if not exists organizer_import_usage_event_id_idx
  on public.organizer_import_usage (event_id);
create index if not exists organizer_import_usage_edition_id_idx
  on public.organizer_import_usage (edition_id);

alter table public.organizer_import_usage enable row level security;

revoke all on table public.organizer_import_usage from public, anon, authenticated;
grant select, insert, update, delete on table public.organizer_import_usage to service_role;

-- An analysis counts when it completed, or while it is still running. A row left "started" by a
-- function that was killed stops counting after six minutes (the route may run five).
create or replace function public.organizer_import_quota_status(
  p_user_id uuid,
  p_limit integer default 3
)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select jsonb_build_object(
    'used', count(*)::integer,
    'limit', p_limit,
    'resetsAt', min(usage_row.started_at) + interval '24 hours'
  )
  from public.organizer_import_usage as usage_row
  where usage_row.user_id = p_user_id
    and usage_row.is_exempt = false
    and usage_row.started_at > timezone('utc', now()) - interval '24 hours'
    and (
      usage_row.status = 'completed'
      or (usage_row.status = 'started' and usage_row.started_at > timezone('utc', now()) - interval '6 minutes')
    );
$$;

create or replace function public.claim_organizer_import_usage(
  p_user_id uuid,
  p_event_id uuid,
  p_edition_id uuid,
  p_exempt boolean default false,
  p_limit integer default 3,
  p_url_count integer default 0,
  p_document_count integer default 0
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  quota jsonb;
  new_usage_id uuid;
begin
  if p_user_id is null or p_limit is null or p_limit < 1 then
    raise exception 'Invalid organizer import usage claim.' using errcode = '22023';
  end if;

  -- One claim at a time per account, so two parallel requests cannot both take the last slot.
  perform pg_advisory_xact_lock(hashtextextended('organizer_import_usage:' || p_user_id::text, 0));

  quota := public.organizer_import_quota_status(p_user_id, p_limit);

  if not coalesce(p_exempt, false) and (quota ->> 'used')::integer >= p_limit then
    return quota || jsonb_build_object('allowed', false, 'usageId', null);
  end if;

  insert into public.organizer_import_usage (
    user_id, event_id, edition_id, is_exempt, url_count, document_count
  )
  values (
    p_user_id, p_event_id, p_edition_id, coalesce(p_exempt, false),
    greatest(coalesce(p_url_count, 0), 0), greatest(coalesce(p_document_count, 0), 0)
  )
  returning id into new_usage_id;

  return public.organizer_import_quota_status(p_user_id, p_limit)
    || jsonb_build_object('allowed', true, 'usageId', new_usage_id);
end;
$$;

revoke all on function public.organizer_import_quota_status(uuid, integer) from public, anon, authenticated;
grant execute on function public.organizer_import_quota_status(uuid, integer) to service_role;
revoke all on function public.claim_organizer_import_usage(uuid, uuid, uuid, boolean, integer, integer, integer)
  from public, anon, authenticated;
grant execute on function public.claim_organizer_import_usage(uuid, uuid, uuid, boolean, integer, integer, integer)
  to service_role;

create or replace function public.apply_organizer_import_field_patches(
  p_session_id uuid,
  p_event_patch jsonb default '{}'::jsonb,
  p_race_patches jsonb default '[]'::jsonb
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  import_session public.organizer_import_sessions;
  race_patch jsonb;
  patch_fields jsonb;
  station_item jsonb;
  station_position bigint;
  target_race_id uuid;
  next_missing_fields text[];
  next_data_status text;
  updated_race public.races;
  updated_count integer := 0;
  drafts_remaining integer := 0;
  formats_completed integer := 0;
begin
  if jsonb_typeof(p_event_patch) is distinct from 'object' then
    raise exception 'p_event_patch must be a JSON object.' using errcode = '22023';
  end if;
  if jsonb_typeof(p_race_patches) is distinct from 'array' or jsonb_array_length(p_race_patches) > 100 then
    raise exception 'p_race_patches must be an array containing at most 100 patches.'
      using errcode = '22023';
  end if;

  if exists (
    select 1
    from jsonb_object_keys(p_event_patch) as supplied(key)
    where supplied.key not in ('name', 'location', 'thumbnailUrl', 'organizerDetails')
  ) then
    raise exception 'The event patch contains an unsupported key.' using errcode = '22023';
  end if;

  if (p_event_patch ? 'name') and (
    jsonb_typeof(p_event_patch -> 'name') is distinct from 'string'
    or nullif(btrim(p_event_patch ->> 'name'), '') is null
    or char_length(btrim(p_event_patch ->> 'name')) > 300
  ) then
    raise exception 'Event name must be a non-empty string of at most 300 characters.'
      using errcode = '22023';
  end if;
  if (p_event_patch ? 'location')
    and jsonb_typeof(p_event_patch -> 'location') not in ('string', 'null') then
    raise exception 'Event location must be a string or null.' using errcode = '22023';
  end if;
  if (p_event_patch ? 'thumbnailUrl')
    and jsonb_typeof(p_event_patch -> 'thumbnailUrl') not in ('string', 'null') then
    raise exception 'Event thumbnailUrl must be a string or null.' using errcode = '22023';
  end if;
  if (p_event_patch ? 'organizerDetails')
    and jsonb_typeof(p_event_patch -> 'organizerDetails') not in ('object', 'null') then
    raise exception 'Event organizerDetails must be an object or null.' using errcode = '22023';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_race_patches) as item(value)
    where jsonb_typeof(item.value) is distinct from 'object'
  ) then
    raise exception 'Every race patch must be a JSON object.' using errcode = '22023';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_race_patches) as item(value),
         lateral jsonb_object_keys(item.value) as supplied(key)
    where supplied.key not in ('raceId', 'fields', 'missingRequiredFields')
  ) then
    raise exception 'A race patch contains an unsupported key.' using errcode = '22023';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_race_patches) as item(value)
    where jsonb_typeof(item.value -> 'raceId') is distinct from 'string'
      or coalesce(item.value ->> 'raceId', '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
      or jsonb_typeof(item.value -> 'fields') is distinct from 'object'
      or jsonb_typeof(item.value -> 'missingRequiredFields') is distinct from 'array'
      or exists (
        select 1
        from jsonb_array_elements(item.value -> 'missingRequiredFields') as missing(value)
        where jsonb_typeof(missing.value) <> 'string'
          or missing.value #>> '{}' not in ('race_date', 'distance_km', 'elevation_gain_m')
      )
  ) then
    raise exception 'A race patch has an invalid shape.' using errcode = '22023';
  end if;

  if (
    select count(*) from jsonb_array_elements(p_race_patches)
  ) <> (
    select count(distinct item.value ->> 'raceId')
    from jsonb_array_elements(p_race_patches) as item(value)
  ) then
    raise exception 'Each race can be patched only once.' using errcode = '22023';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_race_patches) as item(value),
         lateral jsonb_object_keys(item.value -> 'fields') as supplied(key)
    where supplied.key not in (
      'name', 'seriesName', 'raceDate', 'distanceKm', 'elevationGainM', 'elevationLossM',
      'externalSiteUrl', 'locationText', 'thumbnailUrl', 'gpxPath', 'gpxHash',
      'gpxStoragePath', 'gpxSha256', 'minAltM', 'maxAltM', 'startLat', 'startLng',
      'boundsMinLat', 'boundsMinLng', 'boundsMaxLat', 'boundsMaxLng', 'organizerDetails',
      'aidStations'
    )
  ) then
    raise exception 'Race fields contain an unsupported key.' using errcode = '22023';
  end if;

  select session_row.*
  into import_session
  from public.organizer_import_sessions as session_row
  where session_row.id = p_session_id
  for update;

  if import_session.id is null then
    raise exception 'Organizer import session not found.' using errcode = 'P0002';
  end if;
  if import_session.expires_at <= timezone('utc', now()) then
    raise exception 'Organizer import session has expired.' using errcode = '22023';
  end if;
  if import_session.status not in ('formats_confirmed', 'fields_analyzed') then
    raise exception 'Organizer import fields cannot be applied in the current session state.'
      using errcode = '55000';
  end if;

  if not exists (
    select 1
    from public.race_event_editions as edition_row
    where edition_row.id = import_session.edition_id
      and edition_row.event_id = import_session.event_id
  ) then
    raise exception 'Organizer import edition does not belong to the event.' using errcode = '23514';
  end if;

  if not exists (
    select 1
    from public.race_events as event_row
    where event_row.id = import_session.event_id
  ) then
    raise exception 'Organizer import event not found.' using errcode = 'P0002';
  end if;

  if p_event_patch <> '{}'::jsonb then
    update public.race_events as event_row
    set name = case
          when p_event_patch ? 'name' then btrim(p_event_patch ->> 'name')
          else event_row.name
        end,
        location = case
          when p_event_patch ? 'location' then nullif(btrim(p_event_patch ->> 'location'), '')
          else event_row.location
        end,
        thumbnail_url = case
          when p_event_patch ? 'thumbnailUrl' then nullif(btrim(p_event_patch ->> 'thumbnailUrl'), '')
          else event_row.thumbnail_url
        end,
        organizer_details = case
          when p_event_patch ? 'organizerDetails' then nullif(p_event_patch -> 'organizerDetails', 'null'::jsonb)
          else event_row.organizer_details
        end
    where event_row.id = import_session.event_id;
  end if;

  for race_patch in
    select item.value
    from jsonb_array_elements(p_race_patches) with ordinality as item(value, position)
    order by item.position
  loop
    target_race_id := (race_patch ->> 'raceId')::uuid;
    patch_fields := race_patch -> 'fields';

    if not exists (
      select 1
      from jsonb_array_elements(import_session.confirmed_formats) as confirmed(value)
      where confirmed.value ->> 'raceId' = target_race_id::text
    ) then
      raise exception 'Race patch target was not confirmed in this import session.'
        using errcode = '23514';
    end if;

    if (patch_fields ? 'name') and (
      jsonb_typeof(patch_fields -> 'name') is distinct from 'string'
      or nullif(btrim(patch_fields ->> 'name'), '') is null
      or char_length(btrim(patch_fields ->> 'name')) > 300
    ) then
      raise exception 'Race name must be a non-empty string of at most 300 characters.'
        using errcode = '22023';
    end if;
    if (patch_fields ? 'seriesName') and (
      jsonb_typeof(patch_fields -> 'seriesName') is distinct from 'string'
      or nullif(btrim(patch_fields ->> 'seriesName'), '') is null
      or char_length(btrim(patch_fields ->> 'seriesName')) > 300
    ) then
      raise exception 'Race seriesName must be a non-empty string of at most 300 characters.'
        using errcode = '22023';
    end if;
    if (patch_fields ? 'raceDate') and (
      jsonb_typeof(patch_fields -> 'raceDate') not in ('string', 'null')
      or (
        jsonb_typeof(patch_fields -> 'raceDate') = 'string'
        and (patch_fields ->> 'raceDate') !~ '^\d{4}-\d{2}-\d{2}$'
      )
    ) then
      raise exception 'Race raceDate must be an ISO date string or null.' using errcode = '22023';
    end if;
    if exists (
      select 1
      from jsonb_object_keys(patch_fields) as supplied(key)
      where supplied.key in (
        'minAltM', 'maxAltM', 'startLat', 'startLng',
        'boundsMinLat', 'boundsMinLng', 'boundsMaxLat', 'boundsMaxLng'
      )
        and jsonb_typeof(patch_fields -> supplied.key) not in ('number', 'null')
    ) then
      raise exception 'Race numeric fields must contain numbers or null.' using errcode = '22023';
    end if;
    if exists (
      select 1
      from jsonb_object_keys(patch_fields) as supplied(key)
      where supplied.key in ('distanceKm', 'elevationGainM', 'elevationLossM')
        and jsonb_typeof(patch_fields -> supplied.key) is distinct from 'number'
    ) then
      raise exception 'Race distance and elevation fields must contain numbers.' using errcode = '22023';
    end if;
    if (patch_fields ? 'distanceKm')
      and jsonb_typeof(patch_fields -> 'distanceKm') = 'number'
      and (patch_fields ->> 'distanceKm')::numeric <= 0 then
      raise exception 'Race distanceKm must be greater than zero when known.' using errcode = '22023';
    end if;
    if (patch_fields ? 'elevationGainM')
      and jsonb_typeof(patch_fields -> 'elevationGainM') = 'number'
      and (patch_fields ->> 'elevationGainM')::numeric < 0 then
      raise exception 'Race elevationGainM cannot be negative.' using errcode = '22023';
    end if;
    if (patch_fields ? 'elevationLossM')
      and jsonb_typeof(patch_fields -> 'elevationLossM') = 'number'
      and (patch_fields ->> 'elevationLossM')::numeric < 0 then
      raise exception 'Race elevationLossM cannot be negative.' using errcode = '22023';
    end if;
    if exists (
      select 1
      from jsonb_object_keys(patch_fields) as supplied(key)
      where supplied.key in (
        'externalSiteUrl', 'locationText', 'thumbnailUrl', 'gpxStoragePath', 'gpxSha256'
      )
        and jsonb_typeof(patch_fields -> supplied.key) not in ('string', 'null')
    ) then
      raise exception 'Optional race text fields must contain strings or null.' using errcode = '22023';
    end if;
    if (patch_fields ? 'gpxPath') and (
      jsonb_typeof(patch_fields -> 'gpxPath') is distinct from 'string'
      or nullif(btrim(patch_fields ->> 'gpxPath'), '') is null
    ) then
      raise exception 'Race gpxPath must be a non-empty string.' using errcode = '22023';
    end if;
    if (patch_fields ? 'gpxHash') and (
      jsonb_typeof(patch_fields -> 'gpxHash') is distinct from 'string'
      or nullif(btrim(patch_fields ->> 'gpxHash'), '') is null
    ) then
      raise exception 'Race gpxHash must be a non-empty string.' using errcode = '22023';
    end if;
    if (patch_fields ? 'organizerDetails')
      and jsonb_typeof(patch_fields -> 'organizerDetails') not in ('object', 'null') then
      raise exception 'Race organizerDetails must be an object or null.' using errcode = '22023';
    end if;
    if (patch_fields ? 'aidStations') and (
      jsonb_typeof(patch_fields -> 'aidStations') is distinct from 'array'
      or jsonb_array_length(patch_fields -> 'aidStations') > 200
    ) then
      raise exception 'Race aidStations must be an array containing at most 200 stations.'
        using errcode = '22023';
    end if;
    if (patch_fields ? 'aidStations') and exists (
      select 1
      from jsonb_array_elements(patch_fields -> 'aidStations') as station(value)
      where jsonb_typeof(station.value) is distinct from 'object'
        or exists (
          select 1
          from jsonb_object_keys(station.value) as supplied(key)
          where supplied.key not in (
            'name', 'distanceKm', 'waterRefill', 'solidRefill', 'assistanceAllowed',
            'notes', 'orderIndex', 'organizerDetails'
          )
        )
        or jsonb_typeof(station.value -> 'name') is distinct from 'string'
        or nullif(btrim(station.value ->> 'name'), '') is null
        or char_length(btrim(station.value ->> 'name')) > 200
        or jsonb_typeof(station.value -> 'distanceKm') is distinct from 'number'
        or (station.value ->> 'distanceKm')::numeric < 0
        or (
          station.value ? 'waterRefill'
          and jsonb_typeof(station.value -> 'waterRefill') is distinct from 'boolean'
        )
        or (
          station.value ? 'solidRefill'
          and jsonb_typeof(station.value -> 'solidRefill') is distinct from 'boolean'
        )
        or (
          station.value ? 'assistanceAllowed'
          and jsonb_typeof(station.value -> 'assistanceAllowed') is distinct from 'boolean'
        )
        or (
          station.value ? 'notes'
          and jsonb_typeof(station.value -> 'notes') not in ('string', 'null')
        )
        or (
          station.value ? 'orderIndex'
          and (
            jsonb_typeof(station.value -> 'orderIndex') is distinct from 'number'
            or coalesce(station.value ->> 'orderIndex', '') !~ '^\d+$'
            or (station.value ->> 'orderIndex')::numeric > 2147483647
          )
        )
        or (
          station.value ? 'organizerDetails'
          and jsonb_typeof(station.value -> 'organizerDetails') not in ('object', 'null')
        )
    ) then
      raise exception 'A race aid station has an invalid shape.' using errcode = '22023';
    end if;

    select coalesce(array_agg(distinct missing.value #>> '{}' order by missing.value #>> '{}'), array[]::text[])
    into next_missing_fields
    from jsonb_array_elements(race_patch -> 'missingRequiredFields') as missing(value);

    next_data_status := case when cardinality(next_missing_fields) = 0 then 'complete' else 'draft' end;

    update public.races as race_row
    set name = case when patch_fields ? 'name' then btrim(patch_fields ->> 'name') else race_row.name end,
        series_name = case
          when patch_fields ? 'seriesName' then btrim(patch_fields ->> 'seriesName')
          when patch_fields ? 'name' then btrim(patch_fields ->> 'name')
          else race_row.series_name
        end,
        race_date = case
          when 'race_date' = any(next_missing_fields) then null
          when patch_fields ? 'raceDate' then (patch_fields ->> 'raceDate')::date
          else race_row.race_date
        end,
        distance_km = case
          when 'distance_km' = any(next_missing_fields) then 0
          when patch_fields ? 'distanceKm' then (patch_fields ->> 'distanceKm')::numeric
          else race_row.distance_km
        end,
        elevation_gain_m = case
          when 'elevation_gain_m' = any(next_missing_fields) then 0
          when patch_fields ? 'elevationGainM' then (patch_fields ->> 'elevationGainM')::numeric
          else race_row.elevation_gain_m
        end,
        elevation_loss_m = case when patch_fields ? 'elevationLossM' then (patch_fields ->> 'elevationLossM')::numeric else race_row.elevation_loss_m end,
        external_site_url = case when patch_fields ? 'externalSiteUrl' then nullif(btrim(patch_fields ->> 'externalSiteUrl'), '') else race_row.external_site_url end,
        location_text = case when patch_fields ? 'locationText' then nullif(btrim(patch_fields ->> 'locationText'), '') else race_row.location_text end,
        thumbnail_url = case when patch_fields ? 'thumbnailUrl' then nullif(btrim(patch_fields ->> 'thumbnailUrl'), '') else race_row.thumbnail_url end,
        gpx_path = case when patch_fields ? 'gpxPath' then btrim(patch_fields ->> 'gpxPath') else race_row.gpx_path end,
        gpx_hash = case when patch_fields ? 'gpxHash' then btrim(patch_fields ->> 'gpxHash') else race_row.gpx_hash end,
        gpx_storage_path = case when patch_fields ? 'gpxStoragePath' then nullif(btrim(patch_fields ->> 'gpxStoragePath'), '') else race_row.gpx_storage_path end,
        gpx_sha256 = case when patch_fields ? 'gpxSha256' then nullif(btrim(patch_fields ->> 'gpxSha256'), '') else race_row.gpx_sha256 end,
        min_alt_m = case when patch_fields ? 'minAltM' then (patch_fields ->> 'minAltM')::numeric else race_row.min_alt_m end,
        max_alt_m = case when patch_fields ? 'maxAltM' then (patch_fields ->> 'maxAltM')::numeric else race_row.max_alt_m end,
        start_lat = case when patch_fields ? 'startLat' then (patch_fields ->> 'startLat')::numeric else race_row.start_lat end,
        start_lng = case when patch_fields ? 'startLng' then (patch_fields ->> 'startLng')::numeric else race_row.start_lng end,
        bounds_min_lat = case when patch_fields ? 'boundsMinLat' then (patch_fields ->> 'boundsMinLat')::numeric else race_row.bounds_min_lat end,
        bounds_min_lng = case when patch_fields ? 'boundsMinLng' then (patch_fields ->> 'boundsMinLng')::numeric else race_row.bounds_min_lng end,
        bounds_max_lat = case when patch_fields ? 'boundsMaxLat' then (patch_fields ->> 'boundsMaxLat')::numeric else race_row.bounds_max_lat end,
        bounds_max_lng = case when patch_fields ? 'boundsMaxLng' then (patch_fields ->> 'boundsMaxLng')::numeric else race_row.bounds_max_lng end,
        organizer_details = case when patch_fields ? 'organizerDetails' then nullif(patch_fields -> 'organizerDetails', 'null'::jsonb) else race_row.organizer_details end,
        missing_required_fields = next_missing_fields,
        data_status = next_data_status,
        is_live = case
          -- A draft completed by an import stays private: publishing is the organizer's explicit action.
          when next_data_status = 'draft' or race_row.data_status = 'draft' then false
          else race_row.is_live
        end,
        racebook_is_live = case
          when next_data_status = 'draft' or race_row.data_status = 'draft' then false
          else race_row.racebook_is_live
        end
    where race_row.id = target_race_id
      and race_row.event_id = import_session.event_id
      and race_row.edition_id = import_session.edition_id
    returning race_row.* into updated_race;

    if not found then
      raise exception 'Race patch target does not belong to the import event and edition.'
        using errcode = '23514';
    end if;

    if next_data_status = 'complete' and (
      updated_race.race_date is null
      or updated_race.distance_km <= 0
      or updated_race.elevation_gain_m < 0
      or nullif(btrim(updated_race.name), '') is null
    ) then
      raise exception 'A complete race must have name, date, positive distance, and known elevation gain.'
        using errcode = '23514';
    end if;

    if patch_fields ? 'aidStations' then
      delete from public.race_aid_stations as station_row
      where station_row.race_id = target_race_id;

      for station_item, station_position in
        select station.value, station.position
        from jsonb_array_elements(patch_fields -> 'aidStations')
          with ordinality as station(value, position)
        order by station.position
      loop
        insert into public.race_aid_stations (
          race_id,
          name,
          km,
          water_available,
          solid_available,
          assistance_allowed,
          notes,
          order_index,
          organizer_details
        )
        values (
          target_race_id,
          btrim(station_item ->> 'name'),
          (station_item ->> 'distanceKm')::numeric,
          coalesce((station_item ->> 'waterRefill')::boolean, true),
          coalesce((station_item ->> 'solidRefill')::boolean, true),
          coalesce((station_item ->> 'assistanceAllowed')::boolean, true),
          nullif(btrim(station_item ->> 'notes'), ''),
          coalesce((station_item ->> 'orderIndex')::integer, (station_position - 1)::integer),
          nullif(station_item -> 'organizerDetails', 'null'::jsonb)
        );
      end loop;
    end if;

    updated_count := updated_count + 1;
  end loop;

  select
    count(*) filter (where race_row.data_status = 'draft'),
    count(*) filter (where race_row.data_status = 'complete')
  into drafts_remaining, formats_completed
  from public.races as race_row
  where race_row.id in (
    select (confirmed.value ->> 'raceId')::uuid
    from jsonb_array_elements(import_session.confirmed_formats) as confirmed(value)
  );

  if drafts_remaining + formats_completed <> jsonb_array_length(import_session.confirmed_formats) then
    raise exception 'One or more confirmed import formats no longer exist in the session scope.'
      using errcode = '23514';
  end if;

  update public.organizer_import_sessions
  set status = 'applied'
  where id = p_session_id;

  return jsonb_build_object(
    'sessionId', p_session_id,
    'formatsUpdated', updated_count,
    'draftsRemaining', drafts_remaining,
    'formatsCompleted', formats_completed
  );
end;
$$;

revoke all on function public.apply_organizer_import_field_patches(uuid, jsonb, jsonb)
  from public, anon, authenticated;
grant execute on function public.apply_organizer_import_field_patches(uuid, jsonb, jsonb)
  to service_role;

-- Hourly cleanup of expired import sessions: temporary documents, then rows, then untouched drafts.
select public.configure_daily_web_cron(
  'organizer-import-cleanup-hourly',
  '17 * * * *',
  '/api/cron/organizer-import-cleanup'
);
