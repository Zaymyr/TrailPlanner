-- Cover image (Instagram cover_url, Facebook thumbnail) of an uploaded video.
--
-- Additive only. Asking for a cover (cover_requested_at) makes the publishing cron write a
-- short-lived upload URL on the row, then record the arrival of the JPEG. A video without a cover
-- is published as before. Service-role only, like the rest of the table.

begin;

alter table public.social_video_uploads
  add column cover_requested_at timestamptz,
  -- Signed PUT URL (1 h, this object only), cleared once the image is there.
  add column cover_upload_url text check (cover_upload_url is null or char_length(cover_upload_url) <= 4000),
  add column cover_upload_url_expires_at timestamptz,
  add column cover_uploaded_at timestamptz,
  add constraint social_video_uploads_cover_url_has_expiry check (cover_upload_url is null or cover_upload_url_expires_at is not null);

create index social_video_uploads_pending_cover_idx on public.social_video_uploads (cover_requested_at)
  where cover_requested_at is not null and cover_uploaded_at is null;

comment on column public.social_video_uploads.cover_requested_at is
  'Set to now() to send a cover; the cron then writes cover_upload_url for 24 hours.';

commit;
