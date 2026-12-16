import { z } from 'zod';
import { UserId } from './ids';
import { t } from './i18n';
import { Username } from './profile';

export const PRESENCE_SELECT =
  'updated_at, user:profiles!presence_user_id_fkey(id, username, display_name), city:cities!presence_city_id_fkey(name), zone:zones!presence_zone_id_fkey(name)';

export const FriendPresence = z
  .object({
    updated_at: z.string(),
    user: z.object({ id: UserId, username: Username, display_name: z.string() }),
    city: z.object({ name: z.string() }),
    zone: z.object({ name: z.string() }).nullable(),
  })
  .transform((row) => ({
    userId: row.user.id,
    username: row.user.username,
    displayName: row.user.display_name,
    city: row.city.name,
    zone: row.zone?.name ?? null,
    at: row.updated_at,
  }));
export type FriendPresence = z.infer<typeof FriendPresence>;

// A neighbourhood, or the city when no zone is within 3 km of the venue.
export function presenceLabel(p: Pick<FriendPresence, 'zone' | 'city'>): string {
  return t.presence.around(p.zone ?? p.city);
}
