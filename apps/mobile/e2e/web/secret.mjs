// The v1 criterion "encontrar un sitio secreto": a brand-new user opens noctambula's link, sees the
// padlocks, follows and watches the followers venue and list unlock. Then noctambula adds them to
// "tu gente" in ajustes and the chosen venue opens too. Two browser contexts, one per user.
// Run through verify.sh, which sets APP_URL, MAIL_URL and OUT.
import { chromium } from 'playwright';
import { enterCode, onboard, signIn } from './sign-in.mjs';

const { APP_URL, OUT } = process.env;
const stamp = Date.now().toString(36);
const username = `nuevo_${stamp}`;

const browser = await chromium.launch();
const viewport = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 };
const page = await (await browser.newContext({ ...viewport, locale: 'es-ES' })).newPage();
const owner = await (await browser.newContext({ ...viewport, locale: 'es-ES' })).newPage();
const shot = (p, name) => p.screenshot({ path: `${OUT}/${name}.png` });
// `expo serve` only answers `/`: push the path into the running app, as a link opened in the app lands.
const go = (p, path) =>
  p.evaluate((to) => {
    window.history.pushState({}, '', to);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }, path);
const text = (p, t) => p.getByText(t, { exact: true });
try {
  await enterCode(page, APP_URL, `nuevo-${stamp}@previa.test`);
  await onboard(page, { username, name: 'Nueva' });

  await go(page, '/u/noctambula');
  await text(page, '@noctambula').waitFor();
  await text(page, 'Terraza Luciérnaga').waitFor();
  // No photo of it in the seed: the row's thumbnail is the venue's initial on a film frame.
  const thumb = page.getByRole('button').filter({ hasText: 'Terraza Luciérnaga' }).getByTestId('venue-thumb-initial');
  if ((await thumb.textContent()) !== 'T') throw new Error('Terraza Luciérnaga thumbnail should be "T"');
  await text(page, '1 sitio secreto. síguele para verlo. y 1 más que solo enseña a su gente.').waitFor();
  await text(page, '1 lista secreta. síguele para verla.').waitFor();
  for (const name of ['Rincón del Murciélago', 'Trastero Sin Nombre', 'Después de las tres']) {
    await text(page, name).waitFor({ state: 'hidden' });
  }
  await shot(page, '1-candados');

  await page.getByTestId('follow-button').click();
  await text(page, 'Rincón del Murciélago').waitFor();
  await text(page, 'Después de las tres').waitFor();
  await text(page, '1 sitio que solo enseña a su gente.').waitFor();
  await page.getByTestId('locked-lists').waitFor({ state: 'detached' });
  await text(page, 'Trastero Sin Nombre').waitFor({ state: 'hidden' });
  await shot(page, '2-desbloqueado');
  await text(page, 'Después de las tres').click();
  await page.waitForURL(/\/lists\//);
  await shot(page, '3-lista-secreta');

  await signIn(owner, APP_URL, 'noche@previa.test');
  await go(owner, '/settings');
  await owner.getByTestId('audience-link').click();
  await owner.getByRole('heading', { name: 'tu gente' }).waitFor();
  await owner.getByTestId(`audience-${username}`).waitFor();
  const saved = owner.waitForResponse((r) => r.url().includes('/audience_members') && r.request().method() === 'POST');
  await owner.getByTestId(`audience-${username}`).click();
  if (!(await saved).ok()) throw new Error('adding to the audience failed');
  await shot(owner, '4-tu-gente');

  // Queries never go stale on their own (staleTime Infinity): a fresh launch shows the new audience.
  await page.goto(APP_URL);
  await page.getByTestId('tab-index').waitFor();
  await go(page, '/u/noctambula');
  await text(page, 'Trastero Sin Nombre').waitFor();
  await page.getByTestId('locked-venues').waitFor({ state: 'detached' });
  await shot(page, '5-elegida');
} catch (error) {
  await page.screenshot({ path: `${OUT}/failure.png` });
  await owner.screenshot({ path: `${OUT}/failure-owner.png` });
  throw error;
} finally {
  await browser.close();
}
