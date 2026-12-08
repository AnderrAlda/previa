-- The check-in write path: the night date, the route position, and retries.
begin;
create extension if not exists pgtap with schema extensions;
select plan(16);

select is(public.night_of('2027-03-06 02:00+00', 'Europe/Madrid'), '2027-03-05'::date,
  '03:00 on Saturday in Madrid belongs to Friday night');
select is(public.night_of('2027-03-05 20:00+00', 'Europe/Madrid'), '2027-03-05'::date,
  '21:00 on Friday in Madrid is Friday night');
select is(public.night_of('2027-03-06 06:59+00', 'Europe/Madrid'), '2027-03-05'::date,
  '07:59 on Saturday in Madrid is still Friday night');
select is(public.night_of('2027-03-06 07:00+00', 'Europe/Madrid'), '2027-03-06'::date,
  '08:00 on Saturday in Madrid starts Saturday');
select is(public.night_of('2027-03-06 07:30+00', 'Atlantic/Canary'), '2027-03-05'::date,
  'the same instant is still Friday night an hour west, in the Canaries');

insert into auth.users (id, email) values
  ('a0000000-0000-0000-0000-000000000001', 'alice@test.local'),
  ('b0000000-0000-0000-0000-000000000002', 'bob@test.local');
insert into public.profiles (id, username, display_name, home_city_id) values
  ('a0000000-0000-0000-0000-000000000001', 'alice', 'Alice', (select id from public.cities where name = 'Bilbao')),
  ('b0000000-0000-0000-0000-000000000002', 'bob', 'Bob', (select id from public.cities where name = 'Bilbao'));
insert into public.venues (id, city_id, name, kind) values
  ('e0000000-0000-0000-0000-000000000001', (select id from public.cities where name = 'Bilbao'), 'Bar Uno', 'bar'),
  ('e0000000-0000-0000-0000-000000000002', (select id from public.cities where name = 'Bilbao'), 'Club Dos', 'club');
insert into storage.objects (bucket_id, name) values
  ('checkin-photos', 'a0000000-0000-0000-0000-000000000001/1-front.jpg'),
  ('checkin-photos', 'a0000000-0000-0000-0000-000000000001/1-back.jpg'),
  ('checkin-photos', 'a0000000-0000-0000-0000-000000000001/2-front.jpg'),
  ('checkin-photos', 'a0000000-0000-0000-0000-000000000001/2-back.jpg'),
  ('checkin-photos', 'a0000000-0000-0000-0000-000000000001/3-front.jpg'),
  ('checkin-photos', 'a0000000-0000-0000-0000-000000000001/3-back.jpg');

set local role anon;
select throws_ok(
  $$select public.check_in('d0000000-0000-0000-0000-000000000009', 'e0000000-0000-0000-0000-000000000001',
    'a0000000-0000-0000-0000-000000000001/3-front.jpg', 'a0000000-0000-0000-0000-000000000001/3-back.jpg')$$,
  '42501', null, 'anonymous callers cannot check in');

set local role authenticated;
set local request.jwt.claims to '{"sub": "a0000000-0000-0000-0000-000000000001"}';

select throws_ok(
  $$select public.check_in('d0000000-0000-0000-0000-000000000009', 'e0000000-0000-0000-0000-000000000001',
    'a0000000-0000-0000-0000-000000000001/9-front.jpg', 'a0000000-0000-0000-0000-000000000001/9-back.jpg')$$,
  '23514', 'photos_missing', 'a check-in waits for both photos to be uploaded');
select throws_ok(
  $$select public.check_in('d0000000-0000-0000-0000-000000000009', 'e0000000-0000-0000-0000-00000000000f',
    'a0000000-0000-0000-0000-000000000001/3-front.jpg', 'a0000000-0000-0000-0000-000000000001/3-back.jpg')$$,
  'P0002', 'venue_not_found', 'a check-in needs a venue the caller can see');

select is(
  (public.check_in('d0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000001',
    'a0000000-0000-0000-0000-000000000001/1-front.jpg', 'a0000000-0000-0000-0000-000000000001/1-back.jpg')).position,
  1::smallint, 'the first check-in of the night is stop 1');
select is(
  (select (n.city_id, n.night_of) from public.nights n where n.user_id = auth.uid()),
  ((select id from public.cities where name = 'Bilbao'), public.night_of(now(), 'Europe/Madrid')),
  'it opens a night in the venue city, dated by that city clock');
select is(
  (public.check_in('d0000000-0000-0000-0000-000000000002', 'e0000000-0000-0000-0000-000000000002',
    'a0000000-0000-0000-0000-000000000001/2-front.jpg', 'a0000000-0000-0000-0000-000000000001/2-back.jpg')).position,
  2::smallint, 'the second check-in is stop 2');
select is(
  (public.check_in('d0000000-0000-0000-0000-000000000002', 'e0000000-0000-0000-0000-000000000002',
    'a0000000-0000-0000-0000-000000000001/2-front.jpg', 'a0000000-0000-0000-0000-000000000001/2-back.jpg')).position,
  2::smallint, 'a retry with the same id returns the same stop');
select results_eq(
  $$select v.name from public.checkins c join public.venues v on v.id = c.venue_id
    join public.nights n on n.id = c.night_id where c.user_id = auth.uid() order by c.position$$,
  array['Bar Uno', 'Club Dos'],
  'one night holds a two-stop route, with no duplicate from the retry');

set local request.jwt.claims to '{"sub": "b0000000-0000-0000-0000-000000000002"}';
select throws_ok(
  $$select public.check_in('d0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000001',
    'b0000000-0000-0000-0000-000000000002/1-front.jpg', 'b0000000-0000-0000-0000-000000000002/1-back.jpg')$$,
  '23514', 'photos_missing', 'photos must be uploaded by the caller');
select throws_ok(
  $$select public.check_in('d0000000-0000-0000-0000-000000000009', 'e0000000-0000-0000-0000-000000000001',
    'a0000000-0000-0000-0000-000000000001/3-front.jpg', 'a0000000-0000-0000-0000-000000000001/3-back.jpg')$$,
  '23514', 'photos_missing', 'nobody checks in with photos from someone else''s folder');

reset role;
insert into storage.objects (bucket_id, name) values
  ('checkin-photos', 'b0000000-0000-0000-0000-000000000002/1-front.jpg'),
  ('checkin-photos', 'b0000000-0000-0000-0000-000000000002/1-back.jpg');
set local role authenticated;
select throws_ok(
  $$select public.check_in('d0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000001',
    'b0000000-0000-0000-0000-000000000002/1-front.jpg', 'b0000000-0000-0000-0000-000000000002/1-back.jpg')$$,
  '23505', 'checkin_id_taken', 'an id already used by someone else is not handed back');

select * from finish();
rollback;
