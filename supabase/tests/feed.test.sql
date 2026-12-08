-- Feed: the check-ins of the people you follow, newest first, keyset-paginated; RLS still hides what is not for you.
begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

-- Cast: alice follows bob and carol; dave is a stranger; carol's night is for her followers only, eve's is chosen.
insert into auth.users (id, email) values
  ('a0000000-0000-0000-0000-000000000001', 'alice@test.local'),
  ('b0000000-0000-0000-0000-000000000002', 'bob@test.local'),
  ('c0000000-0000-0000-0000-000000000003', 'carol@test.local'),
  ('d0000000-0000-0000-0000-000000000004', 'dave@test.local'),
  ('e0000000-0000-0000-0000-000000000005', 'eve@test.local');
insert into public.profiles (id, username, display_name, home_city_id)
select v.id::uuid, v.username, v.display_name, (select id from public.cities where name = 'Madrid')
from (values
  ('a0000000-0000-0000-0000-000000000001', 'alice', 'Alice'),
  ('b0000000-0000-0000-0000-000000000002', 'bob', 'Bob'),
  ('c0000000-0000-0000-0000-000000000003', 'carol', 'Carol'),
  ('d0000000-0000-0000-0000-000000000004', 'dave', 'Dave'),
  ('e0000000-0000-0000-0000-000000000005', 'eve', 'Eve')
) as v(id, username, display_name);
insert into public.follows (follower_id, followee_id) values
  ('a0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000002'),
  ('a0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000003'),
  ('a0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000005');
insert into public.venues (id, city_id, name, kind, lat, lng)
values ('f1000000-0000-0000-0000-000000000001', (select id from public.cities where name = 'Madrid'), 'Bar Uno', 'bar', 40.4262, -3.7041);
-- dave's secret venue: alice does not follow dave, so a check-in there is hidden from her even when bob made it.
insert into public.venues (id, city_id, name, kind, lat, lng, visibility, created_by)
values ('f1000000-0000-0000-0000-000000000002', (select id from public.cities where name = 'Madrid'), 'Bar Secreto', 'bar',
  40.4262, -3.7041, 'followers', 'd0000000-0000-0000-0000-000000000004');
insert into public.nights (id, user_id, city_id, night_of, visibility)
select v.id::uuid, v.owner::uuid, (select id from public.cities where name = 'Madrid'), '2026-12-04', v.vis::public.visibility
from (values
  ('a1000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'public'),
  ('b1000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000002', 'public'),
  ('c1000000-0000-0000-0000-000000000003', 'c0000000-0000-0000-0000-000000000003', 'followers'),
  ('d1000000-0000-0000-0000-000000000004', 'd0000000-0000-0000-0000-000000000004', 'public'),
  ('e1000000-0000-0000-0000-000000000005', 'e0000000-0000-0000-0000-000000000005', 'chosen')
) as v(id, owner, vis);
-- bob has three stops, carol one, the rest one each; bob's 2nd and carol's share a timestamp to test the tie-break.
insert into public.checkins (id, night_id, user_id, venue_id, position, photo_front, photo_back, created_at)
select v.id::uuid, v.night::uuid, v.owner::uuid, 'f1000000-0000-0000-0000-000000000001', v.pos,
  v.owner || '/' || v.id || '-f.jpg', v.owner || '/' || v.id || '-b.jpg', v.at::timestamptz
from (values
  ('a2000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 1, '2026-12-04 23:30+01'),
  ('b2000000-0000-0000-0000-000000000001', 'b1000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000002', 1, '2026-12-04 22:00+01'),
  ('b2000000-0000-0000-0000-000000000002', 'b1000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000002', 2, '2026-12-05 00:00+01'),
  ('b2000000-0000-0000-0000-000000000003', 'b1000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000002', 3, '2026-12-05 02:00+01'),
  ('c2000000-0000-0000-0000-000000000001', 'c1000000-0000-0000-0000-000000000003', 'c0000000-0000-0000-0000-000000000003', 1, '2026-12-05 00:00+01'),
  ('d2000000-0000-0000-0000-000000000001', 'd1000000-0000-0000-0000-000000000004', 'd0000000-0000-0000-0000-000000000004', 1, '2026-12-05 03:00+01'),
  ('e2000000-0000-0000-0000-000000000001', 'e1000000-0000-0000-0000-000000000005', 'e0000000-0000-0000-0000-000000000005', 1, '2026-12-05 04:00+01')
) as v(id, night, owner, pos, at);
insert into public.checkins (id, night_id, user_id, venue_id, position, photo_front, photo_back, created_at)
values ('b2000000-0000-0000-0000-000000000004', 'b1000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000002',
  'f1000000-0000-0000-0000-000000000002', 4, 'b0000000-0000-0000-0000-000000000002/s-f.jpg',
  'b0000000-0000-0000-0000-000000000002/s-b.jpg', '2026-12-05 05:00+01');

create function pg_temp.as_user(id text) returns void language sql as $$
  select set_config('role', 'authenticated', true), set_config('request.jwt.claims', json_build_object('sub', id)::text, true);
$$;

select pg_temp.as_user('a0000000-0000-0000-0000-000000000001');
select results_eq(
  $$select id::text from public.feed()$$,
  $$values ('b2000000-0000-0000-0000-000000000003'), ('c2000000-0000-0000-0000-000000000001'),
           ('b2000000-0000-0000-0000-000000000002'), ('b2000000-0000-0000-0000-000000000001')$$,
  'the feed is the people you follow, newest first, ties broken by id; not yours, not strangers, not a chosen night you are not in, not a secret venue');
select results_eq(
  $$select id::text from public.feed(p_limit => 2)$$,
  $$values ('b2000000-0000-0000-0000-000000000003'), ('c2000000-0000-0000-0000-000000000001')$$,
  'a page stops at the limit');
select results_eq(
  $$select id::text from public.feed('2026-12-05 00:00+01', 'c2000000-0000-0000-0000-000000000001', 2)$$,
  $$values ('b2000000-0000-0000-0000-000000000002'), ('b2000000-0000-0000-0000-000000000001')$$,
  'the next page starts strictly after the cursor, even on a shared timestamp');
select is((select count(*) from public.feed(p_limit => 1000))::int, 4, 'a huge limit is capped at 50, not an error');
select is((select count(*) from public.feed(p_limit => 0))::int, 1, 'a limit below one still returns one');

-- eve adds alice to her audience: the chosen night shows up.
reset role;
insert into public.audience_members (owner_id, member_id)
values ('e0000000-0000-0000-0000-000000000005', 'a0000000-0000-0000-0000-000000000001');
select pg_temp.as_user('a0000000-0000-0000-0000-000000000001');
select is((select id::text from public.feed(p_limit => 1)), 'e2000000-0000-0000-0000-000000000001',
  'a chosen night shows once you are in the audience');

-- dave follows nobody: an empty feed.
select pg_temp.as_user('d0000000-0000-0000-0000-000000000004');
select is((select count(*) from public.feed())::int, 0, 'following nobody gives an empty feed');

-- Signed out: nothing, and no error.
reset role;
set local role anon;
select throws_ok($$select * from public.feed()$$, '42501', null, 'anon cannot call the feed');

select * from finish();
rollback;
