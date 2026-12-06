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
