// Web flow for ratings: prueba checks in at a seed venue, taps `puntuar`, tries to save an empty
// form (the missing fields are named), fills everything, hits the content filter with a starter-list
// term in the review, fixes it and saves. Logs the ms from opening the form to `nota guardada`.
// Chromium's fake camera stands in for the lens. Run through verify.sh; it checks the rows in Postgres after.
import { chromium } from 'playwright';
import { signIn } from './sign-in.mjs';

const { APP_URL, OUT } = process.env;
const VENUE = 'La Polilla Insomne';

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
const chip = (name) =>
  page
    .locator('[role="radio"], [role="checkbox"]')
    .filter({ hasText: new RegExp(`^${name}$`) })
    .filter({ visible: true });
const text = (value) => page.getByText(value, { exact: true }).filter({ visible: true });

try {
  await signIn(page, APP_URL);

  await page.getByLabel('check-in').click();
  await page.getByTestId('venue-search').waitFor();
  await page.getByText(VENUE, { exact: true }).click();
  await visible('disparar').click();
  await visible('vale').waitFor({ timeout: 30_000 });
  await visible('vale').click();
  await page.getByText('parada 1 de la noche').waitFor();
  await shot('1-parada');

  await visible('puntuar').click();
  await text('¿qué tal estuvo?').waitFor();
  const opened = Date.now();
  await shot('2-formulario-vacio');

  await visible('guardar').click();
  await text('falta: nota, música, edad, copa, caña, entrada, vestimenta, puerta, se llena, se vacía, ambiente').waitFor();
  await shot('3-faltan-campos');

  await chip('9').click();
  await chip('techno').click();
  await chip('house').click();
  await chip('indie').click();
  await chip('rock').click();
  await text('3/3').waitFor();
  if ((await chip('rock').getAttribute('aria-checked')) === 'true') throw new Error('4th genre was selected');
  await chip('22-25').click();
  await page.getByTestId('price-copa').fill('8,50');
  await page.getByTestId('price-caña').fill('3');
  await page.getByTestId('price-entrada').fill('0');
  await chip('informal').click();
  await chip('cola').click();
  await chip('1h').nth(0).click();
  await chip('5h').nth(1).click();
  await chip('para bailar').click();
  await page.getByTestId('review').fill('un kani en la puerta');
  await shot('4-relleno');

  await visible('guardar').click();
  await text('la reseña no pasa el filtro. sin etiquetas ni insultos.').waitFor();
  await shot('5-filtro');

  await page.getByTestId('review').fill('vinilo bueno y buen rollo');
  await text('la reseña no pasa el filtro. sin etiquetas ni insultos.').waitFor({ state: 'detached' });
  await visible('guardar').click();
  await text('nota guardada').waitFor();
  console.log(`form open to nota guardada: ${Date.now() - opened} ms (includes typing and the filter retry)`);
  await shot('6-guardada');
  await visible('listo').click();
  await page.getByTestId('tab-index').waitFor();
} catch (error) {
  await page.screenshot({ path: `${OUT}/failure.png` });
  throw error;
} finally {
  await browser.close();
}
