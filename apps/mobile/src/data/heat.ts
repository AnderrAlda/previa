import { decode, heatByVenue, VenueHeat, type VenueId } from '@previa/core';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { supabase } from '../lib/supabase';

// How often the thermometer asks again. Realtime would miss most check-ins: it only sends rows the
// viewer can read, and the private ones are exactly what venue_heat adds.
export const HEAT_REFRESH_MS = 30_000;

// venue_heat counts everyone who checked in during the last 3 hours, private nights included, and returns
// only the number.
export function useVenueHeat(venueIds: readonly VenueId[]) {
  const ids = [...new Set(venueIds)].sort();
  return useQuery({
    queryKey: ['heat', ids],
    queryFn: async () => decode(z.array(VenueHeat), await supabase.rpc('venue_heat', { p_venue_ids: ids })),
    select: heatByVenue,
    enabled: ids.length > 0,
    staleTime: 0,
    refetchInterval: HEAT_REFRESH_MS,
  });
}
