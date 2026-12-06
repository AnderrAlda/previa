import { createClient } from '@supabase/supabase-js';
import { NIGHT_PROMPT, NightPromptClaims } from '../../../packages/core/src/night-prompt.ts';
import { PUSH_MAX_USERS, PushResult } from '../../../packages/core/src/push.ts';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

// Called by pg_cron every 5 minutes. Delivery is at most once: the claim marks
// the prompt sent before the push goes out, so a failed push is lost.
Deno.serve(async (req) => {
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!serviceKey || req.headers.get('Authorization') !== `Bearer ${serviceKey}`) {
    return json({ error: 'unauthorized' }, 401);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const db = createClient(supabaseUrl, serviceKey);
  const { data, error } = await db.rpc('claim_night_prompts');
  if (error) return json({ error: error.message }, 500);
  const claims = NightPromptClaims.parse(data);

  const totals = { cities: claims.length, users: 0, sent: 0, removed: 0, failed: 0, errors: 0 };
  for (const { city_id, user_ids } of claims) {
    totals.users += user_ids.length;
    for (let i = 0; i < user_ids.length; i += PUSH_MAX_USERS) {
      const chunk = user_ids.slice(i, i + PUSH_MAX_USERS);
      try {
        const res = await fetch(`${supabaseUrl}/functions/v1/push`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${serviceKey}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...NIGHT_PROMPT, user_ids: chunk }),
        });
        const result = PushResult.parse(await res.json());
        totals.sent += result.sent;
        totals.removed += result.removed;
        totals.failed += result.failed;
      } catch (e) {
        console.error('night prompt lost', { city_id, users: chunk.length }, e);
        totals.errors += 1;
      }
    }
  }
  return json(totals, totals.failed > 0 || totals.errors > 0 ? 502 : 200);
});
