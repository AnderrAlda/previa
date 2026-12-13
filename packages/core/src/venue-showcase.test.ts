import { describe, expect, it } from 'vitest';
import type { UserId, VenueId } from './ids';
import type { Username } from './profile';
import { coversByVenue, NIGHT_AXIS, nightSpan, splitVisitors, VenueCover } from './venue-showcase';

const venue = (n: number) => `b0000000-0000-0000-0000-0000000000a${n}` as VenueId;
const user = (n: number) => `f0000000-0000-0000-0000-00000000000${n}` as UserId;
const visitor = (n: number) => ({ userId: user(n), username: `p${n}` as Username });

describe('nightSpan', () => {
  it('places the hours on a night that runs from the first hour of the axis to the last', () => {
    expect(NIGHT_AXIS).toEqual({ from: 18, to: 8 });
    expect(nightSpan(18, 8)).toEqual({ start: 0, end: 1 });
    expect(nightSpan(1, 6)).toEqual({ start: 7 / 14, end: 12 / 14 });
  });

  it('crosses midnight: from 23h to 4h', () => {
    expect(nightSpan(23, 4)).toEqual({ start: 5 / 14, end: 10 / 14 });
  });

  it('clamps an afternoon start to the beginning and a late-morning end to the end', () => {
    expect(nightSpan(17, 23)).toEqual({ start: 0, end: 5 / 14 });
    expect(nightSpan(2, 11)).toEqual({ start: 8 / 14, end: 1 });
  });

  it('puts a venue that runs in daytime hours at an edge, empty', () => {
    expect(nightSpan(10, 12)).toEqual({ start: 1, end: 1 });
  });

  it('never ends before it starts', () => {
    expect(nightSpan(3, 1)).toEqual({ start: 9 / 14, end: 9 / 14 });
  });
});

describe('coversByVenue', () => {
  it('keeps the newest photo of each venue (rows arrive newest first)', () => {
    const rows = [
      { venue_id: venue(1), photo_front: 'a/1f', photo_back: 'a/1b' },
      { venue_id: venue(2), photo_front: 'a/2f', photo_back: 'a/2b' },
      { venue_id: venue(1), photo_front: 'a/old-f', photo_back: 'a/old-b' },
    ].map((row) => VenueCover.parse(row));
    expect(coversByVenue(rows)).toEqual([
      { venueId: venue(1), photos: { front: 'a/1f', back: 'a/1b' } },
      { venueId: venue(2), photos: { front: 'a/2f', back: 'a/2b' } },
    ]);
  });

  it('is empty without rows', () => {
    expect(coversByVenue([])).toEqual([]);
  });
});

describe('splitVisitors', () => {
  it('puts the people you follow first and keeps the order of each group', () => {
    const people = [visitor(1), visitor(2), visitor(3), visitor(4)];
    expect(splitVisitors(people, new Set([user(3), user(1)]))).toEqual({
      followed: [visitor(1), visitor(3)],
      others: [visitor(2), visitor(4)],
    });
  });

  it('has nobody followed when you follow none of them', () => {
    expect(splitVisitors([visitor(1)], new Set())).toEqual({ followed: [], others: [visitor(1)] });
  });
});
