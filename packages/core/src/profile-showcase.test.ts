import { describe, expect, it } from 'vitest';
import { listCoverVenues, nightCovers, NIGHT_GRID_MAX } from './profile-showcase';

const stop = (position: number, venue = `v${position}`) => ({
  position,
  venue: { id: venue },
  photos: { front: `${venue}-f.jpg`, back: `${venue}-b.jpg` },
});

describe('nightCovers', () => {
  it('takes the last stop of each night, where the night ended', () => {
    const covers = nightCovers([{ id: 'n1', stops: [stop(1), stop(2)] }]);
    expect(covers).toEqual([{ nightId: 'n1', photos: { front: 'v2-f.jpg', back: 'v2-b.jpg' } }]);
  });

  it('skips nights without a stop and keeps the diary order', () => {
    const covers = nightCovers([
      { id: 'n1', stops: [stop(1, 'a')] },
      { id: 'n2', stops: [] },
      { id: 'n3', stops: [stop(1, 'c')] },
    ]);
    expect(covers.map((c) => c.nightId)).toEqual(['n1', 'n3']);
  });

  it('signs at most a grid worth of photos', () => {
    const many = Array.from({ length: NIGHT_GRID_MAX + 5 }, (_, i) => ({ id: `n${i}`, stops: [stop(1)] }));
    expect(nightCovers(many)).toHaveLength(NIGHT_GRID_MAX);
  });
});

describe('listCoverVenues', () => {
  it('gives the first four distinct venues in list order', () => {
    const items = ['v5', 'v1', 'v5', 'v3', 'v2', 'v4'].map((id) => ({ venue: { id } }));
    expect(listCoverVenues(items)).toEqual(['v5', 'v1', 'v3', 'v2']);
  });

  it('is empty for an empty list', () => {
    expect(listCoverVenues([])).toEqual([]);
  });
});
