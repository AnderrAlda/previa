-- Account deletion (#62): the caller's rows and photos go, nobody else's do.
begin;
create extension if not exists pgtap with schema extensions;
select plan(25);

insert into auth.users (id, email) values
  ('a0000000-0000-0000-0000-000000000001', 'alice@test.local'),
  ('b0000000-0000-0000-0000-000000000002', 'bob@test.local'),
  ('c0000000-0000-0000-0000-000000000003', 'carol@test.local');
insert into public.profiles (id, username, display_name, home_city_id)
select u.id, u.username, u.username, (select id from public.cities where name = 'Bilbao')
from (values ('a0000000-0000-0000-0000-000000000001'::uuid, 'alice'),
             ('b0000000-0000-0000-0000-000000000002'::uuid, 'bob'),
             ('c0000000-0000-0000-0000-000000000003'::uuid, 'carol')) as u (id, username);

-- Alice touches everything a user can own or be named in.
insert into public.venues (id, city_id, name, kind, visibility, created_by) values
  ('e0000000-0000-0000-0000-000000000001', (select id from public.cities where name = 'Bilbao'), 'Su Bar', 'bar', 'public', 'a0000000-0000-0000-0000-000000000001'),
  ('e0000000-0000-0000-0000-000000000002', (select id from public.cities where name = 'Bilbao'), 'Su Secreto', 'bar', 'followers', 'a0000000-0000-0000-0000-000000000001');
insert into public.nights (id, user_id, city_id) values
  ('10000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', (select id from public.cities where name = 'Bilbao')),
  ('10000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000002', (select id from public.cities where name = 'Bilbao'));
insert into public.night_companions (night_id, user_id) values
  ('10000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001');
insert into public.checkins (id, night_id, user_id, venue_id, position, photo_front, photo_back) values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001',
   'e0000000-0000-0000-0000-000000000001', 1,
   'a0000000-0000-0000-0000-000000000001/1-front.jpg', 'a0000000-0000-0000-0000-000000000001/1-back.jpg'),
  -- Bob, her follower, has a stop at her secret venue.
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000002',
   'e0000000-0000-0000-0000-000000000002', 1,
   'b0000000-0000-0000-0000-000000000002/9-front.jpg', 'b0000000-0000-0000-0000-000000000002/9-back.jpg');
insert into public.ratings (checkin_id, score, music, crowd_age, drink_cents, beer_cents, entry_cents,
                            dress_code, door_ease, fills_at_hour, empties_at_hour, ambience) values
  ('20000000-0000-0000-0000-000000000001', 9, '{techno}', 'age_22_25', 900, 400, 0,
   'none', 'guest_list', 2, 6, 'lose_yourself');
insert into public.follows (follower_id, followee_id) values
  ('a0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000002'),
  ('b0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001');
insert into public.audience_members (owner_id, member_id) values
  ('a0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000002'),
  ('b0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001');
insert into public.lists (id, user_id, title) values
  ('30000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'mi lista');
insert into public.route_saves (user_id, night_id) values
  ('a0000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000002');
insert into public.push_tokens (token, user_id, platform) values
  ('ExponentPushToken[alice]', 'a0000000-0000-0000-0000-000000000001', 'ios'),
  ('ExponentPushToken[bob]', 'b0000000-0000-0000-0000-000000000002', 'ios');
insert into storage.objects (bucket_id, name) values
  ('checkin-photos', 'a0000000-0000-0000-0000-000000000001/1-front.jpg'),
  ('checkin-photos', 'a0000000-0000-0000-0000-000000000001/1-back.jpg'),
  ('checkin-photos', 'b0000000-0000-0000-0000-000000000002/9-front.jpg');

set local role anon;
select throws_ok($$select public.delete_account()$$, '42501', null, 'anon cannot call the function');

set local role authenticated;
set local request.jwt.claims to '';
select throws_ok($$select public.delete_account()$$, '28000', 'not authenticated',
  'a call without a user is rejected');

set local request.jwt.claims to '{"sub": "a0000000-0000-0000-0000-000000000001"}';
select throws_ok($$select public.delete_account()$$, '23514', 'photos_remaining',
  'the account is not deleted while its photos remain');
select isnt_empty($$select 1 from public.profiles where id = 'a0000000-0000-0000-0000-000000000001'$$,
  'a refused deletion leaves the profile in place');

-- What the app does through the Storage API (which sets this flag to get past
-- storage.protect_delete); the bucket policy limits it to her folder.
set local storage.allow_delete_query to 'true';
delete from storage.objects where bucket_id = 'checkin-photos';
reset role;
select is((select count(*)::int from storage.objects where name like 'b0000000-0000-0000-0000-000000000002/%'), 1,
  'removing photos as alice does not touch bob''s');

-- Carol deletes her account: nobody else's goes with it.
set local role authenticated;
set local request.jwt.claims to '{"sub": "c0000000-0000-0000-0000-000000000003"}';
select lives_ok($$select public.delete_account()$$, 'a user without photos deletes their account');
reset role;
select is((select count(*)::int from auth.users where id in (
  'a0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000002')), 2,
  'deleting carol leaves alice and bob');
select is_empty($$select 1 from auth.users where id = 'c0000000-0000-0000-0000-000000000003'$$,
  'carol is gone from auth.users');

set local role authenticated;
set local request.jwt.claims to '{"sub": "a0000000-0000-0000-0000-000000000001"}';
select lives_ok($$select public.delete_account()$$, 'alice deletes her account once her photos are gone');
reset role;

select is_empty($$select 1 from auth.users where id = 'a0000000-0000-0000-0000-000000000001'$$, 'no auth user');
select is_empty($$select 1 from public.profiles where id = 'a0000000-0000-0000-0000-000000000001'$$, 'no profile');
select is_empty($$select 1 from public.nights where user_id = 'a0000000-0000-0000-0000-000000000001'$$, 'no nights');
select is_empty($$select 1 from public.checkins where user_id = 'a0000000-0000-0000-0000-000000000001'$$, 'no check-ins');
select is_empty($$select 1 from public.ratings where checkin_id = '20000000-0000-0000-0000-000000000001'$$, 'no ratings');
select is_empty($$select 1 from public.follows where 'a0000000-0000-0000-0000-000000000001' in (follower_id, followee_id)$$,
  'no follows either way');
select is_empty($$select 1 from public.audience_members where 'a0000000-0000-0000-0000-000000000001' in (owner_id, member_id)$$,
  'no audience either way');
select is_empty($$select 1 from public.night_companions where user_id = 'a0000000-0000-0000-0000-000000000001'$$,
  'no longer named in someone else''s night');
select is_empty($$select 1 from public.lists where user_id = 'a0000000-0000-0000-0000-000000000001'
                  union all select 1 from public.route_saves where user_id = 'a0000000-0000-0000-0000-000000000001'$$,
  'no lists or saved routes');
select is_empty($$select 1 from public.push_tokens where user_id = 'a0000000-0000-0000-0000-000000000001'$$, 'no push tokens');
select is_empty($$select 1 from storage.objects where name like 'a0000000-0000-0000-0000-000000000001/%'$$, 'no photos');
select results_eq(
  $$select id, created_by from public.venues where id in ('e0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000002')$$,
  $$values ('e0000000-0000-0000-0000-000000000001'::uuid, null::uuid)$$,
  'her secret venue is gone and her public one stays without an author');
-- Secret venues die with their owner (schema migration), and so do other people's stops there.
select is_empty($$select 1 from public.checkins where id = '20000000-0000-0000-0000-000000000002'$$,
  'bob''s stop at her secret venue goes with the venue');
select results_eq(
  $$select (select count(*) from public.nights where user_id = 'b0000000-0000-0000-0000-000000000002')::int,
           (select count(*) from public.push_tokens where user_id = 'b0000000-0000-0000-0000-000000000002')::int$$,
  $$values (1, 1)$$,
  'bob keeps his night and his token');

-- #65: an access token outlives the account by up to an hour; it must not upload
-- into the dead user's folder, where nothing would ever clean it up.
set local role authenticated;
set local request.jwt.claims to '{"sub": "a0000000-0000-0000-0000-000000000001"}';
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('checkin-photos', 'a0000000-0000-0000-0000-000000000001/late.jpg')$$,
  '42501', null, 'a deleted user''s token cannot upload a photo');
set local request.jwt.claims to '{"sub": "b0000000-0000-0000-0000-000000000002"}';
select lives_ok(
  $$insert into storage.objects (bucket_id, name) values ('checkin-photos', 'b0000000-0000-0000-0000-000000000002/new.jpg')$$,
  'a user with a profile can still upload to their folder');
reset role;

select * from finish();
rollback;
