-- locked_counts also counts nights, so someone's profile can say how many of their nights a follow
-- (or being in their chosen audience) would open, instead of an empty grid. The return type grows,
-- so the function is dropped and recreated; grants are restated. Known limit: a locked night is
-- counted by its own visibility, not by whether its stops (venue visibility) would show once unlocked;
-- today nothing writes a non-public night, so the case only exists in hand-made data.
drop function public.locked_counts(uuid);

create function public.locked_counts(p_owner uuid)
returns table (
  venues_followers int, venues_chosen int,
  lists_followers int, lists_chosen int,
  nights_followers int, nights_chosen int
)
language sql stable security definer set search_path = '' as $$
  select
    (select count(*)::int from public.venues v
      where v.created_by = p_owner and v.visibility = 'followers' and not public.can_see(v.created_by, v.visibility)),
    (select count(*)::int from public.venues v
      where v.created_by = p_owner and v.visibility = 'chosen' and not public.can_see(v.created_by, v.visibility)),
    (select count(*)::int from public.lists l
      where l.user_id = p_owner and l.visibility = 'followers' and not public.can_see(l.user_id, l.visibility)),
    (select count(*)::int from public.lists l
      where l.user_id = p_owner and l.visibility = 'chosen' and not public.can_see(l.user_id, l.visibility)),
    (select count(*)::int from public.nights n
      where n.user_id = p_owner and n.visibility = 'followers' and not public.can_see(n.user_id, n.visibility)),
    (select count(*)::int from public.nights n
      where n.user_id = p_owner and n.visibility = 'chosen' and not public.can_see(n.user_id, n.visibility))
  where auth.uid() is not null
$$;

revoke execute on function public.locked_counts(uuid) from public, anon;
grant execute on function public.locked_counts(uuid) to authenticated;
