-- Where your people are tonight: a neighbourhood, never a point.
-- A check-in publishes its venue's cell and nearest zone; friends read it for 6 hours.

-- A gazetteer of neighbourhood centre points. Written by migrations and seeds.
create table public.zones (
  id uuid primary key default gen_random_uuid(),
  city_id uuid not null references public.cities (id),
  name text not null,
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  unique (city_id, name)
);
alter table public.zones enable row level security;
create policy zones_read on public.zones for select to authenticated using (true);

-- Presence is ephemeral, so old rows without a city are dropped, not migrated.
delete from public.presence;
alter table public.presence
  add column city_id uuid not null references public.cities (id),
  add column zone_id uuid references public.zones (id) on delete set null;

-- Standard base32 geohash at precision 6 (a cell of about 1.2 x 0.6 km).
create function public.geohash6(lat double precision, lng double precision)
returns text
language plpgsql
immutable
strict
set search_path = ''
as $$
declare
  alphabet constant text := '0123456789bcdefghjkmnpqrstuvwxyz';
  lat_lo double precision := -90;
  lat_hi double precision := 90;
  lng_lo double precision := -180;
  lng_hi double precision := 180;
  mid double precision;
  ch int := 0;
  hash text := '';
begin
  -- 30 bits, alternating longitude and latitude, 5 bits per character.
  for i in 0..29 loop
    if i % 2 = 0 then
      mid := (lng_lo + lng_hi) / 2;
      if lng >= mid then ch := ch * 2 + 1; lng_lo := mid; else ch := ch * 2; lng_hi := mid; end if;
    else
      mid := (lat_lo + lat_hi) / 2;
      if lat >= mid then ch := ch * 2 + 1; lat_lo := mid; else ch := ch * 2; lat_hi := mid; end if;
    end if;
    if i % 5 = 4 then
      hash := hash || substr(alphabet, ch + 1, 1);
      ch := 0;
    end if;
  end loop;
  return hash;
end;
$$;

-- Answering the "¿dónde estás?" prompt opens the check-in, so this one trigger covers both paths.
-- Security definer because nobody, the owner included, may read a stale row, and an upsert must
-- see the row it replaces. The check-in itself already passed RLS as the caller.
create function public.publish_presence()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select p.ghost_mode from public.profiles p where p.id = new.user_id) then
    return null;
  end if;
  insert into public.presence (user_id, cell, city_id, zone_id)
  select new.user_id, public.geohash6(v.lat, v.lng), v.city_id,
    (select z.id from public.zones z
     where z.city_id = v.city_id
     order by (z.lat - v.lat) ^ 2 + ((z.lng - v.lng) * cos(radians(v.lat))) ^ 2
     limit 1)
  from public.venues v
  where v.id = new.venue_id and v.lat is not null
  on conflict (user_id) do update
    set cell = excluded.cell, city_id = excluded.city_id, zone_id = excluded.zone_id;
  return null;
end;
$$;
create trigger checkins_publish_presence
  after insert on public.checkins
  for each row execute function public.publish_presence();

-- Turning ghost mode on forgets where you were, so turning it off reveals nothing old.
create function public.forget_presence()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.presence where user_id = new.id;
  return null;
end;
$$;
create trigger profiles_ghost_forgets_presence
  after update of ghost_mode on public.profiles
  for each row when (new.ghost_mode and not old.ghost_mode)
  execute function public.forget_presence();

revoke execute on function public.publish_presence() from public, anon, authenticated;
revoke execute on function public.forget_presence() from public, anon, authenticated;

-- Only the triggers above write presence. The old owner policy was `for all`, which also let the
-- owner read a stale row; reads now go through presence_read alone.
drop policy presence_owner_write on public.presence;
drop policy presence_read on public.presence;
create policy presence_read on public.presence for select to authenticated
  using (
    updated_at > now() - interval '6 hours'
    and (
      user_id = auth.uid()
      or (
        public.are_friends(user_id, auth.uid())
        and not exists (select 1 from public.profiles p where p.id = user_id and p.ghost_mode)
      )
    )
  );
