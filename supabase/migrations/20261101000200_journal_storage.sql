-- Apply after the schema migration. The bucket must already exist and be private.
-- This migration does not create or change the bucket itself.
begin;

do $$
begin
  if not exists (select 1 from storage.buckets where id = 'journal-media' and public = false) then
    raise exception 'Existing private storage bucket journal-media is required';
  end if;
end $$;

-- Restrictive policy protects this bucket even if another permissive policy
-- on storage.objects would otherwise allow a different Auth user or anon.
create policy journal_media_guard on storage.objects as restrictive for all to public
  using (bucket_id <> 'journal-media' or (select journal_private.is_approved_user()))
  with check (bucket_id <> 'journal-media' or (select journal_private.is_approved_user()));

create policy journal_media_read on storage.objects for select to authenticated
  using (bucket_id = 'journal-media' and (select journal_private.is_approved_user()));
create policy journal_media_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'journal-media' and (select journal_private.is_approved_user()));
create policy journal_media_update on storage.objects for update to authenticated
  using (bucket_id = 'journal-media' and (select journal_private.is_approved_user()))
  with check (bucket_id = 'journal-media' and (select journal_private.is_approved_user()));
create policy journal_media_delete on storage.objects for delete to authenticated
  using (bucket_id = 'journal-media' and (select journal_private.is_approved_user()));

commit;
