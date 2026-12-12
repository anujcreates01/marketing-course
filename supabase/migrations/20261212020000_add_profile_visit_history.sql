create table if not exists public.profile_visit_history (
  id bigint generated always as identity primary key,
  profile_id integer not null check (profile_id in (0,1)),
  visited_at timestamptz not null default now()
);

alter table public.profile_visit_history enable row level security;
grant select, insert on public.profile_visit_history to authenticated;

create policy "members read profile visit history"
on public.profile_visit_history for select to authenticated
using (true);

create policy "members insert profile visit history"
on public.profile_visit_history for insert to authenticated
with check (profile_id in (0,1));

create index if not exists profile_visit_history_profile_time_idx
on public.profile_visit_history(profile_id, visited_at desc);
