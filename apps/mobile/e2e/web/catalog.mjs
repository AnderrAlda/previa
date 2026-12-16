// The design-system catalogue (#71): every primitive in src/ui in its states, plus the sheet and toast.
// Needs an export built with EXPO_PUBLIC_CATALOG=1 (outside development the route does not exist).
// Run through verify.sh: `EXPO_PUBLIC_CATALOG=1 verify.sh up web`, then `verify.sh flow .../catalog.mjs web`.
import { chromium } from 'playwright';
import { signIn } from './sign-in.mjs';

const { APP_URL, OUT } = process.env;
const browser = await chromium.launch();
const page = await (await browser.newContext({ locale: 'es-ES', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })).newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
const visible = (loc) => loc.filter({ visible: true }).first();

try {
  await signIn(page, APP_URL);
  await page.evaluate(() => {
    window.history.pushState({}, '', '/catalog');
    window.dispatchEvent(new PopStateEvent('popstate'));
  });
  await visible(page.getByRole('heading', { name: 'catálogo', exact: true })).waitFor();

  const sections = ['tipografía', 'colores', 'iconos', 'avatares', 'botones', 'insignias', 'tarjetas', 'números',
    'filas', 'pestañas', 'controles', 'cargando', 'vacío', 'hojas y avisos'];
  for (const name of sections) await visible(page.getByRole('heading', { name, exact: true })).waitFor();
  await visible(page.getByRole('img', { name: 'Iker Ruiz', exact: true })).waitFor();
  await visible(page.getByRole('img', { name: 'zoe, ha salido' })).waitFor();
  await visible(page.getByLabel('42 noches')).waitFor();
  await visible(page.getByRole('link', { name: 'ver todo: filas' })).waitFor();

  // Full-page screenshots, top to bottom, of the scrolling catalogue.
  for (let i = 0; i < 6; i++) {
    await page.screenshot({ path: `${OUT}/catalog-${i + 1}.png` });
    await page.mouse.move(195, 420);
    await page.mouse.wheel(0, 700);
    await page.waitForTimeout(300);
  }

  const sitios = visible(page.getByRole('tab', { name: 'sitios' }));
  await sitios.click();
  if ((await sitios.getAttribute('aria-selected')) !== 'true') throw new Error('the segmented control did not select sitios');

  await visible(page.getByRole('button', { name: 'mostrar aviso' })).click();
  await visible(page.getByText('guardado en tu lista')).waitFor();
  await page.screenshot({ path: `${OUT}/catalog-toast.png` });
  await page.getByText('guardado en tu lista').waitFor({ state: 'detached', timeout: 6000 });

  await visible(page.getByRole('button', { name: 'abrir hoja' })).click();
  await visible(page.getByRole('heading', { name: 'añadir a una lista' })).waitFor();
  await page.waitForTimeout(600); // the slide-up animation
  await page.screenshot({ path: `${OUT}/catalog-sheet.png` });
  await visible(page.getByRole('button', { name: 'para el finde, 4 sitios' })).click();
  await page.getByRole('heading', { name: 'añadir a una lista' }).waitFor({ state: 'hidden' });

  const real = errors.filter((e) => !/favicon|Failed to load resource/.test(e));
  if (real.length) throw new Error(`console errors: ${real.join(' | ')}`);
  console.log('catalog: ok');
} finally {
  await browser.close();
}
