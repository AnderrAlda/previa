import { z } from 'zod';
import type { LatLng } from './venues';

// A neighbourhood label on the map: the same zones presence uses.
export const ZONE_SELECT = 'id, name, lat, lng';
export const MapZone = z
  .object({ id: z.guid(), name: z.string(), lat: z.number(), lng: z.number() })
  .transform(({ lat, lng, ...zone }) => ({ ...zone, at: { lat, lng } satisfies LatLng }));
export type MapZone = z.infer<typeof MapZone>;

export type MapPosition = { x: number; y: number };

// Frames a city's points in a box `aspect` (width / height) wide, with `margin` of the box kept clear
// on every side. Positions are fractions of the box: x from the west edge, y from the north edge.
// Both axes share one scale (a kilometre east is as long as a kilometre north), so the city keeps its
// shape. Null when there is nothing to frame.
export function mapFrame(
  points: readonly LatLng[],
  aspect: number,
  margin = 0.08,
): ((p: LatLng) => MapPosition) | null {
  if (points.length === 0) return null;
  const lats = points.map((p) => p.lat);
  const lngs = points.map((p) => p.lng);
  const north = Math.max(...lats);
  const south = Math.min(...lats);
  const west = Math.min(...lngs);
  const east = Math.max(...lngs);
  // Local flat projection: a degree of longitude shrinks with the cosine of the latitude.
  const squeeze = Math.cos((((north + south) / 2) * Math.PI) / 180);
  const spanX = (east - west) * squeeze;
  const spanY = north - south;
  const room = 1 - 2 * margin;
  // Box units: the height is 1, the width is `aspect`. The tighter axis sets the scale.
  const scale = Math.min(spanX > 0 ? (aspect * room) / spanX : Infinity, spanY > 0 ? room / spanY : Infinity);
  const k = Number.isFinite(scale) ? scale : 0;
  const midX = ((east + west) / 2) * squeeze;
  const midY = (north + south) / 2;
  return (p) => ({
    x: 0.5 + ((p.lng * squeeze - midX) * k) / aspect,
    y: 0.5 - (p.lat - midY) * k,
  });
}

// The items whose dots lie within `reach` (in the same units as the positions) of the item at `index`,
// that one first and then the nearest: what a finger on that dot may have meant.
export function closeBy<T extends { x: number; y: number }>(items: readonly T[], index: number, reach: number): T[] {
  const me = items[index];
  if (!me) return [];
  const away = (t: T) => Math.hypot(t.x - me.x, t.y - me.y);
  return items
    .filter((t, i) => i === index || away(t) < reach)
    .sort((a, b) => (a === me ? -1 : b === me ? 1 : away(a) - away(b)));
}

// Neighbourhood names that would print over each other. Each name is a box `height` tall and `width`
// wide centred on (x, y); from the north down, a name that would touch one already placed moves down
// just below it. Returns the new y of each name, in the order given.
export function spreadLabels(labels: readonly { x: number; y: number; width: number }[], height: number): number[] {
  const ys = labels.map((l) => l.y);
  const placed: number[] = [];
  const order = labels.map((_, i) => i).sort((a, b) => ys[a]! - ys[b]!);
  for (const i of order) {
    const me = labels[i]!;
    const touching = (j: number) =>
      Math.abs(labels[j]!.x - me.x) < (labels[j]!.width + me.width) / 2 && Math.abs(ys[j]! - ys[i]!) < height;
    for (let j = placed.find(touching); j !== undefined; j = placed.find(touching)) ys[i] = ys[j]! + height;
    placed.push(i);
  }
  return ys;
}
