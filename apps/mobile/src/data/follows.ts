import {
  DataFailure,
  decode,
  LIST_SUMMARY_SELECT,
  ListSummary,
  LockedCounts,
  Night,
  NIGHT_SELECT,
  nightsWithStops,
  PROFILE_SELECT,
  Profile,
  suggestPeople,
  toDataError,
  Username,
  Venue,
  VENUE_SELECT,
  UserId,
} from '@previa/core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { useMyId } from '../lib/auth';
import { supabase } from '../lib/supabase';

export type UserPage = {
  profile: Profile;
  venues: Venue[];
  lists: ListSummary[];
  // Their nights you can see, newest first: the same RLS as the feed and the night page.
  nights: Night[];
  // What the viewer cannot see yet: shown as padlocks.
  locked: LockedCounts;
  followers: number;
  following: number;
  followedByMe: boolean;
  isSelf: boolean;
};

const count = (res: { count: number | null; error: Parameters<typeof toDataError>[0] | null }) =>
  decode(z.number(), { data: res.count, error: res.error });

// RLS decides which venues, lists and nights the viewer gets; nothing here filters visibility.
async function fetchUserPage(handle: string, me: UserId): Promise<UserPage | null> {
  const username = Username.safeParse(handle);
  if (!username.success) return null;
  const found = await supabase.from('profiles').select(PROFILE_SELECT).eq('username', username.data).maybeSingle();
  if (found.data === null && found.error === null) return null;
  const profile = decode(Profile, found);

  const [venues, lists, nights, locked, followers, following, mine] = await Promise.all([
    supabase.from('venues').select(VENUE_SELECT).eq('created_by', profile.id).order('name'),
    supabase.from('lists').select(LIST_SUMMARY_SELECT).eq('user_id', profile.id).order('title'),
    supabase.from('nights').select(NIGHT_SELECT).eq('user_id', profile.id).order('night_of', { ascending: false }),
    supabase.rpc('locked_counts', { p_owner: profile.id }),
    supabase.from('follows').select('*', { count: 'exact', head: true }).eq('followee_id', profile.id),
    supabase.from('follows').select('*', { count: 'exact', head: true }).eq('follower_id', profile.id),
    supabase
      .from('follows')
      .select('*', { count: 'exact', head: true })
      .eq('follower_id', me)
      .eq('followee_id', profile.id),
  ]);
  return {
    profile,
    venues: decode(z.array(Venue), venues),
    lists: decode(z.array(ListSummary), lists),
    nights: nightsWithStops(decode(z.array(Night), nights)),
    locked: decode(LockedCounts, locked),
    followers: count(followers),
    following: count(following),
    followedByMe: count(mine) > 0,
    isSelf: profile.id === me,
  };
}

export function useUserPage(handle: string) {
  const me = useMyId();
  return useQuery({
    queryKey: ['user', handle],
    queryFn: () => (me === null ? null : fetchUserPage(handle, me)),
    enabled: me !== null,
  });
}

const SUGGESTIONS = 5;
const SUGGESTION_SELECT = 'id, username, display_name';
const Suggestion = z
  .object({ id: UserId, username: Username, display_name: z.string() })
  .transform((p) => ({ id: p.id, username: p.username, displayName: p.display_name }));
const FolloweeRow = z.object({ followee_id: UserId }).transform((r) => r.followee_id);
const FollowerRow = z.object({ follower_id: UserId }).transform((r) => r.follower_id);

// People to follow for an empty feed. Profiles are readable by any signed-in user.
export function useSuggestedPeople() {
  const me = useMyId();
  return useQuery({
    queryKey: ['suggestions', me],
    queryFn: async () => {
      const [following, followers] = await Promise.all([
        supabase.from('follows').select('followee_id').eq('follower_id', me),
        supabase.from('follows').select('follower_id').eq('followee_id', me),
      ]);
      const graph = {
        me: me!,
        following: new Set(decode(z.array(FolloweeRow), following)),
        followers: new Set(decode(z.array(FollowerRow), followers)),
      };
      const known = [graph.me, ...graph.following, ...graph.followers];
      // People who follow you back first, then the newest profiles you have no tie with.
      const [back, rest] = await Promise.all([
        supabase.from('profiles').select(SUGGESTION_SELECT).in('id', [...graph.followers]).limit(SUGGESTIONS),
        supabase
          .from('profiles')
          .select(SUGGESTION_SELECT)
          .not('id', 'in', `(${known.join(',')})`)
          .order('created_at', { ascending: false })
          .limit(SUGGESTIONS),
      ]);
      return suggestPeople(
        [...decode(z.array(Suggestion), back), ...decode(z.array(Suggestion), rest)],
        graph,
        SUGGESTIONS,
      );
    },
    enabled: me !== null,
  });
}

export function useFollow() {
  const queryClient = useQueryClient();
  const me = useMyId();
  return useMutation({
    mutationFn: async ({ userId, follow }: { userId: UserId; follow: boolean }) => {
      if (me === null) throw new Error('follow needs a signed-in user');
      const { error } = follow
        ? await supabase
            .from('follows')
            .upsert(
              { follower_id: me, followee_id: userId },
              { onConflict: 'follower_id,followee_id', ignoreDuplicates: true },
            )
        : await supabase.from('follows').delete().eq('follower_id', me).eq('followee_id', userId);
      if (error) throw new DataFailure(toDataError(error));
    },
    onMutate: async ({ userId, follow }) => {
      await queryClient.cancelQueries({ queryKey: ['user'] });
      const before = queryClient.getQueriesData<UserPage | null>({ queryKey: ['user'] });
      queryClient.setQueriesData<UserPage | null>({ queryKey: ['user'] }, (page) => {
        if (!page || page.profile.id !== userId || page.followedByMe === follow) return page;
        return { ...page, followedByMe: follow, followers: page.followers + (follow ? 1 : -1) };
      });
      return { before };
    },
    onError: (_error, _vars, context) => {
      for (const [key, page] of context?.before ?? []) queryClient.setQueryData(key, page);
    },
    onSettled: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['user'] }),
        queryClient.invalidateQueries({ queryKey: ['venues'] }),
        queryClient.invalidateQueries({ queryKey: ['venue'] }),
        queryClient.invalidateQueries({ queryKey: ['search'] }),
        queryClient.invalidateQueries({ queryKey: ['covers'] }),
        queryClient.invalidateQueries({ queryKey: ['list'] }),
        queryClient.invalidateQueries({ queryKey: ['lists', 'others'] }),
        queryClient.invalidateQueries({ queryKey: ['feed'] }),
        queryClient.invalidateQueries({ queryKey: ['suggestions'] }),
        queryClient.invalidateQueries({ queryKey: ['presence'] }),
      ]);
    },
  });
}

const SuggestedFollow = z.object({
  id: UserId,
  username: z.string(),
  display_name: z.string(),
  is_local: z.boolean(),
});
export type SuggestedFollow = z.infer<typeof SuggestedFollow>;

// Onboarding's "gente de tu ciudad": locals first, then the most followed. Fetched once, so a
// follow made on that screen leaves the person on the list with their button flipped.
export function useSuggestedFollows(cityId: string | null) {
  return useQuery({
    queryKey: ['suggested-follows', cityId],
    queryFn: async () =>
      decode(z.array(SuggestedFollow), await supabase.rpc('suggested_follows', { p_city_id: cityId! })),
    enabled: cityId !== null,
  });
}
