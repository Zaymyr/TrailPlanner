-- Marketing e-mail consent checks (opt-in, database timestamps, journal, sign-up metadata).
-- Run manually after migrations; all mutations are rolled back.

begin;

do $$
declare
  opted_in_user uuid := gen_random_uuid();
  default_user uuid := gen_random_uuid();
  unchecked_user uuid := gen_random_uuid();
  profile public.user_profiles%rowtype;
  first_opt_in_at timestamptz;
  event_count integer;
begin
  if not (
    select c.relrowsecurity
    from pg_class as c
    join pg_namespace as n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relname = 'user_marketing_email_consent_events'
  ) then
    raise exception 'user_marketing_email_consent_events must have RLS enabled.';
  end if;

  if has_table_privilege('anon', 'public.user_marketing_email_consent_events', 'SELECT')
    or has_table_privilege('authenticated', 'public.user_marketing_email_consent_events', 'INSERT,UPDATE,DELETE') then
    raise exception 'Clients must not write the consent journal.';
  end if;

  -- Sign-up without the checkbox (OAuth): no consent, popup still to show.
  insert into auth.users (id, raw_user_meta_data) values (default_user, '{"full_name": "Default"}'::jsonb);
  select * into profile from public.user_profiles where user_id = default_user;
  if profile.marketing_email_opt_in or profile.marketing_email_opt_in_at is not null then
    raise exception 'Consent must default to false.';
  end if;
  if profile.marketing_email_prompted_at is not null then
    raise exception 'An OAuth sign-up must still see the consent popup.';
  end if;

  -- E-mail sign-up with the box left unchecked: no consent, no popup.
  insert into auth.users (id, raw_user_meta_data)
  values (unchecked_user, '{"marketing_email_consent_shown": "true"}'::jsonb);
  select * into profile from public.user_profiles where user_id = unchecked_user;
  if profile.marketing_email_opt_in or profile.marketing_email_prompted_at is null then
    raise exception 'An unchecked e-mail sign-up must count as asked: %', row_to_json(profile);
  end if;

  -- Sign-up with the checkbox: consent, database timestamp, source, journal row.
  insert into auth.users (id, raw_user_meta_data)
  values (
    opted_in_user,
    '{"full_name": "Opt In", "marketing_email_opt_in": "true", "marketing_email_consent_source": "web_signup"}'::jsonb
  );
  select * into profile from public.user_profiles where user_id = opted_in_user;
  if not profile.marketing_email_opt_in
    or profile.marketing_email_opt_in_at is null
    or profile.marketing_email_consent_source is distinct from 'web_signup' then
    raise exception 'Sign-up consent was not recorded: %', row_to_json(profile);
  end if;
  first_opt_in_at := profile.marketing_email_opt_in_at;

  -- Forged timestamps without a consent change are ignored.
  update public.user_profiles
  set marketing_email_opt_in_at = '2000-01-01', marketing_email_consent_source = 'mobile_settings'
  where user_id = opted_in_user;
  select * into profile from public.user_profiles where user_id = opted_in_user;
  if profile.marketing_email_opt_in_at is distinct from first_opt_in_at
    or profile.marketing_email_consent_source is distinct from 'web_signup' then
    raise exception 'Consent metadata must only change with the consent itself.';
  end if;

  -- Withdrawal.
  update public.user_profiles
  set marketing_email_opt_in = false, marketing_email_consent_source = 'mobile_settings'
  where user_id = opted_in_user;
  select * into profile from public.user_profiles where user_id = opted_in_user;
  if profile.marketing_email_opt_in
    or profile.marketing_email_opt_out_at is null
    or profile.marketing_email_opt_in_at is distinct from first_opt_in_at then
    raise exception 'Withdrawal was not recorded: %', row_to_json(profile);
  end if;

  select count(*) into event_count
  from public.user_marketing_email_consent_events
  where user_id = opted_in_user;
  if event_count <> 2 then
    raise exception 'Expected 2 consent journal rows, got %.', event_count;
  end if;

  if exists (select 1 from public.user_marketing_email_consent_events where user_id = default_user) then
    raise exception 'A profile created without consent must not be journaled.';
  end if;

  -- Popup acceptance: prompt source and its own wording version.
  update public.user_profiles
  set marketing_email_opt_in = true, marketing_email_consent_source = 'web_prompt', marketing_email_prompted_at = now()
  where user_id = default_user;
  if not exists (
    select 1 from public.user_marketing_email_consent_events
    where user_id = default_user and opted_in and source = 'web_prompt' and wording_version = '2026-12-17-prompt'
  ) then
    raise exception 'Popup consent was not journaled with the prompt wording.';
  end if;
end $$;

rollback;
