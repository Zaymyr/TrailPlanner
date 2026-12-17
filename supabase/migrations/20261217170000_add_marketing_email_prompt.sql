-- One-time marketing e-mail consent prompt (popup at the next app/site opening).
--
-- `marketing_email_prompted_at` records that the user has seen the question (at e-mail sign-up,
-- where the checkbox is shown, or in the popup), so the popup is shown at most once per account.
-- The popup gets its own consent sources and wording version: it promises promos and deals.

alter table public.user_profiles
  add column if not exists marketing_email_prompted_at timestamptz;

comment on column public.user_profiles.marketing_email_prompted_at is
  'When the user last answered or saw the marketing e-mail consent question (sign-up checkbox or popup). Null = popup still to show.';

alter table public.user_profiles
  drop constraint if exists user_profiles_marketing_email_consent_source_check;

alter table public.user_profiles
  add constraint user_profiles_marketing_email_consent_source_check
  check (
    marketing_email_consent_source is null
    or marketing_email_consent_source in (
      'web_signup', 'mobile_signup', 'web_settings', 'mobile_settings', 'web_prompt', 'mobile_prompt'
    )
  );

-- Wording shown for each source; bump the matching value when that text changes.
create or replace function public.marketing_email_consent_wording_version(consent_source text)
returns text
language sql
immutable
as $$
  select case
    when consent_source in ('web_prompt', 'mobile_prompt') then '2026-12-17-prompt'
    else '2026-12-17'
  end
$$;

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
      public.marketing_email_consent_wording_version(new.marketing_email_consent_source)
    );
  end if;
  return new;
end;
$$;

revoke all on function public.log_marketing_email_consent_event() from public, anon, authenticated;

drop function if exists public.marketing_email_consent_wording_version();

-- E-mail sign-up forms always send `marketing_email_consent_shown: "true"`: the question was
-- asked there, checked or not, so no popup follows. OAuth sign-ups get the popup.
create or replace function public.handle_new_user_profile()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  profile_name text := nullif(trim(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', '')), '');
  opted_in boolean := coalesce(new.raw_user_meta_data ->> 'marketing_email_opt_in', '') = 'true';
  question_shown boolean := opted_in or coalesce(new.raw_user_meta_data ->> 'marketing_email_consent_shown', '') = 'true';
  consent_source text := case
    when new.raw_user_meta_data ->> 'marketing_email_consent_source' in ('web_signup', 'mobile_signup')
      then new.raw_user_meta_data ->> 'marketing_email_consent_source'
    else null
  end;
begin
  insert into public.user_profiles (
    user_id,
    full_name,
    marketing_email_opt_in,
    marketing_email_consent_source,
    marketing_email_prompted_at
  )
  values (
    new.id,
    profile_name,
    opted_in,
    case when opted_in then consent_source else null end,
    case when question_shown then timezone('utc', now()) else null end
  )
  on conflict (user_id) do update
    set full_name = coalesce(public.user_profiles.full_name, excluded.full_name);
  return new;
end;
$$;

-- This is a trigger implementation, never a public RPC.
revoke all on function public.handle_new_user_profile() from public, anon, authenticated;
