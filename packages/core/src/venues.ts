import { z } from 'zod';
import { toDataError, type PgErrorLike } from './data';
import { VENUE_KINDS, VISIBILITIES } from './enums';
import { CityId, UserId, VenueId } from './ids';

export type LatLng = { lat: number; lng: number };

export const VENUE_SELECT = 'id, city_id, name, kind, visibility, lat, lng, created_by';

export const Venue = z
  .object({
    id: VenueId,
    city_id: CityId,
    name: z.string(),
    kind: z.enum(VENUE_KINDS),
    visibility: z.enum(VISIBILITIES),
    lat: z.number().nullable(),
    lng: z.number().nullable(),
    created_by: UserId.nullable(),
  })
  .transform(({ lat, lng, city_id, created_by: _createdBy, ...row }) => ({
    ...row,
    cityId: city_id,
    at: lat !== null && lng !== null ? ({ lat, lng } satisfies LatLng) : null,
  }));
export type Venue = z.infer<typeof Venue>;

const EARTH_RADIUS_METERS = 6_371_000;
const radians = (degrees: number) => (degrees * Math.PI) / 180;

export function distanceMeters(a: LatLng, b: LatLng): number {
  const dLat = radians(b.lat - a.lat);
  const dLng = radians(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(radians(a.lat)) * Math.cos(radians(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_METERS * Math.asin(Math.min(1, Math.sqrt(h)));
}

function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export type RankedVenue = { venue: Venue; meters: number | null };

export function rankVenues(
  venues: readonly Venue[],
  { here, query }: { here: LatLng | null; query: string },
): RankedVenue[] {
  const needle = normalize(query);
  return venues
    .filter((venue) => normalize(venue.name).includes(needle))
    .map((venue) => ({ venue, meters: here && venue.at ? distanceMeters(here, venue.at) : null }))
    .sort((a, b) => {
      if (a.meters !== null && b.meters !== null) return a.meters - b.meters;
      if (a.meters !== null) return -1;
      if (b.meters !== null) return 1;
      return a.venue.name.localeCompare(b.venue.name, 'es');
    });
}

// Whether the search should offer to create a venue: only when no listed venue already has that name.
export function offersCreate(ranked: readonly RankedVenue[], query: string): boolean {
  const name = normalize(query);
  return name !== '' && !ranked.some(({ venue }) => normalize(venue.name) === name);
}

const Coordinates = z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) });

export const NewVenue = z.object({
  name: z.string().trim().min(1).max(80),
  kind: z.enum(VENUE_KINDS),
  visibility: z.enum(VISIBILITIES),
  cityId: CityId,
  at: Coordinates.nullable(),
});
export type NewVenue = z.infer<typeof NewVenue>;
export type VenueField = keyof NewVenue;

export type VenueProblem =
  | { kind: 'invalid'; field: VenueField }
  | { kind: 'blocked' }
  | { kind: 'unknown' };

export type ParsedVenue = { ok: true; venue: NewVenue } | { ok: false; problem: VenueProblem };

export function parseNewVenue(input: {
  name: string;
  kind: string;
  visibility: string;
  cityId: string;
  at: LatLng | null;
}): ParsedVenue {
  const result = NewVenue.safeParse(input);
  if (result.success) return { ok: true, venue: result.data };
  const field = NewVenue.keyof().parse(result.error.issues[0]?.path[0]);
  return { ok: false, problem: { kind: 'invalid', field } };
}

export function venueInsertProblem(error: PgErrorLike): VenueProblem {
  const e = toDataError(error);
  if (e.kind === 'blocked' && e.column === 'name') return { kind: 'blocked' };
  return { kind: 'unknown' };
}
