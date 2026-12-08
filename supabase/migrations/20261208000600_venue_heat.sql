-- Termómetro en directo: how full a venue is, from who checked in there in the last 3 hours. The
-- old venue_heat view was security invoker, so private check-ins (followers or chosen nights) never
-- counted for most viewers. This security definer function counts everyone at a venue the viewer
-- can see and returns only the number: no user, night, check-in or time leaves Postgres.
-- Accepted risk: a viewer who compares it with the check-ins they can see learns that someone with
-- a private night is there, never who.
drop view public.venue_heat;

create function public.venue_heat(p_venue_ids uuid[])
returns table (venue_id uuid, people_3h int)
language sql stable security definer set search_path = '' as $$
  -- People, not check-ins: one person checking in twice does not make a venue fuller.
  select c.venue_id, count(distinct c.user_id)::int
  from public.checkins c
  join public.venues v on v.id = c.venue_id
  where c.venue_id = any (p_venue_ids)
    and auth.uid() is not null
    -- A screen shows at most a few dozen venues; a bigger array is abuse, not a page.
    and cardinality(p_venue_ids) <= 100
    and public.can_see(v.created_by, v.visibility)
    -- created_at is client-writable: a check-in dated in the future must not count forever.
    and c.created_at between now() - interval '3 hours' and now()
  group by c.venue_id
$$;

revoke execute on function public.venue_heat(uuid[]) from public, anon;
grant execute on function public.venue_heat(uuid[]) to authenticated;
