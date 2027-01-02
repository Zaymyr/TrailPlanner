---
title: social_video_uploads Table
scope: database
last_verified: 2027-01-02
ai_priority: medium
related_files:
  - supabase/migrations/20270102120000_add_social_video_uploads.sql
  - supabase/tests/social_posts_checks.sql
  - apps/web/lib/social-video-uploads.ts
  - apps/web/lib/social-video-uploads.test.ts
  - apps/web/app/api/admin/social-videos/route.ts
  - apps/web/app/api/admin/social-videos/[id]/route.ts
  - apps/web/app/api/cron/social-posts-publish/route.ts
related_tables:
  - social_video_uploads
  - social_posts
---

# `social_video_uploads`

## Purpose

One MP4 sent to be published as a reel without a race render. The file lives in the render bucket (`jobs/<id>/reel.mp4`, deleted after 30 days); the row only follows its arrival. An upload never publishes anything: the [social_posts](social-posts.md) rows that reference it do.

## Columns

| Column | Type | Constraints/default | Purpose |
| --- | --- | --- | --- |
| `id` | `uuid` | primary key | Upload id, also the object folder. |
| `title` | `text` | 1 to 200 characters | Internal name shown in the admin. |
| `upload_url`, `upload_url_expires_at` | `text`, `timestamptz` | | Signed PUT URL (1 hour), written by the cron only for a row without `created_by`; cleared when the file arrives. |
| `size_bytes` | `bigint` | | Size read from the bucket. |
| `uploaded_at` | `timestamptz` | | The file is in the bucket; null = not publishable. |
| `created_by` | `uuid` | references `auth.users(id)` on delete set null | Admin who sent it; null for a row inserted in SQL. |
| `created_at`, `updated_at` | `timestamptz` | trigger on `updated_at` | Timing. An upload still pending after 24 hours is ignored. |

## RLS Policies

RLS is enabled with no policy; privileges are revoked from client roles and granted to `service_role` only. `upload_url` is a short-lived write credential: never expose it.

The same cron also handles the comments of the published posts ([social_comments](social-comments.md)), after the uploads and the posts.

## Related Docs

- [social_posts](social-posts.md)
- [Instagram and Facebook Reels Publishing](../../05-integrations/instagram-publishing.md)
