-- Profile photos (#88). One square JPEG per person at avatars/<user_id>/<uuid>.jpg;
-- profiles.avatar_path points at the current one. A new file name per change keeps
-- cached images honest. Read like profiles, any signed-in user, but only the current
-- photo: a replaced one that failed to delete stays private to its owner.
alter table public.profiles add column avatar_path text
  constraint profiles_avatar_path_own_folder check (
    avatar_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$'
    and split_part(avatar_path, '/', 1) = id::text
  );
create unique index profiles_avatar_path_key on public.profiles (avatar_path);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', false, 1048576, array['image/jpeg'])
on conflict (id) do nothing;

-- Writes only <your id>/<uuid>.jpg, and only once you have a profile.
create policy avatars_owner_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'avatars'
    and name ~ ('^' || auth.uid()::text || '/[0-9a-f-]{36}\.jpg$')
    and exists (select 1 from public.profiles p where p.id = auth.uid())
  );
create policy avatars_owner_update on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'avatars' and name ~ ('^' || auth.uid()::text || '/[0-9a-f-]{36}\.jpg$'));
create policy avatars_owner_delete on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy avatars_read on storage.objects for select to authenticated
  using (
    bucket_id = 'avatars'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or exists (select 1 from public.profiles p where p.avatar_path = objects.name)
    )
  );

-- Account deletion also waits until the avatar folder is empty: the client clears both
-- buckets through the Storage API first, so no account leaves a photo behind.
create or replace function public.delete_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if exists (
    select 1 from storage.objects o
    where o.bucket_id in ('checkin-photos', 'avatars') and (storage.foldername(o.name))[1] = me::text
  ) then
    raise exception 'photos_remaining' using errcode = '23514';
  end if;
  delete from auth.users where id = me;
end;
$$;
