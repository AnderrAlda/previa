import {
  decode,
  Venue,
  VenueCheckin,
  VenueId,
  VenueListRef,
  VenueVibe,
  VENUE_LISTS_SELECT,
  VENUE_CHECKIN_SELECT,
  VENUE_SELECT,
  VENUE_VIBE_SELECT,
  venueInsertProblem,
  type CityId,
  type Database,
  type NewVenue,
  type VenuePage,
  UserId,
  type VenueProblem,
} from '@previa/core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { useMyId } from '../lib/auth';
import { supabase } from '../lib/supabase';
import { withPhotoUrls } from './photos';

export function useCityVenues(cityId: CityId | undefined) {
  return useQuery({
    queryKey: ['venues', cityId],
    queryFn: async () =>
      decode(z.array(Venue), await supabase.from('venues').select(VENUE_SELECT).eq('city_id', cityId)),
    enabled: cityId !== undefined,
  });
}

export class VenueFailure extends Error {
  constructor(readonly problem: VenueProblem) {
    super(`venue failure: ${problem.kind}`); // i18n-ignore
    this.name = 'VenueFailure';
  }
}

export async function createVenue(venue: NewVenue): Promise<Venue> {
  const { data: auth } = await supabase.auth.getUser();
  const row: Database['public']['Tables']['venues']['Insert'] = {
    city_id: venue.cityId,
    name: venue.name,
    kind: venue.kind,
    visibility: venue.visibility,
    lat: venue.at?.lat ?? null,
    lng: venue.at?.lng ?? null,
    created_by: auth.user?.id ?? null,
  };
  const res = await supabase.from('venues').insert(row).select(VENUE_SELECT).single();
  if (res.error) throw new VenueFailure(venueInsertProblem(res.error));
  return decode(Venue, res);
}

export function useCreateVenue() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createVenue,
    onSuccess: (_venue, { cityId }) => queryClient.invalidateQueries({ queryKey: ['venues', cityId] }),
  });
}

const CHECKIN_LIMIT = 30;
const LIST_LIMIT = 20;

export type VenueShot = VenueCheckin & { urls: { front: string; back: string } };
export type VenueFicha = Omit<VenuePage, 'checkins'> & {
  checkins: VenueShot[];
  lists: VenueListRef[];
  // Who among the people who went the viewer follows.
  following: ReadonlySet<UserId>;
};

const FolloweeRow = z.object({ followee_id: UserId }).transform((r) => r.followee_id);

// RLS decides everything: a venue the viewer cannot see comes back null, and so do its check-ins and photos.
async function fetchVenuePage(id: VenueId, me: UserId): Promise<VenueFicha | null> {
  const [venue, vibe, checkins, lists] = await Promise.all([
    supabase.from('venues').select(VENUE_SELECT).eq('id', id).maybeSingle(),
    supabase.from('venue_vibe').select(VENUE_VIBE_SELECT).eq('venue_id', id).maybeSingle(),
    supabase
      .from('checkins')
      .select(VENUE_CHECKIN_SELECT)
      .eq('venue_id', id)
      .order('created_at', { ascending: false })
      .limit(CHECKIN_LIMIT),
    supabase
      .from('list_items')
      .select(VENUE_LISTS_SELECT)
      .eq('venue_id', id)
      .order('created_at', { ascending: false })
      .limit(LIST_LIMIT),
  ]);
  if (venue.data === null && venue.error === null) return null;
  const rows = decode(z.array(VenueCheckin), checkins);

  const visitors = [...new Set(rows.map((r) => r.userId))];
  const [shots, follows] = await Promise.all([
    withPhotoUrls(rows),
    visitors.length === 0
      ? null
      : supabase.from('follows').select('followee_id').eq('follower_id', me).in('followee_id', visitors),
  ]);

  return {
    venue: decode(Venue, venue),
    vibe: vibe.data === null && vibe.error === null ? null : decode(VenueVibe, vibe),
    checkins: shots,
    // The lists are an extra: if they fail to load, the venue page still shows without them.
    lists: lists.error ? [] : decode(z.array(VenueListRef), lists),
    // So are the people you follow: without them, everyone who went shows as one group.
    following: new Set(!follows || follows.error ? [] : decode(z.array(FolloweeRow), follows)),
  };
}

export function useVenuePage(id: string | undefined) {
  const me = useMyId();
  return useQuery({
    queryKey: ['venue', id, me],
    queryFn: () => fetchVenuePage(VenueId.parse(id), me!),
    enabled: VenueId.safeParse(id).success && me !== null,
  });
}
