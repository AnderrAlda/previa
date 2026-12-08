-- Diary: the owner names friends as company and writes the review; nobody else touches the night.
begin;
create extension if not exists pgtap with schema extensions;
select plan(10);

-- Cast: alice owns the night; bob is her friend (mutual follow); eve follows her one-way; carol is a stranger.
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
  ('a0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000005');
insert into public.nights (id, user_id, city_id, night_of) values
  ('a1000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001',
   (select id from public.cities where name = 'Madrid'), '2026-12-04'),
  ('c1000000-0000-0000-0000-000000000003', 'c0000000-0000-0000-0000-000000000003',
   (select id from public.cities where name = 'Madrid'), '2026-12-04');

create function pg_temp.as_user(id text) returns void language sql as $$
  select set_config('role', 'authenticated', true), set_config('request.jwt.claims', json_build_object('sub', id)::text, true);
$$;
create function pg_temp.add(night text, companion text) returns void language sql as $$
  insert into public.night_companions (night_id, user_id) values (night::uuid, companion::uuid);
$$;

select pg_temp.as_user('a0000000-0000-0000-0000-000000000001');
select lives_ok($$select pg_temp.add('a1000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000002')$$,
  'the owner names a friend');
select throws_ok($$select pg_temp.add('a1000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000005')$$,
  '42501', null, 'someone the owner only follows one-way cannot be named');
select throws_ok($$select pg_temp.add('a1000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000003')$$,
  '42501', null, 'a stranger cannot be named');
select throws_ok($$select pg_temp.add('a1000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001')$$,
  '42501', null, 'the owner cannot name themselves');
update public.nights set review = 'larga y buena' where id = 'a1000000-0000-0000-0000-000000000001';
select is((select review from public.nights where id = 'a1000000-0000-0000-0000-000000000001'), 'larga y buena',
  'the owner writes the review of the night');

select pg_temp.as_user('b0000000-0000-0000-0000-000000000002');
select throws_ok($$select pg_temp.add('c1000000-0000-0000-0000-000000000003', 'b0000000-0000-0000-0000-000000000002')$$,
  '42501', null, 'nobody adds themselves to someone else''s night');
update public.nights set review = 'mía' where id = 'a1000000-0000-0000-0000-000000000001';
select pg_temp.as_user('e0000000-0000-0000-0000-000000000005');
delete from public.night_companions where night_id = 'a1000000-0000-0000-0000-000000000001';

select pg_temp.as_user('a0000000-0000-0000-0000-000000000001');
select is((select review from public.nights where id = 'a1000000-0000-0000-0000-000000000001'), 'larga y buena',
  'a friend cannot rewrite the review');
select is((select count(*)::int from public.night_companions), 1, 'someone else cannot remove the company list');
delete from public.night_companions where night_id = 'a1000000-0000-0000-0000-000000000001';
select is((select count(*)::int from public.night_companions), 0, 'the owner removes a companion');

select pg_temp.add('a1000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000002');
select pg_temp.as_user('b0000000-0000-0000-0000-000000000002');
delete from public.night_companions where user_id = 'b0000000-0000-0000-0000-000000000002';
select pg_temp.as_user('a0000000-0000-0000-0000-000000000001');
select is((select count(*)::int from public.night_companions), 0, 'a companion takes themselves off the night');

select * from finish();
rollback;
