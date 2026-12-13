import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { addDays, buildWorld, DEMO_EMAIL, localInstant, nearestZone, nightOf, ZONES } from './world';

const NOW = new Date('2026-12-13T21:30:00Z'); // 22:30 in Madrid, a Sunday
const world = buildWorld(NOW);
const demo = world.users.find((u) => u.email === DEMO_EMAIL)!;
const countBy = <T>(items: T[], key: (t: T) => string) =>
  items.reduce((m, t) => m.set(key(t), (m.get(key(t)) ?? 0) + 1), new Map<string, number>());

describe('night dates', () => {
  it('belong to the evening before until 8 in the morning, Madrid time', () => {
    expect(nightOf(new Date('2026-12-13T02:00:00Z'))).toBe('2026-12-12');
    expect(nightOf(new Date('2026-12-13T08:00:00Z'))).toBe('2026-12-13');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });

  it('turn a local wall-clock time into the right instant in winter and summer', () => {
    expect(localInstant('2026-12-12', 23 * 60 + 40).toISOString()).toBe('2026-12-12T22:40:00.000Z');
    expect(localInstant('2026-07-04', 24 * 60 + 90).toISOString()).toBe('2026-07-04T23:30:00.000Z');
  });
});

describe('buildWorld', () => {
  it('is the same world for the same moment', () => {
    expect(buildWorld(NOW)).toEqual(world);
  });

  it('fills a city: 30+ people, 40+ venues in Madrid, nights in the last weeks', () => {
    expect(world.users.length).toBeGreaterThanOrEqual(31);
    expect(world.venues.length).toBeGreaterThanOrEqual(40);
    const peopleOut = new Set(world.nights.map((n) => n.user_id));
    expect(peopleOut.size).toBe(world.users.length);
    expect(world.nights.every((n) => n.night_of >= addDays(nightOf(NOW), -75) && n.night_of <= nightOf(NOW))).toBe(true);
  });

  it('has `demo` following a dozen people, with followers of its own', () => {
    const follows = world.follows.filter((f) => f.follower_id === demo.id);
    expect(follows.length).toBeGreaterThanOrEqual(12);
    expect(world.follows.filter((f) => f.followee_id === demo.id).length).toBeGreaterThan(0);
    const pairs = world.follows.map((f) => `${f.follower_id}>${f.followee_id}`);
    expect(new Set(pairs).size).toBe(pairs.length);
    expect(world.follows.every((f) => f.follower_id !== f.followee_id)).toBe(true);
  });

  it('gives some people, `demo` included, the 20 nights of a local badge', () => {
    const nights = countBy(world.nights, (n) => n.user_id);
    expect(nights.get(demo.id)).toBeGreaterThanOrEqual(20);
    expect([...nights.values()].filter((n) => n >= 20).length).toBeGreaterThanOrEqual(4);
  });

  it('keeps one night per person and date, stops in order, photos in the owner folder', () => {
    const keys = world.nights.map((n) => `${n.user_id}:${n.night_of}`);
    expect(new Set(keys).size).toBe(keys.length);
    const stops = world.checkins.map((c) => `${c.night_id}:${c.position}`);
    expect(new Set(stops).size).toBe(stops.length);
    for (const c of world.checkins) {
      expect(c.photo_front.startsWith(`${c.user_id}/`)).toBe(true);
      expect(c.photo_back.startsWith(`${c.user_id}/`)).toBe(true);
      const night = world.nights.find((n) => n.id === c.night_id)!;
      expect(night.user_id).toBe(c.user_id);
      expect(nightOf(new Date(c.created_at))).toBe(night.night_of);
    }
    const photos = world.photos.map((p) => p.path);
    expect(new Set(photos).size).toBe(world.checkins.length * 2);
  });

  it('rates most check-ins with a vibe that fits the schema', () => {
    expect(world.ratings.length).toBeGreaterThan(world.checkins.length / 2);
    for (const r of world.ratings) {
      expect(r.score).toBeGreaterThanOrEqual(1);
      expect(r.score).toBeLessThanOrEqual(10);
      expect(r.music.length).toBeGreaterThanOrEqual(1);
      expect(r.music.length).toBeLessThanOrEqual(3);
      expect(new Set(r.music).size).toBe(r.music.length);
    }
  });

  it('has public and secret lists and secret venues with a creator', () => {
    const vis = new Set(world.lists.map((l) => l.visibility));
    expect(vis).toEqual(new Set(['public', 'followers', 'chosen']));
    expect(world.venues.some((v) => v.visibility !== 'public')).toBe(true);
    expect(world.venues.every((v) => v.created_by)).toBe(true);
    const items = world.listItems.map((i) => `${i.list_id}:${i.venue_id}`);
    expect(new Set(items).size).toBe(items.length);
  });

  it('has a few people out right now, most of them followed by `demo`', () => {
    expect(world.presence.length).toBeGreaterThanOrEqual(5);
    const followed = new Set(world.follows.filter((f) => f.follower_id === demo.id).map((f) => f.followee_id));
    expect(world.presence.filter((p) => followed.has(p.user_id)).length).toBeGreaterThanOrEqual(4);
    for (const p of world.presence) {
      const last = world.checkins.filter((c) => c.user_id === p.user_id).at(-1)!;
      expect(NOW.getTime() - Date.parse(last.created_at)).toBeLessThan(3 * 3_600_000);
      expect(Date.parse(last.created_at)).toBeLessThan(NOW.getTime());
    }
  });
});

describe('people out right now', () => {
  it('check in tonight even just after 8 in the morning', () => {
    const early = new Date('2026-12-13T07:10:00Z'); // 08:10 in Madrid
    const w = buildWorld(early);
    for (const p of w.presence) {
      const last = w.checkins.filter((c) => c.user_id === p.user_id).at(-1)!;
      expect(nightOf(new Date(last.created_at))).toBe(nightOf(early));
    }
  });
});

describe('a later day', () => {
  it('rebuilds a valid world and keeps the nights it picks again unchanged', () => {
    const later = buildWorld(new Date(NOW.getTime() + 86_400_000));
    const keys = later.nights.map((n) => `${n.user_id}:${n.night_of}`);
    expect(new Set(keys).size).toBe(keys.length);
    const stops = later.checkins.map((c) => `${c.night_id}:${c.position}`);
    expect(new Set(stops).size).toBe(stops.length);
    const nights = countBy(later.nights, (n) => n.user_id);
    expect([...nights.values()].filter((n) => n >= 20).length).toBeGreaterThanOrEqual(4);

    const past = (w: typeof world, id: string) => w.checkins.filter((c) => c.night_id === id);
    const tonight = nightOf(NOW);
    const shared = later.nights.filter((n) => n.night_of < tonight && world.nights.some((m) => m.id === n.id));
    expect(shared.length).toBeGreaterThan(0);
    for (const n of shared) expect(past(later, n.id)).toEqual(past(world, n.id));
  });
});

describe('zones', () => {
  it('match the seed, so venues and presence land where the database puts them', () => {
    const seed = readFileSync(new URL('../../../supabase/seed.sql', import.meta.url), 'utf8');
    for (const [name, [lat, lng]] of Object.entries(ZONES)) {
      expect(seed).toMatch(new RegExp(`\\('Madrid', '${name}', ${lat.toFixed(4)}, ${lng.toFixed(4)}\\)`));
    }
  });

  it('name the nearest centre within 3 km, like publish_presence', () => {
    expect(nearestZone(40.4168, -3.7038)).toBe('Sol');
    expect(nearestZone(40.5, -3.7)).toBeNull();
  });
});
