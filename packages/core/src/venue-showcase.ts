import { z } from 'zod';
import { VenueId, type UserId } from './ids';
import type { VenueVisitor } from './venue-page';

// The night a venue's hours are drawn on: from 18h to 8h the next morning.
export const NIGHT_AXIS = { from: 18, to: 8 } as const;
const NIGHT_HOURS = (NIGHT_AXIS.to - NIGHT_AXIS.from + 24) % 24;
// Hours outside the axis go to the nearer edge: the morning past `to` to the end, the afternoon to the start.
const MORNING_SLACK = (24 - NIGHT_HOURS) / 2;

function onAxis(hour: number): number {
  const offset = (hour - NIGHT_AXIS.from + 24) % 24;
  if (offset <= NIGHT_HOURS) return offset / NIGHT_HOURS;
  return offset - NIGHT_HOURS <= MORNING_SLACK ? 1 : 0;
}

// When a venue fills and empties, as fractions of the night axis (0 = 18h, 1 = 8h).
export function nightSpan(fillsAtHour: number, emptiesAtHour: number): { start: number; end: number } {
  const start = onAxis(fillsAtHour);
  return { start, end: Math.max(start, onAxis(emptiesAtHour)) };
}

// The newest check-in photo of each venue, for a search result. RLS decides which photos exist.
export const VENUE_COVER_SELECT = 'venue_id, photo_front, photo_back';

export const VenueCover = z
  .object({ venue_id: VenueId, photo_front: z.string(), photo_back: z.string() })
  .transform((row) => ({ venueId: row.venue_id, photos: { front: row.photo_front, back: row.photo_back } }));
export type VenueCover = z.infer<typeof VenueCover>;

// Rows arrive newest first: the first one of each venue wins.
export function coversByVenue(rows: readonly VenueCover[]): VenueCover[] {
  const seen = new Map<VenueId, VenueCover>();
  for (const row of rows) if (!seen.has(row.venueId)) seen.set(row.venueId, row);
  return [...seen.values()];
}

// The people who went, split into those you follow and the rest, each in its original order.
export function splitVisitors(
  people: readonly VenueVisitor[],
  following: ReadonlySet<UserId>,
): { followed: VenueVisitor[]; others: VenueVisitor[] } {
  return {
    followed: people.filter((p) => following.has(p.userId)),
    others: people.filter((p) => !following.has(p.userId)),
  };
}
