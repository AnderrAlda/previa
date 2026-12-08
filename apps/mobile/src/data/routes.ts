import { DataFailure, decode, SAVED_ROUTE_SELECT, SavedRoutes, toDataError, type NightId } from '@previa/core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMyId } from '../lib/auth';
import { supabase } from '../lib/supabase';

// The routes you saved, newest save first. RLS only lets you read your own saves.
export function useSavedRoutes() {
  const me = useMyId();
  return useQuery({
    queryKey: ['routes', me],
    queryFn: async () =>
      decode(
        SavedRoutes,
        await supabase
          .from('route_saves')
          .select(SAVED_ROUTE_SELECT)
          .eq('user_id', me)
          .order('created_at', { ascending: false }),
      ),
    enabled: me !== null,
  });
}

export function useSaveRoute(night: NightId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (save: boolean) => {
      const { error } = save
        ? await supabase.from('route_saves').insert({ night_id: night })
        : await supabase.from('route_saves').delete().eq('night_id', night);
      if (error) throw new DataFailure(toDataError(error));
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['routes'] }),
  });
}
