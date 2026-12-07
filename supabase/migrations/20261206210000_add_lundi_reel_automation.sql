-- « La course du lundi » (admin): one automatic reel every Monday, planned next to the automatic
-- reels and carousels. The reel itself needs no table (it is a video_render_jobs row and a
-- social_posts draft like any reel); this adds its weekly slots and its two switches.
--
-- Additive only:
--   * lundi_reel_items: one slot per Monday (its race, its progress through the executor).
--   * reel_automation_settings: the series switch and its own publication switch (both off).
-- Admin-only like carousel_automation_items: RLS on, no client policy, service role only.

begin;

alter table public.reel_automation_settings
  add column lundi_reel_enabled boolean not null default false,
  -- Off: a finished reel stays a draft to review, even with auto_publish_enabled (its terrain words
  -- come from a web research). On: its draft is scheduled like the other automatic publications.
  add column lundi_reel_auto_publish boolean not null default false,
  add constraint reel_automation_settings_lundi_publish_needs_series check (not lundi_reel_auto_publish or lundi_reel_enabled);

create table public.lundi_reel_items (
  id uuid primary key default gen_random_uuid(),
  -- Paris calendar day, always a Monday.
  planned_publish_date date not null check (extract(isodow from planned_publish_date) = 1),
  -- Null for a Monday without a race (skipped); set null keeps the history of a deleted race.
  race_id uuid references public.races(id) on delete set null,
  edition_key text check (edition_key is null or char_length(edition_key) between 1 and 200),
  -- The admin chose the race (« Changer de course »): the planner keeps it.
  pinned boolean not null default false,
  status text not null default 'planned'
    check (status in ('planned', 'generating', 'rendering', 'drafted', 'scheduled', 'skipped', 'failed')),
  -- Next step of the executor while generating: content (facts, research, text), render (voice, render).
  step text check (step is null or step in ('content', 'render')),
  attempts integer not null default 0 check (attempts >= 0),
  error text check (error is null or char_length(error) <= 1000),
  reason text check (reason is null or reason in ('too_late', 'no_candidate', 'occupied', 'duplicate', 'excluded', 'ineligible')),
  -- Chapters and caption handed from the content step to the render step (no audio).
  work jsonb check (work is null or jsonb_typeof(work) = 'object'),
  render_job_id uuid references public.video_render_jobs(id) on delete set null,
  social_post_id uuid references public.social_posts(id) on delete set null,
  locked_until timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  -- One slot per Monday.
  constraint lundi_reel_items_day unique (planned_publish_date)
);

create index lundi_reel_items_status_date_idx on public.lundi_reel_items (status, planned_publish_date);
create index lundi_reel_items_race_idx on public.lundi_reel_items (race_id);
create index lundi_reel_items_render_job_idx on public.lundi_reel_items (render_job_id);
create index lundi_reel_items_social_post_idx on public.lundi_reel_items (social_post_id);

create trigger set_lundi_reel_items_updated_at
before update on public.lundi_reel_items
for each row execute function public.set_reel_automation_updated_at();

alter table public.lundi_reel_items enable row level security;

revoke all on table public.lundi_reel_items from public, anon, authenticated;
grant select, insert, update, delete on table public.lundi_reel_items to service_role;

comment on table public.lundi_reel_items is
  'Weekly automatic « La course du lundi » reel slots (one per Monday). Service-role only.';

commit;
