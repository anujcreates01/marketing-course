create table if not exists public.profile_activity (
  profile_id integer primary key check (profile_id in (0,1)),
  last_seen_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profile_activity enable row level security;
grant select, insert, update on public.profile_activity to authenticated;

create policy "members read profile activity"
on public.profile_activity for select to authenticated
using (true);

create policy "members insert profile activity"
on public.profile_activity for insert to authenticated
with check (profile_id in (0,1));

create policy "members update profile activity"
on public.profile_activity for update to authenticated
using (profile_id in (0,1))
with check (profile_id in (0,1));

create table if not exists public.story_views (
  story_id uuid not null references public.stories(id) on delete cascade,
  viewer_profile_id integer not null check (viewer_profile_id in (0,1)),
  viewed_at timestamptz not null default now(),
  primary key (story_id, viewer_profile_id)
);

alter table public.story_views enable row level security;
grant select, insert, update on public.story_views to authenticated;

create policy "members read story views"
on public.story_views for select to authenticated
using (true);

create policy "members insert story views"
on public.story_views for insert to authenticated
with check (viewer_profile_id in (0,1));

create policy "members update story views"
on public.story_views for update to authenticated
using (viewer_profile_id in (0,1))
with check (viewer_profile_id in (0,1));
