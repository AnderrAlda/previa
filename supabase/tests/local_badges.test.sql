-- Locales con insignia: 20 nights out in a city make you a local there, whoever is looking, and a
-- local's score weighs double in venue_vibe.avg_score.
begin;
create extension if not exists pgtap with schema extensions;
select plan(10);

-- Cast: lola goes out in Madrid, mostly in private; tito goes out once; vera only looks.
insert into auth.users (id, email) values
  ('a1000000-0000-0000-0000-000000000001', 'lola@test.local'),
  ('a1000000-0000-0000-0000-000000000002', 'tito@test.local'),
  ('a1000000-0000-0000-0000-000000000003', 'vera@test.local');
insert into public.profiles (id, username, display_name, home_city_id)
select v.id::uuid, v.username, v.username, (select id from public.cities where name = 'Madrid')
from (values
  ('a1000000-0000-0000-0000-000000000001', 'lola'),
  ('a1000000-0000-0000-0000-000000000002', 'tito'),
  ('a1000000-0000-0000-0000-000000000003', 'vera')
) as v(id, username);

insert into public.venues (id, city_id, name, kind, visibility, created_by)
values ('a1000000-0000-0000-0000-0000000000f1', (select id from public.cities where name = 'Madrid'), 'Bar Test',
  'bar', 'public', 'a1000000-0000-0000-0000-000000000001');

-- n nights for a user in a city, days_from days ago and back, each with one check-in at Bar Test
-- (a Madrid venue: the check-in's city does not matter, the night's does).
create function pg_temp.nights(uid text, city text, n int, days_from int, vis text default 'public')
returns void language plpgsql as $$
declare
  v_night uuid;
begin
  for i in 0 .. n - 1 loop
    insert into public.nights (user_id, city_id, visibility, night_of)
    values (uid::uuid, (select id from public.cities where name = city), vis::public.visibility, current_date - days_from - i)
    returning id into v_night;
    insert into public.checkins (night_id, user_id, venue_id, position, photo_front, photo_back)
    values (v_night, uid::uuid, 'a1000000-0000-0000-0000-0000000000f1', 1, uid || '/' || v_night || '-f.jpg',
      uid || '/' || v_night || '-b.jpg');
  end loop;
end;
$$;

-- lola: 19 chosen-only nights and 1 public in Madrid (20), plus 3 in Barcelona, plus a Madrid night
-- with no check-in that does not count.
select pg_temp.nights('a1000000-0000-0000-0000-000000000001', 'Madrid', 19, 100, 'chosen');
select pg_temp.nights('a1000000-0000-0000-0000-000000000001', 'Madrid', 1, 10);
select pg_temp.nights('a1000000-0000-0000-0000-000000000001', 'Barcelona', 3, 200);
insert into public.nights (user_id, city_id, night_of)
values ('a1000000-0000-0000-0000-000000000001', (select id from public.cities where name = 'Madrid'), current_date - 300);
-- tito: 20 nights out, but 19 in Madrid and 1 in Barcelona: a local of neither.
select pg_temp.nights('a1000000-0000-0000-0000-000000000002', 'Madrid', 19, 100);
select pg_temp.nights('a1000000-0000-0000-0000-000000000002', 'Barcelona', 1, 300);

create function pg_temp.as_user(id text) returns void language sql as $$
  select set_config('role', 'authenticated', true), set_config('request.jwt.claims', json_build_object('sub', id)::text, true);
$$;

select pg_temp.as_user('a1000000-0000-0000-0000-000000000003');

select results_eq(
  $$ select u.username::text, c.name::text from public.local_badges(array[
       'a1000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000002',
       'a1000000-0000-0000-0000-000000000003']::uuid[]) b
     join public.profiles u on u.id = b.user_id join public.cities c on c.id = b.city_id $$,
  $$ values ('lola', 'Madrid') $$,
  'a stranger sees lola as a local of Madrid, counting the private nights she cannot see'
);
select is(
  (select count(*)::int from public.nights n where n.user_id = 'a1000000-0000-0000-0000-000000000001'
     and n.city_id = (select id from public.cities where name = 'Madrid')
     and exists (select 1 from public.checkins c where c.night_id = n.id)),
  1,
  'the stranger really sees only one of her 20 Madrid nights out'
);
select ok(public.is_local('a1000000-0000-0000-0000-000000000001', (select id from public.cities where name = 'Madrid')),
  'is_local: lola in Madrid');
select ok(not public.is_local('a1000000-0000-0000-0000-000000000001', (select id from public.cities where name = 'Barcelona')),
  'is_local: not lola in Barcelona, 3 nights');
select ok(not public.is_local('a1000000-0000-0000-0000-000000000002', (select id from public.cities where name = 'Madrid')),
  'is_local: not tito, 19 Madrid nights plus 1 elsewhere');

-- Ratings with known scores at Bar Test: lola (local) 10 on her public night, tito 4.
reset role;
insert into public.ratings (checkin_id, score, music, crowd_age, drink_cents, beer_cents, entry_cents,
  dress_code, door_ease, fills_at_hour, empties_at_hour, ambience)
select c.id, s.score, '{indie}', 'age_26_30', 600, 300, 0, 'casual', 'walk_in', 1, 5, 'talk'
from (values
  ('a1000000-0000-0000-0000-000000000001', 10),
  ('a1000000-0000-0000-0000-000000000002', 4)
) as s(uid, score)
join lateral (
  select c.id from public.checkins c join public.nights n on n.id = c.night_id
  where c.user_id = s.uid::uuid and n.visibility = 'public' order by n.night_of desc limit 1
) c on true;

select pg_temp.as_user('a1000000-0000-0000-0000-000000000003');
select is(
  (select avg_score from public.venue_vibe where venue_id = 'a1000000-0000-0000-0000-0000000000f1'),
  8.0,
  'the local counts twice: (10·2 + 4) / 3 = 8.0, not the plain 7.0'
);
select is(
  (select ratings_count from public.venue_vibe where venue_id = 'a1000000-0000-0000-0000-0000000000f1'),
  2,
  'ratings_count is still one per rating'
);

reset role;
select set_config('role', 'anon', true);
select throws_ok(
  $$ select * from public.local_badges(array['a1000000-0000-0000-0000-000000000001']::uuid[]) $$,
  '42501', null, 'anon cannot call local_badges'
);

reset role;
select pg_temp.as_user('a1000000-0000-0000-0000-000000000003');
select is(
  (select count(*)::int from public.local_badges(array[]::uuid[])),
  0,
  'no ids, no badges'
);
select is(
  (select count(*)::int from public.local_badges(
    array['a1000000-0000-0000-0000-000000000001'::uuid] || array_fill(gen_random_uuid(), array[100]))),
  0,
  'more than 100 ids answer nothing'
);

select * from finish();
rollback;
