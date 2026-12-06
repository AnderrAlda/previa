import { z } from 'zod';
import { CityId, UserId } from './ids.ts';
import type { PushRequest } from './push.ts';

// Screens a notification tap may open. Anything else in `data.url` is ignored.
export const NotificationData = z.object({ url: z.enum(['/check-in']) });
export type NotificationData = z.infer<typeof NotificationData>;

export const NIGHT_PROMPT = {
  title: '¿dónde estás?',
  body: 'si es el sofá, también cuenta.',
  data: { url: '/check-in' },
} as const satisfies Omit<PushRequest, 'user_ids'> & { data: NotificationData };

export const NightPromptClaims = z.array(
  z.object({ city_id: CityId, user_ids: z.array(UserId).min(1) }),
);
export type NightPromptClaims = z.infer<typeof NightPromptClaims>;

export function notificationRoute(data: unknown): NotificationData['url'] | null {
  const parsed = NotificationData.safeParse(data);
  return parsed.success ? parsed.data.url : null;
}
