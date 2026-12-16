// Saved routes: noctambula checks in at La Polilla Insomne, her own Trastero Sin Nombre (a venue only
// her chosen audience sees) and Sótano Nueve. prueba (not in it) opens that night, saves the route,
// finds it in `listas`, opens it back and forgets it: the Trastero stop shows nowhere and leaves no gap
// in the numbering. Run through verify.sh.
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright';
import { signIn } from './sign-in.mjs';

const { APP_URL, OUT, SUPABASE_PROJECT_ID = 'previa' } = process.env;
const PRUEBA = 'f0000000-0000-0000-0000-00000000000f';
const NOCTAMBULA = 'f0000000-0000-0000-0000-0000000000b0';
const OPEN = 'La Polilla Insomne';
const SECRET = 'Trastero Sin Nombre';
const LAST = 'Sótano Nueve';

const sql = (query) =>
  execFileSync('docker', ['exec', `supabase_db_${SUPABASE_PROJECT_ID}`, 'psql', '-U', 'postgres', '-tAc', query], {
    encoding: 'utf8',
  }).trim();

// Leaves the seed as it found it (the saves go with the night).
const tearDown = () => sql(`delete from public.nights where user_id = '${NOCTAMBULA}';`);

const browser = await chromium.launch({
  args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
});
const newPage = async () =>
  (
    await browser.newContext({ locale: 'es-ES', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, permissions: ['camera'] })
  ).newPage();
const a = await newPage();
const b = await newPage();
const shot = (page, name) => page.screenshot({ path: `${OUT}/${name}.png` });
const text = (page, t) => page.getByText(t, { exact: true }).filter({ visible: true });
const visible = (page, name) => page.getByRole('button', { name, exact: true }).filter({ visible: true });
// `expo serve` only answers `/`: push the path into the running app, as follow.mjs does.
const open = (page, path) =>
  page.evaluate((p) => {
    window.history.pushState({}, '', p);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }, path);

async function checkIn(venue) {
  await b.getByLabel('check-in').click();
  await b.getByTestId('venue-search').fill(venue);
  await b.getByText(venue, { exact: true }).click();
  await visible(b, 'disparar').click();
  await visible(b, 'vale').waitFor({ timeout: 30_000 });
  await visible(b, 'vale').click();
  await visible(b, 'luego').click({ timeout: 60_000 });
  await b.getByTestId('tab-index').waitFor();
}

try {
  tearDown();
  await signIn(b, APP_URL, 'noche@previa.test');
  await checkIn(OPEN);
  await checkIn(SECRET);
  await checkIn(LAST);
  const night = sql(`select id from public.nights where user_id = '${NOCTAMBULA}'`);
  await open(b, `/night/${night}`);
  await text(b, `${OPEN} → ${SECRET} → ${LAST}`).waitFor();
  if (await visible(b, 'guardar ruta').count()) throw new Error('the owner is offered to save her own route');
  await shot(b, '1-noche-de-noctambula-entera');

  await signIn(a, APP_URL);
  await open(a, `/night/${night}`);
  await text(a, `${OPEN} → ${LAST}`).waitFor();
  await text(a, `2 · ${LAST}`).waitFor();
  if (await a.getByText(SECRET).count()) throw new Error('prueba sees the secret stop on the night');
  await shot(a, '2-noche-ajena');
  await visible(a, 'guardar ruta').click();
  await text(a, 'ruta guardada en tus listas').waitFor();
  await shot(a, '3-ruta-guardada');
  const saved = sql(`select count(*) from public.route_saves where user_id = '${PRUEBA}' and night_id = '${night}'`);
  if (saved !== '1') throw new Error(`expected one route_saves row, found ${saved}`);

  await open(a, '/');
  await a.getByTestId('tab-listas').click();
  await text(a, 'rutas guardadas').waitFor();
  const row = a.getByRole('link', { name: /^ruta de @noctambula, / });
  await row.getByText(`${OPEN} → ${LAST}`, { exact: true }).waitFor();
  if (await a.getByText(SECRET).count()) throw new Error('prueba sees the secret stop in listas');
  await shot(a, '4-listas-con-ruta');

  await row.click();
  await text(a, `2 · ${LAST}`).waitFor();
  if (await a.getByText(SECRET).count()) throw new Error('prueba sees the secret stop on the saved route');
  await shot(a, '5-ruta-abierta-desde-listas');
  await visible(a, 'quitar de tus rutas').click();
  await visible(a, 'guardar ruta').waitFor();
  const left = sql(`select count(*) from public.route_saves where user_id = '${PRUEBA}'`);
  if (left !== '0') throw new Error(`expected the save to be gone, found ${left}`);
  await text(a, 'atrás').click();
  await text(a, 'guarda la ruta de una noche ajena y la tendrás aquí.').waitFor();
  await shot(a, '6-ruta-quitada');
} catch (error) {
  await shot(a, 'failure-a');
  await shot(b, 'failure-b');
  throw error;
} finally {
  await browser.close();
  tearDown();
}
