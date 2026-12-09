-- Account deletion (#62). Takes no argument: the caller can only ever delete themselves.
-- Every user row hangs off auth.users through `on delete cascade` (profiles and all
-- that references them, push tokens included), so deleting the auth user is enough.
-- Photos are not rows we may delete here: the client removes them through the
-- Storage API first (the bucket policy limits it to its own folder), and this
-- function refuses while any remain, so no account leaves orphaned photos behind.
create function public.delete_account()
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
    where o.bucket_id = 'checkin-photos' and (storage.foldername(o.name))[1] = me::text
  ) then
    raise exception 'photos_remaining' using errcode = '23514';
  end if;
  delete from auth.users where id = me;
end;
$$;

revoke execute on function public.delete_account() from public, anon;
grant execute on function public.delete_account() to authenticated;
