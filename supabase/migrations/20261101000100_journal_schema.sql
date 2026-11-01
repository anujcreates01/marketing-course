-- Before applying, replace REPLACE_WITH_EXISTING_AUTH_UID once below with the
-- UUID of the EXISTING shared Supabase Auth user. This migration refuses to run
-- while the placeholder remains or if that user is absent from auth.users.
begin;

create schema if not exists journal_private;
revoke all on schema journal_private from public, anon, authenticated;

create table journal_private.journal_settings (
  singleton boolean primary key default true check (singleton),
  approved_uid uuid not null references auth.users(id) on delete restrict
);
alter table journal_private.journal_settings enable row level security;
revoke all on journal_private.journal_settings from public, anon, authenticated;

do $$
declare
  approved_uid_text constant text := 'REPLACE_WITH_EXISTING_AUTH_UID';
  approved_uid uuid;
begin
  if approved_uid_text !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    raise exception 'Replace REPLACE_WITH_EXISTING_AUTH_UID with the existing shared Auth user UUID before applying';
  end if;
  approved_uid := approved_uid_text::uuid;
  if not exists (select 1 from auth.users where id = approved_uid) then
    raise exception 'Approved Auth user % does not exist', approved_uid;
  end if;
  insert into journal_private.journal_settings (approved_uid) values (approved_uid);
end $$;

create function journal_private.is_approved_user()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select coalesce(auth.uid() = (select approved_uid from journal_private.journal_settings where singleton), false)
$$;
revoke all on function journal_private.is_approved_user() from public, anon, authenticated;
grant usage on schema journal_private to anon, authenticated;
grant execute on function journal_private.is_approved_user() to anon, authenticated;

create table public.profiles (
  id uuid primary key default gen_random_uuid(),
  owner_uid uuid not null default auth.uid() references auth.users(id) on delete restrict,
  slug text not null unique check (slug ~ '^[a-z0-9-]{2,32}$'),
  display_name text not null check (char_length(trim(display_name)) between 1 and 80),
  accent text not null check (accent ~ '^#[0-9A-Fa-f]{6}$'),
  created_at timestamptz not null default now(),
  unique (id, owner_uid)
);

-- These are display identities, not separate Supabase Auth accounts.
-- Edit these names and colors before applying if desired.
insert into public.profiles (owner_uid, slug, display_name, accent)
select approved_uid, 'profile-one', 'Profile One', '#9AAE9A' from journal_private.journal_settings
union all
select approved_uid, 'profile-two', 'Profile Two', '#D0A995' from journal_private.journal_settings;

create table public.posts (
  id uuid primary key default gen_random_uuid(),
  owner_uid uuid not null default auth.uid() references auth.users(id) on delete restrict,
  profile_id uuid not null,
  body text not null check (char_length(trim(body)) between 1 and 10000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (profile_id, owner_uid) references public.profiles(id, owner_uid) on delete restrict,
  unique (id, owner_uid)
);
create index posts_created_at_idx on public.posts (created_at desc);

create table public.post_media (
  id uuid primary key default gen_random_uuid(),
  owner_uid uuid not null default auth.uid() references auth.users(id) on delete restrict,
  post_id uuid not null,
  storage_path text not null unique check (storage_path ~ '^posts/[0-9a-f-]{36}/[^/]+$' and split_part(storage_path, '/', 2) = post_id::text),
  media_type text not null check (media_type in ('image', 'video')),
  mime_type text not null,
  created_at timestamptz not null default now(),
  foreign key (post_id, owner_uid) references public.posts(id, owner_uid) on delete cascade
);
create index post_media_post_id_idx on public.post_media (post_id);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  owner_uid uuid not null default auth.uid() references auth.users(id) on delete restrict,
  post_id uuid not null,
  profile_id uuid not null,
  body text not null check (char_length(trim(body)) between 1 and 3000),
  created_at timestamptz not null default now(),
  foreign key (post_id, owner_uid) references public.posts(id, owner_uid) on delete cascade,
  foreign key (profile_id, owner_uid) references public.profiles(id, owner_uid) on delete restrict,
  unique (id, owner_uid)
);
create index comments_post_id_created_at_idx on public.comments (post_id, created_at);

create table public.comment_media (
  id uuid primary key default gen_random_uuid(),
  owner_uid uuid not null default auth.uid() references auth.users(id) on delete restrict,
  comment_id uuid not null,
  storage_path text not null unique check (storage_path ~ '^comments/[0-9a-f-]{36}/[^/]+$' and split_part(storage_path, '/', 2) = comment_id::text),
  media_type text not null check (media_type in ('image', 'video')),
  mime_type text not null,
  created_at timestamptz not null default now(),
  foreign key (comment_id, owner_uid) references public.comments(id, owner_uid) on delete cascade
);
create index comment_media_comment_id_idx on public.comment_media (comment_id);

create table public.reactions (
  id uuid primary key default gen_random_uuid(),
  owner_uid uuid not null default auth.uid() references auth.users(id) on delete restrict,
  post_id uuid not null,
  profile_id uuid not null,
  emoji text not null check (emoji in ('heart')),
  created_at timestamptz not null default now(),
  foreign key (post_id, owner_uid) references public.posts(id, owner_uid) on delete cascade,
  foreign key (profile_id, owner_uid) references public.profiles(id, owner_uid) on delete restrict,
  unique (post_id, profile_id, emoji)
);
create index reactions_post_id_idx on public.reactions (post_id);

alter table public.profiles enable row level security;
alter table public.posts enable row level security;
alter table public.post_media enable row level security;
alter table public.comments enable row level security;
alter table public.comment_media enable row level security;
alter table public.reactions enable row level security;

-- Profiles are seeded by the migration. The browser can read but cannot create
-- or rename them. Every content row must belong to the approved Auth UID.
create policy profiles_select on public.profiles for select to authenticated
  using ((select journal_private.is_approved_user()) and owner_uid = (select auth.uid()));
create policy posts_owner on public.posts for all to authenticated
  using ((select journal_private.is_approved_user()) and owner_uid = (select auth.uid()))
  with check ((select journal_private.is_approved_user()) and owner_uid = (select auth.uid()));
create policy post_media_owner on public.post_media for all to authenticated
  using ((select journal_private.is_approved_user()) and owner_uid = (select auth.uid()))
  with check ((select journal_private.is_approved_user()) and owner_uid = (select auth.uid()));
create policy comments_owner on public.comments for all to authenticated
  using ((select journal_private.is_approved_user()) and owner_uid = (select auth.uid()))
  with check ((select journal_private.is_approved_user()) and owner_uid = (select auth.uid()));
create policy comment_media_owner on public.comment_media for all to authenticated
  using ((select journal_private.is_approved_user()) and owner_uid = (select auth.uid()))
  with check ((select journal_private.is_approved_user()) and owner_uid = (select auth.uid()));
create policy reactions_owner on public.reactions for all to authenticated
  using ((select journal_private.is_approved_user()) and owner_uid = (select auth.uid()))
  with check ((select journal_private.is_approved_user()) and owner_uid = (select auth.uid()));

revoke all on public.profiles, public.posts, public.post_media, public.comments,
  public.comment_media, public.reactions from public, anon, authenticated;
grant select on public.profiles to authenticated;
grant select, insert, update, delete on public.posts, public.post_media,
  public.comments, public.comment_media, public.reactions to authenticated;

commit;
