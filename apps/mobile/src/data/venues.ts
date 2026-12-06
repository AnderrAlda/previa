import {
  decode,
  Venue,
  VENUE_SELECT,
  venueInsertProblem,
  type CityId,
  type Database,
  type NewVenue,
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
