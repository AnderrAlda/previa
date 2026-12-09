import { isForeground, shouldRetry } from '@previa/core';
import { focusManager, QueryClient } from '@tanstack/react-query';
import { AppState, Platform } from 'react-native';
import { supabase } from '../lib/supabase';

export const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: shouldRetry, staleTime: 60_000 } },
});

// On the web React Query already listens to `visibilitychange`. On iOS and Android it has no idea the
// app left the screen, so tie focus to AppState: coming back refetches stale queries (feed, night,
// thermometer) and `refetchInterval` pauses while the app is in the background.
if (Platform.OS !== 'web') {
  focusManager.setEventListener((setFocused) => {
    const subscription = AppState.addEventListener('change', (status) => setFocused(isForeground(status)));
    return () => subscription.remove();
  });
}

supabase.auth.onAuthStateChange((event) => {
  if (event === 'SIGNED_OUT') queryClient.clear();
});
