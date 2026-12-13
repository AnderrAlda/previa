// What the profile shows as pictures: one photo per night in the grid, four venues on a list's cover.

// A grid's worth of nights: older ones stay in the diary, unsigned.
export const NIGHT_GRID_MAX = 24;

type Photos = { front: string; back: string };

// Each night's cover is its last stop, where it ended; nights without a stop have none.
export function nightCovers<N extends { id: string; stops: readonly { position: number; photos: Photos }[] }>(
  nights: readonly N[],
): { nightId: N['id']; photos: Photos }[] {
  return nights.slice(0, NIGHT_GRID_MAX).flatMap((night) => {
    const last = night.stops.reduce<N['stops'][number] | null>(
      (best, s) => (best === null || s.position > best.position ? s : best),
      null,
    );
    return last ? [{ nightId: night.id, photos: last.photos }] : [];
  });
}

// The venues whose photos make a list's cover: the first four of the (already ordered) items, without repeats.
export function listCoverVenues<V extends string>(items: readonly { venue: { id: V } }[]): V[] {
  return [...new Set(items.map((i) => i.venue.id))].slice(0, 4);
}
