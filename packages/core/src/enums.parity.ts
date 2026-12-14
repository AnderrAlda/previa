// Fails typecheck when packages/core enums drift from the Postgres enums.
// The union checks catch a label added, removed or renamed; the tuple checks
// against the generated Constants also catch a reorder.
import type { Constants, Database } from './database.types';
import type {
  ACTIVITY_KINDS,
  ActivityKind,
  AMBIENCES,
  Ambience,
  CROWD_AGES,
  CrowdAge,
  DOOR_EASES,
  DoorEase,
  DRESS_CODES,
  DressCode,
  MUSIC_GENRES,
  MusicGenre,
  REACTIONS,
  Reaction,
  VENUE_KINDS,
  VenueKind,
  VISIBILITIES,
  Visibility,
} from './enums';

type Equals<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;
type Assert<T extends true> = T;
type DbEnums = Database['public']['Enums'];
type DbEnumOrder = (typeof Constants)['public']['Enums'];

export type EnumParity = [
  Assert<Equals<VenueKind, DbEnums['venue_kind']>>,
  Assert<Equals<Visibility, DbEnums['visibility']>>,
  Assert<Equals<MusicGenre, DbEnums['music_genre']>>,
  Assert<Equals<CrowdAge, DbEnums['crowd_age']>>,
  Assert<Equals<DressCode, DbEnums['dress_code']>>,
  Assert<Equals<DoorEase, DbEnums['door_ease']>>,
  Assert<Equals<Ambience, DbEnums['ambience']>>,
  Assert<Equals<Reaction, DbEnums['reaction']>>,
  Assert<Equals<typeof REACTIONS, DbEnumOrder['reaction']>>,
  Assert<Equals<typeof VENUE_KINDS, DbEnumOrder['venue_kind']>>,
  Assert<Equals<typeof VISIBILITIES, DbEnumOrder['visibility']>>,
  Assert<Equals<typeof MUSIC_GENRES, DbEnumOrder['music_genre']>>,
  Assert<Equals<typeof CROWD_AGES, DbEnumOrder['crowd_age']>>,
  Assert<Equals<typeof DRESS_CODES, DbEnumOrder['dress_code']>>,
  Assert<Equals<typeof DOOR_EASES, DbEnumOrder['door_ease']>>,
  Assert<Equals<typeof AMBIENCES, DbEnumOrder['ambience']>>,
  Assert<Equals<ActivityKind, DbEnums['activity_kind']>>,
  Assert<Equals<typeof ACTIVITY_KINDS, DbEnumOrder['activity_kind']>>,
];
