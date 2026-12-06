-- The weekly "¿dónde estás?" prompt: when it fires, and that it fires once.
begin;
create extension if not exists pgtap with schema extensions;
select plan(19);

select is(
  public.night_prompt_fires_at('c0000000-0000-0000-0000-000000000001', '2027-03-01', 'Europe/Madrid'),
  '2027-03-05 23:49:00+00'::timestamptz,
  'a fixed city, week and zone give a fixed instant (Saturday 00:49 in Madrid)');

-- 40 cities per week so the DST nights get slots after local midnight.
select is_empty(
  $$select z, w, local
    from unnest(array['Europe/Madrid', 'Atlantic/Canary', 'America/Mexico_City']) z,
         generate_series('2027-01-04'::date, '2027-12-27'::date, interval '7 days') g,
         lateral (select g::date as w) wk,
         lateral (select md5(i::text)::uuid as c from generate_series(1, 40) i) cities,
         lateral (select public.night_prompt_fires_at(c, w, z) at time zone z as local) l
    where not (
      (local::date = w + 4 and local::time >= '23:00')
      or (local::date = w + 5 and (local::time >= '23:00' or local::time < '02:00'))
      or (local::date = w + 6 and local::time < '02:00')
    )$$,
  'every 2027 prompt is on Friday or Saturday night, 23:00 to 02:00 local, DST weeks included');

select throws_ok(
  $$insert into public.cities (name, time_zone) values ('Marte', 'Mars/Olympus')$$,
  '23514', null, 'a city with an unknown time zone is rejected');
select throws_ok(
  $$update public.cities set time_zone = 'CET+1' where name = 'Bilbao'$$,
  '23514', null, 'a POSIX zone string is not an IANA zone');

insert into public.cities (id, name, time_zone) values
  ('c0000000-0000-0000-0000-000000000001', 'Testópolis', 'Europe/Madrid'),
  ('c0000000-0000-0000-0000-000000000002', 'Tardópolis', 'Atlantic/Canary');
insert into auth.users (id, email) values
  ('a0000000-0000-0000-0000-000000000001', 'alice@test.local'),
  ('b0000000-0000-0000-0000-000000000002', 'bob@test.local'),
  ('c0000000-0000-0000-0000-000000000003', 'carol@test.local');
insert into public.profiles (id, username, display_name, home_city_id) values
  ('a0000000-0000-0000-0000-000000000001', 'alice', 'Alice', 'c0000000-0000-0000-0000-000000000001'),
  ('b0000000-0000-0000-0000-000000000002', 'bob', 'Bob', 'c0000000-0000-0000-0000-000000000001'),
  ('c0000000-0000-0000-0000-000000000003', 'carol', 'Carol', 'c0000000-0000-0000-0000-000000000002');

select is_empty(
  $$select * from public.claim_night_prompts('2027-03-01 12:00+01')$$,
  'nothing is due on Monday');
select is_empty(
  $$select * from public.claim_night_prompts('2027-03-02 12:00+01')$$,
  'a second run before the prompt sends nothing');
select is(
  (select count(*) from public.night_prompts),
  (select count(*) from public.cities),
  'two runs schedule one prompt per city for the week');

select results_eq(
  $$select city_id, user_ids from public.claim_night_prompts(
      (select fires_at from public.night_prompts where city_id = 'c0000000-0000-0000-0000-000000000001'))
    where city_id = 'c0000000-0000-0000-0000-000000000001'$$,
  $$values ('c0000000-0000-0000-0000-000000000001'::uuid,
            array['a0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000002']::uuid[])$$,
  'at fires_at the city''s users are returned');
select is_empty(
  $$select * from public.claim_night_prompts(
      (select fires_at from public.night_prompts where city_id = 'c0000000-0000-0000-0000-000000000001'))
    where city_id = 'c0000000-0000-0000-0000-000000000001'$$,
  'a second run at the same time sends nothing');
select is_empty(
  $$select * from public.claim_night_prompts(
      (select fires_at + interval '10 minutes' from public.night_prompts where city_id = 'c0000000-0000-0000-0000-000000000001'))
    where city_id = 'c0000000-0000-0000-0000-000000000001'$$,
  'a later run sends nothing');

select is_empty(
  $$select * from public.claim_night_prompts(
      (select fires_at + interval '31 minutes' from public.night_prompts where city_id = 'c0000000-0000-0000-0000-000000000002'))
    where city_id = 'c0000000-0000-0000-0000-000000000002'$$,
  'a run 31 minutes late sends nothing');
select is(
  (select sent_at from public.night_prompts where city_id = 'c0000000-0000-0000-0000-000000000002'),
  null, 'the late prompt is never marked sent');

set local role anon;
select throws_ok($$select * from public.night_prompts$$, '42501', null, 'anon cannot read night_prompts');
select throws_ok($$select * from public.claim_night_prompts()$$, '42501', null, 'anon cannot claim');
select throws_ok($$select public.invoke_night_prompt()$$, '42501', null, 'anon cannot invoke the job');
set local role authenticated;
set local request.jwt.claims to '{"sub": "a0000000-0000-0000-0000-000000000001"}';
select throws_ok($$select * from public.night_prompts$$, '42501', null, 'authenticated cannot read night_prompts');
select throws_ok($$select * from public.claim_night_prompts()$$, '42501', null, 'authenticated cannot claim');
select throws_ok($$select public.invoke_night_prompt()$$, '42501', null, 'authenticated cannot invoke the job');
reset role;

select cron.schedule('night-prompt', '*/5 * * * *', 'select public.invoke_night_prompt()');
select is(
  (select count(*) from cron.job where jobname = 'night-prompt'),
  1::bigint, 'the cron job exists once, even after scheduling it again');

select * from finish();
rollback;
