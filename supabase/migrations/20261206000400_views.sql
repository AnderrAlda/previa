-- Derived views. security_invoker: each view sees only the rows the caller's
-- RLS lets them see, so secret venues and nights never leak through aggregates.

-- Live thermometer: check-ins in the last 3 hours per venue.
create view public.venue_heat with (security_invoker = true) as
select
  c.venue_id,
  count(*)::int as checkins_3h,
  max(c.created_at) as last_checkin_at
from public.checkins c
where c.created_at > now() - interval '3 hours'
group by c.venue_id;

-- Local badge: at least 20 distinct nights with a check-in in one city.
create view public.local_badges with (security_invoker = true) as
select
  n.user_id,
  n.city_id,
  count(distinct n.night_of)::int as nights
from public.nights n
where exists (select 1 from public.checkins c where c.night_id = n.id)
group by n.user_id, n.city_id
having count(distinct n.night_of) >= 20;

-- Vibe search: per-venue aggregates of every rating, filtered with core's VibeQuery.
-- genres is ordered by how often each genre is reported, most first.
create view public.venue_vibe with (security_invoker = true) as
with rated as (
  select c.venue_id, r.*
  from public.ratings r
  join public.checkins c on c.id = r.checkin_id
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
  round(avg(rated.score), 1) as avg_score,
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
