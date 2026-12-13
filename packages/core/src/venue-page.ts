import { z } from 'zod';
import { AMBIENCES, CROWD_AGES, DOOR_EASES, DRESS_CODES, MUSIC_GENRES } from './enums';
import { CheckinId, ListId, UserId } from './ids';
import { Username } from './profile';
import type { Venue } from './venues';

export const VENUE_VIBE_SELECT =
  'ratings_count, avg_score, genres, ambience, crowd_age, dress_code, door_ease, fills_at_hour, empties_at_hour, median_drink_cents, median_beer_cents, median_entry_cents';

const hour = z.int().min(0).max(23);
const cents = z.int().nonnegative();

export const VenueVibe = z
  .object({
    ratings_count: z.int().nonnegative(),
    avg_score: z.number(),
    genres: z.array(z.enum(MUSIC_GENRES)),
    ambience: z.enum(AMBIENCES),
    crowd_age: z.enum(CROWD_AGES),
    dress_code: z.enum(DRESS_CODES),
    door_ease: z.enum(DOOR_EASES),
    fills_at_hour: hour,
    empties_at_hour: hour,
    median_drink_cents: cents,
    median_beer_cents: cents,
    median_entry_cents: cents,
  })
  .transform((row) => ({
    ratingsCount: row.ratings_count,
    avgScore: row.avg_score,
    genres: row.genres,
    ambience: row.ambience,
    crowdAge: row.crowd_age,
    dressCode: row.dress_code,
    doorEase: row.door_ease,
    fillsAtHour: row.fills_at_hour,
    emptiesAtHour: row.empties_at_hour,
    medianDrinkCents: row.median_drink_cents,
    medianBeerCents: row.median_beer_cents,
    medianEntryCents: row.median_entry_cents,
  }));
export type VenueVibe = z.infer<typeof VenueVibe>;

export const VENUE_CHECKIN_SELECT =
  'id, user_id, photo_front, photo_back, created_at, night:nights(user:profiles!nights_user_id_fkey(username)), rating:ratings(score, review)';

export const VenueCheckin = z
  .object({
    id: CheckinId,
    photo_front: z.string(),
    photo_back: z.string(),
    user_id: UserId,
    created_at: z.string(),
    night: z.object({ user: z.object({ username: Username }) }),
    rating: z.object({ score: z.int().min(1).max(10), review: z.string() }).nullable(),
  })
  .transform((row) => ({
    id: row.id,
    photos: { front: row.photo_front, back: row.photo_back },
    at: row.created_at,
    userId: row.user_id,
    username: row.night.user.username,
    rating: row.rating,
  }));
export type VenueCheckin = z.infer<typeof VenueCheckin>;

export type VenuePage = { venue: Venue; vibe: VenueVibe | null; checkins: VenueCheckin[] };

export type VenueReview = { id: CheckinId; userId: UserId; username: Username; score: number; review: string };

export function reviewsOf(checkins: readonly VenueCheckin[]): VenueReview[] {
  return checkins.flatMap(({ id, userId, username, rating }) => {
    const review = rating?.review.trim() ?? '';
    return rating && review !== '' ? [{ id, userId, username, score: rating.score, review }] : [];
  });
}

export function formatEuros(cents: number): string {
  const euros = Math.floor(cents / 100);
  const rest = cents % 100;
  return rest === 0 ? `${euros} €` : `${euros},${String(rest).padStart(2, '0')} €`;
}

export type VenueVisitor = { userId: UserId; username: Username };

// Who has been, once each, in the order of their latest check-in (check-ins arrive newest first).
export function peopleWhoWent(checkins: readonly VenueCheckin[]): VenueVisitor[] {
  const seen = new Map<UserId, VenueVisitor>();
  for (const { userId, username } of checkins) if (!seen.has(userId)) seen.set(userId, { userId, username });
  return [...seen.values()];
}

// The lists the viewer can see that include a venue. RLS on list_items hides the rest.
export const VENUE_LISTS_SELECT = 'list:lists!inner(id, title, owner:profiles!lists_user_id_fkey(username))';

export const VenueListRef = z
  .object({ list: z.object({ id: ListId, title: z.string(), owner: z.object({ username: Username }) }) })
  .transform(({ list }) => ({ id: list.id, title: list.title, owner: list.owner.username }));
export type VenueListRef = z.infer<typeof VenueListRef>;
