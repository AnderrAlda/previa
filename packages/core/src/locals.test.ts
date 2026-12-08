import { describe, expect, it } from 'vitest';
import { LocalBadge, localLabel, localsIn } from './locals';

const MADRID = 'c0000000-0000-0000-0000-000000000001';
const BILBAO = 'c0000000-0000-0000-0000-000000000004';
const LOLA = 'a0000000-0000-0000-0000-000000000001';
const TITO = 'a0000000-0000-0000-0000-000000000002';

const badges = [
  { user_id: LOLA, city_id: MADRID, city_name: 'Madrid' },
  { user_id: LOLA, city_id: BILBAO, city_name: 'Bilbao' },
  { user_id: TITO, city_id: BILBAO, city_name: 'Bilbao' },
].map((row) => LocalBadge.parse(row));

describe('LocalBadge', () => {
  it('reads a local_badges row as camelCase', () => {
    expect(badges[0]).toEqual({ userId: LOLA, cityId: MADRID, cityName: 'Madrid' });
  });

  it('rejects a row without a city', () => {
    expect(LocalBadge.safeParse({ user_id: LOLA }).success).toBe(false);
  });
});

describe('localsIn', () => {
  it('is the set of users who are locals of that city', () => {
    expect(localsIn(badges, MADRID)).toEqual(new Set([LOLA]));
    expect(localsIn(badges, BILBAO)).toEqual(new Set([LOLA, TITO]));
  });

  it('is empty for a city with no locals', () => {
    expect(localsIn(badges, 'c0000000-0000-0000-0000-000000000002').size).toBe(0);
  });
});

describe('localLabel', () => {
  it('names the cities in lower case, in the order given', () => {
    expect(localLabel(badges.filter((b) => b.userId === TITO))).toBe('local de bilbao');
    expect(localLabel(badges.filter((b) => b.userId === LOLA))).toBe('local de madrid y bilbao');
  });

  it('joins three or more cities with commas and a final y', () => {
    const three = [
      ...badges.slice(0, 2),
      LocalBadge.parse({ user_id: LOLA, city_id: 'c0000000-0000-0000-0000-000000000003', city_name: 'Valencia' }),
    ];
    expect(localLabel(three)).toBe('local de madrid, bilbao y valencia');
  });

  it('is null for someone who is a local nowhere', () => {
    expect(localLabel([])).toBeNull();
  });
});
