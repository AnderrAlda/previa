// #95 product review: shoot every screen the other flows leave out, as a brand-new user who skips
// everything (empty states) and as demo@previa.test (full city). Needs `verify.sh demo`; not in v1.sh.
// It never asserts: a step that fails leaves a `fail-<step>.png` and the walk goes on, since a
// broken screen is a finding too. Run through .claude/skills/verify/scripts/verify.sh.
import { chromium } from 'playwright';
import { enterCode, signIn } from './sign-in.mjs';

const { APP_URL, OUT } = process.env;
const browser = await chromium.launch();
const failures = [];

async function walk(prefix, start, steps) {
  const page = await browser.newPage({ locale: 'es-ES', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const settle = async () => {
    await page.waitForLoadState('networkidle').catch(() => {});
    await page.waitForTimeout(1500);
  };
  // The static web server has no SPA fallback: move inside the app instead of page.goto.
  const go = async (path) => {
    await page.evaluate((to) => {
      window.history.pushState({}, '', to);
      window.dispatchEvent(new PopStateEvent('popstate'));
    }, path);
    await settle();
  };
  const scroll = async (dy) => {
    await page.mouse.move(195, 500);
    await page.mouse.wheel(0, dy);
    await page.waitForTimeout(800);
  };
  const ctx = { page, settle, go, scroll };
  await start(page);
  await settle();
  for (const [name, step] of steps) {
    try {
      await step(ctx);
      await page.screenshot({ path: `${OUT}/${prefix}-${name}.png` });
    } catch (error) {
      failures.push(`${prefix}-${name}: ${error.message.split('\n')[0]}`);
      await page.screenshot({ path: `${OUT}/${prefix}-fail-${name}.png` }).catch(() => {});
    }
  }
  await page.close();
}

const tab = (id) => async ({ page, settle }) => {
  await page.getByTestId(`tab-${id}`).click();
  await settle();
};
const route = (path) => ({ go }) => go(path);

try {
  await walk(
    'nuevo',
    async (page) => {
      await enterCode(page, APP_URL, `revision-${Date.now().toString(36)}@previa.test`);
      await page.getByText('¿de dónde sales?').waitFor();
      await page.getByText('bilbao', { exact: true }).click();
      await page.getByText('sigue', { exact: true }).click();
      await page.getByTestId('username').fill(`rev_${Date.now().toString(36)}`);
      await page.getByTestId('display-name').fill('Nueva');
      await page.getByText('listo', { exact: true }).click();
      await page.getByText('ahora no', { exact: true }).click();
      await page.getByText('¿te avisamos?').waitFor();
      await page.getByText('ahora no', { exact: true }).click();
      await page.getByTestId('tab-index').waitFor();
    },
    [
      ['1-noche', async () => {}],
      ['2-buscar', tab('buscar')],
      ['2b-buscar-abajo', ({ scroll }) => scroll(700)],
      ['3-listas', tab('listas')],
      ['4-tu', tab('tu')],
      ['4b-tu-abajo', ({ scroll }) => scroll(800)],
      ['5-actividad', route('/activity')],
      ['6-ajustes', route('/settings')],
      ['7-check-in', route('/check-in')],
      ['8-lista-nueva', route('/lists/new')],
    ],
  );

  await walk('demo', (page) => signIn(page, APP_URL, 'demo@previa.test'), [
    ['1-noche', async () => {}],
    ['1b-noche-abajo', ({ scroll }) => scroll(1400)],
    ['2-noche-detalle', async ({ page, settle, scroll }) => {
      await scroll(-3000);
      await page.getByLabel(/^parada \d+ de \d+: /).first().click();
      await settle();
    }],
    ['2b-noche-detalle-abajo', ({ scroll }) => scroll(800)],
    ['3-mapa', async ({ page, settle }) => {
      await page.getByTestId('tab-buscar').click();
      await page.getByRole('tab', { name: 'mapa', exact: true }).filter({ visible: true }).first().click();
      await settle();
    }],
    ['4-lista', async ({ page, settle }) => {
      await page.getByTestId('tab-listas').click();
      await settle();
      await page.getByText('Mis imprescindibles', { exact: true }).filter({ visible: true }).first().click();
      await settle();
    }],
    ['5-actividad', route('/activity')],
    ['6-ajustes', route('/settings')],
    ['6b-ajustes-abajo', ({ scroll }) => scroll(900)],
    ['7-check-in', route('/check-in')],
    ['8-lista-nueva', route('/lists/new')],
  ]);
} finally {
  await browser.close();
}
console.log(failures.length ? `fallos:\n${failures.join('\n')}` : 'sin fallos');
