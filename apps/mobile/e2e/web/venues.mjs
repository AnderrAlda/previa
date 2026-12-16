// Web twin of the venue step of check-in.yaml: ranked seed venues with distances, search without
// accents, the content filter on a new name, a secret venue created and shown with its lock, and a
// second user who does not follow the creator never seeing it. Run through verify.sh.
import { chromium } from 'playwright';
import { enterCode, onboard, signIn } from './sign-in.mjs';

const { APP_URL, OUT } = process.env;
const stamp = Date.now().toString(36);
const secretName = `Azotea del Candado ${stamp}`;
const email = `nuevo-${stamp}@previa.test`;

const browser = await chromium.launch();
const context = await browser.newContext({ locale: 'es-ES',
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  permissions: ['geolocation'],
  geolocation: { latitude: 40.4168, longitude: -3.7038 },
});
const page = await context.newPage();
const shot = (name) => page.screenshot({ path: `${OUT}/${name}.png` });
const openCheckIn = async () => {
  await page.getByLabel('check-in').click();
  await page.getByTestId('venue-search').waitFor();
};
// On web the stack keeps the venue list mounted under the camera, so two `cerrar` exist.
const close = () => page.getByRole('button', { name: 'cerrar', exact: true }).filter({ visible: true }).click();
try {
  await signIn(page, APP_URL);
  await openCheckIn();
  await page.getByText('La Polilla Insomne', { exact: true }).waitFor();
  // Geolocation is granted, so rows carry a distance next to the kind.
  await page.getByText(/club · \d+(,\d)? (m|km)/).waitFor();
  await shot('1-sitios');

  await page.getByTestId('venue-search').fill('sotano');
  await page.getByText('Sótano Nueve', { exact: true }).waitFor();
  await page.getByText('La Polilla Insomne', { exact: true }).waitFor({ state: 'hidden' });
  await shot('2-busqueda');

  await page.getByTestId('venue-search').fill('reina de los kanis');
  await page.getByTestId('venue-create').click();
  await page.getByTestId('venue-name').waitFor();
  await page.getByText('crear sitio', { exact: true }).click();
  await page.getByText(/ese nombre no pasa el filtro/).waitFor();
  await shot('3-nombre-bloqueado');

  await page.getByTestId('venue-name').fill(secretName);
  await page.getByText('seguidores', { exact: true }).click();
  await page.getByText('solo lo ven quienes te siguen').waitFor();
  await page.getByText('crear sitio', { exact: true }).click();
  await page.getByText(secretName, { exact: true }).waitFor();
  await page.getByText('la cámara', { exact: true }).waitFor();
  await shot('4-camara-del-sitio');

  await close();
  await page.getByTestId('tab-index').waitFor();
  await openCheckIn();
  await page.getByTestId('venue-search').fill(secretName);
  const row = page.getByText(secretName, { exact: true });
  await row.waitFor();
  await page.getByLabel('secreto').first().waitFor();
  await page.getByTestId('venue-create').waitFor({ state: 'hidden' });
  await shot('5-con-candado');

  await page.getByTestId('venue-search').fill('');
  await close();
  await page.getByTestId('tab-tu').click();
  // Your venues under tú: the new one has no photo yet, so its thumbnail is its initial on a film frame.
  await page.getByRole('tab', { name: 'sitios', exact: true }).click();
  const mine = page.getByRole('button').filter({ hasText: secretName }).getByTestId('venue-thumb-initial');
  if ((await mine.textContent()) !== 'A') throw new Error(`${secretName} thumbnail should be "A"`);
  await shot('6-tus-sitios');
  await page.getByText('cerrar sesión', { exact: true }).click();
  await page.getByText('ya tengo cuenta', { exact: true }).waitFor();

  await enterCode(page, APP_URL, email);
  await onboard(page, { username: `nuevo_${stamp}`, name: 'Nueva' });
  await openCheckIn();
  await page.getByText('La Polilla Insomne', { exact: true }).waitFor();
  await page.getByTestId('venue-search').fill('azotea');
  await page.getByText(/ese sitio no está/).waitFor();
  await page.getByText(secretName).waitFor({ state: 'hidden', timeout: 1000 });
  await shot('7-otro-usuario-no-lo-ve');
  await page.getByTestId('venue-search').fill('sotano');
  await page.getByText('Sótano Nueve', { exact: true }).waitFor();
} catch (error) {
  await page.screenshot({ path: `${OUT}/failure.png` });
  throw error;
} finally {
  await browser.close();
}
