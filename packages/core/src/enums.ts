// Single source of truth for every enum shared with Postgres.
// supabase/migrations must declare the same labels in the same order;
// src/enums.parity.ts fails typecheck when the generated DB types drift.

export const VENUE_KINDS = ['bar', 'cocktail_bar', 'club', 'concert', 'rave', 'party', 'event'] as const;
export type VenueKind = (typeof VENUE_KINDS)[number];

export const VISIBILITIES = ['public', 'followers', 'chosen'] as const;
export type Visibility = (typeof VISIBILITIES)[number];

export const MUSIC_GENRES = [
  'techno', 'house', 'electronic', 'indie', 'rock', 'pop', 'commercial',
  'reggaeton', 'latin', 'hiphop', 'jazz', 'funk_soul', 'live', 'other',
] as const;
export type MusicGenre = (typeof MUSIC_GENRES)[number];

export const CROWD_AGES = ['age_18_21', 'age_22_25', 'age_26_30', 'age_31_35', 'age_36_plus'] as const;
export type CrowdAge = (typeof CROWD_AGES)[number];

export const DRESS_CODES = ['none', 'casual', 'smart'] as const;
export type DressCode = (typeof DRESS_CODES)[number];

export const DOOR_EASES = ['walk_in', 'queue', 'guest_list'] as const;
export type DoorEase = (typeof DOOR_EASES)[number];

export const AMBIENCES = ['talk', 'dance', 'lose_yourself'] as const;
export type Ambience = (typeof AMBIENCES)[number];

export const REACTIONS = ['fuego', 'brindis', 'bailazo', 'envidia'] as const;
export type Reaction = (typeof REACTIONS)[number];

export const ACTIVITY_KINDS = ['follow', 'reaction', 'comment', 'route_save', 'badge'] as const;
export type ActivityKind = (typeof ACTIVITY_KINDS)[number];
