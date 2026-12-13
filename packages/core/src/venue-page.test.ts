import { describe, expect, it } from 'vitest';
import { formatEuros, peopleWhoWent, reviewsOf, VenueCheckin, VenueListRef, VenueVibe } from './venue-page';

const checkinRow = (n: number, rating: unknown) => ({
  id: `d0000000-0000-0000-0000-00000000000${n}`,
  photo_front: `u/${n}-front.jpg`,
  photo_back: `u/${n}-back.jpg`,
  user_id: 'f0000000-0000-0000-0000-00000000000f',
  created_at: `2026-12-0${n}T23:30:00+00:00`,
  night: { user: { username: 'prueba' } },
  rating,
});

describe('VenueVibe', () => {
  it('reads a venue_vibe row as camelCase', () => {
    const vibe = VenueVibe.parse({
      venue_id: 'b0000000-0000-0000-0000-0000000000a1',
      ratings_count: 2,
      avg_score: 8.5,
      genres: ['techno', 'house', 'indie', 'rock'],
      ambience: 'dance',
      crowd_age: 'age_22_25',
      dress_code: 'casual',
      door_ease: 'queue',
      fills_at_hour: 1,
      empties_at_hour: 5,
      median_drink_cents: 850,
      median_beer_cents: 300,
      median_entry_cents: 0,
      top_genre: 'techno',
    });
    expect(vibe).toMatchObject({ ratingsCount: 2, avgScore: 8.5, medianDrinkCents: 850, medianEntryCents: 0 });
    expect(vibe.genres).toEqual(['techno', 'house', 'indie', 'rock']);
  });

  it('rejects a row with a missing field', () => {
    expect(VenueVibe.safeParse({ ratings_count: 1 }).success).toBe(false);
  });
});

describe('VenueCheckin', () => {
  it('takes the username from the nested night and keeps both photo paths', () => {
    const checkin = VenueCheckin.parse(checkinRow(1, { score: 9, review: 'vinilo bueno' }));
    expect(checkin.username).toBe('prueba');
    expect(checkin.userId).toBe('f0000000-0000-0000-0000-00000000000f');
    expect(checkin.photos).toEqual({ front: 'u/1-front.jpg', back: 'u/1-back.jpg' });
    expect(checkin.rating).toEqual({ score: 9, review: 'vinilo bueno' });
  });

  it('accepts a check-in nobody rated yet', () => {
    expect(VenueCheckin.parse(checkinRow(1, null)).rating).toBeNull();
  });
});

describe('reviewsOf', () => {
  it('keeps only ratings with a written review, in order', () => {
    const checkins = [
      checkinRow(3, { score: 7, review: '  ' }),
      checkinRow(2, null),
      checkinRow(1, { score: 9, review: ' buen rollo ' }),
    ].map((row) => VenueCheckin.parse(row));
    expect(reviewsOf(checkins)).toEqual([
      {
        id: checkins[2]?.id,
        userId: 'f0000000-0000-0000-0000-00000000000f',
        username: 'prueba',
        score: 9,
        review: 'buen rollo',
      },
    ]);
  });
});

describe('formatEuros', () => {
  it.each([
    [0, '0 €'],
    [300, '3 €'],
    [850, '8,50 €'],
    [1205, '12,05 €'],
    [5, '0,05 €'],
  ])('writes %i cents as %s', (cents, text) => expect(formatEuros(cents)).toBe(text));
});

describe('peopleWhoWent', () => {
  const shot = (n: number, userId: string, username: string) =>
    VenueCheckin.parse({ ...checkinRow(n, null), user_id: userId, night: { user: { username } } });

  it('lists each person once, in the order of their latest check-in', () => {
    const a = 'f0000000-0000-0000-0000-00000000000a';
    const b = 'f0000000-0000-0000-0000-00000000000b';
    // Check-ins come newest first.
    const people = peopleWhoWent([shot(3, a, 'ana'), shot(2, b, 'bea'), shot(1, a, 'ana')]);
    expect(people).toEqual([
      { userId: a, username: 'ana' },
      { userId: b, username: 'bea' },
    ]);
  });

  it('is empty with no check-ins', () => {
    expect(peopleWhoWent([])).toEqual([]);
  });
});

describe('VenueListRef', () => {
  it('reads a list_items row with its list and owner', () => {
    const ref = VenueListRef.parse({
      list: { id: 'c0000000-0000-0000-0000-0000000000c1', title: 'techno bilbao', owner: { username: 'ana' } },
    });
    expect(ref).toEqual({ id: 'c0000000-0000-0000-0000-0000000000c1', title: 'techno bilbao', owner: 'ana' });
  });
});
