import { DataFailure, decode, FriendPresence, PRESENCE_SELECT, toDataError } from '@previa/core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { useMyId } from '../lib/auth';
import { supabase } from '../lib/supabase';

// RLS decides who shows: friends only, not ghosts, not older than 6 hours.
export function useFriendsPresence() {
  const me = useMyId();
  return useQuery({
    queryKey: ['presence', me],
    queryFn: async () =>
      decode(
        z.array(FriendPresence),
        await supabase
          .from('presence')
          .select(PRESENCE_SELECT)
          .neq('user_id', me ?? '')
          .order('updated_at', { ascending: false }),
      ),
    enabled: me !== null,
  });
}

const GhostRow = z.object({ ghost_mode: z.boolean() }).transform((row) => row.ghost_mode);

export function useGhostMode() {
  const me = useMyId();
  const queryClient = useQueryClient();
  const key = ['ghost', me];
  const query = useQuery({
    queryKey: key,
    queryFn: async () =>
      decode(GhostRow, await supabase.from('profiles').select('ghost_mode').eq('id', me ?? '').single()),
    enabled: me !== null,
  });
  const toggle = useMutation({
    mutationFn: async (ghost: boolean) => {
      if (me === null) throw new Error('ghost mode needs a signed-in user');
      const { error } = await supabase.from('profiles').update({ ghost_mode: ghost }).eq('id', me);
      if (error) throw new DataFailure(toDataError(error));
    },
    onMutate: async (ghost) => {
      await queryClient.cancelQueries({ queryKey: key });
      const before = queryClient.getQueryData<boolean>(key);
      queryClient.setQueryData(key, ghost);
      return { before };
    },
    onError: (_error, _ghost, context) => queryClient.setQueryData(key, context?.before),
    onSettled: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['ghost'] }),
        queryClient.invalidateQueries({ queryKey: ['presence'] }),
      ]);
    },
  });
  return { query, toggle };
}
