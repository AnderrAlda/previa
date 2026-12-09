import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { DataFailure, decode, isForeground, shouldRetry, toDataError, type DataError } from './data';
import { City, ListSummary, PROFILE_SELECT, Profile } from './rows';

const madrid = '6f1c1d2e-3b4a-4c5d-8e6f-7a8b9c0d1e2f';
const me = 'f0000000-0000-0000-0000-00000000000f';

describe('City', () => {
  it('parses a row', () => {
    expect(City.parse({ id: madrid, name: 'Madrid' })).toEqual({ id: madrid, name: 'Madrid' });
  });

  it.each([
    ['a bad uuid', { id: 'madrid', name: 'Madrid' }],
    ['a missing name', { id: madrid }],
    ['a numeric name', { id: madrid, name: 4 }],
  ])('rejects %s', (_label, row) => {
    expect(City.safeParse(row).success).toBe(false);
  });
});

describe('Profile', () => {
  const row = {
    id: me,
    username: 'prueba',
    display_name: 'Prueba',
    city: { id: madrid, name: 'Madrid' },
  };

  it('parses the PostgREST row into camelCase', () => {
    expect(Profile.parse(row)).toEqual({
      id: me,
      username: 'prueba',
      displayName: 'Prueba',
      city: { id: madrid, name: 'Madrid' },
    });
  });

  it('selects the columns the parser reads, through the named foreign key', () => {
    expect(PROFILE_SELECT).toContain('profiles_home_city_id_fkey');
  });

  it.each([
    ['a bad user id', { ...row, id: 'nope' }],
    ['a missing city', { ...row, city: undefined }],
    ['a null city', { ...row, city: null }],
    ['a city array from a wrong embed', { ...row, city: [{ id: madrid, name: 'Madrid' }] }],
    ['a bad city id', { ...row, city: { id: 'x', name: 'Madrid' } }],
    ['a numeric display name', { ...row, display_name: 7 }],
    ['an invalid username', { ...row, username: 'No Valido!' }],
  ])('rejects %s', (_label, bad) => {
    expect(Profile.safeParse(bad).success).toBe(false);
  });
});

describe('ListSummary', () => {
  const row = { id: '1b2c3d4e-5f60-4718-8293-a4b5c6d7e8f9', title: 'Para empezar la noche', visibility: 'followers' };

  it('parses a list row', () => {
    expect(ListSummary.parse(row)).toEqual(row);
  });

  it('rejects a visibility the database does not have', () => {
    expect(ListSummary.safeParse({ ...row, visibility: 'friends' }).success).toBe(false);
  });
});

describe('toDataError', () => {
  const cases: [string, { code: string; message: string; details: string | null }, DataError][] = [
    [
      'row-level security',
      { code: '42501', message: 'new row violates row-level security policy for table "venues"', details: null },
      { kind: 'forbidden' },
    ],
    [
      'the content filter',
      { code: 'PV001', message: 'content_blocked', details: '{"term": "kani", "column": "display_name"}' },
      { kind: 'blocked', column: 'display_name' },
    ],
    [
      'a content filter detail it cannot read',
      { code: 'PV001', message: 'content_blocked', details: 'not json' },
      { kind: 'unknown', code: 'PV001' },
    ],
    [
      'a unique violation',
      {
        code: '23505',
        message: 'duplicate key value violates unique constraint "profiles_username_key"',
        details: 'Key (username)=(prueba) already exists.',
      },
      { kind: 'conflict', constraint: 'profiles_username_key' },
    ],
    [
      'a unique violation with no constraint name',
      { code: '23505', message: 'duplicate key', details: null },
      { kind: 'conflict', constraint: null },
    ],
    [
      'a single-row query with no row',
      {
        code: 'PGRST116',
        message: 'JSON object requested, multiple (or no) rows returned',
        details: 'The result contains 0 rows',
      },
      { kind: 'notFound' },
    ],
    [
      'a failed fetch',
      { code: '', message: 'TypeError: Failed to fetch', details: '' },
      { kind: 'network' },
    ],
    [
      'a failed request on native',
      { code: '', message: 'TypeError: Network request failed', details: '' },
      { kind: 'network' },
    ],
    [
      'anything else',
      { code: '42P01', message: 'relation "x" does not exist', details: null },
      { kind: 'unknown', code: '42P01' },
    ],
  ];

  it.each(cases)('maps %s', (_label, error, expected) => {
    expect(toDataError(error)).toEqual(expected);
  });
});

describe('decode', () => {
  const Cities = z.array(City);

  function failure(fn: () => unknown): DataError {
    try {
      fn();
    } catch (e) {
      if (e instanceof DataFailure) return e.error;
      throw e;
    }
    throw new Error('expected decode to throw');
  }

  it('returns parsed data', () => {
    expect(decode(Cities, { data: [{ id: madrid, name: 'Madrid' }], error: null })).toEqual([
      { id: madrid, name: 'Madrid' },
    ]);
  });

  it('throws the mapped error when the response carries one', () => {
    const error = { code: '42501', message: 'permission denied', details: null };
    expect(failure(() => decode(Cities, { data: null, error }))).toEqual({ kind: 'forbidden' });
  });

  it('throws invalid when the data does not match the schema', () => {
    const error = failure(() => decode(Cities, { data: [{ id: 'x', name: 'Madrid' }], error: null }));
    expect(error.kind).toBe('invalid');
  });

  it('throws invalid when there is no data at all', () => {
    expect(failure(() => decode(Cities, { data: null, error: null })).kind).toBe('invalid');
  });
});

describe('shouldRetry', () => {
  const failureOf = (error: DataError) => new DataFailure(error);

  it.each([
    [{ kind: 'network' }, true],
    [{ kind: 'unknown', code: '500' }, true],
    [{ kind: 'forbidden' }, false],
    [{ kind: 'blocked', column: 'username' }, false],
    [{ kind: 'conflict', constraint: null }, false],
    [{ kind: 'notFound' }, false],
    [{ kind: 'invalid', message: 'bad' }, false],
  ] satisfies [DataError, boolean][])('on a first failure of %j returns %s', (error, expected) => {
    expect(shouldRetry(0, failureOf(error))).toBe(expected);
  });

  it('gives up after three retries', () => {
    const error = failureOf({ kind: 'network' });
    expect([0, 1, 2, 3, 4].map((n) => shouldRetry(n, error))).toEqual([true, true, true, false, false]);
  });

  it('does not retry an error that is not a DataFailure', () => {
    expect(shouldRetry(0, new Error('boom'))).toBe(false);
  });
});

describe('isForeground', () => {
  it('counts only an active app as focused', () => {
    expect(isForeground('active')).toBe(true);
  });

  it('treats background, the iOS inactive state and unknown states as unfocused', () => {
    for (const status of ['background', 'inactive', 'unknown', 'extension']) expect(isForeground(status)).toBe(false);
  });
});
