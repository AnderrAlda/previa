import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { createClient } from '@supabase/supabase-js';
import type { Database } from '@previa/core';
import { apply, countRows } from './apply';
import { parseContent } from './content';
import { plan } from './plan';

function env(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

async function main() {
  const arg = process.argv[2];
  if (!arg) throw new Error('usage: pnpm content:load <content/city.yaml>');
  // pnpm runs the script inside the package; INIT_CWD is where the user typed the command.
  const file = resolve(process.env.INIT_CWD ?? process.cwd(), arg);

  const client = createClient<Database>(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const content = parseContent(await readFile(file, 'utf8'));
  const rows = plan(content, dirname(file));
  const photos = new Map(
    await Promise.all(rows.photoUploads.map(async (u) => [u.localPath, await readFile(u.localPath)] as const)),
  );

  const cityId = await apply(rows, client, photos);
  console.log(`${content.city} loaded from ${arg}`);
  console.table(await countRows(rows, client, cityId));
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
