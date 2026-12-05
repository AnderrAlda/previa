import { z } from 'zod';

const uuid = z.uuid();

export const UserId = uuid.brand<'UserId'>();
export type UserId = z.infer<typeof UserId>;
export const CityId = uuid.brand<'CityId'>();
export type CityId = z.infer<typeof CityId>;
export const VenueId = uuid.brand<'VenueId'>();
export type VenueId = z.infer<typeof VenueId>;
export const NightId = uuid.brand<'NightId'>();
export type NightId = z.infer<typeof NightId>;
export const CheckinId = uuid.brand<'CheckinId'>();
export type CheckinId = z.infer<typeof CheckinId>;
export const ListId = uuid.brand<'ListId'>();
export type ListId = z.infer<typeof ListId>;
