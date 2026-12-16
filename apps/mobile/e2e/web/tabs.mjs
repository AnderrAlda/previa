// Web twin of ../tabs.yaml: signs in, then visits and screenshots each tab.
// Run through .claude/skills/verify/scripts/verify.sh, which sets APP_URL and OUT.
import { chromium } from 'playwright';
import { signIn } from './sign-in.mjs';

const { APP_URL, OUT } = process.env;
const TABS = [
  { route: 'index', copy: 'aún no hay noches', shot: '1-noche' },
  { route: 'buscar', copy: 'elige algo y te decimos dónde', shot: '2-buscar' },
  { route: 'listas', copy: 'la tuya aún está vacía', shot: '3-listas' },
  { route: 'tu', copy: '@prueba', shot: '4-tu' },
];

const browser = await chromium.launch();
const page = await browser.newPage({ locale: 'es-ES', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
try {
  await signIn(page, APP_URL);
  for (const tab of TABS) {
    await page.getByTestId(`tab-${tab.route}`).click();
    await page.getByText(tab.copy).waitFor();
    await page.screenshot({ path: `${OUT}/${tab.shot}.png` });
  }
} catch (error) {
  await page.screenshot({ path: `${OUT}/failure.png` });
  throw error;
} finally {
  await browser.close();
}
