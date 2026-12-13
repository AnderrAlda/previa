import jpeg from 'jpeg-js';
import { describe, expect, it } from 'vitest';
import { PHOTO_HEIGHT, PHOTO_WIDTH, renderPhoto } from './photo';

describe('renderPhoto', () => {
  it('encodes a portrait JPEG', () => {
    const bytes = renderPhoto('a', 'club', 'back', "'26 12 12  23:40");
    expect([bytes[0], bytes[1]]).toEqual([0xff, 0xd8]);
    const decoded = jpeg.decode(bytes);
    expect([decoded.width, decoded.height]).toEqual([PHOTO_WIDTH, PHOTO_HEIGHT]);
  });

  it('is the same picture for the same seed and a different one for another', () => {
    const a = renderPhoto('a', 'bar', 'front', '23:40');
    expect(renderPhoto('a', 'bar', 'front', '23:40')).toEqual(a);
    expect(renderPhoto('b', 'bar', 'front', '23:40')).not.toEqual(a);
  });

  it('prints the stamp in orange in the bottom-right corner', () => {
    const { data } = jpeg.decode(renderPhoto('a', 'rave', 'back', '88:88'));
    // The middle bar of the last 8: row 2 of the glyph, scale 3, 14 px from the edges.
    const x = PHOTO_WIDTH - 14 - 4 * 3 + 4;
    const y = PHOTO_HEIGHT - 14 - 15 + 7;
    const i = (y * PHOTO_WIDTH + x) * 4;
    expect(data[i]).toBeGreaterThan(200);
    expect(data[i + 2]).toBeLessThan(110);
  });
});
