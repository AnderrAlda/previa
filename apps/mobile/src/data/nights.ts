import {
  Companion,
  decode,
  friendsAmong,
  Night,
  NIGHT_SELECT,
  NightId,
  nightCovers,
  toDataError,
  DataFailure,
  type UserId,
} from '@previa/core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { useMyId } from '../lib/auth';
import { supabase } from '../lib/supabase';
import { withPhotoUrls } from './photos';

// Your nights, newest first. Photos are signed only when a night is opened.
export function useDiary() {
  const me = useMyId();
  return useQuery({
    queryKey: ['diary', me],
    queryFn: async () =>
      decode(
        z.array(Night),
        await supabase.from('nights').select(NIGHT_SELECT).eq('user_id', me).order('night_of', { ascending: false }),
      ),
    enabled: me !== null,
  });
}

// The photo of each night in the profile grid, as a map from night to signed url.
export function useNightCovers(nights: readonly Night[] | undefined) {
  const covers = nightCovers(nights ?? []);
  return useQuery({
    queryKey: ['night-covers', covers.map((c) => c.nightId)],
    queryFn: async () => new Map((await withPhotoUrls(covers)).map((c) => [c.nightId, c.urls.front])),
    enabled: covers.length > 0,
    staleTime: 60_000,
  });
}

async function fetchNight(id: NightId) {
  const res = await supabase.from('nights').select(NIGHT_SELECT).eq('id', id).maybeSingle();
  if (res.data === null && res.error === null) return null;
  const night = decode(Night, res);
  return { ...night, stops: await withPhotoUrls(night.stops) };
}
export type NightPage = NonNullable<Awaited<ReturnType<typeof fetchNight>>>;

// RLS decides: a night the viewer may not see comes back null.
export function useNight(id: string | undefined) {
  return useQuery({
    queryKey: ['night', id],
    queryFn: () => fetchNight(NightId.parse(id)),
    enabled: NightId.safeParse(id).success,
  });
}

// The people you could have gone out with: you follow each other.
export function useFriends() {
  const me = useMyId();
  return useQuery({
    queryKey: ['friends', me],
    queryFn: async () => {
      const [following, followers] = await Promise.all([
        supabase
          .from('follows')
          .select('user:profiles!follows_followee_id_fkey(id, username, display_name)')
          .eq('follower_id', me),
        supabase.from('follows').select('follower_id').eq('followee_id', me),
      ]);
      const people = decode(z.array(z.object({ user: Companion })), following).map((f) => f.user);
      const back = new Set(decode(z.array(z.object({ follower_id: z.string() })), followers).map((f) => f.follower_id));
      return friendsAmong(people, back);
    },
    enabled: me !== null,
  });
}

function useInvalidateNight(id: NightId) {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ['night', id] }),
      queryClient.invalidateQueries({ queryKey: ['diary'] }),
    ]);
}

async function check(res: PromiseLike<{ error: Parameters<typeof toDataError>[0] | null }>) {
  const { error } = await res;
  if (error) throw new DataFailure(toDataError(error));
}

export function useSaveNightReview(id: NightId) {
  return useMutation({
    mutationFn: (review: string) => check(supabase.from('nights').update({ review: review.trim() }).eq('id', id)),
    onSuccess: useInvalidateNight(id),
  });
}

export function useToggleCompanion(id: NightId) {
  return useMutation({
    mutationFn: ({ user, going }: { user: UserId; going: boolean }) =>
      check(
        going
          ? supabase.from('night_companions').insert({ night_id: id, user_id: user })
          : supabase.from('night_companions').delete().eq('night_id', id).eq('user_id', user),
      ),
    onSuccess: useInvalidateNight(id),
  });
}
