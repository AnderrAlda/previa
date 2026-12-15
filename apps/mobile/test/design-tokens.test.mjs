// The design tokens are the only colours on screen, so WCAG AA is checked here once for every pairing
// the primitives in src/ui use: text 4.5:1, large text and non-text UI 3:1.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as theme from '../src/theme.ts';
import { initials, pick } from '../src/ui/identity.ts';

const { color, type, radius } = theme;

function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
const atLeast = (fg, bg, min, what) =>
  assert.ok(contrast(fg, bg) >= min, `${what}: ${fg} on ${bg} is ${contrast(fg, bg).toFixed(2)}:1, needs ${min}:1`);

const surfaces = ['bg', 'surface', 'raised'];

test('every text tone reads at AA (4.5:1) on every surface', () => {
  for (const tone of ['text', 'muted', 'accent']) {
    for (const s of surfaces) atLeast(color[tone], color[s], 4.5, `${tone} on ${s}`);
  }
});

test('inverted text reads at AA on the solid button and the accent badge', () => {
  atLeast(color.bg, color.text, 4.5, 'solid button label');
  atLeast(color.bg, color.accent, 4.5, 'accent badge label');
});

test('the second grey marks controls at 3:1 on every surface, and is never a text tone', () => {
  for (const s of surfaces) atLeast(color.faint, color[s], 3, `faint on ${s}`);
  assert.ok(contrast(color.faint, color.bg) < 4.5, 'faint is a UI grey; text uses muted');
});

test('surfaces step up from the background and stay distinct', () => {
  const steps = surfaces.map((s) => luminance(color[s]));
  assert.deepEqual([...steps].sort((a, b) => a - b), steps);
  assert.equal(new Set(steps).size, surfaces.length);
});

test('every avatar colour carries white initials at AA', () => {
  assert.ok(color.avatar.length >= 5);
  for (const bg of color.avatar) atLeast(color.text, bg, 4.5, 'avatar initials');
});

test('the type scale has display sizes above the title, and line heights fit their size', () => {
  const sizes = ['display', 'title', 'headline', 'body', 'small'].map((v) => type[v].fontSize);
  assert.deepEqual([...sizes].sort((a, b) => b - a), sizes);
  assert.equal(new Set(sizes).size, sizes.length);
  for (const [name, t] of Object.entries(type)) assert.ok(t.lineHeight >= t.fontSize, `${name} line height`);
  assert.ok(radius.sm < radius.md && radius.md < radius.lg);
});

test('no shadow, gradient or glow tokens exist', () => {
  const names = JSON.stringify(Object.keys(theme)) + JSON.stringify(Object.keys(color));
  assert.doesNotMatch(names, /shadow|gradient|glow|elevation/i);
});

test('initials: first letters of up to two words, or of the handle', () => {
  assert.equal(initials('Lucía Vela'), 'LV');
  assert.equal(initials('  ana  maría  de  la  o '), 'AM');
  assert.equal(initials('lucia.vela'), 'L');
  assert.equal(initials('Ñandú'), 'Ñ');
  assert.equal(initials('@zoe'), 'Z');
  assert.equal(initials(''), '?');
});

test('pick: the same seed always gets the same colour, and seeds spread over the palette', () => {
  const seeds = Array.from({ length: 60 }, (_, i) => `user-${i}`);
  assert.equal(pick(color.avatar, 'abc'), pick(color.avatar, 'abc'));
  assert.equal(new Set(seeds.map((s) => pick(color.avatar, s))).size, color.avatar.length);
});

test('the veil under a map name is the map surface, opaque enough that a dot below fades to a trace', () => {
  const [r, g, b, a] = color.veil.match(/[\d.]+/g).map(Number);
  const hex = `#${[r, g, b].map((n) => n.toString(16).padStart(2, '0')).join('')}`.toUpperCase();
  assert.equal(hex, color.surface.toUpperCase());
  assert.ok(a >= 0.85, `veil alpha ${a}`);
});
