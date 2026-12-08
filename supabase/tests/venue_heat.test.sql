-- venue_heat: everyone who checked in during the last 3 hours counts, private nights too, but only the number
-- leaves Postgres and only for venues the viewer can see.
begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

-- Cast: owen and pia go out; vera is a stranger who follows nobody; fede follows owen.
insert into auth.users (id, email) values
  ('a0000000-0000-0000-0000-000000000001', 'owen@test.local'),
  ('b0000000-0000-0000-0000-000000000002', 'pia@test.local'),
  ('c0000000-0000-0000-0000-000000000003', 'vera@test.local'),
  ('d0000000-0000-0000-0000-000000000004', 'fede@test.local');
insert into public.profiles (id, username, display_name, home_city_id)
select v.id::uuid, v.username, v.display_name, (select id from public.cities where name = 'Madrid')
from (values
  ('a0000000-0000-0000-0000-000000000001', 'owen', 'Owen'),
  ('b0000000-0000-0000-0000-000000000002', 'pia', 'Pia'),
  ('c0000000-0000-0000-0000-000000000003', 'vera', 'Vera'),
  ('d0000000-0000-0000-0000-000000000004', 'fede', 'Fede')
) as v(id, username, display_name);
insert into public.follows (follower_id, followee_id)
values ('d0000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000001');

-- A public venue and owen's followers-only one.
insert into public.venues (id, city_id, name, kind, visibility, created_by) values
  ('e0000000-0000-0000-0000-00000000000a', (select id from public.cities where name = 'Madrid'),
   'Bar Abierto', 'bar', 'public', 'a0000000-0000-0000-0000-000000000001'),
  ('e0000000-0000-0000-0000-00000000000b', (select id from public.cities where name = 'Madrid'),
   'Sótano de Owen', 'party', 'followers', 'a0000000-0000-0000-0000-000000000001');

-- Owen's and fede's nights are for followers, pia's for her chosen audience: vera can see none.
insert into public.nights (id, user_id, city_id, visibility) values
  ('10000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001',
   (select id from public.cities where name = 'Madrid'), 'followers'),
  ('10000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000002',
   (select id from public.cities where name = 'Madrid'), 'chosen'),
  ('10000000-0000-0000-0000-000000000004', 'd0000000-0000-0000-0000-000000000004',
   (select id from public.cities where name = 'Madrid'), 'followers');
insert into public.checkins (night_id, user_id, venue_id, position, photo_front, photo_back, created_at)
values
  ('10000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001',
   'e0000000-0000-0000-0000-00000000000a', 1, 'a0000000-0000-0000-0000-000000000001/1f.jpg', 'a0000000-0000-0000-0000-000000000001/1b.jpg', now() - interval '10 minutes'),
  -- Owen again at the same venue: still one person there.
  ('10000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001',
   'e0000000-0000-0000-0000-00000000000a', 3, 'a0000000-0000-0000-0000-000000000001/3f.jpg', 'a0000000-0000-0000-0000-000000000001/3b.jpg', now() - interval '1 minute'),
  -- Dated in the future by a crafted client: never counts.
  ('10000000-0000-0000-0000-000000000004', 'd0000000-0000-0000-0000-000000000004',
   'e0000000-0000-0000-0000-00000000000a', 1, 'd0000000-0000-0000-0000-000000000004/1f.jpg', 'd0000000-0000-0000-0000-000000000004/1b.jpg', now() + interval '1 hour'),
  ('10000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000002',
   'e0000000-0000-0000-0000-00000000000a', 1, 'b0000000-0000-0000-0000-000000000002/1f.jpg', 'b0000000-0000-0000-0000-000000000002/1b.jpg', now() - interval '2 hours'),
  -- Too old to count.
  ('10000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000002',
   'e0000000-0000-0000-0000-00000000000a', 2, 'b0000000-0000-0000-0000-000000000002/2f.jpg', 'b0000000-0000-0000-0000-000000000002/2b.jpg', now() - interval '4 hours'),
  ('10000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001',
   'e0000000-0000-0000-0000-00000000000b', 2, 'a0000000-0000-0000-0000-000000000001/2f.jpg', 'a0000000-0000-0000-0000-000000000001/2b.jpg', now() - interval '5 minutes');

create function pg_temp.as_user(id text) returns void language sql as $$
  select set_config('role', 'authenticated', true), set_config('request.jwt.claims', json_build_object('sub', id)::text, true);
$$;

select pg_temp.as_user('c0000000-0000-0000-0000-000000000003');
select is((select count(*)::int from public.checkins where venue_id = 'e0000000-0000-0000-0000-00000000000a'), 0,
  'the stranger cannot see any of the check-ins at the public venue');
select results_eq(
  $$select venue_id, people_3h from public.venue_heat(
      array['e0000000-0000-0000-0000-00000000000a', 'e0000000-0000-0000-0000-00000000000b']::uuid[])$$,
  $$values ('e0000000-0000-0000-0000-00000000000a'::uuid, 2)$$,
  'a stranger gets how many people checked in at the public venue in the last 3 hours, private nights included, and nothing for the hidden venue');
select is((select count(*)::int from public.venue_heat(array[gen_random_uuid()])), 0,
  'a venue with no recent check-ins has no row');
select is((select count(*)::int from public.venue_heat(
    array['e0000000-0000-0000-0000-00000000000a'::uuid] || array(select gen_random_uuid() from generate_series(1, 100)))), 0,
  'more than 100 venues at once returns nothing');

select pg_temp.as_user('d0000000-0000-0000-0000-000000000004');
select results_eq(
  $$select venue_id, people_3h from public.venue_heat(
      array['e0000000-0000-0000-0000-00000000000a', 'e0000000-0000-0000-0000-00000000000b']::uuid[]) order by 1$$,
  $$values ('e0000000-0000-0000-0000-00000000000a'::uuid, 2), ('e0000000-0000-0000-0000-00000000000b'::uuid, 1)$$,
  'a follower also gets the heat of the followers venue');

select set_config('request.jwt.claims', '{}', true);
select is((select count(*)::int from public.venue_heat(array['e0000000-0000-0000-0000-00000000000a'::uuid])), 0,
  'without a signed-in user it returns nothing');

reset role;
select ok(not has_function_privilege('anon', 'public.venue_heat(uuid[])', 'execute'), 'anon cannot call venue_heat');
select is(pg_get_function_result('public.venue_heat(uuid[])'::regprocedure),
  'TABLE(venue_id uuid, people_3h integer)', 'only the venue and the number leave Postgres');

select * from finish();
rollback;
