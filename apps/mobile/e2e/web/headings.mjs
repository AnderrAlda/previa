// Screen readers jump between headings: each screen's title and its section titles are headings,
// and plain text (a tab label, a venue's kind) is not. Signs in vecina, whose diary has nights so
// `tú` shows the numbers and badges, and walks `tú`, `listas` and a venue page. Run through verify.sh.
import { chromium } from 'playwright';
import { signIn } from './sign-in.mjs';

const { APP_URL, OUT } = process.env;
const TERRAZA = 'b0000000-0000-0000-0000-0000000000a1';

const browser = await chromium.launch();
const page = await (await browser.newContext({ locale: 'es-ES', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })).newPage();
const shot = (name) => page.screenshot({ path: `${OUT}/${name}.png` });
// `expo serve` of the single-page export only answers `/`: push the URL into the running app instead.
const open = (path) =>
  page.evaluate((to) => {
    window.history.pushState({}, '', to);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }, path);
const heading = (name) => page.getByRole('heading', { name, exact: true }).filter({ visible: true });
async function headings(...names) {
  for (const name of names) await heading(name).waitFor();
}
async function visibleHeadings() {
  const all = page.getByRole('heading').filter({ visible: true });
  return (await all.allInnerTexts()).map((t) => t.trim());
}

try {
  await signIn(page, APP_URL, 'vecina@previa.test');

  await page.getByTestId('tab-tu').click();
  await headings('tus noches', 'tus números', /^insignias · \d+\/\d+$/);
  const tu = await visibleHeadings();
  if (tu.includes('tú')) throw new Error(`the tab label reads as a heading: ${tu.join(' | ')}`);
  await shot('headings-tu');

  await page.getByTestId('tab-listas').click();
  await headings('listas', 'rutas guardadas');

  await open(`/venue/${TERRAZA}`);
  await headings('Terraza Luciérnaga', 'fotos', 'reseñas');
  const venue = await visibleHeadings();
  if (venue.includes('bar')) throw new Error(`the venue kind reads as a heading: ${venue.join(' | ')}`);
  await shot('headings-venue');
  console.log(`venue headings: ${venue.join(' | ')}`);
} finally {
  await browser.close();
}
