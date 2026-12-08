import { z } from 'zod';
import { VenueId } from './ids';

// A row of venue_heat(venue_ids): people who checked in at that venue in the last 3 hours, private
// nights included.
// Venues with none have no row.
export const VenueHeat = z
  .object({ venue_id: VenueId, people_3h: z.number().int().nonnegative() })
  .transform((row) => ({ venueId: row.venue_id, people: row.people_3h }));
export type VenueHeat = z.infer<typeof VenueHeat>;

export function heatByVenue(rows: readonly VenueHeat[]): (venueId: string) => number {
  const byVenue = new Map<string, number>(rows.map((r) => [r.venueId, r.people]));
  return (venueId) => byVenue.get(venueId) ?? 0;
}

// The thermometer: `from` is the fewest people in 3 hours that reach the level.
export const HEAT_LEVELS = [
  { from: 0, label: 'vacío' },
  { from: 1, label: 'algo de gente' },
  { from: 3, label: 'animado' },
  { from: 6, label: 'lleno' },
  { from: 10, label: 'a reventar' },
] as const;

export type HeatLevel = { level: number; label: (typeof HEAT_LEVELS)[number]['label'] };

export function heatLevel(people: number): HeatLevel {
  const level = HEAT_LEVELS.filter((l) => people >= l.from).length - 1;
  return { level, label: HEAT_LEVELS[level]!.label };
}
