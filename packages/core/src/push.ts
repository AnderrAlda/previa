import { z } from 'zod';
import { UserId } from './ids.ts';

export const EXPO_PUSH_BATCH = 100;
export const PUSH_MAX_USERS = 1000;

export const PushRequest = z.object({
  user_ids: z.array(UserId).min(1).max(PUSH_MAX_USERS),
  title: z.string().min(1).max(100),
  body: z.string().min(1).max(240),
  data: z.record(z.string(), z.unknown()).optional(),
});
export type PushRequest = z.infer<typeof PushRequest>;

// The push function's success body. On 502 it carries the same counts.
export const PushResult = z.object({
  sent: z.number().int(),
  removed: z.number().int(),
  failed: z.number().int(),
});
export type PushResult = z.infer<typeof PushResult>;

const ExpoTicketSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('ok'), id: z.string() }),
  z.object({
    status: z.literal('error'),
    message: z.string(),
    details: z.object({ error: z.string().optional() }).loose().optional(),
  }),
]);
export type ExpoTicket = z.infer<typeof ExpoTicketSchema>;

const ExpoSendResponse = z.object({ data: z.array(ExpoTicketSchema) });
const ExpoRequestErrors = z.object({
  errors: z.array(z.object({ message: z.string().optional() }).loose()),
});

export function parseExpoSendResponse(json: unknown, sent: number): ExpoTicket[] {
  const failed = ExpoRequestErrors.safeParse(json);
  if (failed.success) {
    const messages = failed.data.errors.map((e) => e.message ?? 'unknown').join('; ');
    throw new Error(`expo rejected the request: ${messages}`);
  }
  const { data } = ExpoSendResponse.parse(json);
  if (data.length !== sent) {
    throw new Error(`expo returned ${data.length} tickets for ${sent} messages`);
  }
  return data;
}

// Tickets are positional with the messages that were sent.
export function deadTokens(tokens: readonly string[], tickets: readonly ExpoTicket[]): string[] {
  return tokens.filter((_, i) => {
    const ticket = tickets[i];
    return ticket?.status === 'error' && ticket.details?.error === 'DeviceNotRegistered';
  });
}
