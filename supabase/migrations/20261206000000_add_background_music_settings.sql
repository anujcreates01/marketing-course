create table if not exists public.background_music_settings (
  id integer primary key check (id = 1),
  track_id text,
  track_name text,
  artist_name text,
  image_url text,
  volume numeric(4,3) not null default 0.35 check (volume >= 0 and volume <= 1),
  updated_at timestamptz not null default now()
);

alter table public.background_music_settings enable row level security;
revoke all on table public.background_music_settings from anon;
grant select, insert, update on table public.background_music_settings to authenticated;

create policy "Authenticated members can read background music"
on public.background_music_settings for select
to authenticated
using (id = 1);

create policy "Authenticated members can insert background music"
on public.background_music_settings for insert
to authenticated
with check (id = 1);

create policy "Authenticated members can update background music"
on public.background_music_settings for update
to authenticated
using (id = 1)
with check (id = 1);

insert into public.background_music_settings (id)
values (1)
on conflict (id) do nothing;
