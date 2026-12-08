import { z } from 'zod';
import { CityId, UserId } from './ids';

// A row of local_badges(user_ids): that user is a local of that city (20+ nights out there).
export const LocalBadge = z
  .object({ user_id: UserId, city_id: CityId, city_name: z.string() })
  .transform((row) => ({ userId: row.user_id, cityId: row.city_id, cityName: row.city_name }));
export type LocalBadge = z.infer<typeof LocalBadge>;

export function localsIn(badges: readonly LocalBadge[], cityId: string): Set<UserId> {
  return new Set(badges.flatMap((b) => (b.cityId === cityId ? [b.userId] : [])));
}

// One user's badges as profile copy: "local de madrid y bilbao".
export function localLabel(badges: readonly LocalBadge[]): string | null {
  const cities = badges.map((b) => b.cityName.toLowerCase());
  if (cities.length === 0) return null;
  const last = cities.pop();
  return `local de ${cities.length === 0 ? last : `${cities.join(', ')} y ${last}`}`;
}
