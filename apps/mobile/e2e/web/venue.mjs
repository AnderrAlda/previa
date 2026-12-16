// Web flow for the venue page: a followers venue is locked for prueba until they follow noctambula,
// then opens from the profile with its lock and audience note. prueba then checks in at the public
// Terraza Luciérnaga, rates it, and its page shows score, vibe, the photo and the review.
// Unfollows at the end so the seed is as it was. Chromium's fake camera stands in for the lens.
// Run through verify.sh.
import { chromium } from 'playwright';
import { signIn } from './sign-in.mjs';

const { APP_URL, OUT } = process.env;
const TERRAZA = 'b0000000-0000-0000-0000-0000000000a1';
const RINCON = 'b0000000-0000-0000-0000-0000000000a2';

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
// `expo serve` of the single-page export only answers `/`: push the URL into the running app instead.
const open = (path) =>
  page.evaluate((to) => {
    window.history.pushState({}, '', to);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }, path);
const visible = (name) => page.getByRole('button', { name, exact: true }).filter({ visible: true });
const chip = (name) =>
  page
    .locator('[role="radio"], [role="checkbox"]')
    .filter({ hasText: new RegExp(`^${name}$`) })
    .filter({ visible: true });
const text = (value) => page.getByText(value, { exact: true }).filter({ visible: true });

try {
  await signIn(page, APP_URL);

  await open(`/venue/${RINCON}`);
  await text('este sitio es secreto o no existe.').waitFor();
  await shot('1-secreto-sin-acceso');

  await open('/u/noctambula');
  await page.getByTestId('follow-button').click();
  await text('dejar de seguir').waitFor();
  await text('Rincón del Murciélago').click();
  await text('aún sin notas').waitFor();
  await text('coctelería').waitFor();
  await text('solo seguidores').last().waitFor();
  await shot('2-seguidor');

  await open('/');
  await page.getByLabel('check-in').click();
  await page.getByTestId('venue-search').waitFor();
  await page.getByText('Terraza Luciérnaga', { exact: true }).click();
  await visible('disparar').click();
  await visible('vale').waitFor({ timeout: 30_000 });
  await visible('vale').click();
  await visible('puntuar').click();
  await text('¿qué tal estuvo?').waitFor();
  await chip('9').click();
  await chip('techno').click();
  await chip('house').click();
  await chip('indie').click();
  await chip('22-25').click();
  await page.getByTestId('price-copa').fill('8,50');
  await page.getByTestId('price-caña').fill('3');
  await page.getByTestId('price-entrada').fill('0');
  await chip('informal').click();
  await chip('cola').click();
  await chip('1h').nth(0).click();
  await chip('5h').nth(1).click();
  await chip('para bailar').click();
  await page.getByTestId('review').fill('vinilo bueno y buen rollo');
  await visible('guardar').click();
  await text('nota guardada').waitFor();
  await visible('listo').click();
  await page.getByTestId('tab-index').waitFor();

  await open(`/venue/${TERRAZA}`);
  await text('Terraza Luciérnaga').waitFor();
  await text('bar').waitFor();
  // The vibe reads as tags, meters and price tiles; each block carries one spoken label.
  await page.getByLabel('nota 9 de 10, 1 nota', { exact: true }).waitFor();
  for (const tag of ['techno', 'house', 'indie', 'para bailar']) await text(tag).waitFor();
  for (const price of ['copa 8,50 €', 'caña 3 €', 'entrada gratis']) {
    await page.getByLabel(price, { exact: true }).waitFor();
  }
  await text('vinilo bueno y buen rollo').waitFor();
  await text('9/10 · @prueba').waitFor();
  await page.waitForFunction(() => {
    const imgs = [...document.querySelectorAll('img')].filter((i) => i.src.includes('/object/sign/'));
    return imgs.length >= 2 && imgs.every((i) => i.complete && i.naturalWidth > 0);
  });
  await shot('3-terraza');

  await open('/u/noctambula');
  await page.getByTestId('follow-button').click();
  await text('seguir').waitFor();
} catch (error) {
  await page.screenshot({ path: `${OUT}/failure.png` });
  throw error;
} finally {
  await browser.close();
}
