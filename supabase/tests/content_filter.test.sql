-- The content filter blocks labels for people and insults on every free-text column.
begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

insert into auth.users (id, email) values ('a0000000-0000-0000-0000-000000000001', 'alice@test.local');
insert into public.profiles (id, username, display_name, home_city_id)
values ('a0000000-0000-0000-0000-000000000001', 'alice', 'Alice',
  (select id from public.cities where name = 'Bilbao'));

set local role authenticated;
set local request.jwt.claims to '{"sub": "a0000000-0000-0000-0000-000000000001"}';

insert into public.nights (id, city_id) values
  ('10000000-0000-0000-0000-000000000001', (select id from public.cities where name = 'Bilbao'));
insert into public.checkins (id, night_id, venue_id, position, photo_front, photo_back) values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001',
   (select id from public.venues where name = 'Herrería Club'), 1,
   'a0000000-0000-0000-0000-000000000001/f.jpg', 'a0000000-0000-0000-0000-000000000001/b.jpg');
insert into public.lists (id, title) values ('30000000-0000-0000-0000-000000000001', 'Para empezar un jueves');

select lives_ok(
  $$update public.nights set review = 'Buen techno, se baila hasta tarde y la pijama party mola'
    where id = '10000000-0000-0000-0000-000000000001'$$,
  'clean text passes, and pijama is not mistaken for pija');
select throws_ok(
  $$update public.nights set review = 'Mucho kani en la puerta' where id = '10000000-0000-0000-0000-000000000001'$$,
  'PV001', 'content_blocked', 'a plain label is blocked');
select throws_ok(
  $$update public.nights set review = 'Lleno de CHONÍS' where id = '10000000-0000-0000-0000-000000000001'$$,
  'PV001', 'content_blocked', 'an accented, uppercase plural is blocked');
select throws_ok(
  $$update public.nights set review = 'demasiados p1j0s' where id = '10000000-0000-0000-0000-000000000001'$$,
  'PV001', 'content_blocked', 'a leetspeak variant is blocked');
select throws_ok(
  $$update public.nights set review = 'el portero es un c@br0n' where id = '10000000-0000-0000-0000-000000000001'$$,
  'PV001', 'content_blocked', 'a leetspeak insult is blocked');

select throws_ok(
  $$insert into public.ratings (checkin_id, score, music, crowd_age, drink_cents, beer_cents, entry_cents,
      dress_code, door_ease, fills_at_hour, empties_at_hour, ambience, review)
    values ('20000000-0000-0000-0000-000000000001', 6, '{rock}', 'age_26_30', 700, 300, 0,
      'none', 'walk_in', 1, 4, 'talk', 'sitio de cayetanos')$$,
  'PV001', 'content_blocked', 'ratings.review is filtered');
select throws_ok(
  $$update public.lists set title = 'Bares sin guiris' where id = '30000000-0000-0000-0000-000000000001'$$,
  'PV001', 'content_blocked', 'lists.title is filtered');
select throws_ok(
  $$update public.lists set description = 'cero gentuza' where id = '30000000-0000-0000-0000-000000000001'$$,
  'PV001', 'content_blocked', 'lists.description is filtered');
select throws_ok(
  $$insert into public.list_items (list_id, venue_id, position, note)
    values ('30000000-0000-0000-0000-000000000001', (select id from public.venues where name = 'Ría de Gin'), 1,
      'ojo con los macarras')$$,
  'PV001', 'content_blocked', 'list_items.note is filtered');
select throws_ok(
  $$insert into public.venues (city_id, name, kind, created_by)
    values ((select id from public.cities where name = 'Bilbao'), 'Bar Choni', 'bar',
      'a0000000-0000-0000-0000-000000000001')$$,
  'PV001', 'content_blocked', 'venues.name is filtered');
select throws_ok(
  $$update public.profiles set display_name = 'Reina de los kanis' where id = 'a0000000-0000-0000-0000-000000000001'$$,
  'PV001', 'content_blocked', 'profiles.display_name is filtered');

select is(public.find_blocked_term('Puro P1J0'), 'pijo', 'the app can pre-check a draft over RPC');

select * from finish();
rollback;
