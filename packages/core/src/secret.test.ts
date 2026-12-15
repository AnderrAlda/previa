import { describe, expect, it } from 'vitest';
import { audienceCandidates, LockedCounts, lockedNote } from './secret';

describe('LockedCounts', () => {
  it('reads the one row the rpc returns', () => {
    expect(
      LockedCounts.parse([
        { venues_followers: 3, venues_chosen: 1, lists_followers: 0, lists_chosen: 2, nights_followers: 4, nights_chosen: 0 },
      ]),
    ).toEqual({
      venues: { followers: 3, chosen: 1 },
      lists: { followers: 0, chosen: 2 },
      nights: { followers: 4, chosen: 0 },
    });
  });

  it('reads no row (signed out) as nothing locked', () => {
    expect(LockedCounts.parse([])).toEqual({
      venues: { followers: 0, chosen: 0 },
      lists: { followers: 0, chosen: 0 },
      nights: { followers: 0, chosen: 0 },
    });
  });

  it('rejects negative counts', () => {
    expect(() =>
      LockedCounts.parse([
        { venues_followers: 0, venues_chosen: 0, lists_followers: 0, lists_chosen: 0, nights_followers: -1, nights_chosen: 0 },
      ]),
    ).toThrow();
  });
});

describe('lockedNote', () => {
  it('says nothing when nothing is locked', () => {
    expect(lockedNote('venues', { followers: 0, chosen: 0 })).toBeNull();
  });

  it('tells you to follow for followers rows', () => {
    expect(lockedNote('venues', { followers: 3, chosen: 0 })).toBe('3 sitios secretos. síguele para verlos.');
    expect(lockedNote('venues', { followers: 1, chosen: 0 })).toBe('1 sitio secreto. síguele para verlo.');
    expect(lockedNote('lists', { followers: 2, chosen: 0 })).toBe('2 listas secretas. síguele para verlas.');
    expect(lockedNote('lists', { followers: 1, chosen: 0 })).toBe('1 lista secreta. síguele para verla.');
    expect(lockedNote('nights', { followers: 3, chosen: 0 })).toBe('3 noches secretas. síguele para verlas.');
    expect(lockedNote('nights', { followers: 1, chosen: 0 })).toBe('1 noche secreta. síguele para verla.');
  });

  it('does not promise that following unlocks chosen rows', () => {
    expect(lockedNote('venues', { followers: 0, chosen: 1 })).toBe('1 sitio que solo enseña a su gente.');
    expect(lockedNote('lists', { followers: 0, chosen: 2 })).toBe('2 listas que solo enseña a su gente.');
  });

  it('joins both when there are both', () => {
    expect(lockedNote('venues', { followers: 2, chosen: 1 })).toBe(
      '2 sitios secretos. síguele para verlos. y 1 más que solo enseña a su gente.',
    );
  });
});

describe('audienceCandidates', () => {
  const p = (id: string, username: string) => ({ id, username, displayName: username.toUpperCase() });

  it('lists your followers and your chosen audience once each, chosen first, then by username', () => {
    const followers = [p('1', 'zoe'), p('2', 'ana'), p('3', 'bea')];
    const members = [p('3', 'bea'), p('4', 'carla')];
    expect(audienceCandidates(followers, members)).toEqual([
      { ...p('3', 'bea'), chosen: true },
      { ...p('4', 'carla'), chosen: true },
      { ...p('2', 'ana'), chosen: false },
      { ...p('1', 'zoe'), chosen: false },
    ]);
  });

  it('is empty when nobody follows you', () => {
    expect(audienceCandidates([], [])).toEqual([]);
  });
});
