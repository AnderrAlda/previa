import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

// #107: every modal closes with the same control (✕ cerrar), never loose "cerrar"/"atrás" text.
const MODALS = [
  'src/app/check-in/index.tsx', // check-in
  'src/app/check-in/camera.tsx', // cámara
  'src/lists/ListForm.tsx', // lista nueva y editar lista
  'src/app/lists/[id]/edit.tsx', // editar lista sin permiso
  'src/app/lists/[id]/add.tsx', // añadir sitio
];

for (const file of MODALS) {
  test(`${file} closes with CloseButton`, () => {
    const source = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
    assert.match(source, /<CloseButton\b/);
    assert.doesNotMatch(source, /<BackButton\b/);
    assert.doesNotMatch(source, />\s*(cerrar|atrás)\s*</);
  });
}

// A step inside the check-in (a new venue) goes back to the list of venues, so it says "‹ atrás", not "cerrar".
test('src/app/check-in/new.tsx steps back with BackButton', () => {
  const source = readFileSync(new URL('../src/app/check-in/new.tsx', import.meta.url), 'utf8');
  assert.match(source, /<BackButton\b/);
  assert.doesNotMatch(source, />\s*(cerrar|atrás)\s*</);
});

test('CloseButton sits where BackButton does, with the close icon', () => {
  const source = readFileSync(new URL('../src/ui/BackButton.tsx', import.meta.url), 'utf8');
  const close = source.slice(source.indexOf('export function CloseButton'));
  assert.match(close, /<Icon name="close"/);
  assert.match(close, /accessibilityLabel=\{t\.common\.close\}/);
  assert.match(close, /style=\{styles\.back\}/);
});
