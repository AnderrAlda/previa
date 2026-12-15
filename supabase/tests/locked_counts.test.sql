-- locked_counts: how many of someone's venues, lists and nights the viewer cannot see, split by what unlocks them.
begin;
create extension if not exists pgtap with schema extensions;
select plan(11);

-- Cast: owen owns one venue and one list of each visibility; vera views, cleo is in owen's chosen audience.
insert into auth.users (id, email) values
  ('a0000000-0000-0000-0000-000000000001', 'owen@test.local'),
  ('b0000000-0000-0000-0000-000000000002', 'vera@test.local'),
  ('c0000000-0000-0000-0000-000000000003', 'cleo@test.local');
insert into public.profiles (id, username, display_name, home_city_id)
select v.id::uuid, v.username, v.display_name, (select id from public.cities where name = 'Madrid')
from (values
  ('a0000000-0000-0000-0000-000000000001', 'owen', 'Owen'),
  ('b0000000-0000-0000-0000-000000000002', 'vera', 'Vera'),
  ('c0000000-0000-0000-0000-000000000003', 'cleo', 'Cleo')
) as v(id, username, display_name);
insert into public.audience_members (owner_id, member_id)
values ('a0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000003');
insert into public.venues (city_id, name, kind, lat, lng, visibility, created_by)
select (select id from public.cities where name = 'Madrid'), v.name, 'bar', 40.4262, -3.7041,
  v.vis::public.visibility, 'a0000000-0000-0000-0000-000000000001'
from (values ('Público', 'public'), ('Seguidores', 'followers'), ('Seguidores 2', 'followers'), ('Elegidos', 'chosen')) as v(name, vis);
insert into public.lists (user_id, title, visibility)
select 'a0000000-0000-0000-0000-000000000001', v.title, v.vis::public.visibility
from (values ('Pública', 'public'), ('Seguidores', 'followers'), ('Elegidos', 'chosen')) as v(title, vis);
insert into public.nights (user_id, city_id, night_of, visibility)
select 'a0000000-0000-0000-0000-000000000001', (select id from public.cities where name = 'Madrid'), v.night_of::date,
  v.vis::public.visibility
from (values ('2026-12-01', 'public'), ('2026-12-02', 'followers'), ('2026-12-03', 'followers'),
  ('2026-12-04', 'followers'), ('2026-12-05', 'chosen')) as v(night_of, vis);

create function pg_temp.as_user(id text) returns void language sql as $$
  select set_config('role', 'authenticated', true), set_config('request.jwt.claims', json_build_object('sub', id)::text, true);
$$;
create function pg_temp.counts() returns int[] language sql as $$
  select array[venues_followers, venues_chosen, lists_followers, lists_chosen, nights_followers, nights_chosen]
  from public.locked_counts('a0000000-0000-0000-0000-000000000001');
$$;

select pg_temp.as_user('b0000000-0000-0000-0000-000000000002');
select is(pg_temp.counts(), array[2, 1, 1, 1, 3, 1], 'a stranger sees every non-public row as locked');

reset role;
insert into public.follows (follower_id, followee_id)
values ('b0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001');
select pg_temp.as_user('b0000000-0000-0000-0000-000000000002');
select is(pg_temp.counts(), array[0, 1, 0, 1, 0, 1], 'following unlocks the followers rows, not the chosen ones');
select is((select count(*) from public.venues where created_by = 'a0000000-0000-0000-0000-000000000001')::int, 3,
  'what is unlocked is exactly what RLS now shows');
select is((select count(*) from public.lists where user_id = 'a0000000-0000-0000-0000-000000000001')::int, 2,
  'same for lists');
select is((select count(*) from public.nights where user_id = 'a0000000-0000-0000-0000-000000000001')::int, 4,
  'and for nights');

select pg_temp.as_user('c0000000-0000-0000-0000-000000000003');
select is(pg_temp.counts(), array[2, 0, 1, 0, 3, 0], 'the chosen audience sees chosen rows but not followers ones');
select is(
  (select count(*) from public.venues where created_by = 'a0000000-0000-0000-0000-000000000001')::int
    + (select count(*) from public.lists where user_id = 'a0000000-0000-0000-0000-000000000001')::int,
  4, 'and RLS shows the chosen member exactly the public and chosen rows');
select is((select count(*) from public.nights where user_id = 'a0000000-0000-0000-0000-000000000001')::int, 2,
  'nights included');

select pg_temp.as_user('a0000000-0000-0000-0000-000000000001');
select is(pg_temp.counts(), array[0, 0, 0, 0, 0, 0], 'the owner has nothing locked');

select pg_temp.as_user('b0000000-0000-0000-0000-000000000002');
select is((select array[venues_followers, venues_chosen, lists_followers, lists_chosen, nights_followers, nights_chosen]
  from public.locked_counts('d0000000-0000-0000-0000-00000000dead')), array[0, 0, 0, 0, 0, 0],
  'an unknown owner gives zeros, not an error');

reset role;
set local role anon;
select throws_ok($$select * from public.locked_counts('a0000000-0000-0000-0000-000000000001')$$, '42501', null,
  'anon cannot count anyone''s secrets');

select * from finish();
rollback;
