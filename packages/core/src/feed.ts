import { z } from 'zod';
import { AMBIENCES, MUSIC_GENRES } from './enums';
import { CheckinId, NightId, VenueId } from './ids';
import { Companion } from './nights';

// What `public.feed` returns, embedded: one check-in of someone you follow, with its venue and night.
export const FEED_SELECT =
  'id, position, created_at, photo_front, photo_back, venue:venues(id, name), ' +
  'rating:ratings(score, music, ambience), ' +
  'night:nights(id, night_of, city:cities(time_zone), user:profiles!nights_user_id_fkey(id, username, display_name), ' +
  'stops:checkins(id, position, venue:venues(name)))';

export const FEED_PAGE_SIZE = 20;

export const FeedItem = z
  .object({
    id: CheckinId,
    position: z.int().positive(),
    created_at: z.string(),
    photo_front: z.string(),
    photo_back: z.string(),
    venue: z.object({ id: VenueId, name: z.string() }),
    night: z.object({
      id: NightId,
      night_of: z.iso.date(),
      city: z.object({ time_zone: z.string() }),
      user: Companion,
      // RLS decides which stops come back; the route shows the ones the viewer may see.
      stops: z.array(z.object({ id: CheckinId, position: z.int().positive(), venue: z.object({ name: z.string() }) })),
    }),
    rating: z
      .object({ score: z.int().min(1).max(10), music: z.array(z.enum(MUSIC_GENRES)), ambience: z.enum(AMBIENCES) })
      .nullable(),
  })
  .transform((row) => ({
    id: row.id,
    position: row.position,
    // Kept as the server wrote it: the cursor needs the microseconds a Date would drop.
    at: row.created_at,
    venue: row.venue,
    photos: { front: row.photo_front, back: row.photo_back },
    night: { id: row.night.id, nightOf: row.night.night_of, timeZone: row.night.city.time_zone },
    author: row.night.user,
    route: [...row.night.stops].sort((a, b) => a.position - b.position),
    vibe: row.rating,
  }));
export type FeedItem = z.infer<typeof FeedItem>;

export type FeedCursor = { p_before_at: string; p_before_id: string };

// The next page starts after the last item; a short page means there is none.
export function feedCursor(page: readonly FeedItem[]): FeedCursor | null {
  const last = page[page.length - 1];
  return page.length < FEED_PAGE_SIZE || !last ? null : { p_before_at: last.at, p_before_id: last.id };
}

const pad = (n: string) => n.padStart(2, '0');

// Film-camera date imprint on the venue's wall clock: '26 12 05  01:40.
export function filmStamp(at: string, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    year: '2-digit',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone,
  }).formatToParts(new Date(at));
  const get = (type: Intl.DateTimeFormatPartTypes) => pad(parts.find((p) => p.type === type)?.value ?? '');
  return `'${get('year')} ${get('month')} ${get('day')}  ${get('hour')}:${get('minute')}`;
}

type Person = { id: string };

// Who to follow when the feed is empty: not you, not who you follow; people who already follow you first.
export function suggestPeople<T extends Person>(
  people: readonly T[],
  { me, following, followers }: { me: string; following: ReadonlySet<string>; followers: ReadonlySet<string> },
  limit: number,
): T[] {
  const open = people.filter((p) => p.id !== me && !following.has(p.id));
  return [...open.filter((p) => followers.has(p.id)), ...open.filter((p) => !followers.has(p.id))].slice(0, limit);
}
