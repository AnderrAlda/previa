import { z } from 'zod';
import { VISIBILITIES } from './enums';
import { CityId, ListId, UserId } from './ids';
import { Username } from './profile';

export const City = z.object({ id: CityId, name: z.string() });
export type City = z.infer<typeof City>;

export const PROFILE_SELECT =
  'id, username, display_name, city:cities!profiles_home_city_id_fkey(id, name)';

export const Profile = z
  .object({ id: UserId, username: Username, display_name: z.string(), city: City })
  .transform(({ display_name, ...row }) => ({ ...row, displayName: display_name }));
export type Profile = z.infer<typeof Profile>;

export const LIST_SUMMARY_SELECT = 'id, title, visibility';

export const ListSummary = z.object({
  id: ListId,
  title: z.string(),
  visibility: z.enum(VISIBILITIES),
});
export type ListSummary = z.infer<typeof ListSummary>;
