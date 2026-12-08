-- Búsqueda por vibe: the venues of a city whose aggregated vibe (venue_vibe) matches every filter
-- given. A null argument means "no filter". security invoker, so RLS on venues, checkins and
-- ratings decides what exists: a secret venue the viewer cannot see never comes back, and its
-- ratings never weigh in the vibe of anything else.
create function public.search_venues(
  p_city_id uuid,
  p_music public.music_genre[] default null,
  p_ambience public.ambience default null,
  p_free_entry boolean default null,
  p_max_drink_cents integer default null,
  p_crowd_ages public.crowd_age[] default null
)
returns table (
  id uuid,
  name text,
  kind public.venue_kind,
  visibility public.visibility,
  ratings_count integer,
  avg_score numeric,
  genres public.music_genre[],
  ambience public.ambience,
  crowd_age public.crowd_age,
  median_drink_cents integer,
  median_entry_cents integer
)
language sql stable security invoker set search_path = '' as $$
  select v.id, v.name, v.kind, v.visibility, vv.ratings_count, vv.avg_score, vv.genres, vv.ambience,
    vv.crowd_age, vv.median_drink_cents, vv.median_entry_cents
  from public.venues v
  join public.venue_vibe vv on vv.venue_id = v.id
  where v.city_id = p_city_id
    and (p_music is null or vv.genres && p_music)
    and (p_ambience is null or vv.ambience = p_ambience)
    and (p_free_entry is not true or vv.median_entry_cents = 0)
    and (p_max_drink_cents is null or vv.median_drink_cents <= p_max_drink_cents)
    and (p_crowd_ages is null or vv.crowd_age = any (p_crowd_ages))
  order by vv.avg_score desc, vv.ratings_count desc, v.name
  limit 50
$$;

revoke execute on function public.search_venues(uuid, public.music_genre[], public.ambience, boolean, integer, public.crowd_age[])
  from public, anon;
grant execute on function public.search_venues(uuid, public.music_genre[], public.ambience, boolean, integer, public.crowd_age[])
  to authenticated;
