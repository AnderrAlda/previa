import { z } from 'zod';
import { MUSIC_GENRES, VENUE_KINDS } from './enums';
import { CheckinId, NightId, UserId, VenueId } from './ids';
import { Username } from './profile';

export const NIGHT_REVIEW_MAX = 500;

// One select for the diary and for a single night: the route, the people and the city's clock.
export const NIGHT_SELECT =
  'id, user_id, night_of, review, city:cities(time_zone), ' +
  'stops:checkins(id, position, created_at, photo_front, photo_back, venue:venues(id, name, kind), rating:ratings(music)), ' +
  'companions:night_companions(user:profiles(id, username, display_name))';

const Stop = z.object({
  id: CheckinId,
  position: z.int().positive(),
  created_at: z.string(),
  photo_front: z.string(),
  photo_back: z.string(),
  venue: z.object({ id: VenueId, name: z.string(), kind: z.enum(VENUE_KINDS) }).nullable(),
  // Your note at this stop, one-to-one with the check-in; only its genres travel.
  rating: z.object({ music: z.array(z.enum(MUSIC_GENRES)) }).nullable().optional(),
});

export const Companion = z.object({ id: UserId, username: Username, display_name: z.string() }).transform((p) => ({
  id: p.id,
  username: p.username,
  displayName: p.display_name,
}));
export type Companion = z.infer<typeof Companion>;

export const Night = z
  .object({
    id: NightId,
    user_id: UserId,
    night_of: z.iso.date(),
    review: z.string().max(NIGHT_REVIEW_MAX),
    city: z.object({ time_zone: z.string() }),
    stops: z.array(Stop),
    companions: z.array(z.object({ user: Companion })),
  })
  .transform((row) => ({
    id: row.id,
    owner: row.user_id,
    nightOf: row.night_of,
    review: row.review,
    timeZone: row.city.time_zone,
    stops: row.stops
      .flatMap(({ venue, rating, ...s }) =>
        venue === null
          ? []
          : [
              {
                id: s.id,
                position: s.position,
                at: s.created_at,
                venue,
                music: rating?.music ?? [],
                photos: { front: s.photo_front, back: s.photo_back },
              },
            ],
      )
      .sort((a, b) => a.position - b.position),
    companions: row.companions.map((c) => c.user),
  }));
export type Night = z.infer<typeof Night>;
export type NightStop = Night['stops'][number];

const WEEKDAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MONTHS = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

// night_of is a calendar date with no clock: read it in UTC so no device zone shifts the day.
export function nightDateLabel(nightOf: string): string {
  const d = new Date(`${nightOf}T00:00:00Z`);
  return `${WEEKDAYS[d.getUTCDay()]} ${d.getUTCDate()} de ${MONTHS[d.getUTCMonth()]}`;
}

// The hour on the venue's wall, not on the viewer's phone.
export function stopTimeLabel(at: string, timeZone: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone,
  }).format(new Date(at));
}

export function routeLabel(stops: readonly NightStop[]): string {
  return stops.map((s) => s.venue.name).join(' → ');
}

// The nights of someone else's profile: one whose every stop is hidden from you (RLS, or a secret
// venue) would be a date with nothing behind it, and the feed never shows it either.
export function nightsWithStops<N extends { stops: readonly unknown[] }>(nights: readonly N[]): N[] {
  return nights.filter((n) => n.stops.length > 0);
}

// Only a friend (you follow each other) can be named as company; the database enforces the same.
export function friendsAmong<T extends { id: string }>(following: readonly T[], followers: ReadonlySet<string>): T[] {
  return following.filter((p) => followers.has(p.id));
}
