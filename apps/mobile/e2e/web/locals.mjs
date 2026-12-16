// Web flow for locales con insignia: the seed's `vecina` has 20 nights out in Madrid. She checks in at
// Terraza Luciérnaga and reviews it; her review carries the `local` badge and her profile says
// `local de madrid`. Then prueba, who does not follow her, sees the same badge on the venue page and
// on u/vecina, and none on his own profile. Chromium's fake camera stands in for the lens.
// Run through verify.sh.
import { chromium } from 'playwright';
import { signIn } from './sign-in.mjs';

const { APP_URL, OUT } = process.env;
const TERRAZA = 'b0000000-0000-0000-0000-0000000000a1';
const REVIEW = 'la de siempre, nunca falla';

const browser = await chromium.launch({
  args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
});

async function session(email) {
  const context = await browser.newContext({ locale: 'es-ES',
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    permissions: ['camera'],
  });
  const page = await context.newPage();
  await signIn(page, APP_URL, email);
  return {
    page,
    shot: (name) => page.screenshot({ path: `${OUT}/${name}.png` }),
    // `expo serve` of the single-page export only answers `/`: push the URL into the running app instead.
    open: (path) =>
      page.evaluate((to) => {
        window.history.pushState({}, '', to);
        window.dispatchEvent(new PopStateEvent('popstate'));
      }, path),
    visible: (name) => page.getByRole('button', { name, exact: true }).filter({ visible: true }),
    chip: (name) =>
      page
        .locator('[role="radio"], [role="checkbox"]')
        .filter({ hasText: new RegExp(`^${name}$`) })
        .filter({ visible: true }),
    text: (value) => page.getByText(value, { exact: true }).filter({ visible: true }),
  };
}

// The badge next to `byline` in the review list.
const badgeBy = (s, byline) => s.text(byline).locator('xpath=..').getByTestId('local-badge');

let current;
try {
  const vecina = (current = await session('vecina@previa.test'));
  const { page, visible, chip, text, open } = vecina;
  await page.getByLabel('check-in').click();
  await page.getByTestId('venue-search').waitFor();
  await page.getByText('Terraza Luciérnaga', { exact: true }).click();
  await visible('disparar').click();
  await visible('vale').waitFor({ timeout: 30_000 });
  await visible('vale').click();
  await visible('puntuar').click();
  await text('¿qué tal estuvo?').waitFor();
  await chip('10').click();
  await chip('indie').click();
  await chip('26-30').click();
  await page.getByTestId('price-copa').fill('7');
  await page.getByTestId('price-caña').fill('2,50');
  await page.getByTestId('price-entrada').fill('0');
  await chip('informal').click();
  await chip('se entra sin más').click();
  await chip('1h').nth(0).click();
  await chip('5h').nth(1).click();
  await chip('para hablar').click();
  await page.getByTestId('review').fill(REVIEW);
  await visible('guardar').click();
  await text('nota guardada').waitFor();
  await visible('listo').click();
  await page.getByTestId('tab-index').waitFor();

  await open(`/venue/${TERRAZA}`);
  await text(REVIEW).waitFor();
  await badgeBy(vecina, '10/10 · @vecina').waitFor();
  await vecina.shot('1-resena-local-vecina');

  await open('/');
  await page.getByTestId('tab-tu').click();
  await text('local de madrid').waitFor();
  await vecina.shot('2-tu-local');

  const prueba = (current = await session('prueba@previa.test'));
  await prueba.open(`/venue/${TERRAZA}`);
  await prueba.text(REVIEW).waitFor();
  await badgeBy(prueba, '10/10 · @vecina').waitFor();
  await prueba.page.getByText(REVIEW).scrollIntoViewIfNeeded();
  await prueba.shot('3-resena-local-desde-prueba');

  await prueba.open('/u/vecina');
  await prueba.text('@vecina').waitFor();
  await prueba.text('local de madrid').waitFor();
  await prueba.shot('4-perfil-vecina');

  await prueba.open('/');
  await prueba.page.getByTestId('tab-tu').click();
  await prueba.text('@prueba').waitFor();
  await prueba.page.waitForLoadState('networkidle');
  if ((await prueba.page.getByTestId('local-badge').filter({ visible: true }).count()) !== 0) {
    throw new Error('prueba has no 20 nights out but shows a local badge');
  }
  await prueba.shot('5-tu-sin-insignia');
} catch (error) {
  await current?.page.screenshot({ path: `${OUT}/failure.png` });
  throw error;
} finally {
  await browser.close();
}
