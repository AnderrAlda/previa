// Profile photo (#88): a new user picks a photo in onboarding and it is their avatar on their
// profile; in ajustes they change it (the old file goes) and remove it (back to initials); and
// deleting the account leaves no photo behind. Run through verify.sh (APP_URL, MAIL_URL, OUT).
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { enterCode } from './sign-in.mjs';

const { APP_URL, OUT, SUPABASE_PROJECT_ID = 'previa' } = process.env;
const stamp = Date.now().toString(36);
const email = `foto-${stamp}@previa.test`;
const username = `foto_${stamp}`;
const asset = (name) => fileURLToPath(new URL(`../../assets/${name}`, import.meta.url));

const sql = (query) =>
  execFileSync('docker', ['exec', `supabase_db_${SUPABASE_PROJECT_ID}`, 'psql', '-U', 'postgres', '-tAc', query], {
    encoding: 'utf8',
  }).trim();
const stored = (id) =>
  sql(`select coalesce((select avatar_path from public.profiles where id = '${id}'), 'sin foto') || ' · ' ||
              (select count(*) from storage.objects where bucket_id = 'avatars' and name like '${id}/%') || ' en storage'`);
const expect = (what, got, want) => {
  console.log(`${what}: ${got}`);
  if (!want.test(got)) throw new Error(`${what}: expected ${want}, got ${got}`);
};

const browser = await chromium.launch();
const page = await (await browser.newContext({ locale: 'es-ES', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })).newPage();
const shot = (name) => page.screenshot({ path: `${OUT}/${name}.png` });
const visible = (name) => page.getByRole('button', { name, exact: true }).filter({ visible: true });
const photo = () => page.getByTestId('avatar-photo').filter({ visible: true });

async function pick(button, file) {
  const chooser = page.waitForEvent('filechooser');
  await visible(button).click();
  await (await chooser).setFiles(asset(file));
}

try {
  await enterCode(page, APP_URL, email);
  await page.getByText('¿de dónde sales?').waitFor();
  await page.getByText('madrid', { exact: true }).click();
  await page.getByText('sigue', { exact: true }).click();
  await page.getByTestId('username').fill(username);
  await page.getByTestId('display-name').fill('Foto Nueva');
  await pick('poner foto', 'catalog-photo.jpg');
  await visible('cambiar foto').waitFor();
  await photo().first().waitFor();
  await shot('1-onboarding-con-foto');
  await page.getByText('listo', { exact: true }).click();
  await page.getByText('gente de madrid').waitFor();
  await page.getByText('ahora no', { exact: true }).click();
  await page.getByText('¿te avisamos?').waitFor();
  await page.getByText('ahora no', { exact: true }).click();
  await page.getByTestId('tab-index').waitFor();
  const id = sql(`select id from auth.users where email = '${email}'`);
  expect('tras el onboarding', stored(id), new RegExp(`^${id}/[0-9a-f-]{36}\\.jpg · 1 en storage$`));
  const first = sql(`select avatar_path from public.profiles where id = '${id}'`);

  await page.getByTestId('tab-tu').click();
  await page.getByText(`@${username}`).waitFor();
  await photo().first().waitFor();
  await shot('2-perfil-con-foto');

  await page.getByText('ajustes', { exact: true }).click();
  await visible('quitar foto').waitFor();
  await pick('cambiar foto', 'icon.png');
  for (let i = 0; i < 30 && sql(`select avatar_path from public.profiles where id = '${id}'`) === first; i++) {
    await page.waitForTimeout(500);
  }
  expect('tras cambiarla', stored(id), new RegExp(`^${id}/[0-9a-f-]{36}\\.jpg · 1 en storage$`));
  if (stored(id).startsWith(first)) throw new Error('the photo did not change');
  await shot('3-ajustes-foto-cambiada');

  await visible('quitar foto').click();
  await visible('poner foto').waitFor();
  expect('tras quitarla', stored(id), /^sin foto · 0 en storage$/);
  if (await photo().count()) throw new Error('the initials should be back');
  await shot('4-ajustes-sin-foto');

  // With a photo again, deleting the account leaves nothing in either bucket.
  await pick('poner foto', 'catalog-photo.jpg');
  await visible('quitar foto').waitFor();
  expect('antes de borrar', stored(id), / · 1 en storage$/);
  await visible('borrar cuenta').click();
  await visible('sí, borrar mi cuenta').click();
  await page.getByText('ya tengo cuenta', { exact: true }).waitFor({ timeout: 30_000 });
  expect('tras borrar la cuenta', sql(`select count(*) from storage.objects where name like '${id}/%'`), /^0$/);
} catch (error) {
  await page.screenshot({ path: `${OUT}/failure.png` });
  throw error;
} finally {
  await browser.close();
}
