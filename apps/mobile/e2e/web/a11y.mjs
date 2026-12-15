// #96 accessibility: axe-core (WCAG 2.2 A/AA rules) on every kind of screen, then the same screens
// with the page zoomed to 200 %. Fails on any serious or critical violation.
// Needs the demo data (`verify.sh demo`), like demo.mjs and nav.mjs; not in v1.sh.
// Run through .claude/skills/verify/scripts/verify.sh (sets APP_URL and OUT).
import { createRequire } from 'node:module';
import { chromium } from 'playwright';
import { enterCode } from './sign-in.mjs';

const { APP_URL, OUT } = process.env;
const AXE = createRequire(import.meta.url).resolve('axe-core/axe.min.js');
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
const visible = (locator) => locator.and(page.locator(':not([inert] *)')).filter({ visible: true }).first();
const text = (value) => visible(page.getByText(value, { exact: true }));
const back = () =>
  page.getByRole('button', { name: 'atrás', exact: true }).and(page.locator(':not([inert] *)')).last().click();
const settle = async () => {
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(1000);
};
const tab = async (name) => {
  await page.getByTestId(`tab-${name}`).click();
  await page.locator(`[data-testid="tab-${name}"][aria-selected="true"]`).waitFor();
  await settle();
};

const found = [];
// Audit what is on screen: inert subtrees (mounted tabs, screens under the stack) are not.
async function audit(name) {
  await settle();
  if (!(await page.evaluate(() => 'axe' in window))) await page.addScriptTag({ path: AXE });
  const violations = await page.evaluate(async (tags) => {
    const result = await window.axe.run(
      { include: [document.body], exclude: [...document.querySelectorAll('[inert]')].map((el) => [el]) },
      { runOnly: { type: 'tag', values: tags }, resultTypes: ['violations'] },
    );
    return result.violations.map((v) => ({
      id: v.id,
      impact: v.impact,
      help: v.help,
      nodes: v.nodes.slice(0, 4).map((n) => `${n.target.join(' ')} :: ${n.failureSummary?.split('\n')[1] ?? ''} :: ${n.html.slice(0, 140)}`),
      count: v.nodes.length,
    }));
  }, TAGS);
  for (const v of violations) found.push({ screen: name, ...v });
  console.log(`· ${name}: ${violations.length ? violations.map((v) => `${v.id}(${v.impact}×${v.count})`).join(' ') : 'ok'}`);
  // Text at 200 %: the whole page zoomed, as a browser user would.
  await page.evaluate(() => (document.documentElement.style.zoom = '2'));
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/a11y-${name}-200.png` });
  await page.evaluate(() => (document.documentElement.style.zoom = ''));
}

try {
  await page.goto(APP_URL);
  await text('ya tengo cuenta').waitFor();
  await audit('entrada');
  await enterCode(page, APP_URL, 'demo@previa.test');
  await page.getByTestId('tab-index').waitFor();
  await audit('noche');

  await tab('buscar');
  await audit('buscar');
  await text('Nave Hertz').click();
  await page.waitForURL(/\/venue\//);
  await audit('sitio');
  await text('Techno hasta el lunes').click();
  await page.waitForURL(/\/lists\//);
  await audit('lista');
  await back();
  await page.waitForURL(/\/venue\//);
  await back();

  await tab('listas');
  await audit('listas');
  await tab('tu');
  await audit('tu');
  await text('ajustes').click();
  await audit('ajustes');
  await page.getByTestId('audience-link').click();
  await visible(page.getByRole('heading', { name: 'tu gente' })).waitFor();
  await audit('tu-gente');
  await back();
  await back();
  await visible(page.getByRole('button', { name: /^tu año de noche/ })).click();
  await visible(page.getByTestId('top-check-in')).waitFor();
  await audit('ano');
  await back();

  // Keyboard: Tab reaches the tab bar in order and Enter switches tab.
  await tab('index');
  for (let i = 0; i < 200; i++) {
    await page.keyboard.press('Tab');
    if (await page.evaluate(() => document.activeElement?.dataset.testid === 'tab-buscar')) break;
  }
  await page.keyboard.press('Enter');
  await page.locator('[data-testid="tab-buscar"][aria-selected="true"]').waitFor({ timeout: 3000 });
  console.log('· teclado: Tab llega a la barra y Enter cambia de pestaña');
  await tab('index');
  await visible(page.getByRole('link', { name: /perfil de / })).click();
  await page.waitForURL(/\/u\//);
  await audit('perfil');
  await back();

  await visible(page.getByRole('button', { name: 'check-in', exact: true })).click();
  await audit('check-in');

  const serious = found.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  for (const v of found) console.log(`\n[${v.impact}] ${v.screen} ${v.id}: ${v.help} (${v.count})\n  ${v.nodes.join('\n  ')}`);
  if (serious.length) throw new Error(`${serious.length} serious/critical axe violations`);
  console.log('PASS a11y');
} catch (e) {
  await page.screenshot({ path: `${OUT}/a11y-fail.png` });
  console.error(e);
  process.exitCode = 1;
} finally {
  await browser.close();
}
