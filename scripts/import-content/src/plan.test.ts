import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { parseContent } from './content';
import { plan } from './plan';

const madridUrl = new URL('../../../content/madrid.yaml', import.meta.url);
const madrid = () => readFileSync(madridUrl, 'utf8');
// main.ts resolves photos against the YAML's own folder.
const dir = fileURLToPath(new URL('.', madridUrl));

describe('plan', () => {
  it('is deterministic, ids included', () => {
    expect(plan(parseContent(madrid()), dir)).toEqual(plan(parseContent(madrid()), dir));
  });

  it('gives different venue ids to different cities', () => {
    const other = plan(parseContent(madrid().replace('city: Madrid', 'city: Valencia')), dir);
    const here = plan(parseContent(madrid()), dir);
    const ids = new Set([...here.venues, ...other.venues].map((v) => v.id));
    expect(ids.size).toBe(here.venues.length * 2);
    // a team account is global: the same person in both cities
    expect(other.profiles.map((p) => p.id)).toEqual(here.profiles.map((p) => p.id));
  });

  it('numbers list items and check-ins from 1 in file order', () => {
    const p = plan(parseContent(madrid()), dir);
    const content = parseContent(madrid());
    for (const list of p.lists) {
      const positions = p.listItems.filter((i) => i.list_id === list.id).map((i) => i.position);
      expect(positions).toEqual(positions.map((_, i) => i + 1));
    }
    const route = content.routes[0]!;
    const night = p.nights[0]!;
    const stops = p.checkins.filter((c) => c.night_id === night.id);
    expect(stops.map((c) => c.position)).toEqual(route.stops.map((_, i) => i + 1));
    const venueByName = new Map(p.venues.map((v) => [v.id, v.name]));
    expect(stops.map((c) => venueByName.get(c.venue_id))).toEqual(
      route.stops.map((s) => content.venues.find((v) => v.key === s.venue)!.name),
    );
  });

  it('puts photos under the owner folder and uploads each one', () => {
    const p = plan(parseContent(madrid()), dir);
    for (const c of p.checkins) {
      expect(c.photo_front.startsWith(`${c.user_id}/`)).toBe(true);
      expect(c.photo_back.startsWith(`${c.user_id}/`)).toBe(true);
    }
    const stored = p.photoUploads.map((u) => u.storagePath);
    expect(new Set(stored).size).toBe(stored.length);
    expect(stored.sort()).toEqual(p.checkins.flatMap((c) => [c.photo_front, c.photo_back]).sort());
    for (const u of p.photoUploads) expect(existsSync(u.localPath), u.localPath).toBe(true);
  });

  it('makes every profile ghost and every row public', () => {
    const p = plan(parseContent(madrid()), dir);
    expect(p.profiles.length).toBeGreaterThan(0);
    expect(p.profiles.every((x) => x.ghost_mode)).toBe(true);
    for (const rows of [p.venues, p.lists, p.nights]) {
      expect(rows.every((r) => r.visibility === 'public')).toBe(true);
    }
  });

  it('plans one auth user per account with its email', () => {
    const p = plan(parseContent(madrid()), dir);
    expect(p.authUsers.map((u) => u.email)).toEqual(['equipo.madrid@previa.test', 'equipo.noche@previa.test']);
  });
});
