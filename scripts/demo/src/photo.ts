// Invented night photos: a dark scene with out-of-focus lights, film grain and an orange date
// stamp in the corner, like a disposable camera. No stock images, no real places.
import jpeg from 'jpeg-js';
import type { VenueKind } from '@previa/core';
import { rng } from './random';

export const PHOTO_WIDTH = 360;
export const PHOTO_HEIGHT = 480;

type Rgb = [number, number, number];

// The colour of the light in each kind of place.
const PALETTE: Record<VenueKind, Rgb[]> = {
  bar: [[255, 170, 80], [255, 120, 60], [240, 210, 150]],
  cocktail_bar: [[200, 90, 160], [255, 160, 90], [120, 90, 220]],
  club: [[80, 120, 255], [230, 60, 160], [60, 220, 220]],
  rave: [[255, 40, 60], [200, 30, 30], [255, 255, 255]],
  concert: [[255, 200, 120], [120, 160, 255], [255, 80, 80]],
  party: [[255, 90, 200], [90, 255, 160], [255, 220, 60]],
  event: [[255, 190, 110], [180, 220, 255], [255, 140, 90]],
};

// 3x5 pixel glyphs for the stamp.
const GLYPHS: Record<string, string> = {
  '0': '111101101101111', '1': '010110010010111', '2': '111001111100111', '3': '111001111001111',
  '4': '101101111001001', '5': '111100111001111', '6': '111100111101111', '7': '111001001001001',
  '8': '111101111101111', '9': '111101111001111', ':': '000010000010000', "'": '010010000000000',
  ' ': '000000000000000',
};

export function renderPhoto(seed: string, kind: VenueKind, side: 'front' | 'back', stamp: string): Uint8Array {
  const r = rng(seed);
  const w = PHOTO_WIDTH;
  const h = PHOTO_HEIGHT;
  const img = new Float32Array(w * h * 3);
  const palette = PALETTE[kind];

  const base = palette[0]!;
  for (let y = 0; y < h; y++) {
    const shade = 0.04 + 0.1 * (y / h);
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 3;
      img[i] = base[0] * shade;
      img[i + 1] = base[1] * shade;
      img[i + 2] = base[2] * shade;
    }
  }

  // Lights: soft discs added on top of each other.
  const glow = (cx: number, cy: number, radius: number, color: Rgb, strength: number) => {
    const x0 = Math.max(0, Math.floor(cx - radius));
    const x1 = Math.min(w - 1, Math.ceil(cx + radius));
    const y0 = Math.max(0, Math.floor(cy - radius));
    const y1 = Math.min(h - 1, Math.ceil(cy + radius));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const d = Math.hypot(x - cx, y - cy) / radius;
        if (d >= 1) continue;
        const a = strength * (1 - d * d) ** 2;
        const i = (y * w + x) * 3;
        img[i]! += color[0] * a;
        img[i + 1]! += color[1] * a;
        img[i + 2]! += color[2] * a;
      }
    }
  };
  const lights = side === 'back' ? r.int(14, 26) : r.int(6, 12);
  for (let n = 0; n < lights; n++) {
    glow(r.next() * w, r.next() * h * 0.75, r.int(8, 46), r.pick(palette), 0.25 + r.next() * 0.6);
  }
  if (side === 'front') {
    // A flash-lit face-ish blob close to the lens, the selfie side of the check-in.
    glow(w * (0.4 + r.next() * 0.2), h * (0.5 + r.next() * 0.15), w * 0.45, [255, 205, 175], 0.85);
  }

  // Film grain, then the stamp drawn over it.
  for (let i = 0; i < img.length; i += 3) {
    const g = (r.next() + r.next() + r.next() - 1.5) * 34;
    img[i]! += g;
    img[i + 1]! += g;
    img[i + 2]! += g;
  }
  drawStamp(img, w, h, stamp);

  const data = Buffer.alloc(w * h * 4);
  for (let p = 0, i = 0; p < w * h; p++, i += 3) {
    data[p * 4] = clamp(img[i]!);
    data[p * 4 + 1] = clamp(img[i + 1]!);
    data[p * 4 + 2] = clamp(img[i + 2]!);
    data[p * 4 + 3] = 255;
  }
  return new Uint8Array(jpeg.encode({ data, width: w, height: h }, 72).data);
}

function drawStamp(img: Float32Array, w: number, h: number, text: string) {
  const scale = 3;
  const advance = 4 * scale;
  let x0 = w - 14 - text.length * advance;
  const y0 = h - 14 - 5 * scale;
  for (const ch of text) {
    const glyph = GLYPHS[ch] ?? GLYPHS[' ']!;
    for (let gy = 0; gy < 5; gy++) {
      for (let gx = 0; gx < 3; gx++) {
        if (glyph[gy * 3 + gx] !== '1') continue;
        for (let dy = 0; dy < scale; dy++) {
          for (let dx = 0; dx < scale; dx++) {
            const i = ((y0 + gy * scale + dy) * w + x0 + gx * scale + dx) * 3;
            img[i] = 255;
            img[i + 1] = 150;
            img[i + 2] = 40;
          }
        }
      }
    }
    x0 += advance;
  }
}

const clamp = (v: number) => (v < 0 ? 0 : v > 255 ? 255 : Math.round(v));
