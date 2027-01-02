---
title: social_comments Table
scope: database
last_verified: 2027-01-02
ai_priority: medium
related_files:
  - supabase/migrations/20270102150000_add_social_comments.sql
  - supabase/tests/social_posts_checks.sql
  - apps/web/lib/social-comments.ts
  - apps/web/lib/social-comments.test.ts
  - apps/web/app/api/cron/social-posts-publish/route.ts
related_tables:
  - social_comments
---

# `social_comments`

## Purpose

Comments of our Instagram and Facebook posts, copied from Meta every 5 minutes, and the replies sent from here. It is the last step of the publishing cron, after the uploads (videos and covers) and the posts; a failure of one step never stops the next. Flow and queries: [Comments and replies](../../05-integrations/instagram-publishing.md#comments-and-replies-2027-01-02).

## Columns

| Column | Type | Purpose |
| --- | --- | --- |
| `id` | `uuid` | Primary key. |
| `platform`, `external_id` | `text` | Network and Meta comment id, unique together (the copy merges on them). |
| `parent_external_id` | `text` | Comment this one answers; null on the post itself. |
| `post_external_id`, `post_permalink`, `post_text` | `text` | The post, its link and the start of its text. |
| `author_name` | `text` | Public name; often null on Facebook. |
| `is_own` | `boolean` | Written by our account or page; can never receive a reply. |
| `message`, `commented_at` | `text`, `timestamptz` | The comment. |
| `reply_text` | `text` | Our answer, 1 to 1,000 characters. |
| `reply_status` | `text` | null, `queued` (to send), `sending`, `sent` or `failed`. Only a person or an assistant sets `queued`. |
| `reply_external_id`, `reply_error`, `replied_at` | `text`, `text`, `timestamptz` | Result of the reply. |
| `created_at`, `updated_at` | `timestamptz` | Timing. |

## RLS Policies

RLS is enabled with no policy; privileges are revoked from client roles and granted to `service_role` only. Rows hold names and texts of third parties: the cron deletes them 90 days after the comment.

## Gotchas

- A comment deleted on the network stays here until the 90 days end.
- No foreign key to `social_posts`: posts published by hand are covered too.

## Related Docs

- [social_posts](social-posts.md)
- [Instagram and Facebook Reels Publishing](../../05-integrations/instagram-publishing.md)
