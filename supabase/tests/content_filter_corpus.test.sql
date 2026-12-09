-- Corpus for the content filter: real-sounding reviews, venue names and list
-- notes that must pass, and disguised labels and insults that must not.
begin;
create extension if not exists pgtap with schema extensions;
select plan(43);

-- Allowed: words that look like a blocked term, or blocked words used to
-- describe the place rather than people.
select is(public.find_blocked_term(t), null, 'allowed: ' || t) from unnest(array[
  'Un sitio muy chulito, la terraza es chulísima',
  'Me quedé flipado con el sonido del club',
  'El concierto se ha retrasado una hora pero mereció la pena',
  'La barra estaba pringada y el baño asqueroso',
  'Ambiente de puta madre, música de diez',
  'Justo al lado de la bolera, entrada por la calle Zorrilla',
  'Fiesta de pijamas los jueves, muy divertida',
  'Canicas y futbolín al fondo, cañas a 2,50',
  'Macarrones gratis con la primera consumición',
  'Barbacoa mongola los domingos por la tarde',
  'Pasta puttanesca de madrugada, un acierto',
  'Abre de 8 a 3 y la entrada son 10 € con copa',
  'Música de los 80 y 90, mucha gente de cuarenta',
  'El portero muy majo, se entra rápido',
  'Copas en el Guirigay después del Pijama Club',
  'Un zorro pintado en la pared y luz roja',
  '¡Qué noche! Volveremos seguro',
  'Kanibal Bar: buen techno y cerveza negra bien fría',
  'Pinchan rock, punk y algo de reggaeton a última hora',
  'De puta madre de puta madre, repetimos'
]) as t;

-- Blocked: spelling variants, letters repeated or written apart, slang forms.
select isnt(public.find_blocked_term(t), null, 'blocked: ' || t) from unnest(array[
  'kaaaanis por todas partes',
  'demasiado p i j o',
  'p.i.j.o.s en la puerta',
  'menudos kinkis en la barra',
  'un gilipoyas en la barra',
  'jilipollas el portero',
  'G!LIP0LLAS',
  'el camarero es un hdp',
  'hijoputa de portero',
  'todo muy pijito',
  'lleno de pijazos',
  'el DJ es un mariconazo',
  'parece retrasado mental',
  'hijos de puta los de seguridad',
  'subnormaaal',
  'menuda tortillera',
  'el encargado un malparido',
  'cabroneees',
  'la de la puerta una puta',
  'eres un gilipollas!',
  'eres una puta!!',
  'un hijo de puta madre'
]) as t;

select is(public.find_blocked_term('Lleno de P-I-J-O-S'), 'pijo', 'the term reported is the canonical one');

select * from finish();
rollback;
