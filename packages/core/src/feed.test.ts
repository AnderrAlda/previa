import { describe, expect, it } from 'vitest';
import { FEED_PAGE_SIZE, FeedItem, feedCursor, filmStamp, suggestPeople } from './feed';

const row = (n: number, at = '2026-12-05T00:40:00.123456+00:00') => ({
  id: `d0000000-0000-0000-0000-00000000000${n}`,
  position: 2,
  created_at: at,
  photo_front: `u/${n}-front.jpg`,
  photo_back: `u/${n}-back.jpg`,
  venue: { id: 'b0000000-0000-0000-0000-000000000001', name: 'Sótano Nueve' },
  night: {
    id: 'a0000000-0000-0000-0000-000000000001',
    night_of: '2026-12-04',
    city: { time_zone: 'Europe/Madrid' },
    user: { id: 'f0000000-0000-0000-0000-0000000000b0', username: 'noctambula', display_name: 'Noctámbula' },
    stops: [] as { id: string; position: number; venue: { name: string } }[],
  },
  rating: null as null | { score: number; music: string[]; ambience: string },
});
const stop = (n: number, position: number, name: string) => ({
  id: `d0000000-0000-0000-0000-00000000000${n}`,
  position,
  venue: { name },
});

describe('FeedItem', () => {
  it('reads a check-in with its author, venue and night', () => {
    expect(FeedItem.parse(row(1))).toEqual({
      id: 'd0000000-0000-0000-0000-000000000001',
      position: 2,
      at: '2026-12-05T00:40:00.123456+00:00',
      venue: { id: 'b0000000-0000-0000-0000-000000000001', name: 'Sótano Nueve' },
      photos: { front: 'u/1-front.jpg', back: 'u/1-back.jpg' },
      night: { id: 'a0000000-0000-0000-0000-000000000001', nightOf: '2026-12-04', timeZone: 'Europe/Madrid' },
      author: { id: 'f0000000-0000-0000-0000-0000000000b0', username: 'noctambula', displayName: 'Noctámbula' },
      route: [],
      vibe: null,
    });
  });

  it('brings the whole route of the night in order, and the vibe of this stop', () => {
    const item = FeedItem.parse({
      ...row(1),
      night: { ...row(1).night, stops: [stop(3, 3, 'Club Tres'), stop(1, 1, 'Bar Uno'), stop(2, 2, 'Sótano Nueve')] },
      rating: { score: 8, music: ['techno', 'house'], ambience: 'dance' },
    });
    expect(item.route.map((s) => s.venue.name)).toEqual(['Bar Uno', 'Sótano Nueve', 'Club Tres']);
    expect(item.vibe).toEqual({ score: 8, music: ['techno', 'house'], ambience: 'dance' });
  });

  it('rejects a row without its venue or night', () => {
    expect(FeedItem.safeParse({ ...row(1), venue: null }).success).toBe(false);
    expect(FeedItem.safeParse({ ...row(1), night: null }).success).toBe(false);
  });
});

describe('feedCursor', () => {
  it('has no next page when the page came back short', () => {
    expect(feedCursor([FeedItem.parse(row(1))])).toBeNull();
    expect(feedCursor([])).toBeNull();
  });

  it('points after the last item of a full page, keeping the exact timestamp', () => {
    const page = Array.from({ length: FEED_PAGE_SIZE }, (_, i) => FeedItem.parse(row(i % 10)));
    const last = page[page.length - 1]!;
    expect(feedCursor(page)).toEqual({ p_before_at: last.at, p_before_id: last.id });
  });
});

describe('filmStamp', () => {
  it('prints the venue wall clock as a film-camera imprint', () => {
    expect(filmStamp('2026-12-05T00:40:00.123456+00:00', 'Europe/Madrid')).toBe("'26 12 05  01:40");
  });

  it('rolls the date over in the venue zone, not the phone', () => {
    expect(filmStamp('2026-12-31T23:30:00Z', 'Europe/Madrid')).toBe("'27 01 01  00:30");
  });
});

describe('suggestPeople', () => {
  const p = (id: string) => ({ id, username: id, displayName: id });
  const people = [p('me'), p('a'), p('b'), p('c'), p('d')];

  it('leaves out you and who you already follow, people who follow you first', () => {
    const got = suggestPeople(people, { me: 'me', following: new Set(['b']), followers: new Set(['d']) }, 5);
    expect(got.map((x) => x.id)).toEqual(['d', 'a', 'c']);
  });

  it('stops at the limit', () => {
    expect(suggestPeople(people, { me: 'me', following: new Set(), followers: new Set() }, 2)).toHaveLength(2);
  });
});
