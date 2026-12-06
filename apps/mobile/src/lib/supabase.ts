import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';
import { z } from 'zod';

// Metro inlines EXPO_PUBLIC_* only when each one is referenced by name,
// so the object is built field by field instead of passing process.env.
const Env = z.object({
  EXPO_PUBLIC_SUPABASE_URL: z.url(),
  EXPO_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1),
});

const env = Env.safeParse({
  EXPO_PUBLIC_SUPABASE_URL: process.env.EXPO_PUBLIC_SUPABASE_URL,
  EXPO_PUBLIC_SUPABASE_ANON_KEY: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
});

if (!env.success) {
  throw new Error(
    `previa cannot start: Supabase env is missing or invalid.\n${z.prettifyError(env.error)}\n` +
      'Copy apps/mobile/.env.example to apps/mobile/.env, fill it in, and restart Metro.',
  );
}

export const supabase = createClient(
  env.data.EXPO_PUBLIC_SUPABASE_URL,
  env.data.EXPO_PUBLIC_SUPABASE_ANON_KEY,
  {
    auth: {
      // A session can outgrow SecureStore's 2 KB per-value limit, so it lives
      // in AsyncStorage, as Supabase recommends for React Native.
      storage: AsyncStorage,
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
    },
  },
);

// Refresh tokens only while the app is in the foreground.
AppState.addEventListener('change', (state) => {
  if (state === 'active') void supabase.auth.startAutoRefresh();
  else void supabase.auth.stopAutoRefresh();
});
