import { describe, expect, it } from 'vitest';
import { CityId } from './ids';
import { CityPick, isEmptyVibeQuery, rankCityPicks, VibeHit, vibeSearchArgs } from './search';

const MADRID = CityId.parse('7d3f6a2e-1c4b-4e8a-9f00-3b2a1c0d9e8f');

describe('vibeSearchArgs', () => {
  it('turns "bailar indie sin pagar entrada" into the rpc arguments', () => {
    expect(vibeSearchArgs(MADRID, { music: ['indie'], ambience: 'dance', freeEntry: true })).toEqual({
      p_city_id: MADRID,
      p_music: ['indie'],
      p_ambience: 'dance',
      p_free_entry: true,
    });
  });

  it('sends only the city for an empty query', () => {
    expect(vibeSearchArgs(MADRID, {})).toEqual({ p_city_id: MADRID });
  });

  it('drops filters that narrow nothing: empty lists and free entry off', () => {
    expect(vibeSearchArgs(MADRID, { music: [], crowdAge: [], freeEntry: false })).toEqual({ p_city_id: MADRID });
  });

  it('passes the drink ceiling and the crowd ages', () => {
    expect(vibeSearchArgs(MADRID, { maxDrinkCents: 800, crowdAge: ['age_22_25', 'age_26_30'] })).toEqual({
      p_city_id: MADRID,
      p_max_drink_cents: 800,
      p_crowd_ages: ['age_22_25', 'age_26_30'],
    });
  });

  it('keeps a zero drink ceiling', () => {
    expect(vibeSearchArgs(MADRID, { maxDrinkCents: 0 })).toEqual({ p_city_id: MADRID, p_max_drink_cents: 0 });
  });

  it('rejects a query outside the contract', () => {
    expect(() => vibeSearchArgs(MADRID, { music: ['polka'] } as never)).toThrow();
    expect(() => vibeSearchArgs(MADRID, { maxDrinkCents: -1 })).toThrow();
  });
});

describe('isEmptyVibeQuery', () => {
  it('is empty when nothing narrows', () => {
    expect(isEmptyVibeQuery({})).toBe(true);
    expect(isEmptyVibeQuery({ music: [], freeEntry: false })).toBe(true);
  });

  it('is not empty with any filter', () => {
    expect(isEmptyVibeQuery({ ambience: 'talk' })).toBe(false);
    expect(isEmptyVibeQuery({ maxDrinkCents: 500 })).toBe(false);
  });
});

describe('VibeHit', () => {
  it('reads a row of search_venues', () => {
    const hit = VibeHit.parse({
      id: '0b9c2a1e-5f4d-4c3b-8a7e-6d5c4b3a2f10',
      name: 'Sala Quinqué',
      kind: 'concert',
      visibility: 'public',
      ratings_count: 1,
      avg_score: 9,
      genres: ['indie', 'live'],
      ambience: 'dance',
      crowd_age: 'age_22_25',
      median_drink_cents: 700,
      median_entry_cents: 0,
    });
    expect(hit).toMatchObject({ name: 'Sala Quinqué', avgScore: 9, ratingsCount: 1, genres: ['indie', 'live'] });
    expect(hit.prices).toEqual({ drinkCents: 700, entryCents: 0 });
  });
});

describe('CityPick', () => {
  const row = (id: string, name: string, count: number) => ({
    id: `00000000-0000-4000-8000-00000000000${id}`,
    name,
    kind: 'bar',
    visibility: 'public',
    checkins: [{ count }],
  });

  it('reads a venue with the count of check-ins the viewer can see', () => {
    expect(CityPick.parse(row('1', 'Txoko Desvelado', 3))).toEqual({
      id: '00000000-0000-4000-8000-000000000001',
      name: 'Txoko Desvelado',
      kind: 'bar',
      visibility: 'public',
      checkins: 3,
    });
  });

  it('puts the most visited first and, with no check-ins anywhere, every venue by name', () => {
    const picks = (rows: ReturnType<typeof row>[]) => rankCityPicks(rows.map((r) => CityPick.parse(r))).map((p) => p.name);
    expect(picks([row('1', 'Lonja Ruido', 0), row('2', 'Ría de Gin', 4), row('3', 'Herrería Club', 4)])).toEqual([
      'Herrería Club',
      'Ría de Gin',
      'Lonja Ruido',
    ]);
    expect(picks([row('1', 'Txoko Desvelado', 0), row('2', 'Ría de Gin', 0), row('3', 'Herrería Club', 0)])).toEqual([
      'Herrería Club',
      'Ría de Gin',
      'Txoko Desvelado',
    ]);
  });
});
