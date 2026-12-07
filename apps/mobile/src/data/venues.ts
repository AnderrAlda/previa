import {
  CHECKIN_PHOTOS_BUCKET,
  decode,
  Venue,
  VenueCheckin,
  VenueId,
  VenueVibe,
  VENUE_CHECKIN_SELECT,
  VENUE_SELECT,
  VENUE_VIBE_SELECT,
  venueInsertProblem,
  type CityId,
  type Database,
  type NewVenue,
  type VenuePage,
  type VenueProblem,
} from '@previa/core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { supabase } from '../lib/supabase';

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
    super(`venue failure: ${problem.kind}`);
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

const SIGNED_URL_SECONDS = 3600;
const CHECKIN_LIMIT = 30;

export type VenueShot = VenueCheckin & { urls: { front: string; back: string } };
export type VenueFicha = Omit<VenuePage, 'checkins'> & { checkins: VenueShot[] };

// RLS decides everything: a venue the viewer cannot see comes back null, and so do its check-ins and photos.
async function fetchVenuePage(id: VenueId): Promise<VenueFicha | null> {
  const [venue, vibe, checkins] = await Promise.all([
    supabase.from('venues').select(VENUE_SELECT).eq('id', id).maybeSingle(),
    supabase.from('venue_vibe').select(VENUE_VIBE_SELECT).eq('venue_id', id).maybeSingle(),
    supabase
      .from('checkins')
      .select(VENUE_CHECKIN_SELECT)
      .eq('venue_id', id)
      .order('created_at', { ascending: false })
      .limit(CHECKIN_LIMIT),
  ]);
  if (venue.data === null && venue.error === null) return null;
  const rows = decode(z.array(VenueCheckin), checkins);

  const signed =
    rows.length === 0
      ? { data: [] }
      : await supabase.storage.from(CHECKIN_PHOTOS_BUCKET).createSignedUrls(
          rows.flatMap(({ photos }) => [photos.front, photos.back]),
          SIGNED_URL_SECONDS,
        );
  const urlOf = new Map(signed.data?.flatMap((s) => (s.signedUrl ? [[s.path, s.signedUrl] as const] : [])));
  const shots = rows.flatMap((row) => {
    const front = urlOf.get(row.photos.front);
    const back = urlOf.get(row.photos.back);
    return front && back ? [{ ...row, urls: { front, back } }] : [];
  });

  return {
    venue: decode(Venue, venue),
    vibe: vibe.data === null && vibe.error === null ? null : decode(VenueVibe, vibe),
    checkins: shots,
  };
}

export function useVenuePage(id: string | undefined) {
  return useQuery({
    queryKey: ['venue', id],
    queryFn: () => fetchVenuePage(VenueId.parse(id)),
    enabled: VenueId.safeParse(id).success,
  });
}
