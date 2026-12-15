-- Other people's lists for the lists tab: those of the people you follow first, then those of
-- people who live in your city, the most recently added to first. Security invoker on purpose:
-- the lists and list_items RLS (can_see) decide what comes back, exactly as anywhere else in the
-- app. A list with no item you can see proposes nothing and stays out.
create function public.discover_lists()
returns setof public.lists
language sql stable set search_path = '' as $$
  select l.*
  from public.lists l
  left join public.follows f on f.follower_id = auth.uid() and f.followee_id = l.user_id
  where l.user_id <> auth.uid()
    and (
      f.follower_id is not null
      or exists (
        select 1 from public.profiles me join public.profiles owner on owner.home_city_id = me.home_city_id
        where me.id = auth.uid() and owner.id = l.user_id)
    )
    and exists (select 1 from public.list_items i where i.list_id = l.id)
  order by f.follower_id is not null desc,
    (select max(i.created_at) from public.list_items i where i.list_id = l.id) desc,
    l.id
  limit 12
$$;

revoke execute on function public.discover_lists() from public, anon;
grant execute on function public.discover_lists() to authenticated;
