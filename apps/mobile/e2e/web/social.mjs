// Reactions and comments (#77): prueba opens rumbera's public night from the seed, reacts, has a
// filtered comment refused and posts a clean one; rumbera opens her night, sees who reacted and
// what was said (no counts), and removes the comment; prueba takes the reaction back. Two browser contexts, one per user.
// Run through verify.sh with a fresh seed, which sets APP_URL, MAIL_URL and OUT.
import { chromium } from 'playwright';
import { signIn } from './sign-in.mjs';

const { APP_URL, OUT } = process.env;
const NIGHT = '/night/c0000000-0000-0000-0000-0000000000a1';
const COMMENT = 'qué ruta más buena, la próxima me apunto';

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
const text = (p, t) => p.getByText(t, { exact: true }).filter({ visible: true });
const shot = async (p, name) => {
  await p.getByRole('heading', { name: 'comentarios' }).last().scrollIntoViewIfNeeded();
  await p.screenshot({ path: `${OUT}/${name}.png` });
};
const posted = (p, table, method) =>
  p.waitForResponse((r) => r.url().includes(`/${table}`) && r.request().method() === method);

try {
  await signIn(guest, APP_URL);
  await go(guest, NIGHT);
  await text(guest, 'nadie más ha reaccionado').waitFor();
  const reacted = posted(guest, 'night_reactions', 'POST');
  await guest.getByRole('radio', { name: '🔥 fuego' }).click();
  if (!(await reacted).ok()) throw new Error('reacting failed');
  await guest.getByRole('radio', { name: '🔥 fuego', checked: true }).waitFor();

  const box = guest.getByLabel('escribe un comentario');
  await box.fill('vaya sitio de choni');
  await guest.getByRole('button', { name: 'comentar' }).click();
  await text(guest, 'el comentario no pasa el filtro. sin etiquetas ni insultos.').waitFor();
  await box.fill(COMMENT);
  await guest.getByRole('button', { name: 'comentar' }).click();
  await text(guest, COMMENT).waitFor();
  await text(guest, '@prueba').waitFor();
  await shot(guest, '1-reacciona-y-comenta');

  await signIn(owner, APP_URL, 'rumbera@previa.test');
  await go(owner, NIGHT);
  await owner.getByRole('link', { name: '@prueba reaccionó fuego' }).waitFor();
  await text(owner, COMMENT).waitFor();
  // Her own night: no picker to react to herself, and never a count.
  if ((await owner.getByRole('radio', { name: '🔥 fuego' }).count()) !== 0) throw new Error('owner got a picker');
  if (await owner.getByText(/\b1 reacci/).count()) throw new Error('a count is showing');
  await shot(owner, '2-la-autora-lo-ve');

  const removed = posted(owner, 'night_comments', 'DELETE');
  await owner.getByRole('button', { name: 'borrar comentario de @prueba' }).click();
  if (!(await removed).ok()) throw new Error('removing the comment failed');
  await text(owner, 'sin comentarios').waitFor();
  await shot(owner, '3-la-autora-lo-borra');

  // Tapping your reaction again takes it back.
  const undone = posted(guest, 'night_reactions', 'DELETE');
  await guest.getByRole('radio', { name: '🔥 fuego' }).click();
  if (!(await undone).ok()) throw new Error('taking the reaction back failed');
  await guest.getByRole('radio', { name: '🔥 fuego', checked: false }).waitFor();
} catch (error) {
  await guest.screenshot({ path: `${OUT}/failure-guest.png` });
  await owner.screenshot({ path: `${OUT}/failure-owner.png` });
  throw error;
} finally {
  await browser.close();
}
