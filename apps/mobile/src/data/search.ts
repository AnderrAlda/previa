import {
  CITY_PICK_SELECT,
  CityPick,
  coversByVenue,
  decode,
  MapZone,
  rankCityPicks,
  VenueCover,
  VENUE_COVER_SELECT,
  ZONE_SELECT,
  VibeHit,
  vibeSearchArgs,
  type CityId,
  type VenueId,
  type VibeQuery,
} from '@previa/core';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { supabase } from '../lib/supabase';
import { withPhotoUrls } from './photos';

// search_venues is security invoker: RLS decides which venues and ratings exist for the viewer.
// An empty query is the best-rated venues of the city: the suggestions before you choose anything.
export function useVibeSearch(cityId: CityId | undefined, query: VibeQuery) {
  const args = cityId === undefined ? null : vibeSearchArgs(cityId, query);
  return useQuery({
    queryKey: ['search', args],
    queryFn: async () => decode(z.array(VibeHit), await supabase.rpc('search_venues', args!)),
    enabled: args !== null,
    staleTime: 60_000,
  });
}

// Enough recent check-ins that most venues in a page of results have one.
const COVER_ROWS = 200;

// The newest photo of each venue, signed. A venue without a photo the viewer can see has none.
export function useVenueCovers(venueIds: readonly VenueId[]) {
  const ids = [...venueIds].sort();
  return useQuery({
    queryKey: ['covers', ids],
    queryFn: async () => {
      const rows = decode(
        z.array(VenueCover),
        await supabase
          .from('checkins')
          .select(VENUE_COVER_SELECT)
          .in('venue_id', ids)
          .order('created_at', { ascending: false })
          .limit(COVER_ROWS),
      );
      const covers = await withPhotoUrls(coversByVenue(rows));
      return new Map(covers.map((c) => [c.venueId, c.urls.front]));
    },
    enabled: ids.length > 0,
    staleTime: 60_000,
    // Changing a filter keeps the photos already shown instead of blanking every card.
    placeholderData: keepPreviousData,
  });
}

// One venue's cover for a thumbnail: the photo, `undefined` when it has none, `null` while unknown.
export function coverOf(covers: ReturnType<typeof useVenueCovers>, venueId: VenueId): string | null | undefined {
  const cover = covers.data?.get(venueId);
  if (cover) return cover;
  return covers.isLoading || covers.isPlaceholderData ? null : undefined;
}

// The neighbourhoods of a city, to label the map. They never change while the app runs.
export function useCityZones(cityId: CityId | undefined) {
  return useQuery({
    queryKey: ['zones', cityId],
    queryFn: async () =>
      decode(z.array(MapZone), await supabase.from('zones').select(ZONE_SELECT).eq('city_id', cityId!)),
    enabled: cityId !== undefined,
  });
}

const PICKS = 12;

// The venues of a city, most visited first: what buscar proposes while the city has no ratings yet.
export function useCityPicks(cityId: CityId | undefined) {
  return useQuery({
    queryKey: ['picks', cityId],
    queryFn: async () =>
      rankCityPicks(
        decode(z.array(CityPick), await supabase.from('venues').select(CITY_PICK_SELECT).eq('city_id', cityId!)),
      ).slice(0, PICKS),
    enabled: cityId !== undefined,
    staleTime: 60_000,
  });
}
