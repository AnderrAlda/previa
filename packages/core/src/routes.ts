import { z } from 'zod';
import { NightId, VenueId } from './ids';
import { Username } from './profile';

// A saved route points at the night, never a copy: RLS drops the stops at venues the saver cannot see,
// and the whole night when it goes out of sight.
export const SAVED_ROUTE_SELECT =
  'night:nights(id, night_of, owner:profiles!nights_user_id_fkey(username), ' +
  'stops:checkins(position, venue:venues(id, name)))';

export const SavedRoute = z
  .object({
    night: z
      .object({
        id: NightId,
        night_of: z.iso.date(),
        owner: z.object({ username: Username }),
        stops: z.array(
          z.object({ position: z.int().positive(), venue: z.object({ id: VenueId, name: z.string() }).nullable() }),
        ),
      })
      .nullable(),
  })
  .transform(({ night }) =>
    night === null
      ? null
      : {
          nightId: night.id,
          nightOf: night.night_of,
          owner: night.owner.username,
          venues: night.stops
            .filter((s) => s.venue !== null)
            .sort((a, b) => a.position - b.position)
            .map((s) => s.venue!.name),
        },
  );
export type SavedRoute = NonNullable<z.infer<typeof SavedRoute>>;

// Your saves, minus the nights that went out of sight since.
export const SavedRoutes = z.array(SavedRoute).transform((rows) => rows.filter((r) => r !== null));
