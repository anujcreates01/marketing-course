-- Allow either shared story member to claim an unowned Chapter/Snapshot once.
-- Existing authored records and every other table keep immutable authorship.
begin;

do $preflight$
begin
  if not exists (
    select 1 from pg_trigger t
    where t.tgrelid = 'public.chapters'::regclass
      and t.tgname = 'keep_chapters_author'
      and t.tgfoid = 'private.keep_author_profile()'::regprocedure
  ) or not exists (
    select 1 from pg_trigger t
    where t.tgrelid = 'public.snapshots'::regclass
      and t.tgname = 'keep_snapshots_author'
      and t.tgfoid = 'private.keep_author_profile()'::regprocedure
  ) or not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'chapters'
      and policyname = 'member_delete' and cmd = 'DELETE'
  ) or not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'snapshots'
      and policyname = 'member_delete' and cmd = 'DELETE'
  ) then
    raise exception 'Story ownership policy or trigger drift; review before applying';
  end if;
end;
$preflight$;

create or replace function private.keep_author_profile() returns trigger
language plpgsql set search_path = ''
as $claim$
begin
  if old.author_profile_id is distinct from new.author_profile_id then
    if tg_table_schema = 'public'
      and tg_table_name in ('chapters', 'snapshots')
      and old.author_profile_id is null
      and new.author_profile_id in (0, 1) then
      return new;
    end if;
    raise exception 'author_profile_id cannot be changed';
  end if;
  return new;
end;
$claim$;

-- Shared authenticated members already have full CRUD on owned story rows.
-- Remove only the exclusion that prevented deleting legacy NULL-owned rows.
alter policy member_delete on public.chapters
  to authenticated using ((select private.is_story_member()));
alter policy member_delete on public.snapshots
  to authenticated using ((select private.is_story_member()));

commit;
