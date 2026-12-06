-- Push tokens: a well-formed token only, registered to whoever is signed in on the device.
begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

insert into auth.users (id, email) values
  ('a0000000-0000-0000-0000-000000000001', 'alice@test.local'),
  ('b0000000-0000-0000-0000-000000000002', 'bob@test.local');
insert into public.profiles (id, username, display_name, home_city_id) values
  ('a0000000-0000-0000-0000-000000000001', 'alice', 'Alice', (select id from public.cities where name = 'Bilbao')),
  ('b0000000-0000-0000-0000-000000000002', 'bob', 'Bob', (select id from public.cities where name = 'Bilbao'));

set local role authenticated;
set local request.jwt.claims to '{"sub": "a0000000-0000-0000-0000-000000000001"}';

select throws_ok(
  $$select public.register_push_token('not-a-token', 'ios')$$,
  '23514', null, 'a malformed token breaks the format check');
select lives_ok(
  $$select public.register_push_token('ExponentPushToken[abc123]', 'ios')$$,
  'a user registers a token');
select is(
  (select user_id from public.push_tokens where token = 'ExponentPushToken[abc123]'),
  'a0000000-0000-0000-0000-000000000001'::uuid, 'the token belongs to the caller');

set local request.jwt.claims to '{"sub": "b0000000-0000-0000-0000-000000000002"}';
select lives_ok(
  $$select public.register_push_token('ExponentPushToken[abc123]', 'android')$$,
  'the same device registers under another user');
select is(
  (select user_id from public.push_tokens where token = 'ExponentPushToken[abc123]'),
  'b0000000-0000-0000-0000-000000000002'::uuid, 'the token moved to the new user');

set local request.jwt.claims to '{"sub": "a0000000-0000-0000-0000-000000000001"}';
select is_empty(
  $$select 1 from public.push_tokens where token = 'ExponentPushToken[abc123]'$$,
  'the previous user can no longer read the token');

set local request.jwt.claims to '';
select throws_ok(
  $$select public.register_push_token('ExponentPushToken[abc123]', 'ios')$$,
  '28000', 'not authenticated', 'a call without a user is rejected');

set local role anon;
select throws_ok(
  $$select public.register_push_token('ExponentPushToken[abc123]', 'ios')$$,
  '42501', null, 'anon cannot call the function');

select * from finish();
rollback;
