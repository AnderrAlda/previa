-- Termómetro en directo: how full a venue is, from the check-ins of the last 3 hours. The old
-- venue_heat view was security invoker, so private check-ins (followers or chosen nights) never
-- counted for most viewers. This security definer function counts every check-in at a venue the
-- viewer can see and returns only the number: no user, night, check-in or time leaves Postgres.
drop view public.venue_heat;

create function public.venue_heat(p_venue_ids uuid[])
returns table (venue_id uuid, checkins_3h int)
language sql stable security definer set search_path = '' as $$
  select c.venue_id, count(*)::int
  from public.checkins c
  join public.venues v on v.id = c.venue_id
  where c.venue_id = any (p_venue_ids)
    and auth.uid() is not null
    -- A screen shows at most a few dozen venues; a bigger array is abuse, not a page.
    and cardinality(p_venue_ids) <= 100
    and public.can_see(v.created_by, v.visibility)
    and c.created_at > now() - interval '3 hours'
  group by c.venue_id
$$;

revoke execute on function public.venue_heat(uuid[]) from public, anon;
grant execute on function public.venue_heat(uuid[]) to authenticated;
