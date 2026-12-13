import {
  decode,
  DataFailure,
  NIGHT_COMMENTS_SELECT,
  NIGHT_REACTIONS_SELECT,
  NightComments,
  NightReactions,
  toDataError,
  type NightId,
  type Reaction,
} from '@previa/core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMyId } from '../lib/auth';
import { supabase } from '../lib/supabase';

// Reactions and comments on a night. RLS returns nothing for a night the viewer cannot see.
export function useNightSocial(id: NightId) {
  return useQuery({
    queryKey: ['night-social', id],
    queryFn: async () => {
      const [reactions, comments] = await Promise.all([
        supabase.from('night_reactions').select(NIGHT_REACTIONS_SELECT).eq('night_id', id),
        supabase.from('night_comments').select(NIGHT_COMMENTS_SELECT).eq('night_id', id),
      ]);
      return { reactions: decode(NightReactions, reactions), comments: decode(NightComments, comments) };
    },
    // Someone else may have reacted since the last visit.
    refetchOnMount: 'always',
  });
}

async function check(res: PromiseLike<{ error: Parameters<typeof toDataError>[0] | null }>) {
  const { error } = await res;
  if (error) throw new DataFailure(toDataError(error));
}

function useSocialMutation<T>(id: NightId, run: (input: T) => Promise<void>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['night-social', id] }),
  });
}

// null takes your reaction back. Changing it moves you to the front of who reacted.
export function useReact(id: NightId) {
  const me = useMyId();
  return useSocialMutation(id, (reaction: Reaction | null) =>
    check(
      reaction === null
        ? supabase.from('night_reactions').delete().eq('night_id', id).eq('user_id', me ?? '')
        : supabase.from('night_reactions').upsert({ night_id: id, reaction, created_at: new Date().toISOString() }, { onConflict: 'night_id,user_id' }),
    ),
  );
}

export function useComment(id: NightId) {
  return useSocialMutation(id, (body: string) => check(supabase.from('night_comments').insert({ night_id: id, body: body.trim() })));
}

export function useDeleteComment(id: NightId) {
  return useSocialMutation(id, (comment: string) => check(supabase.from('night_comments').delete().eq('id', comment)));
}
