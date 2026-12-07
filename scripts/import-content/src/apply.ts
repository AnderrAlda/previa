import type { SupabaseClient } from '@supabase/supabase-js';
import { CHECKIN_PHOTOS_BUCKET, CityId, NightId, type Database } from '@previa/core';
import type { Plan } from './plan';

export type Client = SupabaseClient<Database>;
// Photo bytes by `localPath`, read by the caller so a missing file fails before any write.
export type Photos = ReadonlyMap<string, Uint8Array>;

type Failure = { message: string } | null;

function throwOn(table: string, error: Failure): void {
  if (error) throw new Error(`${table}: ${error.message}`);
}

// Rows the query returned; a null here with no error means the query matched nothing.
function check<T>(table: string, result: { data: T; error: Failure }): NonNullable<T> {
  throwOn(table, result.error);
  if (result.data === null || result.data === undefined) throw new Error(`${table}: no rows returned`);
  return result.data;
}

const inList = (ids: readonly string[]) => `(${ids.join(',')})`;

// Safe to run any number of times: every write is an upsert on a stable key, and
// rows that a previous version of the file planned but this one does not are removed.
export async function apply(plan: Plan, client: Client, photos: Photos): Promise<CityId> {
  const city = check(
    'cities',
    await client.from('cities').upsert(plan.city, { onConflict: 'name' }).select('id').single(),
  );
  const cityId = CityId.parse(city.id);

  for (const { id, email } of plan.authUsers) {
    const table = `auth.users ${email}`;
    const found = await client.auth.admin.getUserById(id);
    if (found.error && found.error.status !== 404) throwOn(table, found.error);
    if (found.data.user) {
      if (found.data.user.email === email) continue;
      throwOn(table, (await client.auth.admin.updateUserById(id, { email, email_confirm: true })).error);
    } else {
      throwOn(table, (await client.auth.admin.createUser({ id, email, email_confirm: true })).error);
    }
  }

  throwOn(
    'profiles',
    (await client.from('profiles').upsert(plan.profiles.map((p) => ({ ...p, home_city_id: cityId })))).error,
  );
  throwOn('venues', (await client.from('venues').upsert(plan.venues.map((v) => ({ ...v, city_id: cityId })))).error);
  throwOn('lists', (await client.from('lists').upsert(plan.lists)).error);

  for (const list of plan.lists) {
    const items = plan.listItems.filter((i) => i.list_id === list.id);
    throwOn(
      'list_items',
      (
        await client
          .from('list_items')
          .delete()
          .eq('list_id', list.id)
          .not('venue_id', 'in', inList(items.map((i) => i.venue_id)))
      ).error,
    );
  }
  throwOn('list_items', (await client.from('list_items').upsert(plan.listItems, { onConflict: 'list_id,venue_id' })).error);

  // Photos go up before the checkins that point at them.
  for (const { localPath, storagePath } of plan.photoUploads) {
    const bytes = photos.get(localPath);
    if (!bytes) throw new Error(`storage: no bytes for ${localPath}`);
    const { error } = await client.storage
      .from(CHECKIN_PHOTOS_BUCKET)
      .upload(storagePath, bytes, { upsert: true, contentType: 'image/jpeg' });
    throwOn(`storage ${storagePath}`, error);
  }

  const nightIds = new Map<NightId, NightId>();
  for (const { id: plannedId, ...night } of plan.nights) {
    const row = check(
      'nights',
      await client
        .from('nights')
        .upsert({ ...night, city_id: cityId }, { onConflict: 'user_id,night_of' })
        .select('id')
        .single(),
    );
    nightIds.set(plannedId, NightId.parse(row.id));
  }

  for (const [planned, actual] of nightIds) {
    const checkins = plan.checkins
      .filter((c) => c.night_id === planned)
      .map((c) => ({ ...c, night_id: actual }));
    throwOn(
      'checkins',
      (
        await client
          .from('checkins')
          .delete()
          .eq('night_id', actual)
          .not('id', 'in', inList(checkins.map((c) => c.id)))
      ).error,
    );
    throwOn('checkins', (await client.from('checkins').upsert(checkins)).error);
  }

  return cityId;
}

// Row counts for the city and the plan's accounts, so two runs can be compared.
export async function countRows(plan: Plan, client: Client, cityId: CityId): Promise<Record<string, number>> {
  const accounts = plan.profiles.map((p) => p.id);
  const head = { count: 'exact', head: true } as const;
  const n = (table: string, r: { count: number | null; error: Failure }) => {
    throwOn(table, r.error);
    return [table, r.count ?? 0] as const;
  };
  const ids = async (table: 'lists' | 'nights') => {
    const rows = check(table, await client.from(table).select('id').in('user_id', accounts));
    return rows.map((r) => r.id);
  };
  const [lists, nights] = await Promise.all([ids('lists'), ids('nights')]);

  return Object.fromEntries([
    n('profiles', await client.from('profiles').select('*', head).in('id', accounts)),
    n('venues', await client.from('venues').select('*', head).eq('city_id', cityId)),
    n('lists', await client.from('lists').select('*', head).in('user_id', accounts)),
    n('list_items', await client.from('list_items').select('*', head).in('list_id', lists)),
    n('nights', await client.from('nights').select('*', head).in('user_id', accounts)),
    n('checkins', await client.from('checkins').select('*', head).in('night_id', nights)),
  ]);
}
