-- Content filter: no labels for kinds of people, no insults. Postgres is the
-- only boundary every client crosses, so the filter runs here as triggers.

-- lower + unaccent + basic leetspeak, then every non-letter becomes one space.
create function public.normalize_text(input text) returns text
language sql immutable parallel safe set search_path = '' as $$
  select btrim(regexp_replace(
    translate(lower(extensions.unaccent('extensions.unaccent'::regdictionary, input)), '0134578@$', 'oieastbas'),
    '[^a-z]+', ' ', 'g'))
$$;

-- Terms are stored already normalized: whole words, matched with an optional
-- plural (kani -> kanis, cabron -> cabrones). Multi-word terms are allowed.
create table public.blocked_terms (
  term text primary key check (term <> '' and term = public.normalize_text(term)),
  created_at timestamptz not null default now()
);
-- RLS on with no policies: no client reads or edits the list.
alter table public.blocked_terms enable row level security;

-- The first blocked term found in the text, or null when the text is clean.
-- Callable as an RPC so the app can check a draft before submitting.
create function public.find_blocked_term(input text) returns text
language sql stable security definer set search_path = '' as $$
  select t.term
  from public.blocked_terms t,
       (select ' ' || public.normalize_text(input) || ' ' as padded) n
  where n.padded ~ (' ' || t.term || '(e?s)? ')
  order by t.term
  limit 1
$$;

-- Trigger arguments name the text columns to check.
-- Raises SQLSTATE PV001 / message 'content_blocked'; detail is JSON
-- {"column": ..., "term": ...}; hint is the copy the app can show.
create function public.enforce_content_filter() returns trigger
language plpgsql set search_path = '' as $$
declare
  fields jsonb := to_jsonb(new);
  col text;
  hit text;
begin
  foreach col in array tg_argv loop
    hit := public.find_blocked_term(fields ->> col);
    if hit is not null then
      raise exception using
        errcode = 'PV001',
        message = 'content_blocked',
        detail = jsonb_build_object('column', col, 'term', hit)::text,
        hint = 'Describe el sitio, no a la gente. Quita etiquetas e insultos.';
    end if;
  end loop;
  return new;
end;
$$;

create trigger nights_content_filter before insert or update of review on public.nights
  for each row execute function public.enforce_content_filter('review');
create trigger ratings_content_filter before insert or update of review on public.ratings
  for each row execute function public.enforce_content_filter('review');
create trigger lists_content_filter before insert or update of title, description on public.lists
  for each row execute function public.enforce_content_filter('title', 'description');
create trigger list_items_content_filter before insert or update of note on public.list_items
  for each row execute function public.enforce_content_filter('note');
create trigger venues_content_filter before insert or update of name on public.venues
  for each row execute function public.enforce_content_filter('name');
create trigger profiles_content_filter before insert or update of username, display_name on public.profiles
  for each row execute function public.enforce_content_filter('username', 'display_name');

-- Starter list. Labels for kinds of people first, then common insults.
insert into public.blocked_terms (term)
select public.normalize_text(t) from unnest(array[
  -- labels for kinds of people
  'kani', 'cani', 'choni', 'pijo', 'pija', 'pijipi', 'cayetano', 'cayetana',
  'perroflauta', 'poligonero', 'poligonera', 'garrulo', 'garrula', 'chusma',
  'gentuza', 'quinqui', 'macarra', 'niñato', 'niñata', 'guiri', 'postureta',
  'hipster', 'flipado', 'flipada', 'canallita', 'chulito', 'chulita',
  -- insults and slurs
  'gilipollas', 'imbécil', 'idiota', 'subnormal', 'retrasado', 'retrasada',
  'mongolo', 'mongola', 'estúpido', 'estúpida', 'puta', 'puto', 'zorra',
  'cabrón', 'cabrona', 'maricón', 'marica', 'bollera', 'travelo', 'sudaca',
  'panchito', 'negrata', 'hijo de puta', 'malnacido', 'capullo', 'pringado',
  'pringada', 'asqueroso', 'asquerosa', 'escoria', 'basura humana'
]) as t
on conflict do nothing;
