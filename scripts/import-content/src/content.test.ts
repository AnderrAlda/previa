import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseContent } from './content';

const base = {
  city: 'Madrid',
  time_zone: 'Europe/Madrid',
  accounts: [{ username: 'previa.madrid', display_name: 'previa Madrid', email: 'madrid@previa.test' }],
  venues: [
    { key: 'a', name: 'A', kind: 'bar', lat: 40.4, lng: -3.7 },
    { key: 'b', name: 'B', kind: 'club', lat: 40.5, lng: -3.6 },
  ],
  lists: [{ key: 'l', owner: 'previa.madrid', title: 'T', venues: [{ venue: 'a' }, { venue: 'b' }] }],
  routes: [
    {
      owner: 'previa.madrid',
      night_of: '2026-11-28',
      stops: [{ venue: 'a', photos: { front: 'f/a.jpg', back: 'f/b.jpg' } }],
    },
  ],
};

type Doc = Record<string, any>;
const clone = (): Doc => structuredClone(base);
const yaml = (doc: Doc) => JSON.stringify(doc); // JSON is YAML

function rejects(change: (d: Doc) => void, message: string) {
  const doc = clone();
  change(doc);
  expect(() => parseContent(yaml(doc))).toThrow(message);
}

describe('parseContent', () => {
  it('accepts the Madrid file and fills defaults', () => {
    const content = parseContent(readFileSync(new URL('../../../content/madrid.yaml', import.meta.url), 'utf8'));
    expect(content.city).toBe('Madrid');
    expect(content.lists[0]?.venues[2]?.note).toBeTypeOf('string');
  });

  it('rejects unknown keys', () => {
    rejects((d) => (d.venues[0].extra = 1), 'venues[0]');
  });
  it('rejects an unknown venue in a list', () => {
    rejects((d) => (d.lists[0].venues[1].venue = 'x'), 'lists[0].venues[1].venue: unknown venue "x"');
  });
  it('rejects an unknown venue in a route', () => {
    rejects((d) => (d.routes[0].stops[0].venue = 'x'), 'routes[0].stops[0].venue: unknown venue "x"');
  });
  it('rejects an unknown account', () => {
    rejects((d) => (d.lists[0].owner = 'nadie.aqui'), 'lists[0].owner: unknown account "nadie.aqui"');
    rejects((d) => (d.routes[0].owner = 'nadie.aqui'), 'routes[0].owner: unknown account');
  });
  it('rejects duplicate venue keys', () => {
    rejects((d) => (d.venues[1].key = 'a'), 'venues[1].key: duplicate venue key "a"');
  });
  it('rejects duplicate list keys', () => {
    rejects((d) => d.lists.push({ ...d.lists[0] }), 'lists[1].key: duplicate list key "l"');
  });
  it('rejects duplicate usernames', () => {
    rejects((d) => d.accounts.push({ ...d.accounts[0] }), 'accounts[1].username: duplicate username');
  });
  it('rejects two routes for the same owner and night', () => {
    rejects((d) => d.routes.push(structuredClone(d.routes[0])), 'routes[1].night_of: duplicate route');
  });
  it('rejects a venue repeated in one list', () => {
    rejects((d) => (d.lists[0].venues[1].venue = 'a'), 'lists[0].venues[1].venue: duplicate venue in list');
  });
  it('rejects a bad kind', () => {
    rejects((d) => (d.venues[0].kind = 'museum'), 'venues[0].kind');
  });
  it('rejects bad coordinates', () => {
    rejects((d) => (d.venues[0].lat = 91), 'venues[0].lat');
    rejects((d) => (d.venues[0].lng = -181), 'venues[0].lng');
  });
  it('rejects a bad username', () => {
    rejects((d) => (d.accounts[0].username = 'Previa Madrid'), 'accounts[0].username');
  });
  it('rejects empty stops', () => {
    rejects((d) => (d.routes[0].stops = []), 'routes[0].stops');
  });
  it('rejects photos that are not relative .jpg paths', () => {
    rejects((d) => (d.routes[0].stops[0].photos.front = 'f/a.png'), 'routes[0].stops[0].photos.front');
    rejects((d) => (d.routes[0].stops[0].photos.back = '/etc/b.jpg'), 'routes[0].stops[0].photos.back');
  });
  it('rejects text over the schema length', () => {
    rejects((d) => (d.venues[0].name = 'x'.repeat(81)), 'venues[0].name');
    rejects((d) => (d.lists[0].description = 'x'.repeat(501)), 'lists[0].description');
    rejects((d) => (d.lists[0].venues[0].note = 'x'.repeat(281)), 'lists[0].venues[0].note');
    rejects((d) => (d.routes[0].review = 'x'.repeat(501)), 'routes[0].review');
    rejects((d) => (d.accounts[0].display_name = 'x'.repeat(51)), 'accounts[0].display_name');
  });
  it('rejects a bad night date', () => {
    rejects((d) => (d.routes[0].night_of = '2026-02-30'), 'routes[0].night_of');
  });
  it('reports invalid YAML', () => {
    expect(() => parseContent('a: [')).toThrow('invalid YAML');
  });
});
