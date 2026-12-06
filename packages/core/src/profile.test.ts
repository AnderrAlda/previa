import { describe, expect, it } from 'vitest';
import { parseNewProfile, profileInsertProblem } from './profile';

const madrid = '6f1c1d2e-3b4a-4c5d-8e6f-7a8b9c0d1e2f';
const valid = { username: 'la_polilla', displayName: 'Polilla', homeCityId: madrid };

describe('parseNewProfile', () => {
  it('accepts a complete profile', () => {
    expect(parseNewProfile(valid)).toEqual({ ok: true, profile: valid });
  });

  it('trims and lowercases the username, and trims the name', () => {
    const parsed = parseNewProfile({ ...valid, username: '  La.Polilla ', displayName: ' Polilla ' });
    expect(parsed).toEqual({
      ok: true,
      profile: { username: 'la.polilla', displayName: 'Polilla', homeCityId: madrid },
    });
  });

  it.each([
    ['too short', 'ab'],
    ['too long', 'a'.repeat(31)],
    ['with a space', 'la polilla'],
    ['with an accent', 'pequeñita'],
    ['with a dash', 'la-polilla'],
  ])('rejects a username %s', (_, username) => {
    expect(parseNewProfile({ ...valid, username })).toEqual({
      ok: false,
      problem: { kind: 'invalid', field: 'username' },
    });
  });

  it('rejects a blank name', () => {
    expect(parseNewProfile({ ...valid, displayName: '   ' })).toEqual({
      ok: false,
      problem: { kind: 'invalid', field: 'displayName' },
    });
  });

  it('rejects a name over 50 characters', () => {
    expect(parseNewProfile({ ...valid, displayName: 'x'.repeat(51) })).toEqual({
      ok: false,
      problem: { kind: 'invalid', field: 'displayName' },
    });
  });

  it('asks for a city when none is chosen', () => {
    expect(parseNewProfile({ ...valid, homeCityId: null })).toEqual({
      ok: false,
      problem: { kind: 'invalid', field: 'homeCityId' },
    });
  });
});

// Error bodies as PostgREST returned them against the local stack.
describe('profileInsertProblem', () => {
  it('maps a taken username', () => {
    expect(
      profileInsertProblem({
        code: '23505',
        message: 'duplicate key value violates unique constraint "profiles_username_key"',
        details: 'Key (username)=(prueba) already exists.',
      }),
    ).toEqual({ kind: 'taken' });
  });

  it('maps a profile that already exists for this user', () => {
    expect(
      profileInsertProblem({
        code: '23505',
        message: 'duplicate key value violates unique constraint "profiles_pkey"',
        details: 'Key (id)=(f0000000-0000-0000-0000-00000000000f) already exists.',
      }),
    ).toEqual({ kind: 'exists' });
  });

  it.each([
    ['username', 'username'],
    ['display_name', 'displayName'],
  ] as const)('maps the content filter on %s', (column, field) => {
    expect(
      profileInsertProblem({
        code: 'PV001',
        message: 'content_blocked',
        details: `{"term": "kani", "column": "${column}"}`,
      }),
    ).toEqual({ kind: 'blocked', field });
  });

  it('falls back to unknown for a filter detail it cannot read', () => {
    expect(
      profileInsertProblem({ code: 'PV001', message: 'content_blocked', details: 'not json' }),
    ).toEqual({ kind: 'unknown' });
  });

  it('falls back to unknown for anything else', () => {
    expect(
      profileInsertProblem({ code: '42501', message: 'new row violates row-level security policy', details: null }),
    ).toEqual({ kind: 'unknown' });
  });
});
