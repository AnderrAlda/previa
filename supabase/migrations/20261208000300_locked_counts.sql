-- Lo secreto como gancho: a profile shows padlocks for what the viewer cannot see yet.
-- RLS hides those rows, so only this security definer function can count them. It returns
-- counts and nothing else: no ids, names or kinds of the hidden rows ever leave Postgres.
-- `followers` counts are what following unlocks; `chosen` counts stay locked until the owner
-- adds you to their audience.
create function public.locked_counts(p_owner uuid)
returns table (venues_followers int, venues_chosen int, lists_followers int, lists_chosen int)
language sql stable security definer set search_path = '' as $$
  select
    (select count(*)::int from public.venues v
      where v.created_by = p_owner and v.visibility = 'followers' and not public.can_see(v.created_by, v.visibility)),
    (select count(*)::int from public.venues v
      where v.created_by = p_owner and v.visibility = 'chosen' and not public.can_see(v.created_by, v.visibility)),
    (select count(*)::int from public.lists l
      where l.user_id = p_owner and l.visibility = 'followers' and not public.can_see(l.user_id, l.visibility)),
    (select count(*)::int from public.lists l
      where l.user_id = p_owner and l.visibility = 'chosen' and not public.can_see(l.user_id, l.visibility))
  where auth.uid() is not null
$$;

revoke execute on function public.locked_counts(uuid) from public, anon;
grant execute on function public.locked_counts(uuid) to authenticated;
