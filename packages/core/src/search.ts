import { z } from 'zod';
import type { Database } from './database.types';
import { AMBIENCES, CROWD_AGES, MUSIC_GENRES, VENUE_KINDS, VISIBILITIES } from './enums';
import { VenueId, type CityId } from './ids';
import { VibeQuery } from './vibe';

export type VibeSearchArgs = Database['public']['Functions']['search_venues']['Args'];

// A filter that narrows nothing is left out, so Postgres reads it as null ("no filter").
function vibeFilters(query: VibeQuery): Omit<VibeSearchArgs, 'p_city_id'> {
  const q = VibeQuery.parse(query);
  return {
    ...(q.music?.length ? { p_music: q.music } : {}),
    ...(q.ambience ? { p_ambience: q.ambience } : {}),
    ...(q.freeEntry ? { p_free_entry: true } : {}),
    ...(q.maxDrinkCents !== undefined ? { p_max_drink_cents: q.maxDrinkCents } : {}),
    ...(q.crowdAge?.length ? { p_crowd_ages: q.crowdAge } : {}),
  };
}

export function vibeSearchArgs(cityId: CityId, query: VibeQuery): VibeSearchArgs {
  return { p_city_id: cityId, ...vibeFilters(query) };
}

export function isEmptyVibeQuery(query: VibeQuery): boolean {
  return Object.keys(vibeFilters(query)).length === 0;
}

export const VibeHit = z
  .object({
    id: VenueId,
    name: z.string(),
    kind: z.enum(VENUE_KINDS),
    visibility: z.enum(VISIBILITIES),
    ratings_count: z.int().positive(),
    avg_score: z.number(),
    genres: z.array(z.enum(MUSIC_GENRES)),
    ambience: z.enum(AMBIENCES),
    crowd_age: z.enum(CROWD_AGES),
    median_drink_cents: z.int().nonnegative(),
    median_entry_cents: z.int().nonnegative(),
  })
  .transform((row) => ({
    id: row.id,
    name: row.name,
    kind: row.kind,
    visibility: row.visibility,
    ratingsCount: row.ratings_count,
    avgScore: row.avg_score,
    genres: row.genres,
    ambience: row.ambience,
    crowdAge: row.crowd_age,
    prices: { drinkCents: row.median_drink_cents, entryCents: row.median_entry_cents },
  }));
export type VibeHit = z.infer<typeof VibeHit>;

// A venue of the city with how many check-ins the viewer can see there (RLS counts only those).
// It stands in when the city has no ratings yet, so buscar never opens empty.
export const CITY_PICK_SELECT = 'id, name, kind, visibility, checkins(count)';

export const CityPick = z
  .object({
    id: VenueId,
    name: z.string(),
    kind: z.enum(VENUE_KINDS),
    visibility: z.enum(VISIBILITIES),
    checkins: z.tuple([z.object({ count: z.int().nonnegative() })]),
  })
  .transform(({ checkins, ...venue }) => ({ ...venue, checkins: checkins[0].count }));
export type CityPick = z.infer<typeof CityPick>;

// The most visited first; with no check-ins anywhere, every venue by name.
export function rankCityPicks(picks: readonly CityPick[]): CityPick[] {
  return [...picks].sort((a, b) => b.checkins - a.checkins || a.name.localeCompare(b.name, 'es'));
}
