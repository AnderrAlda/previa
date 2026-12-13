// pnpm demo:load — fills a local Supabase with the demo city. See README, "Datos de demo".
import { createClient } from '@supabase/supabase-js';
import type { Database } from '@previa/core';
import { apply, countRows } from './apply';
import { buildWorld, DEMO_EMAIL } from './world';

function env(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

async function main() {
  const url = env('SUPABASE_URL');
  // Invented people and a reset on every run: never point this at production.
  if (!/^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(url) && process.env.DEMO_ALLOW_REMOTE !== '1') {
    throw new Error(`refusing to load demo data into ${url}: local Supabase only`);
  }
  const client = createClient<Database>(url, env('SUPABASE_SERVICE_ROLE_KEY'), {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const world = buildWorld(new Date());
  await apply(world, client, (line) => console.log(`[demo] ${line}`));
  console.log(`[demo] loaded; sign in as ${DEMO_EMAIL}`);
  console.table(await countRows(world, client));
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
