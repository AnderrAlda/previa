-- Harder content filter (P25): catch disguised labels and insults, and stop
-- blocking words that legitimately describe a place.

-- A '!' between letters or digits reads as an i (g!lipollas); any other '!'
-- stays punctuation, so "gilipollas!" is still one word.
create or replace function public.normalize_text(input text) returns text
language sql immutable parallel safe set search_path = '' as $$
  select btrim(regexp_replace(
    translate(
      regexp_replace(lower(extensions.unaccent('extensions.unaccent'::regdictionary, input)),
        '(?<=[a-z0-9])!(?=[a-z0-9])', 'i', 'g'),
      '0134578@$', 'oieastbas'),
    '[^a-z]+', ' ', 'g'))
$$;

-- Phrases removed from the text before matching: a blocked word inside a
-- set phrase that praises or describes the place ("de puta madre").
create table public.allowed_phrases (
  phrase text primary key check (phrase <> '' and phrase = public.normalize_text(phrase)),
  created_at timestamptz not null default now()
);
-- RLS on with no policies: no client reads or edits the list.
alter table public.allowed_phrases enable row level security;

-- Matching now also catches
--   letters written apart: "p i j o", "p.i.j.o" (runs of one-letter words are joined);
--   repeated letters: "kaaani", "subnormaaal" (each letter of a term matches one or more);
--   any plural ending: pijos, cabrones, cabroneees.
-- Each letter of a term must still appear at least as many times as in the term,
-- so "bollera" does not match "bolera". Allowed phrases only excuse one-word
-- terms: "hijo de puta madre" is still caught by "hijo de puta".
create or replace function public.find_blocked_term(input text) returns text
language plpgsql stable security definer set search_path = '' as $$
declare
  padded text := ' ' || public.normalize_text(input) || ' ';
  stripped text;
  allowed text;
  hit text;
begin
  if padded is null then
    return null;
  end if;
  padded := regexp_replace(padded, '(?<= [a-z]) (?=[a-z] )', '', 'g');
  stripped := padded;
  for allowed in select a.phrase from public.allowed_phrases a loop
    stripped := regexp_replace(stripped, ' ' || allowed || '(?= )', '', 'g');
  end loop;
  select t.term into hit
  from public.blocked_terms t,
       lateral (select ' ' || regexp_replace(t.term, '([a-z])', '\1+', 'g') || '(e*s+)? ' as pattern) p
  where stripped ~ p.pattern or (t.term like '% %' and padded ~ p.pattern)
  order by t.term
  limit 1;
  return hit;
end;
$$;

-- Words that mostly describe a place, not people: a late gig ("se ha
-- retrasado"), a sticky bar ("pringada"), a dirty toilet ("asqueroso"),
-- a cute terrace ("chulito"), being amazed ("flipado"), Mongolian food.
delete from public.blocked_terms
where term in ('retrasado', 'retrasada', 'pringado', 'pringada', 'asqueroso', 'asquerosa',
  'chulito', 'chulita', 'flipado', 'flipada', 'mongola');

insert into public.allowed_phrases (phrase)
select public.normalize_text(p) from unnest(array['de puta madre']) as p
on conflict do nothing;

-- Variants and slang forms that the starter list missed.
insert into public.blocked_terms (term)
select public.normalize_text(t) from unnest(array[
  -- labels for kinds of people
  'kinki', 'quinki', 'pijito', 'pijita', 'pijazo', 'pijaza', 'cayetanito', 'cayetanita',
  'chonilla',
  -- insults and slurs
  'gilipolla', 'jilipollas', 'gilipoyas', 'jilipoyas', 'hijoputa', 'hijaputa',
  'hijueputa', 'hija de puta', 'hdp', 'malparido', 'malparida', 'malnacida',
  'retrasado mental', 'retrasada mental', 'mongolito', 'mongolita',
  'maricona', 'mariconazo', 'mariconez', 'bujarra', 'tortillera',
  'panchita', 'putón', 'zorrón'
]) as t
on conflict do nothing;
