import { createClient } from '@supabase/supabase-js';
import {
  deadTokens,
  EXPO_PUSH_BATCH,
  parseExpoSendResponse,
  PushRequest,
} from '../../../packages/core/src/push.ts';

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!serviceKey || req.headers.get('Authorization') !== `Bearer ${serviceKey}`) {
    return json({ error: 'unauthorized' }, 401);
  }

  const parsed = PushRequest.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ error: 'invalid_request', issues: parsed.error.issues }, 400);
  const { user_ids, title, body, data } = parsed.data;

  const db = createClient(Deno.env.get('SUPABASE_URL')!, serviceKey);
  const { data: rows, error } = await db.from('push_tokens').select('token').in('user_id', user_ids);
  if (error) return json({ error: error.message }, 500);
  const tokens = rows.map((r) => r.token);

  const dead: string[] = [];
  let sent = 0;
  let failed = 0;
  for (let i = 0; i < tokens.length; i += EXPO_PUSH_BATCH) {
    const batch = tokens.slice(i, i + EXPO_PUSH_BATCH);
    try {
      const res = await fetch(EXPO_PUSH_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(batch.map((to) => ({ to, title, body, data, sound: 'default' }))),
      });
      const tickets = parseExpoSendResponse(await res.json(), batch.length);
      sent += tickets.filter((t) => t.status === 'ok').length;
      dead.push(...deadTokens(batch, tickets));
    } catch (e) {
      console.error('expo batch failed', e);
      failed += batch.length;
    }
  }

  if (dead.length > 0) {
    const { error: delError } = await db.from('push_tokens').delete().in('token', dead);
    if (delError) return json({ error: delError.message }, 500);
  }
  return json({ sent, removed: dead.length, failed }, failed > 0 ? 502 : 200);
});
