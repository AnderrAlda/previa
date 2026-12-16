// #98: with the browser in English, no screen shows a Spanish catalog text. Signs in the demo user
// (after `verify.sh demo`) with the browser locale en-US, walks sign-in, the four tabs, a venue, a
// profile, settings and the check-in, screenshots each one, and fails if any visible text node is a
// Spanish catalog string that differs in English. Users' own text (reviews, names) is never checked.
// Run through .claude/skills/verify/scripts/verify.sh (sets APP_URL, MAIL_URL and OUT).
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright';
import { en } from '../../../../packages/core/src/i18n/en.ts';
import { es } from '../../../../packages/core/src/i18n/es.ts';

const { APP_URL, MAIL_URL, OUT, SUPABASE_PROJECT_ID = 'previa' } = process.env;
const sql = (query) =>
  execFileSync('docker', ['exec', `supabase_db_${SUPABASE_PROJECT_ID}`, 'psql', '-U', 'postgres', '-tAc', query], {
    encoding: 'utf8',
  }).trim();

// Every plain Spanish string in the catalog whose English differs (functions are skipped: their
// output mixes in data).
function spanish(a, b, out = new Set()) {
  for (const key of Object.keys(a)) {
    if (typeof a[key] === 'string' && a[key] !== b[key] && a[key].length >= 3) out.add(a[key]);
    else if (a[key] && typeof a[key] === 'object') spanish(a[key], b[key], out);
  }
  return out;
}
const SPANISH = spanish(es, en);

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: 'en-US' });
const problems = [];
const settle = async () => {
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(1200);
};
// Text nodes and accessible names on screen (outside inert tabs) that are Spanish catalog strings.
async function check(name) {
  await page.screenshot({ path: `${OUT}/en-${name}.png` });
  const seen = await page.evaluate(() => {
    const out = [];
    const visible = (el) => el && !el.closest('[inert]') && el.getClientRects().length > 0;
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) if (visible(n.parentElement)) out.push(n.textContent.trim());
    for (const el of document.querySelectorAll('[aria-label],[placeholder]'))
      if (visible(el)) out.push(el.getAttribute('aria-label') ?? '', el.getAttribute('placeholder') ?? '');
    return out;
  });
  for (const s of new Set(seen)) if (SPANISH.has(s)) problems.push(`${name}: «${s}»`);
}
const go = (path) =>
  page.evaluate((p) => {
    window.history.pushState({}, '', p);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }, path);

try {
  await page.goto(APP_URL);
  await page.getByText(en.signIn.haveAccount, { exact: true }).waitFor();
  await check('1-bienvenida');
  await page.getByText(en.signIn.haveAccount, { exact: true }).click();
  await page.getByPlaceholder(en.signIn.emailPlaceholder).fill('demo@previa.test');
  await check('2-email');
  await page.getByText(en.signIn.sendCode, { exact: true }).click();
  // The code field shows only after Supabase accepted the request, so the mail is in mailpit.
  await page.getByPlaceholder(en.signIn.codePlaceholder).waitFor();
  const query = encodeURIComponent('to:"demo@previa.test"');
  const found = await (await fetch(`${MAIL_URL}/api/v1/search?limit=1&query=${query}`)).json();
  const mail = await (await fetch(`${MAIL_URL}/api/v1/message/${found.messages[0].ID}`)).json();
  await page.getByPlaceholder(en.signIn.codePlaceholder).fill(mail.Text.match(/\b\d{6,10}\b/)[0]);
  await check('3-codigo');
  await page.getByText(en.signIn.enter, { exact: true }).click();
  await page.getByTestId('tab-index').waitFor();
  await settle();
  await check('4-noche');
  for (const tab of ['buscar', 'listas', 'tu']) {
    await page.getByTestId(`tab-${tab}`).click();
    await page.locator(`[data-testid="tab-${tab}"][aria-selected="true"]`).waitFor();
    await settle();
    await check(`5-${tab}`);
  }
  const venue = sql("select id from venues where name = 'Fabrik' limit 1") || sql('select id from venues limit 1');
  await go(`/venue/${venue}`);
  await settle();
  await check('6-sitio');
  await go('/u/lucia.vela');
  await settle();
  await check('7-perfil');
  await go('/settings');
  await settle();
  await check('8-ajustes');
  await go('/activity');
  await settle();
  await check('9-actividad');
  await go('/check-in');
  await settle();
  await check('10-check-in');
} catch (error) {
  await page.screenshot({ path: `${OUT}/failure.png` });
  throw error;
} finally {
  await browser.close();
}

if (problems.length) {
  console.error(`Spanish catalog text on screen with the browser in English:\n${problems.join('\n')}`);
  process.exit(1);
}
console.log(`english: ${SPANISH.size} Spanish catalog strings checked on 10 screens, none on screen`);
