// Web twin of ../follow.yaml: another user's profile by URL, follow unlocks their followers venue,
// the chosen venue never shows, unfollow hides it again, and an unknown handle says so.
// Run through verify.sh.
import { chromium } from 'playwright';
import { signIn } from './sign-in.mjs';

const { APP_URL, OUT } = process.env;

const browser = await chromium.launch();
const context = await browser.newContext({ locale: 'es-ES', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const page = await context.newPage();
const shot = (name) => page.screenshot({ path: `${OUT}/${name}.png` });
// `expo serve` of the single-page export only answers `/`, so a cold load of /u/<handle> is a 404.
// Push the URL into the running app instead, the way a link opened in an app that is already up lands.
const openProfile = (handle) =>
  page.evaluate((path) => {
    window.history.pushState({}, '', path);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }, `/u/${handle}`);
const hidden = (text) => page.getByText(text, { exact: true }).waitFor({ state: 'hidden' });
try {
  await signIn(page, APP_URL);
  await openProfile('noctambula');
  await page.getByText('@noctambula', { exact: true }).waitFor();
  await page.getByText('Terraza Luciérnaga', { exact: true }).waitFor();
  await page.getByText('Para empezar la noche', { exact: true }).waitFor();
  await hidden('Rincón del Murciélago');
  await hidden('Después de las tres');
  await page.getByText('0 seguidores · 0 siguiendo', { exact: true }).waitFor();
  await shot('1-publico');

  await page.getByTestId('follow-button').click();
  await page.getByText('dejar de seguir', { exact: true }).waitFor();
  await page.getByText('Rincón del Murciélago', { exact: true }).waitFor();
  await page.getByText('Después de las tres', { exact: true }).waitFor();
  await page.getByText('solo seguidores', { exact: true }).first().waitFor();
  await page.getByText('1 seguidor · 0 siguiendo', { exact: true }).waitFor();
  await hidden('Trastero Sin Nombre');
  await shot('2-siguiendo');

  await page.getByTestId('follow-button').click();
  await page.getByText('seguir', { exact: true }).waitFor();
  await hidden('Rincón del Murciélago');
  await hidden('Después de las tres');
  await page.getByText('0 seguidores · 0 siguiendo', { exact: true }).waitFor();
  await shot('3-sin-seguir');

  await openProfile('nadie_aqui');
  await page.getByText('no hay nadie con ese nombre.', { exact: true }).waitFor();
  await shot('4-no-existe');
} catch (error) {
  await page.screenshot({ path: `${OUT}/failure.png` });
  throw error;
} finally {
  await browser.close();
}
