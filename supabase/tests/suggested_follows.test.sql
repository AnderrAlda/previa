-- suggested_follows: who onboarding offers to follow in a city.
begin;
create extension if not exists pgtap with schema extensions;
select plan(7);

insert into public.cities (name) values ('Nocturna'), ('Otrora');
insert into public.venues (city_id, name, kind)
values ((select id from public.cities where name = 'Nocturna'), 'Bar Prueba', 'bar');

-- Cast: nora is new in Nocturna. lola is a Nocturna local (20 nights), pepe and ana live there,
-- ana has a follower, bea lives in Otrora.
insert into auth.users (id, email) values
  ('a0000000-0000-0000-0000-000000000001', 'nora@test.local'),
  ('a0000000-0000-0000-0000-000000000002', 'lola@test.local'),
  ('a0000000-0000-0000-0000-000000000003', 'pepe@test.local'),
  ('a0000000-0000-0000-0000-000000000004', 'ana@test.local'),
  ('a0000000-0000-0000-0000-000000000005', 'bea@test.local');
insert into public.profiles (id, username, display_name, home_city_id)
select v.id::uuid, v.username, v.username, (select id from public.cities where name = v.city)
from (values
  ('a0000000-0000-0000-0000-000000000001', 'nora', 'Nocturna'),
  ('a0000000-0000-0000-0000-000000000002', 'lola', 'Nocturna'),
  ('a0000000-0000-0000-0000-000000000003', 'pepe', 'Nocturna'),
  ('a0000000-0000-0000-0000-000000000004', 'ana', 'Nocturna'),
  ('a0000000-0000-0000-0000-000000000005', 'bea', 'Otrora')
) as v(id, username, city);
insert into public.follows (follower_id, followee_id) values
  ('a0000000-0000-0000-0000-000000000005', 'a0000000-0000-0000-0000-000000000004');

-- lola: 20 nights only her chosen audience sees in Nocturna, each with a check-in.
with n as (
  insert into public.nights (user_id, city_id, visibility, night_of)
  select 'a0000000-0000-0000-0000-000000000002', (select id from public.cities where name = 'Nocturna'), 'chosen',
    current_date - g
  from generate_series(1, 20) g
  returning id
)
insert into public.checkins (night_id, user_id, venue_id, position, photo_front, photo_back)
select n.id, 'a0000000-0000-0000-0000-000000000002',
  (select id from public.venues where city_id = (select id from public.cities where name = 'Nocturna') limit 1),
  1, 'a0000000-0000-0000-0000-000000000002/' || n.id || '-f.jpg', 'a0000000-0000-0000-0000-000000000002/' || n.id || '-b.jpg'
from n;

set local role authenticated;
set local request.jwt.claims to '{"sub": "a0000000-0000-0000-0000-000000000001"}';

select is(
  array(select username from public.suggested_follows((select id from public.cities where name = 'Nocturna'))),
  array['lola', 'ana', 'pepe'],
  'Nocturna people, locals first, then the most followed; never yourself nor other cities'
);
select is(
  (select is_local from public.suggested_follows((select id from public.cities where name = 'Nocturna')) where username = 'lola'),
  true,
  'a local comes flagged'
);
select is(
  (select count(*)::int from public.suggested_follows((select id from public.cities where name = 'Nocturna')) where is_local),
  1,
  'only locals are flagged'
);

insert into public.follows (follower_id, followee_id) values
  ('a0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002');
select is(
  array(select username from public.suggested_follows((select id from public.cities where name = 'Nocturna'))),
  array['ana', 'pepe'],
  'someone you already follow is no longer suggested'
);
select is(
  array(select username from public.suggested_follows((select id from public.cities where name = 'Otrora'))),
  array['bea'],
  'another city suggests its own people'
);

reset role;
set local role anon;
select throws_ok(
  $$ select * from public.suggested_follows((select id from public.cities where name = 'Nocturna')) $$,
  '42501', null,
  'anon cannot call it'
);
reset role;

select function_returns('public', 'suggested_follows', array['uuid'], 'setof record', 'returns rows of who, not what');
select * from finish();
rollback;
