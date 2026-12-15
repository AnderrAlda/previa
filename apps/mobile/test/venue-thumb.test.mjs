// A venue without a photo shows its initial on a film frame, never an empty grey box.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { venueThumb } from '../src/ui/identity.ts';

test('with a photo, the thumbnail is the photo', () => {
  assert.deepEqual(venueThumb('https://x/p.jpg', 'Sala Quinqué'), { photo: 'https://x/p.jpg' });
});

test('without a photo, the thumbnail is the first letter of the name', () => {
  assert.deepEqual(venueThumb(undefined, 'Sala Quinqué'), { initial: 'S' });
  assert.deepEqual(venueThumb('', 'el Junco'), { initial: 'E' });
  assert.deepEqual(venueThumb(undefined, '¡Ñaque!'), { initial: 'Ñ' });
  assert.deepEqual(venueThumb(undefined, '  1001 noches'), { initial: '1' });
});

test('while the cover is loading, the frame stays bare', () => {
  assert.deepEqual(venueThumb(null, 'Sala Quinqué'), { initial: null });
});

test('a name with nothing to stamp still shows a mark', () => {
  assert.deepEqual(venueThumb(undefined, '  ★ '), { initial: '?' });
});
