// The diary: noctambula and prueba follow each other, prueba checks in at two venues, then opens
// the night from `tú`, sees the route with an hour on each photo, names noctambula as company,
// has a filtered review rejected, saves a clean one, and finds it all in the diary.
// Run through verify.sh with a fresh seed.
import { chromium } from 'playwright';
import { signIn } from './sign-in.mjs';

const { APP_URL, OUT } = process.env;

const browser = await chromium.launch({
  args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
});
const newPage = async () =>
  (
    await browser.newContext({ locale: 'es-ES', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, permissions: ['camera'] })
  ).newPage();
// `expo serve` only answers `/`: push the path into the running app, as follow.mjs does.
const open = (page, path) =>
  page.evaluate((p) => {
    window.history.pushState({}, '', p);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }, path);
async function follow(page, handle) {
  await open(page, `/u/${handle}`);
  await page.getByText(`@${handle}`, { exact: true }).waitFor();
  await page.getByTestId('follow-button').click();
  await page.getByText('dejar de seguir', { exact: true }).waitFor();
}

const friend = await newPage();
const page = await newPage();
const shot = (name) => page.screenshot({ path: `${OUT}/${name}.png` });
const text = (t) => page.getByText(t, { exact: true }).filter({ visible: true });
const visible = (name) => page.getByRole('button', { name, exact: true }).filter({ visible: true });

async function checkIn(venue) {
  await page.getByLabel('check-in').click();
  await page.getByTestId('venue-search').waitFor();
  await page.getByText(venue, { exact: true }).click();
  await visible('disparar').click();
  await visible('vale').waitFor({ timeout: 30_000 });
  await visible('vale').click();
  await visible('luego').click({ timeout: 60_000 });
  await page.getByTestId('tab-index').waitFor();
}

try {
  await signIn(friend, APP_URL, 'noche@previa.test');
  await follow(friend, 'prueba');

  await signIn(page, APP_URL);
  await follow(page, 'noctambula');
  await open(page, '/');
  await page.getByTestId('tab-index').waitFor();
  await checkIn('La Polilla Insomne');
  await checkIn('Sótano Nueve');

  await page.getByTestId('tab-tu').click();
  await text('tus noches').waitFor();
  await text('La Polilla Insomne → Sótano Nueve').waitFor();
  await shot('1-diario');

  await page.getByRole('link', { name: /^noche del / }).click();
  await page.getByLabel('foto en La Polilla Insomne').waitFor();
  await page.getByLabel('foto en Sótano Nueve').waitFor();
  await text('1 · La Polilla Insomne').waitFor();
  await text('2 · Sótano Nueve').waitFor();
  await page.getByText(/^\d\d:\d\d$/).nth(1).waitFor();
  await shot('2-noche');

  const named = page.waitForResponse((r) => r.url().includes('/rest/v1/night_companions') && r.ok());
  await page.getByRole('checkbox', { name: '@noctambula' }).click();
  await named;

  await page.getByTestId('night-review').fill('un kani en la puerta');
  await visible('guardar reseña').click();
  await text('la reseña no pasa el filtro. sin etiquetas ni insultos.').waitFor();
  await shot('3-filtro');
  await page.getByTestId('night-review').fill('de la polilla al sótano sin mirar el reloj');
  await visible('guardar reseña').click();
  await text('reseña guardada').waitFor();
  await shot('4-noche-completa');

  await text('atrás').click();
  await text('con @noctambula').waitFor();
  await text('de la polilla al sótano sin mirar el reloj').waitFor();
  await shot('5-diario-completo');
} catch (error) {
  await page.screenshot({ path: `${OUT}/failure.png` });
  await friend.screenshot({ path: `${OUT}/failure-friend.png` });
  throw error;
} finally {
  await browser.close();
}
