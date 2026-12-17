-- Opt-in consent to marketing e-mails (product updates, new partnerships).
--
-- GDPR: consent is opt-in (default false), timestamped by the database, withdrawable at any
-- time, and every change is kept in an append-only journal as proof of consent.
-- The profile columns are the source of truth; Resend contacts mirror them (apps/web/lib/resend.ts).

alter table public.user_profiles
  add column if not exists marketing_email_opt_in boolean not null default false,
  add column if not exists marketing_email_opt_in_at timestamptz,
  add column if not exists marketing_email_opt_out_at timestamptz,
  add column if not exists marketing_email_consent_source text;

alter table public.user_profiles
  drop constraint if exists user_profiles_marketing_email_consent_source_check;

alter table public.user_profiles
  add constraint user_profiles_marketing_email_consent_source_check
  check (
    marketing_email_consent_source is null
    or marketing_email_consent_source in ('web_signup', 'mobile_signup', 'web_settings', 'mobile_settings')
  );

comment on column public.user_profiles.marketing_email_opt_in is
  'Opt-in consent to marketing e-mails (product updates, partnerships). Default false. Timestamps are database-managed.';

-- Append-only proof of consent: one row per change of marketing_email_opt_in.
create table if not exists public.user_marketing_email_consent_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  opted_in boolean not null,
  source text,
  wording_version text not null,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists user_marketing_email_consent_events_user_idx
  on public.user_marketing_email_consent_events (user_id, created_at desc);

alter table public.user_marketing_email_consent_events enable row level security;

revoke all on public.user_marketing_email_consent_events from public, anon, authenticated;
grant select on public.user_marketing_email_consent_events to authenticated;
grant select, insert, delete on public.user_marketing_email_consent_events to service_role;

drop policy if exists "Users can read their own marketing email consent events" on public.user_marketing_email_consent_events;
create policy "Users can read their own marketing email consent events"
  on public.user_marketing_email_consent_events
  for select
  to authenticated
  using (user_id = auth.uid());

-- Wording shown next to the checkbox / toggle; bump when the consent text changes.
create or replace function public.marketing_email_consent_wording_version()
returns text
language sql
immutable
as $$ select '2026-12-17'::text $$;

-- Timestamps and source are never trusted from the client: they change only with the consent itself.
create or replace function public.stamp_marketing_email_consent()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    if new.marketing_email_opt_in then
      new.marketing_email_opt_in_at := timezone('utc', now());
    else
      new.marketing_email_opt_in_at := null;
      new.marketing_email_consent_source := null;
    end if;
    new.marketing_email_opt_out_at := null;
    return new;
  end if;

  if new.marketing_email_opt_in is distinct from old.marketing_email_opt_in then
    if new.marketing_email_opt_in then
      new.marketing_email_opt_in_at := timezone('utc', now());
      new.marketing_email_opt_out_at := old.marketing_email_opt_out_at;
    else
      new.marketing_email_opt_out_at := timezone('utc', now());
      new.marketing_email_opt_in_at := old.marketing_email_opt_in_at;
    end if;
  else
    new.marketing_email_opt_in_at := old.marketing_email_opt_in_at;
    new.marketing_email_opt_out_at := old.marketing_email_opt_out_at;
    new.marketing_email_consent_source := old.marketing_email_consent_source;
  end if;

  return new;
end;
$$;

revoke all on function public.stamp_marketing_email_consent() from public, anon, authenticated;

drop trigger if exists stamp_marketing_email_consent on public.user_profiles;
create trigger stamp_marketing_email_consent
before insert or update on public.user_profiles
for each row
execute function public.stamp_marketing_email_consent();

create or replace function public.log_marketing_email_consent_event()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (tg_op = 'INSERT' and new.marketing_email_opt_in)
    or (tg_op = 'UPDATE' and new.marketing_email_opt_in is distinct from old.marketing_email_opt_in) then
    insert into public.user_marketing_email_consent_events (user_id, opted_in, source, wording_version)
    values (
      new.user_id,
      new.marketing_email_opt_in,
      new.marketing_email_consent_source,
      public.marketing_email_consent_wording_version()
    );
  end if;
  return new;
end;
$$;

revoke all on function public.log_marketing_email_consent_event() from public, anon, authenticated;

drop trigger if exists log_marketing_email_consent_event on public.user_profiles;
create trigger log_marketing_email_consent_event
after insert or update of marketing_email_opt_in on public.user_profiles
for each row
execute function public.log_marketing_email_consent_event();

-- Sign-up: the e-mail sign-up forms send the checkbox in the auth user metadata
-- (`marketing_email_opt_in`, `marketing_email_consent_source`). OAuth sign-ups never carry it.
create or replace function public.handle_new_user_profile()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  profile_name text := nullif(trim(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', '')), '');
  opted_in boolean := coalesce(new.raw_user_meta_data ->> 'marketing_email_opt_in', '') = 'true';
  consent_source text := case
    when new.raw_user_meta_data ->> 'marketing_email_consent_source' in ('web_signup', 'mobile_signup')
      then new.raw_user_meta_data ->> 'marketing_email_consent_source'
    else null
  end;
begin
  insert into public.user_profiles (user_id, full_name, marketing_email_opt_in, marketing_email_consent_source)
  values (new.id, profile_name, opted_in, case when opted_in then consent_source else null end)
  on conflict (user_id) do update
    set full_name = coalesce(public.user_profiles.full_name, excluded.full_name);
  return new;
end;
$$;

-- This is a trigger implementation, never a public RPC.
revoke all on function public.handle_new_user_profile() from public, anon, authenticated;
