// Loads the demo world into a Supabase project with the service role. The demo accounts and
// everything they own belong to this script: each run makes them match the world exactly, so
// two runs leave the same rows, and whatever a person did with a demo account is reset.
import type { SupabaseClient } from '@supabase/supabase-js';
import { CHECKIN_PHOTOS_BUCKET, type Database } from '@previa/core';
import { renderPhoto } from './photo';
import { TIME_ZONE, ZONES, type World } from './world';

export type Client = SupabaseClient<Database>;
type Failure = { message: string } | null;

const CHUNK = 200;

function ok<T>(what: string, result: { data: T; error: Failure }): NonNullable<T> {
  if (result.error) throw new Error(`${what}: ${result.error.message}`);
  // Writes without .select() answer null, and their callers ignore the value.
  return result.data as NonNullable<T>;
}

function chunks<T>(items: readonly T[], size = CHUNK): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

export async function apply(world: World, client: Client, log: (line: string) => void = () => {}): Promise<void> {
  const userIds = world.users.map((u) => u.id);

  const city = ok('cities', await client.from('cities').upsert({ name: 'Madrid', time_zone: TIME_ZONE }, { onConflict: 'name' }).select('id').single());
  const zones = ok('zones', await client.from('zones').select('id, name').eq('city_id', city.id));
  // Checked before any write: the world places venues and people by these names.
  const missingZones = Object.keys(ZONES).filter((name) => !zones.some((z) => z.name === name));
  if (missingZones.length > 0) throw new Error(`zones: ${missingZones.join(', ')} missing in Madrid; load the seed first`);
  const zoneId = (name: string | null) => (name === null ? null : zones.find((z) => z.name === name)!.id);

  for (const { id, email } of world.users) {
    const found = await client.auth.admin.getUserById(id);
    if (found.data.user) continue;
    if (found.error && found.error.status !== 404) throw new Error(`auth.users ${email}: ${found.error.message}`);
    const created = await client.auth.admin.createUser({ id, email, email_confirm: true });
    if (created.error) throw new Error(`auth.users ${email}: ${created.error.message}`);
  }
  ok('profiles', await client.from('profiles').upsert(
    world.users.map(({ id, username, display_name }) => ({ id, username, display_name, home_city_id: city.id, ghost_mode: false })),
  ));
  log(`${world.users.length} people`);

  ok('venues', await client.from('venues').upsert(world.venues.map(({ zone: _, ...v }) => ({ ...v, city_id: city.id }))));
  await prune(client, 'venues', 'id', 'created_by', userIds, world.venues.map((v) => v.id));

  // Relations without an id of their own: replaced wholesale.
  ok('follows', await client.from('follows').delete().in('follower_id', userIds));
  for (const part of chunks(world.follows)) ok('follows', await client.from('follows').insert(part));
  ok('audience_members', await client.from('audience_members').delete().in('owner_id', userIds));
  ok('audience_members', await client.from('audience_members').insert(world.audience));

  ok('lists', await client.from('lists').upsert(world.lists));
  await prune(client, 'lists', 'id', 'user_id', userIds, world.lists.map((l) => l.id));
  ok('list_items', await client.from('list_items').delete().in('list_id', world.lists.map((l) => l.id)));
  ok('list_items', await client.from('list_items').insert(world.listItems));
  log(`${world.venues.length} venues, ${world.lists.length} lists`);

  await syncPhotos(client, world, log);

  // Night ids come from the date, so on a later day the old nights go and new ones come.
  await prune(client, 'nights', 'id', 'user_id', userIds, world.nights.map((n) => n.id));
  for (const part of chunks(world.nights)) ok('nights', await client.from('nights').upsert(part.map((n) => ({ ...n, city_id: city.id }))));
  await prune(client, 'checkins', 'id', 'user_id', userIds, world.checkins.map((c) => c.id));
  for (const part of chunks(world.checkins)) ok('checkins', await client.from('checkins').upsert(part));
  await prune(client, 'ratings', 'checkin_id', 'checkin_id', world.checkins.map((c) => c.id), world.ratings.map((r) => r.checkin_id));
  for (const part of chunks(world.ratings)) ok('ratings', await client.from('ratings').upsert(part));
  ok('route_saves', await client.from('route_saves').delete().in('user_id', userIds));
  ok('route_saves', await client.from('route_saves').insert(world.routeSaves));
  log(`${world.nights.length} nights, ${world.checkins.length} check-ins`);

  // Every new check-in published its owner as out; only the people out tonight stay.
  ok('presence', await client.from('presence').delete().in('user_id', userIds));
  ok('presence', await client.from('presence').insert(
    world.presence.map((p) => ({ user_id: p.user_id, cell: p.cell, city_id: city.id, zone_id: zoneId(p.zone) })),
  ));
}

type Prunable = 'venues' | 'lists' | 'nights' | 'checkins' | 'ratings';

// Deletes the rows in scope that the world no longer has. Ids are compared here, not in the
// query string, because hundreds of them would not fit in a URL.
async function prune(client: Client, table: Prunable, key: string, scope: string, scopeIds: string[], keep: string[]) {
  const wanted = new Set(keep);
  const stale: string[] = [];
  for (const part of chunks(scopeIds, 50)) {
    for (let from = 0; ; from += 1000) {
      const rows = ok(table, await client.from(table).select(key).in(scope, part).range(from, from + 999)) as unknown as Record<string, string>[];
      stale.push(...rows.map((r) => r[key]!).filter((id) => !wanted.has(id)));
      if (rows.length < 1000) break;
    }
  }
  for (const part of chunks(stale, 100)) ok(table, await client.from(table).delete().in(key, part));
}

// Uploads the photos that are missing and removes the ones no check-in points at any more.
// A past night's photo never changes once drawn (its seed is the check-in id), so existing files
// are kept; tonight's are drawn again, because their time stamp follows the clock.
async function syncPhotos(client: Client, world: World, log: (line: string) => void) {
  const bucket = client.storage.from(CHECKIN_PHOTOS_BUCKET);
  const wanted = new Set(world.photos.map((p) => p.path));
  const existing = new Set<string>();
  for (const { id } of world.users) {
    for (let offset = 0; ; offset += 1000) {
      const files = ok(`storage ${id}`, await bucket.list(id, { limit: 1000, offset }));
      for (const f of files) existing.add(`${id}/${f.name}`);
      if (files.length < 1000) break;
    }
  }
  const stale = [...existing].filter((p) => !wanted.has(p));
  for (const part of chunks(stale, 100)) ok('storage remove', await bucket.remove(part));

  const missing = world.photos.filter((p) => p.live || !existing.has(p.path));
  let done = 0;
  const worker = async () => {
    for (let p = missing.shift(); p; p = missing.shift()) {
      const bytes = renderPhoto(p.seed, p.kind, p.side, p.stamp);
      ok(`storage ${p.path}`, await bucket.upload(p.path, bytes, { upsert: true, contentType: 'image/jpeg' }));
      if (++done % 200 === 0) log(`${done} photos uploaded`);
    }
  };
  const total = missing.length;
  await Promise.all(Array.from({ length: 6 }, worker));
  log(`photos: ${total} uploaded, ${stale.length} removed, ${wanted.size} in total`);
}

// Row counts of everything the demo accounts own, so two runs can be compared.
export async function countRows(world: World, client: Client): Promise<Record<string, number>> {
  const users = world.users.map((u) => u.id);
  const head = { count: 'exact', head: true } as const;
  const count = async (table: string, query: PromiseLike<{ count: number | null; error: Failure }>) => {
    const { count: n, error } = await query;
    if (error) throw new Error(`${table}: ${error.message}`);
    return [table, n ?? 0] as const;
  };
  const rows = await Promise.all([
    count('profiles', client.from('profiles').select('*', head).in('id', users)),
    count('venues', client.from('venues').select('*', head).in('created_by', users)),
    count('follows', client.from('follows').select('*', head).in('follower_id', users)),
    count('audience_members', client.from('audience_members').select('*', head).in('owner_id', users)),
    count('lists', client.from('lists').select('*', head).in('user_id', users)),
    count('list_items', client.from('list_items').select('*', head).in('list_id', world.lists.map((l) => l.id))),
    count('nights', client.from('nights').select('*', head).in('user_id', users)),
    count('checkins', client.from('checkins').select('*', head).in('user_id', users)),
    count('ratings', client.from('ratings').select('*, checkins!inner(user_id)', head).in('checkins.user_id', users)),
    count('route_saves', client.from('route_saves').select('*', head).in('user_id', users)),
    count('presence', client.from('presence').select('*', head).in('user_id', users)),
  ]);
  return Object.fromEntries(rows);
}
