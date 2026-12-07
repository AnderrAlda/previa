import { parse } from 'yaml';
import { z } from 'zod';
import { VENUE_KINDS } from '@previa/core';

const text = (max: number) => z.string().min(1).max(max);
const key = z.string().min(1);
const photoPath = z.string().regex(/^(?!\/).+\.jpg$/, 'must be a relative .jpg path');

const Account = z.strictObject({
  username: z.string().regex(/^[a-z0-9_.]{3,30}$/, 'must match ^[a-z0-9_.]{3,30}$'),
  display_name: text(50),
  email: z.email(),
});

const Venue = z.strictObject({
  key,
  name: text(80),
  kind: z.enum(VENUE_KINDS),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

const List = z.strictObject({
  key,
  owner: z.string(),
  title: text(80),
  description: z.string().max(500).default(''),
  venues: z
    .array(z.strictObject({ venue: z.string(), note: z.string().max(280).default('') }))
    .min(1),
});

const Route = z.strictObject({
  owner: z.string(),
  night_of: z.iso.date(),
  review: z.string().max(500).default(''),
  stops: z
    .array(
      z.strictObject({
        venue: z.string(),
        photos: z.strictObject({ front: photoPath, back: photoPath }),
      }),
    )
    .min(1),
});

const ContentShape = z.strictObject({
  city: text(80),
  time_zone: z.string().min(1),
  accounts: z.array(Account).min(1),
  venues: z.array(Venue).min(1),
  lists: z.array(List).default([]),
  routes: z.array(Route).default([]),
});

// Cross-references and uniqueness need the whole file, so they run after the shape parses.
const Content = ContentShape.superRefine((c, ctx) => {
  const fail = (path: (string | number)[], message: string) => ctx.addIssue({ code: 'custom', path, message });
  const firstSeen = (keys: string[], path: (i: number) => (string | number)[], what: string) => {
    const seen = new Set<string>();
    keys.forEach((k, i) => {
      if (seen.has(k)) fail(path(i), `duplicate ${what} "${k}"`);
      seen.add(k);
    });
  };

  firstSeen(c.accounts.map((a) => a.username), (i) => ['accounts', i, 'username'], 'username');
  firstSeen(c.venues.map((v) => v.key), (i) => ['venues', i, 'key'], 'venue key');
  firstSeen(c.lists.map((l) => l.key), (i) => ['lists', i, 'key'], 'list key');

  const usernames = new Set(c.accounts.map((a) => a.username));
  const venueKeys = new Set(c.venues.map((v) => v.key));
  const checkOwner = (owner: string, path: (string | number)[]) => {
    if (!usernames.has(owner)) fail(path, `unknown account "${owner}"`);
  };
  const checkVenue = (venue: string, path: (string | number)[]) => {
    if (!venueKeys.has(venue)) fail(path, `unknown venue "${venue}"`);
  };

  c.lists.forEach((l, i) => {
    checkOwner(l.owner, ['lists', i, 'owner']);
    firstSeen(l.venues.map((v) => v.venue), (j) => ['lists', i, 'venues', j, 'venue'], 'venue in list');
    l.venues.forEach((v, j) => checkVenue(v.venue, ['lists', i, 'venues', j, 'venue']));
  });
  c.routes.forEach((r, i) => {
    checkOwner(r.owner, ['routes', i, 'owner']);
    r.stops.forEach((s, j) => checkVenue(s.venue, ['routes', i, 'stops', j, 'venue']));
  });
  firstSeen(c.routes.map((r) => `${r.owner} ${r.night_of}`), (i) => ['routes', i, 'night_of'], 'route (owner and night_of)');
});

export type Content = z.infer<typeof Content>;

function formatPath(path: PropertyKey[]): string {
  return path.reduce<string>(
    (out, p) => (typeof p === 'number' ? `${out}[${p}]` : out ? `${out}.${String(p)}` : String(p)),
    '',
  );
}

export class ContentError extends Error {}

export function parseContent(yamlText: string): Content {
  let raw: unknown;
  try {
    raw = parse(yamlText);
  } catch (e) {
    throw new ContentError(`invalid YAML: ${(e as Error).message}`);
  }
  const result = Content.safeParse(raw);
  if (result.success) return result.data;
  throw new ContentError(
    result.error.issues.map((i) => `${formatPath(i.path) || '(root)'}: ${i.message}`).join('\n'),
  );
}
