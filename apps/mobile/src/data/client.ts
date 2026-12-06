import { shouldRetry } from '@previa/core';
import { QueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';

export const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: shouldRetry, staleTime: 60_000 } },
});

// The cache is keyed by user where it holds user data, but dropping it all on
// sign-out means a second user never sees the first one's rows, even briefly.
supabase.auth.onAuthStateChange((event) => {
  if (event === 'SIGNED_OUT') queryClient.clear();
});
