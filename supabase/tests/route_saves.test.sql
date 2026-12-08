-- Saved routes: you save a night you can see, nobody else sees your saves, and the route only shows the stops you can see.
begin;
create extension if not exists pgtap with schema extensions;
select plan(9);

-- Cast: alice saves bob's route; bob's 2nd of 3 stops is at carol's followers-only venue, and alice does not follow carol.
insert into auth.users (id, email) values
  ('a0000000-0000-0000-0000-000000000001', 'alice@test.local'),
  ('b0000000-0000-0000-0000-000000000002', 'bob@test.local'),
  ('c0000000-0000-0000-0000-000000000003', 'carol@test.local');
insert into public.profiles (id, username, display_name, home_city_id)
select v.id::uuid, v.username, v.display_name, (select id from public.cities where name = 'Madrid')
from (values
  ('a0000000-0000-0000-0000-000000000001', 'alice', 'Alice'),
  ('b0000000-0000-0000-0000-000000000002', 'bob', 'Bob'),
  ('c0000000-0000-0000-0000-000000000003', 'carol', 'Carol')
) as v(id, username, display_name);
insert into public.follows (follower_id, followee_id)
values ('b0000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000003');
insert into public.venues (id, city_id, name, kind, lat, lng)
values ('f1000000-0000-0000-0000-000000000001', (select id from public.cities where name = 'Madrid'), 'Bar Uno', 'bar', 40.4262, -3.7041);
insert into public.venues (id, city_id, name, kind, lat, lng, visibility, created_by)
values ('f1000000-0000-0000-0000-000000000002', (select id from public.cities where name = 'Madrid'), 'Bar Secreto', 'bar',
  40.4262, -3.7041, 'followers', 'c0000000-0000-0000-0000-000000000003');
insert into public.nights (id, user_id, city_id, night_of, visibility)
select v.id::uuid, 'b0000000-0000-0000-0000-000000000002', (select id from public.cities where name = 'Madrid'), v.night_of::date,
  v.vis::public.visibility
from (values
  ('b1000000-0000-0000-0000-000000000001', '2026-12-04', 'public'),
  ('b1000000-0000-0000-0000-000000000002', '2026-12-05', 'followers')
) as v(id, night_of, vis);
insert into public.checkins (id, night_id, user_id, venue_id, position, photo_front, photo_back)
select v.id::uuid, 'b1000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000002', v.venue::uuid, v.pos,
  'b0000000-0000-0000-0000-000000000002/' || v.id || '-f.jpg', 'b0000000-0000-0000-0000-000000000002/' || v.id || '-b.jpg'
from (values
  ('b2000000-0000-0000-0000-000000000001', 'f1000000-0000-0000-0000-000000000001', 1),
  ('b2000000-0000-0000-0000-000000000002', 'f1000000-0000-0000-0000-000000000002', 2),
  ('b2000000-0000-0000-0000-000000000003', 'f1000000-0000-0000-0000-000000000001', 3)
) as v(id, venue, pos);

create function pg_temp.as_user(id text) returns void language sql as $$
  select set_config('role', 'authenticated', true), set_config('request.jwt.claims', json_build_object('sub', id)::text, true);
$$;

select pg_temp.as_user('a0000000-0000-0000-0000-000000000001');
select lives_ok(
  $$insert into public.route_saves (night_id) values ('b1000000-0000-0000-0000-000000000001')$$,
  'you can save a public night that is not yours');
select throws_ok(
  $$insert into public.route_saves (night_id) values ('b1000000-0000-0000-0000-000000000002')$$,
  '42501', null, 'you cannot save a night you cannot see');
select throws_ok(
  $$insert into public.route_saves (user_id, night_id)
    values ('c0000000-0000-0000-0000-000000000003', 'b1000000-0000-0000-0000-000000000001')$$,
  '42501', null, 'you cannot save a route in someone else''s name');
select throws_ok(
  $$insert into public.route_saves (night_id) values ('b1000000-0000-0000-0000-000000000001')$$,
  '23505', null, 'saving the same route twice is a conflict, not a second row');
select results_eq(
  $$select c.position from public.route_saves s join public.checkins c on c.night_id = s.night_id order by c.position$$,
  $$values (1::smallint), (3::smallint)$$,
  'the saved route leaves out the stop in the middle at a venue you cannot see');

-- Neither bob, the owner of the night, nor carol see alice's save.
select pg_temp.as_user('b0000000-0000-0000-0000-000000000002');
select is((select count(*) from public.route_saves)::int, 0, 'the night''s owner does not see who saved it');
select is((select count(*) from public.checkins where night_id = 'b1000000-0000-0000-0000-000000000001')::int, 3,
  'the owner still sees the whole route');
select pg_temp.as_user('c0000000-0000-0000-0000-000000000003');
select is((select count(*) from public.route_saves)::int, 0, 'nobody else sees your saves');

select pg_temp.as_user('a0000000-0000-0000-0000-000000000001');
delete from public.route_saves where night_id = 'b1000000-0000-0000-0000-000000000001';
select is((select count(*) from public.route_saves)::int, 0, 'you can forget a saved route');

select * from finish();
rollback;
