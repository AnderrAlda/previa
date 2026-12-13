import { notificationRoute } from '@previa/core';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { supabase } from './lib/supabase';

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: false,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

let registeredToken: string | null = null;

// Onboarding explains notifications and lets you say yes or not now. After that choice the root
// layout must not ask that user again in the same session; anyone else signing in on this device
// (an existing account on a new phone) still gets asked.
let decidedBy: string | null = null;
export const decidePushInOnboarding = (userId: string) => {
  decidedBy = userId;
};
export const pushDecidedInOnboarding = (userId: string) => decidedBy === userId;

// `ask: false` only registers when permission was already granted: onboarding asks, with its reason.
export async function registerForPush({ ask }: { ask: boolean }): Promise<void> {
  if (Platform.OS !== 'ios' && Platform.OS !== 'android') return;
  if (!Device.isDevice) return;
  const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  if (!projectId) return;

  // Android shows the permission prompt only once a channel exists.
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'default',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }

  let { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted' && ask) ({ status } = await Notifications.requestPermissionsAsync());
  if (status !== 'granted') return;

  const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
  const { error } = await supabase.rpc('register_push_token', {
    p_token: token,
    p_platform: Platform.OS,
  });
  if (error) throw error;
  registeredToken = token;
}

export async function forgetPushToken(): Promise<void> {
  const token = registeredToken;
  if (!token) return;
  registeredToken = null;
  // supabase-js reports failures in the result; a stale row must not block sign-out.
  await supabase.from('push_tokens').delete().eq('token', token);
}

// A tap made before `ready` (cold start, signed out) is handled once it is.
export const useNotificationTaps: (ready: boolean) => void =
  Platform.OS === 'web'
    ? () => {}
    : (ready) => {
        const response = Notifications.useLastNotificationResponse();
        useEffect(() => {
          if (!ready || !response) return;
          if (response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
          Notifications.clearLastNotificationResponse();
          const route = notificationRoute(response.notification.request.content.data);
          if (route) router.push(route);
        }, [ready, response]);
      };
