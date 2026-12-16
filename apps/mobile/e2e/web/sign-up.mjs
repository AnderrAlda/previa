// Web twin of ../sign-up.yaml: a brand-new email signs up through onboarding, hits the taken
// username and the name filter, skips suggestions and notifications, lands on noche, then signs out and back in without onboarding.
// Run through .claude/skills/verify/scripts/verify.sh, which sets APP_URL, MAIL_URL and OUT.
import { chromium } from 'playwright';
import { enterCode } from './sign-in.mjs';

const { APP_URL, OUT } = process.env;
const stamp = Date.now().toString(36);
const email = `nuevo-${stamp}@previa.test`;
const username = `nuevo_${stamp}`;

const browser = await chromium.launch();
const page = await browser.newPage({ locale: 'es-ES', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const shot = (name) => page.screenshot({ path: `${OUT}/${name}.png` });
try {
  await enterCode(page, APP_URL, email);
  await page.getByText('¿de dónde sales?').waitFor();
  await page.getByText('bilbao', { exact: true }).click();
  await page.getByText('sigue', { exact: true }).click();
  await page.getByText('una cosa más').waitFor();
  await page.getByTestId('username').fill('prueba');
  await page.getByTestId('display-name').fill('Nueva');
  await shot('1-onboarding');
  await page.getByText('listo', { exact: true }).click();
  await page.getByText(/ese usuario ya lo tiene alguien/).waitFor();
  await shot('2-username-taken');

  await page.getByTestId('username').fill(username);
  await page.getByTestId('display-name').fill('reina de los kanis');
  await page.getByText('listo', { exact: true }).click();
  await page.getByText(/ese nombre no pasa el filtro/).waitFor();
  await shot('3-name-blocked');

  await page.getByTestId('display-name').fill('Nueva');
  await page.getByText('listo', { exact: true }).click();
  // Nobody in the seed lives in Bilbao: the suggestions say so and the button skips.
  await page.getByText('aún no hay nadie por aquí. te toca abrir camino.').waitFor();
  await page.getByText('ahora no', { exact: true }).click();
  await page.getByText('¿te avisamos?').waitFor();
  await page.getByText('ahora no', { exact: true }).click();
  await page.getByTestId('tab-index').waitFor();
  // A new user sees one empty message, the feed's, not a second one from the presence strip (#104).
  await page.getByText('aún no hay noches', { exact: true }).waitFor();
  await page.waitForLoadState('networkidle'); // presence settled too, so a second message would be up
  if (await page.getByText(/nadie (ha salido|comparte)/).count()) throw new Error('two empty messages on noche');
  await shot('4-noche');

  await page.getByTestId('tab-tu').click();
  await page.getByText('cerrar sesión', { exact: true }).click();
  await page.getByText('ya tengo cuenta', { exact: true }).waitFor();
  // Same email again: the profile exists, so it lands on the tabs. Mailpit now holds two mails for it.
  await enterCode(page, APP_URL, email);
  await page.getByTestId('tab-index').waitFor();
  await shot('5-back-in');
} catch (error) {
  await page.screenshot({ path: `${OUT}/failure.png` });
  throw error;
} finally {
  await browser.close();
}
