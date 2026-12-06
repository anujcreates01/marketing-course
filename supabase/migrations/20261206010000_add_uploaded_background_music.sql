alter table public.background_music_settings
  add column if not exists source_type text not null default 'jamendo',
  add column if not exists storage_path text,
  add column if not exists file_name text;

alter table public.background_music_settings
  drop constraint if exists background_music_settings_source_type_check,
  add constraint background_music_settings_source_type_check
  check (source_type in ('jamendo','upload'));
