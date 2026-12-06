import { shouldRetry } from '@previa/core';
import { QueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';

export const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: shouldRetry, staleTime: 60_000 } },
});

supabase.auth.onAuthStateChange((event) => {
  if (event === 'SIGNED_OUT') queryClient.clear();
});
