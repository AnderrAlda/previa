import { City, decode, OWN_PROFILE_SELECT, OwnProfile } from '@previa/core';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { useAuth } from '../lib/auth';
import { supabase } from '../lib/supabase';

export function useCities() {
  return useQuery({
    queryKey: ['cities'],
    queryFn: async () => decode(z.array(City), await supabase.from('cities').select('id, name').order('name')),
    staleTime: Infinity,
  });
}

export function useOwnProfile() {
  const auth = useAuth();
  const userId = 'session' in auth ? auth.session.user.id : null;
  return useQuery({
    queryKey: ['profile', userId],
    queryFn: async () =>
      decode(OwnProfile, await supabase.from('profiles').select(OWN_PROFILE_SELECT).eq('id', userId).single()),
    enabled: userId !== null,
  });
}
