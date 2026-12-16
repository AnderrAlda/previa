// Activity (#78): rumbera reads what was waiting, then prueba reacts to and comments on her
// public night from the seed; within seconds, with no reload, rumbera's bell gets its dot and
// the activity screen says who did what. She also turns activity pushes off in settings.
// Two browser contexts, one per user. Run through verify.sh with a fresh seed (APP_URL, OUT).
import { chromium } from 'playwright';
import { signIn } from './sign-in.mjs';

const { APP_URL, OUT } = process.env;
const NIGHT = '/night/c0000000-0000-0000-0000-0000000000a1';
const COMMENT = 'esa ruta me la apunto';

const browser = await chromium.launch();
const viewport = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 };
const guest = await (await browser.newContext({ ...viewport, locale: 'es-ES' })).newPage();
const owner = await (await browser.newContext({ ...viewport, locale: 'es-ES' })).newPage();
// `expo serve` only answers `/`: push the path into the running app, as a link opened in the app lands.
const go = (p, path) =>
  p.evaluate((to) => {
    window.history.pushState({}, '', to);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }, path);
const visible = (locator) => locator.filter({ visible: true }).first();
const bell = (p, label) => visible(p.getByRole('button', { name: label, exact: true }));
const sent = (p, path, method) =>
  p.waitForResponse((r) => r.url().includes(path) && r.request().method() === method);

try {
  await signIn(owner, APP_URL, 'rumbera@previa.test');
  // Whatever the seed left unread is read once she opens activity.
  await bell(owner, /^actividad/).click();
  await owner.waitForURL('**/activity');
  await visible(owner.getByText('actividad', { exact: true })).waitFor();
  await owner.getByRole('button', { name: 'atrás' }).last().click();
  await bell(owner, 'actividad').waitFor();
  await owner.screenshot({ path: `${OUT}/1-sin-novedades.png` });

  await signIn(guest, APP_URL);
  await go(guest, NIGHT);
  const reacted = sent(guest, '/night_reactions', 'POST');
  await guest.getByRole('radio', { name: '🔥 fuego' }).click();
  if (!(await reacted).ok()) throw new Error('reacting failed');
  await guest.getByLabel('escribe un comentario').fill(COMMENT);
  const commented = sent(guest, '/night_comments', 'POST');
  await guest.getByRole('button', { name: 'comentar' }).click();
  if (!(await commented).ok()) throw new Error('commenting failed');
  const actedAt = Date.now();

  // No reload: the bell picks it up on its own.
  await bell(owner, 'actividad, hay cosas nuevas').waitFor({ timeout: 20_000 });
  const seconds = Math.round((Date.now() - actedAt) / 1000);
  console.log(`rumbera saw the dot ${seconds}s after prueba acted`);
  await owner.screenshot({ path: `${OUT}/2-punto-de-novedades.png` });

  await bell(owner, 'actividad, hay cosas nuevas').click();
  await owner.waitForURL('**/activity');
  await visible(owner.getByRole('button', { name: `@prueba, comentó tu noche: «${COMMENT}»` })).waitFor();
  await visible(owner.getByRole('button', { name: '@prueba, reaccionó 🔥 fuego a tu noche.' })).waitFor();
  await visible(owner.getByText('2 cosas nuevas', { exact: true })).waitFor();
  await owner.screenshot({ path: `${OUT}/3-actividad.png` });

  // Opening it read everything: back on the feed, no dot.
  await owner.getByRole('button', { name: 'atrás' }).last().click();
  await bell(owner, 'actividad').waitFor();

  // The comment row leads to the night.
  await bell(owner, 'actividad').click();
  await visible(owner.getByRole('button', { name: `@prueba, comentó tu noche: «${COMMENT}»` })).click();
  await owner.waitForURL(`**${NIGHT}`);

  await go(owner, '/settings');
  const toggle = visible(owner.getByTestId('activity-push-switch'));
  await toggle.waitFor();
  const saved = sent(owner, '/push_settings', 'POST');
  await toggle.click();
  if (!(await saved).ok()) throw new Error('turning activity pushes off failed');
  await owner.screenshot({ path: `${OUT}/4-ajuste-avisos.png` });
} catch (error) {
  await guest.screenshot({ path: `${OUT}/failure-guest.png` });
  await owner.screenshot({ path: `${OUT}/failure-owner.png` });
  throw error;
} finally {
  await browser.close();
}
