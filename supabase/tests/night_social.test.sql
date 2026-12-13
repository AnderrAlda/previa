-- Reactions and comments (#77): only whoever can see a night reacts and comments;
-- the owner of the night can remove any comment on it; the filter applies.
begin;
create extension if not exists pgtap with schema extensions;
select plan(21);

-- Cast: bob owns a followers-only night; alice follows bob; carol is a stranger; dan follows bob too.
insert into auth.users (id, email) values
  ('a0000000-0000-0000-0000-000000000001', 'alice@test.local'),
  ('b0000000-0000-0000-0000-000000000002', 'bob@test.local'),
  ('c0000000-0000-0000-0000-000000000003', 'carol@test.local'),
  ('d0000000-0000-0000-0000-000000000004', 'dan@test.local');
insert into public.profiles (id, username, display_name, home_city_id)
select v.id::uuid, v.username, v.display_name, (select id from public.cities where name = 'Madrid')
from (values
  ('a0000000-0000-0000-0000-000000000001', 'alice', 'Alice'),
  ('b0000000-0000-0000-0000-000000000002', 'bob', 'Bob'),
  ('c0000000-0000-0000-0000-000000000003', 'carol', 'Carol'),
  ('d0000000-0000-0000-0000-000000000004', 'dan', 'Dan')
) as v(id, username, display_name);
insert into public.follows (follower_id, followee_id) values
  ('a0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000002'),
  ('d0000000-0000-0000-0000-000000000004', 'b0000000-0000-0000-0000-000000000002');
insert into public.nights (id, user_id, city_id, night_of, visibility) values
  ('b1000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000002',
   (select id from public.cities where name = 'Madrid'), '2026-12-12', 'followers');

create function pg_temp.as_user(id text) returns void language sql as $$
  select set_config('role', 'authenticated', true), set_config('request.jwt.claims', json_build_object('sub', id)::text, true);
$$;
create function pg_temp.react(r text) returns void language sql as $$
  insert into public.night_reactions (night_id, reaction) values ('b1000000-0000-0000-0000-000000000002', r::public.reaction)
  on conflict (night_id, user_id) do update set reaction = excluded.reaction;
$$;
create function pg_temp.comment(body text) returns void language sql as $$
  insert into public.night_comments (night_id, body) values ('b1000000-0000-0000-0000-000000000002', body);
$$;

-- A follower reacts and comments.
select pg_temp.as_user('a0000000-0000-0000-0000-000000000001');
select lives_ok($$select pg_temp.react('fuego')$$, 'a follower reacts to a night they can see');
select lives_ok($$select pg_temp.react('brindis')$$, 'reacting again changes the reaction');
select is((select count(*)::int from public.night_reactions), 1, 'one reaction per person per night');
select lives_ok($$select pg_temp.comment('qué buena pinta esa ruta')$$, 'a follower comments');
select throws_ok($$select pg_temp.comment('vaya pandilla de choni')$$, 'PV001', 'content_blocked',
  'comments go through the content filter');
select throws_ok($$select pg_temp.comment('   ')$$, '23514', null, 'an empty comment is refused');
select throws_ok(
  $$insert into public.night_reactions (night_id, user_id, reaction)
    values ('b1000000-0000-0000-0000-000000000002', 'd0000000-0000-0000-0000-000000000004', 'fuego')$$,
  '42501', null, 'nobody reacts in someone else''s name');
select throws_ok(
  $$insert into public.night_comments (night_id, user_id, body)
    values ('b1000000-0000-0000-0000-000000000002', 'd0000000-0000-0000-0000-000000000004', 'hola')$$,
  '42501', null, 'nobody comments in someone else''s name');
update public.night_comments set body = 'editado';
select is((select body from public.night_comments), 'qué buena pinta esa ruta', 'comments are never edited');

-- A stranger cannot see, react or comment.
select pg_temp.as_user('c0000000-0000-0000-0000-000000000003');
select throws_ok($$select pg_temp.react('fuego')$$, '42501', null, 'a stranger cannot react to a night they cannot see');
select throws_ok($$select pg_temp.comment('hola')$$, '42501', null, 'a stranger cannot comment on it');
select is((select count(*)::int from public.night_reactions) + (select count(*)::int from public.night_comments), 0,
  'a stranger sees neither reactions nor comments');

-- Another follower sees who reacted and what was said, but cannot remove it.
select pg_temp.as_user('d0000000-0000-0000-0000-000000000004');
select results_eq($$select user_id::text, reaction::text from public.night_reactions$$,
  $$values ('a0000000-0000-0000-0000-000000000001', 'brindis')$$, 'another follower sees who reacted and how');
delete from public.night_comments;
delete from public.night_reactions;
select is((select count(*)::int from public.night_comments) + (select count(*)::int from public.night_reactions), 2,
  'a viewer cannot remove someone else''s comment or reaction');

-- The owner sees it all and removes the comment.
select pg_temp.as_user('b0000000-0000-0000-0000-000000000002');
select is((select body from public.night_comments), 'qué buena pinta esa ruta', 'the owner sees the comment');
delete from public.night_reactions;
select is((select count(*)::int from public.night_reactions), 1, 'the owner cannot remove someone''s reaction');
delete from public.night_comments;
select is((select count(*)::int from public.night_comments), 0, 'the owner removes a comment on their night');

-- A commenter removes their own comment, and takes their reaction back.
select pg_temp.as_user('a0000000-0000-0000-0000-000000000001');
select pg_temp.comment('otra más');
delete from public.night_comments;
select is((select count(*)::int from public.night_comments), 0, 'a commenter removes their own comment');
delete from public.night_reactions;
select is((select count(*)::int from public.night_reactions), 0, 'a reaction can be taken back');
select pg_temp.react('bailazo');
select pg_temp.comment('sigo aquí');

-- Narrowing the night hides what was said on it.
select pg_temp.as_user('b0000000-0000-0000-0000-000000000002');
update public.nights set visibility = 'chosen' where id = 'b1000000-0000-0000-0000-000000000002';
select pg_temp.as_user('a0000000-0000-0000-0000-000000000001');
select is((select count(*)::int from public.night_reactions), 0, 'when the night is narrowed, its reactions go with it');
select is((select count(*)::int from public.night_comments), 0, 'and so do its comments');

select * from finish();
rollback;
