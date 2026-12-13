import { describe, expect, it } from 'vitest';
import { geohash6 } from './geohash';

describe('geohash6', () => {
  it('matches the reference geohash', () => {
    // The textbook examples: (57.64911, 10.40744) -> u4pruy and (42.6, -5.6) -> ezs42.
    expect(geohash6(42.6, -5.6).slice(0, 5)).toBe('ezs42');
    expect(geohash6(57.64911, 10.40744)).toBe('u4pruy');
  });
});
