-- Suggested follows for onboarding: people whose home is the newcomer's city, locals first, then
-- the most followed. What ranks them is already public (home city, local badges, the follow graph)
-- and it returns only who they are, so no night or check-in leaves Postgres.
create function public.suggested_follows(p_city_id uuid)
returns table (id uuid, username text, display_name text, is_local boolean)
language sql stable security definer set search_path = '' as $$
  select p.id, p.username, p.display_name, public.is_local(p.id, p_city_id) as is_local
  from public.profiles p
  where auth.uid() is not null
    and p.home_city_id = p_city_id
    and p.id <> auth.uid()
    and not exists (select 1 from public.follows f where f.follower_id = auth.uid() and f.followee_id = p.id)
  order by is_local desc,
    (select count(*) from public.follows f where f.followee_id = p.id) desc,
    p.username
  limit 12
$$;

revoke execute on function public.suggested_follows(uuid) from public, anon;
grant execute on function public.suggested_follows(uuid) to authenticated;
