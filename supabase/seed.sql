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

-- Neighbourhood centres for presence ("por Malasaña"). Approximate, real barrios.
insert into public.zones (city_id, name, lat, lng)
select c.id, z.name, z.lat, z.lng
from (values
  ('Madrid', 'Malasaña', 40.4260, -3.7045),
  ('Madrid', 'Chueca', 40.4225, -3.6972),
  ('Madrid', 'Sol', 40.4168, -3.7038),
  ('Madrid', 'La Latina', 40.4108, -3.7110),
  ('Madrid', 'Lavapiés', 40.4088, -3.7010),
  ('Madrid', 'Huertas', 40.4145, -3.6985),
  ('Madrid', 'Ópera', 40.4180, -3.7105),
  ('Madrid', 'Conde Duque', 40.4275, -3.7105),
  ('Madrid', 'Chamberí', 40.4345, -3.7035),
  ('Madrid', 'Salamanca', 40.4285, -3.6800),
  ('Madrid', 'Argüelles', 40.4295, -3.7175),
  ('Barcelona', 'el Gòtic', 41.3830, 2.1770),
  ('Barcelona', 'el Born', 41.3852, 2.1823),
  ('Barcelona', 'el Raval', 41.3797, 2.1689),
  ('Barcelona', 'l''Eixample', 41.3915, 2.1650),
  ('Barcelona', 'Gràcia', 41.4025, 2.1565),
  ('Valencia', 'el Carmen', 39.4780, -0.3800),
  ('Valencia', 'Ruzafa', 39.4625, -0.3745),
  ('Valencia', 'Benimaclet', 39.4855, -0.3590),
  ('Valencia', 'el Cabanyal', 39.4685, -0.3290),
  ('Bilbao', 'Casco Viejo', 43.2585, -2.9235),
  ('Bilbao', 'Abando', 43.2625, -2.9340),
  ('Bilbao', 'Indautxu', 43.2610, -2.9440),
  ('Bilbao', 'Bilbao la Vieja', 43.2560, -2.9265)
) as z(city, name, lat, lng)
join public.cities c on c.name = z.city
on conflict (city_id, name) do nothing;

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
  ('b0000000-0000-0000-0000-0000000000a2', 'Rincón del Murciélago', 'cocktail_bar', 'followers', 40.4262, -3.7041),
  ('b0000000-0000-0000-0000-0000000000a3', 'Trastero Sin Nombre', 'party', 'chosen', 40.4143, -3.6998)
) as v(id, name, kind, visibility, lat, lng)
cross join (select id from public.cities where name = 'Madrid') c;

insert into public.lists (user_id, title, visibility)
values
  ('f0000000-0000-0000-0000-0000000000b0', 'Para empezar la noche', 'public'),
  ('f0000000-0000-0000-0000-0000000000b0', 'Después de las tres', 'followers');
