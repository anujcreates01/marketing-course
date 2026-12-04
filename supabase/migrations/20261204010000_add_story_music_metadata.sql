alter table public.stories
  add column if not exists music_track_id text,
  add column if not exists music_name text,
  add column if not exists music_artist text,
  add column if not exists music_image text,
  add column if not exists music_start_seconds integer not null default 0,
  add column if not exists music_clip_seconds integer not null default 30;

alter table public.stories
  drop constraint if exists stories_music_start_seconds_check,
  add constraint stories_music_start_seconds_check check (music_start_seconds >= 0),
  drop constraint if exists stories_music_clip_seconds_check,
  add constraint stories_music_clip_seconds_check check (music_clip_seconds in (15,30));
