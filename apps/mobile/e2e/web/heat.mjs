// Termómetro en directo: prueba searches techno and opens Nave Lumbre, empty right now. Then three
// seed users check in there (by SQL: the heat needs no photo) from a public, a followers-only and a
// chosen-audience night that prueba cannot see. Without reloading, the venue page's thermometer must
// rise within 60 s, and so must the search result's. Run through verify.sh (sets APP_URL and OUT).
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright';
import { signIn } from './sign-in.mjs';

const { APP_URL, OUT, SUPABASE_PROJECT_ID = 'previa' } = process.env;
const VENUE = 'Nave Lumbre';
const LIMIT_MS = 60_000;
// noctambula, rumbera, vecina, each with a different night visibility.
const GOERS = [
  ['f0000000-0000-0000-0000-0000000000b0', 'chosen'],
  ['f0000000-0000-0000-0000-0000000000c0', 'followers'],
  ['f0000000-0000-0000-0000-0000000000d0', 'public'],
];
// A night date no seed night uses, so the flow can run twice.
const NIGHT_OF = '2001-01-01';

const sql = (query) =>
  execFileSync('docker', ['exec', `supabase_db_${SUPABASE_PROJECT_ID}`, 'psql', '-U', 'postgres', '-tAc', query], {
    encoding: 'utf8',
  }).trim();
const goers = GOERS.map(([id]) => `'${id}'`).join(', ');
const tearDown = () =>
  sql(`delete from public.nights where night_of = '${NIGHT_OF}' and user_id in (${goers});
       delete from public.presence where user_id in (${goers});`);

const browser = await chromium.launch();
const page = await browser.newPage({ locale: 'es-ES', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const shot = (name) => page.screenshot({ path: `${OUT}/${name}.png` });
const text = (value) => page.getByText(value, { exact: true }).filter({ visible: true });
const heat = (label) => page.getByLabel(`termómetro: ${label}`, { exact: true }).filter({ visible: true });
const hit = () => page.getByRole('button').filter({ hasText: VENUE }).filter({ visible: true });

try {
  tearDown();
  await signIn(page, APP_URL);
  await page.getByTestId('tab-buscar').click();
  await page.getByRole('checkbox', { name: 'techno', exact: true }).click();
  await hit().getByLabel('termómetro: vacío', { exact: true }).waitFor();
  await shot('1-buscar-vacio');

  await text(VENUE).click();
  await page.waitForURL(/\/venue\//);
  await heat('vacío').waitFor();
  await shot('2-ficha-vacio');

  for (const [user, visibility] of GOERS) {
    sql(`with n as (
           insert into public.nights (user_id, city_id, night_of, visibility)
           select '${user}', city_id, '${NIGHT_OF}', '${visibility}' from public.venues where name = '${VENUE}'
           returning id)
         insert into public.checkins (night_id, user_id, venue_id, position, photo_front, photo_back)
         select n.id, '${user}', v.id, 1, '${user}/heat-front.jpg', '${user}/heat-back.jpg'
         from n, public.venues v where v.name = '${VENUE}'`);
  }
  const start = Date.now();
  await heat('animado').waitFor({ timeout: LIMIT_MS });
  const elapsed = Date.now() - start;
  console.log(`venue page rose to "animado" ${elapsed} ms after the third check-in`);
  await shot('3-ficha-animado');

  await page.getByRole('button', { name: 'atrás', exact: true }).click();
  await hit()
    .getByLabel('termómetro: animado', { exact: true })
    .waitFor({ timeout: LIMIT_MS - elapsed });
  console.log(`search result rose to "animado" ${Date.now() - start} ms after the third check-in`);
  await shot('4-buscar-animado');
} catch (error) {
  await page.screenshot({ path: `${OUT}/failure.png` });
  throw error;
} finally {
  tearDown();
  await browser.close();
}
