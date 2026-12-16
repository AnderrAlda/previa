// Web flow for the profile numbers: the seed's `vecina` has 20 nights in Madrid, all opened at
// Vermut y Vinilo at 23:30 and ten closed at Sótano Nueve, with no notes; `rumbera` has 2 nights,
// 5 venues and notes where indie wins. On `tú` each sees their own numbers. Read-only; run through
// verify.sh.
import { chromium } from 'playwright';
import { signIn } from './sign-in.mjs';

const { APP_URL, OUT } = process.env;
const browser = await chromium.launch();

async function statsOf(email, shot, expected) {
  const context = await browser.newContext({ locale: 'es-ES', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const page = await context.newPage();
  await signIn(page, APP_URL, email);
  await page.getByTestId('tab-tu').click();
  const section = page.getByTestId('stats').filter({ visible: true });
  await section.waitFor();
  await section.scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${OUT}/${shot}.png` });
  for (const [id, label] of Object.entries(expected)) {
    const got = await page.getByTestId(`stat-${id}`).filter({ visible: true }).getAttribute('aria-label');
    if (got !== label) throw new Error(`${email}: stat-${id} is "${got}", expected "${label}"`);
  }
  await context.close();
}

try {
  await statsOf('vecina@previa.test', 'stats-vecina', {
    nights: 'noches: 20',
    venues: 'sitios distintos: 2',
    'top-venue': 'el que más repites: Vermut y Vinilo · 20 noches',
    'top-genre': 'lo que más escuchas: sin notas todavía',
    arrival: 'llegas de media a las: 23:30',
  });
  await statsOf('rumbera@previa.test', 'stats-rumbera', {
    nights: 'noches: 2',
    venues: 'sitios distintos: 5',
    'top-venue': 'el que más repites: ninguno todavía',
    'top-genre': 'lo que más escuchas: indie',
  });
  console.log('stats: ok');
} finally {
  await browser.close();
}
