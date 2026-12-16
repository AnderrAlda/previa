// Datos de demo: after `verify.sh demo`, demo@previa.test sees a full city. Screenshots of each tab,
// a search by vibe, a venue page and a profile. Not in v1.sh: it needs the demo data loaded.
// Run through .claude/skills/verify/scripts/verify.sh (sets APP_URL and OUT).
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright';
import { signIn } from './sign-in.mjs';

const { APP_URL, OUT, SUPABASE_PROJECT_ID = 'previa' } = process.env;
const sql = (query) =>
  execFileSync('docker', ['exec', `supabase_db_${SUPABASE_PROJECT_ID}`, 'psql', '-U', 'postgres', '-tAc', query], {
    encoding: 'utf8',
  }).trim();

const browser = await chromium.launch();
const page = await browser.newPage({ locale: 'es-ES', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const shot = (name) => page.screenshot({ path: `${OUT}/${name}.png`, fullPage: true });
// Tabs keep their screens mounted but inert; only text outside an inert subtree is on screen.
const text = (value) =>
  page.getByText(value, { exact: true }).and(page.locator(':not([inert] *)')).filter({ visible: true }).first();
// Photos load through signed URLs; give them a moment once the requests settle.
const settle = async () => {
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(1500);
};

try {
  await signIn(page, APP_URL, 'demo@previa.test');
  await settle();
  await shot('1-noche');
  // #73: a card shows its route and vibe; scroll past the presence strip to see one whole.
  await page.getByLabel(/^parada \d+ de \d+: /).first().waitFor();
  await page.mouse.move(195, 500);
  await page.mouse.wheel(0, 260);
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${OUT}/1b-noche-tarjeta.png` });
  await page.mouse.wheel(0, -2000);

  await page.getByTestId('tab-buscar').click();
  // #74: with no filter chosen, the best of the city with their photos stand in as suggestions.
  await text('lo mejor de Madrid').waitFor();
  await settle();
  await page.mouse.move(195, 500);
  await page.mouse.wheel(0, 700);
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${OUT}/2a-buscar-sugerencias.png` });
  await page.mouse.wheel(0, -2000);
  await page.getByRole('checkbox', { name: 'techno', exact: true }).click();
  await text('Nave Hertz').waitFor();
  await settle();
  await shot('2-buscar');

  await text('Nave Hertz').click();
  await settle();
  await shot('3-sitio');
  // #74: below the vibe, the prices, the check-in button, who went and the lists.
  for (const [dy, name] of [[550, '3b-sitio-vibe'], [700, '3c-sitio-gente']]) {
    await page.mouse.move(195, 500);
    await page.mouse.wheel(0, dy);
    await page.waitForTimeout(800);
    await page.screenshot({ path: `${OUT}/${name}.png` });
  }
  await page.goBack();

  await page.getByTestId('tab-listas').click();
  await text('Mis imprescindibles').waitFor();
  await settle();
  await shot('4-listas');

  await page.getByTestId('tab-tu').click();
  await text('@demo').waitFor();
  await settle();
  await shot('5-tu');
  // The profile scrolls inside its own view: scroll with the wheel and shoot the viewport.
  await page.mouse.move(195, 500);
  await page.mouse.wheel(0, 1100);
  await settle();
  await page.screenshot({ path: `${OUT}/5a-tu-noches.png` });
  await page.getByRole('tablist', { name: 'tu perfil' }).filter({ visible: true }).getByRole('tab', { name: 'listas' }).click();
  await settle();
  await page.screenshot({ path: `${OUT}/5b-tu-listas.png` });
  await page.getByRole('button', { name: /^tu año de noche/ }).filter({ visible: true }).click();
  await page.getByTestId('year-nights').filter({ visible: true }).waitFor();
  await page.screenshot({ path: `${OUT}/5c-ano.png` });

  // A cold /u/… link 404s on the local static server: move inside the app instead.
  await page.evaluate(() => {
    window.history.pushState({}, '', '/u/lucia.vela');
    window.dispatchEvent(new PopStateEvent('popstate'));
  });
  await text('@lucia.vela').waitFor();
  await settle();
  await shot('6-perfil');

  // One of demo's own lists: photos in view, the controls only after "editar".
  await page.evaluate(() => {
    window.history.pushState({}, '', '/listas');
    window.dispatchEvent(new PopStateEvent('popstate'));
  });
  await page.getByTestId('tab-listas').click();
  await page.locator('[data-testid^="list-"]:visible').first().click();
  await page.getByRole('button', { name: 'editar', exact: true }).filter({ visible: true }).waitFor();
  await settle();
  await page.screenshot({ path: `${OUT}/7-lista.png` });
  await page.getByRole('button', { name: 'editar', exact: true }).filter({ visible: true }).click();
  await page.getByRole('button', { name: 'listo', exact: true }).filter({ visible: true }).waitFor();
  await page.screenshot({ path: `${OUT}/7b-lista-edicion.png` });

  // #104: nobody sharing where they are, above a feed full of notes. Last step: it wipes the demo's
  // presence (the next `verify.sh demo` brings it back).
  sql('delete from public.presence');
  await page.goto(APP_URL);
  await text('ahora mismo nadie comparte por dónde anda.').waitFor();
  await page.getByLabel(/^parada \d+ de \d+: /).first().waitFor();
  await settle();
  await page.screenshot({ path: `${OUT}/1c-noche-sin-presencia.png` });
} catch (error) {
  await page.screenshot({ path: `${OUT}/failure.png` });
  throw error;
} finally {
  await browser.close();
}
