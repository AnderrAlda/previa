// Web flow for lists: prueba creates "sitios sin reguetón" with three venues and notes, reorders it,
// and noctambula (who does not follow prueba) finds it in the lists tab and reads it according to its
// visibility. Ends by deleting the list, so the seed is as it was and the flow can run twice. Run through verify.sh.
import { chromium } from 'playwright';
import { signIn } from './sign-in.mjs';

const { APP_URL, OUT } = process.env;
const TITLE = 'sitios sin reguetón';
const VENUES = [
  ['La Polilla Insomne', 'vinilo y nadie grita'],
  ['Vermut y Vinilo', 'vermut a granel'],
  ['Sótano Nueve', 'se baila sin reguetón'],
];

const browser = await chromium.launch();
const context = await browser.newContext({ locale: 'es-ES', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const page = await context.newPage();
const shot = (name) => page.screenshot({ path: `${OUT}/${name}.png` });
// Screens below the open one stay in the DOM, hidden, so every lookup asks for the visible one.
const text = (value) => page.getByText(value, { exact: true }).filter({ visible: true });
const button = (name) => page.getByRole('button', { name, exact: true }).filter({ visible: true });
// `expo serve` of the single-page export only answers `/`: push the path into the running app.
const open = (path) =>
  page.evaluate((to) => {
    window.history.pushState({}, '', to);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }, path);
const hidden = (value) => text(value).waitFor({ state: 'hidden' });
const ownerOrder = async () =>
  (await page.locator('[aria-label^="subir "]:visible').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label').slice(6))));
async function readerOrder() {
  const found = [];
  for (const [name] of VENUES) found.push([name, (await text(name).boundingBox()).y]);
  return found.sort((a, b) => a[1] - b[1]).map(([name]) => name);
}
const expectOrder = (got, want) => {
  if (got.join('|') !== want.join('|')) throw new Error(`order ${got.join(', ')} is not ${want.join(', ')}`);
};
async function signOutAndIn(email) {
  await open('/tu');
  await page.getByTestId('tab-tu').click();
  await text('cerrar sesión').click();
  // Signing out is async: navigating before it lands keeps the old session.
  await text('ya tengo cuenta').waitFor();
  await signIn(page, APP_URL, email);
}

try {
  await signIn(page, APP_URL);
  await page.getByTestId('tab-listas').click();
  await page.getByText('la tuya aún está vacía').filter({ visible: true }).waitFor();
  await shot('1-sin-listas');

  await button('nueva lista').click();
  await page.getByTestId('list-title').fill(TITLE);
  await page.getByTestId('list-description').fill('para salir sin que te revienten los oídos');
  await shot('2-nueva');
  await button('crear lista').click();
  await text(TITLE).waitFor();
  await text('aún no hay sitios. añade el primero.').waitFor();
  const listId = page.url().match(/\/lists\/([0-9a-f-]{36})/)[1];

  for (const [name, note] of VENUES) {
    await button('añadir sitio').click();
    await page.getByTestId('venue-search').fill(name);
    await page.getByRole('button', { name: new RegExp(name) }).filter({ visible: true }).click();
    await page.getByTestId('item-note').fill(note);
    if (name === VENUES[0][0]) await shot('3-anadir');
    await button('añadir').click();
    await text(note).waitFor();
  }
  // The owner's list reads like a list: no arrows, "quitar" or note fields until "editar".
  expectOrder(await readerOrder(), VENUES.map(([name]) => name));
  if ((await page.locator('[aria-label^="subir "]:visible').count()) !== 0) throw new Error('the list shows move buttons outside editing');
  await hidden('quitar');
  // No photo of the seed venues: each row's thumbnail is the venue's initial on a film frame.
  const thumb = page.getByRole('button', { name: `ver ${VENUES[0][0]}` }).getByTestId('venue-thumb-initial');
  if ((await thumb.textContent()) !== 'L') throw new Error(`${VENUES[0][0]} thumbnail should be "L"`);
  await shot('4-tres-sitios');

  await button('editar').click();
  expectOrder(await ownerOrder(), VENUES.map(([name]) => name));
  await page.locator('[aria-label="subir La Polilla Insomne"][aria-disabled="true"]').waitFor();
  await page.locator('[aria-label="bajar Sótano Nueve"][aria-disabled="true"]').waitFor();
  await shot('4b-edicion');

  await button('subir Sótano Nueve').click();
  const reordered = [VENUES[0][0], VENUES[2][0], VENUES[1][0]];
  await page.waitForFunction(
    (want) => [...document.querySelectorAll('[aria-label^="subir "]')].map((e) => e.getAttribute('aria-label').slice(6)).join('|') === want,
    reordered.join('|'),
  );
  await text(VENUES[2][1]).waitFor();
  await shot('5-reordenada');
  await button('listo').click();
  await button('editar').waitFor();
  expectOrder(await readerOrder(), reordered);

  await signOutAndIn('noche@previa.test');
  // noctambula lives in Madrid too: the lists tab proposes prueba's public list, with its author.
  await page.getByTestId('tab-listas').click();
  await text('listas de la gente que sabe').waitFor();
  await text(TITLE).waitFor();
  await text('de @prueba').waitFor();
  await text('3 sitios').waitFor();
  await shot('5b-descubrir');
  await open('/u/prueba');
  await text('@prueba').waitFor();
  await text(TITLE).waitFor();
  await shot('6-otro-perfil');
  await text(TITLE).click();
  await text('de @prueba').waitFor();
  await text('para salir sin que te revienten los oídos').waitFor();
  await text(VENUES[2][1]).waitFor();
  expectOrder(await readerOrder(), reordered);
  if ((await page.locator('[aria-label^="subir "]:visible').count()) !== 0) throw new Error('a reader sees move buttons');
  await hidden('añadir sitio');
  await hidden('editar');
  await shot('7-otro-lista');

  await signOutAndIn('prueba@previa.test');
  await page.getByTestId('tab-listas').click();
  await text(TITLE).click();
  await button('editar').click();
  await button('título, visibilidad o borrar').click();
  await text('seguidores').click();
  await button('guardar').click();
  await text('solo seguidores').waitFor();
  await shot('8-solo-seguidores');

  await signOutAndIn('noche@previa.test');
  await open('/u/prueba');
  await text('@prueba').waitFor();
  // Since the padlocks (secret.mjs), a hidden list is counted instead of "ninguna a la vista.".
  await text('1 lista secreta. síguele para verla.').waitFor();
  await hidden(TITLE);
  await open(`/lists/${listId}`);
  await text('esta lista no existe o no la puedes ver.').waitFor();
  await shot('9-oculta');
  await open('/listas');
  await page.getByTestId('tab-listas').click();
  await text('aún nadie de tu ciudad ni de la gente que sigues ha hecho una lista. busca a alguien y síguele.').waitFor();
  await hidden(TITLE);
  await shot('9b-oculta-en-listas');

  await signOutAndIn('prueba@previa.test');
  await page.getByTestId('tab-listas').click();
  await text(TITLE).click();
  await button('editar').click();
  await button('título, visibilidad o borrar').click();
  await button('borrar lista').click();
  await button('sí, borrar').click();
  await page.getByText('la tuya aún está vacía').filter({ visible: true }).waitFor();
  await shot('10-borrada');
} catch (error) {
  await page.screenshot({ path: `${OUT}/failure.png` });
  throw error;
} finally {
  await browser.close();
}
