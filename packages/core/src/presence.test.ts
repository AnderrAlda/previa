import { describe, expect, it } from 'vitest';
import { FriendPresence, presenceLabel } from './presence';

const row = (zone: unknown) => ({
  updated_at: '2026-12-07T00:40:00+00:00',
  user: { id: 'f0000000-0000-0000-0000-0000000000b0', username: 'noctambula', display_name: 'Noctámbula' },
  city: { name: 'Madrid' },
  zone,
});

describe('FriendPresence', () => {
  it('reads who, where and when from the presence select', () => {
    expect(FriendPresence.parse(row({ name: 'Malasaña' }))).toEqual({
      userId: 'f0000000-0000-0000-0000-0000000000b0',
      username: 'noctambula',
      displayName: 'Noctámbula',
      city: 'Madrid',
      zone: 'Malasaña',
      at: '2026-12-07T00:40:00+00:00',
    });
  });

  it('accepts a presence with no zone', () => {
    expect(FriendPresence.parse(row(null)).zone).toBeNull();
  });

  it('rejects a row without a city', () => {
    expect(FriendPresence.safeParse({ ...row(null), city: null }).success).toBe(false);
  });
});

describe('presenceLabel', () => {
  it('names the neighbourhood', () => {
    expect(presenceLabel(FriendPresence.parse(row({ name: 'Malasaña' })))).toBe('por Malasaña');
  });

  it('falls back to the city when there is no zone', () => {
    expect(presenceLabel(FriendPresence.parse(row(null)))).toBe('por Madrid');
  });
});
