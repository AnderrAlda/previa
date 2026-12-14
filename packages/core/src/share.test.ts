import { describe, expect, it } from 'vitest';
import { listShare, nightShare, profileShare } from './share';

const list = (visibility: 'public' | 'followers' | 'chosen', venues: string[] = ['Bar Uno', 'Club Dos']) => ({
  id: 'l1',
  title: 'mis garitos',
  visibility,
  items: venues.map((name) => ({ venue: { name } })),
});

describe('listShare', () => {
  it('shares a public list with its title and venues, linking to the list', () => {
    expect(listShare(list('public'), 'lucia')).toEqual({
      path: '/lists/l1',
      locked: false,
      title: 'mis garitos',
      lines: ['Bar Uno', 'Club Dos'],
      more: 0,
      message: '«mis garitos», una lista de @lucia en previa',
    });
  });

  it('shows at most five venues and counts the rest', () => {
    const share = listShare(list('public', ['a', 'b', 'c', 'd', 'e', 'f', 'g']), 'lucia');
    expect(share.lines).toEqual(['a', 'b', 'c', 'd', 'e']);
    expect(share.more).toBe(2);
  });

  it('shares only the hook of a followers list: no title, no venues, link to the profile', () => {
    const share = listShare(list('followers'), 'lucia');
    expect(share).toEqual({
      path: '/u/lucia',
      locked: true,
      title: 'lista secreta de @lucia',
      lines: ['sigue a @lucia para verla.'],
      more: 0,
      message: 'lista secreta de @lucia. sigue a @lucia para verla.',
    });
    expect(JSON.stringify(share)).not.toMatch(/garitos|Bar Uno|Club Dos/);
  });

  it('does not promise that following unlocks a chosen list', () => {
    const share = listShare(list('chosen'), 'lucia');
    expect(share.locked).toBe(true);
    expect(share.lines).toEqual(['solo la enseña a su gente.']);
    expect(JSON.stringify(share)).not.toMatch(/garitos|Bar Uno|sigue/);
  });
});

describe('nightShare', () => {
  it('links to the night and names its date', () => {
    expect(nightShare({ id: 'n1', nightOf: '2026-12-12' }, 'lucia')).toEqual({
      path: '/night/n1',
      message: 'la noche del sábado 12 de diciembre de @lucia en previa',
    });
  });
});

describe('profileShare', () => {
  it('links to the profile', () => {
    expect(profileShare('lucia')).toEqual({ path: '/u/lucia', message: '@lucia en previa' });
  });
});

