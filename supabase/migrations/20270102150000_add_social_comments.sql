-- Comments of the Instagram account and the Facebook page, and the replies sent from here.
--
-- Additive only. The publishing cron copies the comments of the latest posts here and sends the
-- replies whose reply_status is 'queued'. Nothing is ever queued by this migration or by the cron.
-- Service-role only, like social_posts: RLS on, no policy, no client grant. Rows hold the public
-- name and text of third parties: the cron deletes them 90 days after the comment.

begin;

create table public.social_comments (
  id uuid primary key default gen_random_uuid(),
  platform text not null check (platform in ('instagram', 'facebook')),
  external_id text not null check (char_length(external_id) between 1 and 200),
  -- Comment this one answers (null for a comment on the post itself).
  parent_external_id text,
  post_external_id text not null,
  post_permalink text,
  post_text text,
  author_name text,
  -- Written by our own account or page: never to be answered.
  is_own boolean not null default false,
  message text not null default '',
  commented_at timestamptz not null,
  reply_text text check (reply_text is null or char_length(btrim(reply_text)) between 1 and 1000),
  reply_status text check (reply_status in ('queued', 'sending', 'sent', 'failed')),
  reply_external_id text,
  reply_error text,
  replied_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint social_comments_external_key unique (platform, external_id),
  constraint social_comments_reply_has_text check (reply_status is null or reply_text is not null),
  constraint social_comments_no_reply_to_self check (not is_own or reply_status is null)
);

create index social_comments_commented_idx on public.social_comments (commented_at desc);
create index social_comments_queued_idx on public.social_comments (created_at) where reply_status = 'queued';

create trigger set_social_comments_updated_at
before update on public.social_comments
for each row execute function public.set_social_publishing_updated_at();

alter table public.social_comments enable row level security;
revoke all on table public.social_comments from public, anon, authenticated;
grant select, insert, update, delete on table public.social_comments to service_role;

comment on table public.social_comments is
  'Instagram and Facebook comments on our posts, and our replies. Service-role only, kept 90 days.';

commit;
