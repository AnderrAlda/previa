-- Activity (#78): follows, reactions, comments, saved routes and badges land in the inbox of
-- whoever they are about, only they read it, nobody writes it by hand, and only what matters
-- (respecting the push setting) becomes a push.
begin;
create extension if not exists pgtap with schema extensions;
select plan(33);

-- Cast: bob owns a public night; alice acts on it; carol is a stranger.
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
insert into public.nights (id, user_id, city_id, night_of, visibility) values
  ('b1000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000002',
   (select id from public.cities where name = 'Madrid'), '2026-12-12', 'public');

create function pg_temp.as_user(id text) returns void language sql as $$
  select set_config('role', 'authenticated', true), set_config('request.jwt.claims', json_build_object('sub', id)::text, true);
$$;
create function pg_temp.as_admin() returns void language sql as $$
  select set_config('role', 'postgres', true);
$$;
create function pg_temp.kinds() returns text language sql as $$
  select coalesce(string_agg(kind::text, ',' order by kind), '') from public.activity
  where user_id = 'b0000000-0000-0000-0000-000000000002';
$$;

-- alice follows bob, reacts, changes the reaction, comments and saves the route.
select pg_temp.as_user('a0000000-0000-0000-0000-000000000001');
insert into public.follows (follower_id, followee_id)
  values ('a0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000002');
insert into public.night_reactions (night_id, reaction) values ('b1000000-0000-0000-0000-000000000002', 'fuego');
insert into public.night_reactions (night_id, reaction) values ('b1000000-0000-0000-0000-000000000002', 'brindis')
  on conflict (night_id, user_id) do update set reaction = excluded.reaction;
insert into public.night_comments (id, night_id, body)
  values ('e0000000-0000-0000-0000-000000000001', 'b1000000-0000-0000-0000-000000000002', 'qué ruta');
insert into public.route_saves (night_id) values ('b1000000-0000-0000-0000-000000000002');
select is((select count(*)::int from public.activity), 0, 'alice reads nothing of bob''s activity');
select throws_ok(
  $$insert into public.activity (user_id, kind, actor_id)
    values ('b0000000-0000-0000-0000-000000000002', 'follow', 'c0000000-0000-0000-0000-000000000003')$$,
  '42501', null, 'nobody writes activity by hand');
select throws_ok($$select public.activity_push_message(gen_random_uuid())$$, '42501', null,
  'clients cannot build push messages');

select pg_temp.as_user('b0000000-0000-0000-0000-000000000002');
select is(pg_temp.kinds(), 'follow,reaction,comment,route_save', 'bob sees each thing alice did, once');
select is((select reaction::text from public.activity where kind = 'reaction'), 'brindis',
  'a changed reaction updates its row');
select is((select count(*)::int from public.activity where read_at is null), 4, 'all of it unread');
select is((select actor_id::text from public.activity where kind = 'comment'), 'a0000000-0000-0000-0000-000000000001',
  'the actor is alice');
select is((select count(*)::int from public.activity where actor_id = 'b0000000-0000-0000-0000-000000000002'), 0,
  'nothing from bob himself');
select throws_ok($$update public.activity set read_at = now()$$, '42501', null, 'bob cannot update rows by hand');

-- Marking read takes ids, and only the caller's own rows change.
select pg_temp.as_admin();
create temp table bob_ids as
  select id, kind from public.activity where user_id = 'b0000000-0000-0000-0000-000000000002';
grant select on bob_ids to authenticated;
select pg_temp.as_user('c0000000-0000-0000-0000-000000000003');
select lives_ok($$select public.read_activity(array(select id from bob_ids))$$, 'carol passing bob''s ids');
select pg_temp.as_user('b0000000-0000-0000-0000-000000000002');
select is((select count(*)::int from public.activity where read_at is null), 4, 'carol cannot mark bob''s rows read');
select lives_ok($$select public.read_activity(array(select id from bob_ids where kind = 'follow'))$$,
  'bob marks what he saw read');
select is((select count(*)::int from public.activity where read_at is null), 3, 'only the rows he was shown');
select public.read_activity(array(select id from bob_ids));
select is((select count(*)::int from public.activity where read_at is null), 0, 'nothing unread after reading');

-- Bob acting on his own night writes nothing.
select pg_temp.as_user('b0000000-0000-0000-0000-000000000002');
insert into public.night_reactions (night_id, reaction) values ('b1000000-0000-0000-0000-000000000002', 'fuego');
insert into public.night_comments (night_id, body) values ('b1000000-0000-0000-0000-000000000002', 'gracias');
select is((select count(*)::int from public.activity), 4, 'your own reactions and comments are not activity');

-- Changing the reaction again brings it back, unread.
select pg_temp.as_user('a0000000-0000-0000-0000-000000000001');
update public.night_reactions set reaction = 'bailazo' where user_id = 'a0000000-0000-0000-0000-000000000001';
select pg_temp.as_user('b0000000-0000-0000-0000-000000000002');
select is((select reaction::text || ':' || (read_at is null)::text from public.activity where kind = 'reaction'),
  'bailazo:true', 'a changed reaction is unread again');

-- Undoing takes the activity back.
select pg_temp.as_user('a0000000-0000-0000-0000-000000000001');
delete from public.night_reactions where user_id = 'a0000000-0000-0000-0000-000000000001';
delete from public.night_comments where id = 'e0000000-0000-0000-0000-000000000001';
delete from public.route_saves where user_id = 'a0000000-0000-0000-0000-000000000001';
delete from public.follows where follower_id = 'a0000000-0000-0000-0000-000000000001';
select pg_temp.as_admin();
select is(pg_temp.kinds(), '', 'unfollow, unreact, a deleted comment and an unsaved route leave nothing');

-- Push messages: what matters, in the app's words; reactions never.
insert into public.follows (follower_id, followee_id)
  values ('a0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000002');
insert into public.night_reactions (night_id, user_id, reaction)
  values ('b1000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', 'fuego');
select is(
  (select public.activity_push_message(id) from public.activity where kind = 'follow'),
  jsonb_build_object('user_ids', jsonb_build_array('b0000000-0000-0000-0000-000000000002'),
    'title', '@alice', 'body', 'te sigue.', 'data', jsonb_build_object('url', '/activity')),
  'a follow pushes "@alice te sigue."');
select is((select public.activity_push_message(id) from public.activity where kind = 'reaction'), null,
  'reactions do not push');
select is(
  (select string_agg(kind::text, ',' order by kind) from public.activity_pushes
   where user_id = 'b0000000-0000-0000-0000-000000000002'),
  'follow,comment,route_save', 'inserting activity goes through the push path, reactions excepted');
select is((select public.claim_activity_push(id) from public.activity where kind = 'follow'), null,
  'following again within 10 minutes does not push again');
update public.activity_pushes set sent_at = now() - interval '11 minutes'
  where user_id = 'b0000000-0000-0000-0000-000000000002' and kind = 'follow';
select is((select public.claim_activity_push(id)->>'body' from public.activity where kind = 'follow'), 'te sigue.',
  'after 10 minutes it pushes again');
insert into public.push_settings (user_id, activity) values ('b0000000-0000-0000-0000-000000000002', false);
select is((select public.activity_push_message(id) from public.activity where kind = 'follow'), null,
  'no push when activity pushes are off');

-- Push settings are private.
select pg_temp.as_user('a0000000-0000-0000-0000-000000000001');
select is((select count(*)::int from public.push_settings), 0, 'alice cannot read bob''s push settings');
select throws_ok(
  $$insert into public.push_settings (user_id, activity) values ('b0000000-0000-0000-0000-000000000002', true)$$,
  '42501', null, 'nor write them');
select lives_ok($$insert into public.push_settings (activity) values (false)$$, 'alice sets her own');
select pg_temp.as_user('b0000000-0000-0000-0000-000000000002');
select lives_ok($$update public.push_settings set activity = true$$, 'bob turns his back on');
select pg_temp.as_admin();
select is((select string_agg(activity::text, ',' order by user_id) from public.push_settings), 'false,true',
  'each changed only their own');

-- Badges: the check-in of the 20th night in a city unlocks it, once, with its own push.
insert into public.nights (id, user_id, city_id, night_of)
select ('c1000000-0000-0000-0000-' || lpad(i::text, 12, '0'))::uuid, 'c0000000-0000-0000-0000-000000000003',
  (select id from public.cities where name = 'Madrid'), date '2026-01-01' + i
from generate_series(1, 21) i;
insert into public.venues (id, city_id, name, kind) values
  ('e1000000-0000-0000-0000-000000000001', (select id from public.cities where name = 'Madrid'), 'Bar Uno', 'bar');
create function pg_temp.check_in(i int) returns void language sql as $$
  insert into public.checkins (night_id, user_id, venue_id, position, photo_front, photo_back)
  values (('c1000000-0000-0000-0000-' || lpad(i::text, 12, '0'))::uuid, 'c0000000-0000-0000-0000-000000000003',
    'e1000000-0000-0000-0000-000000000001', 1,
    'c0000000-0000-0000-0000-000000000003/' || i || 'f.jpg', 'c0000000-0000-0000-0000-000000000003/' || i || 'b.jpg');
$$;
select pg_temp.check_in(i) from generate_series(1, 19) i;
select is((select count(*)::int from public.activity where kind = 'badge'
  and user_id = 'c0000000-0000-0000-0000-000000000003'), 0, 'no badge at 19 nights');
select pg_temp.check_in(20);
select is((select count(*)::int from public.activity where kind = 'badge'
  and user_id = 'c0000000-0000-0000-0000-000000000003'), 1, 'the 20th night unlocks the badge');
select pg_temp.check_in(21);
select is((select count(*)::int from public.activity where kind = 'badge'
  and user_id = 'c0000000-0000-0000-0000-000000000003'), 1, 'only once');
select is(
  (select public.activity_push_message(id)->>'body' from public.activity where kind = 'badge'
    and user_id = 'c0000000-0000-0000-0000-000000000003'),
  'ya eres local de Madrid.', 'the badge push names the city');

-- Deleting an account takes its activity with it.
delete from auth.users where id = 'b0000000-0000-0000-0000-000000000002';
select is((select count(*)::int from public.activity where user_id = 'b0000000-0000-0000-0000-000000000002'), 0,
  'a deleted account leaves no activity');

select * from finish();
rollback;
