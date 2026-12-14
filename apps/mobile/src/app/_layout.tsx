// Per-weight subpaths so the unused weights stay out of the bundle.
import { SpaceGrotesk_400Regular } from '@expo-google-fonts/space-grotesk/400Regular';
import { SpaceGrotesk_500Medium } from '@expo-google-fonts/space-grotesk/500Medium';
import { SpaceGrotesk_700Bold } from '@expo-google-fonts/space-grotesk/700Bold';
import { useFonts } from 'expo-font';
import { QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { queryClient } from '../data/client';
import { useAuth } from '../lib/auth';
import { registerForPush, pushDecidedInOnboarding, useNotificationTaps } from '../push';
import { color } from '../theme';

void SplashScreen.preventAutoHideAsync();

// The app's roots swap with a short fade: there is nothing to go back to.
const rootSwap = { animation: 'fade', animationDuration: 150 } as const;

// The design-system catalogue is for development; EXPO_PUBLIC_CATALOG=1 also opens it in an export, for screenshots.
const showCatalog = __DEV__ || process.env.EXPO_PUBLIC_CATALOG === '1';

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    SpaceGrotesk_400Regular,
    SpaceGrotesk_500Medium,
    SpaceGrotesk_700Bold,
  });
  const auth = useAuth();
  if (fontError) throw fontError;
  const booted = fontsLoaded && auth.status !== 'loading';

  useEffect(() => {
    if (booted) SplashScreen.hide();
  }, [booted]);

  const userId = auth.status === 'ready' ? auth.session.user.id : null;
  useEffect(() => {
    if (userId) registerForPush({ ask: !pushDecidedInOnboarding(userId) }).catch((e) => console.warn('push registration failed', e));
  }, [userId]);
  useNotificationTaps(booted && auth.status === 'ready');

  if (!booted) return null;

  return (
    <QueryClientProvider client={queryClient}>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: color.bg },
          // Detail screens push in natively and swipe back from anywhere on the screen.
          animation: 'default',
          fullScreenGestureEnabled: true,
        }}
      >
        <Stack.Protected guard={auth.status === 'ready'}>
          <Stack.Screen name="(tabs)" options={rootSwap} />
          <Stack.Screen name="u/[handle]" />
          <Stack.Screen name="lists" />
          <Stack.Screen name="venue/[id]" />
          <Stack.Screen name="night/[id]" />
          <Stack.Screen name="year/[year]" />
          <Stack.Screen name="settings" />
          <Stack.Screen name="activity" />
          <Stack.Screen
            name="check-in"
            options={{ presentation: 'fullScreenModal', animation: 'fade' }}
          />
        </Stack.Protected>
        <Stack.Protected guard={auth.status === 'needsProfile'}>
          <Stack.Screen name="onboarding" options={rootSwap} />
        </Stack.Protected>
        <Stack.Protected guard={auth.status === 'unreachable'}>
          <Stack.Screen name="unreachable" options={rootSwap} />
        </Stack.Protected>
        <Stack.Protected guard={auth.status === 'signedOut'}>
          <Stack.Screen name="sign-in" options={rootSwap} />
        </Stack.Protected>
        {/* Signed in only: with no session the router would open it in place of sign-in. */}
        <Stack.Protected guard={showCatalog && auth.status === 'ready'}>
          <Stack.Screen name="catalog" />
        </Stack.Protected>
      </Stack>
    </QueryClientProvider>
  );
}
