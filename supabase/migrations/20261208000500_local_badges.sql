-- Locales con insignia: someone with at least 20 distinct nights out (nights with a check-in) in a
-- city is a local of that city. The old local_badges view was security invoker, so the badge
-- depended on which of the user's nights the viewer could see. These security definer functions
-- count every night but only ever return who is a local of where: no night, check-in or count
-- leaves Postgres.
drop view public.local_badges;

create function public.local_badges(p_user_ids uuid[])
returns table (user_id uuid, city_id uuid, city_name text)
language sql stable security definer set search_path = '' as $$
  select n.user_id, n.city_id, c.name
  from public.nights n
  join public.cities c on c.id = n.city_id
  where n.user_id = any (p_user_ids)
    and auth.uid() is not null
    -- A page asks for at most a few dozen reviewers; a bigger array is abuse, not a page.
    and cardinality(p_user_ids) <= 100
    and exists (select 1 from public.checkins k where k.night_id = n.id)
  group by n.user_id, n.city_id, c.name
  having count(distinct n.night_of) >= 20
$$;

create function public.is_local(p_user_id uuid, p_city_id uuid)
returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.local_badges(array[p_user_id]) b where b.city_id = p_city_id)
$$;

revoke execute on function public.local_badges(uuid[]) from public, anon;
grant execute on function public.local_badges(uuid[]) to authenticated;
revoke execute on function public.is_local(uuid, uuid) from public, anon;
grant execute on function public.is_local(uuid, uuid) to authenticated;

-- Their opinion weighs more: a local's score counts twice in the venue's average. Only avg_score
-- changes; the rest of the vibe stays one rating, one vote.
create or replace view public.venue_vibe with (security_invoker = true) as
with rated as (
  select c.venue_id, r.*, case when public.is_local(c.user_id, v.city_id) then 2 else 1 end as weight
  from public.ratings r
  join public.checkins c on c.id = r.checkin_id
  join public.venues v on v.id = c.venue_id
),
genre_counts as (
  select rated.venue_id, g.genre, count(*)::int as n
  from rated, unnest(rated.music) as g(genre)
  group by rated.venue_id, g.genre
),
genres as (
  select
    venue_id,
    jsonb_object_agg(genre, n) as genre_counts,
    array_agg(genre order by n desc, genre) as genres
  from genre_counts
  group by venue_id
)
select
  rated.venue_id,
  count(*)::int as ratings_count,
  round(sum(rated.score * rated.weight)::numeric / sum(rated.weight), 1) as avg_score,
  g.genre_counts,
  g.genres,
  g.genres[1] as top_genre,
  mode() within group (order by rated.ambience) as ambience,
  mode() within group (order by rated.crowd_age) as crowd_age,
  mode() within group (order by rated.dress_code) as dress_code,
  mode() within group (order by rated.door_ease) as door_ease,
  mode() within group (order by rated.fills_at_hour) as fills_at_hour,
  mode() within group (order by rated.empties_at_hour) as empties_at_hour,
  round(avg((rated.entry_cents = 0)::int), 2) as free_entry_share,
  round(percentile_cont(0.5) within group (order by rated.drink_cents))::int as median_drink_cents,
  round(percentile_cont(0.5) within group (order by rated.beer_cents))::int as median_beer_cents,
  round(percentile_cont(0.5) within group (order by rated.entry_cents))::int as median_entry_cents
from rated
join genres g on g.venue_id = rated.venue_id
group by rated.venue_id, g.genre_counts, g.genres;
