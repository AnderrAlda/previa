// A brand-new user signs up, checks in (two photos in storage), deletes the account from ajustes
// and lands signed out; nothing of theirs is left in Postgres or storage, and the same email and
// username sign up again from scratch. Run through verify.sh, which sets APP_URL, MAIL_URL and OUT.
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright';
import { enterCode } from './sign-in.mjs';

const { APP_URL, OUT, SUPABASE_PROJECT_ID = 'previa' } = process.env;
const stamp = Date.now().toString(36);
const email = `borrame-${stamp}@previa.test`;
const username = `borrame_${stamp}`;

const sql = (query) =>
  execFileSync('docker', ['exec', `supabase_db_${SUPABASE_PROJECT_ID}`, 'psql', '-U', 'postgres', '-tAc', query], {
    encoding: 'utf8',
  }).trim();
const leftovers = (id) =>
  sql(`select (select count(*) from auth.users where id = '${id}') || ' users, ' ||
              (select count(*) from public.profiles where id = '${id}') || ' profiles, ' ||
              (select count(*) from public.push_tokens where user_id = '${id}') || ' push tokens, ' ||
              (select count(*) from storage.objects where (storage.foldername(name))[1] = '${id}') || ' photos'`);

const browser = await chromium.launch({
  args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
});
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  permissions: ['camera'],
});
const page = await context.newPage();
const shot = (name) => page.screenshot({ path: `${OUT}/${name}.png` });
const visible = (name) => page.getByRole('button', { name, exact: true }).filter({ visible: true });

async function signUp() {
  await enterCode(page, APP_URL, email);
  await page.getByText('una cosa más').waitFor();
  await page.getByTestId('username').fill(username);
  await page.getByTestId('display-name').fill('Bórrame');
  await page.getByText('madrid', { exact: true }).click();
  await page.getByText('listo', { exact: true }).click();
  await page.getByTestId('tab-index').waitFor();
}

try {
  await signUp();
  await page.getByLabel('check-in').click();
  await page.getByTestId('venue-search').waitFor();
  await page.getByText('La Polilla Insomne', { exact: true }).click();
  await visible('disparar').click();
  await visible('vale').waitFor({ timeout: 30_000 });
  await visible('vale').click();
  await page.getByText('parada 1 de la noche').waitFor();
  await visible('luego').click();
  const id = sql(`select id from auth.users where email = '${email}'`);
  console.log('before:', leftovers(id));

  await page.getByTestId('tab-tu').click();
  await page.getByText('ajustes', { exact: true }).click();
  await visible('borrar cuenta').click();
  await visible('mejor no').click();
  await visible('borrar cuenta').click();
  await page.getByText('no hay vuelta atrás', { exact: false }).waitFor();
  await shot('1-confirmar');
  await visible('sí, borrar mi cuenta').click();
  await page.getByText('mándame el código', { exact: true }).waitFor({ timeout: 30_000 });
  await shot('2-sesion-cerrada');

  const after = leftovers(id);
  console.log('after:', after);
  if (after !== '0 users, 0 profiles, 0 push tokens, 0 photos') throw new Error(`account not fully deleted: ${after}`);

  // Same email and username, from scratch: onboarding again, not straight to the tabs.
  await signUp();
  await shot('3-de-cero');
} catch (error) {
  await page.screenshot({ path: `${OUT}/failure.png` });
  throw error;
} finally {
  await browser.close();
}
