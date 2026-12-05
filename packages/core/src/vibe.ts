import { z } from 'zod';
import { AMBIENCES, CROWD_AGES, DOOR_EASES, DRESS_CODES, MUSIC_GENRES } from './enums';

const cents = z.int().nonnegative();
const hour = z.int().min(0).max(23);

// A vibe sheet is only valid when complete: every field is required.
// It cannot exist without a check-in; the DB keys ratings by checkin_id.
export const VibeSheet = z.object({
  music: z.array(z.enum(MUSIC_GENRES)).min(1).max(3),
  crowdAge: z.enum(CROWD_AGES),
  prices: z.object({ drinkCents: cents, beerCents: cents, entryCents: cents }),
  door: z.object({ dressCode: z.enum(DRESS_CODES), ease: z.enum(DOOR_EASES) }),
  peak: z.object({ fillsAtHour: hour, emptiesAtHour: hour }),
  ambience: z.enum(AMBIENCES),
});
export type VibeSheet = z.infer<typeof VibeSheet>;

export const Score = z.int().min(1).max(10).brand<'Score'>();
export type Score = z.infer<typeof Score>;

export const Rating = z.object({
  score: Score,
  vibe: VibeSheet,
  review: z.string().trim().max(500),
});
export type Rating = z.infer<typeof Rating>;

// "quiero bailar indie, sin pagar entrada": every field narrows, none required.
export const VibeQuery = z.object({
  music: z.array(z.enum(MUSIC_GENRES)).optional(),
  ambience: z.enum(AMBIENCES).optional(),
  freeEntry: z.boolean().optional(),
  maxDrinkCents: cents.optional(),
  crowdAge: z.array(z.enum(CROWD_AGES)).optional(),
});
export type VibeQuery = z.infer<typeof VibeQuery>;
