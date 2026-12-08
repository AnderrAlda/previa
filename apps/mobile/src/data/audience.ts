import {
  AUDIENCE_PERSON_SELECT,
  AudiencePerson,
  audienceCandidates,
  DataFailure,
  decode,
  toDataError,
  UserId,
} from '@previa/core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { useMyId } from '../lib/auth';
import { supabase } from '../lib/supabase';

const people = (rows: { data: unknown; error: Parameters<typeof decode>[1]['error'] }) =>
  decode(z.array(z.object({ person: AudiencePerson })), rows).map((row) => row.person);

export type Candidate = AudiencePerson & { chosen: boolean };

// Your chosen audience: who sees what you mark `chosen`. RLS keeps audience_members owner-only.
export function useAudience() {
  const me = useMyId();
  const queryClient = useQueryClient();
  const key = ['audience', me];

  const query = useQuery({
    queryKey: key,
    enabled: me !== null,
    // New followers show up each time you open the screen, despite the app-wide staleTime.
    refetchOnMount: 'always',
    queryFn: async (): Promise<Candidate[]> => {
      if (me === null) return [];
      const [followers, members] = await Promise.all([
        supabase
          .from('follows')
          .select(`person:profiles!follows_follower_id_fkey(${AUDIENCE_PERSON_SELECT})`)
          .eq('followee_id', me),
        supabase
          .from('audience_members')
          .select(`person:profiles!audience_members_member_id_fkey(${AUDIENCE_PERSON_SELECT})`)
          .eq('owner_id', me),
      ]);
      return audienceCandidates(people(followers), people(members));
    },
  });

  const toggle = useMutation({
    mutationFn: async ({ memberId, chosen }: { memberId: UserId; chosen: boolean }) => {
      if (me === null) throw new Error('audience needs a signed-in user');
      const { error } = chosen
        ? await supabase
            .from('audience_members')
            .upsert({ owner_id: me, member_id: memberId }, { onConflict: 'owner_id,member_id', ignoreDuplicates: true })
        : await supabase.from('audience_members').delete().eq('owner_id', me).eq('member_id', memberId);
      if (error) throw new DataFailure(toDataError(error));
    },
    // Optimistic, without re-sorting: the row stays under your finger until the next visit.
    onMutate: async ({ memberId, chosen }) => {
      await queryClient.cancelQueries({ queryKey: key });
      const before = queryClient.getQueryData<Candidate[]>(key);
      queryClient.setQueryData<Candidate[]>(key, (list) =>
        list?.map((person) => (person.id === memberId ? { ...person, chosen } : person)),
      );
      return { before };
    },
    onError: (_error, _vars, context) => queryClient.setQueryData(key, context?.before),
  });

  return { query, toggle };
}
