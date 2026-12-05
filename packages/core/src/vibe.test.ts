import { describe, expect, it } from 'vitest';
import { Rating } from './vibe';

const complete = {
  score: 8,
  vibe: {
    music: ['indie'],
    crowdAge: 'age_22_25',
    prices: { drinkCents: 900, beerCents: 300, entryCents: 0 },
    door: { dressCode: 'none', ease: 'walk_in' },
    peak: { fillsAtHour: 1, emptiesAtHour: 4 },
    ambience: 'dance',
  },
  review: 'pinchan bien y no hay que pelearse en la barra',
};

describe('Rating', () => {
  it('accepts a complete vibe sheet', () => {
    expect(Rating.safeParse(complete).success).toBe(true);
  });

  it('rejects a sheet with no music', () => {
    const r = Rating.safeParse({ ...complete, vibe: { ...complete.vibe, music: [] } });
    expect(r.success).toBe(false);
  });

  it('rejects a score outside 1..10', () => {
    expect(Rating.safeParse({ ...complete, score: 11 }).success).toBe(false);
  });
});
