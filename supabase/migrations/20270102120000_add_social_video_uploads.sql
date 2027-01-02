-- Publish any MP4 (not only a race render) as a reel on Instagram and on the Facebook page.
--
-- Additive only:
--   * social_video_uploads: one MP4 sent to the render bucket, by the admin page or by a row
--     inserted in SQL (the publishing cron then writes a short-lived upload URL on the row).
--   * social_posts: platform 'facebook', the uploaded video behind the post, the AI label.
-- Nothing is scheduled or published by this migration.
-- Service-role only, like social_posts: RLS on, no policy, no client grant.

begin;

create table public.social_video_uploads (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 1 and 200),
  -- Signed PUT URL (1 h, this object only), written by the cron for rows inserted without an
  -- admin (created_by null) and cleared once the file is there. The admin page gets its own URL.
  upload_url text check (upload_url is null or char_length(upload_url) <= 4000),
  upload_url_expires_at timestamptz,
  size_bytes bigint check (size_bytes is null or size_bytes > 0),
  -- Set once the file was seen in the bucket; the 30-day bucket lifecycle counts from here.
  uploaded_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint social_video_uploads_url_has_expiry check (upload_url is null or upload_url_expires_at is not null),
  constraint social_video_uploads_done_has_size check (uploaded_at is null or size_bytes is not null)
);

create index social_video_uploads_pending_idx on public.social_video_uploads (created_at) where uploaded_at is null;
create index social_video_uploads_created_by_idx on public.social_video_uploads (created_by);

create trigger set_social_video_uploads_updated_at
before update on public.social_video_uploads
for each row execute function public.set_social_publishing_updated_at();

alter table public.social_video_uploads enable row level security;

revoke all on table public.social_video_uploads from public, anon, authenticated;
grant select, insert, update, delete on table public.social_video_uploads to service_role;

comment on table public.social_video_uploads is
  'MP4 files sent to the render bucket to be published as reels, without a race render. Service-role only.';

alter table public.social_posts
  drop constraint social_posts_platform_check,
  add constraint social_posts_platform_check check (platform in ('instagram', 'facebook')),
  add column video_upload_id uuid references public.social_video_uploads(id) on delete set null,
  -- Meta's AI label (is_ai_generated), sent when the reel is created.
  add column is_ai_generated boolean not null default false,
  add constraint social_posts_single_video_source check (video_job_id is null or video_upload_id is null),
  add constraint social_posts_facebook_reel_only check (platform = 'instagram' or media_type = 'reel');

create index social_posts_video_upload_idx on public.social_posts (video_upload_id);

comment on column public.social_posts.ig_container_id is
  'Instagram: media container id. Facebook: video id returned by the start of the upload.';
comment on column public.social_posts.ig_media_id is
  'Instagram: published media id. Facebook: video id once Meta accepted the publication.';

commit;
