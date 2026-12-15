-- discover_lists: other people's lists the lists tab proposes.
begin;
create extension if not exists pgtap with schema extensions;
select plan(7);

insert into public.cities (name) values ('Nocturna'), ('Otrora');
-- Cast: nora (Nocturna) follows bea (Otrora). lola and pepe live in Nocturna, nora follows neither.
insert into auth.users (id, email) values
  ('a0000000-0000-0000-0000-000000000001', 'nora@test.local'),
  ('a0000000-0000-0000-0000-000000000002', 'lola@test.local'),
  ('a0000000-0000-0000-0000-000000000003', 'pepe@test.local'),
  ('a0000000-0000-0000-0000-000000000005', 'bea@test.local'),
  ('a0000000-0000-0000-0000-000000000006', 'iker@test.local');
insert into public.profiles (id, username, display_name, home_city_id)
select v.id::uuid, v.username, v.username, (select id from public.cities where name = v.city)
from (values
  ('a0000000-0000-0000-0000-000000000001', 'nora', 'Nocturna'),
  ('a0000000-0000-0000-0000-000000000002', 'lola', 'Nocturna'),
  ('a0000000-0000-0000-0000-000000000003', 'pepe', 'Nocturna'),
  ('a0000000-0000-0000-0000-000000000005', 'bea', 'Otrora'),
  ('a0000000-0000-0000-0000-000000000006', 'iker', 'Otrora')
) as v(id, username, city);
-- Bar Escondido is iker's secret, for his chosen audience only (nobody).
insert into public.venues (id, city_id, name, kind, visibility, created_by)
select v.id::uuid, (select id from public.cities where name = 'Nocturna'), v.name, 'bar', v.vis::public.visibility,
  case when v.vis = 'public' then null else 'a0000000-0000-0000-0000-000000000006'::uuid end
from (values
  ('c0000000-0000-0000-0000-000000000001', 'Bar Abierto', 'public'),
  ('c0000000-0000-0000-0000-000000000002', 'Bar Escondido', 'chosen')
) as v(id, name, vis);

insert into public.follows (follower_id, followee_id) values
  ('a0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000005');

insert into public.lists (id, user_id, title, visibility)
select v.id::uuid, v.owner::uuid, v.title, v.vis::public.visibility
from (values
  ('d0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'mía', 'public'),
  ('d0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000002', 'de lola vieja', 'public'),
  ('d0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000002', 'de lola nueva', 'public'),
  ('d0000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000002', 'de lola para seguidores', 'followers'),
  ('d0000000-0000-0000-0000-000000000005', 'a0000000-0000-0000-0000-000000000003', 'de pepe vacía', 'public'),
  ('d0000000-0000-0000-0000-000000000006', 'a0000000-0000-0000-0000-000000000003', 'de pepe solo escondido', 'public'),
  ('d0000000-0000-0000-0000-000000000007', 'a0000000-0000-0000-0000-000000000005', 'de bea vieja', 'followers'),
  ('d0000000-0000-0000-0000-000000000008', 'a0000000-0000-0000-0000-000000000006', 'de iker', 'public'),
  ('d0000000-0000-0000-0000-000000000009', 'a0000000-0000-0000-0000-000000000003', 'de pepe para elegidos', 'chosen'),
  ('d0000000-0000-0000-0000-000000000010', 'a0000000-0000-0000-0000-000000000003', 'de pepe mezclada', 'public')
) as v(id, owner, title, vis);
insert into public.list_items (list_id, venue_id, position, created_at)
select v.list::uuid, v.venue::uuid, 1, now() - v.age::interval
from (values
  ('d0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', '1 hour'),
  ('d0000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000001', '3 days'),
  ('d0000000-0000-0000-0000-000000000003', 'c0000000-0000-0000-0000-000000000001', '1 day'),
  ('d0000000-0000-0000-0000-000000000004', 'c0000000-0000-0000-0000-000000000001', '1 hour'),
  ('d0000000-0000-0000-0000-000000000006', 'c0000000-0000-0000-0000-000000000002', '1 hour'),
  ('d0000000-0000-0000-0000-000000000007', 'c0000000-0000-0000-0000-000000000001', '30 days'),
  ('d0000000-0000-0000-0000-000000000008', 'c0000000-0000-0000-0000-000000000001', '1 hour'),
  ('d0000000-0000-0000-0000-000000000009', 'c0000000-0000-0000-0000-000000000001', '5 days'),
  ('d0000000-0000-0000-0000-000000000010', 'c0000000-0000-0000-0000-000000000001', '6 days'),
  ('d0000000-0000-0000-0000-000000000010', 'c0000000-0000-0000-0000-000000000002', '1 minute')
) as v(list, venue, age);

set local role authenticated;
set local request.jwt.claims to '{"sub": "a0000000-0000-0000-0000-000000000001"}';

select is(
  array(select title from public.discover_lists()),
  array['de bea vieja', 'de lola nueva', 'de lola vieja', 'de pepe mezclada'],
  'people you follow first, then your city, most recently added to first (by what you can see); '
  'never yours, empty ones, lists you cannot see, nor strangers from other cities'
);
select is(
  (select count(*)::int from public.discover_lists() where title = 'de pepe solo escondido'),
  0,
  'a list whose every venue is hidden from you proposes nothing'
);

reset role;
insert into public.audience_members (owner_id, member_id) values
  ('a0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000001');
set local role authenticated;
select is(
  array(select title from public.discover_lists() where title like 'de pepe%'),
  array['de pepe para elegidos', 'de pepe mezclada'],
  'a chosen list shows up for its audience'
);
select is(
  (select count(*)::int from public.list_items i where i.list_id = 'd0000000-0000-0000-0000-000000000010'),
  1,
  'a mixed list keeps only the venues you can see'
);

reset role;
insert into public.follows (follower_id, followee_id) values
  ('a0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002');
set local role authenticated;
select is(
  array(select title from public.discover_lists()),
  array['de lola para seguidores', 'de lola nueva', 'de lola vieja', 'de bea vieja', 'de pepe para elegidos',
    'de pepe mezclada'],
  'following someone opens their followers-only lists and puts theirs first'
);

set local request.jwt.claims to '{}';
select is((select count(*)::int from public.discover_lists()), 0, 'without a session there is nothing');

set local role anon;
select throws_ok('select public.discover_lists()', '42501', null, 'anon cannot call it');

select * from finish();
rollback;
