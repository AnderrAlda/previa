import { describe, expect, it } from 'vitest';
import { CheckinId } from './ids';
import {
  EMPTY_RATING_FORM,
  parseEuros,
  parseRatingForm,
  ratingRow,
  toggleGenre,
  type RatingForm,
} from './ratings';

const FULL: RatingForm = {
  score: 8,
  music: ['techno', 'house'],
  crowdAge: 'age_22_25',
  drink: '8,50',
  beer: '3',
  entry: '0',
  dressCode: 'casual',
  doorEase: 'queue',
  fillsAtHour: 1,
  emptiesAtHour: 5,
  ambience: 'dance',
  review: '  buen rollo  ',
};

describe('parseEuros', () => {
  it.each([
    ['8', 800],
    ['8,50', 850],
    ['8.5', 850],
    [' 0 ', 0],
    ['12,05', 1205],
  ])('reads %j as %i cents', (text, cents) => expect(parseEuros(text)).toBe(cents));

  it.each(['', '  ', '-3', 'gratis', '8,555', '8,', ',5', '1e3'])('rejects %j', (text) =>
    expect(parseEuros(text)).toBeNull(),
  );
});

describe('parseRatingForm', () => {
  it('builds a Rating with cents and the nested vibe sheet', () => {
    expect(parseRatingForm(FULL)).toEqual({
      ok: true,
      value: {
        score: 8,
        vibe: {
          music: ['techno', 'house'],
          crowdAge: 'age_22_25',
          prices: { drinkCents: 850, beerCents: 300, entryCents: 0 },
          door: { dressCode: 'casual', ease: 'queue' },
          peak: { fillsAtHour: 1, emptiesAtHour: 5 },
          ambience: 'dance',
        },
        review: 'buen rollo',
      },
    });
  });

  it('accepts an empty review', () => {
    expect(parseRatingForm({ ...FULL, review: '' }).ok).toBe(true);
  });

  it('lists every missing field in form order', () => {
    expect(parseRatingForm(EMPTY_RATING_FORM)).toEqual({
      ok: false,
      missing: [
        'score', 'music', 'crowdAge', 'drink', 'beer', 'entry',
        'dressCode', 'doorEase', 'fillsAtHour', 'emptiesAtHour', 'ambience',
      ],
    });
  });

  it('flags unreadable prices and an overlong review, and only those', () => {
    expect(parseRatingForm({ ...FULL, beer: 'caro', review: 'x'.repeat(501) })).toEqual({
      ok: false,
      missing: ['beer', 'review'],
    });
  });
});

describe('toggleGenre', () => {
  it('adds and removes', () => {
    expect(toggleGenre(['techno'], 'house')).toEqual(['techno', 'house']);
    expect(toggleGenre(['techno', 'house'], 'techno')).toEqual(['house']);
  });

  it('ignores a fourth genre', () => {
    expect(toggleGenre(['techno', 'house', 'indie'], 'rock')).toEqual(['techno', 'house', 'indie']);
  });

  it('still removes when full', () => {
    expect(toggleGenre(['techno', 'house', 'indie'], 'house')).toEqual(['techno', 'indie']);
  });
});

describe('ratingRow', () => {
  it('flattens a Rating into the ratings columns', () => {
    const parsed = parseRatingForm(FULL);
    if (!parsed.ok) throw new Error('form should be valid');
    const id = CheckinId.parse('00000000-0000-0000-0000-000000000001');
    expect(ratingRow(id, parsed.value)).toEqual({
      checkin_id: id,
      score: 8,
      music: ['techno', 'house'],
      crowd_age: 'age_22_25',
      drink_cents: 850,
      beer_cents: 300,
      entry_cents: 0,
      dress_code: 'casual',
      door_ease: 'queue',
      fills_at_hour: 1,
      empties_at_hour: 5,
      ambience: 'dance',
      review: 'buen rollo',
    });
  });
});
