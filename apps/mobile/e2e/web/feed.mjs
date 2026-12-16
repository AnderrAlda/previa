// Two users in two browser contexts: prueba follows noctambula and watches her feed; noctambula
// checks in through the app (Chromium's fake camera). After the check-in lands, prueba refreshes
// and the card must show within 5 s. The follow is set up through SQL. Run through verify.sh.
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright';
import { signIn } from './sign-in.mjs';

const { APP_URL, OUT, SUPABASE_PROJECT_ID = 'previa' } = process.env;
const PRUEBA = 'f0000000-0000-0000-0000-00000000000f';
const NOCTAMBULA = 'f0000000-0000-0000-0000-0000000000b0';
const VENUE = 'La Polilla Insomne';
const LIMIT_MS = 5000;

const sql = (query) =>
  execFileSync('docker', ['exec', `supabase_db_${SUPABASE_PROJECT_ID}`, 'psql', '-U', 'postgres', '-tAc', query], {
    encoding: 'utf8',
  }).trim();

// Leaves the seed as it found it, so the flow can run twice.
const tearDown = () =>
  sql(`
    delete from public.follows where follower_id = '${PRUEBA}' and followee_id = '${NOCTAMBULA}';
    delete from public.nights where user_id = '${NOCTAMBULA}';
    delete from public.presence where user_id = '${NOCTAMBULA}';`);

const browser = await chromium.launch({
  args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
});
const contextOf = () =>
  browser.newContext({ locale: 'es-ES', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, permissions: ['camera'] });
const a = await (await contextOf()).newPage();
const b = await (await contextOf()).newPage();
const shot = (page, name) => page.screenshot({ path: `${OUT}/${name}.png` });
const visible = (page, name) => page.getByRole('button', { name, exact: true }).filter({ visible: true });

try {
  tearDown();
  sql(`insert into public.follows (follower_id, followee_id) values ('${PRUEBA}', '${NOCTAMBULA}')`);

  await signIn(a, APP_URL);
  await a.getByText('cuando la gente que sigues haga check-in, lo verás aquí.', { exact: true }).waitFor();
  await shot(a, '1-feed-vacio');

  await signIn(b, APP_URL, 'noche@previa.test');
  await b.getByLabel('check-in').click();
  await b.getByTestId('venue-search').waitFor();
  await b.getByText(VENUE, { exact: true }).click();
  await visible(b, 'disparar').click();
  await visible(b, 'vale').waitFor({ timeout: 30_000 });
  await visible(b, 'vale').click();
  await b.getByText('parada 1 de la noche').waitFor();
  const landed = Date.now();

  await a.reload();
  const card = a.getByRole('img', { name: `foto de Noctámbula en ${VENUE}` });
  await card.waitFor({ timeout: LIMIT_MS * 2 });
  const elapsed = Date.now() - landed;
  console.log(`check-in visible in prueba's feed ${elapsed} ms after it landed`);
  await a.getByRole('link', { name: 'perfil de Noctámbula', exact: true }).waitFor();
  await shot(a, '2-feed-con-noctambula');
  if (elapsed > LIMIT_MS) throw new Error(`the check-in took ${elapsed} ms to show, over ${LIMIT_MS} ms`);

  await a.getByRole('link', { name: 'ver la noche de Noctámbula' }).click();
  await a.getByText('reseña', { exact: true }).waitFor();
  await shot(a, '3-noche-de-noctambula');
} catch (error) {
  await shot(a, 'failure-a');
  await shot(b, 'failure-b');
  throw error;
} finally {
  await browser.close();
  tearDown();
}
