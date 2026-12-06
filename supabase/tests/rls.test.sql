-- Visibility, ownership and vibe-completeness rules, exercised as real users.
begin;
create extension if not exists pgtap with schema extensions;
select plan(33);

-- Cast: alice owns secret things; bob follows her and is her friend (mutual);
-- dave is in her chosen audience; eve follows her one-way; carol is a stranger.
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
  ('b0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001'),
  ('a0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000002'),
  ('e0000000-0000-0000-0000-000000000005', 'a0000000-0000-0000-0000-000000000001');
insert into public.audience_members (owner_id, member_id) values
  ('a0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000004');

insert into public.venues (id, city_id, name, kind, visibility, created_by) values
  ('f0000000-0000-0000-0000-00000000000f', (select id from public.cities where name = 'Madrid'),
   'Fiesta del Sótano', 'party', 'followers', 'a0000000-0000-0000-0000-000000000001'),
  ('f0000000-0000-0000-0000-0000000000cc', (select id from public.cities where name = 'Madrid'),
   'Azotea Invitados', 'party', 'chosen', 'a0000000-0000-0000-0000-000000000001');

-- Alice's public night: one check-in at her followers-only venue, one at a public venue.
insert into public.nights (id, user_id, city_id) values
  ('10000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001',
   (select id from public.cities where name = 'Madrid'));
insert into public.checkins (id, night_id, user_id, venue_id, position, photo_front, photo_back) values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001',
   'a0000000-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-00000000000f', 1,
   'a0000000-0000-0000-0000-000000000001/secret-front.jpg', 'a0000000-0000-0000-0000-000000000001/secret-back.jpg'),
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001',
   'a0000000-0000-0000-0000-000000000001', (select id from public.venues where name = 'Sótano Nueve'), 2,
   'a0000000-0000-0000-0000-000000000001/public-front.jpg', 'a0000000-0000-0000-0000-000000000001/public-back.jpg');
insert into public.ratings (checkin_id, score, music, crowd_age, drink_cents, beer_cents, entry_cents,
                            dress_code, door_ease, fills_at_hour, empties_at_hour, ambience) values
  ('20000000-0000-0000-0000-000000000001', 9, '{techno}', 'age_22_25', 900, 400, 0,
   'none', 'guest_list', 2, 6, 'lose_yourself');
insert into storage.objects (bucket_id, name) values
  ('checkin-photos', 'a0000000-0000-0000-0000-000000000001/secret-front.jpg');
insert into public.presence (user_id, cell) values ('a0000000-0000-0000-0000-000000000001', 'ezjmgu');

-- ---------------------------------------------------------------- stranger
set local role authenticated;
set local request.jwt.claims to '{"sub": "c0000000-0000-0000-0000-000000000003"}';

select is((select count(*)::int from public.venues where id = 'f0000000-0000-0000-0000-00000000000f'), 0,
  'stranger cannot see a followers venue');
select is((select count(*)::int from public.venues where id = 'f0000000-0000-0000-0000-0000000000cc'), 0,
  'stranger cannot see a chosen venue');
select is((select count(*)::int from public.venues where visibility = 'public'), 21,
  'stranger sees public seed venues');
select is((select count(*)::int from public.checkins where night_id = '10000000-0000-0000-0000-000000000001'), 1,
  'stranger sees only the check-in at the public venue of a public night');
select is((select count(*)::int from public.ratings where checkin_id = '20000000-0000-0000-0000-000000000001'), 0,
  'stranger cannot see a rating of a venue they cannot see');
select is((select count(*)::int from public.venue_vibe where venue_id = 'f0000000-0000-0000-0000-00000000000f'), 0,
  'venue_vibe hides a venue the stranger cannot see');
select is((select count(*)::int from public.venue_heat where venue_id = 'f0000000-0000-0000-0000-00000000000f'), 0,
  'venue_heat hides a venue the stranger cannot see');
select is((select count(*)::int from storage.objects where name like 'a0000000-0000-0000-0000-000000000001/%'), 0,
  'stranger cannot read the photo of a check-in they cannot see');
select is((select count(*)::int from public.presence), 0, 'stranger cannot see presence');

select throws_ok(
  $$insert into public.ratings (checkin_id, score, music, crowd_age, drink_cents, beer_cents, entry_cents,
      dress_code, door_ease, fills_at_hour, empties_at_hour, ambience)
    values ('20000000-0000-0000-0000-000000000002', 7, '{house}', 'age_26_30', 800, 300, 1000,
      'casual', 'queue', 1, 5, 'dance')$$,
  '42501', null, 'rating someone else''s check-in is rejected');
select throws_ok(
  $$insert into public.ratings (checkin_id, score, music, crowd_age, drink_cents, beer_cents, entry_cents,
      dress_code, door_ease, fills_at_hour, empties_at_hour, ambience)
    values (gen_random_uuid(), 7, '{house}', 'age_26_30', 800, 300, 1000,
      'casual', 'queue', 1, 5, 'dance')$$,
  '42501', null, 'rating without any check-in is rejected');
select throws_ok(
  $$insert into public.checkins (night_id, user_id, venue_id, position, photo_front, photo_back)
    values ('10000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000003',
      (select id from public.venues where name = 'Sala Quinqué'), 3,
      'c0000000-0000-0000-0000-000000000003/f.jpg', 'c0000000-0000-0000-0000-000000000003/b.jpg')$$,
  '23503', null, 'cannot add a check-in to someone else''s night');
select throws_ok(
  $$insert into public.venues (city_id, name, kind, visibility, created_by)
    values ((select id from public.cities where name = 'Madrid'), 'Ajena', 'bar', 'followers',
      'a0000000-0000-0000-0000-000000000001')$$,
  '42501', null, 'cannot create a venue in someone else''s name');

-- ---------------------------------------------------------------- follower and friend
set local request.jwt.claims to '{"sub": "b0000000-0000-0000-0000-000000000002"}';

select is((select count(*)::int from public.venues where id = 'f0000000-0000-0000-0000-00000000000f'), 1,
  'follower sees a followers venue');
select is((select count(*)::int from public.venues where id = 'f0000000-0000-0000-0000-0000000000cc'), 0,
  'follower outside the chosen audience cannot see a chosen venue');
select is((select count(*)::int from public.ratings where checkin_id = '20000000-0000-0000-0000-000000000001'), 1,
  'follower sees the rating of the followers venue');
select is((select ratings_count from public.venue_vibe where venue_id = 'f0000000-0000-0000-0000-00000000000f'), 1,
  'venue_vibe aggregates the venue for a follower');
select is((select checkins_3h from public.venue_heat where venue_id = 'f0000000-0000-0000-0000-00000000000f'), 1,
  'venue_heat counts the fresh check-in for a follower');
select is((select count(*)::int from storage.objects where name like 'a0000000-0000-0000-0000-000000000001/%'), 1,
  'follower can read the photo of a check-in they can see');
select is((select cell from public.presence where user_id = 'a0000000-0000-0000-0000-000000000001'), 'ezjmgu',
  'friend (mutual follow) sees presence');

-- ---------------------------------------------------------------- chosen audience
set local request.jwt.claims to '{"sub": "d0000000-0000-0000-0000-000000000004"}';

select is((select count(*)::int from public.venues where id = 'f0000000-0000-0000-0000-0000000000cc'), 1,
  'chosen audience member sees a chosen venue');
select is((select count(*)::int from public.venues where id = 'f0000000-0000-0000-0000-00000000000f'), 0,
  'chosen audience member who does not follow cannot see a followers venue');

-- ---------------------------------------------------------------- one-way follower
set local request.jwt.claims to '{"sub": "e0000000-0000-0000-0000-000000000005"}';

select is((select count(*)::int from public.presence), 0, 'one-way follower cannot see presence');

-- ---------------------------------------------------------------- owner: vibe completeness
set local request.jwt.claims to '{"sub": "a0000000-0000-0000-0000-000000000001"}';

select throws_ok(
  $$insert into public.ratings (checkin_id, score, music, drink_cents, beer_cents, entry_cents,
      dress_code, door_ease, fills_at_hour, empties_at_hour, ambience)
    values ('20000000-0000-0000-0000-000000000002', 7, '{house}', 800, 300, 1000,
      'casual', 'queue', 1, 5, 'dance')$$,
  '23502', null, 'rating without crowd age is rejected');
select throws_ok(
  $$insert into public.ratings (checkin_id, score, music, crowd_age, drink_cents, beer_cents, entry_cents,
      dress_code, door_ease, fills_at_hour, empties_at_hour, ambience)
    values ('20000000-0000-0000-0000-000000000002', 7, '{}', 'age_26_30', 800, 300, 1000,
      'casual', 'queue', 1, 5, 'dance')$$,
  '23514', null, 'rating with no music genre is rejected');
select throws_ok(
  $$insert into public.ratings (checkin_id, score, music, crowd_age, drink_cents, beer_cents, entry_cents,
      dress_code, door_ease, fills_at_hour, empties_at_hour, ambience)
    values ('20000000-0000-0000-0000-000000000002', 7, '{house,techno,indie,rock}', 'age_26_30', 800, 300, 1000,
      'casual', 'queue', 1, 5, 'dance')$$,
  '23514', null, 'rating with more than 3 genres is rejected');
select lives_ok(
  $$insert into public.ratings (checkin_id, score, music, crowd_age, drink_cents, beer_cents, entry_cents,
      dress_code, door_ease, fills_at_hour, empties_at_hour, ambience)
    values ('20000000-0000-0000-0000-000000000002', 7, '{house,techno}', 'age_26_30', 800, 300, 1000,
      'casual', 'queue', 1, 5, 'dance')$$,
  'complete rating on your own check-in is accepted');
select throws_ok(
  $$insert into public.checkins (night_id, venue_id, position, photo_front, photo_back)
    values ('10000000-0000-0000-0000-000000000001',
      (select id from public.venues where name = 'Sala Quinqué'), 2,
      'a0000000-0000-0000-0000-000000000001/x-front.jpg', 'a0000000-0000-0000-0000-000000000001/x-back.jpg')$$,
  '23505', null, 'two check-ins cannot share a route position');
select throws_ok(
  $$insert into public.checkins (night_id, venue_id, position, photo_front, photo_back)
    values ('10000000-0000-0000-0000-000000000001',
      (select id from public.venues where name = 'Sala Quinqué'), 3,
      'someone-else/front.jpg', 'someone-else/back.jpg')$$,
  '23514', null, 'check-in photos must live in the owner''s folder');
select throws_ok(
  $$insert into public.venues (city_id, name, kind, visibility)
    values ((select id from public.cities where name = 'Madrid'), 'Sin dueño', 'bar', 'followers')$$,
  '42501', null, 'a secret venue needs its creator');

-- ---------------------------------------------------------------- ghost mode
update public.profiles set ghost_mode = true where id = 'a0000000-0000-0000-0000-000000000001';
select is((select count(*)::int from public.presence), 1, 'owner still sees their own presence in ghost mode');
set local request.jwt.claims to '{"sub": "b0000000-0000-0000-0000-000000000002"}';
select is((select count(*)::int from public.presence), 0, 'friend cannot see presence in ghost mode');

reset role;
select throws_ok(
  $$insert into public.venues (city_id, name, kind, visibility)
    values ((select id from public.cities where name = 'Madrid'), 'Sin dueño', 'bar', 'chosen')$$,
  '23514', null, 'the schema itself rejects a secret venue without creator');

select * from finish();
rollback;
