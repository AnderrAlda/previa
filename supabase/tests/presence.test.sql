-- Presence: a check-in publishes a neighbourhood, friends read it for 6 hours, ghost mode hides it.
begin;
create extension if not exists pgtap with schema extensions;
select plan(22);

-- Expected values from the standard geohash algorithm, computed outside Postgres.
select is(public.geohash6(40.7128, -74.0060), 'dr5reg', 'geohash6 of New York');
select is(public.geohash6(-33.8688, 151.2093), 'r3gx2f', 'geohash6 of Sydney');
select is(public.geohash6(0, 0), 's00000', 'geohash6 of the origin');
select is(public.geohash6(40.4168, -3.7038), 'ezjmgt', 'geohash6 of Puerta del Sol');
select is(public.geohash6(40.4262, -3.7041), 'ezjmgx', 'geohash6 of Malasaña');

-- Cast: alice goes out; bob is her friend (mutual follow); eve follows her one-way; carol is a stranger.
insert into auth.users (id, email) values
  ('a0000000-0000-0000-0000-000000000001', 'alice@test.local'),
  ('b0000000-0000-0000-0000-000000000002', 'bob@test.local'),
  ('c0000000-0000-0000-0000-000000000003', 'carol@test.local'),
  ('e0000000-0000-0000-0000-000000000005', 'eve@test.local');
insert into public.profiles (id, username, display_name, home_city_id)
select v.id::uuid, v.username, v.display_name, (select id from public.cities where name = 'Madrid')
from (values
  ('a0000000-0000-0000-0000-000000000001', 'alice', 'Alice'),
  ('b0000000-0000-0000-0000-000000000002', 'bob', 'Bob'),
  ('c0000000-0000-0000-0000-000000000003', 'carol', 'Carol'),
  ('e0000000-0000-0000-0000-000000000005', 'eve', 'Eve')
) as v(id, username, display_name);
insert into public.follows (follower_id, followee_id) values
  ('a0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000002'),
  ('b0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001'),
  ('e0000000-0000-0000-0000-000000000005', 'a0000000-0000-0000-0000-000000000001');
insert into public.venues (id, city_id, name, kind, lat, lng) values
  ('e0000000-0000-0000-0000-000000000001', (select id from public.cities where name = 'Madrid'),
   'Bar Dos de Mayo', 'bar', 40.4262, -3.7041),
  ('e0000000-0000-0000-0000-000000000002', (select id from public.cities where name = 'Madrid'),
   'Fiesta Sin Mapa', 'party', null, null),
  ('e0000000-0000-0000-0000-000000000003', (select id from public.cities where name = 'Madrid'),
   'Venta del Cerro', 'bar', 40.6000, -3.7000);
insert into storage.objects (bucket_id, name)
select 'checkin-photos', 'a0000000-0000-0000-0000-000000000001/' || n || '-' || side || '.jpg'
from generate_series(1, 7) n cross join (values ('front'), ('back')) s(side);

create function pg_temp.check_in(n int, venue uuid) returns void language sql as $$
  select from public.check_in(('d0000000-0000-0000-0000-00000000000' || n)::uuid, venue,
    'a0000000-0000-0000-0000-000000000001/' || n || '-front.jpg',
    'a0000000-0000-0000-0000-000000000001/' || n || '-back.jpg');
$$;
create function pg_temp.alice_seen() returns table (cell text, city text, zone text) language sql as $$
  select p.cell, c.name, z.name from public.presence p
  join public.cities c on c.id = p.city_id left join public.zones z on z.id = p.zone_id
  where p.user_id = 'a0000000-0000-0000-0000-000000000001';
$$;
create function pg_temp.as_user(id text) returns void language sql as $$
  select set_config('role', 'authenticated', true), set_config('request.jwt.claims', json_build_object('sub', id)::text, true);
$$;

select pg_temp.as_user('a0000000-0000-0000-0000-000000000001');
select pg_temp.check_in(1, 'e0000000-0000-0000-0000-000000000001');
select results_eq('select * from pg_temp.alice_seen()', $$values ('ezjmgx', 'Madrid', 'Malasaña')$$,
  'a check-in at a located venue publishes its cell, city and nearest zone');
select pg_temp.check_in(2, 'e0000000-0000-0000-0000-000000000002');
select results_eq('select zone from pg_temp.alice_seen()', $$values ('Malasaña')$$,
  'a check-in at a venue without coordinates keeps the last presence');
select throws_ok(
  $$insert into public.presence (cell, city_id) values ('ezjmgt', (select id from public.cities where name = 'Madrid'))$$,
  '42501', null, 'nobody writes presence directly');

select pg_temp.as_user('b0000000-0000-0000-0000-000000000002');
select results_eq('select zone from pg_temp.alice_seen()', $$values ('Malasaña')$$,
  'a friend reads the zone');
select pg_temp.as_user('e0000000-0000-0000-0000-000000000005');
select is((select count(*)::int from public.presence), 0, 'a one-way follower reads nothing');
select pg_temp.as_user('c0000000-0000-0000-0000-000000000003');
select is((select count(*)::int from public.presence), 0, 'a stranger reads nothing');

select pg_temp.as_user('a0000000-0000-0000-0000-000000000001');
select pg_temp.check_in(3, (select id from public.venues where name = 'Vermut y Vinilo'));
select pg_temp.as_user('b0000000-0000-0000-0000-000000000002');
select results_eq('select cell, zone from pg_temp.alice_seen()', $$values ('ezjmgt', 'Sol')$$,
  'the next check-in moves the presence to the new venue');
select pg_temp.as_user('a0000000-0000-0000-0000-000000000001');
select pg_temp.check_in(7, 'e0000000-0000-0000-0000-000000000003');
select pg_temp.as_user('b0000000-0000-0000-0000-000000000002');
select results_eq('select city, zone from pg_temp.alice_seen()', $$values ('Madrid', null::text)$$,
  'a venue more than 3 km from every zone is labelled by its city');

select pg_temp.as_user('a0000000-0000-0000-0000-000000000001');
update public.profiles set ghost_mode = true where id = 'a0000000-0000-0000-0000-000000000001';
select pg_temp.as_user('b0000000-0000-0000-0000-000000000002');
select is((select count(*)::int from public.presence), 0, 'ghost mode hides presence from a friend');
reset role;
select is((select count(*)::int from public.presence), 0, 'turning ghost mode on deletes the row');

select pg_temp.as_user('a0000000-0000-0000-0000-000000000001');
select pg_temp.check_in(4, 'e0000000-0000-0000-0000-000000000001');
reset role;
select is((select count(*)::int from public.presence), 0, 'a check-in while ghosted publishes nothing');

select pg_temp.as_user('a0000000-0000-0000-0000-000000000001');
update public.profiles set ghost_mode = false where id = 'a0000000-0000-0000-0000-000000000001';
select pg_temp.as_user('b0000000-0000-0000-0000-000000000002');
select is((select count(*)::int from public.presence), 0, 'leaving ghost mode reveals nothing from while ghosted');

select pg_temp.as_user('a0000000-0000-0000-0000-000000000001');
select pg_temp.check_in(5, 'e0000000-0000-0000-0000-000000000001');
select pg_temp.as_user('b0000000-0000-0000-0000-000000000002');
select is((select count(*)::int from public.presence), 1, 'a fresh check-in after ghost mode shows again');

-- presence_touch stamps every write, so it is off while the row is backdated.
reset role;
alter table public.presence disable trigger presence_touch;
update public.presence set updated_at = now() - interval '5 hours 59 minutes';
select pg_temp.as_user('b0000000-0000-0000-0000-000000000002');
select is((select count(*)::int from public.presence), 1, 'a friend still reads presence at 5 h 59 min');

reset role;
update public.presence set updated_at = now() - interval '6 hours';
alter table public.presence enable trigger presence_touch;
select pg_temp.as_user('b0000000-0000-0000-0000-000000000002');
select is((select count(*)::int from public.presence), 0, 'a friend reads nothing at 6 h');
select pg_temp.as_user('a0000000-0000-0000-0000-000000000001');
select is((select count(*)::int from public.presence), 0, 'the owner reads nothing at 6 h either');

select pg_temp.check_in(6, (select id from public.venues where name = 'Vermut y Vinilo'));
select pg_temp.as_user('b0000000-0000-0000-0000-000000000002');
select results_eq('select zone from pg_temp.alice_seen()', $$values ('Sol')$$,
  'a check-in after expiry publishes over the stale row');

select * from finish();
rollback;
