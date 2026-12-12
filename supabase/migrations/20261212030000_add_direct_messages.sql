create table if not exists public.direct_messages (
  id bigint generated always as identity primary key,
  sender_profile_id integer not null check (sender_profile_id in (0,1)),
  recipient_profile_id integer not null check (recipient_profile_id in (0,1)),
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now(),
  read_at timestamptz,
  check (sender_profile_id <> recipient_profile_id)
);

alter table public.direct_messages enable row level security;
grant select, insert, update on public.direct_messages to authenticated;

create policy "members read direct messages"
on public.direct_messages for select to authenticated
using (true);

create policy "members insert direct messages"
on public.direct_messages for insert to authenticated
with check (
  sender_profile_id in (0,1)
  and recipient_profile_id in (0,1)
  and sender_profile_id <> recipient_profile_id
);

create policy "members update direct messages"
on public.direct_messages for update to authenticated
using (true)
with check (true);

create index if not exists direct_messages_created_idx
on public.direct_messages(created_at desc);

create index if not exists direct_messages_recipient_unread_idx
on public.direct_messages(recipient_profile_id, read_at, created_at desc);
