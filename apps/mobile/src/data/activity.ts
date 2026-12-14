import { Activity, ACTIVITY_PAGE, ACTIVITY_SELECT, DataFailure, decode, toDataError } from '@previa/core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { useMyId } from '../lib/auth';
import { supabase } from '../lib/supabase';

// Polled so the dot shows up within seconds of someone acting, without a realtime channel.
const UNREAD_POLL_MS = 10_000;

export function useUnreadActivity() {
  const me = useMyId();
  return useQuery({
    queryKey: ['activity', 'unread', me],
    queryFn: async () => {
      const { count, error } = await supabase
        .from('activity')
        .select('id', { count: 'exact', head: true })
        .is('read_at', null);
      if (error) throw new DataFailure(toDataError(error));
      return count ?? 0;
    },
    enabled: me !== null,
    refetchInterval: UNREAD_POLL_MS,
  });
}

// Loads the latest activity, then marks what it loaded read: the list keeps showing what was new.
export function useActivity() {
  const me = useMyId();
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: ['activity', 'list', me],
    queryFn: async () => {
      const items = decode(
        Activity,
        await supabase.from('activity').select(ACTIVITY_SELECT).order('created_at', { ascending: false }).limit(ACTIVITY_PAGE),
      );
      const unread = items.filter((i) => i.unread).map((i) => i.id);
      if (unread.length > 0) {
        const { error } = await supabase.rpc('read_activity', { p_ids: unread });
        if (!error) void queryClient.invalidateQueries({ queryKey: ['activity', 'unread', me] });
      }
      return items;
    },
    enabled: me !== null,
    refetchOnMount: 'always',
  });
}

const PushSettingsRow = z.array(z.object({ activity: z.boolean() }));

// No row means the default: activity pushes on.
export function useActivityPush() {
  const me = useMyId();
  const queryClient = useQueryClient();
  const key = ['push-settings', me];
  const query = useQuery({
    queryKey: key,
    queryFn: async () => decode(PushSettingsRow, await supabase.from('push_settings').select('activity'))[0]?.activity ?? true,
    enabled: me !== null,
  });
  const toggle = useMutation({
    mutationFn: async (activity: boolean) => {
      const { error } = await supabase.from('push_settings').upsert({ activity }, { onConflict: 'user_id' });
      if (error) throw new DataFailure(toDataError(error));
    },
    onMutate: async (activity) => {
      await queryClient.cancelQueries({ queryKey: key });
      const before = queryClient.getQueryData<boolean>(key);
      queryClient.setQueryData(key, activity);
      return { before };
    },
    onError: (_error, _activity, context) => queryClient.setQueryData(key, context?.before),
    onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
  });
  return { query, toggle };
}
