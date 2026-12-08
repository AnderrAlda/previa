import { describe, expect, it } from 'vitest';
import { HEAT_LEVELS, heatByVenue, heatLevel, VenueHeat } from './heat';

const BAR = 'b0000000-0000-0000-0000-0000000000a1';
const CLUB = 'b0000000-0000-0000-0000-0000000000a2';

describe('VenueHeat', () => {
  it('reads a venue_heat row as camelCase', () => {
    expect(VenueHeat.parse({ venue_id: BAR, people_3h: 4 })).toEqual({ venueId: BAR, people: 4 });
  });

  it('rejects a negative count', () => {
    expect(VenueHeat.safeParse({ venue_id: BAR, people_3h: -1 }).success).toBe(false);
  });
});

describe('heatByVenue', () => {
  it('maps each venue to its people; a venue without a row is empty', () => {
    const heat = heatByVenue([VenueHeat.parse({ venue_id: BAR, people_3h: 3 })]);
    expect(heat(BAR)).toBe(3);
    expect(heat(CLUB)).toBe(0);
  });
});

describe('heatLevel', () => {
  it('goes from empty to packed as people arrive', () => {
    expect([0, 1, 2, 3, 5, 6, 9, 10, 40].map((n) => heatLevel(n).level)).toEqual([0, 1, 1, 2, 2, 3, 3, 4, 4]);
  });

  it('rises a level when three people check in at an empty venue', () => {
    expect(heatLevel(3).level).toBeGreaterThan(heatLevel(0).level);
  });

  it('labels every level, in lower case', () => {
    expect(HEAT_LEVELS.map((l) => l.label)).toEqual(['vacío', 'algo de gente', 'animado', 'lleno', 'a reventar']);
    expect(heatLevel(7)).toEqual({ level: 3, label: 'lleno' });
  });
});
