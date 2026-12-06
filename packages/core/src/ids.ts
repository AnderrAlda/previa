import { z } from 'zod';

// guid, not uuid: Postgres accepts any 8-4-4-4-12 hex, and the seed user
// (f0000000-...-00000000000f) fails the RFC version check of z.uuid().
const uuid = z.guid();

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
