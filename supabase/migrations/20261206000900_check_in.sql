-- The check-in write path. The server decides the night and the position, so
-- every client gets the same route, and the client only names the check-in id.

-- A user has one night per date: the route is that night's check-ins.
alter table public.nights add constraint nights_user_night_unique unique (user_id, night_of);

-- A night runs from 18:00 to 08:00 local. Anything before 08:00 belongs to the
-- previous date, so 03:00 on Saturday is Friday's night; daytime joins that
-- evening's night.
create function public.night_of(p_at timestamptz, p_time_zone text)
returns date
language sql
stable
set search_path = ''
as $$
  select ((p_at at time zone p_time_zone) - interval '8 hours')::date;
$$;

-- Security definer so a check-in at a venue the owner can no longer see
-- (an unfollowed friend's secret bar) still counts towards the next position.
-- It only answers for the caller's own nights.
create function public.next_checkin_position(p_night uuid)
returns smallint
language sql
stable
security definer
set search_path = ''
as $$
  select (coalesce(max(c.position), 0) + 1)::smallint
  from public.checkins c
  join public.nights n on n.id = c.night_id
  where c.night_id = p_night and n.user_id = auth.uid();
$$;

-- Idempotent on p_id: the client makes the id once per capture and sends the
-- same one on every retry, so a retry after a lost response returns the row
-- it already made. Security invoker: RLS still decides which venues and
-- nights the caller may write.
create function public.check_in(p_id uuid, p_venue uuid, p_photo_front text, p_photo_back text)
returns public.checkins
language plpgsql
set search_path = ''
as $$
declare
  v_row public.checkins;
  v_city uuid;
  v_night_of date;
  v_night uuid;
begin
  select * into v_row from public.checkins where id = p_id and user_id = auth.uid();
  if found then
    return v_row;
  end if;

  select v.city_id, public.night_of(now(), c.time_zone) into v_city, v_night_of
  from public.venues v join public.cities c on c.id = v.city_id
  where v.id = p_venue;
  if not found then
    raise exception 'venue_not_found' using errcode = 'P0002';
  end if;

  if (select count(*) from storage.objects o
      where o.bucket_id = 'checkin-photos' and o.name in (p_photo_front, p_photo_back)) < 2 then
    raise exception 'photos_missing' using errcode = '23514';
  end if;

  insert into public.nights (user_id, city_id, night_of)
  values (auth.uid(), v_city, v_night_of)
  on conflict (user_id, night_of) do nothing;
  -- The row lock serializes check-ins of the same night, so two at once get
  -- consecutive positions instead of colliding.
  select id into v_night from public.nights
  where user_id = auth.uid() and night_of = v_night_of
  for update;

  -- A concurrent retry with the same id waits on the night lock above, then
  -- lands here: it keeps the row the first call made.
  insert into public.checkins (id, night_id, venue_id, position, photo_front, photo_back)
  values (p_id, v_night, p_venue, public.next_checkin_position(v_night), p_photo_front, p_photo_back)
  on conflict (id) do nothing
  returning * into v_row;
  if not found then
    select * into v_row from public.checkins where id = p_id and user_id = auth.uid();
    if not found then
      raise exception 'checkin_id_taken' using errcode = '23505';
    end if;
  end if;
  return v_row;
end;
$$;

revoke execute on function public.check_in(uuid, uuid, text, text) from public, anon;
revoke execute on function public.next_checkin_position(uuid) from public, anon;
