import { z } from 'zod';
import { CheckinId, NightId, VenueId } from './ids';
import { Companion } from './nights';

// What `public.feed` returns, embedded: one check-in of someone you follow, with its venue and night.
export const FEED_SELECT =
  'id, position, created_at, photo_front, photo_back, venue:venues(id, name), ' +
  'night:nights(id, night_of, city:cities(time_zone), user:profiles!nights_user_id_fkey(id, username, display_name))';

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
    }),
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
  }));
export type FeedItem = z.infer<typeof FeedItem>;

export type FeedCursor = { p_before_at: string; p_before_id: string };

// The next page starts after the last item; a short page means there is none.
export function feedCursor(page: readonly FeedItem[]): FeedCursor | null {
  const last = page[page.length - 1];
  return page.length < FEED_PAGE_SIZE || !last ? null : { p_before_at: last.at, p_before_id: last.id };
}
