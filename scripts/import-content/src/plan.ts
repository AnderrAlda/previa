import { resolve } from 'node:path';
import {
  CheckinId,
  ListId,
  NightId,
  UserId,
  VenueId,
  checkinPhotoPaths,
  type VenueKind,
} from '@previa/core';
import type { Content } from './content';
import { uuidV5 } from './uuid';

// Rows carry no city id: the city is upserted by name and its id is only
// known then, so `apply` adds it to profiles, venues and nights.
export type Plan = {
  city: { name: string; time_zone: string };
  authUsers: { id: UserId; email: string }[];
  profiles: { id: UserId; username: string; display_name: string; ghost_mode: true }[];
  venues: { id: VenueId; name: string; kind: VenueKind; lat: number; lng: number; visibility: 'public' }[];
  lists: { id: ListId; user_id: UserId; title: string; description: string; visibility: 'public' }[];
  listItems: { list_id: ListId; venue_id: VenueId; position: number; note: string }[];
  // `id` is the stable key checkin ids derive from. The row may already exist
  // under another id (a real night of the same account), so apply never writes it.
  nights: { id: NightId; user_id: UserId; night_of: string; review: string; visibility: 'public' }[];
  checkins: {
    id: CheckinId;
    night_id: NightId;
    user_id: UserId;
    venue_id: VenueId;
    position: number;
    photo_front: string;
    photo_back: string;
  }[];
  photoUploads: { localPath: string; storagePath: string }[];
};

// Every id is a pure function of the file's names, so a rerun targets the same rows.
export function plan(content: Content, baseDir: string): Plan {
  const city = content.city;
  const userId = new Map(content.accounts.map((a) => [a.username, UserId.parse(uuidV5(`account:${a.username}`))]));
  const venueId = new Map(content.venues.map((v) => [v.key, VenueId.parse(uuidV5(`venue:${city}:${v.key}`))]));
  const owner = (username: string) => userId.get(username)!;
  const venue = (k: string) => venueId.get(k)!;

  const lists = content.lists.map((l) => ({ ...l, id: ListId.parse(uuidV5(`list:${city}:${l.key}`)) }));
  const nights = content.routes.map((r) => ({
    ...r,
    id: NightId.parse(uuidV5(`night:${r.owner}:${r.night_of}`)),
  }));

  const checkins = nights.flatMap((n) =>
    n.stops.map((s, i) => {
      const id = CheckinId.parse(uuidV5(`checkin:${n.id}:${i + 1}`));
      const paths = checkinPhotoPaths(owner(n.owner), id);
      return {
        row: {
          id,
          night_id: n.id,
          user_id: owner(n.owner),
          venue_id: venue(s.venue),
          position: i + 1,
          photo_front: paths.front,
          photo_back: paths.back,
        },
        uploads: [
          { localPath: resolve(baseDir, s.photos.front), storagePath: paths.front },
          { localPath: resolve(baseDir, s.photos.back), storagePath: paths.back },
        ],
      };
    }),
  );

  return {
    city: { name: city, time_zone: content.time_zone },
    authUsers: content.accounts.map((a) => ({ id: owner(a.username), email: a.email })),
    profiles: content.accounts.map((a) => ({
      id: owner(a.username),
      username: a.username,
      display_name: a.display_name,
      ghost_mode: true,
    })),
    venues: content.venues.map((v) => ({
      id: venue(v.key),
      name: v.name,
      kind: v.kind,
      lat: v.lat,
      lng: v.lng,
      visibility: 'public',
    })),
    lists: lists.map((l) => ({
      id: l.id,
      user_id: owner(l.owner),
      title: l.title,
      description: l.description,
      visibility: 'public',
    })),
    listItems: lists.flatMap((l) =>
      l.venues.map((v, i) => ({ list_id: l.id, venue_id: venue(v.venue), position: i + 1, note: v.note })),
    ),
    nights: nights.map((n) => ({
      id: n.id,
      user_id: owner(n.owner),
      night_of: n.night_of,
      review: n.review,
      visibility: 'public',
    })),
    checkins: checkins.map((c) => c.row),
    photoUploads: checkins.flatMap((c) => c.uploads),
  };
}
