-- Tables, enums and the structural rules from docs/architecture.md.
-- Enum labels and their order mirror packages/core/src/enums.ts.

create extension if not exists unaccent with schema extensions;

create type public.venue_kind as enum ('bar', 'cocktail_bar', 'club', 'concert', 'rave', 'party', 'event');
create type public.visibility as enum ('public', 'followers', 'chosen');
create type public.music_genre as enum (
  'techno', 'house', 'electronic', 'indie', 'rock', 'pop', 'commercial',
  'reggaeton', 'latin', 'hiphop', 'jazz', 'funk_soul', 'live', 'other'
);
create type public.crowd_age as enum ('age_18_21', 'age_22_25', 'age_26_30', 'age_31_35', 'age_36_plus');
create type public.dress_code as enum ('none', 'casual', 'smart');
create type public.door_ease as enum ('walk_in', 'queue', 'guest_list');
create type public.ambience as enum ('talk', 'dance', 'lose_yourself');

create table public.cities (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  country_code char(2) not null default 'ES',
  created_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9_.]{3,30}$'),
  display_name text not null check (char_length(display_name) between 1 and 50),
  ghost_mode boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.follows (
  follower_id uuid not null references public.profiles (id) on delete cascade,
  followee_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, followee_id),
  check (follower_id <> followee_id)
);
create index follows_followee_idx on public.follows (followee_id);

-- 'chosen' visibility: the owner's hand-picked audience.
create table public.audience_members (
  owner_id uuid not null references public.profiles (id) on delete cascade,
  member_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (owner_id, member_id),
  check (owner_id <> member_id)
);

create table public.venues (
  id uuid primary key default gen_random_uuid(),
  city_id uuid not null references public.cities (id),
  name text not null check (char_length(name) between 1 and 80),
  kind public.venue_kind not null,
  visibility public.visibility not null default 'public',
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  -- A secret venue is secret from someone's point of view: it needs an owner.
  constraint venues_secret_has_creator check (visibility = 'public' or created_by is not null)
);
create index venues_city_idx on public.venues (city_id);
create index venues_created_by_idx on public.venues (created_by);

-- Deleting a profile sets created_by to null on its venues, which the check
-- above rejects for secret venues. Those venues die with their owner.
create function public.delete_owned_secret_venues() returns trigger
language plpgsql set search_path = '' as $$
begin
  delete from public.venues where created_by = old.id and visibility <> 'public';
  return old;
end;
$$;
create trigger profiles_delete_secret_venues
  before delete on public.profiles
  for each row execute function public.delete_owned_secret_venues();

-- A night out: the diary entry. Its check-ins, in position order, are the route.
create table public.nights (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  city_id uuid not null references public.cities (id),
  night_of date not null default current_date,
  review text not null default '' check (char_length(review) <= 500),
  visibility public.visibility not null default 'public',
  created_at timestamptz not null default now(),
  unique (id, user_id)
);
create index nights_user_idx on public.nights (user_id, night_of desc);
create index nights_city_idx on public.nights (city_id);

create table public.night_companions (
  night_id uuid not null references public.nights (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  primary key (night_id, user_id)
);
create index night_companions_user_idx on public.night_companions (user_id);

create table public.checkins (
  id uuid primary key default gen_random_uuid(),
  night_id uuid not null,
  user_id uuid not null default auth.uid(),
  venue_id uuid not null references public.venues (id) on delete cascade,
  position smallint not null check (position >= 1),
  -- Storage paths in the checkin-photos bucket, always under the owner's folder.
  photo_front text not null unique,
  photo_back text not null unique,
  created_at timestamptz not null default now(),
  -- A check-in belongs to its owner's night, never to someone else's.
  foreign key (night_id, user_id) references public.nights (id, user_id) on delete cascade,
  unique (night_id, position),
  check (photo_front like user_id::text || '/%' and photo_back like user_id::text || '/%'),
  check (photo_front <> photo_back)
);
create index checkins_venue_time_idx on public.checkins (venue_id, created_at desc);
create index checkins_user_idx on public.checkins (user_id);

-- Keyed by checkin_id: no check-in, no rating. Every vibe field is required.
create table public.ratings (
  checkin_id uuid primary key references public.checkins (id) on delete cascade,
  score smallint not null check (score between 1 and 10),
  music public.music_genre[] not null
    check (cardinality(music) between 1 and 3 and array_position(music, null) is null),
  crowd_age public.crowd_age not null,
  drink_cents integer not null check (drink_cents >= 0),
  beer_cents integer not null check (beer_cents >= 0),
  entry_cents integer not null check (entry_cents >= 0),
  dress_code public.dress_code not null,
  door_ease public.door_ease not null,
  fills_at_hour smallint not null check (fills_at_hour between 0 and 23),
  empties_at_hour smallint not null check (empties_at_hour between 0 and 23),
  ambience public.ambience not null,
  review text not null default '' check (char_length(review) <= 500),
  created_at timestamptz not null default now()
);

create table public.lists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 80),
  description text not null default '' check (char_length(description) <= 500),
  visibility public.visibility not null default 'public',
  created_at timestamptz not null default now()
);
create index lists_user_idx on public.lists (user_id);

create table public.list_items (
  list_id uuid not null references public.lists (id) on delete cascade,
  venue_id uuid not null references public.venues (id) on delete cascade,
  position integer not null check (position >= 1),
  note text not null default '' check (char_length(note) <= 280),
  created_at timestamptz not null default now(),
  primary key (list_id, venue_id)
);
create index list_items_venue_idx on public.list_items (venue_id);

-- Someone saved (copied) another person's night route.
create table public.route_saves (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  night_id uuid not null references public.nights (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, night_id)
);

-- Approximate live location: a precision-6 geohash (~1 km cell), never coordinates.
create table public.presence (
  user_id uuid primary key default auth.uid() references public.profiles (id) on delete cascade,
  cell text not null check (cell ~ '^[0-9b-hjkmnp-z]{6}$'),
  updated_at timestamptz not null default now()
);

create function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
create trigger presence_touch
  before insert or update on public.presence
  for each row execute function public.touch_updated_at();

create table public.push_tokens (
  token text primary key,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  platform text not null check (platform in ('ios', 'android')),
  created_at timestamptz not null default now()
);
create index push_tokens_user_idx on public.push_tokens (user_id);
