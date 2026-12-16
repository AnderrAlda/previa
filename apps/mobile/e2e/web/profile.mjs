// Someone else's profile shows their nights (#100): a new user opens vecina, a stranger with twenty public
// nights, and sees her numbers, her badges and the grid of her nights; noctambula, with no nights,
// says so instead of leaving a blank. Run through verify.sh, which sets APP_URL and OUT.
import { chromium } from 'playwright';
import { enterCode, onboard } from './sign-in.mjs';

const { APP_URL, OUT } = process.env;
const stamp = Date.now().toString(36);

const browser = await chromium.launch();
const page = await (await browser.newContext({ locale: 'es-ES', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })).newPage();
// `expo serve` only answers `/`: push the path into the running app, as a link opened in the app lands.
const go = (path) =>
  page.evaluate((to) => {
    window.history.pushState({}, '', to);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }, path);
const text = (t) => page.getByText(t, { exact: true });
try {
  await enterCode(page, APP_URL, `perfil-${stamp}@previa.test`);
  await onboard(page, { username: `perfil_${stamp}`, name: 'Perfil' });

  await go('/u/vecina');
  await text('@vecina').waitFor();
  await text('sus números').waitFor();
  await page.getByLabel('noches: 20', { exact: true }).waitFor();
  await page.getByLabel('sitios distintos: 2', { exact: true }).waitFor();
  await text('cerraste 10 discotecas').waitFor();
  const tiles = page.getByRole('link', { name: /^noche del / });
  await tiles.nth(19).waitFor();
  if ((await tiles.count()) !== 20) throw new Error(`expected 20 nights, got ${await tiles.count()}`);
  await text('Vermut y Vinilo → Sótano Nueve').first().waitFor();
  await page.screenshot({ path: `${OUT}/1-perfil-ajeno.png` });

  await tiles.first().click();
  await page.waitForURL(/\/night\//);
  await page.screenshot({ path: `${OUT}/2-su-noche.png` });

  await go('/u/noctambula');
  await text('@noctambula').waitFor();
  await text('todavía no hay noches a la vista.').waitFor();
  await text('sus números').waitFor({ state: 'hidden' });
  await page.screenshot({ path: `${OUT}/3-sin-noches.png` });
} catch (error) {
  await page.screenshot({ path: `${OUT}/failure.png` });
  throw error;
} finally {
  await browser.close();
}
