// The whole first run from zero, with the demo world loaded (`verify.sh demo`): the three welcome
// cards, a new email, city, name, following the suggested people of Madrid, the notifications
// step, and the feed already full of their nights. One screenshot per step.
// Run through .claude/skills/verify/scripts/verify.sh, which sets APP_URL, MAIL_URL and OUT.
import { chromium } from 'playwright';
import { enterCode } from './sign-in.mjs';

const { APP_URL, OUT } = process.env;
const stamp = Date.now().toString(36);
const email = `primera-${stamp}@previa.test`;

const browser = await chromium.launch();
const page = await browser.newPage({ locale: 'es-ES', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const shot = (name) => page.screenshot({ path: `${OUT}/${name}.png` });
const text = (t) => page.getByText(t, { exact: true });
try {
  await page.goto(APP_URL);
  await text('tu noche, parada a parada.').waitFor();
  await shot('0a-welcome');
  await text('siguiente').click();
  await text('sabe dónde está el ambiente.').waitFor();
  await shot('0b-welcome');
  await text('siguiente').click();
  await text('tú decides quién lo ve.').waitFor();
  await shot('0c-welcome');
  await text('empezar').click();
  await page.getByPlaceholder('tu@email.com').waitFor();

  await enterCode(page, APP_URL, email);
  await page.getByText('¿de dónde sales?').waitFor();
  await text('madrid').click();
  await shot('1-city');
  await text('sigue').click();

  await page.getByTestId('username').fill(`primera_${stamp}`);
  await page.getByTestId('display-name').fill('Primera Vez');
  await shot('2-you');
  await text('listo').click();

  await page.getByText('gente de madrid').waitFor();
  const follow = page.getByRole('button', { name: /^seguir a / });
  await follow.first().waitFor();
  const offered = await follow.count();
  if (offered < 5) throw new Error(`only ${offered} people suggested in Madrid`);
  // Locals come first, flagged.
  await page.getByText('local', { exact: true }).first().waitFor();
  for (let i = 0; i < 6; i++) await follow.first().click();
  await page.getByRole('button', { name: /^dejar de seguir a / }).nth(5).waitFor();
  await shot('3-people');
  await text('sigue').click();

  await page.getByText('¿te avisamos?').waitFor();
  await shot('4-push');
  await text('avísame').click();

  await page.getByTestId('tab-index').waitFor();
  // Night cards of the people just followed (the presence strip above may still say nobody is out).
  const cards = page.getByRole('link', { name: /^perfil de / });
  await cards.first().waitFor();
  if ((await cards.count()) < 2) throw new Error('the feed is not full after onboarding');
  await shot('5-feed');
} catch (error) {
  await page.screenshot({ path: `${OUT}/failure.png` });
  throw error;
} finally {
  await browser.close();
}
