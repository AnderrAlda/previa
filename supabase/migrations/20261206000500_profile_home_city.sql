-- Every profile has a home city, chosen during onboarding. The prompt and the
-- local badges are per city, so a profile without one cannot exist.
alter table public.profiles
  add column home_city_id uuid not null references public.cities (id);
create index profiles_home_city_idx on public.profiles (home_city_id);
