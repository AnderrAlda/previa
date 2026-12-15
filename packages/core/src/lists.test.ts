import { describe, expect, it } from 'vitest';
import { List, listWriteProblem, OthersList, moveItem, parseItemNote, parseListDraft, positionRows } from './lists';
import { ListId, VenueId } from './ids';

const id = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, '0')}`;
const venue = (n: number, name: string) => ({
  id: id(n),
  name,
  kind: 'bar',
  visibility: 'public',
  lat: null,
  lng: null,
  city_id: 'c0000000-0000-0000-0000-000000000001',
  created_by: null,
});

describe('List', () => {
  it('orders items by position and keeps each note', () => {
    const list = List.parse({
      id: id(100),
      user_id: id(200),
      title: 'sitios sin reguetón',
      description: '',
      visibility: 'followers',
      items: [
        { position: 3, note: 'tarde', venue: venue(3, 'C') },
        { position: 1, note: 'para empezar', venue: venue(1, 'A') },
        { position: 2, note: '', venue: venue(2, 'B') },
      ],
    });
    expect(list.ownerId).toBe(id(200));
    expect(list.items.map((i) => [i.venue.name, i.note])).toEqual([
      ['A', 'para empezar'],
      ['B', ''],
      ['C', 'tarde'],
    ]);
  });
});

describe('OthersList', () => {
  it('is a list that also names its author', () => {
    const list = OthersList.parse({
      id: id(100),
      user_id: id(200),
      title: 'para empezar',
      description: '',
      visibility: 'public',
      items: [{ position: 1, note: '', venue: venue(1, 'A') }],
      owner: { username: 'lola' },
    });
    expect(list.ownerId).toBe(id(200));
    expect(list.owner).toBe('lola');
    expect(list.items.map((i) => i.venue.name)).toEqual(['A']);
  });
});

describe('parseListDraft', () => {
  it('trims and accepts a titled list', () => {
    expect(parseListDraft({ title: '  sin reguetón ', description: ' ', visibility: 'chosen' })).toEqual({
      ok: true,
      value: { title: 'sin reguetón', description: '', visibility: 'chosen' },
    });
  });

  it('names the field that fails', () => {
    expect(parseListDraft({ title: '   ', description: '', visibility: 'public' })).toEqual({
      ok: false,
      problem: { kind: 'invalid', field: 'title' },
    });
    expect(parseListDraft({ title: 'x', description: 'a'.repeat(501), visibility: 'public' })).toEqual({
      ok: false,
      problem: { kind: 'invalid', field: 'description' },
    });
  });
});

describe('parseItemNote', () => {
  it('allows an empty note and rejects one over 280 letters', () => {
    expect(parseItemNote('  ')).toEqual({ ok: true, value: '' });
    expect(parseItemNote('a'.repeat(281))).toEqual({ ok: false, problem: { kind: 'invalid', field: 'note' } });
  });
});

describe('listWriteProblem', () => {
  const blocked = (column: string) => ({
    code: 'PV001',
    message: 'content_blocked',
    details: JSON.stringify({ column, term: 'x' }),
  });

  it('points the content filter at the field it blocked', () => {
    expect(listWriteProblem(blocked('title'))).toEqual({ kind: 'blocked', field: 'title' });
    expect(listWriteProblem(blocked('description'))).toEqual({ kind: 'blocked', field: 'description' });
    expect(listWriteProblem(blocked('note'))).toEqual({ kind: 'blocked', field: 'note' });
  });

  it('reads a unique violation as a venue already in the list', () => {
    expect(listWriteProblem({ code: '23505', message: 'duplicate key', details: null })).toEqual({ kind: 'duplicate' });
  });

  it('treats anything else as unknown', () => {
    expect(listWriteProblem(blocked('name'))).toEqual({ kind: 'unknown' });
    expect(listWriteProblem({ code: '42501', message: 'rls', details: null })).toEqual({ kind: 'unknown' });
  });
});

describe('moveItem', () => {
  const abc = ['a', 'b', 'c'];

  it('moves an item up and down', () => {
    expect(moveItem(abc, 2, 1)).toEqual(['a', 'c', 'b']);
    expect(moveItem(abc, 0, 1)).toEqual(['b', 'a', 'c']);
    expect(moveItem(abc, 0, 2)).toEqual(['b', 'c', 'a']);
  });

  it('clamps at the ends and never mutates the input', () => {
    expect(moveItem(abc, 0, -1)).toEqual(abc);
    expect(moveItem(abc, 2, 3)).toEqual(abc);
    expect(moveItem(abc, 5, 0)).toEqual(abc);
    expect(abc).toEqual(['a', 'b', 'c']);
  });
});

describe('positionRows', () => {
  it('numbers the venues 1..n in order', () => {
    const list = ListId.parse(id(100));
    expect(positionRows(list, [VenueId.parse(id(2)), VenueId.parse(id(1))])).toEqual([
      { list_id: id(100), venue_id: id(2), position: 1 },
      { list_id: id(100), venue_id: id(1), position: 2 },
    ]);
  });
});
