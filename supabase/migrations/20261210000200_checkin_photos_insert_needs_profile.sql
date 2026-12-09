-- #65: an access token stays valid for up to an hour after delete_account().
-- Uploading only checked the folder against auth.uid(), so that token could still
-- drop photos into the deleted user's folder, orphaned for good. Require that the
-- uploader still has a profile (profiles_read lets every authenticated user see it).
drop policy checkin_photos_owner_insert on storage.objects;
create policy checkin_photos_owner_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'checkin-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
    and exists (select 1 from public.profiles where id = auth.uid())
  );
