import { describe, expect, it } from 'vitest';
import { Venue, distanceMeters, offersCreate, parseNewVenue, rankVenues, venueInsertProblem, type LatLng } from './venues';

const madrid = '6f1c1d2e-3b4a-4c5d-8e6f-7a8b9c0d1e2f';
const here: LatLng = { lat: 40.4168, lng: -3.7038 };

let n = 0;
function venue(name: string, at: LatLng | null) {
  n += 1;
  return Venue.parse({
    id: `00000000-0000-0000-0000-${String(n).padStart(12, '0')}`,
    name,
    kind: 'bar',
    visibility: 'public',
    lat: at?.lat ?? null,
    lng: at?.lng ?? null,
    city_id: 'c0000000-0000-0000-0000-000000000001',
    created_by: null,
  });
}

const near = venue('Cerca', { lat: 40.417, lng: -3.704 });
const far = venue('Lejos', { lat: 40.43, lng: -3.69 });
const noCoordsB = venue('Zeta sin sitio', null);
const noCoordsA = venue('Árbol sin sitio', null);
const sotano = venue('Sótano Nueve', { lat: 40.42, lng: -3.7 });
const all = [far, noCoordsB, near, noCoordsA];

const names = (ranked: { venue: { name: string } }[]) => ranked.map((r) => r.venue.name);

describe('Venue', () => {
  it('turns lat and lng into one optional point', () => {
    expect(near.at).toEqual({ lat: 40.417, lng: -3.704 });
    expect(noCoordsA.at).toBeNull();
    expect(near.cityId).toBe('c0000000-0000-0000-0000-000000000001');
  });
});

describe('rankVenues', () => {
  it('puts the nearest first and venues without coordinates last, alphabetically', () => {
    const ranked = rankVenues(all, { here, query: '' });
    expect(names(ranked)).toEqual(['Cerca', 'Lejos', 'Árbol sin sitio', 'Zeta sin sitio']);
    expect(ranked[0]?.meters).toBeLessThan(ranked[1]?.meters ?? 0);
    expect(ranked[2]?.meters).toBeNull();
  });

  it('falls back to alphabetical when the position is unknown', () => {
    const ranked = rankVenues(all, { here: null, query: '' });
    expect(names(ranked)).toEqual(['Árbol sin sitio', 'Cerca', 'Lejos', 'Zeta sin sitio']);
    expect(ranked.every((r) => r.meters === null)).toBe(true);
  });

  it('searches ignoring accents, case and extra spaces', () => {
    const list = [...all, sotano];
    expect(names(rankVenues(list, { here, query: 'sotano' }))).toEqual(['Sótano Nueve']);
    expect(names(rankVenues(list, { here, query: '  SÓTANO   nueve ' }))).toEqual(['Sótano Nueve']);
    expect(names(rankVenues(list, { here, query: 'arbol' }))).toEqual(['Árbol sin sitio']);
  });

  it('returns nothing when no name matches', () => {
    expect(rankVenues(all, { here, query: 'zzz' })).toEqual([]);
  });
});

describe('distanceMeters', () => {
  it('is about 505 km from Madrid to Barcelona', () => {
    const km = distanceMeters({ lat: 40.4168, lng: -3.7038 }, { lat: 41.3874, lng: 2.1686 }) / 1000;
    expect(km).toBeGreaterThan(500);
    expect(km).toBeLessThan(510);
  });

  it('is zero for the same point and symmetric', () => {
    const a = { lat: 40.4, lng: -3.7 };
    const b = { lat: 40.5, lng: -3.6 };
    expect(distanceMeters(a, a)).toBe(0);
    expect(distanceMeters(a, b)).toBeCloseTo(distanceMeters(b, a), 6);
  });
});

describe('parseNewVenue', () => {
  const valid = { name: 'Azotea', kind: 'bar', visibility: 'followers', cityId: madrid, at: here };

  it('accepts a complete venue and trims the name', () => {
    expect(parseNewVenue({ ...valid, name: '  Azotea ' })).toEqual({ ok: true, venue: valid });
  });

  it('accepts a venue without a position', () => {
    expect(parseNewVenue({ ...valid, at: null })).toMatchObject({ ok: true });
  });

  it.each([
    ['blank', '   '],
    ['over 80 characters', 'a'.repeat(81)],
  ])('rejects a name that is %s', (_, name) => {
    expect(parseNewVenue({ ...valid, name })).toEqual({ ok: false, problem: { kind: 'invalid', field: 'name' } });
  });

  it('rejects an unknown kind, visibility and city', () => {
    expect(parseNewVenue({ ...valid, kind: 'casa' })).toMatchObject({ problem: { field: 'kind' } });
    expect(parseNewVenue({ ...valid, visibility: 'secret' })).toMatchObject({ problem: { field: 'visibility' } });
    expect(parseNewVenue({ ...valid, cityId: 'nope' })).toMatchObject({ problem: { field: 'cityId' } });
  });

  it('rejects an impossible position', () => {
    expect(parseNewVenue({ ...valid, at: { lat: 91, lng: 0 } })).toMatchObject({ problem: { field: 'at' } });
  });
});

describe('venueInsertProblem', () => {
  it('maps a content filter hit on the name to blocked', () => {
    expect(
      venueInsertProblem({ code: 'PV001', message: 'content_blocked', details: '{"term": "kani", "column": "name"}' }),
    ).toEqual({ kind: 'blocked' });
  });

  it.each([
    ['a filter hit on another column', { code: 'PV001', message: 'content_blocked', details: '{"column": "x"}' }],
    ['a policy refusal', { code: '42501', message: 'new row violates row-level security policy', details: null }],
    ['a lost connection', { code: '', message: 'Failed to fetch', details: null }],
  ])('maps %s to unknown', (_, error) => {
    expect(venueInsertProblem(error)).toEqual({ kind: 'unknown' });
  });
});

describe('offersCreate', () => {
  const ranked = rankVenues([sotano, near], { here, query: '' });

  it('offers a new name and hides the offer for one already listed, ignoring case and accents', () => {
    expect(offersCreate(ranked, 'Sótano')).toBe(true);
    expect(offersCreate(ranked, '  sotano NUEVE ')).toBe(false);
  });

  it('offers nothing for an empty search', () => {
    expect(offersCreate(ranked, '   ')).toBe(false);
  });
});
