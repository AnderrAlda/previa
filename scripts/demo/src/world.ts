// A living Madrid for local development and screenshots: invented people, venues, nights, vibes,
// lists, follows and a few people out right now. Pure and deterministic: the same `now` always
// gives the same world, so loading it twice leaves the same rows.
import { checkinPhotoPaths, CheckinId, UserId } from '@previa/core';
import type {
  Ambience,
  CrowdAge,
  Database,
  DoorEase,
  DressCode,
  MusicGenre,
  VenueKind,
  Visibility,
} from '@previa/core';
import { geohash6 } from './geohash';
import { rng, type Rng } from './random';
import { uuidV5 } from './uuid';

type Tables = Database['public']['Tables'];
type Row<T extends keyof Tables> = Tables[T]['Insert'];

export const DEMO_EMAIL = 'demo@previa.test';
export const TIME_ZONE = 'Europe/Madrid';

export type DemoUser = { id: string; email: string; username: string; display_name: string };
export type DemoVenue = Omit<Row<'venues'>, 'city_id'> & { id: string; zone: string; lat: number; lng: number };
export type DemoNight = Omit<Row<'nights'>, 'city_id'> & { id: string; user_id: string; night_of: string };
export type DemoCheckin = Row<'checkins'> & { id: string; user_id: string; created_at: string };
// Where a live person is: the zone is looked up by name, because zone ids come from the seed.
export type DemoPresence = { user_id: string; cell: string; zone: string | null };
// The stamp printed on each photo, like a disposable camera's date back. Live photos carry a
// stamp that moves with each run, so the loader draws them again every time.
export type DemoPhoto = { path: string; seed: string; stamp: string; side: 'front' | 'back'; kind: VenueKind; live: boolean };

export type World = {
  users: DemoUser[];
  venues: DemoVenue[];
  follows: Row<'follows'>[];
  audience: Row<'audience_members'>[];
  lists: (Row<'lists'> & { id: string })[];
  listItems: Row<'list_items'>[];
  nights: DemoNight[];
  checkins: DemoCheckin[];
  ratings: Row<'ratings'>[];
  routeSaves: Row<'route_saves'>[];
  presence: DemoPresence[];
  photos: DemoPhoto[];
};

// Invented people. `demo` signs in; the rest fill the city.
const PEOPLE: readonly [string, string][] = [
  ['lucia.vela', 'Lucía Vela'], ['marcos_ri', 'Marcos Riaño'], ['irene.sol', 'Irene Sol'],
  ['dani.noct', 'Dani Nocte'], ['alba.ruiz', 'Alba Ruiz'], ['hugo.mar', 'Hugo Mar'],
  ['nerea_bs', 'Nerea B.'], ['pablo.ln', 'Pablo Luna'], ['carla.oz', 'Carla Ozores'],
  ['javi.tres', 'Javi Tres'], ['marta.km', 'Marta K.'], ['sergio.vm', 'Sergio V.'],
  ['ines.lago', 'Inés Lago'], ['adrian.pz', 'Adrián Paz'], ['sara.nube', 'Sara Nube'],
  ['leo.cuatro', 'Leo Cuatro'], ['olga.ribas', 'Olga Ribas'], ['ruben.alba', 'Rubén Alba'],
  ['nora.vinilo', 'Nora Vinilo'], ['teo.garcia', 'Teo García'], ['eva.lumen', 'Eva Lumen'],
  ['gael.mora', 'Gael Mora'], ['clara.fz', 'Clara F.'], ['iker.ets', 'Iker Etxe'],
  ['maya.rey', 'Maya Rey'], ['bruno.sal', 'Bruno Sal'], ['vera.nox', 'Vera Nox'],
  ['alex.tn', 'Álex T.'], ['zoe.prado', 'Zoe Prado'], ['mario.cid', 'Mario Cid'],
  ['laura.bm', 'Laura B.'], ['oscar.ln', 'Óscar L.'],
];

// Invented venues, none of them a real place. Zones come from the seed.
const VENUES: readonly [string, VenueKind, string][] = [
  ['El Búho Tuerto', 'bar', 'Malasaña'], ['Taberna Ocho Lunas', 'bar', 'La Latina'],
  ['La Gramola Rota', 'bar', 'Malasaña'], ['Bodega del Farolero', 'bar', 'Lavapiés'],
  ['El Patio Sereno', 'bar', 'Huertas'], ['Caña y Media', 'bar', 'Sol'],
  ['La Escalera Torcida', 'bar', 'Conde Duque'], ['Bar Remanso', 'bar', 'Chamberí'],
  ['El Tranvía Azul', 'bar', 'Argüelles'], ['Casa Desvelo', 'bar', 'Lavapiés'],
  ['Taberna del Eco', 'bar', 'La Latina'], ['La Lámpara Verde', 'bar', 'Chueca'],
  ['Cóctel Mercurio', 'cocktail_bar', 'Chueca'], ['Gin Medianoche', 'cocktail_bar', 'Huertas'],
  ['Alambique Rosa', 'cocktail_bar', 'Malasaña'], ['El Vaso Alto', 'cocktail_bar', 'Salamanca'],
  ['Barra Cometa', 'cocktail_bar', 'Ópera'], ['Destilería Nocturna', 'cocktail_bar', 'Conde Duque'],
  ['Hielo Picado', 'cocktail_bar', 'Chamberí'], ['Licor de Sombra', 'cocktail_bar', 'Sol'],
  ['Sala Cobalto', 'club', 'Malasaña'], ['Club Fósforo', 'club', 'Chueca'],
  ['Subsuelo', 'club', 'Sol'], ['La Caldera', 'club', 'Huertas'],
  ['Club Espiral', 'club', 'Ópera'], ['Pista Ámbar', 'club', 'Salamanca'],
  ['Discoteca Telón', 'club', 'Argüelles'], ['Bajo Cero', 'club', 'Lavapiés'],
  ['Nave Hertz', 'rave', 'Lavapiés'], ['Almacén 404', 'rave', 'La Latina'],
  ['Galpón Estático', 'rave', 'Lavapiés'], ['Sala Dínamo', 'concert', 'Malasaña'],
  ['Teatro del Ruido', 'concert', 'Conde Duque'], ['Auditorio Pequeño', 'concert', 'Chamberí'],
  ['Sala Clandestina', 'concert', 'Huertas'], ['Azotea Polar', 'party', 'Sol'],
  ['Fiesta en el Garaje', 'party', 'Chueca'], ['Terraza Satélite', 'party', 'Argüelles'],
  ['Matiné del Domingo', 'event', 'La Latina'], ['Mercado de Noche', 'event', 'Malasaña'],
  ['Feria del Vinilo', 'event', 'Conde Duque'], ['Sesión Vermú', 'event', 'Lavapiés'],
];

// Secret places some of them keep: [owner, name, kind, zone, visibility].
const SECRET_VENUES: readonly [string, string, VenueKind, string, Visibility][] = [
  ['nora.vinilo', 'El Piso de Nora', 'party', 'Malasaña', 'chosen'],
  ['dani.noct', 'Sótano Sin Cartel', 'rave', 'Lavapiés', 'followers'],
  ['demo', 'La Terraza de Arriba', 'party', 'Chamberí', 'chosen'],
];

// Zone centres, copied from the seed so the world is pure; the loader resolves ids by name.
export const ZONES: Readonly<Record<string, readonly [number, number]>> = {
  Malasaña: [40.426, -3.7045], Chueca: [40.4225, -3.6972], Sol: [40.4168, -3.7038],
  'La Latina': [40.4108, -3.711], Lavapiés: [40.4088, -3.701], Huertas: [40.4145, -3.6985],
  Ópera: [40.418, -3.7105], 'Conde Duque': [40.4275, -3.7105], Chamberí: [40.4345, -3.7035],
  Salamanca: [40.4285, -3.68], Argüelles: [40.4295, -3.7175],
};

// The zone `public.publish_presence` names: the nearest centre within 3 km.
export function nearestZone(lat: number, lng: number): string | null {
  const d2 = ([zlat, zlng]: readonly [number, number]) => (zlat - lat) ** 2 + ((zlng - lng) * Math.cos((lat * Math.PI) / 180)) ** 2;
  const [name, centre] = Object.entries(ZONES).sort(([, a], [, b]) => d2(a) - d2(b))[0]!;
  return d2(centre) < (3 / 111.32) ** 2 ? name : null;
}

type Vibe = {
  genres: MusicGenre[];
  ambience: Ambience[];
  ages: CrowdAge[];
  drink: [number, number];
  entry: [number, number];
  door: DoorEase[];
  dress: DressCode[];
  fills: number[];
  empties: number[];
};

const VIBES: Record<VenueKind, Vibe> = {
  bar: { genres: ['indie', 'rock', 'pop', 'funk_soul', 'jazz'], ambience: ['talk', 'talk', 'dance'], ages: ['age_22_25', 'age_26_30', 'age_31_35'], drink: [350, 700], entry: [0, 0], door: ['walk_in'], dress: ['none', 'casual'], fills: [21, 22, 23], empties: [1, 2] },
  cocktail_bar: { genres: ['jazz', 'funk_soul', 'house', 'pop'], ambience: ['talk', 'talk', 'dance'], ages: ['age_26_30', 'age_31_35', 'age_36_plus'], drink: [900, 1400], entry: [0, 0], door: ['walk_in', 'queue'], dress: ['casual', 'smart'], fills: [22, 23, 0], empties: [2, 3] },
  club: { genres: ['commercial', 'reggaeton', 'house', 'pop', 'latin', 'electronic', 'indie'], ambience: ['dance', 'dance', 'lose_yourself'], ages: ['age_18_21', 'age_22_25', 'age_26_30'], drink: [900, 1300], entry: [1000, 2000], door: ['queue', 'guest_list', 'queue'], dress: ['casual', 'smart'], fills: [1, 2], empties: [5, 6] },
  rave: { genres: ['techno', 'electronic', 'house'], ambience: ['lose_yourself', 'lose_yourself', 'dance'], ages: ['age_22_25', 'age_26_30'], drink: [800, 1100], entry: [1500, 2500], door: ['queue', 'guest_list'], dress: ['none', 'casual'], fills: [2, 3], empties: [7, 8, 9] },
  concert: { genres: ['live', 'indie', 'rock', 'hiphop', 'jazz'], ambience: ['dance', 'talk'], ages: ['age_22_25', 'age_26_30', 'age_31_35'], drink: [500, 800], entry: [800, 1800], door: ['walk_in', 'queue'], dress: ['none', 'casual'], fills: [21, 22], empties: [0, 1] },
  party: { genres: ['pop', 'reggaeton', 'hiphop', 'house', 'other'], ambience: ['dance', 'lose_yourself'], ages: ['age_18_21', 'age_22_25'], drink: [500, 900], entry: [0, 1000], door: ['walk_in', 'guest_list'], dress: ['none', 'casual'], fills: [0, 1], empties: [4, 5, 6] },
  event: { genres: ['live', 'other', 'funk_soul', 'latin'], ambience: ['talk', 'dance'], ages: ['age_26_30', 'age_31_35', 'age_36_plus'], drink: [400, 700], entry: [0, 1200], door: ['walk_in'], dress: ['none', 'casual'], fills: [20, 21, 22], empties: [0, 1, 2] },
};

// The order a night usually goes in: something to start, something in the middle, a place to close.
const STAGE: Record<VenueKind, number> = { bar: 0, cocktail_bar: 0, event: 0, concert: 1, party: 1, club: 2, rave: 2 };

const NIGHT_REVIEWS = [
  'Empezamos tranquis y acabamos viendo amanecer.', 'La mejor noche del mes, sin discusión.',
  'Mucha cola pero mereció la pena.', 'Plan improvisado que salió redondo.',
  'Se nos fue de las manos, como siempre.', 'Cañas, concierto y a casa pronto. Por una vez.',
  'El DJ de la segunda parada nos salvó la noche.', 'Noche de hablar mucho y bailar poco.',
];
const RATING_REVIEWS = [
  'Buena música y la barra rápida.', 'Precios razonables para la zona.', 'Se llena muy pronto, ve antes.',
  'El sonido, impecable.', 'Ambiente majo, gente de todas las edades.', 'La puerta un poco seria.',
  'Para hablar sin gritar.', 'Pinchan lo que nadie más pincha.',
];
const LISTS: readonly [string, string, string, Visibility, string[]][] = [
  ['demo', 'Mis imprescindibles', 'Donde acabo siempre aunque diga que no.', 'public', ['El Búho Tuerto', 'Cóctel Mercurio', 'Sala Cobalto', 'Nave Hertz', 'Sala Dínamo']],
  ['demo', 'Para la próxima', 'Pendientes que me han recomendado.', 'chosen', ['Gin Medianoche', 'Almacén 404', 'Azotea Polar', 'La Terraza de Arriba']],
  ['lucia.vela', 'Primera ronda en Malasaña', 'Para quedar antes de las once.', 'public', ['La Gramola Rota', 'Alambique Rosa', 'El Búho Tuerto', 'Mercado de Noche']],
  ['marcos_ri', 'Techno hasta el lunes', 'Si no sales de día, no cuenta.', 'public', ['Nave Hertz', 'Almacén 404', 'Galpón Estático', 'Bajo Cero']],
  ['irene.sol', 'Cócteles que valen lo que cuestan', 'Sin humo y con hielo bueno.', 'public', ['Cóctel Mercurio', 'Gin Medianoche', 'Barra Cometa', 'Hielo Picado', 'El Vaso Alto']],
  ['dani.noct', 'Conciertos pequeños', 'Salas donde ves al grupo de cerca.', 'public', ['Sala Dínamo', 'Teatro del Ruido', 'Auditorio Pequeño', 'Sala Clandestina']],
  ['nora.vinilo', 'Solo para los míos', 'No lo compartas.', 'chosen', ['El Piso de Nora', 'Taberna del Eco', 'Sesión Vermú']],
  ['alba.ruiz', 'Bailar sin pagar entrada', 'Gratis y hasta tarde.', 'public', ['Fiesta en el Garaje', 'Azotea Polar', 'La Lámpara Verde', 'Caña y Media']],
  ['hugo.mar', 'Lavapiés de noche', 'El barrio en cuatro paradas.', 'followers', ['Bodega del Farolero', 'Casa Desvelo', 'Bajo Cero', 'Nave Hertz']],
  ['carla.oz', 'Domingos largos', 'Matinés y vermú.', 'public', ['Matiné del Domingo', 'Sesión Vermú', 'Taberna Ocho Lunas']],
  ['javi.tres', 'Cerrar la noche', 'Cuando todo cierra.', 'followers', ['Subsuelo', 'Club Espiral', 'La Caldera', 'Pista Ámbar']],
];

// Who goes out how much. Locals reach the 20-night badge; `demo` is one of them.
const LOCALS = new Set(['demo', 'lucia.vela', 'marcos_ri', 'dani.noct', 'nora.vinilo']);
// Out right now. All but `vera.nox` are followed by `demo`.
const LIVE = ['lucia.vela', 'irene.sol', 'hugo.mar', 'alba.ruiz', 'javi.tres', 'vera.nox'];
// `demo` follows these: a dozen and then some.
const DEMO_FOLLOWS = [
  'lucia.vela', 'marcos_ri', 'irene.sol', 'dani.noct', 'alba.ruiz', 'hugo.mar', 'nerea_bs',
  'pablo.ln', 'carla.oz', 'javi.tres', 'nora.vinilo', 'ines.lago', 'sara.nube', 'leo.cuatro',
];

const DAY_MS = 86_400_000;

// The night a moment belongs to, as the database computes it: local time minus 8 hours.
export function nightOf(at: Date, timeZone = TIME_ZONE): string {
  return localDate(new Date(at.getTime() - 8 * 3_600_000), timeZone);
}

function localDate(at: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(at);
}

export function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

// The instant of a local wall-clock time; `minutes` may run past midnight into the next day.
export function localInstant(date: string, minutes: number, timeZone = TIME_ZONE): Date {
  const wall = Date.parse(`${date}T00:00:00Z`) + minutes * 60_000;
  // Correct by the zone's offset at that moment; twice covers a daylight-saving jump.
  let at = wall;
  for (let i = 0; i < 2; i++) at = wall - offsetMs(new Date(at), timeZone);
  return new Date(at);
}

function offsetMs(at: Date, timeZone: string): number {
  const name = new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'longOffset' })
    .formatToParts(at)
    .find((p) => p.type === 'timeZoneName')!.value; // "GMT+01:00"
  const m = /GMT([+-])(\d\d):(\d\d)/.exec(name);
  if (!m) return 0;
  return (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3])) * 60_000;
}

function stampOf(at: Date): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: TIME_ZONE, year: '2-digit', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(at);
  const p = (t: string) => parts.find((x) => x.type === t)!.value;
  return `'${p('year')} ${p('month')} ${p('day')}  ${p('hour')}:${p('minute')}`;
}

function jitter(r: Rng, [lat, lng]: readonly [number, number]): [number, number] {
  const round = (n: number) => Math.round(n * 1e5) / 1e5;
  return [round(lat + (r.next() - 0.5) * 0.006), round(lng + (r.next() - 0.5) * 0.008)];
}

export function buildWorld(now: Date): World {
  const r = rng('previa-demo');
  const tonight = nightOf(now);

  const users: DemoUser[] = [['demo', 'Demo'] as [string, string], ...PEOPLE].map(([username, display_name]) => ({
    id: uuidV5(`user:${username}`),
    email: username === 'demo' ? DEMO_EMAIL : `${username.replaceAll('_', '.')}@demo.previa.test`,
    username,
    display_name,
  }));
  const user = (username: string) => users.find((u) => u.username === username)!;
  const demo = user('demo');
  const others = users.filter((u) => u !== demo);

  // Public venues are credited to whoever "added" them, so the loader can find its own rows.
  const venues: DemoVenue[] = [
    ...VENUES.map(([name, kind, zone], i) => {
      const [lat, lng] = jitter(r, ZONES[zone]!);
      return { id: uuidV5(`venue:${name}`), name, kind, zone, lat, lng, visibility: 'public' as Visibility, created_by: others[i % others.length]!.id };
    }),
    ...SECRET_VENUES.map(([owner, name, kind, zone, visibility]) => {
      const [lat, lng] = jitter(r, ZONES[zone]!);
      return { id: uuidV5(`venue:${name}`), name, kind, zone, lat, lng, visibility, created_by: user(owner).id };
    }),
  ];
  const venue = (name: string) => venues.find((v) => v.name === name)!;
  const publicVenues = venues.filter((v) => v.visibility === 'public');

  const follows: Row<'follows'>[] = DEMO_FOLLOWS.map((u) => ({ follower_id: demo.id, followee_id: user(u).id }));
  for (const u of others) {
    const pool = others.filter((o) => o !== u);
    for (const o of r.sample(pool, r.int(5, 11))) follows.push({ follower_id: u.id, followee_id: o.id });
    if (r.next() < 0.45) follows.push({ follower_id: u.id, followee_id: demo.id });
  }
  const follows_ = (a: DemoUser, b: DemoUser) => follows.some((f) => f.follower_id === a.id && f.followee_id === b.id);

  // Chosen audiences: every owner of a chosen venue or list picks a few people, `demo` among them.
  const audience: Row<'audience_members'>[] = [];
  for (const owner of ['nora.vinilo', 'demo']) {
    const members = owner === 'demo' ? r.sample(others, 5) : [demo, ...r.sample(others.filter((o) => o.username !== owner), 4)];
    for (const m of members) audience.push({ owner_id: user(owner).id, member_id: m.id });
  }

  const lists = LISTS.map(([owner, title, description, visibility]) => ({
    id: uuidV5(`list:${owner}:${title}`), user_id: user(owner).id, title, description, visibility,
  }));
  const listItems: Row<'list_items'>[] = LISTS.flatMap(([owner, title, , , names]) =>
    names.map((name, i) => ({
      list_id: uuidV5(`list:${owner}:${title}`), venue_id: venue(name).id, position: i + 1,
      note: r.next() < 0.5 ? r.pick(RATING_REVIEWS) : '',
    })),
  );

  const nights: DemoNight[] = [];
  const checkins: DemoCheckin[] = [];
  const ratings: Row<'ratings'>[] = [];
  const photos: DemoPhoto[] = [];

  // Venues a person may check in at: public ones, plus secret ones they can see.
  const visibleTo = (u: DemoUser) =>
    venues.filter((v) => {
      if (v.visibility === 'public' || v.created_by === u.id) return true;
      const owner = users.find((o) => o.id === v.created_by)!;
      if (v.visibility === 'followers') return follows_(u, owner);
      return audience.some((a) => a.owner_id === owner.id && a.member_id === u.id);
    });

  // Each night draws from its own seed, so a night keeps its route, times and photos when a
  // later run, on another day, picks the same date again.
  function addNight(u: DemoUser, night_of: string, live: boolean) {
    const id = uuidV5(`night:${u.username}:${night_of}`);
    const r = rng(id);
    const stops = live ? r.int(1, 2) : r.weightedPick([1, 2, 3, 4], [15, 35, 35, 15]);
    nights.push({
      id, user_id: u.id, night_of,
      review: !live && r.next() < 0.4 ? r.pick(NIGHT_REVIEWS) : '',
      visibility: r.next() < 0.88 ? 'public' : 'followers',
    });
    const pool = visibleTo(u);
    const zone = r.pick(Object.keys(ZONES));
    // One stage per stop, never going backwards, mostly in the same part of town.
    const stages = Array.from({ length: stops }, (_, i) => Math.min(2, Math.round((i * 2) / Math.max(1, stops - 1))));
    let minutes = r.int(21 * 60 + 15, 23 * 60 + 30);
    const used = new Set<string>();
    stages.forEach((stage, i) => {
      const fits = pool.filter((v) => STAGE[v.kind] === stage && !used.has(v.id));
      const near = fits.filter((v) => v.zone === zone);
      const v = r.pick(near.length > 0 && r.next() < 0.6 ? near : fits);
      used.add(v.id);
      // Live stops happened in the last hours, but never before tonight began.
      const recent = now.getTime() - (stops - 1 - i) * 50 * 60_000 - r.int(5, 30) * 60_000;
      const at = live
        ? new Date(Math.min(now.getTime() - (stops - i) * 60_000, Math.max(recent, localInstant(night_of, 8 * 60).getTime())))
        : localInstant(night_of, minutes);
      const checkinId = uuidV5(`checkin:${id}:${i + 1}`);
      const paths = checkinPhotoPaths(UserId.parse(u.id), CheckinId.parse(checkinId));
      checkins.push({ id: checkinId, night_id: id, user_id: u.id, venue_id: v.id, position: i + 1, photo_front: paths.front, photo_back: paths.back, created_at: at.toISOString() });
      const stamp = stampOf(at);
      photos.push({ path: paths.back, seed: `${checkinId}:back`, stamp, side: 'back', kind: v.kind, live });
      photos.push({ path: paths.front, seed: `${checkinId}:front`, stamp, side: 'front', kind: v.kind, live });
      if (r.next() < 0.75) ratings.push(rate(r, checkinId, VIBES[v.kind]));
      minutes += r.int(60, 130);
    });
  }

  // Thursday to Saturday nights are the likely ones.
  const weight = (date: string) => [0.25, 0.2, 0.25, 0.35, 1, 1.4, 1.3][new Date(`${date}T00:00:00Z`).getUTCDay()]!;
  for (const u of users) {
    const local = LOCALS.has(u.username);
    const casual = !local && r.next() < 0.35;
    const [count, span] = local ? [r.int(20, 24), 75] : casual ? [r.int(2, 4), 30] : [r.int(5, 10), 45];
    const days = r.weightedSample(Array.from({ length: span }, (_, i) => addDays(tonight, -(i + 1))), weight, count);
    for (const day of days.sort().reverse()) addNight(u, day, false);
  }

  const presence: DemoPresence[] = [];
  for (const username of LIVE) {
    const u = user(username);
    addNight(u, tonight, true);
    const last = checkins[checkins.length - 1]!;
    const v = venues.find((x) => x.id === last.venue_id)!;
    presence.push({ user_id: u.id, cell: geohash6(v.lat, v.lng), zone: nearestZone(v.lat, v.lng) });
  }

  // `demo` has saved a few routes of the people it follows.
  const followed = nights.filter((n) => DEMO_FOLLOWS.some((f) => user(f).id === n.user_id) && n.night_of !== tonight && n.visibility === 'public');
  const routeSaves = r.sample(followed, 4).map((n) => ({ user_id: demo.id, night_id: n.id }));

  return { users, venues, follows, audience, lists, listItems, nights, checkins, ratings, routeSaves, presence, photos };
}

function rate(r: Rng, checkin_id: string, vibe: Vibe): Row<'ratings'> {
  const cents = ([lo, hi]: [number, number]) => Math.round((lo + r.next() * (hi - lo)) / 50) * 50;
  const drink = cents(vibe.drink);
  return {
    checkin_id,
    score: r.weightedPick([5, 6, 7, 8, 9, 10], [4, 8, 20, 30, 25, 13]),
    music: r.sample(vibe.genres, r.int(1, Math.min(3, vibe.genres.length))),
    crowd_age: r.pick(vibe.ages),
    drink_cents: drink,
    beer_cents: Math.round((drink * 0.45) / 50) * 50,
    entry_cents: cents(vibe.entry),
    dress_code: r.pick(vibe.dress),
    door_ease: r.pick(vibe.door),
    fills_at_hour: r.pick(vibe.fills),
    empties_at_hour: r.pick(vibe.empties),
    ambience: r.pick(vibe.ambience),
    review: r.next() < 0.3 ? r.pick(RATING_REVIEWS) : '',
  };
}
