import { describe, expect, it } from 'vitest';
import { BADGES, badgeBoard, nightStats, type BadgeNight } from './badges';
import type { VenueKind } from './enums';

// A hand-built night in Madrid (UTC+1 in winter): stops are [local "HH:MM" on the night or the
// morning after, venue id, kind].
type StopSpec = [hhmm: string, venue: string, kind: VenueKind];
function night(nightOf: string, ...stops: StopSpec[]): BadgeNight {
  return {
    nightOf,
    timeZone: 'Europe/Madrid',
    stops: stops.map(([hhmm, id, kind]) => {
      const [h, m] = hhmm.split(':').map(Number) as [number, number];
      // Hours before noon belong to the morning after; Madrid is UTC+1 in December.
      const day = new Date(`${nightOf}T00:00:00Z`);
      if (h < 12) day.setUTCDate(day.getUTCDate() + 1);
      day.setUTCHours(h - 1, m);
      return { at: day.toISOString(), venue: { id, kind } };
    }),
  };
}

// `n` nights in December 2026, one per day from the 1st (a Tuesday).
const days = (n: number, ...stops: StopSpec[]) =>
  Array.from({ length: n }, (_, i) => night(`2026-12-${String(i + 1).padStart(2, '0')}`, ...stops));

const earned = (nights: BadgeNight[]) => badgeBoard(nights).earned.map((b) => b.id);

describe('nightStats', () => {
  it('is all zeros for an empty diary', () => {
    expect(nightStats([])).toEqual({
      nights: 0,
      clubClosings: 0,
      earlyNights: 0,
      maxVenues: 0,
      mostNightsAtOneVenue: 0,
      breakfastCheckins: 0,
      mondayNights: 0,
    });
  });

  it('ignores nights with no stops', () => {
    expect(nightStats([night('2026-12-07')]).nights).toBe(0);
  });

  it('reads the clock of the city, not of the device', () => {
    // 23:30 UTC is 00:30 in Madrid: before 1, so an early night.
    const n: BadgeNight = {
      nightOf: '2026-12-04',
      timeZone: 'Europe/Madrid',
      stops: [{ at: '2026-12-04T23:30:00Z', venue: { id: 'v1', kind: 'bar' } }],
    };
    expect(nightStats([n]).earlyNights).toBe(1);
    expect(nightStats([{ ...n, timeZone: 'UTC' }]).earlyNights).toBe(1);
    expect(nightStats([{ ...n, timeZone: 'Atlantic/Azores' }]).earlyNights).toBe(1); // 22:30
    expect(nightStats([{ ...n, timeZone: 'Asia/Tokyo' }]).earlyNights).toBe(0); // 08:30
  });
});

describe('cerraste 10 discotecas', () => {
  it('counts nights that end in a club', () => {
    expect(earned(days(10, ['23:00', 'bar', 'bar'], ['02:00', 'club', 'club']))).toContain('cerraste-10-discotecas');
  });

  it('needs ten, not nine', () => {
    expect(earned(days(9, ['02:00', 'club', 'club']))).not.toContain('cerraste-10-discotecas');
  });

  it('does not count a club in the middle of the night', () => {
    const nights = days(10, ['00:00', 'club', 'club'], ['04:00', 'kebab', 'bar']);
    expect(nightStats(nights).clubClosings).toBe(0);
    expect(earned(nights)).not.toContain('cerraste-10-discotecas');
  });

  it('a rave or a concert is not a club', () => {
    expect(earned(days(10, ['02:00', 'r', 'rave']))).not.toContain('cerraste-10-discotecas');
  });
});

describe('nunca antes de la 1', () => {
  it('five nights, every first check-in at 1 or later', () => {
    expect(earned(days(5, ['01:00', 'a', 'bar'], ['03:00', 'b', 'club']))).toContain('nunca-antes-de-la-1');
  });

  it('one night out at midnight breaks it', () => {
    const nights = [...days(9, ['01:30', 'a', 'bar']), night('2026-12-20', ['00:59', 'a', 'bar'])];
    expect(earned(nights)).not.toContain('nunca-antes-de-la-1');
  });

  it('an evening start breaks it too', () => {
    expect(earned([...days(5, ['02:00', 'a', 'bar']), night('2026-12-20', ['21:00', 'a', 'bar'])])).not.toContain(
      'nunca-antes-de-la-1',
    );
  });

  it('four nights are too few to say never', () => {
    expect(earned(days(4, ['02:00', 'a', 'bar']))).not.toContain('nunca-antes-de-la-1');
  });
});

describe('the rest of the board', () => {
  it('primera noche with one night', () => {
    expect(earned([])).toEqual([]);
    expect(earned([night('2026-12-04', ['23:00', 'a', 'bar'])])).toEqual(['primera-noche']);
  });

  it('cinco sitios en una noche', () => {
    const five = night('2026-12-04', ...['a', 'b', 'c', 'd', 'e'].map((v, i): StopSpec => [`0${i}:00`, v, 'bar']));
    const four = night('2026-12-05', ...['a', 'b', 'c', 'd'].map((v, i): StopSpec => [`0${i}:00`, v, 'bar']));
    expect(earned([five])).toContain('cinco-sitios');
    expect(earned([four])).not.toContain('cinco-sitios');
    // Five check-ins at two places are two places.
    const two = night('2026-12-06', ...[0, 1, 2, 3, 4].map((i): StopSpec => [`0${i}:00`, i % 2 ? 'a' : 'b', 'bar']));
    expect(earned([two])).not.toContain('cinco-sitios');
  });

  it('lo de siempre: the same venue on five different nights', () => {
    expect(earned(days(5, ['23:00', 'casa', 'bar']))).toContain('lo-de-siempre');
    // Five check-ins at the same place in one night are still one night.
    const one = night('2026-12-04', ...[0, 1, 2, 3, 4].map((i): StopSpec => [`0${i}:00`, 'casa', 'bar']));
    expect(nightStats([one]).mostNightsAtOneVenue).toBe(1);
    expect(earned(days(4, ['23:00', 'casa', 'bar']))).not.toContain('lo-de-siempre');
  });

  it('hasta el desayuno: a check-in from 6 to 11 in the morning', () => {
    expect(earned([night('2026-12-04', ['06:00', 'a', 'club'])])).toContain('hasta-el-desayuno');
    expect(earned([night('2026-12-04', ['05:59', 'a', 'club'])])).not.toContain('hasta-el-desayuno');
  });

  it('el lunes también es noche', () => {
    expect(earned([night('2026-12-07', ['23:00', 'a', 'bar'])])).toContain('lunes');
    expect(earned([night('2026-12-08', ['23:00', 'a', 'bar'])])).not.toContain('lunes');
  });
});

describe('badgeBoard', () => {
  it('splits every badge into earned or locked, in registry order', () => {
    const board = badgeBoard(days(10, ['02:00', 'club', 'club']));
    expect([...board.earned, ...board.locked].map((b) => b.id).sort()).toEqual(BADGES.map((b) => b.id).sort());
    expect(board.earned.map((b) => b.id)).toEqual([
      'primera-noche',
      'cerraste-10-discotecas',
      'nunca-antes-de-la-1',
      'lo-de-siempre',
      'lunes', // the 7th
    ]);
  });

  it('every badge has a unique id, a title and a hint', () => {
    expect(new Set(BADGES.map((b) => b.id)).size).toBe(BADGES.length);
    for (const b of BADGES) {
      expect(b.title.length).toBeGreaterThan(0);
      expect(b.hint.length).toBeGreaterThan(0);
    }
  });
});
