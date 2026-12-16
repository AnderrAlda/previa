-- English corpus for the content filter (#98): travellers' reviews that must
-- pass, and English insults and labels, plain or disguised, that must not.
begin;
create extension if not exists pgtap with schema extensions;
select plan(19);

select is(public.find_blocked_term(t), null, 'allowed: ' || t) from unnest(array[
  'Great cocktails, the bartender knew his stuff',
  'Cock and Bull pub, then techno until 6',
  'Stepped out for a fag break, the queue was gone',
  'Gypsy jazz on thursdays, cheap beer',
  'Bloody brilliant night, the DJ was sick',
  'Fucking great sound system, packed by 2',
  'Scunthorpe lads on tour, very friendly door',
  'Basic but cheap, good for a first drink',
  'Best dyke bar in town, great pool table'
]) as t;

select isnt(public.find_blocked_term(t), null, 'blocked: ' || t) from unnest(array[
  'the bouncer is a total wanker',
  'full of chavs on a saturday',
  'what a d!ckhead at the door',
  'c u n t behind the bar',
  'r3tard music for r3tards',
  'only basic bitches and lads',
  'the manager is a son of a bitch',
  'twaaaat',
  'Bunch of SLUTS',
  'some motherfuckers spilled my drink'
]) as t;

select * from finish();
rollback;
