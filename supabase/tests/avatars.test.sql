-- Profile photos (#88): only the owner writes their folder and their avatar_path;
-- every signed-in user reads them, like profiles; account deletion waits for them.
begin;
create extension if not exists pgtap with schema extensions;
select plan(18);

insert into auth.users (id, email) values
  ('a0000000-0000-0000-0000-000000000001', 'alice@test.local'),
  ('b0000000-0000-0000-0000-000000000002', 'bob@test.local'),
  ('c0000000-0000-0000-0000-000000000003', 'carol@test.local');
insert into public.profiles (id, username, display_name, home_city_id)
select u.id, u.username, u.username, (select id from public.cities where name = 'Bilbao')
from (values ('a0000000-0000-0000-0000-000000000001'::uuid, 'alice'),
             ('b0000000-0000-0000-0000-000000000002'::uuid, 'bob')) as u (id, username);

select is((select public from storage.buckets where id = 'avatars'), false, 'the bucket is private');

set local role authenticated;
set local request.jwt.claims to '{"sub": "a0000000-0000-0000-0000-000000000001"}';
select lives_ok(
  $$insert into storage.objects (bucket_id, name) values
    ('avatars', 'a0000000-0000-0000-0000-000000000001/11111111-1111-1111-1111-111111111111.jpg')$$,
  'alice uploads into her own folder');
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values
    ('avatars', 'b0000000-0000-0000-0000-000000000002/11111111-1111-1111-1111-111111111111.jpg')$$,
  '42501', null, 'alice cannot upload into bob''s folder');
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values
    ('avatars', 'a0000000-0000-0000-0000-000000000001/sub/whatever.png')$$,
  '42501', null, 'only <id>/<uuid>.jpg goes in');
-- A replaced photo whose delete failed: no profile points at it.
select lives_ok(
  $$insert into storage.objects (bucket_id, name) values
    ('avatars', 'a0000000-0000-0000-0000-000000000001/22222222-2222-2222-2222-222222222222.jpg')$$,
  'alice uploads a second photo');
select lives_ok(
  $$update public.profiles set avatar_path = 'a0000000-0000-0000-0000-000000000001/11111111-1111-1111-1111-111111111111.jpg'
    where id = 'a0000000-0000-0000-0000-000000000001'$$,
  'alice points her profile at her photo');
select throws_ok(
  $$update public.profiles set avatar_path = 'b0000000-0000-0000-0000-000000000002/11111111-1111-1111-1111-111111111111.jpg'
    where id = 'a0000000-0000-0000-0000-000000000001'$$,
  '23514', null, 'her avatar_path cannot point into another folder');
select throws_ok(
  $$update public.profiles set avatar_path = 'a0000000-0000-0000-0000-000000000001/../x.jpg'
    where id = 'a0000000-0000-0000-0000-000000000001'$$,
  '23514', null, 'avatar_path must be a plain <user>/<uuid>.jpg');
update public.profiles set avatar_path = 'b0000000-0000-0000-0000-000000000002/11111111-1111-1111-1111-111111111111.jpg'
  where id = 'b0000000-0000-0000-0000-000000000002';
reset role;
select is((select avatar_path from public.profiles where id = 'b0000000-0000-0000-0000-000000000002'), null,
  'alice cannot change bob''s avatar_path');

-- Carol has signed in but has no profile yet: nothing to upload for.
set local role authenticated;
set local request.jwt.claims to '{"sub": "c0000000-0000-0000-0000-000000000003"}';
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values
    ('avatars', 'c0000000-0000-0000-0000-000000000003/11111111-1111-1111-1111-111111111111.jpg')$$,
  '42501', null, 'no upload before the profile exists');

set local request.jwt.claims to '{"sub": "b0000000-0000-0000-0000-000000000002"}';
select is(
  (select name from storage.objects where bucket_id = 'avatars'),
  'a0000000-0000-0000-0000-000000000001/11111111-1111-1111-1111-111111111111.jpg',
  'bob reads alice''s current photo, not the one no profile points at');
select is(
  (select avatar_path from public.profiles where id = 'a0000000-0000-0000-0000-000000000001'),
  'a0000000-0000-0000-0000-000000000001/11111111-1111-1111-1111-111111111111.jpg',
  'bob reads where alice''s photo is');
set local storage.allow_delete_query to 'true';
delete from storage.objects where bucket_id = 'avatars';
reset role;
select is((select count(*)::int from storage.objects where bucket_id = 'avatars'), 2,
  'bob cannot delete alice''s photos');
set local role authenticated;
set local request.jwt.claims to '{"sub": "a0000000-0000-0000-0000-000000000001"}';
select is((select count(*)::int from storage.objects where bucket_id = 'avatars'), 2,
  'alice reads both files in her folder');
reset role;

set local role anon;
select is((select count(*)::int from storage.objects where bucket_id = 'avatars'), 0,
  'signed-out callers read no photos');

-- Deleting the account waits for the avatar folder to be empty.
set local role authenticated;
set local request.jwt.claims to '{"sub": "a0000000-0000-0000-0000-000000000001"}';
select throws_ok($$select public.delete_account()$$, '23514', 'photos_remaining',
  'the account is not deleted while its avatar remains');
reset role;
delete from storage.objects where bucket_id = 'avatars';
set local role authenticated;
set local request.jwt.claims to '{"sub": "a0000000-0000-0000-0000-000000000001"}';
select lives_ok($$select public.delete_account()$$, 'with the folder empty, the account goes');
reset role;
select is_empty($$select 1 from public.profiles where id = 'a0000000-0000-0000-0000-000000000001'$$,
  'and its profile with it');

select * from finish();
rollback;
