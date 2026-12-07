-- Local starter data: launch cities and invented example venues (not real businesses).

insert into public.cities (name) values
  ('Madrid'), ('Barcelona'), ('Valencia'), ('Bilbao')
on conflict (name) do nothing;

insert into public.venues (city_id, name, kind, lat, lng)
select c.id, v.name, v.kind::public.venue_kind, v.lat, v.lng
from (values
  ('Madrid', 'La Polilla Insomne', 'bar', 40.4203, -3.7052),
  ('Madrid', 'Vermut y Vinilo', 'cocktail_bar', 40.4155, -3.7074),
  ('Madrid', 'Sótano Nueve', 'club', 40.4228, -3.6991),
  ('Madrid', 'Nave Lumbre', 'rave', 40.4121, -3.7015),
  ('Madrid', 'Sala Quinqué', 'concert', 40.4189, -3.7118),
  ('Barcelona', 'El Gat Desvetllat', 'bar', 41.3874, 2.1686),
  ('Barcelona', 'Coctelería Marea Baixa', 'cocktail_bar', 41.3921, 2.1754),
  ('Barcelona', 'Fàbrica de Fum', 'club', 41.3849, 2.1772),
  ('Barcelona', 'Terrat Elèctric', 'party', 41.3955, 2.1631),
  ('Barcelona', 'Sala Rellotge', 'concert', 41.3902, 2.1698),
  ('Valencia', 'La Barraca Blava', 'bar', 39.4699, -0.3763),
  ('Valencia', 'Horchata y Hielo', 'cocktail_bar', 39.4737, -0.3791),
  ('Valencia', 'Club Albufera Nocturna', 'club', 39.4662, -0.3721),
  ('Valencia', 'Nau Taronja', 'rave', 39.4721, -0.3842),
  ('Valencia', 'Festa del Carrer Fosc', 'event', 39.4688, -0.3809),
  ('Bilbao', 'Txoko Desvelado', 'bar', 43.263, -2.935),
  ('Bilbao', 'Ría de Gin', 'cocktail_bar', 43.2604, -2.9312),
  ('Bilbao', 'Herrería Club', 'club', 43.2578, -2.9246),
  ('Bilbao', 'Pabellón Óxido', 'concert', 43.2651, -2.9289),
  ('Bilbao', 'Lonja Ruido', 'party', 43.2617, -2.9401)
) as v(city, name, kind, lat, lng)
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

-- A second user for the social flows (follow, someone else's profile). `prueba` does not follow
-- them, so only the public venue and list are visible until the follow happens.
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change,
  email_change_token_current, phone_change, phone_change_token, reauthentication_token
) values (
  '00000000-0000-0000-0000-000000000000', 'f0000000-0000-0000-0000-0000000000b0',
  'authenticated', 'authenticated', 'noche@previa.test', '', now(),
  '{"provider": "email", "providers": ["email"]}', '{}', now(), now(),
  '', '', '', '', '', '', '', ''
);

insert into auth.identities (user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
values (
  'f0000000-0000-0000-0000-0000000000b0', 'f0000000-0000-0000-0000-0000000000b0', 'email',
  '{"sub": "f0000000-0000-0000-0000-0000000000b0", "email": "noche@previa.test", "email_verified": true}',
  now(), now(), now()
);

insert into public.profiles (id, username, display_name, home_city_id)
values (
  'f0000000-0000-0000-0000-0000000000b0', 'noctambula', 'Noctámbula',
  (select id from public.cities where name = 'Madrid')
);

insert into public.venues (id, city_id, name, kind, visibility, created_by, lat, lng)
select v.id::uuid, c.id, v.name, v.kind::public.venue_kind, v.visibility::public.visibility,
  'f0000000-0000-0000-0000-0000000000b0', v.lat, v.lng
from (values
  ('b0000000-0000-0000-0000-0000000000a1', 'Terraza Luciérnaga', 'bar', 'public', 40.4172, -3.7031),
  ('b0000000-0000-0000-0000-0000000000a2', 'Rincón del Murciélago', 'cocktail_bar', 'followers', 40.4196, -3.7089),
  ('b0000000-0000-0000-0000-0000000000a3', 'Trastero Sin Nombre', 'party', 'chosen', 40.4143, -3.6998)
) as v(id, name, kind, visibility, lat, lng)
cross join (select id from public.cities where name = 'Madrid') c;

insert into public.lists (user_id, title, visibility)
values
  ('f0000000-0000-0000-0000-0000000000b0', 'Para empezar la noche', 'public'),
  ('f0000000-0000-0000-0000-0000000000b0', 'Después de las tres', 'followers');
