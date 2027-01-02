-- Instagram social post checks.
-- Run in a privileged SQL session after 20261119130000_add_social_posts.sql and
-- 20261119130100_schedule_social_posts_cron.sql and 20261119170000_add_render_job_auto_draft.sql
-- and 20270102120000_add_social_video_uploads.sql and 20270102150000_add_social_comments.sql.

begin;

do $$
declare
  v_post_id uuid;
  v_upload_id uuid;
begin
  if not (select relrowsecurity from pg_class join pg_namespace on pg_namespace.oid = pg_class.relnamespace where nspname = 'public' and relname = 'social_posts') then
    raise exception 'social_posts must have RLS enabled.';
  end if;
  if exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'social_posts') then
    raise exception 'social_posts must have no client policy.';
  end if;
  if has_table_privilege('anon', 'public.social_posts', 'SELECT')
    or has_table_privilege('authenticated', 'public.social_posts', 'SELECT')
    or has_table_privilege('authenticated', 'public.social_posts', 'INSERT')
    or has_table_privilege('authenticated', 'public.social_posts', 'UPDATE') then
    raise exception 'Client roles must not access social_posts.';
  end if;
  if not has_table_privilege('service_role', 'public.social_posts', 'UPDATE') then
    raise exception 'The service role must manage social_posts.';
  end if;

  insert into public.social_posts (caption) values ('Brouillon de test') returning id into v_post_id;
  if (select status from public.social_posts where id = v_post_id) <> 'draft'
    or not (select dry_run from public.social_posts where id = v_post_id) then
    raise exception 'A new post must default to a dry-run draft.';
  end if;

  -- One-click reel: a manual draft is not auto-generated; at most one automatic draft per render.
  if (select auto_generated from public.social_posts where id = v_post_id) then
    raise exception 'A new post must default to auto_generated = false.';
  end if;
  if not exists (
    select 1 from pg_indexes
    where schemaname = 'public' and tablename = 'social_posts'
      and indexname = 'social_posts_auto_generated_video_job_uidx'
      and indexdef like 'CREATE UNIQUE INDEX%' and indexdef like '%auto_generated%'
  ) then
    raise exception 'social_posts needs the partial unique index of automatic drafts per render job.';
  end if;

  begin
    update public.social_posts set status = 'scheduled', scheduled_at = null where id = v_post_id;
    raise exception 'A scheduled post without scheduled_at was accepted.';
  exception when check_violation then null;
  end;

  begin
    update public.social_posts set status = 'live' where id = v_post_id;
    raise exception 'An unknown status was accepted.';
  exception when check_violation then null;
  end;

  begin
    update public.social_posts set caption = repeat('a', 2201) where id = v_post_id;
    raise exception 'A caption over 2200 characters was accepted.';
  exception when check_violation then null;
  end;

  -- Any video on Instagram and Facebook (2027-01-02).
  if not (select relrowsecurity from pg_class where oid = 'public.social_video_uploads'::regclass)
    or exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'social_video_uploads')
    or has_table_privilege('anon', 'public.social_video_uploads', 'SELECT')
    or has_table_privilege('authenticated', 'public.social_video_uploads', 'SELECT')
    or has_table_privilege('authenticated', 'public.social_video_uploads', 'INSERT')
    or not has_table_privilege('service_role', 'public.social_video_uploads', 'UPDATE') then
    raise exception 'social_video_uploads must be service-role only.';
  end if;
  insert into public.social_video_uploads (title) values ('Vidéo de test') returning id into v_upload_id;
  insert into public.social_posts (platform, video_upload_id, is_ai_generated) values ('facebook', v_upload_id, true);
  if (select is_ai_generated from public.social_posts where id = v_post_id) then
    raise exception 'A new post must default to no AI label.';
  end if;
  begin
    insert into public.social_posts (platform) values ('tiktok');
    raise exception 'An unknown platform was accepted.';
  exception when check_violation then null;
  end;
  begin
    insert into public.social_posts (platform, media_type, carousel_series, image_paths) values ('facebook', 'carousel', 'plan', array['a', 'b']);
    raise exception 'A Facebook carousel was accepted.';
  exception when check_violation then null;
  end;

  -- Comments and replies (2027-01-02).
  if not (select relrowsecurity from pg_class where oid = 'public.social_comments'::regclass)
    or exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'social_comments')
    or has_table_privilege('anon', 'public.social_comments', 'SELECT')
    or has_table_privilege('authenticated', 'public.social_comments', 'SELECT')
    or has_table_privilege('authenticated', 'public.social_comments', 'UPDATE')
    or not has_table_privilege('service_role', 'public.social_comments', 'UPDATE') then
    raise exception 'social_comments must be service-role only.';
  end if;
  begin
    insert into public.social_comments (platform, external_id, post_external_id, is_own, commented_at, reply_text, reply_status)
    values ('instagram', 'test', 'test', true, now(), 'Merci', 'queued');
    raise exception 'A reply to our own comment was accepted.';
  exception when check_violation then null;
  end;
  begin
    insert into public.social_comments (platform, external_id, post_external_id, commented_at, reply_status)
    values ('instagram', 'test', 'test', now(), 'queued');
    raise exception 'A queued reply without a text was accepted.';
  exception when check_violation then null;
  end;

  if has_function_privilege('anon', 'public.configure_social_publishing_cron()', 'execute')
    or has_function_privilege('authenticated', 'public.configure_social_publishing_cron()', 'execute') then
    raise exception 'Client roles must not configure the publishing cron.';
  end if;

  if not exists (select 1 from cron.job where jobname = 'social-posts-publish') then
    raise exception 'The social publishing cron job must be scheduled.';
  end if;
  if exists (select 1 from cron.job where jobname = 'instagram-token-refresh') then
    raise exception 'No token refresh job: the System User token does not expire.';
  end if;
  if exists (select 1 from cron.job where jobname = 'social-posts-publish' and command not like '%vault.decrypted_secrets%') then
    raise exception 'The cron job must read its secrets from Vault at run time.';
  end if;
  if to_regclass('public.social_accounts') is not null then
    raise exception 'social_accounts must not exist: credentials live in server env vars.';
  end if;
end;
$$;

rollback;
