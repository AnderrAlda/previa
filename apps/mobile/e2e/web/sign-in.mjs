// Web twins of ../enter-code.yaml and ../sign-in.yaml: enterCode opens the app signed out and
// enters a real email code read from local mailpit at MAIL_URL (set by verify.sh). It does not
// assert where it lands; signIn does, for the seeded user who has a profile.
const MAILPIT = `${process.env.MAIL_URL}/api/v1`;
export const EMAIL = 'prueba@previa.test';

export async function signIn(page, url, email = EMAIL) {
  await enterCode(page, url, email);
  await page.getByTestId('tab-index').waitFor();
}

export async function enterCode(page, url, email) {
  await page.goto(url);
  await page.getByPlaceholder('tu@email.com').fill(email);
  await page.getByText('mándame el código', { exact: true }).click();
  // The app shows this only after Supabase accepted the request, so the mail is already in mailpit.
  await page.getByText('te ha llegado un código').waitFor();
  await page.getByPlaceholder('código').fill(await newestCode(email));
  await page.getByText('entrar', { exact: true }).click();
}

// Mailpit lists search hits newest first, so limit=1 is the latest mail even when the address has several.
async function newestCode(email) {
  const query = encodeURIComponent(`to:"${email}"`);
  const found = await (await fetch(`${MAILPIT}/search?limit=1&query=${query}`)).json();
  if (found.messages.length === 0) throw new Error(`mailpit has no mail for ${email}`);
  const mail = await (await fetch(`${MAILPIT}/message/${found.messages[0].ID}`)).json();
  const code = mail.Text.match(/\b\d{6,10}\b/);
  if (!code) throw new Error(`no code in the mail to ${email}: ${mail.Text}`);
  return code[0];
}
