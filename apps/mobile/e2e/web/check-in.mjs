// Web twin of check-in.yaml, through to the upload: two check-ins in one night become stops 1 and 2,
// and the second one's responses are lost on the way back (the server gets each call), so the
// app shows the failure and a retry lands on the same stop. Chromium's fake camera stands in for
// the lens. Run through verify.sh; it checks the rows in Postgres after.
import { chromium } from 'playwright';
import { signIn } from './sign-in.mjs';

const { APP_URL, OUT } = process.env;

const browser = await chromium.launch({
  args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
});
const context = await browser.newContext({ locale: 'es-ES',
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  permissions: ['camera'],
});
const page = await context.newPage();
const shot = (name) => page.screenshot({ path: `${OUT}/${name}.png` });
const visible = (name) => page.getByRole('button', { name, exact: true }).filter({ visible: true });

async function shootAt(venue) {
  await page.getByLabel('check-in').click();
  await page.getByTestId('venue-search').waitFor();
  await page.getByText(venue, { exact: true }).click();
  await visible('disparar').click();
  await visible('vale').waitFor({ timeout: 30_000 });
}

try {
  await signIn(page, APP_URL);

  await shootAt('La Polilla Insomne');
  await shot('1-revision');
  await visible('vale').click();
  await page.getByText('parada 1 de la noche').waitFor();
  await shot('2-parada-1');
  await visible('luego').click();
  await page.getByTestId('tab-index').waitFor();

  await shootAt('Sótano Nueve');
  // Each call reaches the server, then its response is dropped, like a signal cut on the way back.
  let lost = 0;
  await page.route('**/rest/v1/rpc/check_in', async (route) => {
    await route.fetch();
    lost += 1;
    await route.abort('internetdisconnected');
  });
  await visible('vale').click();
  await page.getByText('no se ha subido. las fotos siguen aquí.').waitFor({ timeout: 60_000 });
  await shot('3-sin-respuesta');
  if (lost < 2) throw new Error(`expected the automatic retries to reach the server, got ${lost} calls`);
  await page.unroute('**/rest/v1/rpc/check_in');
  await visible('reintentar').click();
  await page.getByText('parada 2 de la noche').waitFor();
  await shot('4-parada-2');
  console.log(`responses lost before the manual retry: ${lost}`);
} catch (error) {
  await page.screenshot({ path: `${OUT}/failure.png` });
  throw error;
} finally {
  await browser.close();
}
