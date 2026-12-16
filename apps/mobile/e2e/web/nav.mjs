// #72 navigation: walk every kind of screen with the app's own controls, never the browser's back.
// Needs the demo data (`verify.sh demo`), like demo.mjs; not in v1.sh.
// Run through .claude/skills/verify/scripts/verify.sh (sets APP_URL and OUT).
import { chromium } from 'playwright';
import { signIn } from './sign-in.mjs';

const { APP_URL, OUT } = process.env;

const browser = await chromium.launch();
const page = await browser.newPage({ locale: 'es-ES', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const shot = (name) => page.screenshot({ path: `${OUT}/nav-${name}.png` });
// Tabs stay mounted but inert; only what is outside an inert subtree is on screen.
const visible = (locator) => locator.and(page.locator(':not([inert] *)')).filter({ visible: true }).first();
const text = (value) => visible(page.getByText(value, { exact: true }));
// The top screen of the stack comes last in the DOM.
const back = () =>
  page.getByRole('button', { name: 'atrás', exact: true }).and(page.locator(':not([inert] *)')).last().click();
const settle = async () => {
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(800);
};
// Switch tab and wait until it is the selected one (and no longer inert).
const tab = async (name) => {
  await page.getByTestId(`tab-${name}`).click();
  await page.locator(`[data-testid="tab-${name}"][aria-selected="true"]`).waitFor();
  await page.waitForTimeout(300);
};
const step = (msg) => console.log(`· ${msg}`);

try {
  await signIn(page, APP_URL, 'demo@previa.test');
  await settle();
  for (const tab of ['index', 'buscar', 'listas', 'tu']) await visible(page.getByTestId(`tab-${tab}`)).waitFor();
  await visible(page.getByRole('button', { name: 'check-in', exact: true })).waitFor();
  await shot('1-pestanas');
  step('tab bar: four tabs and the check-in button');

  // Search -> venue: people who went and lists that include it.
  await tab('buscar');
  await page.getByRole('checkbox', { name: 'techno', exact: true }).click();
  await text('Nave Hertz').click();
  await text('quién ha ido').waitFor();
  await text('en listas').waitFor();
  await text('Techno hasta el lunes').waitFor();
  await settle();
  await page.screenshot({ path: `${OUT}/nav-2-sitio.png`, fullPage: true });
  step('venue: people who went and lists');

  // Venue -> list -> its author -> back, back to the venue.
  // Stacked screens stay in the DOM under the top one, so match by role and check the URL.
  await text('Techno hasta el lunes').click();
  await page.waitForURL(/\/lists\//);
  await visible(page.getByRole('link', { name: 'de @marcos_ri' })).click();
  await page.waitForURL(/\/u\/marcos_ri/);
  await settle();
  await shot('3-perfil');
  await back();
  await page.waitForURL(/\/lists\//);
  await back();
  await page.waitForURL(/\/venue\//);
  step('venue -> list -> author -> back -> back');

  // Venue -> a person who went -> back.
  const person = visible(page.getByRole('link', { name: /^@/ }));
  const handle = await person.getAttribute('aria-label');
  await person.click();
  await page.waitForURL(/\/u\//);
  await back();
  await page.waitForURL(/\/venue\//);
  step(`venue -> ${handle} -> back`);

  // Check-in from the venue goes straight to its camera; closing it lands on the tabs.
  await visible(page.getByTestId('top-check-in')).click();
  await text('cerrar').waitFor();
  await shot('4-camara');
  await text('cerrar').click();
  await visible(page.getByTestId('tab-index')).waitFor();
  step('venue check-in -> camera -> close -> tabs');

  // Back from the venue to the search tab.
  await tab('buscar');
  await text('Nave Hertz').click();
  await back();
  await visible(page.getByTestId('tab-buscar')).waitFor();
  step('venue -> back -> search tab');

  // Profile tab -> settings -> audience -> back -> back.
  await tab('tu');
  await text('ajustes').click();
  await page.getByTestId('audience-link').click();
  await visible(page.getByRole('heading', { name: 'tu gente' })).waitFor();
  await back();
  await back();
  await visible(page.getByTestId('tab-tu')).waitFor();
  step('settings -> audience -> back -> back');

  // Profile tab -> year summary: a detail screen with check-in one tap away, then back.
  await visible(page.getByRole('button', { name: /^tu año de noche/ })).click();
  await visible(page.getByTestId('top-check-in')).waitFor();
  await shot('5-ano');
  await back();
  await visible(page.getByTestId('tab-tu')).waitFor();
  step('year -> back');

  console.log('PASS nav');
} catch (e) {
  await shot('fail');
  console.error(e);
  process.exitCode = 1;
} finally {
  await browser.close();
}
