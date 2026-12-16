import {
  decode,
  List,
  LIST_SELECT,
  listWriteProblem,
  moveItem,
  OTHERS_LIST_SELECT,
  OthersList,
  positionRows,
  PROFILE_SELECT,
  Profile,
  UserId,
  type ListDraft,
  ListId,
  type ListProblem,
  type PgErrorLike,
  type VenueId,
} from '@previa/core';
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { useMyId } from '../lib/auth';
import { supabase } from '../lib/supabase';

export class ListFailure extends Error {
  constructor(readonly problem: ListProblem) {
    super(`list failure: ${problem.kind}`); // i18n-ignore
    this.name = 'ListFailure';
  }
}

function check({ error }: { error: PgErrorLike | null }) {
  if (error) throw new ListFailure(listWriteProblem(error));
}

export function useMyLists() {
  const me = useMyId();
  return useQuery({
    queryKey: ['lists', me],
    queryFn: async () =>
      decode(z.array(List), await supabase.from('lists').select(LIST_SELECT).eq('user_id', me).order('title')),
    enabled: me !== null,
  });
}

// Lists of the people you follow and of your city; RLS decides which ones you may see.
export function useOthersLists() {
  const me = useMyId();
  return useQuery({
    queryKey: ['lists', 'others', me],
    queryFn: async () => decode(z.array(OthersList), await supabase.rpc('discover_lists').select(OTHERS_LIST_SELECT)),
    enabled: me !== null,
  });
}

// RLS decides: a list the viewer cannot see comes back as null.
export function useList(id: string) {
  const parsed = ListId.safeParse(id);
  return useQuery({
    queryKey: ['list', id],
    queryFn: async () =>
      decode(z.nullable(List), await supabase.from('lists').select(LIST_SELECT).eq('id', id).maybeSingle()),
    enabled: parsed.success,
  });
}

export function useListOwner(ownerId: UserId | undefined) {
  return useQuery({
    queryKey: ['profile', ownerId],
    queryFn: async () =>
      decode(Profile, await supabase.from('profiles').select(PROFILE_SELECT).eq('id', ownerId).single()),
    enabled: ownerId !== undefined,
  });
}

export function useIsOwner(list: List | null | undefined): boolean {
  const me = useMyId();
  return me !== null && list?.ownerId === me;
}

const refresh = (queryClient: QueryClient, id?: ListId) =>
  Promise.all([
    queryClient.invalidateQueries({ queryKey: ['lists'] }),
    queryClient.invalidateQueries({ queryKey: id ? ['list', id] : ['list'] }),
    queryClient.invalidateQueries({ queryKey: ['user'] }),
  ]);

export function useSaveList(id?: ListId) {
  const queryClient = useQueryClient();
  const me = useMyId();
  return useMutation({
    mutationFn: async (draft: ListDraft): Promise<ListId> => {
      if (id) {
        check(await supabase.from('lists').update(draft).eq('id', id));
        return id;
      }
      if (me === null) throw new Error('creating a list needs a signed-in user');
      const res = await supabase.from('lists').insert({ ...draft, user_id: me }).select('id').single();
      check(res);
      return decode(z.object({ id: ListId }), res).id;
    },
    onSettled: () => refresh(queryClient, id),
  });
}

export function useDeleteList(id: ListId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => check(await supabase.from('lists').delete().eq('id', id)),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: ['list', id] });
      return refresh(queryClient);
    },
  });
}

export function useAddItem(listId: ListId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ venueId, position, note }: { venueId: VenueId; position: number; note: string }) =>
      check(await supabase.from('list_items').insert({ list_id: listId, venue_id: venueId, position, note })),
    onSettled: () => refresh(queryClient, listId),
  });
}

export function useEditNote(listId: ListId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ venueId, note }: { venueId: VenueId; note: string }) =>
      check(await supabase.from('list_items').update({ note }).eq('list_id', listId).eq('venue_id', venueId)),
    onSettled: () => refresh(queryClient, listId),
  });
}

export function useRemoveItem(listId: ListId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (venueId: VenueId) =>
      check(await supabase.from('list_items').delete().eq('list_id', listId).eq('venue_id', venueId)),
    onSettled: () => refresh(queryClient, listId),
  });
}

// The upsert payload leaves out note, so a reorder cannot overwrite notes.
export function useMoveItem(listId: ListId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (_move: { from: number; to: number }) => {
      const list = queryClient.getQueryData<List | null>(['list', listId]);
      const venueIds = (list?.items ?? []).map((item) => item.venue.id);
      check(await supabase.from('list_items').upsert(positionRows(listId, venueIds), { onConflict: 'list_id,venue_id' }));
    },
    onMutate: async ({ from, to }) => {
      await queryClient.cancelQueries({ queryKey: ['list', listId] });
      const before = queryClient.getQueryData<List | null>(['list', listId]);
      queryClient.setQueryData<List | null>(['list', listId], (cached) =>
        cached ? { ...cached, items: moveItem(cached.items, from, to) } : cached,
      );
      return { before };
    },
    onError: (_error, _move, context) => queryClient.setQueryData(['list', listId], context?.before),
    onSettled: () => refresh(queryClient, listId),
  });
}
