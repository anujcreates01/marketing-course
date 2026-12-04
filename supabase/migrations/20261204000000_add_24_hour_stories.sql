-- 24-hour photo/video stories for the private shared journal.
create table if not exists public.stories (
  id uuid primary key default gen_random_uuid(),
  author_profile_id integer not null check (author_profile_id in (0,1)),
  media_type text not null check (media_type in ('image','video')),
  storage_path text not null,
  caption text not null default '',
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '24 hours')
);

create index if not exists stories_expires_at_idx on public.stories (expires_at);
create index if not exists stories_created_at_idx on public.stories (created_at desc);

alter table public.stories enable row level security;
revoke all on table public.stories from anon;
grant select, insert, delete on table public.stories to authenticated;

create policy "Authenticated members can view active stories"
on public.stories for select to authenticated
using (expires_at > now());

create policy "Authenticated members can create stories"
on public.stories for insert to authenticated
with check (author_profile_id in (0,1) and expires_at <= created_at + interval '24 hours');

create policy "Authenticated members can delete stories"
on public.stories for delete to authenticated
using (true);
