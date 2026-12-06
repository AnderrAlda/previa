-- Onboarding rules: a profile is yours, has a home city, and a unique well-formed username.
begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

insert into auth.users (id, email) values
  ('a0000000-0000-0000-0000-000000000001', 'alice@test.local'),
  ('b0000000-0000-0000-0000-000000000002', 'bob@test.local');

set local role authenticated;
set local request.jwt.claims to '{"sub": "a0000000-0000-0000-0000-000000000001"}';

select throws_ok(
  $$insert into public.profiles (id, username, display_name, home_city_id)
    values ('a0000000-0000-0000-0000-000000000001', 'Alice', 'Alice', (select id from public.cities where name = 'Bilbao'))$$,
  '23514', null, 'an uppercase username breaks the format check');
select throws_ok(
  $$insert into public.profiles (id, username, display_name, home_city_id)
    values ('a0000000-0000-0000-0000-000000000001', 'al', 'Alice', (select id from public.cities where name = 'Bilbao'))$$,
  '23514', null, 'a two-letter username breaks the format check');
select throws_ok(
  $$insert into public.profiles (id, username, display_name, home_city_id)
    values ('a0000000-0000-0000-0000-000000000001', 'alice', 'Alice', null)$$,
  '23502', null, 'a profile needs a home city');
select throws_ok(
  $$insert into public.profiles (id, username, display_name, home_city_id)
    values ('a0000000-0000-0000-0000-000000000001', 'alice', 'el kani', (select id from public.cities where name = 'Bilbao'))$$,
  'PV001', 'content_blocked', 'the display name goes through the content filter');
select throws_ok(
  $$insert into public.profiles (id, username, display_name, home_city_id)
    values ('b0000000-0000-0000-0000-000000000002', 'bob', 'Bob', (select id from public.cities where name = 'Bilbao'))$$,
  '42501', null, 'nobody creates a profile for someone else');
select lives_ok(
  $$insert into public.profiles (id, username, display_name, home_city_id)
    values ('a0000000-0000-0000-0000-000000000001', 'alice', 'Alice', (select id from public.cities where name = 'Bilbao'))$$,
  'a user creates their own profile');

set local request.jwt.claims to '{"sub": "b0000000-0000-0000-0000-000000000002"}';
select throws_ok(
  $$insert into public.profiles (id, username, display_name, home_city_id)
    values ('b0000000-0000-0000-0000-000000000002', 'alice', 'Bob', (select id from public.cities where name = 'Bilbao'))$$,
  '23505', null, 'a taken username is rejected');
select lives_ok(
  $$insert into public.profiles (id, username, display_name, home_city_id)
    values ('b0000000-0000-0000-0000-000000000002', 'bob', 'Bob', (select id from public.cities where name = 'Bilbao'))$$,
  'another username goes through');

select * from finish();
rollback;
