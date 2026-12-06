import { z } from 'zod';
import { CityId, UserId } from './ids';
import { Username } from './profile';

export const City = z.object({ id: CityId, name: z.string() });
export type City = z.infer<typeof City>;

// Selected as `id, username, display_name, city:cities!profiles_home_city_id_fkey(id, name)`.
export const OWN_PROFILE_SELECT =
  'id, username, display_name, city:cities!profiles_home_city_id_fkey(id, name)';

export const OwnProfile = z
  .object({ id: UserId, username: Username, display_name: z.string(), city: City })
  .transform(({ display_name, ...row }) => ({ ...row, displayName: display_name }));
export type OwnProfile = z.infer<typeof OwnProfile>;
