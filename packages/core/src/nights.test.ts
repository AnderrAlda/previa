import { describe, expect, it } from 'vitest';
import { friendsAmong, Night, nightDateLabel, nightsWithStops, routeLabel, stopTimeLabel } from './nights';

const stop = (position: number, name: string, at: string) => ({
  id: `d0000000-0000-0000-0000-00000000000${position}`,
  position,
  created_at: at,
  photo_front: `u/${position}-front.jpg`,
  photo_back: `u/${position}-back.jpg`,
  venue: { id: `b0000000-0000-0000-0000-00000000000${position}`, name, kind: 'bar' as const },
});

const row = {
  id: 'a0000000-0000-0000-0000-000000000001',
  user_id: 'f0000000-0000-0000-0000-00000000000f',
  night_of: '2026-12-04',
  review: 'larga y buena',
  city: { time_zone: 'Europe/Madrid' },
  stops: [
    stop(2, 'Sótano Nueve', '2026-12-05T00:40:00+00:00'),
    stop(1, 'La Polilla Insomne', '2026-12-04T22:15:00+00:00'),
  ],
  companions: [
    { user: { id: 'f0000000-0000-0000-0000-0000000000b0', username: 'noctambula', display_name: 'Noctámbula' } },
  ],
};

describe('Night', () => {
  it('reads a night with its route in order and its companions', () => {
    const night = Night.parse(row);
    expect(night.nightOf).toBe('2026-12-04');
    expect(night.owner).toBe(row.user_id);
    expect(night.timeZone).toBe('Europe/Madrid');
    expect(night.stops.map((s) => [s.position, s.venue.name])).toEqual([
      [1, 'La Polilla Insomne'],
      [2, 'Sótano Nueve'],
    ]);
    expect(night.stops[0]?.photos).toEqual({ front: 'u/1-front.jpg', back: 'u/1-back.jpg' });
    expect(night.companions).toEqual([
      { id: 'f0000000-0000-0000-0000-0000000000b0', username: 'noctambula', displayName: 'Noctámbula' },
    ]);
  });

  it('keeps a stop whose venue the viewer cannot see out of the route', () => {
    const night = Night.parse({ ...row, stops: [{ ...stop(1, 'x', '2026-12-04T22:15:00Z'), venue: null }] });
    expect(night.stops).toEqual([]);
  });

  it('carries the genres of your note at each stop, none without a note', () => {
    const night = Night.parse({
      ...row,
      stops: [
        { ...stop(1, 'a', '2026-12-04T22:15:00Z'), rating: { music: ['indie', 'rock'] } },
        { ...stop(2, 'b', '2026-12-04T23:15:00Z'), rating: null },
      ],
    });
    expect(night.stops.map((s) => s.music)).toEqual([['indie', 'rock'], []]);
  });

  it('rejects a review over 500 characters', () => {
    expect(Night.safeParse({ ...row, review: 'a'.repeat(501) }).success).toBe(false);
  });
});

describe('nightDateLabel', () => {
  it('names the weekday and the date of the night', () => {
    expect(nightDateLabel('2026-12-04')).toBe('viernes 4 de diciembre');
    expect(nightDateLabel('2027-01-01')).toBe('viernes 1 de enero');
  });
});

describe('stopTimeLabel', () => {
  it('shows the local hour in the city of the night', () => {
    expect(stopTimeLabel('2026-12-05T00:40:00+00:00', 'Europe/Madrid')).toBe('01:40');
    expect(stopTimeLabel('2026-07-04T22:05:00Z', 'Europe/Madrid')).toBe('00:05');
  });
});

describe('routeLabel', () => {
  it('joins the venues of the route with arrows', () => {
    expect(routeLabel(Night.parse(row).stops)).toBe('La Polilla Insomne → Sótano Nueve');
    expect(routeLabel([])).toBe('');
  });
});

describe('nightsWithStops', () => {
  it('drops a night whose every stop is hidden from the viewer, keeping the order', () => {
    const seen = Night.parse(row);
    const older = Night.parse({ ...row, id: 'a0000000-0000-0000-0000-000000000003', night_of: '2026-12-01' });
    // RLS hid the check-ins, or the venue of the only check-in is secret.
    const empty = Night.parse({ ...row, id: 'a0000000-0000-0000-0000-000000000002', stops: [] });
    const secret = Night.parse({ ...row, id: 'a0000000-0000-0000-0000-000000000004', stops: [{ ...stop(1, 'x', '2026-12-04T22:15:00+00:00'), venue: null }] });
    expect(nightsWithStops([seen, empty, secret, older]).map((n) => n.id)).toEqual([seen.id, older.id]);
  });
});

describe('friendsAmong', () => {
  const a = { id: 'a', username: 'a' };
  const b = { id: 'b', username: 'b' };
  it('keeps the people you follow who follow you back', () => {
    expect(friendsAmong([a, b], new Set(['b', 'z']))).toEqual([b]);
  });
});
