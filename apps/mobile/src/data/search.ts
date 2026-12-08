import { decode, isEmptyVibeQuery, VibeHit, vibeSearchArgs, type CityId, type VibeQuery } from '@previa/core';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { supabase } from '../lib/supabase';

// search_venues is security invoker: RLS decides which venues and ratings exist for the viewer.
export function useVibeSearch(cityId: CityId | undefined, query: VibeQuery) {
  const args = cityId === undefined ? null : vibeSearchArgs(cityId, query);
  return useQuery({
    queryKey: ['search', args],
    queryFn: async () => decode(z.array(VibeHit), await supabase.rpc('search_venues', args!)),
    enabled: args !== null && !isEmptyVibeQuery(query),
    staleTime: 60_000,
  });
}
