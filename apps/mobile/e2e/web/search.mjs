// Búsqueda por vibe: prueba (Madrid) asks for "bailar indie sin pagar entrada" with the quick filters
// and gets only Sala Quinqué from the seed (rumbera's ratings). Sótano Nueve charges entry, Vermut y
// Vinilo is for talking, Fàbrica de Fum is in Barcelona. With no photo in the seed, each hit's thumbnail
// is its initial on a film frame. Then a filter nothing matches, and the hit opens the venue page.
// Last, a newcomer in Bilbao (no ratings there) still gets the city's venues.
// Run through .claude/skills/verify/scripts/verify.sh (sets APP_URL and OUT).
import { chromium } from 'playwright';
import { enterCode, onboard, signIn } from './sign-in.mjs';

const { APP_URL, OUT } = process.env;

const browser = await chromium.launch();
const page = await browser.newPage({ locale: 'es-ES', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const shot = (name) => page.screenshot({ path: `${OUT}/${name}.png`, fullPage: true });
const text = (value) => page.getByText(value, { exact: true }).filter({ visible: true });
const searched = () => page.waitForResponse((r) => r.url().includes('/rpc/search_venues') && r.ok());
async function pick(name, role = 'checkbox') {
  const response = searched();
  await page.getByRole(role, { name, exact: true }).click();
  await response;
}

try {
  await signIn(page, APP_URL);
  await page.getByTestId('tab-buscar').click();
  await text('elige algo y te decimos dónde.').waitFor();
  await text('qué te apetece esta noche en Madrid.').waitFor();
  await shot('1-buscar');

  await pick('indie');
  await text('Sótano Nueve').waitFor();
  await text('Vermut y Vinilo').waitFor();
  await pick('para bailar', 'radio');
  await text('Vermut y Vinilo').waitFor({ state: 'detached' });
  await pick('entrada gratis');
  await text('1 sitio').waitFor();
  await text('Sala Quinqué').waitFor();
  for (const absent of ['Sótano Nueve', 'Vermut y Vinilo', 'Fàbrica de Fum', 'Nave Lumbre']) {
    if ((await text(absent).count()) > 0) throw new Error(`${absent} should not match`);
  }
  await text('concierto · indie, en directo · entrada gratis · copa 7 €').waitFor();
  // No photo of Sala Quinqué in the seed: its thumbnail is the initial on a film frame, not a grey box.
  const thumb = (venue) => page.getByRole('button').filter({ hasText: venue }).getByTestId('venue-thumb-initial');
  if ((await thumb('Sala Quinqué').textContent()) !== 'S') throw new Error('Sala Quinqué thumbnail should be "S"');
  await shot('2-bailar-indie-sin-entrada');

  await pick('36 o más');
  await text('nada encaja. quita algún filtro.').waitFor();
  await shot('3-nada-encaja');
  // Back to a query already asked: served from cache, no new request.
  await page.getByRole('checkbox', { name: '36 o más', exact: true }).click();
  await text('Sala Quinqué').click();
  await page.waitForURL(/\/venue\//);
  await text('Sala Quinqué').waitFor();
  await shot('4-ficha');

  // A newcomer in Bilbao, where nobody has rated anything: buscar proposes the city's venues anyway.
  await page.context().clearCookies();
  await page.evaluate(() => localStorage.clear());
  await enterCode(page, APP_URL, `bilbao-${Date.now()}@previa.test`);
  await onboard(page, { username: `bilbaina${Date.now() % 100000}`, name: 'Bilbaína', city: 'bilbao' });
  await page.getByTestId('tab-buscar').click();
  await text('qué te apetece esta noche en Bilbao.').waitFor();
  await text('sitios de Bilbao').waitFor();
  for (const venue of ['Herrería Club', 'Lonja Ruido', 'Pabellón Óxido', 'Ría de Gin', 'Txoko Desvelado']) {
    await text(venue).waitFor();
  }
  await text('bar · aún sin notas').waitFor();
  if ((await thumb('Txoko Desvelado').textContent()) !== 'T') throw new Error('Txoko thumbnail should be "T"');
  await shot('5-bilbao-sin-notas');
  await text('Txoko Desvelado').click();
  await page.waitForURL(/\/venue\//);
} catch (error) {
  await page.screenshot({ path: `${OUT}/failure.png` });
  throw error;
} finally {
  await browser.close();
}
