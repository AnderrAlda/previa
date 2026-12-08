-- search_venues: búsqueda por vibe over venue_vibe, bounded by the city and by what the viewer can see.
begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

-- Cast: owen rates his own venues; vera searches as a stranger first and as a follower later.
insert into auth.users (id, email) values
  ('a0000000-0000-0000-0000-000000000001', 'owen@test.local'),
  ('b0000000-0000-0000-0000-000000000002', 'vera@test.local');
insert into public.profiles (id, username, display_name, home_city_id)
select v.id::uuid, v.username, v.display_name, (select id from public.cities where name = 'Madrid')
from (values
  ('a0000000-0000-0000-0000-000000000001', 'owen', 'Owen'),
  ('b0000000-0000-0000-0000-000000000002', 'vera', 'Vera')
) as v(id, username, display_name);

-- One night and one rated check-in per venue. Genres, ambience, entry and drink in cents, crowd.
create function pg_temp.rated(venue text, city text, vis text, music text, ambience text, entry int, drink int, age text,
  night_vis text default 'public')
returns void language plpgsql as $$
declare
  v_venue uuid;
  v_night uuid;
  v_checkin uuid;
begin
  insert into public.venues (city_id, name, kind, visibility, created_by)
  values ((select id from public.cities where name = city), venue, 'club', vis::public.visibility,
    'a0000000-0000-0000-0000-000000000001')
  returning id into v_venue;
  insert into public.nights (user_id, city_id, visibility, night_of)
  values ('a0000000-0000-0000-0000-000000000001', (select id from public.cities where name = city), night_vis::public.visibility,
    -- One night per date: each venue gets an older one.
    current_date - 7 - (select count(*)::int from public.nights where user_id = 'a0000000-0000-0000-0000-000000000001'))
  returning id into v_night;
  insert into public.checkins (night_id, user_id, venue_id, position, photo_front, photo_back)
  values (v_night, 'a0000000-0000-0000-0000-000000000001', v_venue, 1,
    'a0000000-0000-0000-0000-000000000001/' || venue || '-f.jpg',
    'a0000000-0000-0000-0000-000000000001/' || venue || '-b.jpg')
  returning id into v_checkin;
  insert into public.ratings (checkin_id, score, music, crowd_age, drink_cents, beer_cents, entry_cents,
    dress_code, door_ease, fills_at_hour, empties_at_hour, ambience)
  values (v_checkin, 8, string_to_array(music, ',')::public.music_genre[], age::public.crowd_age, drink, 300, entry,
    'casual', 'walk_in', 1, 5, ambience::public.ambience);
end;
$$;

select pg_temp.rated('Indie Gratis', 'Madrid', 'public', 'indie,rock', 'dance', 0, 700, 'age_22_25');
select pg_temp.rated('Indie Pago', 'Madrid', 'public', 'indie', 'dance', 1200, 900, 'age_26_30');
select pg_temp.rated('Indie Charla', 'Madrid', 'public', 'indie', 'talk', 0, 500, 'age_31_35');
select pg_temp.rated('Techno Gratis', 'Madrid', 'public', 'techno', 'dance', 0, 1100, 'age_22_25');
select pg_temp.rated('Indie Secreto', 'Madrid', 'followers', 'indie', 'dance', 0, 700, 'age_22_25');
select pg_temp.rated('Indie Elegido', 'Madrid', 'chosen', 'indie', 'dance', 0, 700, 'age_22_25');
-- A public venue whose only rating sits in a followers-only night: no visible rating, no vibe.
select pg_temp.rated('Indie Oculto', 'Madrid', 'public', 'indie', 'dance', 0, 700, 'age_22_25', 'followers');
select pg_temp.rated('Indie Lejos', 'Barcelona', 'public', 'indie', 'dance', 0, 700, 'age_22_25');

create function pg_temp.as_user(id text) returns void language sql as $$
  select set_config('role', 'authenticated', true), set_config('request.jwt.claims', json_build_object('sub', id)::text, true);
$$;
-- Names found in Madrid for the given filters, only among this test's venues (the seed may have its own).
create function pg_temp.found(
  music public.music_genre[] default null, ambience public.ambience default null, free boolean default null,
  max_drink int default null, ages public.crowd_age[] default null
) returns text[] language sql as $$
  select coalesce(array_agg(s.name order by s.name), '{}')
  from public.search_venues((select id from public.cities where name = 'Madrid'), music, ambience, free, max_drink, ages) s
  where s.name like 'Indie %' or s.name like 'Techno %';
$$;

select pg_temp.as_user('b0000000-0000-0000-0000-000000000002');

select is(pg_temp.found(), array['Indie Charla', 'Indie Gratis', 'Indie Pago', 'Techno Gratis'],
  'no filter: every rated venue of the city the stranger can see, no secret ones, no other city');
select is(pg_temp.found(music => '{indie}', ambience => 'dance', free => true), array['Indie Gratis'],
  'bailar indie sin pagar entrada');
select is(pg_temp.found(music => '{jazz,rock}'), array['Indie Gratis'], 'music matches any of the genres asked');
select is(pg_temp.found(ambience => 'talk'), array['Indie Charla'], 'ambience narrows');
select is(pg_temp.found(free => false), pg_temp.found(), 'free entry false is no filter');
select is(pg_temp.found(max_drink => 700), array['Indie Charla', 'Indie Gratis'], 'drink price is a ceiling, inclusive');
select is(pg_temp.found(ages => '{age_26_30,age_31_35}'), array['Indie Charla', 'Indie Pago'], 'crowd age matches any asked');
select is((select count(*)::int from public.search_venues((select id from public.cities where name = 'Madrid'))
    where visibility <> 'public'), 0,
  'a stranger never gets a secret venue');
select is((select count(*)::int from public.search_venues((select id from public.cities where name = 'Madrid'))
    where name = 'Indie Oculto'), 0,
  'a rating in a night the stranger cannot see gives no vibe');

reset role;
insert into public.follows (follower_id, followee_id)
values ('b0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001');
select pg_temp.as_user('b0000000-0000-0000-0000-000000000002');

select is(pg_temp.found(music => '{indie}', ambience => 'dance', free => true), array['Indie Gratis', 'Indie Oculto', 'Indie Secreto'],
  'a follower finds the followers venue and the followers-night rating, still not the chosen one');

reset role;
select ok(not has_function_privilege('anon',
  'public.search_venues(uuid, public.music_genre[], public.ambience, boolean, integer, public.crowd_age[])', 'execute'),
  'anon cannot search');
select ok(has_function_privilege('authenticated',
  'public.search_venues(uuid, public.music_genre[], public.ambience, boolean, integer, public.crowd_age[])', 'execute'),
  'authenticated can search');

select * from finish();
rollback;
