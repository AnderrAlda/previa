// Web flow for insignias: the seed's `vecina` has 20 nights in Madrid, ten of them closed at Sótano
// Nueve. On `tú` she has `cerraste 10 discotecas` among 4 of 7 badges; prueba, with no nights, has
// them all locked, each with how to get it. Run through verify.sh.
import { chromium } from 'playwright';
import { signIn } from './sign-in.mjs';

const { APP_URL, OUT } = process.env;
const browser = await chromium.launch();

async function badgesOf(email, shot) {
  const context = await browser.newContext({ locale: 'es-ES', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const page = await context.newPage();
  await signIn(page, APP_URL, email);
  await page.getByTestId('tab-tu').click();
  const section = page.getByTestId('badges').filter({ visible: true });
  await section.waitFor();
  await section.scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${OUT}/${shot}.png` });
  const label = (id) => page.getByTestId(`badge-${id}`).filter({ visible: true }).getAttribute('aria-label');
  return { page, section, label };
}

try {
  const vecina = await badgesOf('vecina@previa.test', 'badges-vecina');
  await vecina.page.getByText('insignias · 4/7', { exact: true }).waitFor();
  for (const id of ['primera-noche', 'cerraste-10-discotecas', 'lo-de-siempre', 'lunes']) {
    const l = await vecina.label(id);
    if (!l?.startsWith('insignia ganada')) throw new Error(`vecina: ${id} is "${l}"`);
  }
  for (const id of ['nunca-antes-de-la-1', 'cinco-sitios', 'hasta-el-desayuno']) {
    const l = await vecina.label(id);
    if (!l?.startsWith('insignia bloqueada')) throw new Error(`vecina: ${id} is "${l}"`);
  }

  const prueba = await badgesOf('prueba@previa.test', 'badges-prueba');
  await prueba.page.getByText('insignias · 0/7', { exact: true }).waitFor();
  await prueba.page.getByText('acaba 10 noches en una discoteca', { exact: true }).waitFor();
  console.log('badges: ok');
} finally {
  await browser.close();
}
