// Presence on the noche tab: a friend's check-in shows as "Noctámbula anda por Malasaña", their ghost
// mode hides it, and prueba's own ghost switch lives in ajustes. The other user acts through SQL,
// because the web build has one signed-in session. Run through verify.sh, which exports
// SUPABASE_PROJECT_ID.
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright';
import { signIn } from './sign-in.mjs';

const { APP_URL, OUT, SUPABASE_PROJECT_ID = 'previa' } = process.env;
const PRUEBA = 'f0000000-0000-0000-0000-00000000000f';
const NOCTAMBULA = 'f0000000-0000-0000-0000-0000000000b0';
const RINCON = 'b0000000-0000-0000-0000-0000000000a2'; // seeded in Malasaña

const sql = (query) =>
  execFileSync('docker', ['exec', `supabase_db_${SUPABASE_PROJECT_ID}`, 'psql', '-U', 'postgres', '-tAc', query], {
    encoding: 'utf8',
  }).trim();

// Mutual follow, then a check-in by noctambula at Rincón del Murciélago: the trigger publishes it.
const setUp = () =>
  sql(`
    insert into public.follows (follower_id, followee_id) values
      ('${PRUEBA}', '${NOCTAMBULA}'), ('${NOCTAMBULA}', '${PRUEBA}') on conflict do nothing;
    insert into public.nights (user_id, city_id) values
      ('${NOCTAMBULA}', (select city_id from public.venues where id = '${RINCON}'))
      on conflict (user_id, night_of) do nothing;
    insert into public.checkins (night_id, user_id, venue_id, position, photo_front, photo_back)
    select n.id, n.user_id, '${RINCON}', coalesce((select max(position) from public.checkins c where c.night_id = n.id), 0) + 1,
      n.user_id || '/presence-' || gen_random_uuid() || '-front.jpg', n.user_id || '/presence-' || gen_random_uuid() || '-back.jpg'
    from public.nights n where n.user_id = '${NOCTAMBULA}' and n.night_of = current_date;`);

// Leaves the seed as it found it, so the flow can run twice.
const tearDown = () =>
  sql(`
    delete from public.follows where '${PRUEBA}' in (follower_id, followee_id) and '${NOCTAMBULA}' in (follower_id, followee_id);
    delete from public.nights where user_id = '${NOCTAMBULA}';
    delete from public.presence where user_id in ('${PRUEBA}', '${NOCTAMBULA}');
    update public.profiles set ghost_mode = false where id in ('${PRUEBA}', '${NOCTAMBULA}');`);

const waitForSql = async (query, expected) => {
  for (let i = 0; i < 50; i++) {
    if (sql(query) === expected) return;
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`${query} never returned ${expected}`);
};

const LINE = 'Noctámbula anda por Malasaña';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const shot = (name) => page.screenshot({ path: `${OUT}/${name}.png` });
try {
  tearDown();
  setUp();
  console.log('presence row:', sql(`select cell, z.name from public.presence p left join public.zones z on z.id = p.zone_id where user_id = '${NOCTAMBULA}'`));

  await signIn(page, APP_URL);
  await page.getByText(LINE, { exact: true }).waitFor();
  await shot('1-noctambula-por-malasana');

  sql(`update public.profiles set ghost_mode = true where id = '${NOCTAMBULA}'`);
  await page.reload();
  await page.getByText('nadie ha salido', { exact: false }).waitFor();
  await page.getByText(LINE, { exact: true }).waitFor({ state: 'hidden' });
  await shot('2-noctambula-fantasma');

  await page.getByTestId('tab-tu').click();
  await page.getByText('ajustes', { exact: true }).click();
  await page.getByText('modo fantasma', { exact: true }).waitFor();
  await page.getByTestId('ghost-switch').click();
  await page.getByRole('switch', { name: 'modo fantasma', checked: true }).waitFor();
  await waitForSql(`select ghost_mode from public.profiles where id = '${PRUEBA}'`, 't');
  await shot('3-ajustes-fantasma');

  await page.getByText('atrás', { exact: true }).click();
  await page.getByTestId('tab-index').click();
  await page.getByText('vas en modo fantasma', { exact: false }).waitFor();
  await shot('4-noche-en-fantasma');
} catch (error) {
  await shot('failure');
  throw error;
} finally {
  await browser.close();
  tearDown();
}
