import { describe, expect, it, vi } from 'vitest';
import { avatarPath, batched } from './avatars';
import { UserId } from './ids';

const me = UserId.parse('a0000000-0000-0000-0000-000000000001');

describe('avatarPath', () => {
  it('puts the photo in the owner folder under a fresh name', () => {
    expect(avatarPath(me, '11111111-1111-1111-1111-111111111111')).toBe(
      'a0000000-0000-0000-0000-000000000001/11111111-1111-1111-1111-111111111111.jpg',
    );
  });
});

describe('batched', () => {
  it('loads every key asked for in the same tick with one call', async () => {
    const load = vi.fn(async (keys: string[]) => new Map(keys.map((k) => [k, k.toUpperCase()])));
    const get = batched(load, null);
    const results = await Promise.all([get('a'), get('b'), get('a')]);
    expect(results).toEqual(['A', 'B', 'A']);
    expect(load).toHaveBeenCalledTimes(1);
    expect(load).toHaveBeenCalledWith(['a', 'b']);
  });

  it('gives the fallback for a key the loader did not return', async () => {
    const get = batched(async () => new Map<string, string>(), null);
    expect(await get('missing')).toBeNull();
  });

  it('starts a new batch after the previous one has gone out', async () => {
    const load = vi.fn(async (keys: string[]) => new Map(keys.map((k) => [k, k])));
    const get = batched(load, null);
    await get('a');
    await get('b');
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('rejects every caller of a batch whose load fails', async () => {
    const get = batched(async () => {
      throw new Error('down');
    }, null);
    await expect(Promise.all([get('a'), get('b')])).rejects.toThrow('down');
  });
});
