import { decode, LocalBadge, type UserId } from '@previa/core';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { supabase } from '../lib/supabase';

// local_badges counts every night out, whoever looks, and returns only who is a local of where.
export function useLocalBadges(userIds: readonly UserId[]) {
  const ids = [...new Set(userIds)].sort();
  return useQuery({
    queryKey: ['locals', ids],
    queryFn: async () => decode(z.array(LocalBadge), await supabase.rpc('local_badges', { p_user_ids: ids })),
    enabled: ids.length > 0,
  });
}
