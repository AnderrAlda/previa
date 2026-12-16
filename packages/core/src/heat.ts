import { z } from 'zod';
import { VenueId } from './ids';
import { t } from './i18n';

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

// The thermometer: `from` is the fewest people in 3 hours that reach the level. The name is in the
// catalog (`t.heat.levels`, same order) and is read when asked, so it follows the language.
const heatEntry = (from: number, at: number) => ({
  from,
  get label(): string {
    return t.heat.levels[at]!;
  },
});
export const HEAT_LEVELS = [heatEntry(0, 0), heatEntry(1, 1), heatEntry(3, 2), heatEntry(6, 3), heatEntry(10, 4)] as const;

export type HeatLevel = { level: number; label: string };

export function heatLevel(people: number): HeatLevel {
  const level = HEAT_LEVELS.filter((l) => people >= l.from).length - 1;
  return { level, label: HEAT_LEVELS[level]!.label };
}
