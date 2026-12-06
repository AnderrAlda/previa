-- Local starter data: launch cities and invented example venues (not real businesses).

insert into public.cities (name) values
  ('Madrid'), ('Barcelona'), ('Valencia'), ('Bilbao')
on conflict (name) do nothing;

insert into public.venues (city_id, name, kind)
select c.id, v.name, v.kind::public.venue_kind
from (values
  ('Madrid', 'La Polilla Insomne', 'bar'),
  ('Madrid', 'Vermut y Vinilo', 'cocktail_bar'),
  ('Madrid', 'Sótano Nueve', 'club'),
  ('Madrid', 'Nave Lumbre', 'rave'),
  ('Madrid', 'Sala Quinqué', 'concert'),
  ('Barcelona', 'El Gat Desvetllat', 'bar'),
  ('Barcelona', 'Coctelería Marea Baixa', 'cocktail_bar'),
  ('Barcelona', 'Fàbrica de Fum', 'club'),
  ('Barcelona', 'Terrat Elèctric', 'party'),
  ('Barcelona', 'Sala Rellotge', 'concert'),
  ('Valencia', 'La Barraca Blava', 'bar'),
  ('Valencia', 'Horchata y Hielo', 'cocktail_bar'),
  ('Valencia', 'Club Albufera Nocturna', 'club'),
  ('Valencia', 'Nau Taronja', 'rave'),
  ('Valencia', 'Festa del Carrer Fosc', 'event'),
  ('Bilbao', 'Txoko Desvelado', 'bar'),
  ('Bilbao', 'Ría de Gin', 'cocktail_bar'),
  ('Bilbao', 'Herrería Club', 'club'),
  ('Bilbao', 'Pabellón Óxido', 'concert'),
  ('Bilbao', 'Lonja Ruido', 'party')
) as v(city, name, kind)
join public.cities c on c.name = v.city;

-- Verification user (.claude/skills/verify). A returning user with a profile,
-- so it signs in straight to the tabs. The code arrives in local mailpit.
-- GoTrue scans the token columns as strings, so they must be '' and not null.
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change,
  email_change_token_current, phone_change, phone_change_token, reauthentication_token
) values (
  '00000000-0000-0000-0000-000000000000', 'f0000000-0000-0000-0000-00000000000f',
  'authenticated', 'authenticated', 'prueba@previa.test', '', now(),
  '{"provider": "email", "providers": ["email"]}', '{}', now(), now(),
  '', '', '', '', '', '', '', ''
);

insert into auth.identities (user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
values (
  'f0000000-0000-0000-0000-00000000000f', 'f0000000-0000-0000-0000-00000000000f', 'email',
  '{"sub": "f0000000-0000-0000-0000-00000000000f", "email": "prueba@previa.test", "email_verified": true}',
  now(), now(), now()
);

insert into public.profiles (id, username, display_name, home_city_id)
values (
  'f0000000-0000-0000-0000-00000000000f', 'prueba', 'Prueba',
  (select id from public.cities where name = 'Madrid')
);
